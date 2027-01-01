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
///
/// A list gives what this phone has at once, then every change. An empty list
/// means that the server said so: when the server cannot be asked and the phone
/// has nothing, the stream fails with the reason (offline, daily limit) and
/// goes on once there is an answer. With `confirmed` a list comes only from the
/// server; use that before something is deleted or replaced because of it.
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
  /// Creates the account document on the first sign-in.
  Stream<UserAccount> watch();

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
  Stream<Map<Occasion, Details>> watchAll({bool confirmed = false});

  /// The details of one occasion, or null when there surely are none.
  Future<Details?> find(Occasion occasion);
  Future<void> save(Details details);
}

abstract interface class InvitationRepository {
  String newId();

  /// Newest change first.
  Stream<List<Invitation>> watchAll({bool confirmed = false});

  /// null when there surely is none.
  Future<Invitation?> find(String id);

  /// Creates the document when it is not stored yet.
  Future<void> save(Invitation invitation);

  /// Removes the invitation and its replies.
  Future<void> delete(String id);

  /// Completes when the server has every change made on this phone. Fails with
  /// the reason when that takes too long; the changes stay on the phone.
  Future<void> waitForSync();
}

abstract interface class SiteRepository {
  /// Newest first, pages that were taken down included.
  Stream<List<PublishedSite>> watchAll({bool confirmed = false});
  Future<SlugStatus> checkSlug(String slug, {String? invitationId});
  Future<void> takeDown(String slug);
}

abstract interface class RsvpRepository {
  /// Newest first.
  Stream<List<Rsvp>> watch(String invitationId);
  Future<void> delete(String invitationId, String rsvpId);
}

abstract interface class PhotoRepository {
  /// Takes a JPEG of at most 150 KB, see `preparePhoto`.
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
