import 'dart:async';

import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../failure.dart';
import '../models/detail_field.dart';
import '../models/details.dart';
import '../models/field_plan.dart';
import '../models/invitation.dart';
import '../models/slug.dart';
import '../models/starting_details.dart';
import '../models/template.dart';
import '../models/validation.dart';
import '../models/vocabulary.dart';
import '../providers.dart';
import '../repositories/user_backend.dart';
import 'autosaver.dart';
import 'invitation_actions.dart';

@immutable
class ProfileEdit {
  const ProfileEdit(this.details, [this.save = SaveStatus.idle]);

  final Details details;
  final SaveStatus save;

  FieldPlan get plan => FieldPlan.forDetails(details);
}

/// The fill-once form of one occasion. Saves by itself.
final profileEditorProvider = AsyncNotifierProvider.autoDispose
    .family<ProfileEditor, ProfileEdit, Occasion>(
      ProfileEditor.new,
      retry: noRetry,
    );

class ProfileEditor extends AsyncNotifier<ProfileEdit> {
  ProfileEditor(this.occasion);

  final Occasion occasion;
  late Autosaver<Details> _saver;

  @override
  Future<ProfileEdit> build() async {
    final user = ref.watch(userBackendProvider);
    if (user == null) throw AppFailure.signedOut;
    _saver = Autosaver(
      save: user.profiles.save,
      canSave: (details) => details.canBeSaved,
      onStatus: (status) {
        if (state.value case final edit?) {
          state = AsyncData(ProfileEdit(edit.details, status));
        }
      },
    );
    _keepSafe(ref, _saver);
    final profiles = await user.profiles.watchAll().first;
    return ProfileEdit(startingProfile(occasion, profiles));
  }

  void change(Details Function(Details details) update) {
    final edit = state.value;
    if (edit == null) return;
    final details = update(edit.details);
    if (details == edit.details) return;
    state = AsyncData(ProfileEdit(details, edit.save));
    _saver.add(details);
  }

  Future<void> flush() => _saver.flush();
}

@immutable
class InvitationEdit {
  const InvitationEdit(
    this.invitation, {
    this.save = SaveStatus.idle,
    this.uploading = false,
  });

  final Invitation invitation;
  final SaveStatus save;

  /// A photo is on its way.
  final bool uploading;

  Details get details => invitation.details;

  FieldPlan planFor(TemplateSpec? template) =>
      FieldPlan.forDetails(details, style: template?.style);

  /// Everything wrong with the details and the link, in the order of the form.
  List<DetailProblem> problems({TemplateSpec? template}) => [
    if (slugProblem(invitation.slug) case final message?)
      DetailProblem(DetailField.slug, message),
    ...validateDetails(details, plan: planFor(template)),
  ];

  InvitationEdit _with({
    Invitation? invitation,
    SaveStatus? save,
    bool? uploading,
  }) => InvitationEdit(
    invitation ?? this.invitation,
    save: save ?? this.save,
    uploading: uploading ?? this.uploading,
  );
}

/// One invitation in the studio, by id. Saves by itself. The id comes from
/// `InvitationActions.createFrom` or from a stored invitation.
final invitationEditorProvider = AsyncNotifierProvider.autoDispose
    .family<InvitationEditor, InvitationEdit, String>(
      InvitationEditor.new,
      retry: noRetry,
    );

class InvitationEditor extends AsyncNotifier<InvitationEdit> {
  InvitationEditor(this.id);

  final String id;
  late Autosaver<Invitation> _saver;
  late UserBackend _user;
  late Map<String, Invitation> _drafts;
  bool _stored = false;
  bool _legacy = false;

  /// The first invitation of an occasion also fills its profile.
  bool _fillsProfile = false;

  @override
  Future<InvitationEdit> build() async {
    final user = ref.watch(userBackendProvider);
    if (user == null) throw AppFailure.signedOut;
    _user = user;
    _drafts = ref.read(invitationDraftsProvider);
    _saver = Autosaver(
      save: _save,
      canSave: (invitation) => invitation.details.canBeSaved,
      onStatus: (status) {
        if (state.value case final edit?) {
          state = AsyncData(edit._with(save: status));
        }
      },
    );
    _keepSafe(ref, _saver);
    ref.listen(invitationProvider(id), (_, stored) => _takeFromServer(stored));

    final invitation = _drafts[id] ?? await user.invitations.find(id);
    if (invitation == null) {
      throw const AppFailure(
        FailureKind.notFound,
        'This invitation was not found.',
      );
    }
    _stored = invitation.isStored;
    _legacy = invitation.isLegacy;
    final profiles = await user.profiles.watchAll().first;
    _fillsProfile = !profiles.containsKey(invitation.details.occasion);
    return InvitationEdit(invitation);
  }

