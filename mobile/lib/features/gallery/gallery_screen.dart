import 'dart:async';

import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_riverpod/misc.dart' show ProviderListenable;

import '../../app/routes.dart';
import '../../core/core.dart' hide TemplateFonts;
import '../../data/data.dart';
import '../../shared/shared.dart';
import 'filter_sheet.dart';
import 'gallery_data.dart';
import 'hero_rail.dart';
import 'poster_lift.dart';

/// First tab: every design, with the names of the person on it.
///
/// From the top: the kinds of celebration, a row of large cards whose front card lights the whole screen, the
/// details that are filled in once, and all designs in a grid. Somebody who comes back finds the page they were
/// working on as the first large card. Free or Pro and the style wait behind one round button.
class GalleryScreen extends ConsumerStatefulWidget {
  const GalleryScreen({super.key});

  @override
  ConsumerState<GalleryScreen> createState() => _GalleryScreenState();
}

/// What is chosen and what that leaves, worked out in one place for the screen and for the filter sheet.
@immutable
class _Selection {
  const _Selection({
    required this.groups,
    required this.group,
    required this.occasions,
    required this.occasion,
    required this.styles,
    required this.style,
    required this.tier,
    required this.ofOccasion,
    required this.shown,
    required this.last,
  });

  factory _Selection.of({
    required List<TemplateSpec> designs,
    required LastWork? last,
    String? group,
    String? occasion,
    String? style,
    String? tier,
  }) {
    final groups = groupsOf(designs);
    // Somebody who comes back starts where their page is, until they choose otherwise.
    final theirs = last?.invitation.details.occasion.group;
    final inGroup = termOf(groups, group) ?? (groups.contains(theirs) ? theirs : groups.firstOrNull);
    final occasions = inGroup == null ? const <Occasion>[] : occasionsOf(designs, inGroup);
    final forOccasion = termOf(occasions, occasion);
    final ofOccasion = [
      for (final design in designs)
        if (design.groups.contains(inGroup) && (forOccasion == null || design.occasions.contains(forOccasion))) design,
    ];
    final styles = stylesOf(ofOccasion);
    final inStyle = termOf(styles, style);
    final ofTier = termOf(Tier.values, tier);
    return _Selection(
      groups: groups,
      group: inGroup,
      occasions: occasions,
      occasion: forOccasion,
      styles: styles,
      style: inStyle,
      tier: ofTier,
      ofOccasion: ofOccasion,
      shown: [
        for (final design in ofOccasion)
          if ((inStyle == null || design.style == inStyle) && (ofTier == null || design.tier == ofTier)) design,
      ],
      last: last,
    );
  }

  final List<OccasionGroup> groups;
  final OccasionGroup? group;
  final List<Occasion> occasions;
  final Occasion? occasion;
  final List<TemplateStyle> styles;
  final TemplateStyle? style;
  final Tier? tier;

  /// The designs of the group and the occasion, before free or Pro and the style are applied.
  final List<TemplateSpec> ofOccasion;
  final List<TemplateSpec> shown;
  final LastWork? last;

  bool get isFiltered => tier != null || style != null;

  /// The page to go on with, while the person looks at the kind of celebration it is for and filters nothing.
  LastWork? get toContinue {
    final work = last;
    if (work == null || isFiltered) return null;
    final theirs = work.invitation.details.occasion;
    return theirs.group == group && (occasion == null || occasion == theirs) ? work : null;
  }

  /// The large cards. Few designs need no second row above themselves, and the design of the page to go on with
  /// is there already.
  List<TemplateSpec> get featured {
    if (shown.length < 4) return const [];
    final theirs = toContinue?.template.id;
    return featuredOf([
      for (final design in shown)
        if (design.id != theirs) design,
    ]);
  }

  FilterView get filters {
    final ofStyle = ofOccasion.where((design) => style == null || design.style == style);
    final pro = ofStyle.where((design) => design.isPro).length;
    return FilterView(
      tier: tier,
      style: style,
      styles: styles,
      free: ofStyle.length - pro,
      pro: pro,
      shown: shown.length,
      showsTiers: showLockedTemplates(),
    );
  }
}

class _GalleryScreenState extends ConsumerState<GalleryScreen> with RestorationMixin {
  // Ids, as the server names them. What is chosen survives Android closing the app.
  final _group = RestorableStringN(null);
  final _occasion = RestorableStringN(null);
  final _tier = RestorableStringN(null);
  final _style = RestorableStringN(null);
  late final _choices = Listenable.merge([_tier, _style]);

  /// The large card that stands in front.
  final _front = ValueNotifier(0);

