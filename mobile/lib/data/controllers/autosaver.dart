import 'dart:async';

import 'package:flutter/foundation.dart';

import '../failure.dart';

enum SavePhase {
  /// Nothing was changed yet.
  idle,

  /// Changed a moment ago.
  pending,
  saving,

  /// The server has it.
  saved,

  /// Kept on this phone. It is sent after a pause in typing, or once there is a
  /// connection.
  savedOffline,

  /// A name is missing, so it stays on this phone.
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

/// Keeps a form safe with as few writes to the server as possible. The phone
/// has every change a second after it was made; the server gets the latest
/// value once typing has stopped for a while, or at [flush]. A value the server
/// has already is never sent again.
class Autosaver<T> {
  Autosaver({
    required this._keep,
    required this._send,
    required this._onStatus,
    required this._canSend,
    required this._same,
    T? stored,
    this.settle = const Duration(seconds: 1),
    this.quiet = const Duration(seconds: 20),
    this.patience = const Duration(seconds: 4),
  }) : _stored = stored == null ? null : (value: stored);

  /// Keeps a value on this phone; null once there is nothing left to send.
  final Future<void> Function(T? value) _keep;
  final Future<void> Function(T value) _send;
  final void Function(SaveStatus status) _onStatus;
  final bool Function(T value) _canSend;

  /// Nothing would change for the server.
  final bool Function(T a, T b) _same;

  /// How long typing must pause before the phone keeps a change.
  final Duration settle;

  /// How long typing must pause before the change is sent.
  final Duration quiet;

  /// How long the server may take before the save counts as made offline.
  final Duration patience;

  Timer? _keepTimer;
  Timer? _quietTimer;

  /// Changed and not sent yet.
  ({T value})? _waiting;

  /// What the server has confirmed, and the send that brought it there.
  ({T value})? _stored;
  int _storedTurn = 0;

  /// Sends the server has not answered, oldest first.
  final _open = <({T value})>[];
  int _turn = 0;
  bool _closed = false;
  SavePhase _phase = SavePhase.idle;

  void add(T value) {
    _stopTimers();
    // What the server has, or is about to have.
    if (_open.lastOrNull ?? _stored case final sent?
        when _same(sent.value, value)) {
      // Typed and taken back.
      final changed = _waiting != null;
      _waiting = null;
      if (changed) unawaited(_keepNow(null));
      if (_open.isEmpty) _report(const SaveStatus(SavePhase.saved));
      return;
    }
    _waiting = (value: value);
    _keepTimer = Timer(settle, () => unawaited(_keepWaiting()));
    if (!_canSend(value)) {
      _report(const SaveStatus(SavePhase.incomplete));
      return;
    }
    _report(const SaveStatus(SavePhase.pending));
    _quietTimer = Timer(quiet, _sendAfterPause);
  }

  /// Sends now. Completes when the value is stored, on the server or, without
  /// a connection, on this phone. Failures are reported through the status.
  Future<void> flush() async {
    _stopTimers();
    final waiting = _waiting;
    if (waiting == null) return;
    if (!_canSend(waiting.value)) return _keepWaiting();
    _waiting = null;
    _open.add(waiting);
    final turn = ++_turn;
    bool isLatest() => turn == _turn && _waiting == null;

    if (_phase != SavePhase.savedOffline) {
      _report(const SaveStatus(SavePhase.saving));
    }
    final answered = _send(waiting.value).then<void>(
      (_) {
        _open.remove(waiting);
        // The server takes them in the order they were sent.
        if (turn > _storedTurn) {
          _stored = waiting;
          _storedTurn = turn;
        }
        isLatest() ? _report(const SaveStatus(SavePhase.saved)) : _sendLater();
      },
      onError: (Object error) {
        _open.remove(waiting);
        if (!isLatest()) return _sendLater();
        // Stays here; the next change or the next flush tries again.
        _waiting = waiting;
        unawaited(_keepNow(waiting.value));
        _report(SaveStatus(SavePhase.failed, AppFailure.from(error)));
      },
    );
    // From here on Firestore keeps it on the phone until the server has it.
    unawaited(_keepNow(null));
    await answered.timeout(
      patience,
      onTimeout: () {
        if (isLatest()) _report(const SaveStatus(SavePhase.savedOffline));
      },
    );
  }

  /// Saves what is left and stops reporting.
  Future<void> close() {
    _closed = true;
    return flush();
  }

  /// Offline every send would wait in a queue and count as one write each
  /// later, so a pause sends nothing while an answer is missing.
  void _sendAfterPause() {
    if (_open.isEmpty) unawaited(flush());
  }

  /// An answer came while something newer was waiting.
  void _sendLater() {
    final waiting = _waiting;
    if (_closed || _open.isNotEmpty || waiting == null) return;
    if (!_canSend(waiting.value) || (_quietTimer?.isActive ?? false)) return;
    _quietTimer = Timer(quiet, _sendAfterPause);
  }

  Future<void> _keepWaiting() async {
    final waiting = _waiting;
    if (waiting == null) return;
    final kept = await _keepNow(waiting.value);
    if (_waiting != waiting || !_canSend(waiting.value)) return;
    if (kept) {
      _report(const SaveStatus(SavePhase.savedOffline));
    } else {
      await flush();
    }
  }

  /// false when the phone could not keep it, for example because it is full.
  Future<bool> _keepNow(T? value) async {
    try {
      await _keep(value);
      return true;
    } on Exception catch (error) {
      debugPrint('Not kept on this phone: $error');
      return false;
    }
  }

  void _stopTimers() {
    _keepTimer?.cancel();
    _quietTimer?.cancel();
  }

  void _report(SaveStatus status) {
    _phase = status.phase;
    if (!_closed) _onStatus(status);
  }
}
