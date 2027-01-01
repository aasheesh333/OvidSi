import 'dart:async';

import 'package:fake_async/fake_async.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:ovidsi/data/controllers/autosaver.dart';
import 'package:ovidsi/data/failure.dart';

void main() {
  late List<String> saved;
  late List<SavePhase> phases;
  late Future<void> Function(String) store;

  Autosaver<String> saver() => Autosaver(
    save: (value) {
      saved.add(value);
      return store(value);
    },
    canSave: (value) => value.isNotEmpty,
    onStatus: (status) => phases.add(status.phase),
  );

  setUp(() {
    saved = [];
    phases = [];
    store = (_) async {};
  });

  test(
    'saves the last value once typing stops',
    () => fakeAsync((async) {
      final s = saver();
      for (final value in ['A', 'An', 'Ana']) {
        s.add(value);
        async.elapse(const Duration(milliseconds: 300));
      }
      expect(saved, isEmpty);
      async.elapse(const Duration(seconds: 1));
      expect(saved, ['Ana']);
      expect(phases.last, SavePhase.saved);
    }),
  );

  test(
    'does not wait for ever while typing goes on',
    () => fakeAsync((async) {
      final s = saver();
      for (var i = 0; i < 20; i++) {
        s.add('v$i');
        async.elapse(const Duration(milliseconds: 300));
      }
      expect(saved, hasLength(1));
    }),
  );

  test(
    'says so when it is kept offline, and again once sent',
    () => fakeAsync((async) {
      final server = Completer<void>();
      store = (_) => server.future;
      final s = saver()..add('A');
      async.elapse(const Duration(seconds: 6));
      expect(phases.last, SavePhase.savedOffline);
      server.complete();
      async.flushMicrotasks();
      expect(phases.last, SavePhase.saved);
      unawaited(s.close());
    }),
  );

  test(
    'an older answer does not cover a newer change',
    () => fakeAsync((async) {
      final first = Completer<void>();
      store = (value) => value == 'A' ? first.future : Future.value();
      final s = saver()..add('A');
      async.elapse(const Duration(seconds: 1));
      s.add('B');
      first.complete();
      async.flushMicrotasks();
      expect(phases.last, SavePhase.pending);
      async.elapse(const Duration(seconds: 1));
      expect(saved, ['A', 'B']);
      expect(phases.last, SavePhase.saved);
    }),
  );

  test(
    'a refused save is reported',
    () => fakeAsync((async) {
      store = (_) => Future.error(AppFailure.notAllowed);
      saver().add('A');
      async.elapse(const Duration(seconds: 1));
      expect(phases.last, SavePhase.failed);
    }),
  );

  test(
    'waits for a value that can be stored',
    () => fakeAsync((async) {
      saver().add('');
      async.elapse(const Duration(seconds: 10));
      expect(saved, isEmpty);
      expect(phases, [SavePhase.incomplete]);
    }),
  );

  test(
    'leaving saves at once',
    () => fakeAsync((async) {
      final s = saver()..add('A');
      unawaited(s.close());
      async.flushMicrotasks();
      expect(saved, ['A']);
      expect(phases, [SavePhase.pending]);
    }),
  );
}
