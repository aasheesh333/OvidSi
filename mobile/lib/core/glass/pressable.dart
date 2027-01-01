import 'dart:math' as math;
import 'dart:ui' as ui;

import 'package:flutter/rendering.dart';
import 'package:flutter/widgets.dart';

import '../motion/haptics.dart';
import '../motion/springs.dart';
import '../theme/colors.dart';
import 'shape.dart';

/// Makes a piece of glass answer to touch: it swells under the finger, lights up where it is touched, leans towards
/// the finger when it moves, and wobbles back when let go. Also brings focus, keyboard and a 48 dp target.
class GlassPressable extends StatefulWidget {
  const GlassPressable({
    super.key,
    required this.onPressed,
    this.onLongPress,
    required this.semanticLabel,
    this.shape = GlassShape.pill,
    this.selected,
    this.focusNode,
    this.autofocus = false,
    required this.child,
  });

  /// Null disables it.
  final VoidCallback? onPressed;
  final VoidCallback? onLongPress;

  /// Read out in place of the texts inside.
  final String semanticLabel;
  final GlassShape shape;
  final bool? selected;
  final FocusNode? focusNode;
  final bool autofocus;
  final Widget child;

  @override
  State<GlassPressable> createState() => _GlassPressableState();
}

class _GlassPressableState extends State<GlassPressable> with TickerProviderStateMixin {
  static const _swell = .06;
  static const _mostSwell = 9.0;
  static const _mostPull = 7.0;

  late final _press = SpringValue(vsync: this, spring: OvSprings.drop, precision: .002);
  late final _pullX = SpringValue(vsync: this, spring: OvSprings.drop);
  late final _pullY = SpringValue(vsync: this, spring: OvSprings.drop);
  late final _moving = Listenable.merge([_press, _pullX, _pullY]);

  Offset? _down;
  Offset _touch = Offset.zero;
  bool _focused = false;

  bool get _enabled => widget.onPressed != null;

  void _hold(Offset at) {
    _down = at;
    _touch = at;
    Haptics.tap();
    _press.to(1);
  }

  void _follow(PointerMoveEvent e) {
    final down = _down;
    if (down == null || reducedMotionOf(context)) return;
    final d = e.localPosition - down;
    _touch = e.localPosition;
    _pullX.value = _soft(d.dx);
    _pullY.value = _soft(d.dy);
  }

  // Grows quickly at first and never past the limit, like stretching skin.
  double _soft(double d) => _mostPull * d / (d.abs() + 90);

  void _letGo() {
    _down = null;
    _press.to(0);
    if (_pullX.value != 0) _pullX.to(0);
    if (_pullY.value != 0) _pullY.to(0);
  }

  void _activate() {
    _touch = (context.size ?? Size.zero).center(Offset.zero);
    _press.value = 1;
    _press.to(0);
    widget.onPressed?.call();
  }

  @override
  void dispose() {
    _press.dispose();
    _pullX.dispose();
    _pullY.dispose();
    super.dispose();
  }

  Matrix4 _deform(Size size) {
    final p = _press.value;
    final wobble = (_press.velocity * .004).clamp(-.05, .05);
    final dx = _pullX.value, dy = _pullY.value;
    final sx =
        1 + p * math.min(_swell, _mostSwell / size.width) + dx.abs() / size.width * .9 - dy.abs() / size.width * .3;
    final sy =
        1 + p * math.min(_swell, _mostSwell / size.height) + dy.abs() / size.height * .9 - dx.abs() / size.height * .3;
    final c = size.center(Offset.zero);
    return Matrix4.identity()
      ..translateByDouble(c.dx + dx, c.dy + dy, 0, 1)
      ..scaleByDouble(sx * (1 - wobble * .4), sy * (1 + wobble), 1, 1)
      ..translateByDouble(-c.dx, -c.dy, 0, 1);
  }

