import 'dart:async';

import 'package:flutter/widgets.dart';

/// How long a listener stays open after its screen went away, so that going
/// back and forth between two tabs does not open it again each time.
const _linger = Duration(seconds: 10);

/// [open] runs only while a screen watches it and the app itself is on the
/// screen. Riverpod pauses the stream of a provider when nobody watches the
/// provider, and when the screen that does is covered by another. The last
/// value stays in the provider meanwhile. Opening again within half an hour
/// costs only what has changed; Firestore counts the rest as read before.
Stream<T> whileShown<T>(Stream<T> Function() open) {
  late final StreamController<T> out;
  StreamSubscription<T>? source;
  AppLifecycleListener? app;
  Timer? closing;
  var watched = true;
  var onScreen = true;

  void close() {
    closing?.cancel();
    unawaited(source?.cancel());
    source = null;
  }

  void update() {
    closing?.cancel();
    if (watched && onScreen) {
      source ??= open().listen(out.add, onError: out.addError);
    } else if (onScreen) {
      closing = Timer(_linger, close);
    } else {
      close();
    }
  }

  out = StreamController(
    onListen: () {
      app = AppLifecycleListener(
        onHide: () {
          onScreen = false;
          update();
        },
        onShow: () {
          onScreen = true;
          update();
        },
      );
      update();
    },
    onPause: () {
      watched = false;
      update();
    },
    onResume: () {
      watched = true;
      update();
    },
    onCancel: () {
      app?.dispose();
      close();
    },
  );
  return out.stream;
}
