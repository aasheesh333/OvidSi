import 'package:flutter/foundation.dart';

enum AndroidGlass { balanced, full }

/// `config/app`: switches that can change without an app update.
@immutable
class AppConfig {
  const AppConfig({
    this.glassAndroid = AndroidGlass.balanced,
    this.softWebViewHardware = const [],
  });

  factory AppConfig.fromFirestore(Map<String, Object?>? data) {
    final hardware = data?['softWebViewHardware'];
    return AppConfig(
      glassAndroid: data?['glassAndroid'] == 'full'
          ? AndroidGlass.full
          : AndroidGlass.balanced,
      softWebViewHardware: hardware is List
          ? List.unmodifiable(hardware.whereType<String>())
          : const [],
    );
  }

  final AndroidGlass glassAndroid;

  /// Chips on which the preview page must be drawn in software.
  final List<String> softWebViewHardware;

  bool needsSoftWebView(String hardware) => softWebViewHardware.any(
    (entry) => entry.toLowerCase() == hardware.toLowerCase(),
  );

  @override
  bool operator ==(Object other) =>
      other is AppConfig &&
      other.glassAndroid == glassAndroid &&
      listEquals(other.softWebViewHardware, softWebViewHardware);

  @override
  int get hashCode =>
      Object.hash(glassAndroid, Object.hashAll(softWebViewHardware));
}
