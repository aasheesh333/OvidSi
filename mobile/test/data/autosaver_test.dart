import 'dart:async';
import 'dart:math';

import 'package:fake_async/fake_async.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:ovidsi/data/controllers/autosaver.dart';
import 'package:ovidsi/data/failure.dart';

void main() {
  late List<String> sent;
  late List<SavePhase> phases;

  /// What the phone would still have after a restart.
  String? kept;
  late bool phoneIsFull;
  late Future<void> Function(String) server;

  Autosaver<String> saver({String? stored}) => Autosaver(
    keep: (value) async {
      if (phoneIsFull) throw Exception('no space left');
      kept = value;
    },
    send: (value) {
      sent.add(value);
      return server(value);
    },
    canSend: (value) => value.isNotEmpty,
    same: (a, b) => a == b,
    onStatus: (status) => phases.add(status.phase),
    stored: stored,
  );

  setUp(() {
    sent = [];
    phases = [];
    kept = null;
    phoneIsFull = false;
    server = (_) async {};
  });

  void timed(String name, void Function(FakeAsync async) body) =>
      test(name, () => fakeAsync(body));

  const second = Duration(seconds: 1);

  timed('the phone has a change at once, the server after a pause', (async) {
    final s = saver();
    for (final value in ['A', 'An', 'Ana']) {
      s.add(value);
      async.elapse(const Duration(milliseconds: 300));
    }
    expect(kept, isNull);
    async.elapse(second);
    expect(kept, 'Ana');
    expect(phases.last, SavePhase.savedOffline);
    expect(sent, isEmpty);
    async.elapse(s.quiet);
    expect(sent, ['Ana']);
    expect(phases.last, SavePhase.saved);
    expect(kept, isNull, reason: 'the server has it');
  });

  // 31 fields of 18 letters, a letter every 200 to 330 ms, a few seconds to
  // look for the next field, and one long break.
  timed('a whole form is a handful of writes', (async) {
    final random = Random(7);
    final s = saver();
    for (var field = 0; field < 31; field++) {
      for (var letter = 0; letter < 18; letter++) {
        s.add('$field.$letter');
        async.elapse(Duration(milliseconds: 200 + random.nextInt(130)));
      }
      async.elapse(
        field == 15
            ? const Duration(minutes: 1)
            : Duration(seconds: 2 + random.nextInt(6)),
      );
    }
    unawaited(s.close());
    async.flushMicrotasks();
    expect(sent, ['15.17', '30.17']);
  });

  timed('nothing is sent when nothing changed', (async) {
    final s = saver(stored: 'A')..add('A');
    async.elapse(const Duration(minutes: 1));
    s
      ..add('AB')
      ..add('A');
    async.elapse(const Duration(minutes: 1));
    unawaited(s.flush());
    unawaited(s.close());
    async.flushMicrotasks();
    expect(sent, isEmpty);
    expect(kept, isNull);
  });

  timed('offline the changes do not pile up as writes', (async) {
    final line = Completer<void>();
    server = (_) => line.future;
    final s = saver();
    for (var i = 0; i < 10; i++) {
      s.add('v$i');
      async.elapse(const Duration(seconds: 30));
    }
    expect(sent, ['v0']);
    expect(kept, 'v9');
    expect(phases.last, SavePhase.savedOffline);
    line.complete();
    async.elapse(s.quiet);
    expect(sent, ['v0', 'v9']);
    expect(phases.last, SavePhase.saved);
  });

  timed('an older answer does not cover a newer change', (async) {
    final first = Completer<void>();
    server = (value) => value == 'A' ? first.future : Future.value();
    final s = saver()..add('A');
    unawaited(s.flush());
    s.add('B');
    first.complete();
    async.flushMicrotasks();
    expect(phases.last, SavePhase.pending);
    async.elapse(s.quiet);
    expect(sent, ['A', 'B']);
    expect(phases.last, SavePhase.saved);
  });

  timed('a refused save is said, kept, and tried again', (async) {
    server = (_) => Future.error(AppFailure.notAllowed);
    final s = saver()..add('A');
    async.elapse(s.quiet);
    expect(phases.last, SavePhase.failed);
    expect(kept, 'A');
    server = (_) async {};
    unawaited(s.flush());
    async.flushMicrotasks();
    expect(sent, ['A', 'A']);
    expect(phases.last, SavePhase.saved);
    expect(kept, isNull);
  });

  timed('without a name it stays on the phone', (async) {
    final s = saver(stored: 'A')..add('');
    async.elapse(const Duration(minutes: 1));
    expect(sent, isEmpty);
    expect(kept, '');
    expect(phases, [SavePhase.incomplete]);
    unawaited(s.close());
  });

  timed('leaving sends at once', (async) {
    unawaited((saver()..add('A')).close());
    async.flushMicrotasks();
    expect(sent, ['A']);
    expect(phases, [SavePhase.pending]);
  });

  timed('a full phone sends at once instead', (async) {
    phoneIsFull = true;
    saver().add('A');
    async.elapse(second);
    expect(sent, ['A']);
    expect(phases.last, SavePhase.saved);
  });
}