  /// Counts the changes of what is shown, so that the new cards rise in afresh.
  int _turn = 0;
  bool _arriving = true;
  Timer? _arrived;

  @override
  String? get restorationId => 'gallery';

  @override
  void restoreState(RestorationBucket? oldBucket, bool initialRestore) {
    registerForRestoration(_group, 'group');
    registerForRestoration(_occasion, 'occasion');
    registerForRestoration(_tier, 'tier');
    registerForRestoration(_style, 'style');
  }

  @override
  void dispose() {
    _arrived?.cancel();
    _group.dispose();
    _occasion.dispose();
    _tier.dispose();
    _style.dispose();
    _front.dispose();
    super.dispose();
  }

  _Selection _selection(T Function<T>(ProviderListenable<T> provider) of) => _Selection.of(
    designs: of(listedDesignsProvider),
    last: of(lastWorkProvider),
    group: _group.value,
    occasion: _occasion.value,
    style: _style.value,
    tier: _tier.value,
  );

  void _choose(VoidCallback change) {
    setState(() {
      change();
      _turn++;
      _arriving = true;
    });
    _front.value = 0;
    _settleLater();
  }

  /// Cards that come into view after the first moment are simply there: nothing rises while a list is moving.
  void _settleLater() {
    _arrived?.cancel();
    _arrived = Timer(const Duration(milliseconds: 500), () => _arriving = false);
  }

  void _open(String place, TemplateSpec design) {
    PosterLift.from(place, design.id);
    context.openDesign<void>(design.id, occasionId: _occasion.value);
  }

  void _openFilters() => showFilterSheet(
    context,
    changes: _choices,
    view: () => _selection(ref.read).filters,
    onTier: (tier) => _choose(() => _tier.value = tier?.id),
    onStyle: (style) => _choose(() => _style.value = style?.id),
  );

  void _retry(AppFailure _) {
    for (final provider in [catalogProvider, invitationsProvider, profilesProvider]) {
      if (ref.read(provider).hasError) ref.invalidate(provider);
    }
  }

  @override
  Widget build(BuildContext context) {
    final catalog = ref.watch(catalogProvider);
    if (!catalog.hasValue) {
      return ArtPage(
        child: _Framed(
          child: catalog.hasError
              ? StateView.failure(AppFailure.from(catalog.error!), onRetry: () => ref.invalidate(catalogProvider))
              : const _Waiting(),
        ),
      );
    }
    if (!ref.watch(ownWorkKnownProvider)) return const ArtPage(child: _Framed(child: _Waiting()));

    final now = _selection(ref.watch);
    final work = now.toContinue;
    final featured = now.featured;
    final light = [?work?.template, ...featured];
    if (_arrived == null) _settleLater();

    final page = _Designs(
      now: now,
      turn: _turn,
      arriving: () => _arriving,
      trouble: ref.watch(galleryTroubleProvider),
      onRetry: _retry,
      onFront: (index) => _front.value = index,
      onGroup: (id) => _choose(() {
        _group.value = id;
        _occasion.value = null;
        _style.value = null;
      }),
      onOccasion: (id) => _choose(() {
        _occasion.value = id.isEmpty ? null : id;
        _style.value = null;
      }),
      onFilters: _openFilters,
      onClear: () => _choose(() {
        _tier.value = null;
        _style.value = null;
      }),
      onOpen: _open,
    );
    return ValueListenableBuilder(
      valueListenable: _front,
      child: page,
      // Only the light changes while the row of large cards moves; the page itself is not built again.
      builder: (context, front, page) => ArtPage(
        template: light.isEmpty ? now.shown.firstOrNull : light[front.clamp(0, light.length - 1).toInt()],
        child: page!,
      ),
    );
  }
}

/// The title of the tab above something that fills the rest.
class _Framed extends StatelessWidget {
  const _Framed({required this.child});
  final Widget child;

  @override
  Widget build(BuildContext context) => Column(
    crossAxisAlignment: CrossAxisAlignment.stretch,
    children: [
      const ScreenTitle('Designs'),
      Expanded(child: child),
    ],
  );
}

class _Designs extends StatelessWidget {
  const _Designs({
    required this.now,
    required this.turn,
    required this.arriving,
    required this.trouble,
    required this.onRetry,
    required this.onFront,
    required this.onGroup,
    required this.onOccasion,
    required this.onFilters,
    required this.onClear,
    required this.onOpen,
  });

  final _Selection now;
  final int turn;
  final bool Function() arriving;
  final AppFailure? trouble;
  final ValueChanged<AppFailure> onRetry;
  final ValueChanged<int> onFront;
  final ValueChanged<String> onGroup, onOccasion;
  final VoidCallback onFilters, onClear;
  final void Function(String place, TemplateSpec design) onOpen;

