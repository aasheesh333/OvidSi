import 'dart:async';
import 'dart:convert';

import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../models/details.dart';
import '../models/invitation.dart';
import '../models/vocabulary.dart';
import '../providers.dart';
import '../repositories/phone_store.dart';

/// What the signed-in person typed on this phone and the server does not have
/// yet. Another person who signs in does not see it.
final draftsProvider = Provider<Drafts>((ref) {
  final drafts = Drafts(
    ref.watch(backendProvider).phone,
    ref.watch(userBackendProvider)?.uid,
  );
  ref.onDispose(drafts.close);
  return drafts;
});

/// Kept in a file, so a form is still there after Android has ended the app.
class Drafts {
  Drafts(this._phone, this._uid);

  final PhoneStore _phone;
  final String? _uid;

  /// Read once. Wait for it before asking for anything.
  late final Future<void> ready = _load();

  /// New and not changed yet, so not worth keeping.
  final _opened = <String, Invitation>{};
  final _invitations = <String, Invitation>{};
  final _profiles = <Occasion, Details>{};
  final _deleted = <String>{};
  final _changes = StreamController<void>.broadcast();

  Map<Occasion, Details> get profiles => Map.unmodifiable(_profiles);

  Invitation? invitation(String id) => _invitations[id] ?? _opened[id];

  /// [invitation] was changed on this phone and is not on its way yet.
  bool isUnsent(String id) => _invitations.containsKey(id);

  void open(Invitation invitation) => _opened[invitation.id] = invitation;

  Future<void> keep(Invitation invitation) {
    if (wasDeleted(invitation.id)) return Future.value();
    _opened.remove(invitation.id);
    _invitations[invitation.id] = invitation;
    return _store();
  }

  void remove(String id) {
    _opened.remove(id);
    if (_invitations.remove(id) == null) return;
    unawaited(_store().catchError(_report));
  }

  /// A form that is still open must not bring the invitation back.
  void delete(String id) {
    _deleted.add(id);
    remove(id);
  }

  bool wasDeleted(String id) => _deleted.contains(id);

  Future<void> keepProfile(Details details) {
    _profiles[details.occasion] = details;
    return _store();
  }

  void removeProfile(Occasion occasion) {
    if (_profiles.remove(occasion) == null) return;
    unawaited(_store().catchError(_report));
  }

  /// [stored] with the changes that were not sent yet, new ones first, and
  /// again after each change here. When the server cannot be asked, what is on
  /// this phone comes before the failure.
  Stream<List<Invitation>> over(Stream<List<Invitation>> stored) {
    late final StreamController<List<Invitation>> out;
    StreamSubscription<void>? server;
    StreamSubscription<void>? here;
    List<Invitation>? latest;
    void show() => out.add(_merge(latest));
    out = StreamController(
      onListen: () async {
        await ready;
        if (!out.hasListener) return;
        here = _changes.stream.listen((_) {
          if (latest != null) show();
        });
        server = stored.listen(
          (list) {
            latest = list;
            show();
          },
          onError: (Object error) {
            if (latest == null && _invitations.isNotEmpty) show();
            out.addError(error);
          },
        );
      },
      onCancel: () {
        unawaited(here?.cancel());
        return server?.cancel();
      },
    );
    return out.stream;
  }

  List<Invitation> _merge(List<Invitation>? stored) {
    final known = {for (final invitation in stored ?? const []) invitation.id};
    return [
      for (final draft in _invitations.values)
        // One that was stored and is gone was deleted on another phone.
        if (!known.contains(draft.id) && (stored == null || !draft.isStored))
          draft,
      for (final invitation in stored ?? const <Invitation>[])
        withDraft(invitation),
    ];
  }

  /// What the person typed, on top of what only the server writes.
  Invitation withDraft(Invitation stored) {
    final draft = _invitations[stored.id];
    return draft == null
        ? stored
        : stored.copyWith(
            templateId: draft.templateId,
            slug: draft.slug,
            details: draft.details,
          );
  }

  void close() => unawaited(_changes.close());

  Future<void> _load() async {
    final uid = _uid;
    if (uid == null) return;
    try {
      final text = await _phone.read(draftsName(uid));
      if (text == null) return;
      final json = jsonDecode(text) as Map<String, Object?>;
      for (final MapEntry(key: id, :value)
          in (json['invitations']! as Map).entries) {
        final {'data': data as Map, 'stored': stored as bool} = value as Map;
        final invitation = Invitation.fromFirestore(
          id as String,
          data.cast<String, Object?>(),
        );
        _invitations.putIfAbsent(
          id,
          () => invitation.copyWith(
            isStored: stored,
            isLegacy: value['legacy'] == true,
          ),
        );
      }
      for (final data in json['profiles']! as List) {
        final details = Details.fromFirestore(
          (data as Map).cast<String, Object?>(),
        );
        _profiles.putIfAbsent(details.occasion, () => details);
      }
    } on Object catch (error) {
      // A damaged file must not stop the app.
      _report(error);
    }
  }

  Future<void> _store() {
    if (!_changes.isClosed) _changes.add(null);
    final uid = _uid;
    if (uid == null) return Future.value();
    final name = draftsName(uid);
    if (_invitations.isEmpty && _profiles.isEmpty) return _phone.remove(name);
    return _phone.write(
      name,
      jsonEncode({
        'invitations': {
          for (final MapEntry(key: id, value: invitation)
              in _invitations.entries)
            id: {
              'data': invitation.toFirestore(),
              'stored': invitation.isStored,
              'legacy': invitation.isLegacy,
            },
        },
        'profiles': [
          for (final details in _profiles.values) details.toFirestore(),
        ],
      }),
    );
  }

  static void _report(Object error) =>
      debugPrint('Unsent changes on this phone: $error');
}
