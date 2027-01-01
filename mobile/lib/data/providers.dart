/// Where the screens get their data. Nothing here repeats a failed action by
/// itself; a stream that failed is opened again with `ref.invalidate`.
library;

import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../core/env.dart';
import 'failure.dart';
import 'models/app_config.dart';
import 'models/catalog.dart';
import 'models/deploy_intent.dart';
import 'models/details.dart';
import 'models/entitlement.dart';
import 'models/invitation.dart';
import 'models/published_site.dart';
import 'models/rsvp.dart';
import 'models/slug.dart';
import 'models/template.dart';
import 'models/user_account.dart';
import 'models/vocabulary.dart';
import 'repositories/auth_repository.dart';
import 'repositories/backend.dart';
import 'repositories/user_backend.dart';

Duration? noRetry(int count, Object error) => null;

final envProvider = Provider<Env>((ref) => Env.current);

/// Set by bootstrap, or by a test.
final backendProvider = Provider<Backend>(
  (ref) => throw StateError('backendProvider needs an override'),
);

final authRepositoryProvider = Provider<AuthRepository>(
  (ref) => ref.watch(backendProvider).auth,
);

final adsServiceProvider = Provider<AdsService>(
  (ref) => ref.watch(backendProvider).ads,
);

final photoPickerProvider = Provider<PhotoPicker>(
  (ref) => ref.watch(backendProvider).photoPicker,
);

/// The signed-in person, or null.
final authUserProvider = StreamProvider<AuthUser?>(
  (ref) => ref.watch(authRepositoryProvider).watch(),
  retry: noRetry,
);

/// The data of the signed-in person, or null when nobody is signed in.
final userBackendProvider = Provider<UserBackend?>((ref) {
  final uid = ref.watch(authUserProvider.select((user) => user.value?.uid));
  if (uid == null) return null;
  return ref.watch(backendProvider).forUser(ref.read(authUserProvider).value!);
});

/// The same for an action, which cannot go on without a person.
extension SignedIn on Ref {
  UserBackend get signedIn =>
      read(userBackendProvider) ?? (throw AppFailure.signedOut);
}

Stream<T> _ofUser<T>(
  Ref ref,
  T signedOut,
  Stream<T> Function(UserBackend user) watch,
) {
  final user = ref.watch(userBackendProvider);
  return user == null ? Stream.value(signedOut) : watch(user);
}

final accountProvider = StreamProvider<UserAccount?>(
  (ref) => _ofUser(ref, null, (user) {
    unawaited(
      user.account.ensure().catchError((Object error) {
        debugPrint('The account was not created yet: $error');
      }),
    );
    return user.account.watch();
  }),
  retry: noRetry,
);

final configProvider = StreamProvider<AppConfig>((ref) {
  final signedIn = ref.watch(userBackendProvider) != null;
  return signedIn
      ? ref.watch(backendProvider).config.watch()
      : Stream.value(const AppConfig());
}, retry: noRetry);

/// Every design: the bundled ones at once, the live ones a moment later.
final catalogProvider = StreamProvider<Catalog>((ref) {
  final signedIn = ref.watch(userBackendProvider) != null;
  return ref.watch(backendProvider).templates.watch(signedIn: signedIn);
}, retry: noRetry);

@immutable
class GalleryFilter {
  const GalleryFilter({this.group, this.occasion, this.style, this.tier});

  final OccasionGroup? group;
  final Occasion? occasion;
  final TemplateStyle? style;
  final Tier? tier;

  bool accepts(TemplateSpec template) =>
      (group == null || template.groups.contains(group)) &&
      (occasion == null || template.occasions.contains(occasion)) &&
      (style == null || template.style == style) &&
      (tier == null || template.tier == tier);

  @override
  bool operator ==(Object other) =>
      other is GalleryFilter &&
      other.group == group &&
      other.occasion == occasion &&
      other.style == style &&
      other.tier == tier;

  @override
  int get hashCode => Object.hash(group, occasion, style, tier);
}

