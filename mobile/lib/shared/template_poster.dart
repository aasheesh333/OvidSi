import 'dart:math' as math;

import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../core/core.dart' hide TemplateFonts;
import '../data/data.dart';
import 'artwork.dart';
import 'poster_names.dart';

/// A design as a picture, with names in its own lettering where the finished page has them. It fills the room it is
/// given. Wrap it in a button and give that a label: the poster itself says nothing to a screen reader.
///
/// The posters in the app carry no names, and every design says where they go, how wide they may be and in which
/// font. So the names are drawn here, live: the picture is the same for everybody and costs nothing to keep, and it
/// shows the person's own names the moment they are typed. They are fitted as `web/engine/page/names.js` fits them,
/// so a card promises what the page keeps: the same font, size and lines, within a few percent.
///
/// Whose names: those of [details] when given; otherwise the fill-once names of an occasion the design is for, when
/// they are complete and as many as the design is made for; otherwise the fictional names that come with the design.
/// A design that brings its own page (`kind: custom`) places the names itself, where the app cannot know, and its
/// poster stays without names.
class TemplatePoster extends ConsumerWidget {
  const TemplatePoster({
    super.key,
    required this.template,
    this.details,
    this.names = true,
    this.radius = 32,
    this.alignment = Alignment.center,
    this.child,
  });

  final TemplateSpec template;

  /// The details of an invitation. Without them the poster shows the fill-once names, or sample names.
  final Details? details;

  /// Leave them out on very small pictures, where nobody could read them.
  final bool names;
  final double radius;
  final Alignment alignment;

  /// Laid over the picture. Glass in it shows the soft picture behind itself without reading the screen.
  final Widget? child;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final pictures = ref.watch(backendProvider).templates;
    final own = details;
    final shown = !names || template.json['kind'] == 'custom'
        ? null
        : own != null
        ? PosterNames.ofDetails(own)
        : ref.watch(profilesProvider.select((all) => PosterNames.ofPerson(template, all.value ?? const {})));
    final blur = template.blurImage(pictures);
    return GlassStill(
      image: blur,
      child: ClipRSuperellipse(
        borderRadius: BorderRadius.circular(radius),
        child: ColoredBox(
          color: template.palette.deep,
          child: Stack(
            fit: StackFit.expand,
            children: [
              if (blur != null) Image(image: blur, fit: BoxFit.cover, alignment: alignment, excludeFromSemantics: true),
              for (final picture in template.posterImages(pictures)) _Picture(image: picture, alignment: alignment),
              if (shown != null)
                RepaintBoundary(
                  child: _Lettering(template: template, names: shown, alignment: alignment),
                ),
              ?child,
            ],
          ),
        ),
      ),
    );
  }
}

/// A poster picture, decoded no larger than it is shown, which comes up softly over the blur.
class _Picture extends StatelessWidget {
  const _Picture({required this.image, required this.alignment});
  final ImageProvider image;
  final Alignment alignment;

  static const _fullWidth = 780;

  @override
  Widget build(BuildContext context) => LayoutBuilder(
    builder: (context, constraints) {
      // In steps, so that a list, a sheet and a turned phone share the same decoded picture.
      final needed = math.max(constraints.maxWidth, constraints.maxHeight * 390 / 560);
      final width = (needed * MediaQuery.devicePixelRatioOf(context) / 130).ceil() * 130;
      return Image(
        image: width >= _fullWidth ? image : ResizeImage(image, width: width),
        fit: BoxFit.cover,
        alignment: alignment,
        excludeFromSemantics: true,
        gaplessPlayback: true,
        errorBuilder: (_, _, _) => const SizedBox.shrink(),
        frameBuilder: (context, child, frame, sync) => sync
            ? child
            : AnimatedOpacity(
                opacity: frame == null ? 0 : 1,
                duration: const Duration(milliseconds: 220),
                child: child,
              ),
      );
    },
  );
}

class _Lettering extends StatefulWidget {
  const _Lettering({required this.template, required this.names, required this.alignment});
  final TemplateSpec template;
  final PosterNames names;
  final Alignment alignment;

  @override
  State<_Lettering> createState() => _LetteringState();
}

class _LetteringState extends State<_Lettering> {
  late PosterLettering _lettering = PosterLettering(widget.template, widget.names);

  @override
  void didUpdateWidget(_Lettering old) {
    super.didUpdateWidget(old);
    final same = identical(old.template, widget.template) || old.template == widget.template;
    if (same && old.names == widget.names) return;
    _lettering.dispose();
    _lettering = PosterLettering(widget.template, widget.names);
  }

  @override
  void dispose() {
    _lettering.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => CustomPaint(painter: _LetteringPainter(_lettering, widget.alignment));
}

class _LetteringPainter extends CustomPainter {
  const _LetteringPainter(this.lettering, this.alignment);
  final PosterLettering lettering;
  final Alignment alignment;

  @override
  void paint(Canvas canvas, Size size) => lettering.paint(canvas, size, alignment);

  @override
  bool shouldRepaint(_LetteringPainter old) => old.lettering != lettering || old.alignment != alignment;
}
