import 'package:firebase_core/firebase_core.dart';
import 'package:flutter/foundation.dart';

/// Build settings, passed with `--dart-define-from-file=config/app.json`.
/// Every key is explained in `config/README.md`. None of them is a secret:
/// anyone can read them in the shipped app.
@immutable
class Env {
  const Env({
    this.firebaseProjectId = '',
    this.firebaseSenderId = '',
    this.firebaseStorageBucket = '',
    this.firebaseAndroidApiKey = '',
    this.firebaseAndroidAppId = '',
    this.firebaseIosApiKey = '',
    this.firebaseIosAppId = '',
    this.iosBundleId = appId,
    this.firestoreDatabaseId = '',
    this.googleWebClientId = '',
    this.googleIosClientId = '',
    this.apiBase = '',
    this.siteDomain = 'ovidsi.com',
    this.siteBase = 'https://ovidsi.com',
    this.admobAndroidRewardedId = '',
    this.admobIosRewardedId = '',
    this.demoRequested = false,
    this.isRelease = kReleaseMode,
  });

  static const current = Env(
    firebaseProjectId: String.fromEnvironment('FIREBASE_PROJECT_ID'),
    firebaseSenderId: String.fromEnvironment('FIREBASE_SENDER_ID'),
    firebaseStorageBucket: String.fromEnvironment('FIREBASE_STORAGE_BUCKET'),
    firebaseAndroidApiKey: String.fromEnvironment('FIREBASE_ANDROID_API_KEY'),
    firebaseAndroidAppId: String.fromEnvironment('FIREBASE_ANDROID_APP_ID'),
    firebaseIosApiKey: String.fromEnvironment('FIREBASE_IOS_API_KEY'),
    firebaseIosAppId: String.fromEnvironment('FIREBASE_IOS_APP_ID'),
    firestoreDatabaseId: String.fromEnvironment('FIRESTORE_DATABASE_ID'),
    googleWebClientId: String.fromEnvironment('GOOGLE_WEB_CLIENT_ID'),
    googleIosClientId: String.fromEnvironment('GOOGLE_IOS_CLIENT_ID'),
    apiBase: String.fromEnvironment('API_BASE'),
    siteDomain: String.fromEnvironment('SITE_DOMAIN', defaultValue: 'ovidsi.com'),
    siteBase: String.fromEnvironment('SITE_BASE', defaultValue: 'https://ovidsi.com'),
    admobAndroidRewardedId: String.fromEnvironment('ADMOB_ANDROID_REWARDED_ID'),
    admobIosRewardedId: String.fromEnvironment('ADMOB_IOS_REWARDED_ID'),
    demoRequested: bool.fromEnvironment('DEMO'),
  );

  static const appId = 'com.aistudio.ovidsi.krmvxp';

  // Google's public test units. They show sample ads and earn nothing.
  static const _testRewardedAndroid = 'ca-app-pub-3940256099942544/5224354917';
  static const _testRewardedIos = 'ca-app-pub-3940256099942544/1712485313';

  final String firebaseProjectId;
  final String firebaseSenderId;
  final String firebaseStorageBucket;
  final String firebaseAndroidApiKey;
  final String firebaseAndroidAppId;
  final String firebaseIosApiKey;
  final String firebaseIosAppId;
  final String iosBundleId;
  final String firestoreDatabaseId;

  /// The OAuth client of type "Web"; Android sign-in needs this one.
  final String googleWebClientId;
  final String googleIosClientId;
  final String apiBase;

  /// Pages live at `https://<slug>.<siteDomain>`.
  final String siteDomain;

  /// Where privacy, terms and help are.
  final String siteBase;
  final String admobAndroidRewardedId;
  final String admobIosRewardedId;
  final bool demoRequested;
  final bool isRelease;

  /// Runs on sample data in memory. Never in a release build.
  bool get demo => demoRequested && !isRelease;

  /// What keeps the app from starting: names of empty keys, or DEMO in a
  /// release build. [] when everything is there.
  List<String> problems([TargetPlatform? platform]) {
    if (demoRequested && isRelease) return const ['DEMO'];
    if (demo) return const [];
    final ios = (platform ?? defaultTargetPlatform) == TargetPlatform.iOS;
    return [
      for (final (key, value) in [
        ('FIREBASE_PROJECT_ID', firebaseProjectId),
        ('FIREBASE_SENDER_ID', firebaseSenderId),
        if (ios) ...[
          ('FIREBASE_IOS_API_KEY', firebaseIosApiKey),
          ('FIREBASE_IOS_APP_ID', firebaseIosAppId),
          ('GOOGLE_IOS_CLIENT_ID', googleIosClientId),
        ] else ...[
          ('FIREBASE_ANDROID_API_KEY', firebaseAndroidApiKey),
          ('FIREBASE_ANDROID_APP_ID', firebaseAndroidAppId),
        ],
        ('FIRESTORE_DATABASE_ID', firestoreDatabaseId),
        ('GOOGLE_WEB_CLIENT_ID', googleWebClientId),
        ('API_BASE', _isOurServer(apiBase) ? apiBase : ''),
      ])
        if (value.isEmpty) key,
    ];
  }

  FirebaseOptions firebaseOptions([TargetPlatform? platform]) {
    final ios = (platform ?? defaultTargetPlatform) == TargetPlatform.iOS;
    return FirebaseOptions(
      apiKey: ios ? firebaseIosApiKey : firebaseAndroidApiKey,
      appId: ios ? firebaseIosAppId : firebaseAndroidAppId,
      messagingSenderId: firebaseSenderId,
      projectId: firebaseProjectId,
      storageBucket: firebaseStorageBucket.isEmpty ? null : firebaseStorageBucket,
      iosBundleId: ios ? iosBundleId : null,
      iosClientId: ios ? googleIosClientId : null,
    );
  }

  /// The ad unit to load. Test ads unless this is a release build with its own
  /// unit: opening real ads while developing can close an AdMob account.
  String rewardedUnit([TargetPlatform? platform]) {
    final ios = (platform ?? defaultTargetPlatform) == TargetPlatform.iOS;
    final own = ios ? admobIosRewardedId : admobAndroidRewardedId;
    if (isRelease && own.isNotEmpty) return own;
    return ios ? _testRewardedIos : _testRewardedAndroid;
  }

  Uri get apiUri => Uri.parse(apiBase);

  Uri pageUri(String slug) => Uri.https('$slug.$siteDomain');

  Uri get privacyUri => _site('privacy');
  Uri get termsUri => _site('terms');
  Uri get helpUri => _site('contact');
  Uri get deleteAccountUri => _site('delete-account');

  Uri _site(String path) => Uri.parse(siteBase).replace(path: '/$path');

  /// Names under the site that belong to other services (contract, section 8). A sign-in token sent there would
  /// reach a server that is not ours.
  static const _otherServices = ['api', 'beta', 'cdn'];

  bool _isOurServer(String value) {
    final uri = Uri.tryParse(value);
    if (uri == null || !uri.isScheme('https') || uri.host.isEmpty || uri.userInfo.isNotEmpty) return false;
    return !_otherServices.any((name) => uri.host == '$name.$siteDomain');
  }
}
