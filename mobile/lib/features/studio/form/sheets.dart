import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/core.dart' hide TemplateFonts;
import '../../../data/data.dart' hide TemplateFonts;
import '../../../shared/shared.dart';
import 'form_plan.dart';

/// What the person chose in the list of what is still needed.
@immutable
class MissingChoice {
  const MissingChoice.item(MissingItem this.item) : goOn = false;
  const MissingChoice.goOn() : item = null, goOn = true;

  /// Go to this field.
  final MissingItem? item;

  /// Nothing is missing, and the person wants to go on.
  final bool goOn;
}

/// Shows what still stands between the form and a finished page, each with a tap that leads there. With nothing
/// missing it says so, and offers [goOn] when there is a next step.
Future<MissingChoice?> showMissing(
  BuildContext context, {
  required FormPlan plan,
  required List<MissingItem> missing,
  required double progress,
  required String done,
  String? goOn,
  OvIconData? goOnIcon,
}) {
  final open = missing.where((item) => item.blocks).length;
  final title = switch (open) {
    0 => 'Everything needed is here',
    1 => 'One thing to add',
    _ => '$open things to add',
  };
  return showGlassSheet<MissingChoice>(
    context,
    label: title,
    builder: (context) => Column(
      mainAxisSize: MainAxisSize.min,
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Row(
          children: [
            ExcludeSemantics(
              child: GlassProgressRing(
                value: progress,
                size: 46,
                color: open == 0 ? OvColors.success : OvColors.goldStrong,
                child: open == 0
                    ? const OvIcon(OvIcons.check, size: 20, weight: 2.6, color: OvColors.success)
                    : Text(
                        '$open',
                        textScaler: TextScaler.noScaling,
                        style: OvType.cardTitle.copyWith(fontSize: 16, height: 1, color: OvColors.goldStrong),
                      ),
              ),
            ),
            const SizedBox(width: 14),
            Expanded(child: OvHeading(title)),
          ],
        ),
        if (open == 0)
          Padding(
            padding: const EdgeInsets.fromLTRB(2, 12, 2, 0),
            child: Text(done, style: OvType.body),
          ),
        const SizedBox(height: 14),
        for (final item in missing)
          Padding(
            padding: const EdgeInsets.only(bottom: 8),
            child: GlassPressable(
              onPressed: () => Navigator.pop(context, MissingChoice.item(item)),
              semanticLabel: '${item.message} In ${plan.sections[item.section].title}. Go there',
              shape: const GlassShape(24),
              child: GlassSurface(
                tone: GlassTone.well,
                shape: const GlassShape(24),
                padding: const EdgeInsets.fromLTRB(14, 11, 12, 11),
                child: Row(
                  children: [
                    OvIcon(
                      item.blocks ? plan.sections[item.section].icon : OvIcons.info,
                      size: 20,
                      color: item.blocks ? OvColors.gold : OvColors.inkMuted,
                    ),
                    const SizedBox(width: 13),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          Text(item.message, style: OvType.cardTitle),
                          Text(plan.sections[item.section].title, style: OvType.caption),
                        ],
                      ),
                    ),
                    const OvIcon(OvIcons.chevronRight, size: 18, color: OvColors.inkMuted),
                  ],
                ),
              ),
            ),
          ),
        if (open == 0 && goOn != null)
          Padding(
            padding: const EdgeInsets.only(top: 6),
            child: GlassButton(
              label: goOn,
              icon: goOnIcon,
              onPressed: () => Navigator.pop(context, const MissingChoice.goOn()),
            ),
          ),
      ],
    ),
  );
}

/// Offers every design made for this occasion, each already showing these names. Completes with the chosen one.
/// The details are not touched by the choice: the same words, in another design.
Future<TemplateSpec?> pickDesign(
  BuildContext context, {
  required Details details,
  required String currentId,
  String? invitationId,
}) => showGlassSheet<TemplateSpec>(
  context,
  label: 'Change design',
  builder: (context) => _Designs(details: details, currentId: currentId, invitationId: invitationId),
);

class _Designs extends ConsumerWidget {
  const _Designs({required this.details, required this.currentId, required this.invitationId});
  final Details details;
  final String currentId;
  final String? invitationId;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final catalog = ref.watch(catalogProvider);
    final all = ref.watch(galleryProvider(GalleryFilter(occasion: details.occasion)));
    final current = ref.watch(templateProvider(currentId));
    final designs = [
      for (final design in all)
        if (design.hosts == details.hosts || design.id == current?.id) design,
    ];
    final columns = MediaQuery.sizeOf(context).width >= 520 ? 3 : 2;
    return Column(
      mainAxisSize: MainAxisSize.min,
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        const Padding(padding: EdgeInsets.symmetric(horizontal: 2), child: OvHeading('Change design')),
        Padding(
          padding: const EdgeInsets.fromLTRB(2, 6, 2, 16),
          child: Text('Your words stay as they are.', style: OvType.body),
        ),
        if (designs.isEmpty && catalog.hasError)
          StateView.failure(
            AppFailure.from(catalog.error!),
            compact: true,
            onRetry: () => ref.invalidate(catalogProvider),
          )
        else if (designs.isEmpty && !catalog.hasValue)
          SkeletonGroup(
            label: 'Loading the designs',
            child: _grid(columns, [for (var i = 0; i < columns * 2; i++) const TemplateCardSkeleton()]),
          )
        else if (designs.isEmpty)
          const StateView(
            icon: OvIcons.palette,
            title: 'No other design yet',
            message: 'This is the only design for this occasion so far.',
            compact: true,
          )
        else
          _grid(columns, [
            for (final design in designs)
              _Offered(design: design, details: details, isCurrent: design.id == current?.id, invitationId: invitationId),
          ]),
      ],
    );
  }

  static Widget _grid(int columns, List<Widget> cards) => GridView.count(
    crossAxisCount: columns,
    shrinkWrap: true,
    padding: EdgeInsets.zero,
    physics: const NeverScrollableScrollPhysics(),
    mainAxisSpacing: 12,
    crossAxisSpacing: 12,
    childAspectRatio: TemplateCard.aspect,
    children: cards,
  );
}

class _Offered extends ConsumerWidget {
  const _Offered({required this.design, required this.details, required this.isCurrent, required this.invitationId});
  final TemplateSpec design;
  final Details details;
  final bool isCurrent;
  final String? invitationId;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final open = ref.watch(unlockedProvider((templateId: design.id, invitationId: invitationId)));
    return TemplateCard(
      template: design,
      details: details,
      selected: isCurrent,
      onPressed: () {
        // Contract, hard rule 2: the one sentence, and nothing about how to get there.
        if (!open && !isCurrent) return GlassToast.show(context, TierMark.lockedSentence, icon: OvIcons.crown);
        Navigator.pop(context, design);
      },
    );
  }
}
