import 'package:cloud_firestore/cloud_firestore.dart';

import '../api/api_client.dart';
import '../failure.dart';
import '../models/app_config.dart';
import '../models/catalog.dart';
import '../models/deploy_intent.dart';
import '../models/details.dart';
import '../models/details_legacy.dart';
import '../models/invitation.dart';
import '../models/published_site.dart';
import '../models/rsvp.dart';
import '../models/template.dart';
import '../models/text.dart';
import '../models/user_account.dart';
import '../models/vocabulary.dart';
import '../repositories/auth_repository.dart';
import '../repositories/backend.dart';
import '../repositories/user_backend.dart';
import '../repositories/bundled_catalog.dart';
import 'firebase_auth_repository.dart';

typedef _Json = Map<String, dynamic>;

Future<T> _guard<T>(Future<T> Function() action) async {
  try {
    return await action();
  } catch (error) {
    throw AppFailure.from(error);
  }
}

extension<T> on Stream<T> {
  Stream<T> get guarded =>
      handleError((Object error) => throw AppFailure.from(error));
}

/// Newest first. A change not yet confirmed by the server has no time and is
/// the newest.
int _newestFirst(DateTime? a, DateTime? b) => a == null
    ? (b == null ? 0 : -1)
    : b == null
    ? 1
    : b.compareTo(a);

class FirestoreAccountRepository implements AccountRepository {
  FirestoreAccountRepository(this._db, this._user, this._auth, this._api);

  final FirebaseFirestore _db;
  final AuthUser _user;
  final FirebaseAuthRepository _auth;
  final ApiClient _api;

  DocumentReference<_Json> get _doc => _db.collection('users').doc(_user.uid);

  /// The name set during sign-up arrives a moment after the sign-in.
  AuthUser get _now => _auth.current ?? _user;

  UserAccount _read(DocumentSnapshot<_Json> snapshot) {
    final account = UserAccount.fromFirestore(_user.uid, snapshot.data());
    return account.copyWith(
      displayName: account.displayName.isEmpty ? _now.displayName : null,
      email: account.email.isEmpty ? _now.email : null,
    );
  }

  @override
  Stream<UserAccount> watch() => _doc.snapshots().map(_read).distinct().guarded;

  @override
  Future<void> ensure() => _guard(() async {
    final snapshot = await _doc.get();
    if (snapshot.exists) return;
    await _doc.set({
      'userId': _user.uid,
      'displayName': cleanText(_now.displayName, 80),
      'email': _now.email,
      'proActive': false,
      'unlockedTemplateIds': <String>[],
      'createdAt': FieldValue.serverTimestamp(),
      'updatedAt': FieldValue.serverTimestamp(),
    });
  });

  @override
  Future<UserAccount> refresh() => _guard(
    () async => _read(await _doc.get(const GetOptions(source: Source.server))),
  );

  @override
  Future<void> rename(String displayName) =>
      _update({'displayName': cleanText(displayName, 80)});

  @override
  Future<void> setEmailUpdates(bool agreed) => _update({
    'emailUpdates': agreed,
    'emailUpdatesAt': FieldValue.serverTimestamp(),
  });

  Future<void> _update(_Json fields) => _guard(
    () => _doc.update({...fields, 'updatedAt': FieldValue.serverTimestamp()}),
  );

  @override
  Future<void> delete() => _guard(() async {
    await _auth.revokeApple();
    await _api.deleteAccount();
    await _auth.signOut();
  });
}

class FirestoreProfileRepository implements ProfileRepository {
  FirestoreProfileRepository(FirebaseFirestore db, String uid)
    : _profiles = db.collection('users').doc(uid).collection('profile');

  final CollectionReference<_Json> _profiles;

  @override
  Stream<Map<Occasion, Details>> watchAll() => _profiles
      .snapshots()
      .map(
        (snapshot) => {
          for (final doc in snapshot.docs)
            ?termOf(Occasion.values, doc.id): Details.fromFirestore(doc.data()),
        },
      )
      .guarded;

  @override
  Future<void> save(Details details) => _guard(
    () => _profiles.doc(details.occasion.id).set({
      ...details.toFirestore(),
      'updatedAt': FieldValue.serverTimestamp(),
    }),
  );
}

class FirestoreInvitationRepository implements InvitationRepository {
  FirestoreInvitationRepository(this._db, String uid)
    : _invitations = _db.collection('users').doc(uid).collection('invitations');

  final FirebaseFirestore _db;
  final CollectionReference<_Json> _invitations;

  static const _batch = 400;

  @override
  String newId() => _invitations.doc().id;

  @override
  Stream<List<Invitation>> watchAll() => _invitations
      .snapshots()
      .map(
        (snapshot) => [
          for (final doc in snapshot.docs)
            Invitation.fromFirestore(doc.id, doc.data()),
        ]..sort((a, b) => _newestFirst(a.updatedAt, b.updatedAt)),
      )
      .guarded;

  @override
  Future<Invitation?> find(String id) => _guard(() async {
    final doc = await _invitations.doc(id).get();
    final data = doc.data();
    return data == null ? null : Invitation.fromFirestore(id, data);
  });

