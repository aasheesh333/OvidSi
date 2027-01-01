import 'dart:math' as math;

import 'package:flutter/widgets.dart';

/// Outline of a glass surface.
@immutable
class GlassShape {
  /// A card: corners that ease into the sides.
  const GlassShape(this.radius) : _smooth = true;

  const GlassShape._round(this.radius) : _smooth = false;

  /// Fully rounded ends; a circle when the surface is square.
  static const pill = GlassShape._round(double.infinity);

  final double radius;
  final bool _smooth;

  double radiusFor(Size size) => math.min(radius, size.shortestSide / 2);

  // Eased corners need some straight side to ease into; on a low card they would bulge.
  bool _isSmooth(Rect rect) => _smooth && rect.shortestSide >= radius * 2.8;

  RRect rrect(Rect rect) => RRect.fromRectAndRadius(rect, Radius.circular(radiusFor(rect.size)));

  RSuperellipse _super(Rect rect) => RSuperellipse.fromRectAndRadius(rect, Radius.circular(radius));

  /// [inset] moves the outline inwards and keeps it parallel.
  void draw(Canvas canvas, Rect rect, Paint paint, {double inset = 0}) {
    if (_isSmooth(rect)) {
      canvas.drawRSuperellipse(_super(rect).deflate(inset), paint);
    } else {
      canvas.drawRRect(rrect(rect).deflate(inset), paint);
    }
  }

  Path path(Rect rect) => _isSmooth(rect) ? (Path()..addRSuperellipse(_super(rect))) : (Path()..addRRect(rrect(rect)));

  void clip(Canvas canvas, Rect rect) =>
      _isSmooth(rect) ? canvas.clipRSuperellipse(_super(rect)) : canvas.clipRRect(rrect(rect));

  /// Clips a widget that has this shape.
  Widget clipChild(Widget child) => ClipPath(clipper: _ShapeClipper(this), child: child);

  @override
  bool operator ==(Object other) => other is GlassShape && other.radius == radius && other._smooth == _smooth;

  @override
  int get hashCode => Object.hash(radius, _smooth);
}

class _ShapeClipper extends CustomClipper<Path> {
  const _ShapeClipper(this.shape);
  final GlassShape shape;

  @override
  Path getClip(Size size) => shape.path(Offset.zero & size);

  @override
  bool shouldReclip(_ShapeClipper old) => old.shape != shape;
}
