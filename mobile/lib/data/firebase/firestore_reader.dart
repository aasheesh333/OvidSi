import 'dart:async';

import 'package:cloud_firestore/cloud_firestore.dart';
import 'package:flutter/foundation.dart';

import '../failure.dart';

typedef Json = Map<String, dynamic>;
typedef Docs = List<QueryDocumentSnapshot<Json>>;

/// Reads that tell "there is none" from "nobody answered".
///
/// The Firestore SDK does not report that the daily limit is reached. It goes
/// on trying, and meanwhile gives what this phone has, which on a new phone is
/// nothing. Taken for an answer, that would show an empty account and let an
/// empty form replace a full one.
class FirestoreReader {
  /// Documents of one person.
  FirestoreReader.of(FirebaseFirestore db, String uid)
    : this._(db, db.collection('users').doc(uid).collection('profile'));

  /// Designs, which everybody signed in may read.
  FirestoreReader.designs(FirebaseFirestore db)
    : this._(db, db.collection('templates').where('status', isEqualTo: 'live'));

  FirestoreReader._(this._db, this._question);

  final FirebaseFirestore _db;

  /// Anything this person may count, to find out whether the server answers.
  final Query<Json> _question;

  static const _patience = Duration(seconds: 8);
  static const _askLimit = Duration(seconds: 6);
  static const _syncLimit = Duration(seconds: 12);

  /// What this phone has at once, then every change. With [confirmed] only what
  /// the server says. Fails with the reason when there is neither, and goes on
  /// as soon as the server answers.
  Stream<Docs> docs(Query<Json> query, {bool confirmed = false}) => _answers(
    query.snapshots(includeMetadataChanges: true),
    isAnswer: (snapshot) =>
        !snapshot.metadata.isFromCache ||
        (!confirmed && snapshot.docs.isNotEmpty),
  ).map((snapshot) => snapshot.docs);

  /// The same for one document, which may not exist.
  Stream<DocumentSnapshot<Json>> doc(DocumentReference<Json> doc) => _answers(
    doc.snapshots(includeMetadataChanges: true),
    isAnswer: (snapshot) => snapshot.exists || !snapshot.metadata.isFromCache,
  );

  /// Once: the server's copy, or else the one on this phone.
  Future<Json?> read(DocumentReference<Json> doc) async {
    try {
      return (await doc.get()).data();
    } on FirebaseException catch (error) {
      throw error.code == 'unavailable'
          ? await whyNoAnswer()
          : AppFailure.from(error);
    }
  }

  /// Completes when the server has every change made on this phone, and fails
  /// with the reason when that takes too long.
  Future<void> sync() => _db.waitForPendingWrites().timeout(
    _syncLimit,
    onTimeout: () async => throw await whyNoAnswer(writing: true),
  );

  /// Asks the server once, for the price of one read. A count is the only
  /// question whose refusal the SDK passes on.
  Future<AppFailure> whyNoAnswer({bool writing = false}) async {
    try {
      await _question.count().get().timeout(_askLimit);
      // Reads and writes have a limit each. The server is there, and still it
      // has not taken what was written.
      return writing ? AppFailure.dailyLimit : AppFailure.timeout;
    } on TimeoutException {
      return AppFailure.offline;
    } on Exception catch (error) {
      return AppFailure.from(error);
    }
  }

  Stream<T> _answers<T>(
    Stream<T> events, {
    required bool Function(T event) isAnswer,
  }) {
    late final StreamController<T> out;
    StreamSubscription<T>? source;
    Timer? silence;
    void stopWaiting() {
      silence?.cancel();
      silence = null;
    }

    out = StreamController(
      onListen: () {
        silence = Timer(_patience, () async {
          final reason = await whyNoAnswer();
          if (silence != null && !out.isClosed) out.addError(reason);
        });
        source = events.listen(
          (event) {
            if (!isAnswer(event)) return;
            stopWaiting();
            out.add(event);
          },
          onError: (Object error) {
            stopWaiting();
            out.addError(AppFailure.from(error));
          },
        );
      },
      onCancel: () {
        stopWaiting();
        return source?.cancel();
      },
    );
    return out.stream;
  }
}

extension DistinctLists<T> on Stream<List<T>> {
  /// Without repeats, which come when only the state of a document changed.
  Stream<List<T>> get changes => distinct(listEquals);
}
