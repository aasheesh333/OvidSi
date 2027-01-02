import 'package:flutter/rendering.dart';
import 'package:flutter/widgets.dart';

/// Paints its child through a matrix that follows [animation] and may depend on the child's size. Layout and hit
/// area stay as they are, and nothing is built again while it moves: a widget that rebuilds with every frame has
/// every `LayoutBuilder` above it laid out again each time.
class Deform extends SingleChildRenderObjectWidget {
  const Deform({super.key, required this.animation, required this.matrix, required super.child});
  final Listenable animation;
  final Matrix4 Function(Size size) matrix;

  @override
  RenderObject createRenderObject(BuildContext context) => _RenderDeform(animation, matrix);

  @override
  void updateRenderObject(BuildContext context, RenderObject renderObject) => (renderObject as _RenderDeform)
    ..animation = animation
    ..matrix = matrix;
}

class _RenderDeform extends RenderProxyBox {
  _RenderDeform(this._animation, this._matrix);

  Listenable _animation;
  set animation(Listenable value) {
    if (value == _animation) return;
    if (attached) {
      _animation.removeListener(markNeedsPaint);
      value.addListener(markNeedsPaint);
    }
    _animation = value;
  }

  Matrix4 Function(Size size) _matrix;
  set matrix(Matrix4 Function(Size size) value) {
    _matrix = value;
    markNeedsPaint();
  }

  @override
  void attach(PipelineOwner owner) {
    super.attach(owner);
    _animation.addListener(markNeedsPaint);
  }

  @override
  void detach() {
    _animation.removeListener(markNeedsPaint);
    super.detach();
  }

  @override
  void paint(PaintingContext context, Offset offset) {
    if (size.isEmpty) return;
    layer = context.pushTransform(
      needsCompositing,
      offset,
      _matrix(size),
      super.paint,
      oldLayer: layer as TransformLayer?,
    );
  }

  @override
  void applyPaintTransform(RenderBox child, Matrix4 transform) {
    if (!size.isEmpty) transform.multiply(_matrix(size));
  }
}
