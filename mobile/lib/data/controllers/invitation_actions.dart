import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../failure.dart';
import '../models/details.dart';
import '../models/invitation.dart';
import '../models/slug.dart';
import '../models/starting_details.dart';
import '../models/template.dart';
import '../models/vocabulary.dart';
import '../providers.dart';
import '../repositories/user_backend.dart';
import 'drafts.dart';

final invitationActionsProvider = Provider<InvitationActions>(
  InvitationActions.new,
);

/// Waits for the server, but not for a connection: offline the change is
/// already kept on the phone.
Future<void> settled(
  Future<void> write, [
  Duration limit = const Duration(seconds: 4),
]) => write.then<void>((_) {}).timeout(limit, onTimeout: () {});

/// What can be done with a whole invitation. Throws only an AppFailure.
class InvitationActions {
  InvitationActions(this._ref);

  final Ref _ref;

  Drafts get _drafts => _ref.read(draftsProvider);

  /// Opens [template] with the fill-once details of the occasion, or with an
  /// empty form when they cannot be loaded now. Nothing is stored until the
  /// person changes something, saves or publishes. Returns the id for the
  /// editor.
  Future<String> createFrom(TemplateSpec template, {Occasion? occasion}) async {
    final user = _ref.signedIn;
    final drafts = _drafts;
    await drafts.ready;
    final profiles = {...await _profilesOf(user), ...drafts.profiles};
    final profile = startingProfile(
      occasionFor(template, occasion),
      profiles,
      hosts: template.hosts,
    );
    final details = fillTemplate(
      template,
      profile.copyWith(hosts: template.hosts),
    );
    final invitation = Invitation(
      id: user.invitations.newId(),
      userId: user.uid,
      templateId: template.id,
      slug: suggestSlug(details),
      details: details,
    );
    drafts.open(invitation);
    return invitation.id;
  }

  /// A copy with its own link, and without what was unlocked for the first.
  Future<String> duplicate(String id) async {
    final user = _ref.signedIn;
    final source = await _find(user, id);
    final base = source.slug.isEmpty
        ? suggestSlug(source.details)
        : source.slug;
    final copy = Invitation(
      id: user.invitations.newId(),
      userId: user.uid,
      templateId: source.templateId,
      slug: base.isEmpty
          ? ''
          : '${sanitizeSlug(base.substring(0, base.length.clamp(0, maxSlugLength - 2)))}-2',
      details: source.details,
    );
    await settled(user.invitations.save(copy));
    return copy.id;
  }

  /// Takes the page down first, so no page is left without an owner's copy.
  Future<void> delete(String id) async {
    final user = _ref.signedIn;
    final drafts = _drafts;
    final invitation = await _find(user, id);
    if (invitation.isStored) {
      for (final site in await user.sites.watchAll(confirmed: true).first) {
        if (site.invitationId == id && site.isLive) {
          await user.sites.takeDown(site.slug);
        }
      }
      // Longer than a write, because the replies are read first.
      await settled(user.invitations.delete(id), const Duration(seconds: 15));
    }
    drafts.delete(id);
    await _release(user, invitation.details, except: id);
  }

  Future<void> takeDown(String slug) => _ref.signedIn.sites.takeDown(slug);

  Future<Invitation> _find(UserBackend user, String id) async {
    final drafts = _drafts;
    await drafts.ready;
    return drafts.invitation(id) ??
        await user.invitations.find(id) ??
        (throw const AppFailure(
          FailureKind.notFound,
          'This invitation was not found.',
        ));
  }

  /// A design must open also when the server cannot be asked. The profile is
  /// safe then: the form fills it only when there surely is none.
  Future<Map<Occasion, Details>> _profilesOf(UserBackend user) async {
    try {
      return await user.profiles.watchAll().first.timeout(
        const Duration(seconds: 6),
      );
    } on Exception {
      return const {};
    }
  }

  Future<void> _release(
    UserBackend user,
    Details details, {
    required String except,
  }) => releasePhotos(user, details.photos, exceptInvitation: except);
}

/// Deletes photos nothing else uses, so they do not count against the limit of
/// the account. [exceptInvitation] does not count as a use, and neither does the
/// earlier version of the page of [replacedPageOf]. Only the server's own lists
/// decide: another phone may use a photo this one has not heard of. A photo
/// that stays behind does no harm, so this never fails.
Future<void> releasePhotos(
  UserBackend user,
  Iterable<String> photoIds, {
  String? exceptInvitation,
  String? replacedPageOf,
}) async {
  final ids = photoIds.toSet();
  if (ids.isEmpty) return;
  try {
    final (invitations, sites, profiles) = await (
      user.invitations.watchAll(confirmed: true).first,
      user.sites.watchAll(confirmed: true).first,
      user.profiles.watchAll(confirmed: true).first,
    ).wait.timeout(const Duration(seconds: 8));
    final used = {
      for (final i in invitations)
        if (i.id != exceptInvitation) ...i.details.photos,
      for (final s in sites)
        if (s.isLive && s.invitationId != replacedPageOf) ...s.details.photos,
      for (final p in profiles.values) ...p.photos,
    };
    for (final id in ids.difference(used)) {
      await user.photos.delete(id);
    }
  } on Object {
    return;
  }
}
