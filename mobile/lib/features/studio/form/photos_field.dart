import 'dart:math' as math;

import 'package:flutter/widgets.dart';

import '../../../core/core.dart' hide TemplateFonts;
import '../../../shared/shared.dart';
import 'form_binding.dart';
import 'form_plan.dart';

/// The photos of an invitation: add one, see it arrive, choose which one leads, take one out.
class PhotosField extends StatelessWidget {
  const PhotosField({super.key, required this.item, required this.form, this.invite = ''});
  final FormItem item;
  final FormBinding form;

  /// One line for the empty state, in the words of the plan.
  final String invite;

  int get _most => item.kind == InputKind.photo ? 1 : (item.most > 0 ? item.most : 6);

  Future<void> _add(BuildContext context) async {
    form.hands.visit(item.id);
    await attempt(context, form.photos!.add);
  }

  Future<void> _open(BuildContext context, String id) async {
    final photos = form.photos!;
    final isCover = form.details.cover == id || (form.details.cover.isEmpty && form.details.photos.firstOrNull == id);
    final wish = await showGlassSheet<_PhotoWish>(
      context,
      label: 'Photo',
      builder: (context) => _PhotoSheet(image: KeptImage.of(photos.urlOf(id)), isCover: isCover),
    );
    if (!context.mounted) return;
    switch (wish) {
      case _PhotoWish.cover:
        photos.setCover(id);
      case _PhotoWish.remove:
        final sure = await askFirst(
          context,
          title: 'Remove this photo?',
          message: 'It leaves this invitation. Your page changes when you publish again.',
          confirm: 'Remove photo',
          icon: OvIcons.trash2,
        );
        if (sure && context.mounted) await attempt(context, () => photos.remove(id));
      case null:
        break;
    }
  }

  @override
  Widget build(BuildContext context) {
    final photos = form.photos!;
    final ids = form.details.photos.take(_most).toList();
    if (ids.isEmpty && !photos.uploading) return _Empty(invite: invite, onAdd: () => _add(context));
    final cover = form.details.cover.isEmpty ? ids.firstOrNull : form.details.cover;
    return LayoutBuilder(
      builder: (context, constraints) {
        const gap = 10.0;
        final columns = constraints.maxWidth < 280 ? 2 : math.min(4, (constraints.maxWidth / 120).floor());
        final side = (constraints.maxWidth - gap * (columns - 1)) / columns;
        return Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          mainAxisSize: MainAxisSize.min,
          children: [
            Wrap(
              spacing: gap,
              runSpacing: gap,
              children: [
                for (final (at, id) in ids.indexed)
                  SizedBox.square(
                    dimension: side,
                    child: _PhotoTile(
                      image: KeptImage.of(photos.urlOf(id)),
                      label: 'Photo ${at + 1} of ${ids.length}${id == cover ? ', the cover photo' : ''}',
                      isCover: id == cover && _most > 1,
                      onPressed: () => _open(context, id),
                    ),
                  ),
                if (photos.uploading)
                  SizedBox.square(dimension: side, child: const _Arriving())
                else if (ids.length < _most)
                  SizedBox.square(
                    dimension: side,
                    child: GlassPressable(
                      onPressed: () => _add(context),
                      semanticLabel: 'Add a photo',
                      shape: const GlassShape(24),
                      child: const GlassSurface(
                        tone: GlassTone.well,
                        shape: GlassShape(24),
                        child: Center(child: OvIcon(OvIcons.imagePlus, size: 26, weight: 1.6, color: OvColors.gold)),
                      ),
                    ),
                  ),
              ],
            ),
            if (_most > 1)
              Padding(
                padding: const EdgeInsets.fromLTRB(6, 10, 6, 0),
                child: Text('${ids.length} of $_most', style: OvType.caption),
              ),
          ],
        );
      },
    );
  }
}

class _Empty extends StatelessWidget {
  const _Empty({required this.invite, required this.onAdd});
  final String invite;
  final VoidCallback onAdd;

  @override
  Widget build(BuildContext context) => GlassSurface(
    tone: GlassTone.well,
    shape: const GlassShape(32),
    padding: const EdgeInsets.fromLTRB(20, 28, 20, 26),
    child: Column(
      mainAxisSize: MainAxisSize.min,
      children: [
        const ExcludeSemantics(
          child: GlassSurface(
            tone: GlassTone.clear,
            shape: GlassShape.pill,
            gloss: true,
            child: SizedBox.square(
              dimension: 88,
              child: Center(child: OvIcon(OvIcons.imagePlus, size: 33, weight: 1.5, color: OvColors.gold)),
            ),
          ),
        ),
        if (invite.isNotEmpty)
          Padding(
            padding: const EdgeInsets.only(top: 16),
            child: ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 250),
              child: Text(invite, textAlign: TextAlign.center, style: OvType.body.copyWith(fontSize: 14.5)),
            ),
          ),
        const SizedBox(height: 16),
        GlassButton.secondary(label: 'Choose a photo', icon: OvIcons.images, expand: false, height: 50, onPressed: onAdd),
      ],
    ),
  );
}

