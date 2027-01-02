import 'dart:async';
import 'dart:convert';

import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../data/data.dart' show AppConfig;
import 'page_surface_none.dart'
    if (dart.library.js_interop) 'page_surface_frame.dart'
    if (dart.library.io) 'page_surface_webview.dart'
    as platform;

/// The finished page of the engine (`assets/engine/preview.html`) somewhere on the screen: in a web view on a phone,
/// in a frame in the web demo, and pretended in tests. The preview screen talks only to this.
///
/// A surface never leaves its page. When the page wants to go elsewhere, that is stopped and told as a [PageLink].
abstract interface class PageSurface {
  /// What the page says, and what became of it.
  Stream<PageEvent> get events;

  /// Shows the page for [payload] (`previewPayload`). With [opened] it starts behind its entrance, as somebody left
  /// it. Answers with [PageReady], or with [PageFailed].
  Future<void> show(Map<String, Object?> payload, {bool opened = false});

  /// Closes the entrance again, so that it can be opened once more.
  Future<void> replay();

  /// Room the app's own buttons take at the upper and the lower edge, in logical pixels. The page keeps its own
  /// floating controls out of it.
  Future<void> setSafeArea({required double top, required double bottom});

  Future<void> scrollTo(double y);

  /// The view. Build it once and keep it in the tree: a screen holds one page at a time.
  Widget build(BuildContext context);

  void dispose();
}

sealed class PageEvent {
  const PageEvent();
}

/// The page is drawn, closed behind its entrance unless it was asked for open.
class PageReady extends PageEvent {
  const PageReady();
}

/// Somebody opened the entrance, which takes [takes] to play.
class PageOpened extends PageEvent {
  const PageOpened(this.takes);
  final Duration takes;
}

class PageScrolled extends PageEvent {
  const PageScrolled(this.y);
  final double y;
}

/// A link in the page was pressed. The page stayed where it is.
class PageLink extends PageEvent {
  const PageLink(this.url);
  final String url;
}

class PageFailed extends PageEvent {
  const PageFailed(this.fault);
  final PageFault fault;
}

enum PageFault {
  /// The web view of this phone is older than the page needs.
  tooOld,

  /// The page did not load, or never answered.
  broken,
}

/// Makes the surface of this device, or null when it has none. Tests put a pretended one here.
final pageSurfaceProvider = Provider<PageSurface? Function(AppConfig config)>((ref) => platform.createPageSurface);

/// Reads what the page posts to `OvidSiHost`. Anything else is nothing: the page shows what people typed, so its
/// messages are taken as data and never trusted.
PageEvent? pageEventOf(Object? message) {
  if (message is! String || message.length > 400) return null;
  final Object? said;
  try {
    said = jsonDecode(message);
  } on FormatException {
    return null;
  }
  if (said is! Map) return null;
  final Map<Object?, Object?> data = said;
  double number(String key, double most) => switch (data[key]) {
    final num n when n.isFinite => n.toDouble().clamp(0, most).toDouble(),
    _ => 0,
  };
  return switch (data['type']) {
    'ready' => const PageReady(),
    'opened' => PageOpened(Duration(milliseconds: number('openMs', 8000).round())),
    'scrolled' => PageScrolled(number('y', 200000)),
    'failed' => const PageFailed(PageFault.broken),
    _ => null,
  };
}

/// The few lines of script the app runs inside the page. They are the same for a web view and for a frame.
abstract final class PageScripts {
  /// The oldest Chromium the bundled engine runs on (it is built for ES2020).
  static const oldestChromium = 80;

  /// Draws the page. The payload travels as text, so nothing in it can be taken for script. Should the engine be
  /// missing, as in a web view that is too old to read it, the page says `failed` instead of staying silent.
  static String show(Map<String, Object?> payload, {bool opened = false}) =>
      '(function(){'
      'var say=function(m){var h=window.OvidSiHost;'
      'if(h&&h.postMessage)h.postMessage(m);else if(window.parent!==window)window.parent.postMessage(m,"*")};'
      'try{history.replaceState(null,"",location.pathname+location.search+"${opened ? '#open' : ''}")}catch(e){}'
      'try{OvidSiEngine.mount(${jsonEncode(jsonEncode(payload))})}'
      'catch(e){say(JSON.stringify({type:"failed"}))}'
      '})()';

  static const replay = 'window.OvidSi&&window.OvidSi.replay()';

  static String safeArea(double top, double bottom) =>
      'window.OvidSi&&window.OvidSi.setSafeArea(${_whole(top)},${_whole(bottom)})';

  static String scrollTo(double y) => 'window.scrollTo(0,${_whole(y)})';

  static int _whole(double value) => value.isFinite ? value.round().clamp(0, 200000) : 0;

  /// The Chromium version in a user agent, or null when it names none.
  static int? chromiumOf(String? userAgent) {
    final version = RegExp(r'Chrome/(\d+)').firstMatch(userAgent ?? '')?.group(1);
    return version == null ? null : int.tryParse(version);
  }
}
