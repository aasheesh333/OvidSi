import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../app/routes.dart';
import '../../core/core.dart' hide TemplateFonts;
import '../../data/data.dart';
import '../../shared/shared.dart';
import 'page_actions.dart';
import 'page_cards.dart';
import 'page_list.dart';
import 'settling_column.dart';

/// Second tab: the pages guests can open, each with its poster as the hero, and below them the invitations that are
/// not live. Everything that can be done with a page starts here.
///
/// A page is called live only when the server says so, and a card keeps its place until the server has done what
/// was asked.
class PagesScreen extends ConsumerStatefulWidget {
  const PagesScreen({super.key});

  @override
  ConsumerState<PagesScreen> createState() => _PagesScreenState();
}

class _PagesScreenState extends ConsumerState<PagesScreen> {
  /// The cards something is being done with.
  final _working = <String>{};

  // Kept when a phone is unfolded and the two lists move side by side.
  final _liveColumn = GlobalKey(debugLabel: 'live pages');
  final _draftColumn = GlobalKey(debugLabel: 'drafts');

  void _retry() {
    ref.invalidate(invitationsProvider);
    ref.invalidate(sitesProvider);
  }

  Future<void> _act(PageEntry entry, PageAction action) async {
    final id = entry.invitation?.id;
    switch (action) {
      case PageAction.more:
        Haptics.lift();
        final chosen = await showPageActions(
          context,
          entry: entry,
          template: ref.read(templateProvider(entry.templateId)),
          guests: id == null || !entry.isLive ? null : ref.read(rsvpsProvider(id)).value?.summary,
        );
        if (chosen != null && mounted) await _act(entry, chosen);
      case PageAction.view:
        await context.openPreview<void>(id!);
      case PageAction.edit:
        await context.openStudio<void>(id!);
      case PageAction.publish:
        await context.openPublish<void>(id!);
      case PageAction.guests:
        await context.openGuests<void>(id!);
      case PageAction.share:
        // What goes out is what guests will find there: the names of the page as it is live.
        await shareInvitation(context, details: entry.site!.details, page: entry.pageUri);
      case PageAction.copy:
        await copyLink(context, entry.pageUri);
      case PageAction.open:
        await openWeb(context, entry.pageUri, inBrowser: true);
      case PageAction.duplicate:
        String? copy;
        await _work(entry, () async => copy = await ref.read(invitationActionsProvider).duplicate(id!));
        if (copy case final copy? when mounted) {
          GlassToast.show(
            context,
            'Copied as a new draft',
            kind: GlassToastKind.success,
            action: 'Edit',
            onAction: () => context.openStudio<void>(copy),
          );
        }
      case PageAction.takeDown:
        final sure = await askFirst(
          context,
          title: 'Take this page down?',
          message:
              'Guests who open ${entry.address} will read that it is no longer available.'
              '${id == null ? '' : ' Your invitation and the replies stay, and you can publish it again.'}',
          confirm: 'Take it down',
          icon: OvIcons.cloudOff,
        );
        if (!sure || !mounted) return;
        await _work(
          entry,
          () => ref.read(invitationActionsProvider).takeDown(entry.site!.slug),
          done: 'Taken down. It can take a minute everywhere.',
        );
      case PageAction.delete:
        final sure = await askFirst(
          context,
          title: entry.isLive ? 'Delete this page?' : 'Delete this draft?',
          message: switch (entry) {
            PageEntry(isLive: true) =>
              '${entry.address} goes offline. The invitation, its photos and the replies of your guests are deleted. '
                  'This cannot be undone.',
            PageEntry(onPhoneOnly: true) => 'It is only on this phone, and it will be gone.',
            PageEntry(wasLive: true) =>
              'The invitation of ${entry.names}, its photos and the replies of your guests are deleted. '
                  'This cannot be undone.',
            _ => 'The invitation of ${entry.names} and its photos are deleted. This cannot be undone.',
          },
          confirm: entry.isLive ? 'Delete page' : 'Delete draft',
          icon: OvIcons.trash2,
        );
        if (!sure || !mounted) return;
        await _work(entry, () => ref.read(invitationActionsProvider).delete(id!), done: 'Deleted');
    }
  }

  /// Runs something that takes a moment on the server. The card shows that it is busy and cannot be pressed; it only
  /// changes once the server has answered. When it did not work, the reason is said.
  Future<void> _work(PageEntry entry, Future<void> Function() action, {String? done}) async {
    if (!_working.add(entry.key)) return;
    setState(() {});
    try {
      await action();
      if (done != null && mounted) GlassToast.show(context, done, kind: GlassToastKind.success);
    } on Object catch (error) {
      if (mounted) GlassToast.show(context, actionFailureWords(error), kind: GlassToastKind.problem);
    } finally {
      _working.remove(entry.key);
      if (mounted) setState(() {});
    }
  }

