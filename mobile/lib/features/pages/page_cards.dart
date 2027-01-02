import 'dart:math' as math;

import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/core.dart' hide TemplateFonts;
import '../../data/data.dart';
import '../../shared/shared.dart';
import 'page_actions.dart';
import 'page_list.dart';

/// Whether two controls lie side by side or above each other: above each other once the text is large or the room
/// small, so that no word is cut.
bool _stacks(BuildContext context, double width, {double needs = 270}) =>
    width < needs * math.max(1.0, MediaQuery.textScalerOf(context).scale(10) / 11.5);

/// A page that is live: its poster with the names as the hero, whether it is live, and on a piece of glass its
/// address with the three things people do with it: copy the link, look at the guests, share.
class LivePageCard extends ConsumerWidget {
  const LivePageCard({super.key, required this.entry, required this.onAction, this.busy = false});

  final PageEntry entry;
  final ValueChanged<PageAction> onAction;

  /// Something is being done with this page. Nothing on it can be pressed meanwhile.
  final bool busy;

  static const radius = 42.0;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final template = ref.watch(templateProvider(entry.templateId));
    final invitation = entry.invitation;
    final guests = invitation == null ? null : guestsOf(ref, invitation.id);
    void Function()? press(PageAction action) => busy ? null : () => onAction(action);

    return LayoutBuilder(
      builder: (context, constraints) {
        final width = constraints.maxWidth;
        // The part of the poster that stays free above the glass.
        final window = width < 320 ? 196.0 : 226.0;
        final stacked = _stacks(context, width - 44);
        final people = guests == null || guests.replies == 0 ? null : guests.people;
        final panel = GlassSurface(
          shape: const GlassShape(34),
          padding: const EdgeInsets.fromLTRB(12, 12, 12, 12),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Row(
                children: [
                  Expanded(
                    child: Padding(
                      padding: const EdgeInsets.fromLTRB(8, 2, 0, 2),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(entry.address, style: OvType.cardTitle.copyWith(fontSize: 17)),
                          const SizedBox(height: 2),
                          Text(
                            template?.name ?? 'This design is no longer available',
                            style: OvType.caption.copyWith(fontSize: 13.5),
                          ),
                        ],
                      ),
                    ),
                  ),
                  GlassIconButton(
                    icon: OvIcons.copy,
                    label: 'Copy link',
                    size: 44,
                    iconSize: 19,
                    onPressed: press(PageAction.copy),
                  ),
                ],
              ),
              if (entry.hasUnpublishedChanges)
                Padding(
                  padding: const EdgeInsets.only(top: 8),
                  child: _Unpublished(onPressed: press(PageAction.publish)),
                ),
              const SizedBox(height: 10),
              _Pair(
                stacked: stacked,
                first: invitation == null
                    ? GlassButton.secondary(
                        label: 'Open',
                        icon: OvIcons.externalLink,
                        height: 50,
                        semanticLabel: 'Open in the browser',
                        onPressed: press(PageAction.open),
                      )
                    : GlassButton.secondary(
                        label: people == null ? 'Guests' : '$people coming',
                        icon: OvIcons.usersRound,
                        height: 50,
                        semanticLabel: switch (people) {
                          null => 'Guests',
                          1 => '1 guest is coming. See the replies',
                          _ => '$people guests are coming. See the replies',
                        },
                        onPressed: press(PageAction.guests),
                      ),
                second: GlassButton(
                  label: 'Share',
                  icon: OvIcons.share2,
                  height: 50,
                  semanticLabel: 'Share the link',
                  onPressed: press(PageAction.share),
                ),
              ),
            ],
          ),
        );

        return _CardFrame(
          radius: radius,
          child: _PosterGround(
            template: template,
            details: entry.details,
            width: width,
            window: window,
            child: Stack(
              children: [
                // The free part of the poster is one large button that shows the page.
                if (invitation != null)
                  Positioned(
                    left: 0,
                    top: 0,
                    right: 0,
                    height: window,
                    child: GlassPressable(
                      semanticLabel:
                          '${entry.names}, ${template?.name ?? 'invitation'}. Live'
                          '${entry.hasUnpublishedChanges ? ', with changes not yet published' : ''}. View',
                      shape: const GlassShape(radius),
                      onPressed: press(PageAction.view),
                      onLongPress: press(PageAction.more),
                      child: const SizedBox.expand(),
                    ),
                  )
                else
                  Positioned(
                    left: 0,
                    top: 0,
                    child: Semantics(label: '${entry.names}. Live', child: const SizedBox.square(dimension: 1)),
                  ),
                Column(
                  mainAxisSize: MainAxisSize.min,
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    SizedBox(
                      height: window,
                      child: Align(
                        alignment: Alignment.topCenter,
                        child: Padding(
                          padding: const EdgeInsets.fromLTRB(14, 12, 10, 0),
                          child: Row(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              const Padding(
                                padding: EdgeInsets.only(top: 3),
                                child: ExcludeSemantics(child: LiveMark()),
                              ),
                              const Spacer(),
                              _More(names: entry.names, busy: busy, onPressed: press(PageAction.more)),
                            ],
                          ),
                        ),
                      ),
                    ),
                    Padding(padding: const EdgeInsets.fromLTRB(10, 0, 10, 10), child: panel),
                  ],
                ),
              ],
            ),
          ),
        );
      },
    );
  }
}

