import 'dart:async';

import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../app/routes.dart';
import '../../core/core.dart' hide TemplateFonts;
import '../../data/data.dart' hide TemplateFonts;
import '../../shared/shared.dart';
import 'form/form_plan.dart';
import 'form/form_stage.dart';
import 'form/studio_frame.dart';

/// The details of an occasion, filled in once and shown in every design.
///
/// The same form as the studio, without what belongs to one page only: the link, the photos and the way the page
/// opens. Above it stands a design of the occasion, so the names are seen in place while they are typed.
class DetailsScreen extends ConsumerWidget {
  const DetailsScreen({super.key, required this.occasionId});

  final String occasionId;

  static const _title = 'Your details';

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final occasion = termOf(Occasion.values, occasionId);
    if (occasion == null) {
      return StudioTrouble(
        title: _title,
        child: StateView(
          icon: OvIcons.search,
          title: 'Nothing here',
          message: 'This version of the app does not know this occasion yet.',
          action: 'See the designs',
          onAction: context.showDesigns,
        ),
      );
    }
    final editor = profileEditorProvider(occasion);
    return switch (ref.watch(editor)) {
      AsyncValue(hasValue: true, :final value?) => _Details(occasion: occasion, edit: value),
      AsyncError(:final error) => StudioTrouble(
        title: _title,
        child: StateView.failure(AppFailure.from(error), onRetry: () => ref.invalidate(editor)),
      ),
      _ => const StudioWaiting(title: _title),
    };
  }
}

class _Details extends ConsumerWidget {
  const _Details({required this.occasion, required this.edit});
  final Occasion occasion;
  final ProfileEdit edit;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final editor = ref.read(profileEditorProvider(occasion).notifier);
    final details = edit.details;
    final designs = ref.watch(galleryProvider(GalleryFilter(occasion: occasion)));
    // A design made for as many names as these details have, to see them in.
    final design = designs.where((design) => design.hosts == details.hosts).firstOrNull ?? designs.firstOrNull;
    final plan = edit.plan;

    return FormStage(
      restorationId: 'details-${occasion.id}',
      label: 'Your details',
      title: 'Your details',
      subtitle: occasion.label,
      save: edit.save,
      onSaveAgain: () => unawaited(editor.flush()),
      plan: FormPlan.of(plan, link: false, photos: false, page: false),
      details: details,
      change: editor.change,
      problems: validateDetails(details, plan: plan),
      template: design,
      secondLabel: design == null ? null : 'See the page',
      onSecond: design == null
          ? null
          : () {
              // The page is drawn from what is stored.
              unawaited(editor.flush());
              unawaited(context.openDesignPreview(design.id, occasionId: occasion.id));
            },
      lastLabel: 'Done',
      lastIcon: OvIcons.check,
      onLast: () async {
        await editor.flush();
        if (context.mounted) context.goBack();
      },
      doneWords: 'These details are filled in for you in every design.',
      goOnFromList: false,
    );
  }
}
