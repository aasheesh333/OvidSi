import 'dart:async';
import 'dart:convert';

import 'package:cloud_firestore/cloud_firestore.dart';
import 'package:flutter/foundation.dart';

import '../api/api_client.dart';
import '../failure.dart';
import '../models/app_config.dart';
import '../models/catalog.dart';
import '../models/deploy_intent.dart';
import '../models/details.dart';
import '../models/details_legacy.dart';
import '../models/invitation.dart';
import '../models/published_site.dart';
import '../models/registry.dart';
import '../models/rsvp.dart';
import '../models/template.dart';
import '../models/text.dart';
import '../models/user_account.dart';
import '../models/vocabulary.dart';
import '../repositories/auth_repository.dart';
import '../repositories/backend.dart';
import '../repositories/user_backend.dart';
import '../repositories/bundled_catalog.dart';
import '../repositories/phone_store.dart';
import 'firebase_auth_repository.dart';
import 'firestore_reader.dart';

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
  FirestoreAccountRepository(
    this._db,
    this._reader,
    this._user,
    this._auth,
    this._api,
    this._phone,
  );

  final FirebaseFirestore _db;
  final FirestoreReader _reader;
  final AuthUser _user;
  final FirebaseAuthRepository _auth;
  final ApiClient _api;
  final PhoneStore _phone;

  /// There is a document, or there was one. Created once, for a person who is
  /// new; one that disappears later was deleted with the account, and writing
  /// it again would bring the name and email back.
  bool _hadDocument = false;

  DocumentReference<Json> get _doc => _db.collection('users').doc(_user.uid);

  /// The name set during sign-up arrives a moment after the sign-in.
  AuthUser get _now => _auth.current ?? _user;

  UserAccount _read(DocumentSnapshot<Json> snapshot) {
    final account = UserAccount.fromFirestore(_user.uid, snapshot.data());
    return account.copyWith(
      displayName: account.displayName.isEmpty ? _now.displayName : null,
      email: account.email.isEmpty ? _now.email : null,
    );
  }

  @override
  Stream<UserAccount> watch() => _reader.doc(_doc).map((snapshot) {
    if (snapshot.exists) {
      _hadDocument = true;
    } else if (!_hadDocument) {
      unawaited(
        _create().catchError((Object error) {
          debugPrint('The account was not created yet: $error');
        }),
      );
    }
    return _read(snapshot);
  }).distinct();

  Future<void> _create() => _guard(() async {
    _hadDocument = true;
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

  Future<void> _update(Json fields) => _guard(
    () => _doc.update({...fields, 'updatedAt': FieldValue.serverTimestamp()}),
  );

  @override
  Future<void> delete() => _guard(() async {
    _hadDocument = true;
    await _auth.revokeApple();
    await _api.deleteAccount();
    await _phone.remove(draftsName(_user.uid));
    await _auth.signOut();
  });
}

class FirestoreProfileRepository implements ProfileRepository {
  FirestoreProfileRepository(FirebaseFirestore db, this._reader, String uid)
    : _profiles = db.collection('users').doc(uid).collection('profile');

  final FirestoreReader _reader;
  final CollectionReference<Json> _profiles;

  @override
  Stream<Map<Occasion, Details>> watchAll({bool confirmed = false}) => _reader
      .docs(_profiles, confirmed: confirmed)
      .map(
        (docs) => {
          // Also of a category this app has not heard of yet.
          for (final doc in docs)
            if (Registry.isCategoryId(doc.id))
              Occasion(doc.id): Details.fromFirestore(doc.data()),
        },
      )
      .distinct(mapEquals);

  @override
  Future<Details?> find(Occasion occasion) async {
    final data = await _reader.read(_profiles.doc(occasion.id));
    return data == null ? null : Details.fromFirestore(data);
  }

  @override
  Future<void> save(Details details) => _guard(
    () => _profiles.doc(details.occasion.id).set({
      ...details.toFirestore(),
      'updatedAt': FieldValue.serverTimestamp(),
    }),
  );
}

class FirestoreInvitationRepository implements InvitationRepository {
  FirestoreInvitationRepository(this._db, this._reader, String uid)
    : _invitations = _db.collection('users').doc(uid).collection('invitations');

  final FirebaseFirestore _db;
  final FirestoreReader _reader;
  final CollectionReference<Json> _invitations;

  static const _batch = 400;

  @override
  String newId() => _invitations.doc().id;

  @override
  Stream<List<Invitation>> watchAll({bool confirmed = false}) => _reader
      .docs(_invitations, confirmed: confirmed)
      .map(
        (docs) => [
          for (final doc in docs) Invitation.fromFirestore(doc.id, doc.data()),
        ]..sort((a, b) => _newestFirst(a.updatedAt, b.updatedAt)),
      )
      .changes;

  @override
  Future<Invitation?> find(String id) async {
    final data = await _reader.read(_invitations.doc(id));
    return data == null ? null : Invitation.fromFirestore(id, data);
  }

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
    // All of them, so that no guest's name stays behind.
    final replies = await _reader
        .docs(doc.collection('rsvps'), confirmed: true)
        .first;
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
  Future<void> waitForSync() => _guard(_reader.sync);
}

class FirestoreSiteRepository implements SiteRepository {
  FirestoreSiteRepository(
    this._db,
    this._reader,
    this._uid,
    this._api,
    this._siteDomain,
  );

  final FirebaseFirestore _db;
  final FirestoreReader _reader;
  final String _uid;
  final ApiClient _api;
  final String _siteDomain;

  @override
  Stream<List<PublishedSite>> watchAll({bool confirmed = false}) => _reader
      .docs(
        _db.collection('published_sites').where('userId', isEqualTo: _uid),
        confirmed: confirmed,
      )
      .map(
        (docs) => [
          for (final doc in docs)
            PublishedSite.fromFirestore(
              doc.id,
              doc.data(),
              siteDomain: _siteDomain,
            ),
        ]..sort((a, b) => _newestFirst(a.deployedAt, b.deployedAt)),
      )
      .changes;

  @override
  Future<SlugStatus> checkSlug(String slug, {String? invitationId}) =>
      _api.checkSlug(slug, invitationId: invitationId);

  @override
  Future<void> takeDown(String slug) => _api.undeploy(slug);
}

/// Replies only grow in number, so each is read from the server once: the phone
/// keeps what it has seen and asks for what came after the newest of them.
class FirestoreRsvpRepository implements RsvpRepository {
  FirestoreRsvpRepository(this._db, this._reader, this._uid);

  final FirebaseFirestore _db;
  final FirestoreReader _reader;
  final String _uid;

  static const _onThisPhone = GetOptions(source: Source.cache);

  /// The list on the phone is enough to go on with.
  static const _noAnswer = {
    FailureKind.offline,
    FailureKind.timeout,
    FailureKind.dailyLimit,
  };

  CollectionReference<Json> _of(String invitationId) => _db
      .collection('users')
      .doc(_uid)
      .collection('invitations')
      .doc(invitationId)
      .collection('rsvps');

  @override
  Stream<List<Rsvp>> watch(String invitationId) {
    final replies = _of(invitationId);
    late final StreamController<List<Rsvp>> out;
    StreamSubscription<void>? shown;
    StreamSubscription<void>? news;
    var closed = false;

    void show(Stream<Docs> docs) {
      unawaited(shown?.cancel());
      shown = docs.map(_read).listen(out.add, onError: out.addError);
    }

    void readAll() {
      unawaited(news?.cancel());
      show(_reader.docs(replies));
    }

    // One count finds replies that were deleted elsewhere, or dropped from the
    // phone to make room.
    Future<void> compare() async {
      final total = (await replies.count().get()).count;
      final here = (await replies.get(_onThisPhone)).docs.length;
      if (!closed && total != here) readAll();
    }

    Future<void> start() async {
      final kept = (await replies.get(_onThisPhone)).docs;
      if (closed) return;
      final newest = kept
          .map((doc) => doc.data()['createdAt'])
          .whereType<Timestamp>()
          .fold<Timestamp?>(
            null,
            (max, at) => max == null || at.compareTo(max) > 0 ? at : max,
          );
      if (newest == null) return readAll();
      show(
        replies
            .snapshots(source: ListenSource.cache)
            .map((snapshot) => snapshot.docs),
      );
      var compared = false;
      news = _reader
          .docs(
            replies.where('createdAt', isGreaterThan: newest),
            confirmed: true,
          )
          .listen(
            (_) {
              if (compared) return;
              compared = true;
              unawaited(compare().catchError((Object _) {}));
            },
            onError: (Object error) {
              if (!_noAnswer.contains(AppFailure.from(error).kind)) readAll();
            },
          );
    }

    out = StreamController(
      onListen: () => unawaited(start().catchError(out.addError)),
      onCancel: () {
        closed = true;
        unawaited(news?.cancel());
        return shown?.cancel();
      },
    );
    return out.stream.changes;
  }

  List<Rsvp> _read(Docs docs) =>
      [for (final doc in docs) Rsvp.fromFirestore(doc.id, doc.data())]
        ..sort((a, b) => _newestFirst(a.createdAt, b.createdAt));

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

/// Designs come with the app, and from one answer of the Worker for what was
/// added since. The collection itself is never listed: each design in it would
/// cost a read at every start.
class FirestoreTemplateRepository implements TemplateRepository {
  FirestoreTemplateRepository(
    this._db,
    this._api,
    this._phone, [
    BundledCatalog? bundled,
  ]) : _bundled = bundled ?? BundledCatalog(),
       _reader = FirestoreReader.designs(_db);

  final FirebaseFirestore _db;
  final ApiClient _api;
  final PhoneStore _phone;
  final BundledCatalog _bundled;
  final FirestoreReader _reader;

  static const _name = 'catalog';

  /// The server looks for changes only every few minutes itself.
  static const _fresh = Duration(minutes: 10);

  @override
  Stream<Catalog> watch() async* {
    final bundled = await _bundled.load();
    final kept = await _kept();
    yield kept == null ? bundled : _with(bundled, kept.answer);
    final age = kept == null ? null : DateTime.now().difference(kept.at);
    if (age != null && !age.isNegative && age < _fresh) return;

    final Map<String, Object?> answer;
    try {
      answer = await _api.catalog();
      if (answer['templates'] is! List) return;
    } on AppFailure {
      return; // What the phone has is enough to go on with.
    }
    if (kept == null || answer['version'] != kept.answer['version']) {
      yield _with(bundled, answer);
    }
    await _keep(answer);
  }

  /// [bundled] with the designs and the categories of an answer over it.
  Catalog _with(Catalog bundled, Map<String, Object?> answer) {
    final categories = answer['categories'];
    return bundled.merge([
      for (final spec in answer['templates']! as List)
        if (spec is Map && spec['id'] is String)
          TemplateSpec.fromMap(
            spec.cast<String, Object?>(),
            registry: bundled.registry,
          ),
    ], categories: categories is List ? categories : const []);
  }

  Future<({DateTime at, Map<String, Object?> answer})?> _kept() async {
    try {
      final text = await _phone.read(_name);
      if (text == null) return null;
      final {'at': at as int, 'answer': answer as Map} =
          jsonDecode(text) as Map;
      if (answer['templates'] is! List) return null;
      return (
        at: DateTime.fromMillisecondsSinceEpoch(at),
        answer: answer.cast<String, Object?>(),
      );
    } on Object catch (error) {
      debugPrint('The kept list of designs could not be read: $error');
      return null;
    }
  }

  Future<void> _keep(Map<String, Object?> answer) async {
    final at = DateTime.now().millisecondsSinceEpoch;
    try {
      await _phone.write(_name, jsonEncode({'at': at, 'answer': answer}));
    } on Exception catch (error) {
      debugPrint('The list of designs was not kept: $error');
    }
  }

  @override
  Future<TemplateSpec?> find(String id) async {
    try {
      final data = await _reader.read(_db.collection('templates').doc(id));
      return data == null ? null : TemplateSpec.fromMap(data, id: id);
    } on AppFailure catch (failure) {
      // Removed, or hidden from everyone but the admin.
      if (failure.kind == FailureKind.notAllowed) return null;
      rethrow;
    }
  }

  @override
  Uri assetUrl(String assetId) => _api.assetUrl(assetId);
}

class FirestoreConfigRepository implements ConfigRepository {
  FirestoreConfigRepository(this._db);

  final FirebaseFirestore _db;

  @override
  Stream<AppConfig> watch() async* {
    final doc = _db.doc('config/app');
    // The last known switches at once. One read for each start of the app is
    // enough for something that changes a few times a year.
    for (final source in [Source.cache, Source.server]) {
      try {
        final found = await doc.get(GetOptions(source: source));
        yield AppConfig.fromFirestore(found.data());
      } on FirebaseException {
        continue;
      }
    }
  }
}
