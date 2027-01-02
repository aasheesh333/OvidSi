import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/core.dart' hide TemplateFonts;
import '../../data/data.dart';
import '../../shared/shared.dart';
import 'gallery_data.dart';

/// Fill once: before the first design of an occasion is used, a short form asks for what that occasion cannot do
/// without. Whatever is known already, from this occasion or a related one, is filled in. What is typed becomes the
/// fill-once details, so every poster and preview shows the person's own names from then on.
///
/// Completes with true when the person goes on, and with null when they close the sheet.
Future<bool?> askEssentials(BuildContext context, {required TemplateSpec template, required Occasion occasion}) =>
    showGlassSheet<bool>(
      context,
      label: 'Your details',
      builder: (context) => _Essentials(template: template, occasion: occasion),
    );

class _Essentials extends ConsumerStatefulWidget {
  const _Essentials({required this.template, required this.occasion});
  final TemplateSpec template;
  final Occasion occasion;

  @override
  ConsumerState<_Essentials> createState() => _EssentialsState();
}

class _EssentialsState extends ConsumerState<_Essentials> {
  final _typed = <DetailField, TextEditingController>{};
  bool _busy = false;

  /// Whether this occasion was filled in before. Then its details keep their shape.
  late final bool _stored = ref.read(profilesProvider).value?.containsKey(widget.occasion) ?? false;

  @override
  void dispose() {
    for (final controller in _typed.values) {
      controller.dispose();
    }
    super.dispose();
  }

  FieldPlan _planFor(Details details) => essentialsPlan(widget.template, details, stored: _stored);

  void _change(DetailField field, String value) => ref
      .read(profileEditorProvider(widget.occasion).notifier)
      .change((details) => (_stored ? details : details.copyWith(hosts: widget.template.hosts)).withText(field, value));

  Future<void> _pickDate(FieldSpec spec, Details details) async {
    final today = DateUtils.dateOnly(DateTime.now());
    final chosen = parseDate(details.date);
    final first = DateTime(today.year - 1);
    final last = DateTime(today.year + 6, 12, 31);
    final start = chosen == null || chosen.isBefore(first) || chosen.isAfter(last) ? today : chosen;
    final picked = await showDatePicker(
      context: context,
      helpText: spec.label,
      initialDate: DateTime(start.year, start.month, start.day),
      firstDate: first,
      lastDate: last,
    );
    if (picked == null || !mounted) return;
    _change(spec.field, dateText(picked));
    _typed[spec.field]?.text = longDate(dateText(picked));
  }

  Future<void> _pickTime(FieldSpec spec, Details details) async {
    final parts = (isTime(details.time) ? details.time : (isTime(spec.suggested) ? spec.suggested : '18:00')).split(':');
    final picked = await showTimePicker(
      context: context,
      helpText: spec.label,
      initialTime: TimeOfDay(hour: int.parse(parts[0]), minute: int.parse(parts[1])),
    );
    if (picked == null || !mounted) return;
    _change(spec.field, timeText(picked.hour, picked.minute));
    _typed[spec.field]?.text = clockTime(timeText(picked.hour, picked.minute));
  }

  Future<void> _goOn() async {
    setState(() => _busy = true);
    final saved = await storeProfileNow(ref, widget.occasion, hosts: widget.template.hosts);
    if (!mounted) return;
    // Nothing here says "saved". When it was not, the reason is told; what was typed stays on the phone.
    if (saved.phase == SavePhase.failed) {
      GlassToast.show(context, saved.failure?.message ?? AppFailure.unknown.message, kind: GlassToastKind.problem);
    }
    Navigator.pop(context, true);
  }

  @override
  Widget build(BuildContext context) => switch (ref.watch(profileEditorProvider(widget.occasion))) {
    AsyncValue(hasValue: true, :final value?) => _form(context, value),
    AsyncError(:final error) => StateView.failure(
      AppFailure.from(error),
      compact: true,
      onRetry: () => ref.invalidate(profileEditorProvider(widget.occasion)),
      // The design can be used all the same; its form asks again.
      second: 'Skip for now',
      onSecond: () => Navigator.pop(context, true),
    ),
    _ => const SizedBox(height: 240, child: LoadingView()),
  };