class _PhotoTile extends StatelessWidget {
  const _PhotoTile({required this.image, required this.label, required this.isCover, required this.onPressed});
  final ImageProvider image;
  final String label;
  final bool isCover;
  final VoidCallback onPressed;

  @override
  Widget build(BuildContext context) => GlassPressable(
    onPressed: onPressed,
    semanticLabel: label,
    shape: const GlassShape(24),
    child: DecoratedBox(
      position: DecorationPosition.foreground,
      decoration: ShapeDecoration(
        shape: RoundedSuperellipseBorder(
          borderRadius: BorderRadius.circular(24),
          side: isCover ? const BorderSide(color: OvColors.goldStrong, width: 2) : const BorderSide(color: Color(0x40FFECD2)),
        ),
      ),
      child: ClipRSuperellipse(
        borderRadius: BorderRadius.circular(24),
        child: Stack(
          fit: StackFit.expand,
          children: [
            const ColoredBox(color: Color(0x5218040B)),
            Image(
              image: image,
              fit: BoxFit.cover,
              gaplessPlayback: true,
              excludeFromSemantics: true,
              // Not fetched yet, or offline: the photo is still part of the invitation.
              errorBuilder: (_, _, _) => const Center(child: OvIcon(OvIcons.image, size: 24, color: OvColors.inkMuted)),
            ),
            if (isCover)
              const Align(
                alignment: Alignment(-.82, -.82),
                child: GlassSurface(
                  tone: GlassTone.amber,
                  shape: GlassShape.pill,
                  padding: EdgeInsets.symmetric(horizontal: 9, vertical: 4),
                  child: _CoverWord(),
                ),
              ),
          ],
        ),
      ),
    ),
  );
}

class _CoverWord extends StatelessWidget {
  const _CoverWord();

  @override
  Widget build(BuildContext context) => Row(
    mainAxisSize: MainAxisSize.min,
    children: [
      const OvIcon(OvIcons.star, size: 12, weight: 2.4),
      const SizedBox(width: 4),
      Text(
        'Cover',
        textScaler: MediaQuery.textScalerOf(context).clamp(maxScaleFactor: 1.3),
        style: OvType.button.copyWith(fontSize: 11.5, fontWeight: FontWeight.w700, color: OvColors.onAmber),
      ),
    ],
  );
}

/// Stands where a photo will be while it is on its way. It becomes a photo only when the server has it.
class _Arriving extends StatelessWidget {
  const _Arriving();

  @override
  Widget build(BuildContext context) => Semantics(
    container: true,
    liveRegion: true,
    label: 'Adding your photo',
    child: const GlassSurface(
      tone: GlassTone.well,
      shape: GlassShape(24),
      child: Center(child: ExcludeSemantics(child: GlassProgressRing(size: 30))),
    ),
  );
}

enum _PhotoWish { cover, remove }

class _PhotoSheet extends StatelessWidget {
  const _PhotoSheet({required this.image, required this.isCover});
  final ImageProvider image;
  final bool isCover;

  @override
  Widget build(BuildContext context) => Column(
    mainAxisSize: MainAxisSize.min,
    crossAxisAlignment: CrossAxisAlignment.stretch,
    children: [
      Center(
        child: ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: 280),
          child: AspectRatio(
            aspectRatio: 1,
            child: ClipRSuperellipse(
              borderRadius: BorderRadius.circular(30),
              child: ColoredBox(
                color: const Color(0x5218040B),
                child: Image(
                  image: image,
                  fit: BoxFit.cover,
                  excludeFromSemantics: true,
                  errorBuilder: (_, _, _) =>
                      const Center(child: OvIcon(OvIcons.image, size: 30, color: OvColors.inkMuted)),
                ),
              ),
            ),
          ),
        ),
      ),
      const SizedBox(height: 18),
      if (isCover)
        Padding(
          padding: const EdgeInsets.symmetric(vertical: 10),
          child: Row(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              const OvIcon(OvIcons.star, size: 17, weight: 2, color: OvColors.goldStrong),
              const SizedBox(width: 8),
              Flexible(
                child: Text('This is the cover photo', style: OvType.cardTitle.copyWith(color: OvColors.goldStrong)),
              ),
            ],
          ),
        )
      else
        GlassButton(
          label: 'Use as the cover',
          icon: OvIcons.star,
          onPressed: () => Navigator.pop(context, _PhotoWish.cover),
        ),
      const SizedBox(height: 6),
      Center(
        child: GlassButton.quiet(
          label: 'Remove photo',
          icon: OvIcons.trash2,
          color: OvColors.danger,
          onPressed: () => Navigator.pop(context, _PhotoWish.remove),
        ),
      ),
    ],
  );
}
