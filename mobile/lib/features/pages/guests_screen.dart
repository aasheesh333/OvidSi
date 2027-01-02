import 'package:flutter/services.dart';
import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:share_plus/share_plus.dart';

import '../../app/routes.dart';
import '../../core/core.dart' hide TemplateFonts;
import '../../data/data.dart';
import '../../shared/shared.dart';
import 'guest_list.dart';
import 'page_list.dart' show actionFailureWords;

/// The replies to one invitation: how many people come, at a glance, then who said what, newest first. They can be
/// searched, narrowed to those who come or cannot, and sent on as plain words.
///
/// The replies are listened to only while this screen is open. A new one arrives by itself and rises into the list.
class GuestsScreen extends ConsumerStatefulWidget {
  const GuestsScreen({super.key, required this.invitationId});

  final String invitationId;

  @override
  ConsumerState<GuestsScreen> createState() => _GuestsScreenState();
}

class _GuestsScreenState extends ConsumerState<GuestsScreen> with RestorationMixin {
  final _search = RestorableTextEditingController();
  final _filter = RestorableEnum(GuestFilter.all, values: GuestFilter.values);

  /// From this many replies on, a search is worth its room.
  static const _searchFrom = 6;

  @override
  String get restorationId => 'guests';

  @override
  void restoreState(RestorationBucket? oldBucket, bool initialRestore) {
    registerForRestoration(_search, 'search');
    registerForRestoration(_filter, 'filter');
  }

  @override
  void dispose() {
    _search.dispose();
    _filter.dispose();
    super.dispose();
  }

  String get _id => widget.invitationId;

  void _retry() => ref.invalidate(rsvpsProvider(_id));

  Future<void> _share(String names, List<Rsvp> replies) async {
    final box = context.findRenderObject();
    await attempt(
      context,
      () => SharePlus.instance.share(
        ShareParams(
          text: guestListText(names, replies),
          subject: names.isEmpty ? 'Guests' : 'Guests of $names',
          sharePositionOrigin: box is RenderBox && box.hasSize ? box.localToGlobal(Offset.zero) & box.size : null,
        ),
      ),
    );
  }

  Future<void> _open(Rsvp reply) async {
    final remove = await showGlassSheet<bool>(context, label: _nameOf(reply), builder: (_) => _ReplySheet(reply));
    if (remove != true || !mounted) return;
    final sure = await askFirst(
      context,
      title: 'Remove this reply?',
      message: 'The reply of ${_nameOf(reply)} is deleted for good. Your guest is not told.',
      confirm: 'Remove reply',
      icon: OvIcons.trash2,
    );
    if (!sure || !mounted) return;
    try {
      final user = ref.read(userBackendProvider) ?? (throw AppFailure.signedOut);
      // Offline the reply is gone from this phone at once, and from the server as soon as it can be reached.
      await user.rsvps.delete(_id, reply.id).timeout(const Duration(seconds: 4), onTimeout: () {});
      if (mounted) GlassToast.show(context, 'Removed', kind: GlassToastKind.success);
    } on Object catch (error) {
      if (mounted) GlassToast.show(context, actionFailureWords(error), kind: GlassToastKind.problem);
    }
  }

  static String _nameOf(Rsvp reply) => reply.guestName.trim().isEmpty ? 'A guest' : reply.guestName.trim();

  @override
  Widget build(BuildContext context) {
    final replies = ref.watch(rsvpsProvider(_id));
    final invitation = ref.watch(invitationProvider(_id));
    // Known to be gone only once the list of invitations is there and does not have it.
    final gone = invitation == null && ref.watch(invitationsProvider.select((all) => all.hasValue));
    final isLive = ref.watch(liveSiteProvider(_id).select((site) => site != null));
    final names = invitation?.details.displayNames ?? '';
    final layout = OvLayout.of(context);
    final top = layout.topInset + PageBar.height + 18;

    final Widget content;
    if (gone) {
      content = StateView(
        icon: OvIcons.search,
        title: 'Nothing here any more',
        message: 'This invitation is not on your account any more.',
        action: 'My pages',
        onAction: context.showPages,
      );
    } else if (replies.hasValue) {
      content = _list(context, replies.value!, stale: StateNote.staleOf(replies), top: top, isLive: isLive);
    } else if (replies.hasError) {
      content = StateView.failure(AppFailure.from(replies.error!), onRetry: _retry);
    } else {
      content = Padding(
        padding: EdgeInsets.fromLTRB(layout.contentGutter, top, layout.contentGutter, 0),
        child: const _GuestsSkeleton(),
      );
    }

    return ArtPage(
      label: 'Guests',
      template: invitation == null ? null : ref.watch(templateProvider(invitation.templateId)),
      resizeForKeyboard: true,
      child: Stack(
        children: [
          Positioned.fill(child: content),
          Align(
            alignment: Alignment.topCenter,
            child: PageBar(
              title: 'Guests',
              subtitle: names.isEmpty ? null : Text(names),
              onBack: context.goBack,
              actions: [
                if (replies.value?.isNotEmpty ?? false)
                  GlassIconButton(
                    icon: OvIcons.share2,
                    label: 'Share the guest list',
                    floating: true,
                    onPressed: () => _share(names, replies.value!),
                  ),
              ],
            ),
          ),
        ],
      ),
    );
  }

