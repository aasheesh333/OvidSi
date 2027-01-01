import 'package:flutter/foundation.dart';
import 'package:flutter/painting.dart';

import '../theme/colors.dart';

/// The five kinds of glass in the design.
enum GlassTone {
  /// Cards, sheets and bars.
  smoked,

  /// Secondary buttons, round buttons and travelling drops.
  clear,

  /// The one main action, and whatever is selected.
  amber,

  /// Light cards that carry dark text.
  ivory,

  /// A hollow: text fields, tracks, lists inside a card.
  well;

  GlassRecipe get recipe => switch (this) {
    smoked => GlassRecipe.smoked,
    clear => GlassRecipe.clear,
    amber => GlassRecipe.amber,
    ivory => GlassRecipe.ivory,
    well => GlassRecipe.well,
  };

  /// Colour of text and icons on this glass.
  Color get ink => this == amber || this == ivory ? OvColors.onAmber : OvColors.ink;

  /// Amber and wells are never see-through, so they need no reading of what is behind them.
  bool get needsBackdrop => this == smoked || this == clear || this == ivory;
}

@immutable
class GlassShadow {
  const GlassShadow(this.color, {required this.dy, required this.blur, this.spread = 0});
  final Color color;
  final double dy, blur, spread;
}

/// A band of light or shade along the top or bottom edge, strongest at the edge.
@immutable
class GlassBand {
  const GlassBand(this.color, this.depth);
  final Color color;
  final double depth;
}

/// Everything painted for one tone. The numbers follow `design/shared-css.py`.
@immutable
class GlassRecipe {
  const GlassRecipe({
    required this.angle,
    required this.fill,
    this.stops,
    this.shade = const Color(0x00000000),
    this.veil = const Color(0x00000000),
    this.topLine = const Color(0x00000000),
    this.top,
    this.bottom,
    this.rim = 1,
    this.hollow = false,
    this.shadows = const [],
    required this.solid,
    required this.solidBorder,
  });

  /// Direction of the fill in CSS degrees: 180 runs from top to bottom.
  final double angle;
  final List<Color> fill;
  final List<double>? stops;

  /// Lies under the fill when nothing behind the surface is filtered, in place of the filter's darkening.
  final Color shade;

  /// Lies under the fill when what is behind is filtered by the frost, to keep text readable over white.
  final Color veil;

  /// Hairline of light just inside the upper edge.
  final Color topLine;
  final GlassBand? top;
  final GlassBand? bottom;

  /// Strength of the light that runs around the rim.
  final double rim;

  /// Drawn as a dent: shade falls inwards from all sides and there is no rim.
  final bool hollow;
  final List<GlassShadow> shadows;

  final Color solid, solidBorder;

  static const smoked = GlassRecipe(
    angle: 160,
    fill: [Color.fromRGBO(112, 30, 46, .44), Color.fromRGBO(46, 8, 20, .64)],
    shade: Color.fromRGBO(30, 11, 4, .6),
    topLine: Color.fromRGBO(255, 255, 255, .3),
    bottom: GlassBand(Color.fromRGBO(255, 214, 170, .17), 18),
    shadows: [GlassShadow(Color.fromRGBO(12, 2, 6, .7), dy: 22, blur: 44, spread: -18)],
    solid: Color(0xFF4A1321),
    solidBorder: Color(0xFFF0CF8E),
  );

  static const clear = GlassRecipe(
    angle: 160,
    fill: [Color.fromRGBO(255, 240, 240, .17), Color.fromRGBO(66, 14, 32, .46)],
    shade: Color.fromRGBO(44, 6, 20, .4),
    veil: Color.fromRGBO(36, 8, 14, .36),
    topLine: Color.fromRGBO(255, 255, 255, .5),
    top: GlassBand(Color.fromRGBO(0, 0, 0, .14), 9),
    bottom: GlassBand(Color.fromRGBO(255, 255, 255, .22), 13),
    shadows: [GlassShadow(Color.fromRGBO(12, 2, 6, .6), dy: 12, blur: 26, spread: -10)],
    solid: Color(0xFF5E2233),
    solidBorder: Color(0xFFFFF6EA),
  );

  static const amber = GlassRecipe(
    angle: 170,
    fill: [Color.fromRGBO(255, 234, 186, .96), Color.fromRGBO(226, 178, 94, .96), Color.fromRGBO(244, 206, 132, .97)],
    stops: [0, .55, 1],
    topLine: Color.fromRGBO(255, 255, 255, .95),
    top: GlassBand(Color.fromRGBO(120, 70, 10, .2), 11),
    bottom: GlassBand(Color.fromRGBO(255, 248, 226, .6), 15),
    shadows: [GlassShadow(Color.fromRGBO(214, 160, 70, .65), dy: 16, blur: 30, spread: -12)],
    solid: Color(0xFFF0C877),
    solidBorder: Color(0xFF3A1A05),
  );

  static const ivory = GlassRecipe(
    angle: 160,
    fill: [Color.fromRGBO(255, 252, 246, .84), Color.fromRGBO(255, 248, 238, .74)],
    shade: Color.fromRGBO(255, 248, 238, .5),
    topLine: Color(0xFFFFFFFF),
    bottom: GlassBand(Color.fromRGBO(255, 255, 255, .5), 16),
    shadows: [GlassShadow(Color.fromRGBO(60, 20, 20, .5), dy: 20, blur: 40, spread: -22)],
    solid: Color(0xFFFFF8EE),
    solidBorder: Color(0xFF3A1A05),
  );

  static const well = GlassRecipe(
    angle: 180,
    fill: [Color.fromRGBO(24, 4, 11, .4), Color.fromRGBO(24, 4, 11, .34)],
    hollow: true,
    topLine: Color.fromRGBO(14, 1, 6, .45),
    rim: 0,
    solid: Color(0xFF24060F),
    solidBorder: Color(0xFFF0CF8E),
  );
}
