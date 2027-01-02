import 'package:flutter/services.dart';
import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/core.dart' hide TemplateFonts;
import '../../../data/data.dart' hide TemplateFonts;
import 'form_binding.dart';
import 'form_plan.dart';
import 'glimpse.dart';
import 'wheels.dart';

/// A field that is typed: a name, a note, a number, a phone number or a link to a film.
///
/// The words live in the details, not here. The field shows them, sends every key stroke on, and takes over a value
/// that changed elsewhere, as after "undo" or when another design brings its own suggestion.
class TypedField extends StatefulWidget {
  const TypedField({super.key, required this.item, required this.form});
  final FormItem item;
  final FormBinding form;

  @override
  State<TypedField> createState() => _TypedFieldState();
}

class _TypedFieldState extends State<TypedField> {
  late final _text = TextEditingController(text: widget.item.read(widget.form.details));

  @override
  void didUpdateWidget(TypedField old) {
    super.didUpdateWidget(old);
    final value = widget.item.read(widget.form.details);
    if (value != _text.text) _text.value = TextEditingValue(text: value, selection: TextSelection.collapsed(offset: value.length));
  }

  @override
  void dispose() {
    _text.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final item = widget.item, hands = widget.form.hands;
    final long = item.kind == InputKind.longText;
    final last = hands.after(item.id) == null;
    return GlassField(
      label: item.label,
      controller: _text,
      focusNode: hands.nodeOf(item.id),
      hint: item.hint.isEmpty ? null : item.hint,
      helper: item.help.isEmpty ? null : item.help,
      error: widget.form.errors[item.id],
      maxLength: item.maxLength > 0 ? item.maxLength : null,
      minLines: long ? 2 : 1,
      maxLines: long ? 6 : 1,
      keyboardType: switch (item.kind) {
        InputKind.number => TextInputType.number,
        InputKind.phone => TextInputType.phone,
        InputKind.url => TextInputType.url,
        _ => null,
      },
      textCapitalization: const {InputKind.url, InputKind.phone, InputKind.number}.contains(item.kind)
          ? TextCapitalization.none
          : TextCapitalization.sentences,
      autocorrect: item.kind != InputKind.url,
      inputFormatters: switch (item.kind) {
        InputKind.number => [FilteringTextInputFormatter.digitsOnly],
        InputKind.phone => [FilteringTextInputFormatter.allow(RegExp(r'[0-9+() -]'))],
        InputKind.url => [FilteringTextInputFormatter.deny(RegExp(r'\s'))],
        _ => null,
      },
      // A note goes on to a new line; every other field goes on to the next one.
      textInputAction: long ? null : (last ? TextInputAction.done : TextInputAction.next),
      onSubmitted: long ? null : (_) => hands.next(),
      onChanged: (typed) => widget.form.write(item, typed),
    );
  }
}

/// The link of the page: what the person types between `https://` and the domain, and whether it is free.
class LinkField extends ConsumerStatefulWidget {
  const LinkField({super.key, required this.item, required this.form});
  final FormItem item;
  final FormBinding form;

  @override
  ConsumerState<LinkField> createState() => _LinkFieldState();
}

class _LinkFieldState extends ConsumerState<LinkField> {
  late final _text = TextEditingController(text: widget.form.link!.slug);

  @override
  void didUpdateWidget(LinkField old) {
    super.didUpdateWidget(old);
    final slug = widget.form.link!.slug;
    if (slug != _text.text) _text.value = TextEditingValue(text: slug, selection: TextSelection.collapsed(offset: slug.length));
  }

  @override
  void dispose() {
    _text.dispose();
    super.dispose();
  }

  void _use(String slug) {
    Haptics.select();
    widget.form.link!.set(slug);
  }

