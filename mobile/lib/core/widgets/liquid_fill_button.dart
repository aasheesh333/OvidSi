import 'dart:async';
import 'dart:math' as math;
import 'dart:ui' as ui;

import 'package:flutter/widgets.dart';

import '../glass/paint.dart';
import '../glass/pressable.dart';
import '../glass/settings.dart';
import '../glass/shape.dart';
import '../glass/tone.dart';
import '../icons/ov_icon.dart';
import '../icons/ov_icons.dart';
import '../motion/haptics.dart';
import '../motion/springs.dart';
import '../theme/colors.dart';
import '../theme/type.dart';

/// The publish button. At rest it is amber. While [progress] is set it is a glass tube that fills with amber liquid,
/// and when [done] turns true the liquid gathers into a drop with a check and [onSettled] is called.
class LiquidFillButton extends StatefulWidget {
  const LiquidFillButton({
    super.key,
    required this.label,
    required this.onPressed,
    this.icon,
    this.progress,
    this.workingLabel = 'Working',
    this.done = false,
    this.doneLabel = 'Done',
    this.onSettled,
    this.height = 64,
  });

  final String label;
  final VoidCallback? onPressed;
  final OvIconData? icon;

  /// 0 to 1 while working, null before and after.
  final double? progress;
  final String workingLabel;
  final bool done;

  /// Read out when it is done.
  final String doneLabel;

  /// Called once the check has been drawn, a good moment to move on.
  final VoidCallback? onSettled;
  final double height;

  @override
  State<LiquidFillButton> createState() => _LiquidFillButtonState();
}

class _LiquidFillButtonState extends State<LiquidFillButton> with TickerProviderStateMixin {
  late final _level = SpringValue(
    vsync: this,
    spring: OvSprings.sheet,
    value: widget.done ? 1 : widget.progress ?? 1,
    precision: .001,
  );

  /// 0 is the full width, 1 a round drop.
  late final _gather = SpringValue(vsync: this, spring: OvSprings.drop, value: widget.done ? 1 : 0, precision: .002);
  late final _check = AnimationController(
    vsync: this,
    duration: const Duration(milliseconds: 420),
    value: widget.done ? 1 : 0,
  );
  late final _waves = AnimationController(vsync: this, duration: const Duration(milliseconds: 1500));
  Timer? _next;