/// An invitation that is not live: a small poster, whose it is, its design and its day, and the way on: view, edit,
/// publish.
class DraftPageCard extends ConsumerWidget {
  const DraftPageCard({super.key, required this.entry, required this.onAction, this.busy = false});

  final PageEntry entry;
  final ValueChanged<PageAction> onAction;
  final bool busy;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final template = ref.watch(templateProvider(entry.templateId));
    final details = entry.details;
    final status = statusOf(entry);
    final day = entry.onPhoneOnly ? '' : longDate(details.date);
    void Function()? press(PageAction action) => busy ? null : () => onAction(action);

    final poster = SizedBox(
      width: 96,
      height: 124,
      child: ExcludeSemantics(
        child: ExcludeFocus(
          // The picture opens the invitation too. Screen readers and keyboards have the pencil for that.
          child: GlassPressable(
            semanticLabel: 'Edit',
            shape: const GlassShape(26),
            onPressed: press(PageAction.edit),
            onLongPress: press(PageAction.more),
            child: SizedBox(
              width: 96,
              height: 124,
              child: template == null
                  ? const _NoPoster(radius: 26)
                  : TemplatePoster(template: template, names: false, radius: 26),
            ),
          ),
        ),
      ),
    );
    final words = Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Expanded(
          child: Padding(
            padding: const EdgeInsets.only(top: 4),
            child: Semantics(
              container: true,
              label: [
                entry.names,
                template?.name ?? 'This design is no longer available',
                status,
                if (day.isNotEmpty) day,
              ].join(', '),
              child: ExcludeSemantics(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Text(
                      entry.names,
                      maxLines: 2,
                      overflow: TextOverflow.ellipsis,
                      style: OvType.cardTitle.copyWith(fontSize: 16),
                    ),
                    const SizedBox(height: 2),
                    Text(
                      template?.name ?? 'This design is no longer available',
                      maxLines: 2,
                      overflow: TextOverflow.ellipsis,
                      style: OvType.caption.copyWith(fontSize: 13.5),
                    ),
                    Text(
                      day.isEmpty ? status : '$status · $day',
                      maxLines: 2,
                      overflow: TextOverflow.ellipsis,
                      style: OvType.caption.copyWith(fontSize: 13.5),
                    ),
                  ],
                ),
              ),
            ),
          ),
        ),
        _More(names: entry.names, busy: busy, quiet: true, onPressed: press(PageAction.more)),
      ],
    );
    final actions = Row(
      children: [
        GlassIconButton(icon: OvIcons.eye, label: 'View', size: 44, iconSize: 19, onPressed: press(PageAction.view)),
        const SizedBox(width: 4),
        GlassIconButton(
          icon: OvIcons.pencil,
          label: 'Edit',
          size: 44,
          iconSize: 18,
          onPressed: press(PageAction.edit),
        ),
        const SizedBox(width: 6),
        Expanded(
          child: GlassButton(label: 'Publish', height: 44, onPressed: press(PageAction.publish)),
        ),
      ],
    );

    return GlassCard(
      radius: 34,
      padding: const EdgeInsets.all(10),
      child: LayoutBuilder(
        builder: (context, constraints) {
          // Beside the poster when there is room for the three buttons there, and below it when not.
          if (_stacks(context, constraints.maxWidth - 110, needs: 218)) {
            return Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    poster,
                    const SizedBox(width: 14),
                    Expanded(child: words),
                  ],
                ),
                const SizedBox(height: 8),
                actions,
              ],
            );
          }
          return Row(
            children: [
              poster,
              const SizedBox(width: 14),
              Expanded(
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [words, const SizedBox(height: 4), actions],
                ),
              ),
            ],
          );
        },
      ),
    );
  }
}

