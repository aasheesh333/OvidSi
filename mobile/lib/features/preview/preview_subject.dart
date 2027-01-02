import 'dart:convert';

import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../data/data.dart';

/// What the preview was opened for: an invitation, or a design with the fill-once details of an occasion.
@immutable
class PreviewRequest {
  const PreviewRequest.invitation(String this.invitationId) : templateId = null, occasionId = null;
  const PreviewRequest.design(String this.templateId, [this.occasionId]) : invitationId = null;

  final String? invitationId;
  final String? templateId;
  final String? occasionId;

  @override
  bool operator ==(Object other) =>
      other is PreviewRequest &&
      other.invitationId == invitationId &&
      other.templateId == templateId &&
      other.occasionId == occasionId;

  @override
  int get hashCode => Object.hash(invitationId, templateId, occasionId);
}

/// Everything the preview shows, put together from what the phone has.
@immutable
class PreviewSubject {
  const PreviewSubject({
    required this.template,
    required this.occasion,
    required this.details,
    required this.unlocked,
    required this.payload,
  });

  final TemplateSpec template;
  final Occasion occasion;

  /// null: nothing of the person is known for this occasion, and the page shows sample people.
  final Details? details;

  /// The account may put this design online.
  final bool unlocked;

  /// For `OvidSiEngine.mount`, as text: two subjects show the same page when these are equal.
  final String payload;

  Map<String, Object?> get payloadMap => (jsonDecode(payload) as Map).cast<String, Object?>();
}

/// The subject of a preview, while it loads, and when it cannot be shown. It follows what is typed elsewhere.
final previewSubjectProvider = Provider.autoDispose.family<AsyncValue<PreviewSubject>, PreviewRequest>((ref, request) {
  final catalog = ref.watch(catalogProvider);
  if (!catalog.hasValue) return _waitFor(catalog);

  Invitation? invitation;
  if (request.invitationId case final id?) {
    final invitations = ref.watch(invitationsProvider);
    if (!invitations.hasValue) return _waitFor(invitations);
    invitation = ref.watch(invitationProvider(id));
    if (invitation == null) return _failed(const AppFailure(FailureKind.notFound, 'This invitation was not found.'));
  }

  final found = ref.watch(previewTemplateProvider(invitation?.templateId ?? request.templateId!));
  if (!found.hasValue) return _waitFor(found);
  final template = found.value;
  if (template == null) {
    return _failed(
      const AppFailure(FailureKind.designGone, 'This design is no longer available. Please choose another.'),
    );
  }

  final Occasion occasion;
  final Details? details;
  if (invitation != null) {
    occasion = invitation.details.occasion;
    details = invitation.details;
  } else {
    occasion = occasionOf(template, request.occasionId);
    final profiles = ref.watch(profilesProvider);
    // Until they are known the page waits, so that sample people never stand in for a moment. When they cannot be
    // had at all, sample people are better than nothing.
    if (!profiles.hasValue && !profiles.hasError) return const AsyncLoading();
    final own = profiles.value?[occasion];
    details = own == null ? null : withSuggestions(template, own);
  }

  final account = ref.watch(accountProvider).value;
  final pro = hasPro(template: template, catalog: catalog.requireValue, account: account, invitation: invitation);
  final payload = {
    ...previewPayload(
      template: template,
      templates: ref.watch(backendProvider).templates,
      details: details,
      user: ref.watch(userBackendProvider),
      // The server decides this for the live page. Here it is what the page will most likely carry.
      watermark: !pro,
    ),
    'occasion': occasion.id,
  };
  return AsyncData(
    PreviewSubject(
      template: template,
      occasion: occasion,
      details: details,
      unlocked: !template.isPro || pro,
      payload: jsonEncode(payload),
    ),
  );
});

AsyncValue<PreviewSubject> _waitFor(AsyncValue<Object?> source) =>
    source.hasError ? _failed(source.error!) : const AsyncLoading();

AsyncValue<PreviewSubject> _failed(Object error) => AsyncError(AppFailure.from(error), StackTrace.empty);

/// The occasion a design is shown for: the one asked for when the design is made for it, else its first.
Occasion occasionOf(TemplateSpec template, String? wanted) {
  for (final occasion in template.occasions) {
    if (occasion.id == wanted) return occasion;
  }
  return template.occasions.first;
}

/// The fill-once details as a new invitation in [template] would start: where the person wrote nothing, the design
/// brings its own words and programme.
///
/// The data layer does the same when it creates the invitation (`fillTemplate`), but does not hand that out.
Details withSuggestions(TemplateSpec template, Details profile) {
  final suggested = template.defaults;
  String or(String own, String suggestion) => own.isEmpty ? suggestion : own;
  return profile.copyWith(
    hosts: template.hosts,
    blessing: or(profile.blessing, suggested.blessing),
    welcome: or(profile.welcome, suggested.welcome),
    dressCode: or(profile.dressCode, suggested.dressCode),
    nearby: or(profile.nearby, suggested.nearby),
    events: profile.events.isNotEmpty || !isDate(profile.date)
        ? profile.events
        : [
            for (final event in suggested.events)
              EventItem(
                title: event.title,
                date: addDays(profile.date, event.dayOffset),
                time: event.time,
                venue: event.venue,
                dress: event.dress,
              ),
          ],
  );
}