  Widget _list(
    BuildContext context,
    List<Rsvp> all, {
    required AppFailure? stale,
    required double top,
    required bool isLive,
  }) {
    if (all.isEmpty) {
      return StateView(
        icon: OvIcons.messageSquareHeart,
        title: 'No replies yet',
        message: isLive
            ? 'When your guests answer on the page, their replies arrive here.'
            : 'Guests can reply once your page is live.',
        action: isLive ? null : 'Publish',
        actionIcon: OvIcons.send,
        onAction: isLive ? null : () => context.openPublish<void>(_id),
      );
    }
    final layout = OvLayout.of(context);
    final summary = RsvpSummary.of(all);
    final search = _search.value.text.trim();
    final shown = guestsShown(all, filter: _filter.value, search: search);
    final side = EdgeInsets.symmetric(horizontal: layout.contentGutter);
    final hasBoth = summary.attending > 0 && summary.declined > 0;
    return CustomScrollView(
      restorationId: 'guest-list',
      keyboardDismissBehavior: ScrollViewKeyboardDismissBehavior.onDrag,
      slivers: [
        SliverPadding(
          padding: side.copyWith(top: top),
          sliver: SliverToBoxAdapter(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                if (stale != null)
                  Padding(
                    padding: const EdgeInsets.only(bottom: 14),
                    child: StateNote.failure(stale, onRetry: _retry),
                  ),
                Entrance(child: _Summary(summary)),
                if (hasBoth || _filter.value != GuestFilter.all)
                  Padding(
                    padding: const EdgeInsets.only(top: 14),
                    child: Entrance(
                      index: 1,
                      child: GlassSegmented<GuestFilter>(
                        label: 'Which replies to show',
                        tone: GlassTone.smoked,
                        options: {
                          GuestFilter.all: 'All ${summary.replies}',
                          GuestFilter.coming: 'Coming ${summary.attending}',
                          GuestFilter.declined: 'Not coming ${summary.declined}',
                        },
                        value: _filter.value,
                        onChanged: (filter) => setState(() => _filter.value = filter),
                      ),
                    ),
                  ),
                if (all.length >= _searchFrom || search.isNotEmpty)
                  Padding(
                    padding: const EdgeInsets.only(top: 10),
                    child: Entrance(
                      index: 2,
                      child: GlassField(
                        label: 'Search',
                        hint: 'A name or a word',
                        icon: OvIcons.search,
                        controller: _search.value,
                        textInputAction: TextInputAction.search,
                        textCapitalization: TextCapitalization.none,
                        autocorrect: false,
                        onChanged: (_) => setState(() {}),
                        trailing: search.isEmpty
                            ? null
                            : GlassPressable(
                                semanticLabel: 'Clear the search',
                                onPressed: () => setState(_search.value.clear),
                                child: const SizedBox.square(
                                  dimension: 44,
                                  child: Center(child: OvIcon(OvIcons.x, size: 18, color: OvColors.inkMuted)),
                                ),
                              ),
                      ),
                    ),
                  ),
                const SizedBox(height: 14),
                if (shown.isEmpty)
                  StateView(
                    compact: true,
                    icon: OvIcons.search,
                    title: 'Nobody found',
                    message: search.isEmpty ? 'No reply of this kind.' : 'No reply has “$search” in it.',
                    action: 'Show everyone',
                    onAction: () => setState(() {
                      _search.value.clear();
                      _filter.value = GuestFilter.all;
                    }),
                  ),
              ],
            ),
          ),
        ),
        SliverPadding(
          padding: side.copyWith(bottom: ArtPage.bottomRoomOf(context)),
          sliver: SliverList.separated(
            itemCount: shown.length,
            separatorBuilder: (_, _) => const SizedBox(height: 10),
            itemBuilder: (context, i) {
              final reply = shown[i];
              final card = _ReplyCard(reply, onPressed: () => _open(reply));
              // Only the first rise into place one after another. Further down, a card is there when it is reached.
              return KeyedSubtree(
                key: ValueKey(reply.id),
                child: i < 6 ? Entrance(index: i + 3, child: card) : card,
              );
            },
          ),
        ),
      ],
    );
  }
}

/// How many people to expect, as the one number of the screen.
class _Summary extends StatelessWidget {
  const _Summary(this.summary);
  final RsvpSummary summary;

