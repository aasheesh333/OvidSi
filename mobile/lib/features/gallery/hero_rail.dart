import 'dart:math' as math;

import 'package:flutter/widgets.dart';

import '../../core/core.dart' hide TemplateFonts;
import '../../data/data.dart';
import '../../shared/shared.dart';

/// The row of large cards at the top of the gallery. It moves under the finger, comes to rest on a card with a
/// spring, and tells the screen which card is in front, so that the screen can take its light from it.
class HeroRail extends StatefulWidget {
  const HeroRail({super.key, required this.restorationId, required this.cards, required this.onFront});

  final String restorationId;
  final List<Widget> cards;

  /// The card that stands in front, whenever that changes.
  final ValueChanged<int> onFront;

  static const cardSize = Size(266, 336);
  static const _gap = 14.0;
  static const _stride = 266 + _gap;

  /// Room for the shadows of the cards, which the row would otherwise cut off.
  static const _below = 26.0;

  static const height = 336 + _below;

  @override
  State<HeroRail> createState() => _HeroRailState();
}

class _HeroRailState extends State<HeroRail> {
  final _scroll = ScrollController();
  int _front = 0;

  @override
  void initState() {
    super.initState();
    _scroll.addListener(_look);
    // A row that Android restored may not stand at its beginning.
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted) _look();
    });
  }

  @override
  void dispose() {
    _scroll.dispose();
    super.dispose();
  }

  void _look() {
    if (!_scroll.hasClients) return;
    final front = (_scroll.offset / HeroRail._stride).round().clamp(0, math.max(0, widget.cards.length - 1)).toInt();
    if (front == _front) return;
    _front = front;
    widget.onFront(front);
  }

  @override
  Widget build(BuildContext context) {
    final edge = OvLayout.of(context).gutter + 6;
    return SizedBox(
      height: HeroRail.height,
      child: ListView.builder(
        controller: _scroll,
        restorationId: widget.restorationId,
        scrollDirection: Axis.horizontal,
        clipBehavior: Clip.none,
        physics: const _RestOnCard(HeroRail._stride),
        padding: EdgeInsets.fromLTRB(edge, 0, edge - HeroRail._gap, HeroRail._below),
        itemExtent: HeroRail._stride,
        itemCount: widget.cards.length,
        itemBuilder: (context, index) => Padding(
          padding: const EdgeInsets.only(right: HeroRail._gap),
          child: _Depth(scroll: _scroll, index: index, child: widget.cards[index]),
        ),
      ),
    );
  }
}

/// The card in front is full size; its neighbours stand a little back. Follows the finger, so it needs no clock.
class _Depth extends StatelessWidget {
  const _Depth({required this.scroll, required this.index, required this.child});
  final ScrollController scroll;
  final int index;
  final Widget child;

  @override
  Widget build(BuildContext context) => AnimatedBuilder(
    animation: scroll,
    builder: (context, child) {
      final at = scroll.hasClients && scroll.position.hasPixels ? scroll.offset : 0.0;
      final away = ((at / HeroRail._stride) - index).abs().clamp(0.0, 1.0);
      return Transform.scale(scale: 1 - .05 * away, alignment: const Alignment(0, .4), child: child);
    },
    child: child,
  );
}

/// Lets the row glide as far as it was thrown and settle on the nearest card, on the soft spring.
class _RestOnCard extends ScrollPhysics {
  const _RestOnCard(this.stride, {super.parent});
  final double stride;

  @override
  _RestOnCard applyTo(ScrollPhysics? ancestor) => _RestOnCard(stride, parent: buildParent(ancestor));

  @override
  Simulation? createBallisticSimulation(ScrollMetrics position, double velocity) {
    final outside =
        (velocity <= 0 && position.pixels <= position.minScrollExtent) ||
        (velocity >= 0 && position.pixels >= position.maxScrollExtent);
    if (outside) return super.createBallisticSimulation(position, velocity);
    final tolerance = toleranceFor(position);
    final here = position.pixels / stride;
    // A throw carries on for a fifth of a second at its speed, and always reaches the next card.
    var card = ((position.pixels + velocity * .2) / stride).roundToDouble();
    if (velocity > tolerance.velocity) card = math.max(card, here.floorToDouble() + 1);
    if (velocity < -tolerance.velocity) card = math.min(card, here.ceilToDouble() - 1);
    final target = (card * stride).clamp(position.minScrollExtent, position.maxScrollExtent);
    if ((target - position.pixels).abs() < tolerance.distance) return null;
    return ScrollSpringSimulation(OvSprings.sheet, position.pixels, target, velocity, tolerance: tolerance);
  }

  @override
  bool get allowImplicitScrolling => false;
}

/// The page a returning person was working on, as the first large card: their own names on their own design, and
/// one way on.
class ContinueCard extends StatelessWidget {
  const ContinueCard({super.key, required this.invitation, required this.template, required this.onPressed});

  final Invitation invitation;
  final TemplateSpec template;
  final VoidCallback onPressed;

  static const _radius = 40.0;

  @override
  Widget build(BuildContext context) {
    final names = invitation.details.displayNames;
    final title = names.isEmpty ? template.name : names;
    final scaler = MediaQuery.textScalerOf(context).clamp(maxScaleFactor: 1.5);
    return GlassPressable(
      onPressed: onPressed,
      semanticLabel: 'Continue your page. $title',
      shape: const GlassShape(_radius),
      child: DecoratedBox(
        decoration: ShapeDecoration(
          shape: RoundedSuperellipseBorder(borderRadius: BorderRadius.circular(_radius)),
          shadows: const [
            BoxShadow(color: Color(0xB30A0206), offset: Offset(0, 18), blurRadius: 30, spreadRadius: -16),
          ],
        ),
        child: DecoratedBox(
          position: DecorationPosition.foreground,
          decoration: ShapeDecoration(
            shape: RoundedSuperellipseBorder(
              borderRadius: BorderRadius.circular(_radius),
              side: const BorderSide(color: Color(0x73FFDD9C), width: 1.5),
            ),
          ),
          child: TemplatePoster(
            template: template,
            details: invitation.details,
            radius: _radius,
            child: Padding(
              padding: const EdgeInsets.all(10),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  GlassSurface(
                    shape: GlassShape.pill,
                    padding: const EdgeInsets.fromLTRB(12, 6, 14, 6),
                    child: Row(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        const OvIcon(OvIcons.bookHeart, size: 15, weight: 1.9, color: OvColors.gold),
                        const SizedBox(width: 6),
                        Text(
                          'Your page',
                          textScaler: scaler,
                          style: OvType.caption.copyWith(color: OvColors.gold, fontWeight: FontWeight.w700),
                        ),
                      ],
                    ),
                  ),
                  const Spacer(),
                  GlassSurface(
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
                                title,
                                maxLines: 2,
                                overflow: TextOverflow.ellipsis,
                                textScaler: scaler,
                                style: OvType.cardTitle,
                              ),
                              Text(
                                'Continue',
                                maxLines: 1,
                                overflow: TextOverflow.ellipsis,
                                textScaler: scaler,
                                style: OvType.caption,
                              ),
                            ],
                          ),
                        ),
                        const SizedBox(width: 8),
                        const GlassSurface(
                          tone: GlassTone.amber,
                          shape: GlassShape.pill,
                          child: SizedBox.square(
                            dimension: 50,
                            child: Center(
                              child: OvIcon(OvIcons.pencil, size: 20, weight: 2, color: OvColors.onAmber),
                            ),
                          ),
                        ),
                      ],
                    ),
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}
