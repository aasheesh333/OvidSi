import 'dart:math' as math;

import 'package:flutter/widgets.dart';

import '../../../core/core.dart' show reducedMotionOf;
import '../../../data/data.dart' show TemplatePalette;

/// A small moving picture of a choice: how the page opens, or what drifts over it. It is drawn, not played from a
/// file, in the colours of the design, and only the chosen one moves, so a row of them costs next to nothing.
class Glimpse extends StatefulWidget {
  /// One of the entrances of the contract (`doors`, `arch`, `envelope`, ...). One it does not know fades open.
  const Glimpse.entrance(this.id, {super.key, required this.moving, this.palette}) : _drifts = false;

  /// One of the ambient effects (`petals`, `gold_dust`, ...).
  const Glimpse.ambient(this.id, {super.key, required this.moving, this.palette}) : _drifts = true;

  final String id;

  /// Plays in a loop. Otherwise it rests half open.
  final bool moving;
  final TemplatePalette? palette;
  final bool _drifts;

  @override
  State<Glimpse> createState() => _GlimpseState();
}

class _GlimpseState extends State<Glimpse> with SingleTickerProviderStateMixin {
  late final _clock = AnimationController(vsync: this, duration: Duration(milliseconds: widget._drifts ? 7000 : 3600));

  void _sync() {
    if (widget.moving && !reducedMotionOf(context)) {
      if (!_clock.isAnimating) _clock.repeat();
    } else {
      _clock
        ..stop()
        ..value = 0;
    }
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    _sync();
  }

  @override
  void didUpdateWidget(Glimpse old) {
    super.didUpdateWidget(old);
    if (old.moving != widget.moving) _sync();
  }

  @override
  void dispose() {
    _clock.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final palette = widget.palette;
    final colours = _Colours(
      page: palette?.surface ?? const Color(0xFFFBF6EC),
      ink: palette?.ink ?? const Color(0xFF6E1F12),
      cover: palette?.deep ?? const Color(0xFF4A1321),
      gold: palette?.accent ?? const Color(0xFFC6922E),
    );
    return RepaintBoundary(
      child: CustomPaint(
        painter: widget._drifts
            ? _AmbientPainter(widget.id, _clock, colours, still: !widget.moving)
            : _EntrancePainter(widget.id, _clock, colours, still: !widget.moving),
      ),
    );
  }
}

@immutable
class _Colours {
  const _Colours({required this.page, required this.ink, required this.cover, required this.gold});
  final Color page, ink, cover, gold;

  @override
  bool operator ==(Object other) =>
      other is _Colours && other.page == page && other.ink == ink && other.cover == cover && other.gold == gold;

  @override
  int get hashCode => Object.hash(page, ink, cover, gold);
}

class _EntrancePainter extends CustomPainter {
  _EntrancePainter(this.id, this.clock, this.colours, {required this.still}) : super(repaint: clock);
  final String id;
  final Animation<double> clock;
  final _Colours colours;
  final bool still;

  /// How far open, 0 to 1: it opens, rests open and closes again.
  double get _open {
    if (still) return .56;
    final t = clock.value;
    if (t < .12) return 0;
    if (t < .5) return Curves.easeOutCubic.transform((t - .12) / .38);
    if (t < .8) return 1;
    return 1 - Curves.easeInOutCubic.transform((t - .8) / .2);
  }

