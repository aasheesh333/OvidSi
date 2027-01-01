import 'dart:ui' as ui;

import 'package:flutter/rendering.dart';
import 'package:flutter/widgets.dart';

/// Lets glass surfaces that float over the same picture share one reading of it.
///
/// Put it around controls that do not overlap each other, when everything behind them is painted before the first of
/// them. Do not put a tab bar and a header in one group: the page between them would be missing from the tab bar.
class GlassGroup extends StatefulWidget {
  const GlassGroup({super.key, required this.child});
  final Widget child;

  @override
  State<GlassGroup> createState() => _GlassGroupState();
}

class _GlassGroupState extends State<GlassGroup> {
  // Lenses and blurs are kept apart: one lens among blurs would stop the engine from running a single blur for all.
  final _lens = BackdropKey();
  final _frost = BackdropKey();

  @override
  Widget build(BuildContext context) => GlassKeys._(lens: _lens, frost: _frost, child: widget.child);
}

class GlassKeys extends InheritedWidget {
  const GlassKeys._({required this.lens, required this.frost, required super.child});

  /// Ends the group above, so that what is inside reads the screen on its own.
  const GlassKeys.none({super.key, required super.child}) : lens = null, frost = null;

  final BackdropKey? lens, frost;

  static GlassKeys? of(BuildContext context) => context.dependOnInheritedWidgetOfExactType<GlassKeys>();

  @override
  bool updateShouldNotify(GlassKeys old) => old.lens != lens || old.frost != frost;
}

/// Says that the glass inside lies on something that is already soft, or on a known picture, so nothing behind it has
/// to be read and blurred on every frame.
///
/// Without [image], surfaces are painted straight over what is there: right above `ArtworkBackdrop`, which is blurred
/// already. With [image] (the 48 by 69 blur of a poster, filling this widget), each surface shows its own piece of it,
/// which looks like frost over the sharp poster and costs next to nothing.
class GlassStill extends StatefulWidget {
  const GlassStill({super.key, this.image, this.fit = BoxFit.cover, required this.child});

  final ImageProvider? image;
  final BoxFit fit;
  final Widget child;

  @override
  State<GlassStill> createState() => _GlassStillState();
}

class _GlassStillState extends State<GlassStill> {
  ImageStream? _stream;
  ImageInfo? _info;
  late final _listener = ImageStreamListener(_onImage, onError: (_, _) {});

  void _onImage(ImageInfo info, bool sync) {
    setState(() {
      _info?.dispose();
      _info = info;
    });
  }

  void _resolve() {
    final stream = widget.image?.resolve(createLocalImageConfiguration(context));
    if (stream?.key == _stream?.key) return;
    _stream?.removeListener(_listener);
    _stream = stream?..addListener(_listener);
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    _resolve();
  }

  @override
  void didUpdateWidget(GlassStill old) {
    super.didUpdateWidget(old);
    if (old.image != widget.image) _resolve();
  }

  @override
  void dispose() {
    _stream?.removeListener(_listener);
    _info?.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => _StillBox(
    image: _info?.image,
    fit: widget.fit,
    child: GlassStillScope._(image: widget.image == null ? null : _info?.image, child: widget.child),
  );
}

class GlassStillScope extends InheritedWidget {
  const GlassStillScope._({this.image, required super.child});
  final ui.Image? image;

  static GlassStillScope? of(BuildContext context) => context.dependOnInheritedWidgetOfExactType<GlassStillScope>();

  @override
  bool updateShouldNotify(GlassStillScope old) => old.image != image;
}

class _StillBox extends SingleChildRenderObjectWidget {
  const _StillBox({required this.image, required this.fit, super.child});
  final ui.Image? image;
  final BoxFit fit;

  @override
  RenderObject createRenderObject(BuildContext context) => RenderGlassStill(image, fit);

  @override
  void updateRenderObject(BuildContext context, RenderObject renderObject) => (renderObject as RenderGlassStill)
    ..image = image
    ..fit = fit;
}

/// Marks the area the still picture fills. Glass below it looks it up while painting.
class RenderGlassStill extends RenderProxyBox {
  RenderGlassStill(this.image, this.fit);
  ui.Image? image;
  BoxFit fit;

  /// Draws the part of the picture that lies behind [surface], a render object below this one.
  void paintBehind(Canvas canvas, Offset offset, RenderBox surface, ColorFilter filter) {
    final picture = image;
    if (picture == null) return;
    final box = MatrixUtils.transformRect(
      Matrix4.tryInvert(surface.getTransformTo(this)) ?? Matrix4.identity(),
      Offset.zero & size,
    );
    final source = Size(picture.width.toDouble(), picture.height.toDouble());
    final fitted = applyBoxFit(fit, source, size);
    canvas.drawImageRect(
      picture,
      Alignment.center.inscribe(fitted.source, Offset.zero & source),
      box.shift(offset),
      Paint()
        ..colorFilter = filter
        ..filterQuality = FilterQuality.medium,
    );
  }
}