  @override
  Widget build(BuildContext context) {
    final replies = summary.replies == 1 ? 'From 1 reply' : 'From ${summary.replies} replies';
    final declined = summary.declined == 0 ? '' : ' · ${summary.declined} cannot come';
    final words = summary.people == 1 ? 'guest is coming' : 'guests are coming';
    return Semantics(
      container: true,
      label: '${summary.people} $words. $replies$declined',
      child: ExcludeSemantics(
        child: GlassCard(
          radius: 36,
          padding: const EdgeInsets.fromLTRB(24, 22, 20, 22),
          child: Row(
            children: [
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      '${summary.people}',
                      textScaler: MediaQuery.textScalerOf(context).clamp(maxScaleFactor: 1.4),
                      style: OvType.figure.copyWith(fontSize: 46),
                    ),
                    const SizedBox(height: 6),
                    Text(words, style: OvType.body.copyWith(fontSize: 16, color: OvColors.ink)),
                    Text('$replies$declined', style: OvType.caption),
                  ],
                ),
              ),
              const SizedBox(width: 12),
              const GlassSurface(
                tone: GlassTone.amber,
                shape: GlassShape.pill,
                gloss: true,
                child: SizedBox.square(
                  dimension: 68,
                  child: Center(child: OvIcon(OvIcons.usersRound, size: 28, weight: 1.9, color: OvColors.onAmber)),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

/// One reply: who, whether they come and with how many, what they wrote, and when.
class _ReplyCard extends StatelessWidget {
  const _ReplyCard(this.reply, {required this.onPressed});
  final Rsvp reply;
  final VoidCallback onPressed;

  @override
  Widget build(BuildContext context) {
    final name = _GuestsScreenState._nameOf(reply);
    final at = repliedAt(reply);
    return GlassCard(
      radius: 28,
      padding: const EdgeInsets.fromLTRB(18, 14, 16, 14),
      onPressed: onPressed,
      semanticLabel: [name, answerOf(reply), if (reply.message.isNotEmpty) reply.message, if (at.isNotEmpty) at].join('. '),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        mainAxisSize: MainAxisSize.min,
        children: [
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Expanded(
                child: Text(
                  name,
                  maxLines: 2,
                  overflow: TextOverflow.ellipsis,
                  style: OvType.cardTitle.copyWith(fontSize: 16),
                ),
              ),
              const SizedBox(width: 12),
              _Answer(reply),
            ],
          ),
          if (reply.message.isNotEmpty)
            Padding(
              padding: const EdgeInsets.only(top: 5),
              child: Text(
                reply.message,
                maxLines: 4,
                overflow: TextOverflow.ellipsis,
                style: OvType.body.copyWith(fontSize: 14.5, height: 1.45),
              ),
            ),
          if (at.isNotEmpty)
            Padding(
              padding: const EdgeInsets.only(top: 5),
              child: Text(at, style: OvType.caption.copyWith(fontSize: 12.5)),
            ),
        ],
      ),
    );
  }
}

/// A check with 'Coming' or the number of people, or a cross with 'Cannot come'.
class _Answer extends StatelessWidget {
  const _Answer(this.reply);
  final Rsvp reply;

  @override
  Widget build(BuildContext context) {
    final ink = reply.attending ? OvColors.success : OvColors.inkMuted;
    return Padding(
      padding: const EdgeInsets.only(top: 1),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          OvIcon(reply.attending ? OvIcons.check : OvIcons.x, size: 15, weight: 2.4, color: ink),
          const SizedBox(width: 5),
          Text(
            answerOf(reply),
            style: OvType.caption.copyWith(fontSize: 13, fontWeight: FontWeight.w700, color: ink),
          ),
        ],
      ),
    );
  }
}

/// A reply in full, for a long message, with the way to remove it. Closes with true when it is to be removed.
class _ReplySheet extends StatelessWidget {
  const _ReplySheet(this.reply);
  final Rsvp reply;

  @override
  Widget build(BuildContext context) {
    final at = repliedAt(reply);
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        OvHeading(_GuestsScreenState._nameOf(reply), style: OvType.title.copyWith(fontSize: 24)),
        const SizedBox(height: 6),
        Row(
          children: [
            _Answer(reply),
            if (at.isNotEmpty) Expanded(child: Text('  ·  $at', style: OvType.caption)),
          ],
        ),
        if (reply.message.isNotEmpty)
          Padding(
            padding: const EdgeInsets.only(top: 14),
            child: Text(reply.message, style: OvType.body),
          ),
        const SizedBox(height: 14),
        Center(
          child: GlassButton.quiet(
            label: 'Remove this reply',
            icon: OvIcons.trash2,
            color: OvColors.danger,
            onPressed: () => Navigator.pop(context, true),
          ),
        ),
      ],
    );
  }
}

class _GuestsSkeleton extends StatelessWidget {
  const _GuestsSkeleton();

  @override
  Widget build(BuildContext context) => const SkeletonGroup(
    label: 'Loading the replies',
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Skeleton(height: 138, shape: GlassShape(36)),
        SizedBox(height: 14),
        Skeleton(height: 96, shape: GlassShape(28)),
        SizedBox(height: 10),
        Skeleton(height: 96, shape: GlassShape(28)),
        SizedBox(height: 10),
        Skeleton(height: 76, shape: GlassShape(28)),
      ],
    ),
  );
}
