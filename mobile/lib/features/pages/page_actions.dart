import 'package:flutter/widgets.dart';
import 'package:intl/intl.dart';

import '../../core/core.dart' hide TemplateFonts;
import '../../data/data.dart';
import '../../shared/shared.dart';
import 'page_list.dart';

/// Everything that can be done with a page from My pages.
enum PageAction { view, edit, publish, guests, share, copy, open, duplicate, takeDown, delete, more }

/// The sheet behind the three dots of a card: what the page is, then what can be done with it, the two things that
/// cannot be taken back last. Completes with the chosen action, or null when the sheet was closed.
Future<PageAction?> showPageActions(
  BuildContext context, {
  required PageEntry entry,
  required TemplateSpec? template,
  RsvpSummary? guests,
}) => showGlassSheet<PageAction>(
  context,
  label: entry.names,
  padding: const EdgeInsets.fromLTRB(12, 4, 12, 14),
  builder: (context) => _PageActions(entry: entry, template: template, guests: guests),
);

class _PageActions extends StatelessWidget {
  const _PageActions({required this.entry, required this.template, required this.guests});
  final PageEntry entry;
  final TemplateSpec? template;
  final RsvpSummary? guests;

  @override
  Widget build(BuildContext context) {
    final site = entry.site;
    final design = template;
    final own = entry.invitation != null;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Padding(
          padding: const EdgeInsets.fromLTRB(8, 2, 8, 12),
          child: Row(
            children: [
              if (design != null)
                Padding(
                  padding: const EdgeInsets.only(right: 14),
                  child: SizedBox(
                    width: 58,
                    height: 76,
                    child: TemplatePoster(template: design, names: false, radius: 18),
                  ),
                ),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    OvHeading(entry.names, maxLines: 2, style: OvType.title.copyWith(fontSize: 22)),
                    const SizedBox(height: 2),
                    Text(
                      site == null ? statusOf(entry) : '${entry.address}\n${_since(site)}',
                      style: OvType.caption,
                    ),
                  ],
                ),
              ),
            ],
          ),
        ),
        if (entry.hasUnpublishedChanges)
          const _Action(
            PageAction.publish,
            OvIcons.send,
            'Publish the changes',
            detail: 'Guests still see the page as it was',
          ),
        if (own && entry.isLive)
          _Action(PageAction.guests, OvIcons.usersRound, 'Guests', detail: guests == null ? null : guestsLine(guests!)),
        if (own) const _Action(PageAction.edit, OvIcons.pencil, 'Edit'),
        if (own) const _Action(PageAction.view, OvIcons.eye, 'View'),
        if (!own) const _Action(PageAction.open, OvIcons.externalLink, 'Open in the browser'),
        if (own && !entry.isLive) const _Action(PageAction.publish, OvIcons.send, 'Publish'),
        if (own && !entry.isLive && entry.wasLive) const _Action(PageAction.guests, OvIcons.usersRound, 'Guests'),
        if (own && !entry.onPhoneOnly) const _Action(PageAction.duplicate, OvIcons.copy, 'Duplicate'),
        const Padding(
          padding: EdgeInsets.symmetric(horizontal: 14, vertical: 6),
          child: SizedBox(height: 1, child: ColoredBox(color: Color(0x24FFECD2))),
        ),
        if (entry.isLive)
          const _Action(
            PageAction.takeDown,
            OvIcons.cloudOff,
            'Take down',
            detail: 'Guests can no longer open it',
            danger: true,
          ),
        if (own)
          _Action(PageAction.delete, OvIcons.trash2, entry.isLive ? 'Delete' : 'Delete this draft', danger: true),
      ],
    );
  }

  static String _since(PublishedSite site) {
    final at = site.deployedAt;
    final visits = visitsText(site.views);
    return at == null ? visits : 'Live since ${DateFormat('d MMMM', 'en').format(at.toLocal())}. $visits.';
  }
}

/// 'Draft', and what else is worth knowing about an invitation that is not live.
String statusOf(PageEntry entry) => entry.onPhoneOnly
    ? 'On this phone only'
    : entry.wasLive
    ? 'Taken down'
    : 'Draft';

/// '7 coming, from 3 replies. 1 cannot come.'
String guestsLine(RsvpSummary guests) {
  if (guests.replies == 0) return 'No replies yet';
  final replies = guests.replies == 1 ? '1 reply' : '${guests.replies} replies';
  return [
    if (guests.people > 0) '${guests.people} coming, from $replies.' else '$replies.',
    if (guests.declined > 0) '${guests.declined} cannot come.',
  ].join(' ');
}

class _Action extends StatelessWidget {
  const _Action(this.action, this.icon, this.label, {this.detail, this.danger = false});
  final PageAction action;
  final OvIconData icon;
  final String label;
  final String? detail;
  final bool danger;

  @override
  Widget build(BuildContext context) {
    final ink = danger ? OvColors.danger : OvColors.ink;
    return GlassPressable(
      semanticLabel: detail == null ? label : '$label. $detail',
      shape: const GlassShape(24),
      onPressed: () => Navigator.pop(context, action),
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 6),
        child: Row(
          children: [
            GlassSurface(
              tone: GlassTone.well,
              shape: GlassShape.pill,
              child: SizedBox.square(
                dimension: 42,
                child: Center(child: OvIcon(icon, size: 20, weight: 1.8, color: danger ? OvColors.danger : OvColors.gold)),
              ),
            ),
            const SizedBox(width: 14),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                mainAxisSize: MainAxisSize.min,
                children: [
                  Text(label, style: OvType.button.copyWith(color: ink)),
                  if (detail != null) Text(detail!, style: OvType.caption),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}
