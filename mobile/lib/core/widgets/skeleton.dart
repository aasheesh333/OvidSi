import 'dart:ui' as ui;

import 'package:flutter/rendering.dart';
import 'package:flutter/widgets.dart';

import '../glass/shape.dart';
import '../motion/springs.dart';

/// Runs one band of light over all [Skeleton] shapes inside it and announces [label] once.
class SkeletonGroup extends StatefulWidget {
  const SkeletonGroup({super.key, this.label = 'Loading', required this.child});
  final String label;
  final Widget child;

  @override
  State<SkeletonGroup> createState() => _SkeletonGroupState();
}

class _SkeletonGroupState extends State<SkeletonGroup> with SingleTickerProviderStateMixin {
  late final _pass = AnimationController(vsync: this, duration: const Duration(milliseconds: 1700));

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (reducedMotionOf(context)) {
      _pass.value = 0;
    } else if (!_pass.isAnimating) {
      _pass.repeat();
    }
  }

  @override
  void dispose() {
    _pass.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => Semantics(
    container: true,
    label: widget.label,
    child: ExcludeSemantics(
      child: RepaintBoundary(
        child: _SkeletonScope(pass: _pass, child: widget.child),
      ),
    ),
  );
}

class _SkeletonScope extends InheritedWidget {
  const _SkeletonScope({required this.pass, required super.child});
  final Animation<double> pass;

  @override
  bool updateShouldNotify(_SkeletonScope old) => old.pass != pass;
}

/// A placeholder shape. Put it inside a [SkeletonGroup].
class Skeleton extends StatelessWidget {
  const Skeleton({super.key, this.width, this.height, this.shape = const GlassShape(12)});
  final double? width, height;
  final GlassShape shape;

  @override
  Widget build(BuildContext context) => SizedBox(
    width: width,
    height: height,
    child: _SkeletonShape(
      pass: context.dependOnInheritedWidgetOfExactType<_SkeletonScope>()?.pass ?? const AlwaysStoppedAnimation(0),
      shape: shape,
    ),
  );
}

class _SkeletonShape extends LeafRenderObjectWidget {
  const _SkeletonShape({required this.pass, required this.shape});
  final Animation<double> pass;
  final GlassShape shape;

  @override
  RenderObject createRenderObject(BuildContext context) => _RenderSkeleton(pass, shape, MediaQuery.sizeOf(context));

  @override
  void updateRenderObject(BuildContext context, RenderObject renderObject) => (renderObject as _RenderSkeleton)
    ..shape = shape
    ..screen = MediaQuery.sizeOf(context);
}

class _RenderSkeleton extends RenderBox {
  _RenderSkeleton(this.pass, this.shape, this.screen);
  final Animation<double> pass;
  GlassShape shape;
  Size screen;

  @override
  bool get sizedByParent => true;

  @override
  Size computeDryLayout(BoxConstraints constraints) => constraints.constrain(
    Size(
      constraints.maxWidth.isFinite ? constraints.maxWidth : 0,
      constraints.maxHeight.isFinite ? constraints.maxHeight : 0,
    ),
  );

  @override
  void attach(PipelineOwner owner) {
    super.attach(owner);
    pass.addListener(markNeedsPaint);
  }

  @override
  void detach() {
    pass.removeListener(markNeedsPaint);
    super.detach();
  }

  @override
  void paint(PaintingContext context, Offset offset) {
    if (size.isEmpty) return;
    // The band is placed on the screen, not on the shape, so it crosses all shapes as one.
    final at = localToGlobal(Offset.zero);
    final x = (screen.width + 320) * pass.value - 220;
    final from = offset + Offset(x - at.dx - 110, -at.dy * .35);
    shape.draw(
      context.canvas,
      offset & size,
      Paint()
        ..shader = ui.Gradient.linear(
          from,
          from + const Offset(220, 77),
          const [Color(0x1FFFECD2), Color(0x4DFFF2E0), Color(0x1FFFECD2)],
          const [0, .5, 1],
        ),
    );
  }
}
