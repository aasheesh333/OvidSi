import 'dart:typed_data';

import '../models/app_config.dart';
import '../models/catalog.dart';
import '../models/template.dart';
import 'auth_repository.dart';
import 'phone_store.dart';
import 'user_backend.dart';

/// Where all data comes from: Firebase and the Worker, or memory (demo).
abstract interface class Backend {
  AuthRepository get auth;
  TemplateRepository get templates;
  ConfigRepository get config;
  AdsService get ads;
  PhotoPicker get photoPicker;
  PhoneStore get phone;
  UserBackend forUser(AuthUser user);
}

abstract interface class TemplateRepository {
  /// What this phone has at once, then what was added in the admin panel since,
  /// in one cached answer. Ends there. Offline the first stays.
  Stream<Catalog> watch();

  /// One design in full, for one read. The catalogue leaves out the page of a
  /// design that brings its own, and designs taken out of the gallery, which an
  /// old invitation may still use. null when there is none. Throws an
  /// AppFailure when the server cannot be asked.
  Future<TemplateSpec?> find(String id);

  /// A picture uploaded in the admin panel.
  Uri assetUrl(String assetId);
}

abstract interface class ConfigRepository {
  Stream<AppConfig> watch();
}

enum AdOutcome {
  /// Watched to the end.
  earned,

  /// Closed early. Nothing is published and another try is free.
  dismissed,

  /// No ad could be shown, so the page may go live without one.
  unavailable,
}

/// One rewarded ad at a time. Never throws: an ad must not break publishing.
abstract interface class AdsService {
  /// Asks for consent where the law wants it. Call once after each launch.
  Future<void> gatherConsent();

  /// Gets an ad ready for this publish. false when there is none.
  Future<bool> load(String intentId);

  /// Call only after the person agreed to watch the ad.
  Future<AdOutcome> show();

  /// Show a "Privacy choices" row when true.
  Future<bool> privacyOptionsRequired();
  Future<void> showPrivacyOptions();
}

abstract interface class PhotoPicker {
  /// A photo ready for upload, or null when the person closed the picker.
  /// Throws an AppFailure when the picture cannot be read.
  Future<Uint8List?> pick();
}
