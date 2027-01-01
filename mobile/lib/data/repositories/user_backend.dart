import 'dart:typed_data';

import '../models/deploy_intent.dart';
import '../models/details.dart';
import '../models/invitation.dart';
import '../models/published_site.dart';
import '../models/rsvp.dart';
import '../models/user_account.dart';
import '../models/vocabulary.dart';

/// Everything that belongs to the signed-in person. A new one is made for each
/// sign-in, so nothing of one account can reach another.
///
/// Futures of writes complete when the server has accepted them; offline they
/// stay open while the change is already kept on the phone. All methods and
/// streams throw only an AppFailure.
abstract interface class UserBackend {
  String get uid;
  AccountRepository get account;
  ProfileRepository get profiles;
  InvitationRepository get invitations;
  SiteRepository get sites;
  RsvpRepository get rsvps;
  PhotoRepository get photos;
  DeployRepository get deploys;
}

abstract interface class AccountRepository {
  Stream<UserAccount> watch();

  /// Creates the account document on the first sign-in.
  Future<void> ensure();

  /// Reads the account from the server, past the copy on the phone.
  Future<UserAccount> refresh();
  Future<void> rename(String displayName);
  Future<void> setEmailUpdates(bool agreed);

  /// Deletes pages, photos, replies, profile and sign-in, then signs out. Ask
  /// for re-authentication first.
  Future<void> delete();
}

/// The fill-once details, one document for each occasion.
abstract interface class ProfileRepository {
  Stream<Map<Occasion, Details>> watchAll();
  Future<void> save(Details details);
}

abstract interface class InvitationRepository {
  String newId();

  /// Newest change first.
  Stream<List<Invitation>> watchAll();
  Future<Invitation?> find(String id);

  /// Creates the document when it is not stored yet.
  Future<void> save(Invitation invitation);

  /// Removes the invitation and its replies.
  Future<void> delete(String id);

  /// Completes when the server has every change made on this phone.
  Future<void> waitForSync();
}

abstract interface class SiteRepository {
  /// Newest first, pages that were taken down included.
  Stream<List<PublishedSite>> watchAll();
  Future<SlugStatus> checkSlug(String slug, {String? invitationId});
  Future<void> takeDown(String slug);
}

abstract interface class RsvpRepository {
  /// Newest first.
  Stream<List<Rsvp>> watch(String invitationId);
  Future<void> delete(String invitationId, String rsvpId);
}

abstract interface class PhotoRepository {
  /// Takes a JPEG of at most 400 KB, see `preparePhoto`.
  Future<String> upload(Uint8List jpeg);
  Future<void> delete(String id);
  Uri urlOf(String id);
}

abstract interface class DeployRepository {
  Future<DeployIntent> createIntent(String invitationId);

  /// null while the server waits for the ad to be confirmed.
  Future<PublishedPage?> deploy(
    String intentId, {
    bool adWatched = false,
    bool adUnavailable = false,
  });

  /// Whether the ad of an intent is confirmed.
  Stream<bool> watchRewarded(String intentId);
}
