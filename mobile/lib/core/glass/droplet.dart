import 'dart:math' as math;
import 'dart:ui' as ui;

import 'package:flutter/rendering.dart';
import 'package:flutter/services.dart';
import 'package:flutter/widgets.dart';

import '../motion/haptics.dart';
import '../motion/springs.dart';
import '../theme/colors.dart';
import 'lens.dart';
import 'paint.dart';
import 'settings.dart';
import 'shader.dart';
import 'shape.dart';
import 'tone.dart';

/// Where the drop is and how it is stretched right now.
class DropletMotion extends ChangeNotifier {
  DropletMotion({required TickerProvider vsync, required double centre, required double width})
    : _centre = SpringValue(vsync: vsync, spring: OvSprings.drop, value: centre),
      _width = SpringValue(vsync: vsync, spring: OvSprings.drop, value: width),
      _lift = SpringValue(vsync: vsync, spring: OvSprings.drop, precision: .002) {
    _centre.addListener(notifyListeners);
    _width.addListener(notifyListeners);
    _lift.addListener(notifyListeners);
  }

  final SpringValue _centre, _width, _lift;

  double get centre => _centre.value;
  double get lift => _lift.value.clamp(0, 1.2).toDouble();

  /// 0 when resting, about 1 at full speed.
  double get rush => _tanh(_centre.velocity.abs() / 1100);

  void moveTo(double centre, double width, {bool jump = false}) {
    _centre.to(centre, jump: jump);
    _width.to(width, jump: jump);
  }

  void drag(double centre, double width) {
    _dragSpeed = _dragSpeed * .7 + (centre - _centre.value) * .3;
    _centre.value = centre;
    if ((_width.target - width).abs() > .5) _width.to(width);
  }

  double _dragSpeed = 0;

  void raise({bool jump = false}) => _lift.to(1, jump: jump);

  void settle(double centre, double width, {double velocity = 0, bool jump = false}) {
    _dragSpeed = 0;
    _lift.to(0, jump: jump);
    _centre.to(centre, velocity: velocity.clamp(-2600, 2600).toDouble(), jump: jump);
    _width.to(width, jump: jump);
  }

  /// The drop inside a track of [extent]. It stretches along its path, keeps its volume, and is squeezed against the
  /// ends instead of leaving the track.
  Rect rectIn(Size extent, double inset) {
    final stretch = math.max(rush, _tanh(_dragSpeed.abs() / 16)) * .24;
    final height = extent.height - inset * 2;
    var w = _width.value * (1 + stretch) + 10 * lift;
    var h = height * (1 - stretch * .55) + 9 * lift;
    var c = _centre.value;
    final low = inset + _width.value / 2, high = extent.width - inset - _width.value / 2;
    final past = c < low ? c - low : (c > high ? c - high : 0.0);
    if (past != 0) {
      c -= past * .7;
      w -= math.min(past.abs() * .8, w * .2);
      h += math.min(past.abs() * .35, 7);
    }
    return Rect.fromCenter(center: Offset(c, extent.height / 2), width: w, height: h);
  }

  static double _tanh(double x) => 1 - 2 / (math.exp(2 * x) + 1);

  @override
  void dispose() {
    _centre.dispose();
    _width.dispose();
    _lift.dispose();
    super.dispose();
  }
}

/// How the drop looks.
enum DropletLook {
  /// Rosy water over the tab bar; a real lens when lenses are on.
  water,

  /// Clear glass on a well.
  clear,

  /// The amber drop with dark text on it.
  amber,
}

/// Draws one item. [near] is 1 when the drop covers it and 0 when the drop is elsewhere.
typedef DropletItemBuilder = Widget Function(BuildContext context, int index, double near);

