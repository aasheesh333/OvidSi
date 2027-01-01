import 'package:flutter/services.dart';

/// The few taps the app gives back. Phones without a motor, or with touch feedback off, ignore them.
abstract final class Haptics {
  /// A button goes down.
  static void tap() => HapticFeedback.lightImpact();

  /// A droplet passes or lands on another choice, a toggle flips.
  static void select() => HapticFeedback.selectionClick();

  /// A sheet lets go, a long press takes hold.
  static void lift() => HapticFeedback.mediumImpact();

  static void success() => HapticFeedback.successNotification();
  static void warning() => HapticFeedback.warningNotification();
}