  @override
  Widget build(BuildContext context) {
    final link = widget.form.link!, item = widget.item, hands = widget.form.hands;
    final problem = slugProblem(link.slug);
    final query = (slug: link.slug, invitationId: link.invitationId);
    final status = problem == null ? ref.watch(slugStatusProvider(query)) : null;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      mainAxisSize: MainAxisSize.min,
      children: [
        GlassField(
          label: item.label,
          controller: _text,
          focusNode: hands.nodeOf(item.id),
          prefix: 'https://',
          suffix: '.${link.domain}',
          hint: item.hint.isEmpty ? null : item.hint,
          error: problem != null && hands.shows(item.id) ? problem : null,
          helper: problem != null ? 'Small letters, numbers and dashes.' : null,
          autocorrect: false,
          keyboardType: TextInputType.url,
          textCapitalization: TextCapitalization.none,
          inputFormatters: [const _LinkFormatter()],
          textInputAction: TextInputAction.done,
          onSubmitted: (_) => hands.next(),
          onChanged: link.set,
        ),
        if (status != null)
          Padding(
            padding: const EdgeInsets.fromLTRB(6, 10, 6, 0),
            child: _LinkAnswer(
              status: status,
              address: '${link.slug}.${link.domain}',
              onRetry: () => ref.invalidate(slugStatusProvider(query)),
              onUse: _use,
            ),
          ),
      ],
    );
  }
}

/// Keeps a link to what an address can hold, as it is typed.
class _LinkFormatter extends TextInputFormatter {
  const _LinkFormatter();

  @override
  TextEditingValue formatEditUpdate(TextEditingValue old, TextEditingValue now) {
    final text = now.text.toLowerCase().replaceAll(RegExp('[^a-z0-9-]+'), '-').replaceAll(RegExp('-{2,}'), '-');
    final cut = text.length > maxSlugLength ? text.substring(0, maxSlugLength) : text;
    if (cut == now.text) return now;
    return TextEditingValue(
      text: cut,
      selection: TextSelection.collapsed(offset: now.selection.baseOffset.clamp(0, cut.length).toInt()),
    );
  }
}

/// What the server says about a link, in one line, and other links to take when this one is gone.
class _LinkAnswer extends StatelessWidget {
  const _LinkAnswer({required this.status, required this.address, required this.onRetry, required this.onUse});
  final AsyncValue<SlugStatus> status;
  final String address;
  final VoidCallback onRetry;
  final ValueChanged<String> onUse;

  @override
  Widget build(BuildContext context) {
    final Widget line;
    var offered = const <String>[];
    switch (status) {
      case AsyncData(:final value) when value.available:
        line = _line(OvIcons.circleCheck, OvColors.success, value.mine ? 'This is the link of your page.' : '$address is free.');
      case AsyncData(:final value):
        offered = value.suggestions.take(3).toList();
        line = _line(OvIcons.circleAlert, OvColors.danger, slugMessage(value));
      case AsyncError(:final error):
        final failure = AppFailure.from(error);
        // Nothing is lost by this: the link is looked at once more when the page goes live.
        final (icon, words) = switch (failure.kind) {
          FailureKind.offline => (OvIcons.wifiOff, 'You are offline. The link is checked when you publish.'),
          FailureKind.dailyLimit ||
          FailureKind.rateLimited => (OvIcons.moon, 'A very busy day. The link is checked when you publish.'),
          _ => (OvIcons.circleAlert, failure.message),
        };
        line = Row(
          children: [
            Expanded(child: _line(icon, OvColors.inkMuted, words)),
            if (failure.canRetry) GlassButton.quiet(label: 'Try again', color: OvColors.goldStrong, onPressed: onRetry),
          ],
        );
      default:
        line = Row(
          children: [
            const GlassProgressRing(size: 18, label: 'Checking the link'),
            const SizedBox(width: 9),
            Expanded(child: Text('Checking', style: OvType.caption)),
          ],
        );
    }
    return Semantics(
      container: true,
      liveRegion: true,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        mainAxisSize: MainAxisSize.min,
        children: [
          line,
          if (offered.isNotEmpty)
            Padding(
              padding: const EdgeInsets.only(top: 10),
              child: Wrap(
                spacing: 8,
                runSpacing: 8,
                children: [for (final slug in offered) GlassChip(label: slug, onPressed: () => onUse(slug))],
              ),
            ),
        ],
      ),
    );
  }

  static Widget _line(OvIconData icon, Color ink, String words) => Row(
    crossAxisAlignment: CrossAxisAlignment.start,
    children: [
      Padding(
        padding: const EdgeInsets.only(top: 1, right: 9),
        child: OvIcon(icon, size: 19, weight: 2, color: ink),
      ),
      Expanded(
        child: Text(words, style: OvType.body.copyWith(fontSize: 14.5, fontWeight: FontWeight.w600, color: ink)),
      ),
    ],
  );
}

