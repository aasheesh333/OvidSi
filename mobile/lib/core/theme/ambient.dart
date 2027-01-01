import 'package:flutter/widgets.dart';

import 'colors.dart';

/// Light a screen takes from its artwork. Values come from the template's `palette`.
@immutable
class AmbientPalette {
  const AmbientPalette({required this.wash, required this.deep, required this.accent, required this.onDeep});

  /// Reads a template palette as stored in the catalogue (`#RRGGBB` strings). Missing or bad values use the default.
  factory AmbientPalette.fromHex(Map<String, Object?> palette) => AmbientPalette(
    wash: _hex(palette['wash']) ?? standard.wash,
    deep: _hex(palette['deep']) ?? standard.deep,
    accent: _hex(palette['accent']) ?? standard.accent,
    onDeep: _hex(palette['onDeep']) ?? standard.onDeep,
  );

  static const standard = AmbientPalette(
    wash: Color(0xFFD25E3A),
    deep: OvColors.ground,
    accent: Color(0xFFD9A441),
    onDeep: OvColors.ink,
  );

  /// Multiplied over the blurred artwork.
  final Color wash;

  /// Fills the screen until the artwork is there, and closes the edges.
  final Color deep;
  final Color accent;
  final Color onDeep;

  static AmbientPalette of(BuildContext context) =>
      context.dependOnInheritedWidgetOfExactType<AmbientScope>()?.palette ?? standard;

  static Color? _hex(Object? value) {
    if (value is! String || !RegExp(r'^#[0-9a-fA-F]{6}$').hasMatch(value)) return null;
    return Color(0xFF000000 | int.parse(value.substring(1), radix: 16));
  }

  @override
  bool operator ==(Object other) =>
      other is AmbientPalette &&
      other.wash == wash &&
      other.deep == deep &&
      other.accent == accent &&
      other.onDeep == onDeep;

  @override
  int get hashCode => Object.hash(wash, deep, accent, onDeep);
}

class AmbientScope extends InheritedWidget {
  const AmbientScope({super.key, required this.palette, required super.child});
  final AmbientPalette palette;

  @override
  bool updateShouldNotify(AmbientScope old) => old.palette != palette;
}