  void change(Details Function(Details details) update) {
    final edit = state.value;
    if (edit == null) return;
    final before = edit.details;
    final after = update(before);
    if (after == before) return;
    _put(edit.invitation.copyWith(details: after, slug: _slugAfter(after)));
  }

  void setSlug(String typed) =>
      _change((invitation) => invitation.copyWith(slug: typed));

  void setTemplate(TemplateSpec template) =>
      _change((invitation) => invitation.withTemplate(template));

  /// Opens the photo picker, uploads the photo and adds it. Does nothing when
  /// the person closes the picker. Throws an AppFailure.
  Future<void> addPhoto() async {
    final edit = state.value;
    if (edit == null || edit.uploading) return;
    if (edit.details.photos.length >= DetailLimits.photos) {
      throw const AppFailure(
        FailureKind.tooManyPhotos,
        'An invitation holds up to 6 photos. Remove one first.',
      );
    }
    final jpeg = await ref.read(photoPickerProvider).pick();
    if (jpeg == null || !ref.mounted) return;
    _setUploading(true);
    try {
      final photo = await _user.photos.upload(jpeg);
      if (!ref.mounted) {
        await releasePhotos(_user, [photo]);
        return;
      }
      change(
        (details) => details.copyWith(
          photos: [...details.photos, photo],
          cover: details.cover.isEmpty ? photo : null,
        ),
      );
    } finally {
      if (ref.mounted) _setUploading(false);
    }
  }

  void setCover(String photoId) =>
      change((details) => details.copyWith(cover: photoId));

  /// Takes a photo out. It is deleted once no page, profile or other invitation
  /// shows it.
  Future<void> removePhoto(String photoId) async {
    change((details) {
      final photos = [
        for (final photo in details.photos)
          if (photo != photoId) photo,
      ];
      return details.copyWith(
        photos: photos,
        cover: details.cover == photoId ? photos.firstOrNull ?? '' : null,
      );
    });
    await _saver.flush();
    await releasePhotos(_user, [photoId], exceptInvitation: id);
  }

  /// Stores the invitation even when nothing was changed, for the save button
  /// and before publishing. The result is in [InvitationEdit.save].
  Future<void> saveNow() async {
    final edit = state.value;
    if (edit == null) return;
    if (!_stored) _saver.add(edit.invitation);
    await _saver.flush();
  }

  void _change(Invitation Function(Invitation invitation) update) {
    final edit = state.value;
    if (edit != null) _put(update(edit.invitation));
  }

  void _put(Invitation invitation) {
    final edit = state.value!;
    if (invitation == edit.invitation) return;
    state = AsyncData(edit._with(invitation: invitation));
    if (!_stored) _drafts[id] = invitation;
    _saver.add(invitation);
  }

  /// The link follows the names until the person chooses one or the page is
  /// live.
  String _slugAfter(Details after) {
    final invitation = state.value!.invitation;
    final followed =
        invitation.slug.isEmpty ||
        invitation.slug == suggestSlug(invitation.details);
    return followed && ref.read(liveSiteProvider(id)) == null
        ? suggestSlug(after)
        : invitation.slug;
  }

  Future<void> _save(Invitation invitation) async {
    final (stored, legacy) = (_stored, _legacy);
    _stored = true;
    _legacy = false;
    try {
      await Future.wait([
        _user.invitations.save(
          invitation.copyWith(isStored: stored, isLegacy: legacy),
        ),
        if (_fillsProfile) _user.profiles.save(invitation.details),
      ]);
      _drafts.remove(id);
    } on Object {
      _stored = stored;
      _legacy = legacy;
      rethrow;
    }
  }

  /// What was typed here stays; what only the server writes is taken over.
  void _takeFromServer(Invitation? stored) {
    final edit = state.value;
    if (stored == null || edit == null) return;
    state = AsyncData(
      edit._with(
        invitation: edit.invitation.copyWith(
          paid: stored.paid,
          paidSource: stored.paidSource,
          createdAt: stored.createdAt,
          updatedAt: stored.updatedAt,
          isStored: true,
          isLegacy: stored.isLegacy,
        ),
      ),
    );
  }

  void _setUploading(bool uploading) {
    if (state.value case final edit?) {
      state = AsyncData(edit._with(uploading: uploading));
    }
  }
}

/// Saves when the app goes to the background and when the form is left.
void _keepSafe<T>(Ref ref, Autosaver<T> saver) {
  final lifecycle = AppLifecycleListener(onHide: saver.flush);
  ref.onDispose(() {
    lifecycle.dispose();
    unawaited(saver.close());
  });
}
