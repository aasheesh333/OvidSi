import 'dart:async';

import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../failure.dart';
import '../models/detail_field.dart';
import '../models/details.dart';
import '../models/extra.dart';
import '../models/field_plan.dart';
import '../models/invitation.dart';
import '../models/registry.dart';
import '../models/slug.dart';
import '../models/starting_details.dart';
import '../models/template.dart';
import '../models/validation.dart';
import '../models/vocabulary.dart';
import '../providers.dart';
import '../repositories/user_backend.dart';
import 'autosaver.dart';
import 'drafts.dart';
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
    // The form is drawn from the categories, so they come first.
    await ref.watch(catalogProvider.future);
    final drafts = ref.read(draftsProvider);
    await drafts.ready;
    final draft = drafts.profiles[occasion];
    // A form that could not be loaded must not open empty: saving it would
    // replace what was filled in before.
    final stored = draft == null
        ? await user.profiles.find(occasion)
        : await _orUnknown(user.profiles.find(occasion));
    final details =
        draft ??
        stored ??
        startingProfile(occasion, await user.profiles.watchAll().first);
    if (!ref.mounted) throw AppFailure.unknown;
    _saver = Autosaver(
      stored: stored,
      keep: (details) async => details == null
          ? drafts.removeProfile(occasion)
          : await drafts.keepProfile(details),
      send: user.profiles.save,
      canSend: (details) => details.canBeSaved,
      same: _sameDetails,
      onStatus: (status) {
        if (state.value case final edit?) {
          state = AsyncData(ProfileEdit(edit.details, status));
        }
      },
    );
    _keepSafe(ref, flush: _saver.flush, close: _saver.close);
    if (draft != null) _saver.add(draft);
    return ProfileEdit(details);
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

  /// The form of this invitation in [template], the chosen design: with what
  /// the design needs and with the questions only it asks.
  FieldPlan planFor(TemplateSpec? template) =>
      FieldPlan.forDetails(details, template: template);

  /// Everything wrong with the details and the link, in the order of the form,
  /// also what [template] needs or asks and is still missing.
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
  late Drafts _drafts;
  bool _stored = false;
  bool _legacy = false;

  /// Sent in this visit, and not in the profile yet.
  Details? _unfilled;

  /// Whether this is the first invitation of an occasion, which also fills the
  /// profile. Missing until the server has said so.
  final _fills = <Occasion, bool>{};

  @override
  Future<InvitationEdit> build() async {
    final user = ref.watch(userBackendProvider);
    if (user == null) throw AppFailure.signedOut;
    _user = user;
    // The form is drawn from the categories, so they come first.
    await ref.watch(catalogProvider.future);
    _drafts = ref.read(draftsProvider);
    ref
      ..listen(invitationProvider(id), (_, now) => _takeFromServer(now))
      // Known while the form is open: the link of a live page stays.
      ..listen(liveSiteProvider(id), (_, _) {});
    await _drafts.ready;

    final draft = _drafts.invitation(id);
    final unsent = draft != null && _drafts.isUnsent(id);
    final stored = switch (draft) {
      null => await user.invitations.find(id),
      _ when unsent => await _orUnknown(user.invitations.find(id)),
      _ => null,
    };
    final invitation = stored == null ? draft : _drafts.withDraft(stored);
    if (invitation == null) {
      throw const AppFailure(
        FailureKind.notFound,
        'This invitation was not found.',
      );
    }
    if (!ref.mounted) throw AppFailure.unknown;
    _stored = invitation.isStored;
    _legacy = invitation.isLegacy;
    _saver = Autosaver(
      stored: stored,
      keep: _keep,
      send: _send,
      canSend: (invitation) => invitation.details.canBeSaved,
      same: (a, b) =>
          a.templateId == b.templateId &&
          sanitizeSlug(a.slug) == sanitizeSlug(b.slug) &&
          _sameDetails(a.details, b.details),
      onStatus: (status) {
        if (state.value case final edit?) {
          state = AsyncData(edit._with(save: status));
        }
      },
    );
    _keepSafe(
      ref,
      flush: () {
        unawaited(_saver.flush());
        unawaited(_fillProfile());
      },
      close: () {
        unawaited(_saver.close());
        unawaited(_fillProfile());
      },
    );
    if (unsent) _saver.add(invitation);
    return InvitationEdit(invitation);
  }

  void change(Details Function(Details details) update) {
    final edit = state.value;
    if (edit == null) return;
    final before = edit.details;
    final after = _fitting(update(before), edit.invitation.templateId);
    if (after == before) return;
    _put(edit.invitation.copyWith(details: after, slug: _slugAfter(after)));
  }

  void setSlug(String typed) =>
      _change((invitation) => invitation.copyWith(slug: typed));

  /// No more answers to the questions of designs than can be stored. Those of
  /// the chosen design stay.
  Details _fitting(Details details, String templateId) =>
      details.extra.length <= ExtraLimits.answers
      ? details
      : details.keepingExtra([
          for (final question
              in ref.read(templateProvider(templateId))?.extraFields ??
                  const <ExtraField>[])
            question.key,
        ]);

  void setTemplate(TemplateSpec template) =>
      _change((invitation) => invitation.withTemplate(template));

  /// Opens the photo picker, uploads the photo and adds it. Does nothing when
  /// the person closes the picker. Throws an AppFailure.
  Future<void> addPhoto() async {
    final edit = state.value;
    if (edit == null || edit.uploading) return;
    final most = Registry.current.limit('photos');
    if (edit.details.photos.length >= most) {
      throw AppFailure(
        FailureKind.tooManyPhotos,
        'An invitation holds up to $most photos. Remove one first.',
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

  /// Sends the invitation now, even when nothing was changed yet, for the save
  /// button and before publishing. The result is in [InvitationEdit.save].
  Future<void> saveNow() async {
    final edit = state.value;
    if (edit == null) return;
    if (!_stored) _saver.add(edit.invitation);
    await _saver.flush();
    unawaited(_fillProfile());
  }

  void _change(Invitation Function(Invitation invitation) update) {
    final edit = state.value;
    if (edit != null) _put(update(edit.invitation));
  }

  void _put(Invitation invitation) {
    final edit = state.value!;
    if (invitation == edit.invitation) return;
    state = AsyncData(edit._with(invitation: invitation));
    _saver.add(invitation);
  }

  /// The link follows the names until the person chooses one or the page is
  /// live.
  String _slugAfter(Details after) {
    final invitation = state.value!.invitation;
    final followed =
        invitation.slug.isEmpty ||
        invitation.slug == suggestSlug(invitation.details);
    // One that was never stored cannot be live. Of any other that is known only
    // once the pages are loaded.
    final mayBeLive =
        _stored &&
        (!ref.read(sitesProvider).hasValue ||
            ref.read(liveSiteProvider(id)) != null);
    return followed && !mayBeLive ? suggestSlug(after) : invitation.slug;
  }

  Future<void> _keep(Invitation? invitation) async => invitation == null
      ? _drafts.remove(id)
      : await _drafts.keep(
          invitation.copyWith(isStored: _stored, isLegacy: _legacy),
        );

  Future<void> _send(Invitation invitation) async {
    if (_drafts.wasDeleted(id)) return;
    final (stored, legacy) = (_stored, _legacy);
    _stored = true;
    _legacy = false;
    _unfilled = invitation.details;
    try {
      await _user.invitations.save(
        invitation.copyWith(isStored: stored, isLegacy: legacy),
      );
    } on Object {
      // Another save may be on its way, so a refusal takes back only what
      // this one claimed: a document that was not created is not there.
      if (!stored) _stored = false;
      if (legacy) _legacy = true;
      rethrow;
    }
  }

  /// Once for each visit of the form, so that it does not double every save.
  Future<void> _fillProfile() async {
    final details = _unfilled;
    if (details == null) return;
    _unfilled = null;
    try {
      final fills = _fills[details.occasion] ??=
          await _user.profiles.find(details.occasion) == null;
      if (fills) await _user.profiles.save(details);
    } on AppFailure {
      // Nobody knows whether there is one already, so it is left alone.
      _unfilled ??= details;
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
          isStored: stored.isStored,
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

/// Cleaning drops what the server would drop, such as a space at the end.
bool _sameDetails(Details a, Details b) => a.normalized() == b.normalized();

/// What the server has, or null when it does not say so soon.
Future<T?> _orUnknown<T>(Future<T?> question) async {
  try {
    return await question.timeout(const Duration(seconds: 4));
  } on Exception {
    return null;
  }
}

/// Saves when the app goes to the background and when the form is left.
void _keepSafe(
  Ref ref, {
  required void Function() flush,
  required void Function() close,
}) {
  final lifecycle = AppLifecycleListener(onHide: flush);
  ref.onDispose(() {
    lifecycle.dispose();
    close();
  });
}
