import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../data/data.dart';

/// One card of My pages: an invitation, with the page guests can open when there is one.
@immutable
class PageEntry {
  const PageEntry({this.invitation, this.site, this.wasLive = false})
    : assert(invitation != null || site != null, 'A card needs an invitation or a page.');

  /// null for a live page whose invitation is not on this account any more. It can still be shared and taken down.
  final Invitation? invitation;

  /// The page guests can open now, or null.
  final PublishedSite? site;

  /// The page was live once and was taken down. Its replies are still there.
  final bool wasLive;

  bool get isLive => site != null;

  /// Guests still see the page as it was published; what was changed since waits in the invitation.
  bool get hasUnpublishedChanges => switch ((invitation, site)) {
    (final invitation?, final site?) => site.isBehind(invitation),
    _ => false,
  };

  /// Kept on this phone only, because an invitation needs a name before the account can store it.
  bool get onPhoneOnly => invitation != null && !invitation!.isStored;

  String get key => invitation?.id ?? 'page:${site!.slug}';
  Details get details => invitation?.details ?? site!.details;
  String get templateId => invitation?.templateId ?? site!.templateId;

  /// 'Ananya & Rohan', or what to call an invitation that has no name yet.
  String get names => details.displayNames.isEmpty ? 'No names yet' : details.displayNames;

  /// Where the page is, as people read it: 'ananya-rohan.ovidsi.com'.
  String get address => site == null ? '' : addressOf(pageUri);

  Uri get pageUri => Uri.parse(site!.liveUrl);

  static String addressOf(Uri page) => page.host.isEmpty ? '$page' : page.host;

  @override
  bool operator ==(Object other) =>
      other is PageEntry && other.invitation == invitation && other.site == site && other.wasLive == wasLive;

  @override
  int get hashCode => Object.hash(invitation, site, wasLive);
}

/// Everything My pages shows, in its order: live pages first, then the invitations that are not live.
@immutable
class PageList {
  const PageList({required this.live, required this.drafts});

  /// Puts the invitations and the pages of one person together. A page counts as live only when the server says so.
  factory PageList.of(List<Invitation> invitations, List<PublishedSite> sites) {
    final liveOf = <String, PublishedSite>{};
    final downOf = <String>{};
    final orphans = <PublishedSite>[];
    final known = {for (final invitation in invitations) invitation.id};
    for (final site in sites) {
      if (!site.isLive) {
        downOf.add(site.invitationId);
      } else if (!known.contains(site.invitationId)) {
        orphans.add(site);
      } else {
        // The list comes newest first, and the newest page of an invitation is the one that counts.
        liveOf.putIfAbsent(site.invitationId, () => site);
      }
    }
    final live = [
      for (final invitation in invitations)
        if (liveOf[invitation.id] case final site?) PageEntry(invitation: invitation, site: site),
      for (final site in orphans) PageEntry(site: site),
    ]..sort((a, b) => _newestFirst(a.site!.deployedAt, b.site!.deployedAt));
    return PageList(
      live: List.unmodifiable(live),
      drafts: List.unmodifiable([
        for (final invitation in invitations)
          if (!liveOf.containsKey(invitation.id))
            PageEntry(invitation: invitation, wasLive: downOf.contains(invitation.id)),
      ]),
    );
  }

  final List<PageEntry> live;
  final List<PageEntry> drafts;

  bool get isEmpty => live.isEmpty && drafts.isEmpty;

  static int _newestFirst(DateTime? a, DateTime? b) => switch ((a, b)) {
    (null, null) => 0,
    (null, _) => 1,
    (_, null) => -1,
    (final a?, final b?) => b.compareTo(a),
  };
}

/// What My pages has to show: the list, or why there is none, or both when the phone still has a list that could not
/// be refreshed. Neither means that the answer is still on its way.
@immutable
class PagesView {
  const PagesView({this.list, this.failure});

  /// From the two lists My pages is made of. There is only something to show when both have answered: an invitation
  /// without the word of the server on its page could be called a draft while guests are reading it.
  factory PagesView.of(AsyncValue<List<Invitation>> invitations, AsyncValue<List<PublishedSite>> sites) {
    final error = invitations.error ?? sites.error;
    return PagesView(
      list: invitations.hasValue && sites.hasValue ? PageList.of(invitations.value!, sites.value!) : null,
      failure: error == null ? null : AppFailure.from(error),
    );
  }

  final PageList? list;
  final AppFailure? failure;

  bool get isLoading => list == null && failure == null;
}

/// What the replies of a page add up to, for its card. null until they are known.
///
/// The replies are listened to only while a card of a live page is on the screen.
RsvpSummary? guestsOf(WidgetRef ref, String invitationId) =>
    ref.watch(rsvpsProvider(invitationId).select((replies) => replies.hasValue ? RsvpSummary.of(replies.value!) : null));

/// 'about 130 visits'. The server counts one visit in ten, so it is never given as an exact number.
String visitsText(int views) => views <= 0 ? 'Not enough visits yet' : 'About $views visits';

/// What to say when something that was asked for did not work. The sentence about typed words does not belong
/// where nothing was typed.
String actionFailureWords(Object error) =>
    AppFailure.from(error).message.replaceFirst(' What you typed is safe on this phone.', '');
