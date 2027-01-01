// The classes of the plugin may be replaced in a test, and only there.
// ignore_for_file: subtype_of_sealed_class, must_be_immutable

import 'dart:async';
import 'dart:math';

import 'package:cloud_firestore/cloud_firestore.dart';
import 'package:flutter/foundation.dart' show mapEquals;
import 'package:flutter_test/flutter_test.dart';

typedef Json = Map<String, dynamic>;

/// How the server answers. [full] is the daily limit: the SDK goes on trying
/// without a word and gives what the phone has, as it does on Android.
enum Line { online, offline, full }

/// Firestore with the copy a phone keeps of it, as far as the app uses it.
/// Counts what Google would count (firebase.google.com/docs/firestore/pricing):
/// one read for each document a question returns and at least one for each
/// question; for a listener opened again within half an hour only what changed.
class FakeFirestore extends Fake implements FirebaseFirestore {
  /// By path.
  final server = <String, Json>{};
  final _changed = <String, int>{};
  final _phone = <String, Json>{};

  /// What each question last saw of the server, for half an hour.
  final _seen = <String, ({int version, DateTime at})>{};
  final _listeners = <_Listener>[];
  final _waiting = <({void Function() send, Completer<void> done})>[];
  int _version = 0;
  int _ids = 0;

  Line line = Line.online;
  DateTime now = DateTime(2027, 1, 1, 9);
  int reads = 0;
  int writes = 0;

  /// Listeners that cost something when a document changes.
  int get open => _listeners.where((l) => l.online).length;

  /// What the server did by itself, or another phone.
  void put(String path, Json? data) {
    _store(path, data);
    _tell();
  }

  void _store(String path, Json? data) {
    data == null ? server.remove(path) : server[path] = data;
    _changed[path] = ++_version;
  }

  /// The connection comes back, or the next day begins.
  void recover() {
    line = Line.online;
    for (final write in [..._waiting]) {
      write.send();
      write.done.complete();
    }
    _waiting.clear();
    _tell();
  }

  @override
  CollectionReference<Json> collection(String path) => _Collection(this, path);

  @override
  DocumentReference<Json> doc(String path) => _Doc(this, path);

  @override
  WriteBatch batch() => _Batch(this);

  @override
  Future<void> waitForPendingWrites() async {
    await Future.wait([for (final write in _waiting) write.done.future]);
  }

  Future<void> _write(String path, Json? Function(Json? before) change) {
    Json? plain(Json? data, Object? time) => data == null
        ? null
        : {
            for (final MapEntry(:key, :value) in data.entries)
              if (value != FieldValue.delete())
                key: value == FieldValue.serverTimestamp() ? time : value,
          };
    final here = plain(change(_phone[path] ?? server[path]), null);
    here == null ? _phone.remove(path) : _phone[path] = here;
    final done = Completer<void>();
    void send() {
      writes++;
      _store(path, plain(change(server[path]), Timestamp.fromDate(now)));
    }

    if (line == Line.online) {
      send();
      done.complete();
    } else {
      _waiting.add((send: send, done: done));
    }
    scheduleMicrotask(_tell);
    return done.future;
  }

  void _tell() {
    for (final listener in [..._listeners]) {
      listener.update();
    }
  }

  /// Listeners on the phone's own copy see what any question brought.
  void _tellPhone() {
    for (final listener in [..._listeners.where((l) => !l.fromServer)]) {
      listener.update();
    }
  }

  Never _refuse() => throw FirebaseException(
    plugin: 'cloud_firestore',
    code: line == Line.full ? 'resource-exhausted' : 'unavailable',
  );
}

/// One question: a document, or the documents of a collection with a filter.
class _Question {
  _Question(this.db, this.key, this.matches);

  final FakeFirestore db;
  final String key;
  final bool Function(String path, Json data) matches;

  Map<String, Json> _of(Map<String, Json> all) => {
    for (final MapEntry(:key, :value) in all.entries)
      if (matches(key, value)) key: value,
  };

  Map<String, Json> get here => _of(db._phone);

