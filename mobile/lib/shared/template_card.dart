import 'package:flutter/widgets.dart';

import '../core/core.dart' hide TemplateFonts;
import '../data/data.dart';
import 'template_poster.dart';
import 'tier_mark.dart';

/// A design to choose: its poster with names, and its name on a piece of glass. It fills the room it is given, which
/// should be close to [aspect].
class TemplateCard extends StatelessWidget {
  const TemplateCard({
    super.key,
    required this.template,
    required this.onPressed,
    this.onLongPress,
    this.details,
    this.selected,
  }) : _hero = false,
       caption = null;

  /// The large card at the top of the gallery: a second line of text and a round arrow. Made for 266 by 336.
  const TemplateCard.hero({
    super.key,
    required this.template,
    required this.onPressed,
    this.onLongPress,
    this.details,
    this.caption,
  }) : _hero = true,
       selected = null;

  final TemplateSpec template;
  final VoidCallback? onPressed;
  final VoidCallback? onLongPress;

  /// See [TemplatePoster.details].
  final Details? details;

  /// Use it where one design out of several is chosen; the chosen one gets a ring and a check.
  final bool? selected;

  /// Second line of the large card; the style of the design unless given.
  final String? caption;
  final bool _hero;

  /// Width by height of a card in a grid.
  static const aspect = .705;

  @override
  Widget build(BuildContext context) {
    final radius = _hero ? 40.0 : 32.0;
    final inset = _hero ? 10.0 : 8.0;
    return GlassPressable(
      onPressed: onPressed,
      onLongPress: onLongPress,
      semanticLabel: '${template.name}. ${TierMark.wordsFor(isPro: template.isPro)}',
      selected: selected,
      shape: GlassShape(radius),
      child: DecoratedBox(
        decoration: ShapeDecoration(
          shape: RoundedSuperellipseBorder(borderRadius: BorderRadius.circular(radius)),
          shadows: const [BoxShadow(color: Color(0xB30A0206), offset: Offset(0, 18), blurRadius: 30, spreadRadius: -16)],
        ),
        child: DecoratedBox(
          position: DecorationPosition.foreground,
          decoration: ShapeDecoration(
            shape: RoundedSuperellipseBorder(
              borderRadius: BorderRadius.circular(radius),
              side: selected == true
                  ? const BorderSide(color: OvColors.goldStrong, width: 2.5)
                  : const BorderSide(color: Color(0x40FFECD2)),
            ),
          ),
          child: TemplatePoster(
            template: template,
            details: details,
            radius: radius,
            child: Align(
              alignment: Alignment.bottomCenter,
              child: Padding(
                padding: EdgeInsets.all(inset),
                child: _hero ? _heroPlate(context) : _plate(context),
              ),
            ),
          ),
        ),
      ),
    );
  }

  // Beyond this the name would cover the picture. It is read in full, at any size, once the card is opened.
  TextScaler _scaler(BuildContext context, double most) =>
      MediaQuery.textScalerOf(context).clamp(maxScaleFactor: most);

  Widget _plate(BuildContext context) {
    final mark = selected == true ? OvIcons.check : (template.isPro ? OvIcons.crown : null);
    return GlassSurface(
      shape: const GlassShape(26),
      padding: const EdgeInsets.fromLTRB(14, 8, 12, 8),
      child: ConstrainedBox(
        constraints: const BoxConstraints(minHeight: 40),
        child: Row(
          children: [
            Expanded(
              child: Text(
                template.name,
                maxLines: 2,
                overflow: TextOverflow.ellipsis,
                textScaler: _scaler(context, 1.35),
                style: OvType.cardTitle.copyWith(fontSize: 13.5),
              ),
            ),
            if (mark != null)
              Padding(
                padding: const EdgeInsets.only(left: 8),
                child: OvIcon(mark, size: 18, weight: 1.9, color: OvColors.goldStrong),
              ),
          ],
        ),
      ),
    );
  }

  Widget _heroPlate(BuildContext context) => GlassSurface(
    shape: const GlassShape(30),
    padding: const EdgeInsets.fromLTRB(18, 9, 9, 9),
    child: Row(
      children: [
        Expanded(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                template.name,
                maxLines: 2,
                overflow: TextOverflow.ellipsis,
                textScaler: _scaler(context, 1.5),
                style: OvType.cardTitle,
              ),
              Text(
                caption ?? template.style.label,
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                textScaler: _scaler(context, 1.5),
                style: OvType.caption,
              ),
            ],
          ),
        ),
        const SizedBox(width: 8),
        GlassSurface(
          tone: GlassTone.amber,
          shape: GlassShape.pill,
          child: SizedBox.square(
            dimension: 50,
            child: Center(
              child: OvIcon(
                template.isPro ? OvIcons.crown : OvIcons.arrowUpRight,
                size: template.isPro ? 20 : 22,
                weight: 2,
                color: OvColors.onAmber,
              ),
            ),
          ),
        ),
      ],
    ),
  );
}

/// Holds the place of a [TemplateCard] until the designs are known. Put several in the grid or row the cards will
/// fill, inside one [SkeletonGroup].
class TemplateCardSkeleton extends StatelessWidget {
  const TemplateCardSkeleton({super.key, this.hero = false});

  /// The shape of [TemplateCard.hero].
  final bool hero;

  @override
  Widget build(BuildContext context) => Skeleton(shape: GlassShape(hero ? 40 : 32));
}