  @override
  void paint(Canvas canvas, Size size) {
    final w = size.width, h = size.height, o = _open;
    final all = Offset.zero & size;
    canvas.save();
    canvas.clipRRect(RRect.fromRectAndRadius(all, Radius.circular(math.min(w, h) * .2)));

    // The page behind: two names and a little sign between them.
    canvas.drawRect(all, Paint()..color = colours.page);
    final names = Paint()
      ..color = colours.ink.withValues(alpha: .78)
      ..strokeWidth = math.max(1.6, h * .05)
      ..strokeCap = StrokeCap.round;
    canvas.drawLine(Offset(w * .36, h * .38), Offset(w * .64, h * .38), names);
    canvas.drawLine(Offset(w * .4, h * .64), Offset(w * .6, h * .64), names);
    canvas.drawCircle(Offset(w * .5, h * .51), h * .035, Paint()..color = colours.gold);

    final cover = Paint()..color = colours.cover;
    final line = Paint()
      ..color = colours.gold
      ..style = PaintingStyle.stroke
      ..strokeWidth = 1.2;
    switch (id) {
      case 'doors':
        final leaf = w / 2 * (1 - o * .88);
        canvas.drawRect(Rect.fromLTWH(0, 0, leaf, h), cover);
        canvas.drawRect(Rect.fromLTWH(w - leaf, 0, leaf, h), cover);
        canvas.drawLine(Offset(leaf, 0), Offset(leaf, h), line);
        canvas.drawLine(Offset(w - leaf, 0), Offset(w - leaf, h), line);
        final knob = Paint()..color = colours.gold;
        canvas.drawCircle(Offset(leaf - math.min(5, leaf * .4), h * .52), 1.6, knob);
        canvas.drawCircle(Offset(w - leaf + math.min(5, leaf * .4), h * .52), 1.6, knob);
      case 'arch':
        final arch = _arch(Offset(w / 2, h * .56), w * (.1 + 1.5 * o), h * (.16 + 2 * o));
        canvas.drawPath(
          Path()
            ..fillType = PathFillType.evenOdd
            ..addRect(all)
            ..addPath(arch, Offset.zero),
          cover,
        );
        canvas.drawPath(arch, line);
      case 'envelope':
        final lift = (o * 2).clamp(0, 1).toDouble(), slide = ((o - .5) * 2).clamp(0, 1).toDouble();
        canvas.translate(0, h * slide);
        canvas.drawRect(all, cover);
        canvas.drawPath(
          Path()
            ..moveTo(0, h)
            ..lineTo(w / 2, h * .5)
            ..lineTo(w, h),
          line,
        );
        final tip = h * (.56 - 1.1 * lift);
        final flap = Path()
          ..moveTo(0, 0)
          ..lineTo(w / 2, tip)
          ..lineTo(w, 0)
          ..close();
        canvas.drawPath(flap, Paint()..color = Color.lerp(colours.cover, const Color(0xFFFFFFFF), .12)!);
        canvas.drawPath(flap, line);
        if (lift < .3) {
          canvas.drawCircle(Offset(w / 2, h * .56), h * .1, Paint()..color = colours.gold.withValues(alpha: 1 - lift / .3));
        }
      case 'curtain':
        final drape = w / 2 * (1 - o * .84);
        final fold = Paint()
          ..color = const Color(0x33000000)
          ..strokeWidth = 1;
        for (final side in const [0, 1]) {
          final left = side == 0 ? 0.0 : w - drape;
          canvas.drawRect(Rect.fromLTWH(left, 0, drape, h), cover);
          for (var i = 1; i < 4; i++) {
            final x = left + drape * i / 4;
            canvas.drawLine(Offset(x, 0), Offset(x, h), fold);
          }
        }
        canvas.drawRect(Rect.fromLTWH(0, 0, w, h * .16), cover);
        canvas.drawLine(Offset(0, h * .16), Offset(w, h * .16), line);
      case 'lotus':
        canvas.drawRect(all, Paint()..color = colours.cover.withValues(alpha: 1 - o));
        final petal = Paint()..color = Color.lerp(colours.gold, colours.page, .25)!.withValues(alpha: 1 - o * .55);
        final root = Offset(w / 2, h * .86);
        for (var i = -2; i <= 2; i++) {
          canvas.save();
          canvas.translate(root.dx, root.dy);
          canvas.rotate(i * (.12 + .5 * o));
          final leaf = Path()
            ..moveTo(0, 0)
            ..quadraticBezierTo(w * .13, -h * .36, 0, -h * .72)
            ..quadraticBezierTo(-w * .13, -h * .36, 0, 0);
          canvas.drawPath(leaf, petal);
          canvas.drawPath(leaf, line..color = colours.gold.withValues(alpha: 1 - o * .5));
          canvas.restore();
        }
      case 'jharokha':
        final window = _arch(Offset(w / 2, h * .56), w * .56, h * .78);
        canvas.drawPath(
          Path()
            ..fillType = PathFillType.evenOdd
            ..addRect(all)
            ..addPath(window, Offset.zero),
          cover,
        );
        canvas.save();
        canvas.clipPath(window);
        final shutter = Paint()..color = Color.lerp(colours.cover, colours.gold, .35)!;
        final leaf = w * .28 * (1 - o * .9);
        canvas.drawRect(Rect.fromLTWH(w * .22, 0, leaf, h), shutter);
        canvas.drawRect(Rect.fromLTWH(w * .78 - leaf, 0, leaf, h), shutter);
        canvas.restore();
        canvas.drawPath(window, line);
      case 'diya':
        final flame = Offset(w / 2, h * .6);
        final light = o * (w + h) * .62;
        canvas.drawPath(
          Path()
            ..fillType = PathFillType.evenOdd
            ..addRect(all)
            ..addOval(Rect.fromCircle(center: flame, radius: light)),
          cover,
        );
        canvas.drawCircle(flame, light + 2, line..color = colours.gold.withValues(alpha: (1 - o) * .9));
        final lamp = Paint()..color = colours.gold.withValues(alpha: (1 - o * 1.3).clamp(0, 1).toDouble());
        canvas.drawPath(
          Path()
            ..moveTo(flame.dx, flame.dy - h * .2)
            ..quadraticBezierTo(flame.dx + h * .09, flame.dy - h * .04, flame.dx, flame.dy)
            ..quadraticBezierTo(flame.dx - h * .09, flame.dy - h * .04, flame.dx, flame.dy - h * .2),
          lamp,
        );
        canvas.drawArc(Rect.fromCenter(center: flame.translate(0, h * .02), width: w * .3, height: h * .3), 0, math.pi, true, lamp);
      case 'scroll':
        final band = h * (.12 + .88 * o);
        final top = (h - band) / 2;
        canvas.drawRect(Rect.fromLTWH(0, 0, w, top), cover);
        canvas.drawRect(Rect.fromLTWH(0, top + band, w, top), cover);
        final rod = Paint()
          ..color = colours.gold
          ..strokeWidth = math.max(2.4, h * .07)
          ..strokeCap = StrokeCap.round;
        canvas.drawLine(Offset(w * .08, top), Offset(w * .92, top), rod);
        canvas.drawLine(Offset(w * .08, top + band), Offset(w * .92, top + band), rod);
      default:
        canvas.drawRect(all, Paint()..color = colours.cover.withValues(alpha: 1 - o));
    }
    canvas.restore();
  }