/// The places of the cards while the pages are on their way, so that nothing jumps when they arrive.
class PagesSkeleton extends StatelessWidget {
  const PagesSkeleton({super.key});

  @override
  Widget build(BuildContext context) => const SkeletonGroup(
    label: 'Loading your pages',
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Skeleton(height: 372, shape: GlassShape(LivePageCard.radius)),
        SizedBox(height: 40),
        Align(alignment: Alignment.centerLeft, child: Skeleton(width: 150, height: 26)),
        SizedBox(height: 14),
        Skeleton(height: 144, shape: GlassShape(34)),
        SizedBox(height: 14),
        Skeleton(height: 144, shape: GlassShape(34)),
      ],
    ),
  );
}

/// The green light of a page guests can open, with the word. Its ring goes out like a ripple, once in a while, and
/// not at all for people who asked for less movement.
class LiveMark extends StatefulWidget {
  const LiveMark({super.key});

  @override
  State<LiveMark> createState() => _LiveMarkState();
}

class _LiveMarkState extends State<LiveMark> with SingleTickerProviderStateMixin {
  late final _ripple = AnimationController(vsync: this, duration: const Duration(milliseconds: 2600));

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (reducedMotionOf(context)) {
      _ripple.stop();
      _ripple.value = 0;
    } else if (!_ripple.isAnimating) {
      _ripple.repeat();
    }
  }

  @override
  void dispose() {
    _ripple.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => GlassSurface(
    shape: const GlassShape(19),
    padding: const EdgeInsets.fromLTRB(13, 0, 15, 0),
    child: ConstrainedBox(
      constraints: const BoxConstraints(minHeight: 38),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          RepaintBoundary(
            child: CustomPaint(size: const Size.square(21), painter: _RipplePainter(_ripple)),
          ),
          const SizedBox(width: 4),
          Text(
            'Live',
            textScaler: MediaQuery.textScalerOf(context).clamp(maxScaleFactor: 1.5),
            style: OvType.button.copyWith(fontSize: 13.5, fontWeight: FontWeight.w700, color: const Color(0xFFD3F6E4)),
          ),
        ],
      ),
    ),
  );
}

class _RipplePainter extends CustomPainter {
  const _RipplePainter(this.ripple) : super(repaint: ripple);
  final Animation<double> ripple;

  static const _green = Color(0xFF6FE0AC);

  @override
  void paint(Canvas canvas, Size size) {
    final centre = size.center(Offset.zero);
    // The ripple takes the first half of the time and rests for the other.
    final t = (ripple.value * 2).clamp(0.0, 1.0);
    if (t > 0 && t < 1) {
      final eased = Curves.easeOut.transform(t);
      canvas.drawCircle(centre, 4.5 + 6 * eased, Paint()..color = _green.withValues(alpha: .55 * (1 - eased)));
    }
    canvas.drawCircle(centre, 4.5, Paint()..color = _green);
  }

  @override
  bool shouldRepaint(_RipplePainter old) => old.ripple != ripple;
}

/// The three dots of a card, or a turning ring while something is being done with it.
class _More extends StatelessWidget {
  const _More({required this.names, required this.busy, required this.onPressed, this.quiet = false});
  final String names;
  final bool busy;
  final bool quiet;
  final VoidCallback? onPressed;

  @override
  Widget build(BuildContext context) {
    if (busy) {
      return const SizedBox.square(
        dimension: 48,
        child: Center(child: GlassProgressRing(size: 24, label: 'Working')),
      );
    }
    if (!quiet) {
      return GlassIconButton(
        icon: OvIcons.ellipsis,
        label: 'More for $names',
        size: 44,
        iconSize: 21,
        tone: GlassTone.smoked,
        onPressed: onPressed,
      );
    }
    return GlassPressable(
      semanticLabel: 'More for $names',
      onPressed: onPressed,
      child: const SizedBox.square(
        dimension: 44,
        child: Center(child: OvIcon(OvIcons.ellipsis, size: 21, weight: 1.9, color: OvColors.inkMuted)),
      ),
    );
  }
}

/// A fact that must not be missed: guests still see the page as it was. One press leads to publishing.
class _Unpublished extends StatelessWidget {
  const _Unpublished({required this.onPressed});
  final VoidCallback? onPressed;

