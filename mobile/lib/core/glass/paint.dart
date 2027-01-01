import 'dart:math' as math;
import 'dart:ui' as ui;

import 'package:flutter/widgets.dart';

import 'shape.dart';
import 'tone.dart';

/// A gradient that runs the way CSS `linear-gradient(<angle>deg, ...)` does.
ui.Gradient cssGradient(Rect rect, double angle, List<Color> colors, [List<double>? stops]) {
  final a = angle * math.pi / 180;
  final direction = Offset(math.sin(a), -math.cos(a));
  final half = (rect.width * direction.dx.abs() + rect.height * direction.dy.abs()) / 2;
  final steps = stops ?? [for (var i = 0; i < colors.length; i++) i / (colors.length - 1)];
  return ui.Gradient.linear(rect.center - direction * half, rect.center + direction * half, colors, steps);
}

/// Light caught by the rim: brightest at the upper left, a weaker answer at the lower right.
ui.Gradient rimGradient(Rect rect, double strength) {
  Color white(double a) => Color.fromRGBO(255, 255, 255, math.min(1, a * strength));
  return ui.Gradient.sweep(
    rect.center,
    [white(.95), white(.3), white(.08), white(.7), white(.18), white(.1), white(.95)],
    const [0, .12, .34, .5, .62, .84, 1],
    TileMode.clamp,
    0,
    math.pi * 2,
    (Matrix4.identity()
          ..translateByDouble(rect.center.dx, rect.center.dy, 0, 1)
          ..rotateZ(195 * math.pi / 180)
          ..translateByDouble(-rect.center.dx, -rect.center.dy, 0, 1))
        .storage,
  );
}

/// Drop shadows, kept outside the outline so they never dull the glass itself.
void paintGlassShadows(Canvas canvas, Rect rect, GlassShape shape, List<GlassShadow> shadows, {double strength = 1}) {
  if (shadows.isEmpty || strength <= 0) return;
  canvas.save();
  canvas.clipPath(
    Path()
      ..fillType = PathFillType.evenOdd
      ..addRect(rect.inflate(80))
      ..addPath(shape.path(rect), Offset.zero),
  );
  for (final s in shadows) {
    final box = rect.shift(Offset(0, s.dy)).inflate(s.spread);
    if (box.isEmpty) continue;
    canvas.drawRRect(
      RRect.fromRectAndRadius(box, Radius.circular(math.max(0, shape.radiusFor(rect.size) + s.spread))),
      Paint()
        ..color = s.color.withValues(alpha: s.color.a * strength)
        ..maskFilter = MaskFilter.blur(BlurStyle.normal, s.blur / 2),
    );
  }
  canvas.restore();
}

/// Fill, bands of light, hairlines and rim of one glass surface. [under] lies below the fill.
void paintGlassBody(Canvas canvas, Rect rect, GlassShape shape, GlassRecipe recipe, {Color? under}) {
  if (under != null && under.a > 0) shape.draw(canvas, rect, Paint()..color = under);
  shape.draw(canvas, rect, Paint()..shader = cssGradient(rect, recipe.angle, recipe.fill, recipe.stops));
  if (recipe.hollow) {
    _paintHollow(canvas, rect, shape, recipe);
    return;
  }
  if (recipe.top case final band?) _paintBand(canvas, rect, shape, band, fromTop: true);
  if (recipe.bottom case final band?) _paintBand(canvas, rect, shape, band, fromTop: false);
  paintRim(canvas, rect, shape, recipe);
}

/// The hairline below the upper edge and the light that runs around the rim.
void paintRim(Canvas canvas, Rect rect, GlassShape shape, GlassRecipe recipe) {
  final fade = math.min(rect.height * .5, 14.0);
  shape.draw(
    canvas,
    rect,
    _stroke(1.2)
      ..shader = ui.Gradient.linear(rect.topCenter, rect.topCenter + Offset(0, fade), [
        recipe.topLine,
        recipe.topLine.withValues(alpha: 0),
      ]),
    inset: 1.3,
  );
  if (recipe.rim > 0) {
    shape.draw(canvas, rect, _stroke(1.2)..shader = rimGradient(rect, recipe.rim), inset: .6);
  }
}

Paint _stroke(double width) => Paint()
  ..style = PaintingStyle.stroke
  ..strokeWidth = width;

void _paintBand(Canvas canvas, Rect rect, GlassShape shape, GlassBand band, {required bool fromTop}) {
  final depth = math.min(band.depth, rect.height * .6);
  final edge = fromTop ? rect.topCenter : rect.bottomCenter;
  final c = band.color;
  shape.draw(
    canvas,
    rect,
    Paint()
      ..shader = ui.Gradient.linear(
        edge,
        edge + Offset(0, fromTop ? depth : -depth),
        [c, c.withValues(alpha: c.a * .38), c.withValues(alpha: 0)],
        const [0, .45, 1],
      ),
  );
}

void _paintHollow(Canvas canvas, Rect rect, GlassShape shape, GlassRecipe recipe) {
  // Shade that follows the outline: a few strokes, each fainter and further in, deeper at the top than at the bottom.
  final dark = recipe.topLine;
  for (var i = 0; i < 4; i++) {
    final a = dark.a * (1 - i / 4) * .55;
    shape.draw(
      canvas,
      rect,
      _stroke(1.6)
        ..shader = ui.Gradient.linear(
          rect.topCenter,
          rect.bottomCenter,
          [dark.withValues(alpha: a), dark.withValues(alpha: a * .35), dark.withValues(alpha: 0)],
          const [0, .35, 1],
        ),
      inset: .8 + i * 1.5,
    );
  }
  const light = Color.fromRGBO(255, 232, 206, 1);
  shape.draw(
    canvas,
    rect,
    _stroke(1)
      ..shader = ui.Gradient.linear(
        rect.topCenter,
        rect.bottomCenter,
        [light.withValues(alpha: .1), light.withValues(alpha: .1), light.withValues(alpha: .34)],
        [0, math.max(0, 1 - 26 / rect.height).clamp(0, .9).toDouble(), 1],
      ),
    inset: .5,
  );
}

/// The bright spot on a drop, upper left. [size] is the size of the drop.
void paintSpecular(Canvas canvas, Rect drop, {double opacity = .62, bool round = false}) {
  final spot = round
      ? Rect.fromCenter(
          center: drop.topLeft + Offset(drop.width * .37, drop.height * .17),
          width: drop.width * .38,
          height: drop.height * .17,
        )
      : Rect.fromLTWH(drop.left + 14, drop.top + 4, math.min(46, drop.width - 28), 12);
  canvas.save();
  canvas.translate(spot.center.dx, spot.center.dy);
  canvas.rotate(round ? -.42 : -.07);
  canvas.scale(spot.width / 2, spot.height / 2);
  canvas.drawCircle(
    Offset.zero,
    1,
    Paint()
      ..shader = ui.Gradient.radial(
        const Offset(0, -.25),
        1.2,
        [
          Color.fromRGBO(255, 255, 255, opacity),
          Color.fromRGBO(255, 255, 255, opacity * .7),
          const Color.fromRGBO(255, 255, 255, 0),
        ],
        const [0, .38, .84],
      ),
  );
  canvas.restore();
}

/// Opaque surface with a clear border, for the solid tier.
void paintSolid(Canvas canvas, Rect rect, GlassShape shape, GlassRecipe recipe) {
  shape.draw(canvas, rect, Paint()..color = recipe.solid);
  shape.draw(canvas, rect, _stroke(1.5)..color = recipe.solidBorder, inset: .75);
}