  /// A pointed arch around [centre]: straight sides and a rounded head.
  static Path _arch(Offset centre, double width, double height) {
    final left = centre.dx - width / 2, right = centre.dx + width / 2;
    final bottom = centre.dy + height / 2, top = centre.dy - height / 2;
    final shoulder = top + math.min(height * .45, width * .5);
    return Path()
      ..moveTo(left, bottom)
      ..lineTo(left, shoulder)
      ..quadraticBezierTo(left, top + (shoulder - top) * .2, centre.dx, top)
      ..quadraticBezierTo(right, top + (shoulder - top) * .2, right, shoulder)
      ..lineTo(right, bottom)
      ..close();
  }

  @override
  bool shouldRepaint(_EntrancePainter old) => old.id != id || old.still != still || old.colours != colours;
}

class _AmbientPainter extends CustomPainter {
  _AmbientPainter(this.id, this.clock, this.colours, {required this.still}) : super(repaint: clock);
  final String id;
  final Animation<double> clock;
  final _Colours colours;
  final bool still;

  static const _confetti = [Color(0xFFF2A7B8), Color(0xFFF5C451), Color(0xFF8FD3C8), Color(0xFFFFF6EA)];

  @override
  void paint(Canvas canvas, Size size) {
    final w = size.width, h = size.height;
    final all = Offset.zero & size;
    // At rest everything hangs where it is a third of the way through.
    final t = still ? .33 : clock.value;
    canvas.save();
    canvas.clipRRect(RRect.fromRectAndRadius(all, Radius.circular(math.min(w, h) * .2)));
    canvas.drawRect(all, Paint()..color = colours.cover);
    if (id == 'none') {
      canvas.drawLine(
        Offset(w * .4, h * .5),
        Offset(w * .6, h * .5),
        Paint()
          ..color = colours.gold.withValues(alpha: .7)
          ..strokeWidth = 1.6
          ..strokeCap = StrokeCap.round,
      );
      canvas.restore();
      return;
    }
    final rises = id == 'gold_dust' || id == 'bubbles';
    final count = id == 'starlight' || id == 'fireflies' ? 7 : 9;
    for (var i = 0; i < count; i++) {
      // The same scatter every time, so nothing jumps when a tile is drawn again.
      final seed = (i * .618034) % 1, other = (i * .754877) % 1;
      final laps = 1 + i % 2;
      final fall = (t * laps + other) % 1;
      final sway = math.sin((t * laps + seed) * math.pi * 2) * w * .05;
      final at = Offset(seed * w + sway, (rises ? 1 - fall : fall) * (h + 8) - 4);
      final blink = .5 + .5 * math.sin((t * (2 + i % 3) + seed) * math.pi * 2);
      final turn = (t * (1 + i % 3) + seed) * math.pi * 2;
      final r = math.max(1.2, h * (.035 + .03 * other));
      switch (id) {
        case 'petals' || 'marigold':
          final petal = Paint()..color = id == 'petals' ? const Color(0xFFF2A7B8) : const Color(0xFFF5A524);
          canvas.save();
          canvas.translate(at.dx, at.dy);
          canvas.rotate(turn);
          canvas.drawOval(Rect.fromCenter(center: Offset.zero, width: r * 3, height: r * (id == 'petals' ? 1.6 : 2.6)), petal);
          canvas.restore();
        case 'confetti':
          canvas.save();
          canvas.translate(at.dx, at.dy);
          canvas.rotate(turn);
          canvas.drawRect(
            Rect.fromCenter(center: Offset.zero, width: r * 2.6, height: r * 1.2),
            Paint()..color = _confetti[i % _confetti.length],
          );
          canvas.restore();
        case 'snow':
          canvas.drawCircle(at, r * .8, Paint()..color = const Color(0xE6FFFFFF));
        case 'bubbles':
          canvas.drawCircle(
            at,
            r * 1.5,
            Paint()
              ..style = PaintingStyle.stroke
              ..strokeWidth = 1
              ..color = const Color(0xB3FFFFFF),
          );
        case 'gold_dust':
          canvas.drawCircle(at, r * .55, Paint()..color = colours.gold.withValues(alpha: .35 + .65 * blink));
        case 'starlight':
          final star = Offset(seed * w, other * h);
          final arm = r * (.9 + 1.1 * blink);
          final ray = Paint()
            ..color = const Color(0xFFFFF6EA).withValues(alpha: .35 + .65 * blink)
            ..strokeWidth = 1
            ..strokeCap = StrokeCap.round;
          canvas.drawLine(star.translate(-arm, 0), star.translate(arm, 0), ray);
          canvas.drawLine(star.translate(0, -arm), star.translate(0, arm), ray);
        case 'fireflies':
          final fly = Offset(
            seed * w + math.sin(turn) * w * .08,
            other * h + math.cos(turn * .7) * h * .12,
          );
          canvas.drawCircle(fly, r * 1.9, Paint()..color = const Color(0xFFE9F28C).withValues(alpha: .18 * blink));
          canvas.drawCircle(fly, r * .7, Paint()..color = const Color(0xFFF4F7B0).withValues(alpha: .3 + .7 * blink));
      }
    }
    canvas.restore();
  }

  @override
  bool shouldRepaint(_AmbientPainter old) => old.id != id || old.still != still || old.colours != colours;
}