  @override
  Widget build(BuildContext context) {
    final layout = OvLayout.of(context);
    final gutter = EdgeInsets.symmetric(horizontal: layout.gutter);
    final group = now.group;
    final work = now.toContinue;
    final featured = now.featured;
    final filters = now.filters;
    return CustomScrollView(
      restorationId: 'designs',
      slivers: [
        SliverToBoxAdapter(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              ScreenTitle(
                'Designs',
                trailing: GlassIconButton(
                  icon: OvIcons.slidersHorizontal,
                  label: filters.isActive ? 'Filters, ${filters.chosen} chosen' : 'Filters',
                  tone: filters.isActive ? GlassTone.amber : GlassTone.clear,
                  onPressed: onFilters,
                ),
              ),
              if (group != null && now.groups.length > 1)
                GlassChipRow<String>(
                  label: 'Celebration',
                  options: {for (final group in now.groups) group.id: group.label},
                  value: group.id,
                  onChanged: onGroup,
                  padding: gutter,
                ),
              if (trouble case final failure?)
                Padding(
                  padding: gutter.copyWith(top: 12),
                  child: StateNote.failure(failure, onRetry: () => onRetry(failure)),
                ),
              const SizedBox(height: 18),
              if (work != null || featured.isNotEmpty)
                HeroRail(
                  // A new row for every choice, which starts at its first card.
                  key: ValueKey(turn),
                  restorationId: 'row',
                  onFront: onFront,
                  cards: [
                    if (work != null)
                      ContinueCard(
                        invitation: work.invitation,
                        template: work.template,
                        onPressed: () => context.openStudio<void>(work.invitation.id),
                      ),
                    for (final design in featured)
                      PosterLift.card(
                        place: 'row',
                        templateId: design.id,
                        child: TemplateCard.hero(template: design, onPressed: () => onOpen('row', design)),
                      ),
                  ],
                ),
              if (group != null)
                Padding(
                  padding: gutter,
                  // On a wide window it keeps the width of a phone, under the first cards.
                  child: Align(
                    alignment: Alignment.centerLeft,
                    child: ConstrainedBox(
                      constraints: const BoxConstraints(maxWidth: 560),
                      child: _FillOnce(now: now),
                    ),
                  ),
                ),
              if (now.occasions.length > 1)
                Padding(
                  padding: const EdgeInsets.only(top: 18),
                  child: GlassChipRow<String>(
                    label: 'Occasion',
                    options: {'': 'All', for (final occasion in now.occasions) occasion.id: occasion.label},
                    value: now.occasion?.id ?? '',
                    onChanged: onOccasion,
                    padding: gutter,
                  ),
                ),
            ],
          ),
        ),
        if (now.shown.isEmpty)
          SliverToBoxAdapter(
            child: StateView(
              icon: OvIcons.search,
              title: 'No designs here',
              message: 'Nothing matches what you chose.',
              action: now.isFiltered ? 'Show all' : null,
              onAction: now.isFiltered ? onClear : null,
              compact: true,
            ),
          )
        else
          SliverPadding(
            padding: gutter.copyWith(top: 14),
            sliver: SliverGrid.builder(
              gridDelegate: SliverGridDelegateWithFixedCrossAxisCount(
                crossAxisCount: layout.gridColumns,
                mainAxisSpacing: 12,
                crossAxisSpacing: 12,
                childAspectRatio: TemplateCard.aspect,
              ),
              itemCount: now.shown.length,
              itemBuilder: (context, index) {
                final design = now.shown[index];
                return _Rise(
                  key: ValueKey('$turn ${design.id}'),
                  index: index,
                  moves: index < layout.gridColumns * 3 && arriving(),
                  child: PosterLift.card(
                    place: 'grid',
                    templateId: design.id,
                    child: TemplateCard(template: design, onPressed: () => onOpen('grid', design)),
                  ),
                );
              },
            ),
          ),
        SliverToBoxAdapter(child: SizedBox(height: ArtPage.bottomRoomOf(context))),
      ],
    );
  }
}

