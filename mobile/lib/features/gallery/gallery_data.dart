import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/core.dart' hide TemplateFonts;
import '../../data/data.dart';

/// What the gallery asks of the data layer and the data layer does not offer yet, in one place. Groups, occasions
/// and styles are read from the designs themselves and handled by their ids, so a category that arrives from the
/// server shows up here without a change.

/// Every design the person may see, in order.
final listedDesignsProvider = Provider<List<TemplateSpec>>((ref) => ref.watch(galleryProvider(const GalleryFilter())));

/// The groups that have a design, in their own order. A group without one would be a dead end, so it is left out.
List<OccasionGroup> groupsOf(List<TemplateSpec> designs) {
  final used = {for (final design in designs) ...design.groups};
  return [
    for (final group in OccasionGroup.values)
      if (used.contains(group)) group,
  ];
}

/// The occasions of [group] that have a design.
List<Occasion> occasionsOf(List<TemplateSpec> designs, OccasionGroup group) {
  final used = {for (final design in designs) ...design.occasions};
  return [
    for (final occasion in group.occasions)
      if (used.contains(occasion)) occasion,
  ];
}

List<TemplateStyle> stylesOf(List<TemplateSpec> designs) {
  final used = {for (final design in designs) design.style};
  return [
    for (final style in TemplateStyle.values)
      if (used.contains(style)) style,
  ];
}

/// The designs for the large cards: the first of every style, so that the row shows how different they are, then
/// the next in order.
List<TemplateSpec> featuredOf(List<TemplateSpec> designs, {int most = 6}) {
  final seen = <TemplateStyle>{};
  final firsts = [
    for (final design in designs)
      if (seen.add(design.style)) design,
  ];
  final rest = designs.where((design) => !firsts.contains(design));
  return [...firsts, ...rest].take(most).toList();
}

typedef LastWork = ({Invitation invitation, TemplateSpec template});

/// The invitation the person changed last, with its design. null for somebody new, and while nothing is known.
final lastWorkProvider = Provider<LastWork?>((ref) {
  final invitation = ref.watch(invitationsProvider.select((all) => all.value?.firstOrNull));
  if (invitation == null) return null;
  final template = ref.watch(templateProvider(invitation.templateId));
  return template == null ? null : (invitation: invitation, template: template);
});

/// Whether the server, or this phone, has said which invitations there are. Until then the gallery does not know
/// where a returning person left off, and waits instead of showing one thing and then another.
final ownWorkKnownProvider = Provider<bool>(
  (ref) => ref.watch(invitationsProvider.select((all) => all.hasValue || all.hasError)),
);

/// The first thing that stopped the person's own data or the newest designs from arriving, while there is still
/// something to show.
final galleryTroubleProvider = Provider<AppFailure?>((ref) {
  AppFailure? of(AsyncValue<Object?> value) => value.hasError ? AppFailure.from(value.error!) : null;
  return of(ref.watch(catalogProvider)) ?? of(ref.watch(invitationsProvider)) ?? of(ref.watch(profilesProvider));
});

/// The questions a design asks before it can be used: what its form marks as required, without the link, which
/// belongs to publishing. Which fields these are is decided by the plan alone.
List<FieldSpec> essentialsOf(FieldPlan plan) => [
  for (final section in plan.sections)
    if (section.section != PlanSection.link)
      for (final spec in section.fields)
        if (spec.required && spec.kind != FieldKind.link) spec,
];

/// The essentials that must be typed before anything can carry the person's names. The others, such as the date,
/// may wait.
bool essentialsFilled(FieldPlan plan, Details details) => essentialsOf(plan)
    .where((spec) => spec.kind == FieldKind.text || spec.kind == FieldKind.multiline)
    .every((spec) => details.text(spec.field).trim().isNotEmpty);

/// The plan of the short form for [template]: the stored details keep their own shape, new ones take the design's.
FieldPlan essentialsPlan(TemplateSpec template, Details details, {required bool stored}) =>
    FieldPlan.forDetails(stored ? details : details.copyWith(hosts: template.hosts), style: template.style);

/// Whether the short form comes before [template] can be used for [occasion]. [profiles] is null while nobody
/// knows what the person filled in; then the form asks, and shows what it finds.
bool needsEssentials(TemplateSpec template, Occasion occasion, Map<Occasion, Details>? profiles) {
  final details = profiles?[occasion];
  if (details == null) return true;
  return !essentialsFilled(essentialsPlan(template, details, stored: true), details);
}

/// Sends the fill-once details of [occasion] now, also when the person changed nothing: names carried over from
/// another occasion are theirs for this one too. The editor of the data layer only sends what was changed, so the
/// details are touched and put back, which it takes for a change. Returns how the save went.
Future<SaveStatus> storeProfileNow(WidgetRef ref, Occasion occasion, {required Hosts hosts}) async {
  final provider = profileEditorProvider(occasion);
  final editor = ref.read(provider.notifier);
  if (ref.read(provider).value case final edit? when edit.save.phase == SavePhase.idle) {
    final details = edit.details.copyWith(hosts: hosts);
    editor
      ..change((_) => details.copyWith(name1: '${details.name1} '))
      ..change((_) => details);
  }
  await editor.flush();
  return ref.read(provider).value?.save ?? SaveStatus.idle;
}

/// The icon for a name from the shared vocabulary, which names icons in words.
OvIconData iconNamed(String name, {required OvIconData or}) =>
    const {
      'heart': OvIcons.heart,
      'cake': OvIcons.cake,
      'party-popper': OvIcons.partyPopper,
      'baby': OvIcons.baby,
      'house': OvIcons.house,
      'mail': OvIcons.mail,
      'mail-open': OvIcons.mail,
      'door-open': OvIcons.doorOpen,
      'landmark': OvIcons.landmark,
      'theater': OvIcons.theater,
      'flower': OvIcons.flower2,
      'flower-2': OvIcons.flower2,
      'flame': OvIcons.flame,
      'scroll-text': OvIcons.scrollText,
      'sparkles': OvIcons.sparkles,
      'star': OvIcons.star,
      'sun': OvIcons.sun,
      'gem': OvIcons.gem,
      'music': OvIcons.music,
      'calendar-heart': OvIcons.calendarHeart,
    }[name] ??
    or;