  /// The server's answer, kept on the phone and counted.
  Map<String, Json> ask() {
    final found = _of(db.server);
    final seen = db._seen[key];
    final isRecent =
        seen != null &&
        db.now.difference(seen.at) < const Duration(minutes: 30);
    db.reads += isRecent
        ? found.keys.where((p) => db._changed[p]! > seen.version).length
        : max(1, found.length);
    remember();
    final before = here;
    before.keys.where((p) => !found.containsKey(p)).forEach(db._phone.remove);
    db._phone.addAll(found);
    if (!mapEquals(before, found)) scheduleMicrotask(db._tellPhone);
    return found;
  }

  void remember() => db._seen[key] = (version: db._version, at: db.now);
}

class _Listener {
  _Listener(this.question, this.out, {required this.fromServer});

  final _Question question;
  final void Function(Map<String, Json> docs, {required bool fromCache}) out;
  final bool fromServer;
  int _version = -1;

  FakeFirestore get _db => question.db;
  bool get online => fromServer && _db.line == Line.online;

  void update() {
    if (!online) return out(question.here, fromCache: true);
    if (_version < 0 && question.here.isNotEmpty) {
      out(question.here, fromCache: true);
    }
    // One that stayed open is never counted again as a whole.
    final seen = _db._seen[question.key];
    if (_version >= 0 && seen != null) {
      _db._seen[question.key] = (version: seen.version, at: _db.now);
    }
    final found = question.ask();
    _version = _db._version;
    out(found, fromCache: false);
  }

  void open() => _db._listeners.add(this);

  void close() {
    _db._listeners.remove(this);
    if (_version >= 0) question.remember();
  }
}

Stream<T> _listen<T>(
  _Question question,
  ListenSource source,
  T Function(Map<String, Json> docs, bool fromCache) read,
) {
  late final StreamController<T> out;
  late final listener = _Listener(
    question,
    (docs, {required fromCache}) => out.add(read(docs, fromCache)),
    fromServer: source != ListenSource.cache,
  );
  out = StreamController(
    onListen: () {
      listener.open();
      scheduleMicrotask(listener.update);
    },
    // A future of this zone, so that it ends within the time of a test.
    onCancel: () async => listener.close(),
  );
  return out.stream;
}

class _Query extends Fake implements Query<Json> {
  _Query(this.db, this.path, [this._filters = const {}]);

  final FakeFirestore db;
  final String path;
  final Map<String, bool Function(Json data)> _filters;

  _Question get _question => _Question(
    db,
    '$path ${_filters.keys.join(' ')}',
    (doc, data) =>
        doc.startsWith('$path/') &&
        !doc.substring(path.length + 1).contains('/') &&
        _filters.values.every((accepts) => accepts(data)),
  );

  @override
  Query<Json> where(
    Object field, {
    Object? isEqualTo,
    Object? isNotEqualTo,
    Object? isLessThan,
    Object? isLessThanOrEqualTo,
    Object? isGreaterThan,
    Object? isGreaterThanOrEqualTo,
    Object? arrayContains,
    Iterable<Object?>? arrayContainsAny,
    Iterable<Object?>? whereIn,
    Iterable<Object?>? whereNotIn,
    bool? isNull,
  }) => _Query(db, path, {
    ..._filters,
    '$field $isEqualTo $isGreaterThan': (data) => isGreaterThan == null
        ? data[field] == isEqualTo
        : (data[field] as Timestamp?)?.compareTo(isGreaterThan as Timestamp) ==
              1,
  });

  @override
  Stream<QuerySnapshot<Json>> snapshots({
    bool includeMetadataChanges = false,
    ListenSource source = ListenSource.defaultSource,
  }) => _listen(
    _question,
    source,
    (docs, fromCache) => _Found(db, docs, fromCache: fromCache),
  );

  @override
  Future<QuerySnapshot<Json>> get([GetOptions? options]) async {
    final cached = options?.source == Source.cache || db.line != Line.online;
    if (cached && options?.source == Source.server) db._refuse();
    final docs = cached ? _question.here : _question.ask();
    return _Found(db, docs, fromCache: cached);
  }