/// A row of choices with one drop that runs between them. The shared engine of the tab bar, the segmented control,
/// the chip row and the section slider.
class DropletRail extends StatefulWidget {
  const DropletRail({
    super.key,
    required this.widths,
    required this.labels,
    this.groupLabel,
    required this.index,
    required this.onChanged,
    required this.itemBuilder,
    required this.look,
    required this.height,
    this.inset = 4,
    this.margin,
    this.round = false,
    this.draggable = true,
    this.tabs = false,
  });

  /// Width of every item; the rail is as wide as their sum plus the margin on both sides.
  final List<double> widths;
  final List<String> labels;

  /// What is being chosen, for screen readers.
  final String? groupLabel;
  final int index;
  final ValueChanged<int> onChanged;
  final DropletItemBuilder itemBuilder;
  final DropletLook look;
  final double height;

  /// Space between the drop and the track.
  final double inset;

  /// Space before the first and after the last item; the same as [inset] unless given.
  final double? margin;

  /// Keeps the drop a circle however wide the items are.
  final bool round;
  final bool draggable;

  /// Tells assistive technology these are tabs rather than options.
  final bool tabs;

  double get _margin => margin ?? inset;
  double get extent => widths.fold(_margin * 2, (sum, w) => sum + w);

  /// A drop is never narrower than it is high.
  double _dropWidth(int i) => round ? height - inset * 2 : math.max(widths[i], height - inset * 2);

  @override
  State<DropletRail> createState() => _DropletRailState();
}

class _DropletRailState extends State<DropletRail> with TickerProviderStateMixin {
  late final _motion = DropletMotion(
    vsync: this,
    centre: _centreOf(widget.index),
    width: widget._dropWidth(widget.index),
  );
  late int _over = widget.index;
  bool _dragging = false;
  bool _focused = false;

  double _leftOf(int i) => widget.widths.take(i).fold(widget._margin, (sum, w) => sum + w);
  double _centreOf(int i) => _leftOf(i) + widget.widths[i] / 2;

  int _indexAt(double x) {
    var edge = widget._margin;
    for (var i = 0; i < widget.widths.length; i++) {
      edge += widget.widths[i];
      if (x < edge) return i;
    }
    return widget.widths.length - 1;
  }

  void _select(int i) {
    if (i != _over) Haptics.select();
    _over = i;
    if (i != widget.index) widget.onChanged(i);
  }

  @override
  void didUpdateWidget(DropletRail old) {
    super.didUpdateWidget(old);
    if (_dragging) return;
    final resized = !_same(old.widths, widget.widths) || old.inset != widget.inset;
    if (resized || old.index != widget.index) {
      _over = widget.index;
      final jump = reducedMotionOf(context) || (resized && old.index == widget.index);
      _motion.settle(_centreOf(widget.index), widget._dropWidth(widget.index), jump: jump);
    }
  }

  static bool _same(List<double> a, List<double> b) {
    if (a.length != b.length) return false;
    for (var i = 0; i < a.length; i++) {
      if ((a[i] - b[i]).abs() > .01) return false;
    }
    return true;
  }

  void _dragStart(DragStartDetails d) {
    _dragging = true;
    _motion.raise(jump: reducedMotionOf(context));
  }

  void _dragUpdate(DragUpdateDetails d) {
    final low = _centreOf(0), high = _centreOf(widget.widths.length - 1);
    final x = (_motion.centre + d.delta.dx).clamp(low - 6, high + 6).toDouble();
    final i = _indexAt(x);
    if (i != _over) {
      _over = i;
      Haptics.select();
    }
    _motion.drag(x, widget._dropWidth(i));
  }

  void _dragEnd([DragEndDetails? d]) {
    if (!_dragging) return;
    _dragging = false;
    final speed = d?.velocity.pixelsPerSecond.dx ?? 0;
    final landing = _indexAt(_motion.centre + speed * .08);
    _motion.settle(_centreOf(landing), widget._dropWidth(landing), velocity: speed, jump: reducedMotionOf(context));
    _select(landing);
  }

