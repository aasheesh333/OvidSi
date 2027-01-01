import 'package:flutter/rendering.dart';
import 'package:flutter/widgets.dart';

import 'filters.dart';
import 'lens.dart';
import 'paint.dart';
import 'scopes.dart';
import 'settings.dart';
import 'shader.dart';
import 'shape.dart';
import 'tone.dart';

/// A piece of glass.
///
/// It reads and blurs what is behind it only when that is needed: not inside another glass surface, and not inside a
/// [GlassStill] area such as `ArtworkBackdrop`. Use [live] for surfaces that float over moving content inside such an
/// area. A screen can afford two live surfaces or groups, no more.
class GlassSurface extends StatelessWidget {
  const GlassSurface({
    super.key,
    this.tone = GlassTone.smoked,
    this.shape = const GlassShape(28),
    this.tier,
    this.floating = false,
    this.live = false,
    this.gloss = false,
    this.optics,
    this.padding,
    this.child,
  });

  final GlassTone tone;
  final GlassShape shape;

  /// Forces a tier. Leave it out to let [GlassSettings] choose.
  final GlassTier? tier;

  /// A small control above the page: it gets the lens when lenses are on.
  final bool floating;

  /// Always read what is behind, even above `ArtworkBackdrop`.
  final bool live;

  /// Adds the bright spot of a round drop, for large circles such as an avatar.
  final bool gloss;

  /// Overrides the lens that belongs to [tone].
  final LensOptics? optics;
  final EdgeInsetsGeometry? padding;
  final Widget? child;

  @override
  Widget build(BuildContext context) {
    final inGlass = context.dependOnInheritedWidgetOfExactType<_InsideGlass>() != null;
    final wanted = tier ?? GlassSettings.tierOf(context, floating: floating);
    final still = live ? null : GlassStillScope.of(context);
    final reads = wanted != GlassTier.solid && tone.needsBackdrop && !inGlass && still == null;

    Widget content = child ?? const SizedBox.expand();
    if (padding != null) content = Padding(padding: padding!, child: content);
    content = _InsideGlass(
      child: IconTheme.merge(
        data: IconThemeData(color: tone.ink),
        child: DefaultTextStyle.merge(
          style: TextStyle(color: tone.ink),
          child: content,
        ),
      ),
    );

    // The tree keeps its shape in every tier, so a change of setting never resets what is inside.
    return Stack(
      fit: StackFit.passthrough,
      clipBehavior: Clip.none,
      children: [
        if (reads) Positioned.fill(key: const ValueKey('behind'), child: _behind(context, wanted)),
        _GlassPaint(
          key: const ValueKey('glass'),
          tone: tone,
          shape: shape,
          solid: wanted == GlassTier.solid,
          reads: reads,
          lens: wanted == GlassTier.lens,
          gloss: gloss,
          still: !inGlass && tone.needsBackdrop && still?.image != null,
          child: content,
        ),
      ],
    );
  }

  Widget _behind(BuildContext context, GlassTier wanted) {
    final keys = GlassKeys.of(context);
    final program = GlassShader.program;
    if (wanted == GlassTier.lens && program != null) {
      return LensBox(program: program, radius: shape.radius, optics: optics ?? lensFor(tone), backdropKey: keys?.lens);
    }
    return shape.clipChild(
      BackdropFilter(
        filter: tone == GlassTone.ivory ? GlassFilters.frostLight : GlassFilters.frostDark,
        backdropGroupKey: keys?.frost,
        child: const SizedBox.expand(),
      ),
    );
  }

  static LensOptics lensFor(GlassTone tone) => switch (tone) {
    GlassTone.ivory => const LensOptics(frost: 5, saturation: 1.5, tint: Color(0x4DFFF8EE)),
    GlassTone.smoked => const LensOptics(
      bevel: 22,
      shift: 34,
      frost: 6,
      saturation: 1.6,
      dim: 1.3,
      tint: Color.fromRGBO(20, 4, 6, .28),
    ),
    _ => const LensOptics(
      bevel: 17,
      shift: 22,
      frost: 2.4,
      saturation: 1.5,
      dim: 1.9,
      tint: Color.fromRGBO(28, 6, 8, .14),
    ),
  };
}

/// A small floating control such as a round button over a painting: clear glass that bends what it covers.
/// Falls back to frost by itself.
class LensControl extends StatelessWidget {
  const LensControl({
    super.key,
    this.tone = GlassTone.clear,
    this.shape = GlassShape.pill,
    this.optics,
    required this.child,
  });

  final GlassTone tone;
  final GlassShape shape;
  final LensOptics? optics;
  final Widget child;

  @override
  Widget build(BuildContext context) =>
      GlassSurface(tone: tone, shape: shape, optics: optics, floating: true, live: true, child: child);
}

class _InsideGlass extends InheritedWidget {
  const _InsideGlass({required super.child});

  @override
  bool updateShouldNotify(_InsideGlass old) => false;
}

class _GlassPaint extends SingleChildRenderObjectWidget {
  const _GlassPaint({
    super.key,
    required this.tone,
    required this.shape,
    required this.solid,
    required this.reads,
    required this.lens,
    required this.gloss,
    required this.still,
    super.child,
  });

  final GlassTone tone;
  final GlassShape shape;
  final bool solid, reads, lens, gloss, still;

  @override
  RenderObject createRenderObject(BuildContext context) => _RenderGlassPaint(this);

  @override
  void updateRenderObject(BuildContext context, RenderObject renderObject) =>
      (renderObject as _RenderGlassPaint).look = this;
}

class _RenderGlassPaint extends RenderProxyBox {
  _RenderGlassPaint(this._look);

  _GlassPaint _look;
  set look(_GlassPaint v) {
    // A picture behind the glass can change without any of these fields changing, so it always repaints.
    final same =
        v.tone == _look.tone &&
        v.shape == _look.shape &&
        v.solid == _look.solid &&
        v.reads == _look.reads &&
        v.lens == _look.lens &&
        v.gloss == _look.gloss;
    _look = v;
    if (!same || v.still) markNeedsPaint();
  }

  @override
  void paint(PaintingContext context, Offset offset) {
    final canvas = context.canvas;
    final rect = offset & size;
    final recipe = _look.tone.recipe;
    final shape = _look.shape;
    if (!size.isEmpty) {
      if (_look.solid) {
        paintSolid(canvas, rect, shape, recipe);
      } else {
        paintGlassShadows(canvas, rect, shape, recipe.shadows);
        final picture = _look.still ? _stillAbove() : null;
        if (picture?.image != null) {
          canvas.save();
          shape.clip(canvas, rect);
          final filter = _look.tone == GlassTone.ivory ? GlassFilters.light : GlassFilters.dark;
          picture!.paintBehind(canvas, offset, this, filter);
          canvas.restore();
        }
        final frosted = _look.reads && !_look.lens || picture?.image != null;
        final under = frosted ? recipe.veil : (_look.reads ? null : recipe.shade);
        paintGlassBody(canvas, rect, shape, recipe, under: under);
        if (_look.gloss) paintSpecular(canvas, rect, opacity: .85, round: true);
      }
    }
    super.paint(context, offset);
  }

  RenderGlassStill? _stillAbove() {
    for (RenderObject? r = parent; r != null; r = r.parent) {
      if (r is RenderGlassStill) return r;
    }
    return null;
  }
}
