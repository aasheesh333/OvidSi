import 'dart:async';

import 'package:flutter/foundation.dart';

import '../failure.dart';

enum SavePhase {
  /// Nothing was changed yet.
  idle,

  /// Changed, and about to be saved.
  pending,
  saving,
  saved,

  /// Kept on this phone; sent once there is a connection.
  savedOffline,

  /// A name is missing, so it cannot be stored yet.
  incomplete,
  failed,
}

@immutable
class SaveStatus {
  const SaveStatus(this.phase, [this.failure]);

  static const idle = SaveStatus(SavePhase.idle);

  final SavePhase phase;
  final AppFailure? failure;

  /// A short line for the form; '' while there is nothing to say.
  String get label => switch (phase) {
    SavePhase.idle => '',
    SavePhase.pending || SavePhase.saving => 'Saving',
    SavePhase.saved => 'Saved',
    SavePhase.savedOffline => 'Saved on this phone',
    SavePhase.incomplete => 'Add a name to save',
    SavePhase.failed => failure?.message ?? 'Not saved',
  };

  @override
  bool operator ==(Object other) =>
      other is SaveStatus && other.phase == phase && other.failure == failure;

  @override
  int get hashCode => Object.hash(phase, failure);
}

/// Saves the latest value shortly after typing stops, and at least every few
/// seconds while it goes on.
class Autosaver<T> {
  Autosaver({
    required this._save,
    required this._onStatus,
    required this._canSave,
    this.quiet = const Duration(milliseconds: 700),
    this.longest = const Duration(seconds: 5),
    this.patience = const Duration(seconds: 4),
  });

  final Future<void> Function(T value) _save;
  final void Function(SaveStatus status) _onStatus;
  final bool Function(T value) _canSave;

  /// How long typing must pause.
  final Duration quiet;

  /// How long a change may wait while typing goes on.
  final Duration longest;

  /// How long the server may take before the save counts as made offline.
  final Duration patience;

  Timer? _quietTimer;
  Timer? _longTimer;
  ({T value})? _waiting;
  int _turn = 0;
  bool _closed = false;

  void add(T value) {
    _waiting = (value: value);
    _quietTimer?.cancel();
    if (!_canSave(value)) {
      _longTimer?.cancel();
      _longTimer = null;
      _report(const SaveStatus(SavePhase.incomplete));
      return;
    }
    _report(const SaveStatus(SavePhase.pending));
    _quietTimer = Timer(quiet, flush);
    _longTimer ??= Timer(longest, flush);
  }

  /// Saves now. Completes when the value is stored, on the server or, without
  /// a connection, on this phone. Failures are reported through the status.
  Future<void> flush() async {
    _quietTimer?.cancel();
    _longTimer?.cancel();
    _longTimer = null;
    final waiting = _waiting;
    if (waiting == null || !_canSave(waiting.value)) return;
    _waiting = null;
    final turn = ++_turn;
    void report(SaveStatus status) {
      if (turn == _turn && _waiting == null) _report(status);
    }

    report(const SaveStatus(SavePhase.saving));
    final saved = _save(waiting.value).then<void>(
      (_) => report(const SaveStatus(SavePhase.saved)),
      onError: (Object error) =>
          report(SaveStatus(SavePhase.failed, AppFailure.from(error))),
    );
    await saved.timeout(
      patience,
      onTimeout: () => report(const SaveStatus(SavePhase.savedOffline)),
    );
  }

  /// Saves what is left and stops reporting.
  Future<void> close() {
    _closed = true;
    return flush();
  }

  void _report(SaveStatus status) {
    if (!_closed) _onStatus(status);
  }
}
