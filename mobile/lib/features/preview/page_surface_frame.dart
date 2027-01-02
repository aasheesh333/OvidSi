import 'dart:async';
import 'dart:js_interop';
import 'dart:js_interop_unsafe';
import 'dart:ui_web' as ui_web;

import 'package:flutter/widgets.dart';

import '../../core/core.dart' show OvColors;
import '../../data/data.dart' show AppConfig;
import 'page_surface.dart';

PageSurface? createPageSurface(AppConfig config) => FramePageSurface();

/// The page in a frame, for the demo that runs in a browser. The frame may run script and open links in a new tab,
/// and nothing else: it cannot take the place of the app around it.
class FramePageSurface implements PageSurface {
  FramePageSurface() {
    globalContext.callMethod('addEventListener'.toJS, 'message'.toJS, _listener);
  }

  static const _page = 'assets/engine/preview.html';

  final _events = StreamController<PageEvent>.broadcast();
  final _loaded = Completer<void>();
  late final JSFunction _listener = _hear.toJS;
  JSObject? _frame;
  bool _closed = false;

  @override
  Stream<PageEvent> get events => _events.stream;

  JSObject? get _window => _frame?.getProperty<JSObject?>('contentWindow'.toJS);

  void _hear(JSObject message) {
    final window = _window;
    if (_closed || window == null || !message.getProperty<JSAny?>('source'.toJS).strictEquals(window).toDart) return;
    final data = message.getProperty<JSAny?>('data'.toJS);
    final event = pageEventOf(data.isA<JSString>() ? (data! as JSString).toDart : null);
    if (event != null) _events.add(event);
  }

  void _run(String script) {
    if (_closed) return;
    try {
      _window?.callMethod('eval'.toJS, script.toJS);
    } on Object catch (error) {
      debugPrint('The preview page did not take a call: $error');
    }
  }

  @override
  Future<void> show(Map<String, Object?> payload, {bool opened = false}) async {
    await _loaded.future;
    _run(PageScripts.show(payload, opened: opened));
  }

  @override
  Future<void> replay() async => _run(PageScripts.replay);

  @override
  Future<void> setSafeArea({required double top, required double bottom}) async =>
      _run(PageScripts.safeArea(top, bottom));

  @override
  Future<void> scrollTo(double y) async => _run(PageScripts.scrollTo(y));

  @override
  Widget build(BuildContext context) => ColoredBox(
    color: OvColors.ground,
    child: HtmlElementView.fromTagName(
      tagName: 'iframe',
      onElementCreated: (element) {
        final frame = _frame = element as JSObject;
        frame
          ..setProperty('title'.toJS, 'Your page'.toJS)
          ..callMethod('setAttribute'.toJS, 'sandbox'.toJS, 'allow-scripts allow-same-origin allow-popups'.toJS)
          ..callMethod(
            'addEventListener'.toJS,
            'load'.toJS,
            (() {
              if (!_loaded.isCompleted) _loaded.complete();
            }).toJS,
          )
          ..setProperty('src'.toJS, ui_web.assetManager.getAssetUrl(_page).toJS);
        frame.getProperty<JSObject>('style'.toJS)
          ..setProperty('border'.toJS, '0'.toJS)
          ..setProperty('width'.toJS, '100%'.toJS)
          ..setProperty('height'.toJS, '100%'.toJS);
      },
    ),
  );

  @override
  void dispose() {
    _closed = true;
    globalContext.callMethod('removeEventListener'.toJS, 'message'.toJS, _listener);
    unawaited(_events.close());
  }
}