/// The details that are filled in once: whose they are and for when, or an invitation to start.
class _FillOnce extends ConsumerWidget {
  const _FillOnce({required this.now});
  final _Selection now;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final profiles = ref.watch(profilesProvider.select((all) => all.value)) ?? const <Occasion, Details>{};
    // The occasion on the screen, or the one of this kind the person has filled in, or the first.
    final occasion =
        now.occasion ??
        now.occasions.where(profiles.containsKey).firstOrNull ??
        now.occasions.firstOrNull ??
        Occasion.wedding;
    final details = profiles[occasion];
    final names = details?.displayNames ?? '';
    final filled = names.isNotEmpty;
    final title = filled ? 'Your details' : 'Fill once, see it on every design';
    final line = filled
        ? [names, longDate(details!.date)].where((part) => part.isNotEmpty).join(', ')
        : 'Start with ${occasion.hosts == Hosts.couple ? 'your names' : 'a name'}';
    return GlassCard(
      radius: 32,
      padding: const EdgeInsets.fromLTRB(12, 12, 16, 12),
      semanticLabel: '$title. $line',
      onPressed: () => context.openDetails<void>(occasion.id),
      child: Row(
        children: [
          const GlassSurface(
            tone: GlassTone.clear,
            shape: GlassShape.pill,
            child: SizedBox.square(
              dimension: 48,
              child: Center(child: OvIcon(OvIcons.slidersHorizontal, size: 21, color: OvColors.gold)),
            ),
          ),
          const SizedBox(width: 13),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(title, style: OvType.cardTitle),
                const SizedBox(height: 2),
                Text(line, style: OvType.caption),
              ],
            ),
          ),
          const SizedBox(width: 8),
          const OvIcon(OvIcons.chevronRight, size: 20),
        ],
      ),
    );
  }
}

/// Lets a card come up into its place, once. Whether it moves is decided when it first appears and never again, so
/// a card that is scrolled back into view stands still.
class _Rise extends StatefulWidget {
  const _Rise({super.key, required this.index, required this.moves, required this.child});
  final int index;
  final bool moves;
  final Widget child;

  @override
  State<_Rise> createState() => _RiseState();
}

class _RiseState extends State<_Rise> with SingleTickerProviderStateMixin {
  SpringValue? _at;
  Timer? _wait;

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (_at != null || !widget.moves || reducedMotionOf(context)) return;
    final at = _at = SpringValue(vsync: this, spring: OvSprings.sheet, precision: .002);
    _wait = Timer(Duration(milliseconds: 45 * widget.index), () => at.to(1));
  }

  @override
  void dispose() {
    _wait?.cancel();
    _at?.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final at = _at;
    if (at == null) return widget.child;
    return AnimatedBuilder(
      animation: at,
      builder: (context, child) {
        final t = at.value;
        return Opacity(
          opacity: (t * 1.6).clamp(0, 1).toDouble(),
          child: Transform.translate(offset: Offset(0, (1 - t) * 28), child: child),
        );
      },
      child: widget.child,
    );
  }
}

/// The shape of the gallery in soft grey, until the designs and the person's own page are known.
class _Waiting extends StatelessWidget {
  const _Waiting();

  @override
  Widget build(BuildContext context) {
    final layout = OvLayout.of(context);
    final gutter = EdgeInsets.symmetric(horizontal: layout.gutter);
    return SkeletonGroup(
      label: 'Loading designs',
      child: SingleChildScrollView(
        physics: const NeverScrollableScrollPhysics(),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Padding(
              padding: gutter,
              child: const Row(
                children: [
                  Skeleton(width: 96, height: 46, shape: GlassShape.pill),
                  SizedBox(width: 8),
                  Skeleton(width: 86, height: 46, shape: GlassShape.pill),
                  SizedBox(width: 8),
                  Skeleton(width: 70, height: 46, shape: GlassShape.pill),
                ],
              ),
            ),
            const SizedBox(height: 18),
            SizedBox(
              height: HeroRail.cardSize.height,
              child: ListView(
                scrollDirection: Axis.horizontal,
                physics: const NeverScrollableScrollPhysics(),
                padding: EdgeInsets.symmetric(horizontal: layout.gutter + 6),
                children: [
                  for (var i = 0; i < 2; i++)
                    Padding(
                      padding: const EdgeInsets.only(right: 14),
                      child: SizedBox(
                        width: HeroRail.cardSize.width,
                        child: const TemplateCardSkeleton(hero: true),
                      ),
                    ),
                ],
              ),
            ),
            const SizedBox(height: 26),
            Padding(
              padding: gutter,
              child: const Skeleton(height: 72, shape: GlassShape(32)),
            ),
            Padding(
              padding: gutter.copyWith(top: 18),
              child: GridView.count(
                shrinkWrap: true,
                padding: EdgeInsets.zero,
                physics: const NeverScrollableScrollPhysics(),
                crossAxisCount: layout.gridColumns,
                mainAxisSpacing: 12,
                crossAxisSpacing: 12,
                childAspectRatio: TemplateCard.aspect,
                children: List.filled(layout.gridColumns * 2, const TemplateCardSkeleton()),
              ),
            ),
          ],
        ),
      ),
    );
  }
}