  bool get _working => widget.progress != null && !widget.done;

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    _runWaves();
  }

  void _runWaves() {
    if (_working && !reducedMotionOf(context)) {
      if (!_waves.isAnimating) _waves.repeat();
    } else {
      _waves.stop();
    }
  }

  @override
  void didUpdateWidget(LiquidFillButton old) {
    super.didUpdateWidget(old);
    final still = reducedMotionOf(context);
    _runWaves();
    if (widget.done && !old.done) {
      _level.to(1, jump: still);
      _next = Timer(Duration(milliseconds: still ? 0 : 420), () => _finish(still));
      return;
    }
    if (!widget.done && old.done) {
      _next?.cancel();
      _gather.to(0, jump: still);
      _check.value = 0;
    }
    final level = widget.progress ?? 1;
    if (level != _level.target) _level.to(level.clamp(0, 1).toDouble(), jump: still);
  }

  void _finish(bool still) {
    if (!mounted) return;
    Haptics.success();
    _gather.to(1, jump: still);
    if (still) {
      _check.value = 1;
      widget.onSettled?.call();
      return;
    }
    _next = Timer(const Duration(milliseconds: 180), () {
      if (!mounted) return;
      _check.forward(from: 0).whenCompleteOrCancel(() {
        if (mounted && widget.done) widget.onSettled?.call();
      });
    });
  }

  @override
  void dispose() {
    _next?.cancel();
    _level.dispose();
    _gather.dispose();
    _check.dispose();
    _waves.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final enabled = widget.onPressed != null && !_working && !widget.done;
    final solid = GlassSettings.tierOf(context) == GlassTier.solid;
    final painter = _LiquidPainter(
      level: _level,
      gather: _gather,
      waves: _waves,
      drop: widget.height,
      enabled: widget.onPressed != null || _working || widget.done,
      solid: solid,
    );
    // The liquid moves for as long as publishing takes: in a layer of its own, and drawn from the animations
    // themselves, so that nothing is built again while it waves. Only the end, when the words give way to the check,
    // builds.
    final face = RepaintBoundary(
      child: CustomPaint(
        painter: painter,
        child: ConstrainedBox(
          constraints: BoxConstraints(minHeight: widget.height, minWidth: double.infinity),
          child: AnimatedBuilder(
            animation: Listenable.merge([_gather, _check]),
            builder: (context, _) {
              final words = 1 - (_gather.value.clamp(0, 1.15) * 2.2).clamp(0, 1).toDouble();
              return Stack(
                alignment: Alignment.center,
                children: [
                  if (words > 0) ...[
                    _words(OvColors.ink, words),
                    ClipPath(clipper: _LiquidClip(painter), child: _words(OvColors.onAmber, words)),
                  ],
                  if (_check.value > 0)
                    OvIcon(
                      OvIcons.check,
                      size: 30,
                      weight: 2.6,
                      color: const Color(0xFF4A2208),
                      progress: Curves.easeOutCubic.transform(_check.value),
                    ),
                ],
              );
            },
          ),
        ),
      ),
    );
    if (enabled) {
      return GlassPressable(onPressed: widget.onPressed, semanticLabel: widget.label, child: face);
    }
    return Semantics(
      container: true,
      liveRegion: true,
      label: widget.done ? widget.doneLabel : (_working ? widget.workingLabel : widget.label),
      value: _working ? '${(widget.progress!.clamp(0, 1) * 100).round()}%' : null,
      child: ExcludeSemantics(child: face),
    );
  }

  Widget _words(Color color, double opacity) {
    final ink = color.withValues(alpha: opacity * (widget.onPressed == null && !_working && !widget.done ? .5 : 1));
    return Center(
      heightFactor: 1,
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 26, vertical: 12),
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            if (widget.icon != null && !_working)
              Padding(
                padding: const EdgeInsets.only(right: 10),
                child: OvIcon(widget.icon!, size: 19, weight: 2.2, color: ink),
              ),
            Flexible(
              child: Text(
                _working ? widget.workingLabel : widget.label,
                textAlign: TextAlign.center,
                style: OvType.button.copyWith(fontWeight: FontWeight.w700, color: ink),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _LiquidPainter extends CustomPainter {
  _LiquidPainter({
    required this.level,
    required this.gather,
    required this.waves,
    required this.drop,
    required this.enabled,
    required this.solid,
  }) : super(repaint: Listenable.merge([level, gather, waves]));

  final SpringValue level, gather;
  final AnimationController waves;

  /// Width of the round drop it gathers into.
  final double drop;
  final bool enabled, solid;

  static const _shape = GlassShape.pill;

  double get _level => level.value.clamp(0, 1).toDouble();
  double _width(Size size) => ui.lerpDouble(size.width, drop, gather.value.clamp(0, 1.15).toDouble())!;

  Rect _body(Size size) => Rect.fromCenter(center: size.center(Offset.zero), width: _width(size), height: size.height);

  /// The liquid up to its wavy front. [behind] shifts the wave for the paler sheet of liquid at the back.
  Path liquid(Size size, {bool behind = false}) {
    final body = _body(size);
    final level = _level, phase = waves.value;
    if (level >= 1) return Path()..addRect(body.inflate(2));
    final swell = waves.isAnimating || phase > 0 ? math.min(1.0, math.min(level, 1 - level) * 12) : 0.0;
    final front = body.left + body.width * level + (behind ? 7 * swell : 0);
    final turn = phase * math.pi * 2 + (behind ? 1.1 : 0);
    final path = Path()
      ..moveTo(body.left - 2, body.top)
      ..lineTo(front + _wave(0, turn) * swell, body.top);
    const steps = 20;
    for (var i = 1; i <= steps; i++) {
      final y = i / steps;
      path.lineTo(front + _wave(y, turn) * swell, body.top + body.height * y);
    }
    return path
      ..lineTo(body.left - 2, body.bottom)
      ..close();
  }

  static double _wave(double y, double turn) =>
      7.5 * math.sin(y * math.pi * 2.3 + turn) + 3.2 * math.sin(y * math.pi * 4.1 - turn * 2 + .8);

  @override
  void paint(Canvas canvas, Size size) {
    final body = _body(size);
    final level = _level;
    const amber = GlassRecipe.amber;
    if (!enabled) {
      solid
          ? paintSolid(canvas, body, _shape, GlassRecipe.clear)
          : paintGlassBody(canvas, body, _shape, GlassRecipe.clear, under: GlassRecipe.clear.shade);
      return;
    }
    if (!solid) paintGlassShadows(canvas, body, _shape, amber.shadows, strength: .35 + .65 * level);
    if (level < 1) {
      solid
          ? paintSolid(canvas, body, _shape, GlassRecipe.well)
          : paintGlassBody(canvas, body, _shape, GlassRecipe.well);
    }
    canvas.save();
    _shape.clip(canvas, body);
    if (level > 0 && level < 1) {
      canvas.drawPath(liquid(size, behind: true), Paint()..color = const Color(0x6BF3CE84));
      canvas.drawPath(
        liquid(size),
        Paint()
          ..shader = ui.Gradient.linear(
            body.centerLeft,
            Offset(body.left + body.width * level, body.center.dy),
            const [Color(0xFFD9A24B), Color(0xFFF6DFA6), Color(0xFFE9BE70)],
            const [0, .62, 1],
          ),
      );
    }
    canvas.clipPath(liquid(size));
    if (level > 0) {
      if (level >= 1) {
        solid ? paintSolid(canvas, body, _shape, amber) : paintGlassBody(canvas, body, _shape, amber);
      } else {
        // Light on the liquid: the amber recipe without its fill.
        paintGlassBody(canvas, body, _shape, _sheen);
      }
    }
    canvas.restore();
    final round = 1 - ((_width(size) - size.height) / 90).clamp(0, 1).toDouble();
    if (round > 0 && !solid) paintSpecular(canvas, body, opacity: .85 * round, round: true);
  }

  static const _sheen = GlassRecipe(
    angle: 180,
    fill: [Color(0x00FFFFFF), Color(0x00FFFFFF)],
    topLine: Color.fromRGBO(255, 255, 255, .8),
    bottom: GlassBand(Color.fromRGBO(255, 248, 226, .5), 14),
    solid: Color(0xFFF0C877),
    solidBorder: OvColors.onAmber,
  );

  @override
  bool shouldRepaint(_LiquidPainter old) => old.drop != drop || old.enabled != enabled || old.solid != solid;
}

/// The words in the colour of the liquid, cut off at its front. The words fill the width of the button, so the front
/// is at the same place for both.
class _LiquidClip extends CustomClipper<Path> {
  _LiquidClip(this.painter) : super(reclip: Listenable.merge([painter.level, painter.gather, painter.waves]));
  final _LiquidPainter painter;

  @override
  Path getClip(Size size) => painter.liquid(size);

  @override
  bool shouldReclip(_LiquidClip old) => old.painter.drop != painter.drop;
}
