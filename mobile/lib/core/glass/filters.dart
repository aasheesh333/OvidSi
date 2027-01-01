import 'dart:ui' as ui;

import 'package:flutter/painting.dart';

/// Rows of a 3 by 3 colour matrix.
typedef _Matrix = List<List<double>>;

const _identity = [
  [1.0, 0.0, 0.0],
  [0.0, 1.0, 0.0],
  [0.0, 0.0, 1.0],
];

_Matrix _mix(double amount, _Matrix other) => [
  for (var r = 0; r < 3; r++) [for (var c = 0; c < 3; c++) _identity[r][c] * (1 - amount) + other[r][c] * amount],
];

_Matrix _after(_Matrix first, _Matrix then) => [
  for (var r = 0; r < 3; r++)
    [for (var c = 0; c < 3; c++) then[r][0] * first[0][c] + then[r][1] * first[1][c] + then[r][2] * first[2][c]],
];

const _sepia = [
  [.393, .769, .189],
  [.349, .686, .168],
  [.272, .534, .131],
];
const _grey = [
  [.213, .715, .072],
  [.213, .715, .072],
  [.213, .715, .072],
];

/// The CSS filters `sepia() saturate() brightness()` as one colour filter.
ColorFilter colourTreatment({double sepia = 0, double saturate = 1, double brightness = 1}) {
  final m = _after(_mix(sepia, _sepia), _mix(1 - saturate, _grey));
  return ColorFilter.matrix([
    for (final row in m) ...[for (final v in row) v * brightness, 0, 0],
    0, 0, 0, 1, 0, //
  ]);
}

/// The two looks a frosted surface gives to what is behind it. Surfaces that share a group must share a look,
/// because the engine only joins blurs whose filters are equal.
abstract final class GlassFilters {
  static final dark = colourTreatment(sepia: .4, saturate: 2, brightness: .52);
  static final light = colourTreatment(saturate: 1.7);

  static final frostDark = _frost(dark);
  static final frostLight = _frost(light);

  // The colour step goes first: the other order costs more on Impeller and looks the same.
  static ui.ImageFilter _frost(ColorFilter colour) => ui.ImageFilter.compose(
    outer: ui.ImageFilter.blur(sigmaX: 14, sigmaY: 14, tileMode: TileMode.mirror),
    inner: colour,
  );
}
