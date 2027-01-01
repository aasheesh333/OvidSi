import 'dart:typed_data';

import '../failure.dart';
import '../models/deploy_intent.dart';
import '../models/details.dart';
import '../models/entitlement.dart';
import '../models/invitation.dart';
import '../models/published_site.dart';
import '../models/rsvp.dart';
import '../models/user_account.dart';
import '../models/vocabulary.dart';
import '../repositories/user_backend.dart';
import 'demo_backend.dart';

/// Plays the part of Firestore and the Worker for one person, with the same
/// answers and refusals.
class DemoUser implements UserBackend {
  DemoUser(DemoBackend demo, this.uid)
    : account = _DemoAccount(demo),
      profiles = _DemoProfiles(demo),
      invitations = _DemoInvitations(demo),
      sites = _DemoSites(demo),
      rsvps = _DemoRsvps(demo),
      photos = _DemoPhotos(demo),
      deploys = _DemoDeploys(demo);

  @override
  final String uid;
  @override
  final AccountRepository account;
  @override
  final ProfileRepository profiles;
  @override
  final InvitationRepository invitations;
  @override
  final SiteRepository sites;
  @override
  final RsvpRepository rsvps;
  @override
  final PhotoRepository photos;
  @override
  final DeployRepository deploys;
}

class _DemoAccount implements AccountRepository {
  _DemoAccount(this._demo);

  final DemoBackend _demo;

  @override
  Stream<UserAccount> watch() => _demo.account.watch();

  @override
  Future<UserAccount> refresh() async {
    await _demo.server();
    return _demo.account.value;
  }

  @override
  Future<void> rename(String displayName) async => _demo.account.value = _demo
      .account
      .value
      .copyWith(displayName: displayName);

  @override
  Future<void> setEmailUpdates(bool agreed) async =>
      _demo.account.value = _demo.account.value.copyWith(emailUpdates: agreed);

  @override
  Future<void> delete() async {
    await _demo.server();
    _demo.profiles.value = const {};
    _demo.invitations.value = const [];
    _demo.sites.value = const [];
    _demo.rsvps.value = const {};
    _demo.photos.clear();
    await _demo.auth.signOut();
  }
}

class _DemoProfiles implements ProfileRepository {
  _DemoProfiles(this._demo);

  final DemoBackend _demo;

  @override
  Stream<Map<Occasion, Details>> watchAll({bool confirmed = false}) =>
      _demo.profiles.watch();

  @override
  Future<Details?> find(Occasion occasion) async =>
      _demo.profiles.value[occasion];

  @override
  Future<void> save(Details details) {
    _demo.profiles.value = {
      ..._demo.profiles.value,
      details.occasion: details.normalized(),
    };
    return _demo.written();
  }
}

class _DemoPhotos implements PhotoRepository {
  _DemoPhotos(this._demo);

  final DemoBackend _demo;

  @override
  Future<String> upload(Uint8List jpeg) async {
    await _demo.server();
    final id = 'demo-photo-${_demo.nextNumber}';
    _demo.photos[id] = jpeg;
    return id;
  }

  @override
  Future<void> delete(String id) async => _demo.photos.remove(id);

  @override
  Uri urlOf(String id) => Uri.dataFromBytes(
    _demo.photos[id] ?? Uint8List(0),
    mimeType: 'image/png',
  );
}

class _DemoInvitations implements InvitationRepository {
  _DemoInvitations(this._demo);

  final DemoBackend _demo;

  @override
  String newId() => 'demo-invitation-${_demo.nextNumber}';

  @override
  Stream<List<Invitation>> watchAll({bool confirmed = false}) =>
      _demo.invitations.watch();

  @override
  Future<Invitation?> find(String id) async {
    for (final invitation in _demo.invitations.value) {
      if (invitation.id == id) return invitation;
    }
    return null;
  }

  @override
  Future<void> save(Invitation invitation) {
    final now = DateTime.now();
    final saved = invitation.copyWith(
      details: invitation.details.normalized(),
      createdAt: invitation.createdAt ?? now,
      updatedAt: now,
      isStored: true,
      isLegacy: false,
    );
    _demo.invitations.value = [
      saved,
      for (final other in _demo.invitations.value)
        if (other.id != saved.id) other,
    ];
    return _demo.written();
  }

  @override
  Future<void> delete(String id) async {
    _demo.invitations.value = [
      for (final other in _demo.invitations.value)
        if (other.id != id) other,
    ];
    _demo.rsvps.value = {..._demo.rsvps.value}..remove(id);
  }