  @override
  AggregateQuery count() => _Count(this);
}

class _Collection extends _Query implements CollectionReference<Json> {
  _Collection(super.db, super.path);

  @override
  DocumentReference<Json> doc([String? id]) =>
      _Doc(db, '$path/${id ?? 'new-${++db._ids}'}');
}

class _Count extends Fake implements AggregateQuery {
  _Count(this._query);

  final _Query _query;

  @override
  Future<AggregateQuerySnapshot> get({
    AggregateSource source = AggregateSource.server,
  }) async {
    final db = _query.db;
    if (db.line != Line.online) db._refuse();
    final count = _query._question._of(db.server).length;
    db.reads += max(1, (count / 1000).ceil());
    return _Counted(count);
  }
}

class _Counted extends Fake implements AggregateQuerySnapshot {
  _Counted(this.count);

  @override
  final int count;
}

class _Doc extends Fake implements DocumentReference<Json> {
  _Doc(this.db, this.path);

  final FakeFirestore db;
  @override
  final String path;

  @override
  String get id => path.split('/').last;

  _Question get _question => _Question(db, path, (doc, _) => doc == path);

  @override
  CollectionReference<Json> collection(String name) =>
      _Collection(db, '$path/$name');

  @override
  Stream<DocumentSnapshot<Json>> snapshots({
    bool includeMetadataChanges = false,
    ListenSource source = ListenSource.defaultSource,
  }) => _listen(
    _question,
    source,
    (docs, fromCache) => _Snapshot(this, docs[path], fromCache: fromCache),
  );

  @override
  Future<DocumentSnapshot<Json>> get([GetOptions? options]) async {
    final source = options?.source ?? Source.serverAndCache;
    final cached = source == Source.cache || db.line != Line.online;
    final docs = cached ? _question.here : _question.ask();
    // A document the phone has never seen is not "missing" without the server.
    if (cached && (docs.isEmpty || source == Source.server)) {
      throw FirebaseException(plugin: 'cloud_firestore', code: 'unavailable');
    }
    return _Snapshot(this, docs[path], fromCache: cached);
  }

  @override
  Future<void> set(Json data, [SetOptions? options]) =>
      db._write(path, (_) => data);

  @override
  Future<void> update(Map<Object, Object?> data) => db._write(
    path,
    (before) => {...?before, ...data.cast<String, Object?>()},
  );

  @override
  Future<void> delete() => db._write(path, (_) => null);
}

class _Batch extends Fake implements WriteBatch {
  _Batch(this._db);

  final FakeFirestore _db;
  final _deletes = <String>[];

  @override
  void delete(DocumentReference document) => _deletes.add(document.path);

  @override
  Future<void> commit() =>
      Future.wait([for (final path in _deletes) _db._write(path, (_) => null)]);
}

class _Metadata extends Fake implements SnapshotMetadata {
  _Metadata({required this.isFromCache});

  @override
  final bool isFromCache;
}

class _Found extends Fake implements QuerySnapshot<Json> {
  _Found(FakeFirestore db, Map<String, Json> found, {required bool fromCache})
    : metadata = _Metadata(isFromCache: fromCache),
      docs = [
        for (final MapEntry(:key, :value) in found.entries)
          _FoundDoc(_Doc(db, key), value, fromCache: fromCache),
      ];

  @override
  final SnapshotMetadata metadata;
  @override
  final List<QueryDocumentSnapshot<Json>> docs;
}

class _Snapshot extends Fake implements DocumentSnapshot<Json> {
  _Snapshot(this.reference, this._data, {required bool fromCache})
    : metadata = _Metadata(isFromCache: fromCache);

  final Json? _data;
  @override
  final DocumentReference<Json> reference;
  @override
  final SnapshotMetadata metadata;

  @override
  String get id => reference.id;
  @override
  bool get exists => _data != null;
  @override
  Json? data() => _data;
}

class _FoundDoc extends _Snapshot implements QueryDocumentSnapshot<Json> {
  _FoundDoc(super.reference, super._data, {required super.fromCache});

  @override
  Json data() => _data!;
}
