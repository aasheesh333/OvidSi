import 'dart:async';

import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../app/routes.dart';
import '../../core/core.dart' hide TemplateFonts;
import '../../data/data.dart' hide TemplateFonts;
import '../../shared/shared.dart';
import 'form/form_binding.dart';
import 'form/form_plan.dart';
import 'form/form_stage.dart';
import 'form/sheets.dart';
import 'form/studio_frame.dart';

/// The form of one invitation, with its design above it.
///
/// Everything it asks comes from the plan of the data layer. It saves by itself and says in the bar at the top what
/// became of the last change. From its last section the way leads to publishing, once nothing needed is missing.
class StudioScreen extends ConsumerWidget {
  const StudioScreen({super.key, required this.invitationId, this.section});

  final String invitationId;

  /// The name of a form section to start at, for example `when`.
  final String? section;

  static const _title = 'Your invitation';

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final editor = invitationEditorProvider(invitationId);
    return switch (ref.watch(editor)) {
      AsyncValue(hasValue: true, :final value?) => _Studio(edit: value, startSection: section),
      AsyncError(:final error) => StudioTrouble(
        title: _title,
        child: StateView.failure(
          AppFailure.from(error),
          onRetry: () => ref.invalidate(editor),
          second: 'My pages',
          onSecond: context.showPages,
        ),
      ),
      _ => const StudioWaiting(title: _title),
    };
  }
}

class _Studio extends ConsumerWidget {
  const _Studio({required this.edit, required this.startSection});
  final InvitationEdit edit;
  final String? startSection;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final invitation = edit.invitation;
    final id = invitation.id;
    final editor = ref.read(invitationEditorProvider(id).notifier);
    final design = ref.watch(templateProvider(invitation.templateId));
    final designsKnown = ref.watch(catalogProvider.select((catalog) => catalog.hasValue));
    final person = ref.watch(userBackendProvider);

    Future<void> changeDesign() async {
      final chosen = await pickDesign(context, details: edit.details, currentId: invitation.templateId, invitationId: id);
      if (chosen == null || chosen.id == design?.id || !context.mounted) return;
      editor.setTemplate(chosen);
      if (design == null) return GlassToast.show(context, 'Now in ${chosen.name}', kind: GlassToastKind.success);
      GlassToast.show(
        context,
        'Now in ${chosen.name}',
        kind: GlassToastKind.success,
        action: 'Undo',
        onAction: () => editor.setTemplate(design),
      );
    }

    Future<void> publish() async {
      await editor.saveNow();
      if (!context.mounted) return;
      final save = ref.read(invitationEditorProvider(id)).value?.save;
      // Publishing what the server does not have would publish something else.
      if (save?.phase == SavePhase.failed) {
        return GlassToast.show(context, save?.failure?.message ?? 'Not saved yet.', kind: GlassToastKind.problem);
      }
      unawaited(context.openPublish(id));
    }

    return FormStage(
      restorationId: 'studio-$id',
      label: 'Your invitation',
      title: edit.details.occasion.label,
      subtitle: design?.name ?? '',
      save: edit.save,
      onSaveAgain: editor.saveNow,
      plan: FormPlan.of(edit.planFor(design), template: design),
      details: edit.details,
      change: editor.change,
      problems: edit.problems(template: design),
      template: design,
      startSection: startSection,
      link: LinkHands(
        slug: invitation.slug,
        invitationId: id,
        domain: ref.watch(envProvider).siteDomain,
        set: editor.setSlug,
      ),
      photos: person == null
          ? null
          : PhotoHands(
              uploading: edit.uploading,
              add: editor.addPhoto,
              remove: editor.removePhoto,
              setCover: editor.setCover,
              urlOf: person.photos.urlOf,
            ),
      note: design == null && designsKnown
          ? StateNote(
              icon: OvIcons.palette,
              message: 'This design is no longer available. Your words are all here.',
              action: 'Choose another',
              onAction: changeDesign,
            )
          : null,
      onDesign: changeDesign,
      secondLabel: 'See the page',
      onSecond: () => context.openPreview(id),
      lastLabel: 'Publish',
      lastIcon: OvIcons.send,
      onLast: publish,
      doneWords: 'Your page is ready to go live.',
    );
  }
}
