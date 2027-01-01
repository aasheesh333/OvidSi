import 'package:flutter/painting.dart';

/// Fixed colours of the app. Everything that depends on the chosen artwork is in `AmbientPalette`.
abstract final class OvColors {
  /// The ground behind every screen before its artwork has loaded.
  static const ground = Color(0xFF2A0712);

  static const ink = Color(0xFFFFF6EA);
  static const inkSoft = Color(0xFFF6E4D8);
  static const inkMuted = Color(0xFFF0DACB);
  static const inkIdle = Color(0xFFEBD5C8);

  static const gold = Color(0xFFFFE3AE);
  static const goldStrong = Color(0xFFFFDD9C);
  static const goldLabel = Color(0xFFF0CF8E);
  static const focus = Color(0xFFFFE2A8);

  /// Text and icons on amber and ivory.
  static const onAmber = Color(0xFF3A1A05);

  static const success = Color(0xFFBFF0D8);
  static const live = Color(0xFF5FE0A4);
  static const danger = Color(0xFFFFC9BF);

  static const scrim = Color(0x80140309);
}
