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

/// New invitations that are not stored yet, because nothing was changed or a
/// name is still missing. Forgotten when the person signs out.
final invitationDraftsProvider = Provider<Map<String, Invitation>>((ref) {
  ref.watch(userBackendProvider);
  return {};
});

final invitationActionsProvider = Provider<InvitationActions>(
  InvitationActions.new,
);

/// Waits for the server, but not for a connection: offline the change is
/// already kept on the phone.
Future<void> settled(Future<void> write) => write
    .then<void>((_) {})
    .timeout(const Duration(seconds: 4), onTimeout: () {});

/// What can be done with a whole invitation. Throws only an AppFailure.
class InvitationActions {
  InvitationActions(this._ref);

  final Ref _ref;

  Map<String, Invitation> get _drafts => _ref.read(invitationDraftsProvider);

  /// Opens [template] with the fill-once details of the occasion. Nothing is
  /// stored until the person changes something, saves or publishes. Returns the
  /// id for the editor.
  Future<String> createFrom(TemplateSpec template, {Occasion? occasion}) async {
    final user = _ref.signedIn;
    final profiles = await _orFailure(user.profiles.watchAll().first);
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
    _drafts[invitation.id] = invitation;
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
    if (_drafts.remove(id) case final draft?) {
      await _release(user, draft.details, except: id);
      return;
    }
    final invitation = await _find(user, id);
    for (final site in await _orFailure(user.sites.watchAll().first)) {
      if (site.invitationId == id && site.isLive) {
        await user.sites.takeDown(site.slug);
      }
    }
    await settled(user.invitations.delete(id));
    await _release(user, invitation.details, except: id);
  }

  Future<void> takeDown(String slug) => _ref.signedIn.sites.takeDown(slug);

  Future<Invitation> _find(UserBackend user, String id) async =>
      _drafts[id] ??
      await user.invitations.find(id) ??
      (throw const AppFailure(
        FailureKind.notFound,
        'This invitation was not found.',
      ));

  Future<void> _release(
    UserBackend user,
    Details details, {
    required String except,
  }) => releasePhotos(user, details.photos, exceptInvitation: except);
}

/// Deletes photos nothing else uses, so they do not count against the limit of
/// the account. [exceptInvitation] does not count as a use, and neither does the
/// earlier version of the page of [replacedPageOf]. A photo that stays behind
/// does no harm, so this never fails.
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
      user.invitations.watchAll().first,
      user.sites.watchAll().first,
      user.profiles.watchAll().first,
    ).wait;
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

Future<T> _orFailure<T>(Future<T> future) async {
  try {
    return await future.timeout(const Duration(seconds: 10));
  } catch (error) {
    throw AppFailure.from(error);
  }
}
