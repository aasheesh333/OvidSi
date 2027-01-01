import 'dart:ui' as ui;

import 'package:flutter/widgets.dart';

import '../glass/scopes.dart';
import '../motion/springs.dart';
import '../theme/ambient.dart';
import '../theme/colors.dart';
import '../theme/type.dart';

/// The ground of every screen: the chosen artwork, blurred, in its own colour. Cross-fades when the artwork changes.
///
/// Glass inside [child] is painted straight onto it without reading the screen (see [GlassStill]). It also hands the
/// palette down ([AmbientPalette.of]) and sets the default text style.
class ArtworkBackdrop extends StatefulWidget {
  const ArtworkBackdrop({
    super.key,
    this.image,
    this.palette = AmbientPalette.standard,
    this.brightness = .7,
    this.fadeBottom = true,
    required this.child,
  });

  /// The 48 by 69 blur picture of a template, `assets/blur/<id>.webp`.
  final ImageProvider? image;
  final AmbientPalette palette;

  /// Light left in the picture before the wash is laid over it.
  final double brightness;

  /// Darkens the lower edge so a tab bar or a button row stands out.
  final bool fadeBottom;
  final Widget child;

  @override
  State<ArtworkBackdrop> createState() => _ArtworkBackdropState();
}

class _ArtworkBackdropState extends State<ArtworkBackdrop> with SingleTickerProviderStateMixin, WidgetsBindingObserver {
  late final _fade = AnimationController(vsync: this, duration: const Duration(milliseconds: 900), value: 1);

  ImageStream? _stream;
  late final _listener = ImageStreamListener((info, _) => _onImage(info), onError: (_, _) {});
  ImageInfo? _source;
  ui.Image? _wall, _previous;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    _fade.addStatusListener((status) {
      if (status == AnimationStatus.completed) {
        setState(() {
          _previous?.dispose();
          _previous = null;
        });
      }
    });
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    _resolve();
  }

  @override
  void didUpdateWidget(ArtworkBackdrop old) {
    super.didUpdateWidget(old);
    if (old.image != widget.image) {
      _resolve();
    } else if (old.palette != widget.palette || old.brightness != widget.brightness) {
      _show();
    }
  }

  void _resolve() {
    final stream = widget.image?.resolve(createLocalImageConfiguration(context));
    if (stream != null && stream.key == _stream?.key) return;
    _stream?.removeListener(_listener);
    _stream = stream?..addListener(_listener);
  }

  void _onImage(ImageInfo info) {
    _source?.dispose();
    _source = info;
    _show();
  }

  void _show() {
    final source = _source;
    if (source == null) return;
    _previous?.dispose();
    _previous = _wall;
    _wall = _bake(source.image, widget.palette, widget.brightness);
    if (_previous == null || reducedMotionOf(context)) {
      _fade.value = 1;
    } else {
      _fade.forward(from: 0);
    }
    if (mounted) setState(() {});
  }

  /// Turns the tiny picture into a smooth one once, so that every later frame only stretches a small texture.
  static ui.Image _bake(ui.Image source, AmbientPalette palette, double brightness) {
    const size = Size(192, 276);
    final recorder = ui.PictureRecorder();
    final canvas = Canvas(recorder);
    final area = Offset.zero & size;
    final whole = Offset.zero & Size(source.width.toDouble(), source.height.toDouble());
    canvas.clipRect(area);
    canvas.drawImageRect(
      source,
      whole,
      area.inflate(14),
      Paint()
        ..filterQuality = FilterQuality.medium
        ..colorFilter = ColorFilter.mode(
          Color.lerp(const Color(0xFF000000), palette.wash, brightness)!,
          BlendMode.modulate,
        )
        ..imageFilter = ui.ImageFilter.blur(sigmaX: 11, sigmaY: 11, tileMode: TileMode.clamp),
    );
    final picture = recorder.endRecording();
    final image = picture.toImageSync(size.width.toInt(), size.height.toInt());
    picture.dispose();
    return image;
  }

  /// The baked picture lives on the graphics card and can be lost while the app is away.
  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state != AppLifecycleState.resumed || _source == null) return;
    setState(() {
      _wall?.dispose();
      _wall = _bake(_source!.image, widget.palette, widget.brightness);
    });
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    _stream?.removeListener(_listener);
    _source?.dispose();
    _wall?.dispose();
    _previous?.dispose();
    _fade.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => AmbientScope(
    palette: widget.palette,
    child: DefaultTextStyle(
      style: OvType.body,
      child: Stack(
        fit: StackFit.expand,
        children: [
          RepaintBoundary(
            child: CustomPaint(
              painter: _WallPainter(
                fade: _fade,
                wall: _wall,
                previous: _previous,
                deep: widget.palette.deep,
                fadeBottom: widget.fadeBottom,
              ),
            ),
          ),
          GlassStill(child: widget.child),
        ],
      ),
    ),
  );
}

class _WallPainter extends CustomPainter {
  _WallPainter({
    required this.fade,
    required this.wall,
    required this.previous,
    required this.deep,
    required this.fadeBottom,
  }) : super(repaint: fade);

  final Animation<double> fade;
  final ui.Image? wall, previous;
  final Color deep;
  final bool fadeBottom;

  @override
  void paint(Canvas canvas, Size size) {
    final area = Offset.zero & size;
    canvas.drawRect(area, Paint()..color = Color.lerp(OvColors.ground, deep, .5)!);
    if (previous != null) _draw(canvas, area, previous!, 1);
    if (wall != null) _draw(canvas, area, wall!, previous == null ? 1 : Curves.easeInOut.transform(fade.value));
    if (!fadeBottom) return;
    canvas.drawRect(
      area,
      Paint()
        ..shader = ui.Gradient.linear(Offset(0, size.height - 190), Offset(0, size.height), [
          deep.withValues(alpha: 0),
          deep.withValues(alpha: .62),
        ]),
    );
  }

  void _draw(Canvas canvas, Rect area, ui.Image image, double opacity) {
    final source = Size(image.width.toDouble(), image.height.toDouble());
    final fitted = applyBoxFit(BoxFit.cover, source, area.size);
    canvas.drawImageRect(
      image,
      Alignment.center.inscribe(fitted.source, Offset.zero & source),
      area,
      Paint()
        ..filterQuality = FilterQuality.low
        ..color = Color.fromRGBO(0, 0, 0, opacity),
    );
  }

  @override
  bool shouldRepaint(_WallPainter old) =>
      old.wall != wall || old.previous != previous || old.deep != deep || old.fadeBottom != fadeBottom;
}