  @override
  Widget build(BuildContext context) {
    final view = PagesView.of(ref.watch(invitationsProvider), ref.watch(sitesProvider));
    final list = view.list;
    // The screen takes its light from the first page.
    final first = list == null ? null : (list.live.firstOrNull ?? list.drafts.firstOrNull);
    final layout = OvLayout.of(context);
    final wide = layout.size.width >= 600;
    final sideBySide = wide && list != null && list.live.isNotEmpty && list.drafts.isNotEmpty;

    final Widget body;
    if (list == null || list.isEmpty) {
      body = Column(
        children: [
          const _Width(child: ScreenTitle('My pages')),
          Expanded(
            child: MediaQuery.removePadding(
              context: context,
              removeTop: true,
              child: switch (view) {
                PagesView(:final failure?) when list == null => StateView.failure(failure, onRetry: _retry),
                PagesView(isLoading: true) => SingleChildScrollView(
                  physics: const NeverScrollableScrollPhysics(),
                  padding: EdgeInsets.symmetric(horizontal: layout.gutter),
                  child: const _Width(child: PagesSkeleton()),
                ),
                _ => StateView(
                  icon: OvIcons.bookHeart,
                  title: 'No pages yet',
                  message: 'Choose a design and add your details. Your invitation waits here until you publish it.',
                  action: 'See the designs',
                  actionIcon: OvIcons.sparkles,
                  onAction: context.showDesigns,
                ),
              },
            ),
          ),
        ],
      );
    } else {
      final live = SettlingColumn(
        key: _liveColumn,
        children: [
          for (final (i, entry) in list.live.indexed)
            Entrance(
              key: ValueKey('live ${entry.key}'),
              index: i,
              child: LivePageCard(
                entry: entry,
                busy: _working.contains(entry.key),
                onAction: (action) => _act(entry, action),
              ),
            ),
        ],
      );
      final drafts = SettlingColumn(
        key: _draftColumn,
        children: [
          for (final (i, entry) in list.drafts.indexed)
            Entrance(
              key: ValueKey('draft ${entry.key}'),
              index: i + (sideBySide ? 0 : list.live.length) + 1,
              child: DraftPageCard(
                entry: entry,
                busy: _working.contains(entry.key),
                onAction: (action) => _act(entry, action),
              ),
            ),
        ],
      );
      final heading = SectionHeading(
        'Drafts',
        count: list.drafts.length,
        padding: EdgeInsets.fromLTRB(6, sideBySide ? 0 : 14, 0, 14),
      );
      body = ListView(
        restorationId: 'my-pages',
        padding: EdgeInsets.only(bottom: ArtPage.bottomRoomOf(context)),
        children: [
          _Width(
            wide: sideBySide,
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                const ScreenTitle('My pages'),
                Padding(
                  padding: EdgeInsets.symmetric(horizontal: layout.gutter),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      if (view.failure case final failure?)
                        Padding(
                          padding: const EdgeInsets.only(bottom: 14),
                          child: StateNote.failure(failure, onRetry: _retry),
                        ),
                      if (sideBySide)
                        LayoutBuilder(
                          builder: (context, constraints) => Row(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              SizedBox(
                                width: ((constraints.maxWidth - 24) * .46).clamp(288.0, 420.0),
                                child: live,
                              ),
                              const SizedBox(width: 24),
                              Expanded(
                                child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [heading, drafts]),
                              ),
                            ],
                          ),
                        )
                      else ...[
                        live,
                        if (list.drafts.isNotEmpty) heading,
                        drafts,
                      ],
                    ],
                  ),
                ),
              ],
            ),
          ),
        ],
      );
    }

    return ArtPage(
      label: 'My pages',
      template: first == null ? null : ref.watch(templateProvider(first.templateId)),
      child: body,
    );
  }
}

/// Keeps the page at a width that reads well, in the middle of a wide window.
class _Width extends StatelessWidget {
  const _Width({required this.child, this.wide = false});
  final Widget child;
  final bool wide;

  @override
  Widget build(BuildContext context) => Align(
    alignment: Alignment.topCenter,
    child: ConstrainedBox(
      constraints: BoxConstraints(maxWidth: wide ? 1040 : 588),
      child: child,
    ),
  );
}

extension on List<Rsvp> {
  RsvpSummary get summary => RsvpSummary.of(this);
}