/// A date or a time: a well that shows the value in words and opens the wheels.
class PickedField extends StatefulWidget {
  const PickedField({super.key, required this.item, required this.form, this.compact = false});
  final FormItem item;
  final FormBinding form;

  /// Beside another field: the short form of the date, and no icon.
  final bool compact;

  @override
  State<PickedField> createState() => _PickedFieldState();
}

class _PickedFieldState extends State<PickedField> {
  late final _shown = TextEditingController(text: _words);

  bool get _isDate => widget.item.kind == InputKind.date;

  String get _words {
    final value = widget.item.read(widget.form.details);
    if (!_isDate) return clockTime(value);
    if (!isDate(value)) return '';
    return widget.compact
        ? '${dayNumber(value)} ${shortMonth(value)} ${value.substring(0, 4)}'
        : '${weekdayName(value)}, ${longDate(value)}';
  }

  @override
  void didUpdateWidget(PickedField old) {
    super.didUpdateWidget(old);
    if (_shown.text != _words) _shown.text = _words;
  }

  @override
  void dispose() {
    _shown.dispose();
    super.dispose();
  }

  Future<void> _pick() async {
    final item = widget.item, form = widget.form;
    FocusManager.instance.primaryFocus?.unfocus();
    final value = item.read(form.details);
    final chosen = _isDate
        ? await pickDate(context, label: item.label, value: value, suggested: item.suggested, canClear: !item.required)
        : await pickTime(context, label: item.label, value: value, suggested: item.suggested, canClear: !item.required);
    form.hands.visit(item.id);
    if (chosen != null) form.write(item, chosen);
  }

  @override
  Widget build(BuildContext context) {
    final item = widget.item;
    return GlassField(
      label: item.label,
      controller: _shown,
      hint: 'Choose',
      helper: item.help.isEmpty ? null : item.help,
      error: widget.form.errors[item.id],
      icon: widget.compact ? null : (_isDate ? OvIcons.calendarHeart : OvIcons.clock),
      onTap: _pick,
    );
  }
}

/// One out of a few. How it looks follows from what is offered: entrances and ambient effects get a moving picture
/// each, two or three short words sit in one capsule, anything else becomes a row of chips.
class ChoiceField extends StatelessWidget {
  const ChoiceField({super.key, required this.item, required this.form});
  final FormItem item;
  final FormBinding form;

  void _choose(String value) {
    form.hands.visit(item.id);
    form.write(item, value);
  }