/// The designs to list, in order. On iOS a design the account cannot use is
/// left out.
final galleryProvider = Provider.family<List<TemplateSpec>, GalleryFilter>((
  ref,
  filter,
) {
  final catalog = ref.watch(catalogProvider).value;
  if (catalog == null) return const [];
  final account = ref.watch(accountProvider).value;
  return [
    for (final template in catalog.templates)
      if (filter.accepts(template) &&
          (showLockedTemplates() ||
              isUnlocked(
                template: template,
                catalog: catalog,
                account: account,
              )))
        template,
  ];
});

final _oldTemplateProvider = FutureProvider.family<TemplateSpec?, String>((
  ref,
  id,
) async {
  if (ref.watch(userBackendProvider) == null) return null;
  return ref.watch(backendProvider).templates.findOld(id);
}, retry: noRetry);

/// A design by its id, old ids included. null while it loads, and when it does
/// not exist any more.
final templateProvider = Provider.family<TemplateSpec?, String>((ref, id) {
  final catalog = ref.watch(catalogProvider).value;
  if (catalog == null) return null;
  return catalog.find(id) ?? ref.watch(_oldTemplateProvider(id)).value;
});

typedef UnlockQuery = ({String templateId, String? invitationId});

/// Whether this account, or this paid invitation, may publish the design.
final unlockedProvider = Provider.family<bool, UnlockQuery>((ref, query) {
  final catalog = ref.watch(catalogProvider).value;
  final template = ref.watch(templateProvider(query.templateId));
  if (catalog == null || template == null) return false;
  final id = query.invitationId;
  return isUnlocked(
    template: template,
    catalog: catalog,
    account: ref.watch(accountProvider).value,
    invitation: id == null ? null : ref.watch(invitationProvider(id)),
  );
});

/// The fill-once details of each occasion the person has filled in.
final profilesProvider = StreamProvider<Map<Occasion, Details>>(
  (ref) => _ofUser(ref, const {}, (user) => user.profiles.watchAll()),
  retry: noRetry,
);

/// Newest change first.
final invitationsProvider = StreamProvider<List<Invitation>>(
  (ref) => _ofUser(ref, const [], (user) => user.invitations.watchAll()),
  retry: noRetry,
);

/// A stored invitation, or null.
final invitationProvider = Provider.family<Invitation?, String>((ref, id) {
  for (final invitation in ref.watch(invitationsProvider).value ?? const []) {
    if (invitation.id == id) return invitation;
  }
  return null;
});

final sitesProvider = StreamProvider<List<PublishedSite>>(
  (ref) => _ofUser(ref, const [], (user) => user.sites.watchAll()),
  retry: noRetry,
);

/// The live page of an invitation, or null.
final liveSiteProvider = Provider.family<PublishedSite?, String>((ref, id) {
  for (final site in ref.watch(sitesProvider).value ?? const []) {
    if (site.invitationId == id && site.isLive) return site;
  }
  return null;
});

/// Replies to an invitation, newest first.
final rsvpsProvider = StreamProvider.autoDispose.family<List<Rsvp>, String>(
  (ref, invitationId) =>
      _ofUser(ref, const [], (user) => user.rsvps.watch(invitationId)),
  retry: noRetry,
);

typedef SlugQuery = ({String slug, String? invitationId});

/// Asks the server about a link, half a second after the last change. An
/// address that can never work fails at once with a message.
final slugStatusProvider = FutureProvider.autoDispose
    .family<SlugStatus, SlugQuery>((ref, query) async {
      final problem = slugProblem(query.slug);
      if (problem != null) {
        throw AppFailure(FailureKind.slugInvalid, problem);
      }
      var gone = false;
      ref.onDispose(() => gone = true);
      await Future<void>.delayed(const Duration(milliseconds: 500));
      if (gone) throw AppFailure.unknown;
      return ref.signedIn.sites.checkSlug(
        query.slug,
        invitationId: query.invitationId,
      );
    }, retry: noRetry);

/// What to show under the link field for an answer of [slugStatusProvider].
String slugMessage(SlugStatus status) => switch (status.reason) {
  _ when status.available => 'This link is free.',
  'yours' => 'Another invitation of yours uses this link.',
  'reserved' => 'This link cannot be used. Please choose another.',
  'invalid' => 'Use 3 to 48 small letters, numbers or dashes.',
  _ => 'This link is taken. Please choose another.',
};
