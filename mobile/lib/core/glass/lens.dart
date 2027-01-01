import 'dart:math' as math;
import 'dart:ui' as ui;

import 'package:flutter/rendering.dart';
import 'package:flutter/widgets.dart';

/// How strongly a lens bends, frosts and darkens. Lengths are logical pixels.
@immutable
class LensOptics {
  const LensOptics({
    this.bevel = 18,
    this.shift = 24,
    this.frost = 2,
    this.split = .05,
    this.saturation = 1.35,
    this.edgeShade = .07,
    this.magnify = 1,
    this.rim = .55,
    this.dim = 0,
    this.tint = const Color(0x00000000),
  });

  /// Width of the curved edge and how far it moves the picture.
  final double bevel, shift;

  /// Radius of the softening; below half a pixel the lens stays clear.
  final double frost;
  final double split, saturation, edgeShade, magnify, rim;

  /// Darkens bright parts of the picture more than dark ones, for light text on top.
  final double dim;
  final Color tint;

  static const light = Offset(-.55, -.83);
  static const rimWidth = 1.5;

  @override
  bool operator ==(Object other) =>
      other is LensOptics &&
      other.bevel == bevel &&
      other.shift == shift &&
      other.frost == frost &&
      other.split == split &&
      other.saturation == saturation &&
      other.edgeShade == edgeShade &&
      other.magnify == magnify &&
      other.rim == rim &&
      other.dim == dim &&
      other.tint == tint;

  @override
  int get hashCode => Object.hash(bevel, shift, frost, split, saturation, edgeShade, magnify, rim, dim, tint);
}

/// A bare refracting area. Its rectangle must not be rotated; moving and scaling are fine.
class LensBox extends LeafRenderObjectWidget {
  const LensBox({super.key, required this.program, required this.radius, required this.optics, this.backdropKey});

  final ui.FragmentProgram program;
  final double radius;
  final LensOptics optics;
  final BackdropKey? backdropKey;

  @override
  RenderObject createRenderObject(BuildContext context) => _RenderLens(program, radius, optics, backdropKey);

  @override
  void updateRenderObject(BuildContext context, RenderObject renderObject) => (renderObject as _RenderLens)
    ..radius = radius
    ..optics = optics
    ..backdropKey = backdropKey;
}

class _RenderLens extends RenderBox {
  _RenderLens(ui.FragmentProgram program, this._radius, this._optics, this._backdropKey)
    : _shader = program.fragmentShader();

  final ui.FragmentShader _shader;
  final LayerHandle<ClipRectLayer> _clip = LayerHandle<ClipRectLayer>();

  double _radius;
  set radius(double v) {
    if (v == _radius) return;
    _radius = v;
    markNeedsPaint();
  }

  LensOptics _optics;
  set optics(LensOptics v) {
    if (v == _optics) return;
    _optics = v;
    markNeedsPaint();
  }

  BackdropKey? _backdropKey;
  set backdropKey(BackdropKey? v) {
    if (v == _backdropKey) return;
    _backdropKey = v;
    markNeedsPaint();
  }

  @override
  bool get sizedByParent => true;

  @override
  Size computeDryLayout(BoxConstraints constraints) => constraints.biggest;

  @override
  bool get alwaysNeedsCompositing => true;

  @override
  void paint(PaintingContext context, Offset offset) {
    if (size.isEmpty) return;
    // A plain rectangle bounds the filter; the shader smooths the rounded edge itself.
    _clip.layer = context.pushClipRect(true, offset, (Offset.zero & size).inflate(1), (c, o) {
      final lens = (layer as _LensLayer?) ?? _LensLayer(_shader);
      lens
        ..bounds = o & size
        ..radius = _radius
        ..optics = _optics
        ..backdropKey = _backdropKey;
      layer = lens;
      c.pushLayer(lens, (_, _) {}, o);
    }, oldLayer: _clip.layer);
  }

  @override
  void dispose() {
    _clip.layer = null;
    _shader.dispose();
    super.dispose();
  }
}

/// Works out the lens rectangle while compositing, from the layers above it, so the lens stays on its widget when an
/// ancestor moves without repainting. The root layer already holds the device pixel ratio.
class _LensLayer extends BackdropFilterLayer {
  _LensLayer(this._shader);

  final ui.FragmentShader _shader;
  Rect bounds = Rect.zero;
  double radius = 0;
  LensOptics optics = const LensOptics();

  @override
  void updateSubtreeNeedsAddToScene() {
    markNeedsAddToScene();
    super.updateSubtreeNeedsAddToScene();
  }

  Matrix4 _toBackdrop() {
    final chain = <ContainerLayer>[];
    for (ContainerLayer? a = parent; a != null; a = a.parent) {
      chain.add(a);
    }
    final m = Matrix4.identity();
    for (var i = chain.length - 1; i > 0; i--) {
      chain[i].applyTransform(chain[i - 1], m);
    }
    if (chain.isNotEmpty) chain.first.applyTransform(this, m);
    return m;
  }

  @override
  void addToScene(ui.SceneBuilder builder) {
    final r = MatrixUtils.transformRect(_toBackdrop(), bounds);
    final k = bounds.isEmpty ? 1.0 : math.sqrt((r.width * r.height) / (bounds.width * bounds.height));
    final o = optics;
    final values = <double>[
      r.left, r.top, r.width, r.height, //
      radius * k, o.bevel * k, o.shift * k, o.frost * k, //
      LensOptics.light.dx, LensOptics.light.dy, o.rim, LensOptics.rimWidth * k, //
      o.split, o.saturation, o.edgeShade, o.magnify, //
      o.tint.r, o.tint.g, o.tint.b, o.tint.a, //
      o.dim, 0, 0, 0,
    ];
    for (var i = 0; i < values.length; i++) {
      _shader.setFloat(i + 2, values[i]); // floats 0 and 1 belong to the engine
    }
    // The engine copies the values into the filter, so every change needs a new one.
    filter = ui.ImageFilter.shader(_shader, filterQuality: ui.FilterQuality.low);
    super.addToScene(builder);
  }
}
