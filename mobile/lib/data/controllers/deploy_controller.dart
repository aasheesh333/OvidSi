import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_riverpod/misc.dart' show KeepAliveLink;

import '../failure.dart';
import '../models/deploy_intent.dart';
import '../models/details.dart';
import '../providers.dart';
import '../repositories/backend.dart';
import '../repositories/user_backend.dart';
import 'autosaver.dart';
import 'drafts.dart';
import 'editors.dart';
import 'invitation_actions.dart';

/// Publishing one invitation, step by step:
///
/// idle → checking → offer → ad → publishing → confirming → live
///
/// Without an ad (Pro, or a page that earned its ad within a day) it goes from
/// checking to publishing. Any step can end in failed.
@immutable
sealed class DeployState {
  const DeployState();
}

class DeployIdle extends DeployState {
  const DeployIdle();
}

/// Saving the invitation and asking the server whether it can go live.
class DeployChecking extends DeployState {
  const DeployChecking();
}

/// Waiting for the person to agree to one ad, or to say "Not now".
class DeployOffer extends DeployState {
  const DeployOffer(this.intent, {this.closedEarly = false});

  final DeployIntent intent;

  /// The last ad was closed before its end.
  final bool closedEarly;
}

/// The ad is loading or on the screen.
class DeployAd extends DeployState {
  const DeployAd(this.intent);
  final DeployIntent intent;
}

class DeployPublishing extends DeployState {
  const DeployPublishing(this.intent);
  final DeployIntent intent;
}

/// The ad was watched; Google has not confirmed it to the server yet.
class DeployConfirming extends DeployState {
  const DeployConfirming(this.intent);
  final DeployIntent intent;
}

class DeployLive extends DeployState {
  const DeployLive(this.page);
  final PublishedPage page;
}

class DeployFailed extends DeployState {
  const DeployFailed(this.failure);
  final AppFailure failure;
}

/// By invitation id. Stays alive only while a screen watches it, and from an
/// ad that was watched until its page is live.
final deployProvider = NotifierProvider.autoDispose
    .family<DeployController, DeployState, String>(DeployController.new);

class DeployController extends Notifier<DeployState> {
  DeployController(this.invitationId);

  final String invitationId;

  /// Between two questions to the server while an ad is being confirmed. Few,
  /// because each costs the server several reads; normally the confirmed ad
  /// itself ends the wait.
  static const confirmWaits = [
    Duration(seconds: 4),
    Duration(seconds: 8),
    Duration(seconds: 15),
    Duration(seconds: 30),
  ];

  DeployIntent? _intent;
  Future<bool>? _adReady;
  bool _watched = false;
  bool _noAd = false;

  /// The person watched an ad and the page is not live yet. Leaving the screen
  /// must not cost them a second ad.
  KeepAliveLink? _owed;

  /// Counts up whenever the flow starts again or is cancelled, so an answer
  /// that comes too late is dropped.
  int _run = 0;

  @override
  DeployState build() {
    ref
      ..onDispose(() => _run++)
      // Known before the page is replaced, for the photos it leaves behind.
      ..listen(liveSiteProvider(invitationId), (_, _) {})
      // Signed out, or somebody else: nothing of this publish is theirs.
      ..listen(userBackendProvider, (_, _) => cancel());
    return const DeployIdle();
  }

  /// Saves, checks with the server, then publishes or offers the ad.
  Future<void> start() async {
    if (_isBusy) return;
    final run = ++_run;
    _intent = null;
    _watched = false;
    _noAd = false;
    _settle();
    state = const DeployChecking();
    await _step(run, () async {
      final user = ref.signedIn;
      await _store(user);
      final intent = await user.deploys.createIntent(invitationId);
      if (run != _run) return;
      _intent = intent;
      if (!intent.needsAd) return _publish(run, user, intent);
      _adReady = ref.read(adsServiceProvider).load(intent.id);
      state = DeployOffer(intent);
    });
  }

  /// Only for the button that says an ad will play. When no ad can be shown the
  /// page goes live without one.
  Future<void> watchAd() async {
    final offer = state;
    if (offer is! DeployOffer) return;
    final run = _run;
    final intent = offer.intent;
    state = DeployAd(intent);
    await _step(run, () async {
      final user = ref.signedIn;
      final ads = ref.read(adsServiceProvider);
      final ready = await (_adReady ?? ads.load(intent.id));
      if (run != _run) return;
      final outcome = ready ? await ads.show() : AdOutcome.unavailable;
      if (run != _run) return;
      switch (outcome) {
        case AdOutcome.dismissed:
          _adReady = ads.load(intent.id);
          state = DeployOffer(intent, closedEarly: true);
          return;
        case AdOutcome.earned:
          _watched = true;
          _owed ??= ref.keepAlive();
        case AdOutcome.unavailable:
          _noAd = true;
      }
      await _publish(run, user, intent);
    });
  }