  @override
  Widget build(BuildContext context) => GlassPressable(
    semanticLabel: 'Changes not yet published. Publish them',
    shape: const GlassShape(22),
    onPressed: onPressed,
    child: GlassSurface(
      tone: GlassTone.well,
      shape: const GlassShape(22),
      padding: const EdgeInsets.fromLTRB(14, 8, 12, 8),
      child: ConstrainedBox(
        constraints: const BoxConstraints(minHeight: 32),
        child: Row(
          children: [
            const OvIcon(OvIcons.pencil, size: 16, weight: 2, color: OvColors.gold),
            const SizedBox(width: 10),
            Expanded(
              child: Text(
                'Changes not yet published',
                style: OvType.caption.copyWith(fontSize: 13.5, color: OvColors.inkSoft),
              ),
            ),
            const SizedBox(width: 8),
            Text('Publish', style: OvType.button.copyWith(fontSize: 14, color: OvColors.goldStrong)),
            const OvIcon(OvIcons.chevronRight, size: 16, weight: 2, color: OvColors.goldStrong),
          ],
        ),
      ),
    ),
  );
}

/// Two buttons that share a row, or lie above each other.
class _Pair extends StatelessWidget {
  const _Pair({required this.stacked, required this.first, required this.second});
  final bool stacked;
  final Widget first, second;

  @override
  Widget build(BuildContext context) => stacked
      ? Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          // The one thing to do comes first where the two cannot stand side by side.
          children: [second, const SizedBox(height: 8), first],
        )
      : Row(
          children: [
            Expanded(child: first),
            const SizedBox(width: 8),
            Expanded(child: second),
          ],
        );
}

/// The shadow under a large card and the fine light line around it.
class _CardFrame extends StatelessWidget {
  const _CardFrame({required this.radius, required this.child});
  final double radius;
  final Widget child;

  @override
  Widget build(BuildContext context) => DecoratedBox(
    decoration: ShapeDecoration(
      shape: RoundedSuperellipseBorder(borderRadius: BorderRadius.circular(radius)),
      shadows: const [BoxShadow(color: Color(0xD90A0206), offset: Offset(0, 28), blurRadius: 44, spreadRadius: -22)],
    ),
    child: DecoratedBox(
      position: DecorationPosition.foreground,
      decoration: ShapeDecoration(
        shape: RoundedSuperellipseBorder(
          borderRadius: BorderRadius.circular(radius),
          side: const BorderSide(color: Color(0x47FFECD2)),
        ),
      ),
      child: child,
    ),
  );
}

/// The poster of a design as the ground of a card that is as high as what lies on it. The poster is moved so that
/// the names stand in the free part above the glass, wherever the design has them. Glass on it shows the soft
/// picture of the design without reading the screen.
class _PosterGround extends ConsumerWidget {
  const _PosterGround({
    required this.template,
    required this.details,
    required this.width,
    required this.window,
    required this.child,
  });

  final TemplateSpec? template;
  final Details details;
  final double width;

  /// Height of the part of the card that nothing covers.
  final double window;
  final Widget child;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final design = template;
    final blur = design?.blurImage(ref.watch(backendProvider).templates);
    final posterHeight = width * PosterSize.height / PosterSize.width;
    // The names go between the marks at the top and the glass below.
    final namesAt = (design?.nameBox.y ?? 50) / 100 * posterHeight;
    final up = (namesAt - (window + 44) / 2).clamp(0.0, math.max(0.0, posterHeight - window - 14)).toDouble();
    return GlassStill(
      image: blur,
      child: ClipRSuperellipse(
        borderRadius: BorderRadius.circular(LivePageCard.radius),
        child: ColoredBox(
          color: design?.palette.deep ?? OvColors.ground,
          child: Stack(
            children: [
              if (blur != null)
                Positioned.fill(child: Image(image: blur, fit: BoxFit.cover, excludeFromSemantics: true)),
              if (design != null)
                Positioned(
                  left: 0,
                  right: 0,
                  top: -up,
                  height: posterHeight,
                  child: TemplatePoster(template: design, details: details, radius: 0),
                ),
              child,
            ],
          ),
        ),
      ),
    );
  }
}

/// The hero of every design, in its own units.
abstract final class PosterSize {
  static const width = 390.0;
  static const height = 560.0;
}

/// Stands where the poster would be when the design of an invitation cannot be found.
class _NoPoster extends StatelessWidget {
  const _NoPoster({required this.radius});
  final double radius;

  @override
  Widget build(BuildContext context) => GlassSurface(
    tone: GlassTone.well,
    shape: GlassShape(radius),
    child: const Center(child: OvIcon(OvIcons.image, size: 26, color: OvColors.inkMuted)),
  );
}
