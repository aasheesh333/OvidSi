import 'dart:math' as math;
import 'dart:ui' as ui;

import 'package:flutter/widgets.dart';

import '../glass/deform.dart';
import '../glass/paint.dart';
import '../glass/scopes.dart';
import '../glass/shape.dart';
import '../glass/tone.dart';
import '../motion/springs.dart';

/// A drop of water resting on a painting. Decoration only: it takes no touches and is hidden from screen readers.
///
/// Put the painting and the drops inside one `GlassStill(image: painting)`, which fills the same area as the painting
/// with the same fit. Each drop shows its piece of that picture enlarged and upside down at the rim, without reading
/// the screen.
class WaterDrop extends StatefulWidget {
  const WaterDrop({super.key, required this.size, this.floating = true, this.phase = 0});

  final double size;

  /// Drifts slowly up and down.
  final bool floating;

  /// 0 to 1. Gives neighbouring drops a different rhythm.
  final double phase;

  @override
  State<WaterDrop> createState() => _WaterDropState();
}

class _WaterDropState extends State<WaterDrop> with SingleTickerProviderStateMixin {
  late final _drift = AnimationController(vsync: this, duration: const Duration(seconds: 9));

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (!widget.floating || reducedMotionOf(context)) {
      _drift.stop();
    } else if (!_drift.isAnimating) {
      _drift.repeat();
    }
  }

  @override
  void dispose() {
    _drift.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final hasPicture = GlassStillScope.of(context)?.image != null;
    return ExcludeSemantics(
      child: IgnorePointer(
        // Two layers: the drop is drawn once, and its drifting repaints nothing around it.
        child: RepaintBoundary(
          child: Deform(
            animation: _drift,
            matrix: (size) {
              final t = (_drift.value + widget.phase) * math.pi * 2;
              final c = size.center(Offset.zero);
              return Matrix4.identity()
                ..translateByDouble(c.dx + math.sin(t) * 3, c.dy + math.cos(t) * widget.size * .09, 0, 1)
                ..scaleByDouble(1 + .022 * math.sin(t * 2), 1 - .022 * math.sin(t * 2), 1, 1)
                ..translateByDouble(-c.dx, -c.dy, 0, 1);
            },
            child: RepaintBoundary(
              child: SizedBox.square(
                dimension: widget.size,
                child: _DropFace(picture: hasPicture),
              ),
            ),
          ),
        ),
      ),
    );
  }
}

class _DropFace extends LeafRenderObjectWidget {
  const _DropFace({required this.picture});
  final bool picture;

  @override
  RenderObject createRenderObject(BuildContext context) => _RenderDropFace(picture);

  @override
  void updateRenderObject(BuildContext context, RenderObject renderObject) {
    (renderObject as _RenderDropFace)
      ..picture = picture
      ..markNeedsPaint();
  }
}

class _RenderDropFace extends RenderBox {
  _RenderDropFace(this.picture);
  bool picture;

  static const _shape = GlassShape.pill;

  @override
  bool get sizedByParent => true;

  @override
  Size computeDryLayout(BoxConstraints constraints) => constraints.biggest;

  @override
  void paint(PaintingContext context, Offset offset) {
    final canvas = context.canvas;
    final rect = offset & size;
    paintGlassShadows(canvas, rect, _shape, _water.shadows);
    if (picture) _paintPicture(canvas, offset, rect);
    paintGlassBody(canvas, rect, _shape, _water);
    paintSpecular(canvas, rect, opacity: .95, round: true);
    final echo = Rect.fromCenter(
      center: rect.bottomRight - Offset(size.width * .27, size.height * .18),
      width: size.width * .34,
      height: size.height * .5,
    );
    paintSpecular(canvas, echo, opacity: .5, round: true);
  }

  /// The middle shows the painting enlarged; towards the rim it turns upside down, as in a real drop.
  void _paintPicture(Canvas canvas, Offset offset, Rect rect) {
    RenderGlassStill? still;
    for (RenderObject? r = parent; r != null && still == null; r = r.parent) {
      if (r is RenderGlassStill) still = r;
    }
    if (still == null) return;
    const plain = ColorFilter.mode(Color(0x00000000), BlendMode.dst);
    void draw(double scale) {
      canvas.save();
      canvas.translate(rect.center.dx, rect.center.dy);
      canvas.scale(scale);
      canvas.translate(-rect.center.dx, -rect.center.dy);
      still!.paintBehind(canvas, offset, this, plain);
      canvas.restore();
    }

    canvas.save();
    _shape.clip(canvas, rect);
    draw(1.75);
    canvas.saveLayer(rect, Paint());
    draw(-.62);
    canvas.drawRect(
      rect,
      Paint()
        ..blendMode = BlendMode.dstIn
        ..shader = ui.Gradient.radial(
          rect.center,
          size.width / 2,
          const [Color(0x00000000), Color(0x00000000), Color(0xFF000000)],
          const [0, .52, .94],
        ),
    );
    canvas.restore();
    canvas.restore();
  }

  static const _water = GlassRecipe(
    angle: 180,
    fill: [Color.fromRGBO(30, 6, 4, .3), Color.fromRGBO(255, 255, 255, .04), Color.fromRGBO(255, 246, 222, .2)],
    stops: [0, .32, 1],
    topLine: Color.fromRGBO(255, 255, 255, .5),
    bottom: GlassBand(Color.fromRGBO(255, 246, 222, .5), 16),
    shadows: [
      GlassShadow(Color.fromRGBO(40, 10, 4, .6), dy: 14, blur: 22, spread: -8),
      GlassShadow(Color.fromRGBO(40, 10, 4, .35), dy: 3, blur: 5),
    ],
    solid: Color(0x00000000),
    solidBorder: Color(0x00000000),
  );
}