  KeyEventResult _onKey(FocusNode node, KeyEvent event) {
    if (event is KeyUpEvent) return KeyEventResult.ignored;
    final step = switch (event.logicalKey) {
      LogicalKeyboardKey.arrowRight => 1,
      LogicalKeyboardKey.arrowLeft => -1,
      _ => 0,
    };
    final next = widget.index + step;
    if (step == 0 || next < 0 || next >= widget.widths.length) return KeyEventResult.ignored;
    _select(next);
    return KeyEventResult.handled;
  }

  @override
  void dispose() {
    _motion.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final count = widget.widths.length;
    final tier = GlassSettings.tierOf(context, floating: widget.look == DropletLook.water && _isOnTop(context));
    final size = Size(widget.extent, widget.height);
    final rail = Focus(
      onKeyEvent: _onKey,
      onFocusChange: (on) =>
          setState(() => _focused = on && FocusManager.instance.highlightMode == FocusHighlightMode.traditional),
      child: GestureDetector(
        behavior: HitTestBehavior.opaque,
        excludeFromSemantics: true,
        onTapDown: (d) {
          if (_indexAt(d.localPosition.dx) == widget.index && !reducedMotionOf(context)) _motion.raise();
        },
        onTapCancel: () {
          if (!_dragging) _motion.settle(_centreOf(widget.index), widget._dropWidth(widget.index));
        },
        onTapUp: (d) {
          final i = _indexAt(d.localPosition.dx);
          if (i == widget.index) _motion.settle(_centreOf(i), widget._dropWidth(i), jump: reducedMotionOf(context));
          _select(i);
        },
        onHorizontalDragStart: widget.draggable ? _dragStart : null,
        onHorizontalDragUpdate: widget.draggable ? _dragUpdate : null,
        onHorizontalDragEnd: widget.draggable ? _dragEnd : null,
        onHorizontalDragCancel: widget.draggable ? _dragEnd : null,
        // The drop runs in a layer of its own, so the page around the rail is not painted again on its way. The
        // LayoutBuilder is there for its build scope: the items are built again with every frame of the run, and
        // without it each of those would lay out every LayoutBuilder above the rail, and with it the page.
        child: RepaintBoundary(
          child: LayoutBuilder(
            builder: (context, _) => AnimatedBuilder(
              animation: _motion,
              builder: (context, _) {
                final drop = _motion.rectIn(size, widget.inset);
                final items = [
                  for (var i = 0; i < count; i++)
                    Positioned(
                      left: _leftOf(i),
                      top: 0,
                      bottom: 0,
                      width: widget.widths[i],
                      child: widget.itemBuilder(context, i, _nearness(i, drop)),
                    ),
                ];
                final look = _Drop(
                  look: widget.look,
                  solid: tier == GlassTier.solid,
                  lift: _motion.lift,
                  focused: _focused,
                );
                return Stack(
                  clipBehavior: Clip.none,
                  children: [
                    Positioned.fromRect(
                      rect: drop,
                      child: CustomPaint(painter: look, size: Size.infinite),
                    ),
                    ...items,
                    // The lens lies over the items and bends them, strongly only while it is lifted or on its way.
                    if (tier == GlassTier.lens && GlassShader.program != null)
                      Positioned.fromRect(
                        rect: drop,
                        child: CustomPaint(
                          foregroundPainter: const _Rim(),
                          child: LensBox(
                            program: GlassShader.program!,
                            radius: double.infinity,
                            optics: _water(math.max(_motion.lift, _motion.rush)),
                          ),
                        ),
                      ),
                  ],
                );
              },
            ),
          ),
        ),
      ),
    );
    return Semantics(
      container: true,
      explicitChildNodes: true,
      role: widget.tabs ? SemanticsRole.tabBar : SemanticsRole.none,
      label: widget.groupLabel,
      child: SizedBox(
        width: size.width,
        height: size.height,
        child: Stack(
          clipBehavior: Clip.none,
          children: [
            Positioned.fill(child: ExcludeSemantics(child: rail)),
            for (var i = 0; i < count; i++)
              Positioned(
                left: _leftOf(i),
                top: 0,
                bottom: 0,
                width: widget.widths[i],
                child: Semantics(
                  container: true,
                  role: widget.tabs ? SemanticsRole.tab : SemanticsRole.none,
                  button: !widget.tabs,
                  inMutuallyExclusiveGroup: widget.tabs ? null : true,
                  selected: i == widget.index,
                  label: widget.labels[i],
                  onTap: () => _select(i),
                ),
              ),
          ],
        ),
      ),
    );
  }

