import 'dart:math' as math;
import 'dart:ui' as ui;

import 'package:flutter/widgets.dart';

import '../glass/paint.dart';
import '../glass/settings.dart';
import '../glass/shape.dart';
import '../glass/surface.dart';
import '../glass/tone.dart';
import '../motion/haptics.dart';
import '../motion/springs.dart';
import '../theme/colors.dart';
import '../theme/type.dart';

/// A switch whose thumb is a drop: it stretches towards its new side while the track fills with amber.
/// Use [GlassToggleRow] when it has a text beside it.
class GlassToggle extends StatelessWidget {
  const GlassToggle({super.key, required this.value, required this.onChanged, required this.label});

  final bool value;
  final ValueChanged<bool>? onChanged;
  final String label;

  @override
  Widget build(BuildContext context) => _ToggleTarget(
    value: value,
    onChanged: onChanged,
    label: label,
    builder: (focused) => SizedBox(
      width: 68,
      height: 48,
      child: Center(
        child: _ToggleFace(value: value, enabled: onChanged != null, focused: focused),
      ),
    ),
  );
}

/// A full-width well with a title, an optional explanation and a switch. The whole row can be pressed.
class GlassToggleRow extends StatelessWidget {
  const GlassToggleRow({super.key, required this.title, this.detail, required this.value, required this.onChanged});

  final String title;
  final String? detail;
  final bool value;
  final ValueChanged<bool>? onChanged;

  @override
  Widget build(BuildContext context) => _ToggleTarget(
    value: value,
    onChanged: onChanged,
    label: title,
    hint: detail,
    builder: (focused) => GlassSurface(
      tone: GlassTone.well,
      padding: const EdgeInsets.fromLTRB(18, 12, 14, 12),
      child: Row(
        children: [
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              mainAxisSize: MainAxisSize.min,
              children: [
                Text(title, style: OvType.cardTitle),
                if (detail != null)
                  Padding(
                    padding: const EdgeInsets.only(top: 2),
                    child: Text(detail!, style: OvType.caption),
                  ),
              ],
            ),
          ),
          const SizedBox(width: 14),
          _ToggleFace(value: value, enabled: onChanged != null, focused: focused),
        ],
      ),
    ),
  );
}

class _ToggleTarget extends StatefulWidget {
  const _ToggleTarget({
    required this.value,
    required this.onChanged,
    required this.label,
    this.hint,
    required this.builder,
  });
  final bool value;
  final ValueChanged<bool>? onChanged;
  final String label;
  final String? hint;
  final Widget Function(bool focused) builder;

  @override
  State<_ToggleTarget> createState() => _ToggleTargetState();
}

class _ToggleTargetState extends State<_ToggleTarget> {
  bool _focused = false;

  void _set(bool on) {
    if (on == widget.value) return;
    Haptics.select();
    widget.onChanged!(on);
  }

  @override
  Widget build(BuildContext context) {
    final enabled = widget.onChanged != null;
    void flip() => _set(!widget.value);
    return Semantics(
      container: true,
      toggled: widget.value,
      enabled: enabled,
      label: widget.label,
      hint: widget.hint,
      onTap: enabled ? flip : null,
      child: FocusableActionDetector(
        enabled: enabled,
        onShowFocusHighlight: (on) => setState(() => _focused = on),
        actions: {ActivateIntent: CallbackAction<ActivateIntent>(onInvoke: (_) => flip())},
        child: ExcludeSemantics(
          child: GestureDetector(
            behavior: HitTestBehavior.opaque,
            excludeFromSemantics: true,
            onTap: enabled ? flip : null,
            onHorizontalDragUpdate: enabled
                ? (d) {
                    if (d.delta.dx.abs() > 1.5) _set(d.delta.dx > 0);
                  }
                : null,
            child: widget.builder(_focused),
          ),
        ),
      ),
    );
  }
}

