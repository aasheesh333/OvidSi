import 'package:flutter/painting.dart';

import 'colors.dart';

/// Type scale. Headings use the serif, everything else the sans; both fall back to Devanagari partners.
abstract final class OvType {
  /// Family names as declared in pubspec.yaml and in `web/engine/fonts.js`.
  static const serif = 'OV Classic';
  static const sans = 'OV Sans';
  static const serifFallback = ['OV Mahal', 'OV Hindi Sans'];
  static const sansFallback = ['OV Hindi Sans'];

  static const display = TextStyle(
    fontFamily: serif,
    fontFamilyFallback: serifFallback,
    fontWeight: FontWeight.w600,
    fontSize: 36,
    height: 1.12,
    letterSpacing: -0.54,
    color: OvColors.ink,
  );

  /// Title of a sheet or a result screen.
  static final title = display.copyWith(fontSize: 28, height: 1.16, letterSpacing: -0.28);

  /// Title of a section inside a screen.
  static final heading = display.copyWith(fontSize: 25, height: 1.16, letterSpacing: 0);

  static const body = TextStyle(
    fontFamily: sans,
    fontFamilyFallback: sansFallback,
    fontWeight: FontWeight.w400,
    fontSize: 15,
    height: 1.5,
    color: OvColors.inkSoft,
  );

  /// What the person typed.
  static final input = body.copyWith(fontSize: 16, height: 1.4, fontWeight: FontWeight.w500, color: OvColors.ink);
  static final button = body.copyWith(fontSize: 16, height: 1.25, fontWeight: FontWeight.w600, color: OvColors.ink);
  static final cardTitle = body.copyWith(height: 1.27, fontWeight: FontWeight.w700, color: OvColors.ink);
  static final caption = body.copyWith(fontSize: 13, height: 1.4, color: OvColors.inkMuted);
  static final label = body.copyWith(
    fontSize: 12.5,
    height: 1.3,
    fontWeight: FontWeight.w600,
    color: OvColors.goldLabel,
  );
  static final tab = body.copyWith(fontSize: 11, height: 1.25, fontWeight: FontWeight.w600, color: OvColors.inkIdle);
  static final figure = body.copyWith(fontSize: 36, height: 1, fontWeight: FontWeight.w700, color: OvColors.ink);
}