  @override
  Future<void> waitForSync() => _demo.server();
}

class _DemoSites implements SiteRepository {
  _DemoSites(this._demo);

  final DemoBackend _demo;

  @override
  Stream<List<PublishedSite>> watchAll({bool confirmed = false}) =>
      _demo.sites.watch();

  @override
  Future<SlugStatus> checkSlug(String slug, {String? invitationId}) async {
    await _demo.server();
    if (_demo.takenSlugs.contains(slug)) {
      return SlugStatus(
        slug: slug,
        available: false,
        reason: 'taken',
        suggestions: ['$slug-invite', '$slug-celebration'],
      );
    }
    final mine = _demo.sites.value.where((site) => site.slug == slug);
    final inUse = mine.any(
      (site) => site.isLive && site.invitationId != invitationId,
    );
    return SlugStatus(
      slug: slug,
      available: !inUse,
      mine: mine.isNotEmpty,
      reason: inUse ? 'yours' : '',
      suggestions: inUse ? ['$slug-invite'] : const [],
    );
  }

  @override
  Future<void> takeDown(String slug) async {
    await _demo.server();
    _demo.sites.value = [
      for (final site in _demo.sites.value)
        if (site.slug != slug) site,
    ];
  }
}

class _DemoRsvps implements RsvpRepository {
  _DemoRsvps(this._demo);

  final DemoBackend _demo;

  @override
  Stream<List<Rsvp>> watch(String invitationId) =>
      _demo.rsvps.watch().map((all) => all[invitationId] ?? const []);

  @override
  Future<void> delete(String invitationId, String rsvpId) async {
    _demo.rsvps.value = {
      ..._demo.rsvps.value,
      invitationId: [
        for (final rsvp in _demo.rsvps.value[invitationId] ?? const <Rsvp>[])
          if (rsvp.id != rsvpId) rsvp,
      ],
    };
  }
}

class _DemoDeploys implements DeployRepository {
  _DemoDeploys(this._demo);

  final DemoBackend _demo;
  final _intents = <String, ({Invitation invitation, bool pro})>{};
  int _waited = 0;

  @override
  Future<DeployIntent> createIntent(String invitationId) async {
    await _demo.server();
    final invitation = await _DemoInvitations(_demo).find(invitationId);
    if (invitation == null) {
      throw AppFailure.fromApi(404, 'invitation_not_found', '');
    }
    final catalog = await _demo.templates.watch().first;
    final template = catalog.find(invitation.templateId);
    if (template == null) {
      throw AppFailure.fromApi(422, 'template_not_found', '');
    }
    final pro = hasPro(
      template: template,
      catalog: catalog,
      account: _demo.account.value,
      invitation: invitation,
    );
    if (template.isPro && !pro) throw AppFailure.proRequired;
    final slug = await _DemoSites(_demo)
        .checkSlug(invitation.slug, invitationId: invitationId);
    if (!slug.available) throw AppFailure.fromApi(409, 'slug_taken', '');
    final id = 'demo-intent-${_demo.nextNumber}';
    _intents[id] = (invitation: invitation, pro: pro);
    _waited = 0;
    return DeployIntent(
      id: id,
      needsAd: !pro,
      watermark: !pro,
      slug: invitation.slug,
    );
  }

  @override
  Future<PublishedPage?> deploy(
    String intentId, {
    bool adWatched = false,
    bool adUnavailable = false,
  }) async {
    await _demo.server();
    final intent = _intents[intentId];
    if (intent == null) throw AppFailure.fromApi(404, 'intent_not_found', '');
    final (:invitation, :pro) = intent;
    if (!pro && !adUnavailable) {
      if (!adWatched || _waited++ < _demo.rewardDelay) return null;
    }
    final url = 'https://${invitation.slug}.ovidsi.com';
    _demo.sites.value = [
      PublishedSite(
        slug: invitation.slug,
        userId: invitation.userId,
        liveUrl: url,
        invitationId: invitation.id,
        templateId: invitation.templateId,
        watermark: !pro,
        status: 'live',
        details: invitation.details,
        deployedAt: DateTime.now(),
      ),
      for (final site in _demo.sites.value)
        if (site.invitationId != invitation.id) site,
    ];
    return PublishedPage(slug: invitation.slug, url: url, watermark: !pro);
  }

  @override
  Stream<bool> watchRewarded(String intentId) => Stream.value(false);
}
