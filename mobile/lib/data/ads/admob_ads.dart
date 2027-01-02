import 'dart:async';

import 'package:google_mobile_ads/google_mobile_ads.dart';

import '../repositories/backend.dart';

/// AdMob rewarded ads. The intent id travels with the ad, so the server can
/// match Google's own confirmation to the publish it belongs to.
class AdMobAds implements AdsService {
  AdMobAds(this.adUnitId);

  final String adUnitId;

  static const _consentLimit = Duration(seconds: 20);
  static const _loadLimit = Duration(seconds: 15);

  Future<bool>? _allowed;

  /// Google did not say whether consent is needed, for example offline. That
  /// is not a no, so the next ad asks again.
  bool _unanswered = false;
  Future<void>? _started;
  RewardedAd? _ad;
  int _turn = 0;

  @override
  Future<void> gatherConsent() => _allowed ??= _askConsent();

  Future<bool> _askConsent() async {
    final updated = Completer<void>();
    void finish() {
      if (!updated.isCompleted) updated.complete();
    }

    _unanswered = false;
    try {
      ConsentInformation.instance.requestConsentInfoUpdate(
        ConsentRequestParameters(),
        () async {
          // No time limit from here on: a form may be open.
          await ConsentForm.loadAndShowConsentFormIfRequired((_) {});
          finish();
        },
        (_) {
          _unanswered = true;
          finish();
        },
      );
      await updated.future;
      // An earlier answer still counts when this question got none.
      return await ConsentInformation.instance.canRequestAds();
    } on Exception {
      _unanswered = true;
      return false;
    }
  }

  Future<void> _start() async {
    await MobileAds.instance.updateRequestConfiguration(
      // Invitations are shared with whole families.
      RequestConfiguration(maxAdContentRating: MaxAdContentRating.pg),
    );
    await MobileAds.instance.initialize();
  }

  @override
  Future<bool> load(String intentId) async {
    _drop();
    final turn = ++_turn;
    try {
      final allowed = await (_allowed ??= _askConsent()).timeout(
        _consentLimit,
        onTimeout: () => false,
      );
      if (!allowed) {
        if (_unanswered) _allowed = null;
        return false;
      }
      await (_started ??= _start()).timeout(_loadLimit);
      final ad = await _requestAd(intentId).timeout(_loadLimit);
      if (turn != _turn) {
        unawaited(ad.dispose());
        return false;
      }
      _ad = ad;
      return true;
    } on Object {
      return false;
    }
  }

  Future<RewardedAd> _requestAd(String intentId) {
    final loaded = Completer<RewardedAd>();
    unawaited(
      RewardedAd.load(
        adUnitId: adUnitId,
        request: const AdRequest(),
        rewardedAdLoadCallback: RewardedAdLoadCallback(
          onAdLoaded: (ad) async {
            await ad.setServerSideOptions(
              ServerSideVerificationOptions(customData: intentId),
            );
            loaded.complete(ad);
          },
          onAdFailedToLoad: loaded.completeError,
        ),
      ),
    );
    return loaded.future;
  }

  @override
  Future<AdOutcome> show() {
    final ad = _ad;
    _ad = null;
    if (ad == null) return Future.value(AdOutcome.unavailable);
    final done = Completer<AdOutcome>();
    var earned = false;
    void finish(AdOutcome outcome) {
      unawaited(ad.dispose());
      if (!done.isCompleted) done.complete(outcome);
    }

    ad.fullScreenContentCallback = FullScreenContentCallback(
      onAdDismissedFullScreenContent: (_) =>
          finish(earned ? AdOutcome.earned : AdOutcome.dismissed),
      onAdFailedToShowFullScreenContent: (_, _) =>
          finish(AdOutcome.unavailable),
    );
    ad.show(onUserEarnedReward: (_, _) => earned = true).catchError((Object _) {
      finish(AdOutcome.unavailable);
    });
    return done.future;
  }

  void _drop() {
    unawaited(_ad?.dispose());
    _ad = null;
  }

  @override
  Future<bool> privacyOptionsRequired() async {
    try {
      await gatherConsent();
      return await ConsentInformation.instance
              .getPrivacyOptionsRequirementStatus() ==
          PrivacyOptionsRequirementStatus.required;
    } on Exception {
      return false;
    }
  }

  @override
  Future<void> showPrivacyOptions() async {
    final closed = Completer<void>();
    await ConsentForm.showPrivacyOptionsForm((_) {
      if (!closed.isCompleted) closed.complete();
    });
    await closed.future;
    // The choice may have changed whether ads are allowed.
    _allowed = ConsentInformation.instance.canRequestAds();
  }
}
