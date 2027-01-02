import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:flutter/gestures.dart';
import 'package:flutter/services.dart';
import 'package:flutter/widgets.dart';
import 'package:webview_flutter/webview_flutter.dart';
import 'package:webview_flutter_android/webview_flutter_android.dart';

import '../../core/core.dart' show OvColors;
import '../../data/data.dart' show AppConfig, Device;
import 'page_surface.dart';

/// null where no web view is installed, as in tests.
PageSurface? createPageSurface(AppConfig config) => WebViewPlatform.instance == null ? null : WebViewPageSurface(config);

/// The page in the web view of the phone, locked down:
///
/// - it loads the one page that comes with the app, and every other address is stopped and only reported;
/// - it may not read files or content of the phone, ask for the place, the camera or the microphone, choose files,
///   play sound by itself or be zoomed;
/// - the only thing it can tell the app is one of the four short messages of [pageEventOf].
class WebViewPageSurface implements PageSurface {
  WebViewPageSurface(this._config) {
    _started = _start();
  }

  static const _page = 'assets/engine/preview.html';

  /// How long the page may take to say that it is drawn. Also the time after which a page that cannot run at all,
  /// without saying why, counts as broken.
  static const patience = Duration(seconds: 10);

  final AppConfig _config;
  final _events = StreamController<PageEvent>.broadcast();
  final _loaded = Completer<void>();
  late final WebViewController _web = WebViewController(onPermissionRequest: (request) => request.deny());
  late final Future<void> _started;
  Timer? _waiting;
  bool _closed = false;
  bool _failed = false;

  @override
  Stream<PageEvent> get events => _events.stream;

  Future<void> _start() async {
    try {
      await _web.setJavaScriptMode(JavaScriptMode.unrestricted);
      await _web.setBackgroundColor(OvColors.ground);
      await _web.enableZoom(false);
      await _web.addJavaScriptChannel('OvidSiHost', onMessageReceived: (message) => _hear(message.message));
      await _web.setNavigationDelegate(
        NavigationDelegate(
          onNavigationRequest: (request) {
            if (isOwnPage(request.url)) return NavigationDecision.navigate;
            if (request.isMainFrame) _add(PageLink(request.url));
            return NavigationDecision.prevent;
          },
          onPageFinished: (url) {
            if (isOwnPage(url) && !_loaded.isCompleted) _loaded.complete();
          },
          onWebResourceError: (error) {
            // A picture that is missing is not the end of the page; the page itself is.
            if (error.isForMainFrame ?? false) _fail(PageFault.broken);
          },
        ),
      );
      final android = _web.platform;
      if (android is AndroidWebViewController) {
        await android.setAllowFileAccess(false);
        await android.setAllowContentAccess(false);
        await android.setGeolocationEnabled(false);
        await android.setMediaPlaybackRequiresUserGesture(true);
        await android.setMixedContentMode(MixedContentMode.neverAllow);
        await android.setOnShowFileSelector(null);
        // Guests see the page in a browser, which does not enlarge it with the text of the system.
        await android.setTextZoom(100);
        await android.setOverScrollMode(WebViewOverScrollMode.never);
        final hardware = await Device.hardware();
        if (_config.needsSoftWebView(hardware)) await Device.drawInSoftware(android.webViewIdentifier);
      }
      final chromium = PageScripts.chromiumOf(await _web.getUserAgent());
      if (chromium != null && chromium < PageScripts.oldestChromium) return _fail(PageFault.tooOld);
      await _web.loadFlutterAsset(_page);
    } on Exception catch (error) {
      debugPrint('The preview page could not be prepared: $error');
      _fail(PageFault.broken);
    }
  }

  /// The page that comes with the app, whatever follows a `#`.
  @visibleForTesting
  static bool isOwnPage(String url) {
    final uri = Uri.tryParse(url);
    return uri != null &&
        uri.isScheme('file') &&
        uri.host.isEmpty &&
        !uri.hasQuery &&
        uri.path.endsWith('/flutter_assets/$_page');
  }

  void _hear(String message) {
    final event = pageEventOf(message);
    if (event == null) return;
    if (event is PageReady) _waiting?.cancel();
    event is PageFailed ? _fail(event.fault) : _add(event);
  }

  void _add(PageEvent event) {
    if (!_closed && !_failed) _events.add(event);
  }

  void _fail(PageFault fault) {
    if (_closed || _failed) return;
    _waiting?.cancel();
    _events.add(PageFailed(fault));
    _failed = true;
  }

  Future<void> _run(String script) async {
    if (_closed || _failed) return;
    try {
      await _web.runJavaScript(script);
    } on PlatformException catch (error) {
      debugPrint('The preview page did not take a call: ${error.message}');
    }
  }

  @override
  Future<void> show(Map<String, Object?> payload, {bool opened = false}) async {
    await _started;
    if (_closed || _failed) return;
    _waiting?.cancel();
    _waiting = Timer(patience, () => _fail(PageFault.broken));
    await _loaded.future;
    await _run(PageScripts.show(payload, opened: opened));
  }

  @override
  Future<void> replay() => _run(PageScripts.replay);

  @override
  Future<void> setSafeArea({required double top, required double bottom}) => _run(PageScripts.safeArea(top, bottom));

  @override
  Future<void> scrollTo(double y) => _run(PageScripts.scrollTo(y));

  @override
  Widget build(BuildContext context) => ColoredBox(
    color: OvColors.ground,
    child: WebViewWidget(
      controller: _web,
      // The page scrolls, and its gold foil is rubbed in every direction: it gets each touch at once.
      gestureRecognizers: {Factory<OneSequenceGestureRecognizer>(EagerGestureRecognizer.new)},
    ),
  );

  @override
  void dispose() {
    _closed = true;
    _waiting?.cancel();
    unawaited(_events.close());
  }
}
