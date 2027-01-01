import 'package:flutter/foundation.dart';
import 'package:flutter/services.dart';

/// Talks to DevicePlugin.kt. Does nothing on other systems.
abstract final class Device {
  static const _channel = MethodChannel('ovidsi/device');

  static bool get _isAndroid =>
      !kIsWeb && defaultTargetPlatform == TargetPlatform.android;

  /// The name of the chip, to compare with `AppConfig.needsSoftWebView`.
  static Future<String> hardware() async =>
      _isAndroid ? await _channel.invokeMethod<String>('hardware') ?? '' : '';

  /// Draws one web view without the graphics chip. [webViewId] is
  /// `AndroidWebViewController.webViewIdentifier`. false when it was not found.
  static Future<bool> drawInSoftware(int webViewId) async =>
      _isAndroid &&
      (await _channel.invokeMethod<bool>('drawInSoftware', webViewId) ?? false);
}