  @override
  Widget build(BuildContext context) {
    final still = reducedMotionOf(context);
    final body = AnimatedBuilder(
      animation: _moving,
      builder: (context, child) => CustomPaint(
        foregroundPainter: _TouchPainter(
          shape: widget.shape,
          touch: _touch,
          press: _press.value.clamp(0, 1).toDouble(),
          focused: _focused,
        ),
        child: child,
      ),
      child: widget.child,
    );
    return Semantics(
      container: true,
      button: true,
      enabled: _enabled,
      selected: widget.selected,
      label: widget.semanticLabel,
      onTap: widget.onPressed,
      onLongPress: widget.onLongPress,
      child: FocusableActionDetector(
        enabled: _enabled,
        focusNode: widget.focusNode,
        autofocus: widget.autofocus,
        mouseCursor: _enabled ? SystemMouseCursors.click : MouseCursor.defer,
        onShowFocusHighlight: (on) => setState(() => _focused = on),
        actions: {ActivateIntent: CallbackAction<ActivateIntent>(onInvoke: (_) => _activate())},
        child: ExcludeSemantics(
          child: Listener(
            onPointerMove: _follow,
            onPointerUp: (_) => _down == null ? null : _letGo(),
            onPointerCancel: (_) => _down == null ? null : _letGo(),
            child: GestureDetector(
              behavior: HitTestBehavior.opaque,
              excludeFromSemantics: true,
              onTapDown: _enabled ? (d) => _hold(d.localPosition) : null,
              onTapUp: _enabled ? (_) => _letGo() : null,
              onTapCancel: _enabled ? _letGo : null,
              onTap: widget.onPressed,
              onLongPress: widget.onLongPress == null
                  ? null
                  : () {
                      Haptics.lift();
                      widget.onLongPress!();
                    },
              child: ConstrainedBox(
                constraints: const BoxConstraints(minWidth: 48, minHeight: 48),
                child: Align(
                  widthFactor: 1,
                  heightFactor: 1,
                  child: still ? body : _Deform(animation: _moving, matrix: _deform, child: body),
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}

/// Paints its child through a matrix that depends on the child's size. Layout and hit area stay as they are.
class _Deform extends SingleChildRenderObjectWidget {
  const _Deform({required this.animation, required this.matrix, required super.child});
  final Listenable animation;
  final Matrix4 Function(Size size) matrix;

  @override
  RenderObject createRenderObject(BuildContext context) => _RenderDeform(animation, matrix);

  @override
  void updateRenderObject(BuildContext context, RenderObject renderObject) =>
      (renderObject as _RenderDeform).matrix = matrix;
}

class _RenderDeform extends RenderProxyBox {
  _RenderDeform(this.animation, this.matrix);
  final Listenable animation;
  Matrix4 Function(Size size) matrix;

  @override
  void attach(PipelineOwner owner) {
    super.attach(owner);
    animation.addListener(markNeedsPaint);
  }

  @override
  void detach() {
    animation.removeListener(markNeedsPaint);
    super.detach();
  }

  @override
  void paint(PaintingContext context, Offset offset) {
    if (size.isEmpty) return;
    layer = context.pushTransform(
      needsCompositing,
      offset,
      matrix(size),
      super.paint,
      oldLayer: layer as TransformLayer?,
    );
  }

  @override
  void applyPaintTransform(RenderBox child, Matrix4 transform) {
    if (!size.isEmpty) transform.multiply(matrix(size));
  }
}

class _TouchPainter extends CustomPainter {
  const _TouchPainter({required this.shape, required this.touch, required this.press, required this.focused});
  final GlassShape shape;
  final Offset touch;
  final double press;
  final bool focused;

  @override
  void paint(Canvas canvas, Size size) {
    final rect = Offset.zero & size;
    if (press > 0) {
      final reach = math.max(size.shortestSide * 1.3, 70.0);
      shape.draw(
        canvas,
        rect,
        Paint()
          ..shader = ui.Gradient.radial(
            touch,
            reach,
            [
              Color.fromRGBO(255, 255, 255, .26 * press),
              Color.fromRGBO(255, 255, 255, .08 * press),
              Color.fromRGBO(255, 255, 255, .04 * press),
            ],
            const [0, .6, 1],
          ),
      );
    }
    if (focused) {
      shape.draw(
        canvas,
        rect,
        Paint()
          ..style = PaintingStyle.stroke
          ..strokeWidth = 2.5
          ..color = OvColors.focus,
        inset: -4,
      );
    }
  }

  @override
  bool shouldRepaint(_TouchPainter old) =>
      old.press != press || old.touch != touch || old.focused != focused || old.shape != shape;
}