  @override
  Widget build(BuildContext context) {
    final chosen = item.read(form.details);
    final entrances = item.choosesEntrance;
    final Widget control;
    if (entrances || item.choosesAmbient) {
      // Nothing chosen means that the design's own is used, so that is the one to mark.
      final own = entrances ? form.template?.reveal.id : form.template?.ambient.id;
      control = _PictureChoices(
        item: item,
        chosen: chosen.isEmpty ? own ?? '' : chosen,
        entrances: entrances,
        palette: form.template?.palette,
        onChosen: _choose,
      );
    } else if (item.choices.length <= 3 && item.choices.every((choice) => choice.label.length <= 16)) {
      control = GlassSegmented<String>(
        label: item.label,
        options: {for (final choice in item.choices) choice.value: choice.label},
        value: chosen,
        onChanged: _choose,
      );
    } else {
      control = Semantics(
        container: true,
        label: item.label,
        child: Wrap(
          spacing: 8,
          runSpacing: 8,
          children: [
            for (final choice in item.choices)
              GlassChip(label: choice.label, selected: choice.value == chosen, onPressed: () => _choose(choice.value)),
          ],
        ),
      );
    }
    final error = form.errors[item.id];
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      mainAxisSize: MainAxisSize.min,
      children: [
        Padding(
          padding: const EdgeInsets.fromLTRB(6, 4, 6, 8),
          child: ExcludeSemantics(child: Text(item.label, style: OvType.label)),
        ),
        control,
        if (error != null || item.help.isNotEmpty)
          Padding(
            padding: const EdgeInsets.fromLTRB(6, 8, 6, 0),
            child: Text(
              error ?? item.help,
              style: OvType.caption.copyWith(color: error == null ? null : OvColors.danger),
            ),
          ),
      ],
    );
  }
}

/// A grid of tiles with a small moving picture each. Only the chosen one moves.
class _PictureChoices extends StatelessWidget {
  const _PictureChoices({
    required this.item,
    required this.chosen,
    required this.entrances,
    required this.palette,
    required this.onChosen,
  });
  final FormItem item;
  final String chosen;
  final bool entrances;
  final TemplatePalette? palette;
  final ValueChanged<String> onChosen;

  @override
  Widget build(BuildContext context) => LayoutBuilder(
    builder: (context, constraints) {
      const gap = 8.0;
      final scale = MediaQuery.textScalerOf(context).scale(1);
      final least = 74.0 * scale.clamp(1, 1.5);
      final columns = ((constraints.maxWidth + gap) / (least + gap)).floor().clamp(2, 4);
      final width = (constraints.maxWidth - gap * (columns - 1)) / columns;
      return Semantics(
        container: true,
        label: item.label,
        child: Wrap(
          spacing: gap,
          runSpacing: gap,
          children: [
            for (final choice in item.choices)
              SizedBox(
                width: width,
                child: _PictureTile(
                  choice: choice,
                  selected: choice.value == chosen,
                  entrance: entrances,
                  palette: palette,
                  onPressed: () => onChosen(choice.value),
                ),
              ),
          ],
        ),
      );
    },
  );
}

class _PictureTile extends StatelessWidget {
  const _PictureTile({
    required this.choice,
    required this.selected,
    required this.entrance,
    required this.palette,
    required this.onPressed,
  });
  final FormChoice choice;
  final bool selected, entrance;
  final TemplatePalette? palette;
  final VoidCallback onPressed;

  @override
  Widget build(BuildContext context) {
    final tone = selected ? GlassTone.amber : GlassTone.well;
    return GlassPressable(
      onPressed: onPressed,
      semanticLabel: choice.label,
      selected: selected,
      shape: const GlassShape(24),
      child: GlassSurface(
        tone: tone,
        shape: const GlassShape(24),
        padding: const EdgeInsets.fromLTRB(7, 8, 7, 9),
        child: ConstrainedBox(
          constraints: const BoxConstraints(minHeight: 76),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              AspectRatio(
                aspectRatio: 1.5,
                child: entrance
                    ? Glimpse.entrance(choice.value, moving: selected, palette: palette)
                    : Glimpse.ambient(choice.value, moving: selected, palette: palette),
              ),
              const SizedBox(height: 7),
              Text(
                choice.label,
                textAlign: TextAlign.center,
                style: OvType.button.copyWith(fontSize: 12.5, height: 1.15, fontWeight: FontWeight.w700, color: tone.ink),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