  /// After a failure. An ad that was already watched is not asked for again.
  Future<void> retry() async {
    final failed = state;
    if (failed is! DeployFailed) return;
    final intent = _intent;
    final mayGoOn =
        intent != null &&
        (_watched || _noAd || !intent.needsAd) &&
        failed.failure.canRetry &&
        failed.failure.kind != FailureKind.expired;
    if (!mayGoOn) return start();
    final run = ++_run;
    await _step(run, () => _publish(run, ref.signedIn, intent));
  }

  /// "Not now". The invitation stays saved.
  void cancel() {
    _run++;
    _intent = null;
    _settle();
    state = const DeployIdle();
  }

  void _settle() {
    _owed?.close();
    _owed = null;
  }

  bool get _isBusy => switch (state) {
    DeployChecking() ||
    DeployAd() ||
    DeployPublishing() ||
    DeployConfirming() => true,
    _ => false,
  };

  /// The server reads the stored invitation, so everything typed must be there
  /// first.
  Future<void> _store(UserBackend user) async {
    final editor = invitationEditorProvider(invitationId);
    if (ref.read(editor.exists)) {
      await ref.read(editor.notifier).saveNow();
      final save = ref.read(editor).value?.save;
      if (save?.phase == SavePhase.failed) throw save!.failure!;
      if (save?.phase == SavePhase.incomplete) throw _nameMissing;
    } else {
      final drafts = ref.read(draftsProvider);
      await drafts.ready;
      if (drafts.invitation(invitationId) case final draft?) {
        if (!draft.details.canBeSaved) throw _nameMissing;
        await settled(user.invitations.save(draft));
        drafts.remove(invitationId);
      }
    }
    await user.invitations.waitForSync();
  }

  static const _nameMissing = AppFailure(
    FailureKind.detailsInvalid,
    'Add a name first.',
    fields: {'name1': 'Add a name.'},
  );

  Future<void> _publish(int run, UserBackend user, DeployIntent intent) async {
    final before = ref.read(liveSiteProvider(invitationId))?.details;
    state = DeployPublishing(intent);
    for (var tries = 0; ; tries++) {
      final page = await user.deploys.deploy(
        intent.id,
        adWatched: _watched,
        adUnavailable: _noAd,
      );
      if (run != _run) return;
      if (page != null) {
        state = DeployLive(page);
        unawaited(_releaseOldPhotos(user, before));
        _settle();
        return;
      }
      if (tries == confirmWaits.length) throw AppFailure.adUnconfirmed;
      state = DeployConfirming(intent);
      await _confirmed(user, intent.id, confirmWaits[tries]);
      if (run != _run) return;
    }
  }

  /// Ends early when the server has marked the ad as confirmed.
  Future<void> _confirmed(UserBackend user, String intentId, Duration limit) {
    final done = Completer<void>();
    void finish() {
      if (!done.isCompleted) done.complete();
    }

    // At least a second, so a server that changes its mind is not flooded.
    final timer = Timer(limit, finish);
    final floor = Future<void>.delayed(const Duration(seconds: 1));
    final seen = user.deploys
        .watchRewarded(intentId)
        .listen(
          (rewarded) {
            if (rewarded) floor.then((_) => finish());
          },
          onError: (Object _) {
            // The timer goes on asking.
          },
        );
    return done.future.whenComplete(() {
      timer.cancel();
      unawaited(seen.cancel());
    });
  }

  /// Photos the page showed before and does not show any more.
  Future<void> _releaseOldPhotos(UserBackend user, Details? before) async {
    final now = ref.read(invitationProvider(invitationId))?.details.photos;
    await releasePhotos(
      user,
      {...?before?.photos}.difference({...?now}),
      replacedPageOf: invitationId,
    );
  }

  Future<void> _step(int run, Future<void> Function() action) async {
    try {
      await action();
    } catch (error) {
      if (run == _run) {
        state = DeployFailed(AppFailure.from(error));
      }
    }
  }
}