class _ToggleFace extends StatefulWidget {
  const _ToggleFace({required this.value, required this.enabled, required this.focused});
  final bool value, enabled, focused;

  @override
  State<_ToggleFace> createState() => _ToggleFaceState();
}

class _ToggleFaceState extends State<_ToggleFace> with SingleTickerProviderStateMixin {
  late final _at = SpringValue(vsync: this, spring: OvSprings.drop, value: widget.value ? 1 : 0, precision: .002);

  @override
  void didUpdateWidget(_ToggleFace old) {
    super.didUpdateWidget(old);
    if (old.value != widget.value) _at.to(widget.value ? 1 : 0, jump: reducedMotionOf(context));
  }

  @override
  void dispose() {
    _at.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => RepaintBoundary(
    child: CustomPaint(
      size: const Size(68, 36),
      painter: _TogglePainter(
        at: _at,
        enabled: widget.enabled,
        focused: widget.focused,
        solid: GlassSettings.tierOf(context) == GlassTier.solid,
      ),
    ),
  );
}

class _TogglePainter extends CustomPainter {
  _TogglePainter({required this.at, required this.enabled, required this.focused, required this.solid})
    : super(repaint: at);
  final SpringValue at;
  final bool enabled, focused, solid;

  static const _shape = GlassShape.pill;

  @override
  void paint(Canvas canvas, Size size) {
    final track = Offset.zero & size;
    final on = at.value.clamp(0, 1).toDouble();
    final dim = enabled ? 1.0 : .45;

    paintGlassBody(canvas, track, _shape, GlassRecipe.well);
    if (on > 0) {
      _shape.draw(
        canvas,
        track,
        Paint()
          ..shader = ui.Gradient.linear(track.centerLeft, track.centerRight, [
            Color.fromRGBO(217, 155, 60, on * dim),
            Color.fromRGBO(243, 206, 132, on * dim),
          ]),
      );
    }
    final edge = Paint()
      ..style = PaintingStyle.stroke
      ..strokeWidth = solid ? 1.5 : 1;
    _shape.draw(
      canvas,
      track,
      edge..color = solid ? OvColors.ink : Color.fromRGBO(255, 240, 214, .22 + .3 * on),
      inset: edge.strokeWidth / 2,
    );

    // The thumb stretches with its speed and is pressed flat against the end when it arrives too fast.
    final stretch = math.min(at.velocity.abs() * .032, .3);
    final past = at.value < 0 ? -at.value : math.max(0.0, at.value - 1);
    final w = 40 * (1 + stretch) - past * 26, h = 30 * (1 - stretch * .45) + past * 9;
    final c = Offset(23 + 22 * on, size.height / 2);
    final thumb = Rect.fromCenter(center: c, width: w, height: h);
    canvas.drawRRect(
      _shape.rrect(thumb.translate(0, 3)),
      Paint()
        ..color = Color.fromRGBO(20, 2, 8, .4 * dim)
        ..maskFilter = const MaskFilter.blur(BlurStyle.normal, 4),
    );
    _shape.draw(
      canvas,
      thumb,
      Paint()
        ..shader = cssGradient(thumb, 170, [
          Color.fromRGBO(255, 255, 255, dim),
          Color.fromRGBO(255, 240, 216, .9 * dim),
        ]),
    );
    _shape.draw(
      canvas,
      thumb,
      Paint()
        ..shader = ui.Gradient.linear(thumb.bottomCenter, thumb.bottomCenter - const Offset(0, 9), [
          Color.fromRGBO(190, 120, 60, .3 * dim),
          const Color.fromRGBO(190, 120, 60, 0),
        ]),
    );
    if (focused) {
      _shape.draw(
        canvas,
        track,
        Paint()
          ..style = PaintingStyle.stroke
          ..strokeWidth = 2.5
          ..color = OvColors.focus,
        inset: -4,
      );
    }
  }

  @override
  bool shouldRepaint(_TogglePainter old) => old.enabled != enabled || old.focused != focused || old.solid != solid;
}