  /// [stir] is 0 at rest, where the label must stay sharp, and 1 when the drop is lifted or rushing.
  static LensOptics _water(double stir) => LensOptics(
    bevel: 7 + 8 * stir,
    shift: 4 + 16 * stir,
    frost: 0,
    split: .045 * stir,
    saturation: 1,
    edgeShade: .05 + .07 * stir,
    magnify: 1 + .16 * stir,
    rim: .35 + .4 * stir,
  );

  /// Below a sheet or dialog the lens rests, which leaves the reading of the screen to the sheet.
  static bool _isOnTop(BuildContext context) => ModalRoute.isCurrentOf(context) ?? true;

  double _nearness(int i, Rect drop) {
    final left = _leftOf(i), right = left + widget.widths[i];
    final covered = math.min(right, drop.right) - math.max(left, drop.left);
    return (covered / math.min(widget.widths[i], drop.width)).clamp(0, 1).toDouble();
  }
}

class _Drop extends CustomPainter {
  const _Drop({required this.look, required this.solid, required this.lift, required this.focused});
  final DropletLook look;
  final bool solid;
  final double lift;
  final bool focused;

  @override
  void paint(Canvas canvas, Size size) {
    final rect = Offset.zero & size;
    const shape = GlassShape.pill;
    final recipe = look == DropletLook.amber ? GlassRecipe.amber : GlassRecipe.clear;
    if (solid) {
      paintSolid(canvas, rect, shape, look == DropletLook.amber ? GlassRecipe.amber : _solidDrop);
    } else {
      paintGlassShadows(canvas, rect, shape, recipe.shadows, strength: .8 + .2 * lift);
      if (look == DropletLook.water) {
        shape.draw(
          canvas,
          rect,
          Paint()
            ..shader = ui.Gradient.linear(rect.topCenter, rect.bottomCenter, const [
              Color.fromRGBO(202, 122, 128, .6),
              Color.fromRGBO(122, 52, 70, .78),
            ]),
        );
      }
      paintGlassBody(canvas, rect, shape, recipe, under: look == DropletLook.clear ? recipe.shade : null);
      if (look == DropletLook.water) paintSpecular(canvas, rect, opacity: .5 + .2 * lift);
    }
    if (focused) {
      shape.draw(
        canvas,
        rect,
        Paint()
          ..style = PaintingStyle.stroke
          ..strokeWidth = 2.5
          ..color = OvColors.focus,
        inset: -2,
      );
    }
  }

  static const _solidDrop = GlassRecipe(
    angle: 180,
    fill: [Color(0xFF8A4656), Color(0xFF8A4656)],
    solid: Color(0xFF8A4656),
    solidBorder: OvColors.ink,
  );

  @override
  bool shouldRepaint(_Drop old) => old.look != look || old.solid != solid || old.lift != lift || old.focused != focused;
}

/// The lens swallows the rim painted below it, so the rim is drawn again on top.
class _Rim extends CustomPainter {
  const _Rim();

  @override
  void paint(Canvas canvas, Size size) => paintRim(canvas, Offset.zero & size, GlassShape.pill, GlassRecipe.clear);

  @override
  bool shouldRepaint(_Rim old) => false;
}
