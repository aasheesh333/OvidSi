import 'dart:ui' as ui;

import 'package:flutter/widgets.dart';

/// The OvidSi mark: a drop of glass that holds an ogee arch. The same shapes as `config/brand/draw.mjs`, which makes
/// the launcher icon and the splash picture, so the app opens without a jump from one to the other.
class BrandMark extends StatelessWidget {
  const BrandMark({super.key, required this.height});

  final double height;

  /// Width of the drop for its height.
  static const aspect = .74;

  @override
  Widget build(BuildContext context) => ExcludeSemantics(
    child: RepaintBoundary(
      child: CustomPaint(size: Size(height * aspect, height), painter: const _MarkPainter()),
    ),
  );
}

class _MarkPainter extends CustomPainter {
  const _MarkPainter();

  // In units of the drop: its tip is at y -1 and its foot at y 1.
  static final _drop = Path()
    ..moveTo(0, -1)
    ..cubicTo(.11, -.66, .74, -.36, .74, .26)
    ..arcToPoint(const Offset(-.74, .26), radius: const Radius.circular(.74))
    ..cubicTo(-.74, -.36, -.11, -.66, 0, -1)
    ..close();

  static Path _arch(double half, double spring, double tip) {
    const foot = .66;
    final rise = spring - tip;
    final shoulder = spring - .42 * rise, neck = tip + .47 * rise;
    return Path()
      ..moveTo(-half, foot)
      ..lineTo(-half, spring)
      ..cubicTo(-half, shoulder, -.16 * half, neck, 0, tip)
      ..cubicTo(.16 * half, neck, half, shoulder, half, spring)
      ..lineTo(half, foot)
      ..close();
  }

  static final _outer = _arch(.37, .2, -.44);
  static final _inner = _arch(.27, .22, -.24);
  static final _door = _arch(.175, .26, -.05);

  @override
  void paint(Canvas canvas, Size size) {
    canvas.save();
    canvas.translate(size.width / 2, size.height / 2);
    canvas.scale(size.height / 2);

    Paint linear(Offset from, Offset to, List<Color> colors, [List<double>? stops]) =>
        Paint()..shader = ui.Gradient.linear(from, to, colors, stops);

    canvas.drawPath(
      _drop.shift(const Offset(0, .09)),
      Paint()
        ..color = const Color(0x80150308)
        ..maskFilter = const MaskFilter.blur(BlurStyle.normal, .09),
    );
    canvas.drawPath(_drop, Paint()..color = const Color(0xFF6A1A2E));
    canvas.drawPath(
      _drop,
      linear(
        const Offset(-.44, -1),
        const Offset(.33, 1),
        const [Color(0x9EFFE9CF), Color(0x57E58B86), Color(0x6BA63349), Color(0x99FFC58A)],
        const [0, .38, .75, 1],
      ),
    );
    canvas.save();
    canvas.clipPath(_drop);
    canvas.drawOval(
      Rect.fromCenter(center: const Offset(0, .5), width: 1.6, height: 1.24),
      Paint()
        ..shader = ui.Gradient.radial(const Offset(0, .5), .8, const [Color(0x8CFFB45E), Color(0x00FFB45E)]),
    );
    final gold = linear(
      const Offset(0, -.44),
      const Offset(0, .66),
      const [Color(0xFFFFF0CC), Color(0xFFF2C877), Color(0xFFC98B3C)],
      const [0, .45, 1],
    );
    canvas.drawPath(_outer, gold);
    canvas.drawPath(_inner, Paint()..color = const Color(0xFF4A1023));
    canvas.drawPath(
      _door,
      Paint()..shader = ui.Gradient.radial(const Offset(0, .46), .5, const [Color(0xFFFFF6DC), Color(0xFFF7B75E)]),
    );
    canvas.drawRRect(
      RRect.fromRectAndRadius(const Rect.fromLTWH(-.5, .655, 1, .055), const Radius.circular(.0275)),
      linear(const Offset(0, .655), const Offset(0, .71), const [Color(0xFFFFF0CC), Color(0xFFC98B3C)]),
    );
    canvas.drawPath(
      Path()
        ..moveTo(-.56, .2)
        ..cubicTo(-.56, -.16, -.3, -.36, -.14, -.58),
      Paint()
        ..style = PaintingStyle.stroke
        ..strokeCap = StrokeCap.round
        ..strokeWidth = .075
        ..color = const Color(0x99FFFFFF)
        ..maskFilter = const MaskFilter.blur(BlurStyle.normal, .035),
    );
    canvas.drawPath(
      _drop,
      linear(
          const Offset(-.74, -1),
          const Offset(.74, 1),
          const [Color(0xFFFFF8EA), Color(0x8CF0CF8E), Color(0xFFFFE3AE)],
          const [0, .45, 1],
        )
        ..style = PaintingStyle.stroke
        ..strokeWidth = .07,
    );
    canvas.restore();
    canvas.restore();
  }

  @override
  bool shouldRepaint(_MarkPainter old) => false;
}