  Widget _form(BuildContext context, ProfileEdit edit) {
    final details = edit.details;
    final plan = _planFor(details);
    final asked = essentialsOf(plan);
    final ready = essentialsFilled(plan, details);
    final lastTyped = asked.lastWhere((spec) => _isTyped(spec.kind), orElse: () => asked.first);
    return Column(
      mainAxisSize: MainAxisSize.min,
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Padding(
          padding: const EdgeInsets.fromLTRB(4, 0, 4, 2),
          child: OvHeading(plan.section(PlanSection.people).title),
        ),
        Padding(
          padding: const EdgeInsets.fromLTRB(4, 0, 4, 16),
          child: Text('Filled in once, shown on every design.', style: OvType.body),
        ),
        for (final spec in asked)
          if (_field(spec, details, isLast: spec == lastTyped) case final field?)
            Padding(padding: const EdgeInsets.only(bottom: 10), child: field),
        const SizedBox(height: 8),
        GlassButton(label: 'Continue', busy: _busy, onPressed: ready ? _goOn : null),
      ],
    );
  }

  static bool _isTyped(FieldKind kind) => const {
    FieldKind.text,
    FieldKind.multiline,
    FieldKind.number,
    FieldKind.phone,
    FieldKind.url,
  }.contains(kind);

  /// One input for a field of the plan, by its kind. A kind this short form has no input for is left to the full
  /// form.
  Widget? _field(FieldSpec spec, Details details, {required bool isLast}) {
    final value = details.text(spec.field);
    switch (spec.kind) {
      case FieldKind.text || FieldKind.multiline || FieldKind.number || FieldKind.phone || FieldKind.url:
        final number = spec.kind == FieldKind.number;
        return GlassField(
          key: ValueKey(spec.field),
          label: spec.label,
          hint: spec.hint.isEmpty ? null : spec.hint,
          helper: spec.help.isEmpty ? null : spec.help,
          controller: _typed.putIfAbsent(spec.field, () => TextEditingController(text: value)),
          maxLength: spec.maxLength > 0 ? spec.maxLength : null,
          maxLines: spec.kind == FieldKind.multiline ? 4 : 1,
          keyboardType: switch (spec.kind) {
            FieldKind.number => TextInputType.number,
            FieldKind.phone => TextInputType.phone,
            FieldKind.url => TextInputType.url,
            _ => null,
          },
          inputFormatters: number ? [FilteringTextInputFormatter.digitsOnly] : null,
          textCapitalization: spec.kind == FieldKind.text ? TextCapitalization.words : TextCapitalization.sentences,
          textInputAction: spec.kind == FieldKind.multiline
              ? null
              : (isLast ? TextInputAction.done : TextInputAction.next),
          onChanged: (text) => _change(spec.field, text),
        );
      case FieldKind.date || FieldKind.time:
        final date = spec.kind == FieldKind.date;
        return GlassField(
          key: ValueKey(spec.field),
          label: spec.label,
          controller: _typed.putIfAbsent(
            spec.field,
            () => TextEditingController(text: date ? longDate(value) : clockTime(value)),
          ),
          icon: date ? OvIcons.calendar : OvIcons.clock,
          helper: value.isEmpty ? 'You can choose it later.' : null,
          onTap: () => date ? _pickDate(spec, details) : _pickTime(spec, details),
        );
      case FieldKind.choice when spec.choices.length <= 3 && spec.choices.isNotEmpty:
        return GlassSegmented<String>(
          key: ValueKey(spec.field),
          label: spec.label,
          options: {for (final choice in spec.choices) choice.value: choice.label},
          value: spec.choices.any((choice) => choice.value == value) ? value : spec.choices.first.value,
          onChanged: (choice) => _change(spec.field, choice),
        );
      default:
        return null;
    }
  }
}