  @override
  Future<void> save(Invitation invitation) => _guard(() {
    final doc = _invitations.doc(invitation.id);
    final fields = {
      ...invitation.toFirestore(),
      'updatedAt': FieldValue.serverTimestamp(),
    };
    return invitation.isStored
        ? doc.update({
            ...fields,
            if (invitation.isLegacy)
              for (final key in legacyInvitationKeys) key: FieldValue.delete(),
          })
        : doc.set({...fields, 'createdAt': FieldValue.serverTimestamp()});
  });

  @override
  Future<void> delete(String id) => _guard(() async {
    final doc = _invitations.doc(id);
    final replies = (await doc.collection('rsvps').get()).docs;
    for (var start = 0; start < replies.length; start += _batch) {
      final batch = _db.batch();
      for (final reply in replies.skip(start).take(_batch)) {
        batch.delete(reply.reference);
      }
      await batch.commit();
    }
    await doc.delete();
  });

  @override
  Future<void> waitForSync() => _guard(_db.waitForPendingWrites);
}

class FirestoreSiteRepository implements SiteRepository {
  FirestoreSiteRepository(this._db, this._uid, this._api, this._siteDomain);

  final FirebaseFirestore _db;
  final String _uid;
  final ApiClient _api;
  final String _siteDomain;

  @override
  Stream<List<PublishedSite>> watchAll() => _db
      .collection('published_sites')
      .where('userId', isEqualTo: _uid)
      .snapshots()
      .map(
        (snapshot) => [
          for (final doc in snapshot.docs)
            PublishedSite.fromFirestore(
              doc.id,
              doc.data(),
              siteDomain: _siteDomain,
            ),
        ]..sort((a, b) => _newestFirst(a.deployedAt, b.deployedAt)),
      )
      .guarded;

  @override
  Future<SlugStatus> checkSlug(String slug, {String? invitationId}) =>
      _api.checkSlug(slug, invitationId: invitationId);

  @override
  Future<void> takeDown(String slug) => _api.undeploy(slug);
}

class FirestoreRsvpRepository implements RsvpRepository {
  FirestoreRsvpRepository(this._db, this._uid);

  final FirebaseFirestore _db;
  final String _uid;

  CollectionReference<_Json> _of(String invitationId) => _db
      .collection('users')
      .doc(_uid)
      .collection('invitations')
      .doc(invitationId)
      .collection('rsvps');

  @override
  Stream<List<Rsvp>> watch(String invitationId) => _of(invitationId)
      .snapshots()
      .map(
        (snapshot) => [
          for (final doc in snapshot.docs)
            Rsvp.fromFirestore(doc.id, doc.data()),
        ]..sort((a, b) => _newestFirst(a.createdAt, b.createdAt)),
      )
      .guarded;

  @override
  Future<void> delete(String invitationId, String rsvpId) =>
      _guard(() => _of(invitationId).doc(rsvpId).delete());
}

class FirestoreDeployRepository implements DeployRepository {
  FirestoreDeployRepository(this._db, this._api);

  final FirebaseFirestore _db;
  final ApiClient _api;

  @override
  Future<DeployIntent> createIntent(String invitationId) =>
      _api.createIntent(invitationId);

  @override
  Future<PublishedPage?> deploy(
    String intentId, {
    bool adWatched = false,
    bool adUnavailable = false,
  }) =>
      _api.deploy(intentId, adWatched: adWatched, adUnavailable: adUnavailable);

  @override
  Stream<bool> watchRewarded(String intentId) => _db
      .collection('deploy_intents')
      .doc(intentId)
      .snapshots()
      .map((doc) => doc.data()?['rewarded'] == true)
      .guarded;
}

class FirestoreTemplateRepository implements TemplateRepository {
  FirestoreTemplateRepository(this._db, this._api, [BundledCatalog? bundled])
    : _bundled = bundled ?? BundledCatalog();

  final FirebaseFirestore _db;
  final ApiClient _api;
  final BundledCatalog _bundled;

  @override
  Stream<Catalog> watch({required bool signedIn}) async* {
    final bundled = await _bundled.load();
    yield bundled;
    if (!signedIn) return;
    yield* _db
        .collection('templates')
        .where('status', isEqualTo: 'live')
        .snapshots()
        .map(
          (snapshot) => bundled.merge([
            for (final doc in snapshot.docs)
              TemplateSpec.fromMap(doc.data(), id: doc.id),
          ]),
        )
        // The bundled designs are enough to go on with.
        .handleError((Object _) {});
  }

  @override
  Future<TemplateSpec?> findOld(String id) async {
    try {
      final data = (await _db.collection('templates').doc(id).get()).data();
      return data == null ? null : TemplateSpec.fromMap(data, id: id);
    } on FirebaseException {
      return null; // Removed, or hidden from everyone but the admin.
    }
  }

  @override
  Uri assetUrl(String assetId) => _api.assetUrl(assetId);
}

class FirestoreConfigRepository implements ConfigRepository {
  FirestoreConfigRepository(this._db);

  final FirebaseFirestore _db;

  @override
  Stream<AppConfig> watch() => _db
      .doc('config/app')
      .snapshots()
      .map((doc) => AppConfig.fromFirestore(doc.data()))
      .distinct()
      .guarded;
}
