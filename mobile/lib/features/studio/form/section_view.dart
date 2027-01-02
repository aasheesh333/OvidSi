import 'package:flutter/widgets.dart';

import '../../../core/core.dart' hide TemplateFonts;
import 'events_field.dart';
import 'form_binding.dart';
import 'form_plan.dart';
import 'inputs.dart';
import 'photos_field.dart';

/// One section of the form, drawn from the plan: its title, and a control for every field in it, whatever the plan
/// lists. Nothing here knows a field by name.
class SectionView extends StatelessWidget {
  const SectionView({super.key, required this.section, required this.form, this.progress, this.note});

  final FormSection section;
  final FormBinding form;

  /// Sits beside the title: how far the whole form is.
  final Widget? progress;

  /// A line above the fields, for a save that failed or a design that is gone.
  final Widget? note;

  /// Two short names that are both needed read as one line: "Ananya" and "Rohan". A day and its hour belong together.
  static bool _together(FormItem a, FormItem b) =>
      (a.kind == InputKind.text &&
          b.kind == InputKind.text &&
          a.required &&
          b.required &&
          a.maxLength <= 60 &&
          b.maxLength <= 60) ||
      (a.kind == InputKind.date && b.kind == InputKind.time);

  @override
  Widget build(BuildContext context) {
    final hands = form.hands;
    final photosOnly = section.items.every((item) => item.kind.isPhoto);
    final events = section.items.any((item) => item.kind == InputKind.events) ? form.details.events.length : 0;
    hands.order = [
      for (final item in section.items)
        if (item.kind.isTyped) item.id,
    ];
    return LayoutBuilder(
      builder: (context, constraints) {
        final scale = MediaQuery.textScalerOf(context).scale(1);
        final roomy = constraints.maxWidth >= 320 && scale <= 1.3;
        final rows = <Widget>[];
        final items = [
          for (final item in section.items)
            // The cover is chosen among the photos, where there are any to choose from.
            if (item.kind != InputKind.photo || !section.items.any((other) => other.kind == InputKind.photos)) item,
        ];
        for (var i = 0; i < items.length; i++) {
          final item = items[i];
          final next = i + 1 < items.length ? items[i + 1] : null;
          if (next != null && _together(item, next) && (item.kind == InputKind.text ? roomy : roomy && scale <= 1.15)) {
            final dated = item.kind == InputKind.date;
            rows.add(
              Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                spacing: 10,
                children: [
                  Expanded(flex: dated ? 3 : 1, child: _field(item, compact: true)),
                  Expanded(flex: dated ? 2 : 1, child: _field(next, compact: true)),
                ],
              ),
            );
            i++;
          } else {
            rows.add(_field(item));
          }
        }
        return EntranceStagger(
          gap: 10,
          children: [
            Padding(
              padding: const EdgeInsets.fromLTRB(4, 0, 0, 2),
              child: Row(
                children: [
                  Expanded(child: OvHeading(events > 0 ? '${section.title} ($events)' : section.title)),
                  ?progress,
                ],
              ),
            ),
            if (section.help.isNotEmpty && !photosOnly)
              Padding(
                padding: const EdgeInsets.fromLTRB(4, 0, 4, 2),
                child: Text(section.help, style: OvType.body.copyWith(fontSize: 14)),
              ),
            ?note,
            ...rows,
          ],
        );
      },
    );
  }

  Widget _field(FormItem item, {bool compact = false}) => KeyedSubtree(
    key: form.hands.keyOf(item.id),
    child: switch (item.kind) {
      InputKind.link when form.link != null => LinkField(item: item, form: form),
      InputKind.date || InputKind.time => PickedField(item: item, form: form, compact: compact),
      InputKind.choice => ChoiceField(item: item, form: form),
      InputKind.toggle => GlassToggleRow(
        title: item.label,
        detail: item.help.isEmpty ? null : item.help,
        value: item.isOn(form.details),
        onChanged: (on) => form.change((details) => item.turned(details, on)),
      ),
      InputKind.photo || InputKind.photos when form.photos != null => PhotosField(
        item: item,
        form: form,
        invite: section.help,
      ),
      InputKind.events => EventsField(item: item, form: form),
      // Whatever else the plan may ask one day is asked as words.
      _ => TypedField(item: item, form: form),
    },
  );
}

/// How far the form is, in a ring: the number of things still needed, or a check. Opens the list of them.
class ProgressDrop extends StatelessWidget {
  const ProgressDrop({super.key, required this.progress, required this.open, required this.onPressed});

  /// 0 to 1.
  final double progress;

  /// How many things are still needed.
  final int open;
  final VoidCallback onPressed;

  @override
  Widget build(BuildContext context) => GlassPressable(
    onPressed: onPressed,
    semanticLabel: switch (open) {
      0 => 'Everything needed is here',
      1 => 'One thing is still needed. Show it',
      _ => '$open things are still needed. Show them',
    },
    child: SizedBox.square(
      dimension: 48,
      child: Center(
        child: ExcludeSemantics(
          child: GlassProgressRing(
            value: progress,
            size: 34,
            color: open == 0 ? OvColors.success : OvColors.goldStrong,
            child: open == 0
                ? const OvIcon(OvIcons.check, size: 16, weight: 2.6, color: OvColors.success)
                : Text(
                    '$open',
                    textScaler: TextScaler.noScaling,
                    style: OvType.cardTitle.copyWith(fontSize: 13.5, height: 1, color: OvColors.goldStrong),
                  ),
          ),
        ),
      ),
    ),
  );
}
