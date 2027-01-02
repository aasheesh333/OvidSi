import 'dart:async';

import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/misc.dart' show Override;
import 'package:ovidsi/data/data.dart' show AppConfig;
import 'package:ovidsi/features/preview/page_surface.dart';

/// A page that is only pretended: it remembers what it was asked, and says what a test tells it to say.
class FakePage implements PageSurface {
  FakePage({this.answers = true});

  /// Says `ready` by itself after each `show`, as the real page does.
  final bool answers;

  final _events = StreamController<PageEvent>.broadcast();
  final shown = <({Map<String, Object?> payload, bool opened})>[];
  final rooms = <({double top, double bottom})>[];
  final scrolls = <double>[];
  int replays = 0;
  int builds = 0;
  bool disposed = false;

  /// Drawn in place of the page, for pictures.
  Widget? picture;

  Map<String, Object?> get payload => shown.last.payload;
  Map<String, Object?> get details => (payload['details']! as Map).cast<String, Object?>();

  void say(PageEvent event) => _events.add(event);

  @override
  Stream<PageEvent> get events => _events.stream;

  @override
  Future<void> show(Map<String, Object?> payload, {bool opened = false}) async {
    shown.add((payload: payload, opened: opened));
    if (answers) scheduleMicrotask(() => say(const PageReady()));
  }

  @override
  Future<void> replay() async => replays++;

  @override
  Future<void> setSafeArea({required double top, required double bottom}) async =>
      rooms.add((top: top, bottom: bottom));

  @override
  Future<void> scrollTo(double y) async => scrolls.add(y);

  @override
  Widget build(BuildContext context) {
    builds++;
    return picture ?? const ColoredBox(key: ValueKey('the page'), color: Color(0xFFF6EFE4));
  }

  @override
  void dispose() {
    disposed = true;
    unawaited(_events.close());
  }
}

/// Every surface the app asks for, in order.
class FakePages {
  final made = <FakePage>[];
  final configs = <AppConfig>[];
  bool answers = true;
  Widget? picture;

  FakePage get page => made.single;

  Override get override => pageSurfaceProvider.overrideWithValue((config) {
    configs.add(config);
    final page = FakePage(answers: answers)..picture = picture;
    made.add(page);
    return page;
  });
}
