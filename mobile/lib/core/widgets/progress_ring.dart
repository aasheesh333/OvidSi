import 'dart:math' as math;

import 'package:flutter/widgets.dart';

import '../motion/springs.dart';
import '../theme/colors.dart';

/// A ring with a bead of light at its head. Without [value] it turns until it is removed.
class GlassProgressRing extends StatefulWidget {
  const GlassProgressRing({super.key, this.value, this.size = 44, this.color, this.label = 'Loading', this.child});

  /// 0 to 1.
  final double? value;
  final double size;
  final Color? color;
  final String label;

  /// Shown in the middle, for example a percentage.
  final Widget? child;

  @override
  State<GlassProgressRing> createState() => _GlassProgressRingState();
}

class _GlassProgressRingState extends State<GlassProgressRing> with TickerProviderStateMixin {
  late final _turn = AnimationController(vsync: this, duration: const Duration(milliseconds: 1300));
  late final _value = SpringValue(vsync: this, spring: OvSprings.sheet, value: widget.value ?? 0, precision: .001);

  void _sync() {
    final still = reducedMotionOf(context);
    if (widget.value == null) {
      if (still) {
        _turn.stop();
      } else if (!_turn.isAnimating) {
        _turn.repeat();
      }
    } else {
      _turn.stop();
      _value.to(widget.value!.clamp(0, 1).toDouble(), jump: still);
    }
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    _sync();
  }

  @override
  void didUpdateWidget(GlassProgressRing old) {
    super.didUpdateWidget(old);
    if (old.value != widget.value) _sync();
  }

  @override
  void dispose() {
    _turn.dispose();
    _value.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final color = widget.color ?? IconTheme.of(context).color ?? OvColors.goldStrong;
    return Semantics(
      label: widget.label,
      value: widget.value == null ? null : '${(widget.value! * 100).round()}%',
      child: RepaintBoundary(
        child: SizedBox.square(
          dimension: widget.size,
          child: CustomPaint(
            painter: _RingPainter(turn: _turn, value: widget.value == null ? null : _value, color: color),
            child: widget.child == null ? null : Center(child: widget.child),
          ),
        ),
      ),
    );
  }
}

class _RingPainter extends CustomPainter {
  _RingPainter({required this.turn, required this.value, required this.color})
    : super(repaint: Listenable.merge([turn, value]));

  final Animation<double> turn;
  final SpringValue? value;
  final Color color;

  @override
  void paint(Canvas canvas, Size size) {
    final width = math.max(2.2, size.width * .085);
    final ring = Rect.fromLTWH(0, 0, size.width, size.height).deflate(width * .9);
    final pen = Paint()
      ..style = PaintingStyle.stroke
      ..strokeWidth = width
      ..strokeCap = StrokeCap.round;
    canvas.drawOval(ring, pen..color = color.withValues(alpha: .2));
    final part = value?.value.clamp(0, 1).toDouble();
    // Without a value the arc breathes between a quarter and two thirds while it turns.
    final sweep = (part ?? .45 + .2 * math.sin(turn.value * math.pi * 2)) * math.pi * 2;
    if (sweep <= 0) return;
    final start = part == null ? turn.value * math.pi * 2 : -math.pi / 2;
    canvas.drawArc(ring, start, sweep, false, pen..color = color);
    final end = start + sweep;
    final head = ring.center + Offset(math.cos(end), math.sin(end)) * (ring.width / 2);
    canvas.drawCircle(head, width * .85, Paint()..color = color);
    canvas.drawCircle(head.translate(-width * .2, -width * .25), width * .3, Paint()..color = const Color(0xCCFFFFFF));
  }

  @override
  bool shouldRepaint(_RingPainter old) => old.color != color || old.value != value;
}
