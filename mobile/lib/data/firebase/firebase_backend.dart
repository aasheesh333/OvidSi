import 'dart:async';

import 'package:cloud_firestore/cloud_firestore.dart';
import 'package:firebase_app_check/firebase_app_check.dart';
import 'package:firebase_auth/firebase_auth.dart';
import 'package:firebase_core/firebase_core.dart';
import 'package:flutter/foundation.dart';
import 'package:http/http.dart' as http;
import 'package:path_provider/path_provider.dart';

import '../../core/env.dart';
import '../ads/admob_ads.dart';
import '../api/api_client.dart';
import '../photos/device_photo_picker.dart';
import '../repositories/auth_repository.dart';
import '../repositories/backend.dart';
import '../repositories/bundled_catalog.dart';
import '../repositories/phone_store.dart';
import '../repositories/user_backend.dart';
import 'firebase_auth_repository.dart';
import 'firestore_reader.dart';
import 'firestore_repositories.dart';

/// Firebase for sign-in and data, the Worker for everything the server decides.
class FirebaseBackend implements Backend {
  FirebaseBackend._(this._env, FirebaseAuth firebaseAuth, this._db, this._api)
    : auth = FirebaseAuthRepository(
        auth: firebaseAuth,
        googleWebClientId: _env.googleWebClientId,
        googleIosClientId: _env.googleIosClientId,
      );

  static const _cacheBytes = 40 * 1024 * 1024;

  static Future<FirebaseBackend> start(Env env) async {
    final app = await Firebase.initializeApp(options: env.firebaseOptions());
    await _startAppCheck();
    // The categories and the fields of the form, before anything reads a
    // document with them.
    await _bundled.load();
    final auth = FirebaseAuth.instanceFor(app: app);
    // Always the named database: FirebaseFirestore.instance would be another.
    final db =
        FirebaseFirestore.instanceFor(
            app: app,
            databaseId: env.firestoreDatabaseId,
          )
          ..settings = const Settings(
            persistenceEnabled: true,
            cacheSizeBytes: _cacheBytes,
          );
    final api = ApiClient(
      base: env.apiUri,
      client: http.Client(),
      idToken: ({refresh = false}) async =>
          auth.currentUser?.getIdToken(refresh),
      appCheckToken: _appCheckToken,
    );
    return FirebaseBackend._(env, auth, db, api);
  }

  final Env _env;
  final FirebaseFirestore _db;
  final ApiClient _api;
  static final _bundled = BundledCatalog();

  @override
  final FirebaseAuthRepository auth;

  @override
  late final TemplateRepository templates = FirestoreTemplateRepository(
    _db,
    _api,
    phone,
    _bundled,
  );

  @override
  late final ConfigRepository config = FirestoreConfigRepository(_db);

  @override
  late final AdsService ads = AdMobAds(_env.rewardedUnit());

  @override
  late final PhotoPicker photoPicker = DevicePhotoPicker();

  @override
  final PhoneStore phone = FilePhoneStore(getApplicationSupportDirectory);

  @override
  UserBackend forUser(AuthUser user) => _FirebaseUser(
    user,
    FirestoreReader.of(_db, user.uid),
    auth,
    _db,
    _api,
    phone,
    _env.siteDomain,
  );

  /// The server decides whether a missing token matters, so the app starts
  /// without one.
  static Future<void> _startAppCheck() async {
    try {
      await FirebaseAppCheck.instance.activate(
        providerAndroid: kDebugMode
            ? const AndroidDebugProvider()
            : const AndroidPlayIntegrityProvider(),
        providerApple: kDebugMode
            ? const AppleDebugProvider()
            : const AppleAppAttestWithDeviceCheckFallbackProvider(),
      );
    } on Exception catch (error) {
      debugPrint('App Check did not start: $error');
    }
  }

  static Future<String?> _appCheckToken() async {
    try {
      return await FirebaseAppCheck.instance.getToken().timeout(
        const Duration(seconds: 6),
      );
    } on Exception {
      return null;
    }
  }
}

class _FirebaseUser implements UserBackend {
  _FirebaseUser(
    AuthUser user,
    FirestoreReader reader,
    FirebaseAuthRepository auth,
    FirebaseFirestore db,
    ApiClient api,
    PhoneStore phone,
    String siteDomain,
  ) : uid = user.uid,
      account = FirestoreAccountRepository(db, reader, user, auth, api, phone),
      profiles = FirestoreProfileRepository(db, reader, user.uid),
      invitations = FirestoreInvitationRepository(db, reader, user.uid),
      sites = FirestoreSiteRepository(db, reader, user.uid, api, siteDomain),
      rsvps = FirestoreRsvpRepository(db, reader, user.uid),
      photos = ApiPhotoRepository(api),
      deploys = FirestoreDeployRepository(db, api);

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

class ApiPhotoRepository implements PhotoRepository {
  ApiPhotoRepository(this._api);

  final ApiClient _api;

  @override
  Future<String> upload(Uint8List jpeg) => _api.uploadPhoto(jpeg);

  @override
  Future<void> delete(String id) => _api.deletePhoto(id);

  @override
  Uri urlOf(String id) => _api.photoUrl(id);
}
