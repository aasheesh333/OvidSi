import 'dart:math' as math;

import 'package:flutter/semantics.dart';
import 'package:flutter/services.dart';
import 'package:flutter/widgets.dart';

import '../../../core/core.dart' hide TemplateFonts;
import '../../../data/data.dart' hide TemplateFonts;
import 'form_binding.dart';
import 'form_plan.dart';
import 'wheels.dart';

/// The plan of the day: what happens, when and where. Entries are added by name or from the suggestions of the
/// occasion, edited in a sheet, put in order by holding and dragging, and removed with a way back.
class EventsField extends StatelessWidget {
  const EventsField({super.key, required this.item, required this.form});
  final FormItem item;
  final FormBinding form;

  int get _most => item.most > 0 ? item.most : 12;

  void _set(List<EventItem> Function(List<EventItem> events) update) =>
      form.change((details) => details.copyWith(events: update(details.events)));

  void _move(int from, int to) => _set((events) {
    if (from < 0 || from >= events.length) return events;
    final moved = [...events];
    moved.insert(to.clamp(0, events.length - 1).toInt(), moved.removeAt(from));
    return moved;
  });

  /// Takes an entry out and offers to put it back. What is there now is read at this moment, not when this row was
  /// drawn: the sheet may have changed it since.
  void _remove(BuildContext context, int at) {
    EventItem? gone;
    form.change((details) {
      if (at < 0 || at >= details.events.length) return details;
      gone = details.events[at];
      return details.copyWith(events: [...details.events]..removeAt(at));
    });
    final removed = gone;
    if (removed == null || removed.title.trim().isEmpty) return;
    GlassToast.show(
      context,
      'Removed ${removed.title.trim()}',
      icon: OvIcons.trash2,
      action: 'Undo',
      onAction: () => _set((now) => now.length >= _most ? now : ([...now]..insert(math.min(at, now.length), removed))),
    );
  }

  /// A new entry. From an idea of the occasion it comes with its usual day and hour; without one the sheet opens
  /// to ask what it is.
  Future<void> _add(BuildContext context, [EventIdea? idea]) async {
    form.hands.visit(item.id);
    final at = form.details.events.length;
    if (at >= _most) return;
    Haptics.select();
    final day = form.details.date;
    final fresh = idea == null
        ? EventItem(date: day)
        : EventItem(title: idea.title, date: day.isEmpty ? '' : addDays(day, idea.dayOffset), time: idea.time);
    _set((events) => [...events, fresh]);
    if (idea == null) await _edit(context, at, fresh: fresh);
  }

  Future<void> _edit(BuildContext context, int at, {EventItem? fresh}) async {
    final events = form.details.events;
    final start = fresh ?? events[at];
    final wish = await showGlassSheet<_EventWish>(
      context,
      label: fresh == null ? start.title : form.plan.addEventLabel,
      builder: (context) => _EventSheet(
        parts: _parts,
        start: start,
        mainDate: form.details.date,
        position: at,
        count: fresh == null ? events.length : at + 1,
        ideas: fresh == null ? const [] : _unused(events),
        onChanged: (position, event) => _set((now) => position < now.length ? ([...now]..[position] = event) : now),
        onMoved: _move,
      ),
    );
    if (!context.mounted) return;
    if (wish?.remove ?? false) return _remove(context, wish!.position);
    // An entry nobody gave a name to was never one.
    _set((now) => now.every((event) => event.title.trim().isNotEmpty)
        ? now
        : [
            for (final event in now)
              if (event.title.trim().isNotEmpty) event,
          ]);
  }

  /// The parts of an entry as the plan lists them, as far as an entry can keep them.
  List<FormPart> get _parts {
    final known = [
      for (final part in item.parts)
        if (_EventParts.known.contains(part.id)) part,
    ];
    return known.isNotEmpty
        ? known
        : const [
            FormPart(id: 'title', label: 'Name', kind: InputKind.text, required: true),
            FormPart(id: 'date', label: 'Date', kind: InputKind.date),
            FormPart(id: 'time', label: 'Time', kind: InputKind.time),
            FormPart(id: 'venue', label: 'Place', kind: InputKind.text),
          ];
  }

  List<EventIdea> _unused(List<EventItem> events) {
    final used = {for (final event in events) event.title.trim().toLowerCase()};
    return [
      for (final idea in form.plan.eventIdeas)
        if (!used.contains(idea.title.toLowerCase())) idea,
    ];
  }

  @override
  Widget build(BuildContext context) {
    final events = form.details.events;
    final offered = _unused(events).take(6).toList();
    final full = events.length >= _most;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      mainAxisSize: MainAxisSize.min,
      children: [
        if (events.isNotEmpty)
          ReorderableList(
            shrinkWrap: true,
            padding: EdgeInsets.zero,
            physics: const NeverScrollableScrollPhysics(),
            itemCount: events.length,
            onReorderStart: (_) => Haptics.lift(),
            onReorderItem: _move,
            proxyDecorator: (child, _, animation) => ScaleTransition(
              scale: Tween(begin: 1.0, end: 1.03).animate(CurvedAnimation(parent: animation, curve: SpringCurve.drop)),
              child: child,
            ),
            itemBuilder: (context, at) => ReorderableDelayedDragStartListener(
              key: ValueKey<int>(at),
              index: at,
              child: Padding(
                padding: const EdgeInsets.only(bottom: 10),
                child: _EventRow(
                  event: events[at],
                  error: form.eventErrors[at],
                  onEdit: () => _edit(context, at),
                  onRemove: () => _remove(context, at),
                  onUp: at > 0 ? () => _move(at, at - 1) : null,
                  onDown: at < events.length - 1 ? () => _move(at, at + 1) : null,
                ),
              ),
            ),
          ),
        if (!full)
          GlassButton.secondary(
            key: const ValueKey('add-event'),
            label: form.plan.addEventLabel,
            icon: OvIcons.plus,
            height: 52,
            onPressed: () => _add(context),
          ),
        if (!full && offered.isNotEmpty)
          Padding(
            padding: const EdgeInsets.fromLTRB(2, 14, 2, 0),
            child: Semantics(
              container: true,
              label: 'Suggestions',
              child: Wrap(
                spacing: 8,
                runSpacing: 8,
                children: [
                  for (final idea in offered)
                    GlassChip(label: idea.title, icon: OvIcons.plus, onPressed: () => _add(context, idea)),
                ],
              ),
            ),
          ),
        if (events.length > 1 || full)
          Padding(
            padding: const EdgeInsets.fromLTRB(6, 12, 6, 0),
            child: Text(
              full ? '${events.length} of $_most. Remove one to add another.' : 'Hold and drag to change the order.',
              style: OvType.caption,
            ),
          ),
      ],
    );
  }
}

/// One entry: the day in a drop of amber, what and where, and a way to take it out.
class _EventRow extends StatelessWidget {
  const _EventRow({
    required this.event,
    required this.error,
    required this.onEdit,
    required this.onRemove,
    required this.onUp,
    required this.onDown,
  });
  final EventItem event;
  final String? error;
  final VoidCallback onEdit, onRemove;
  final VoidCallback? onUp, onDown;

  @override
  Widget build(BuildContext context) {
    final name = event.title.trim().isEmpty ? 'No name yet' : event.title.trim();
    final where = [clockTime(event.time), event.venue.trim()].where((part) => part.isNotEmpty).join(', ');
    final day = isDate(event.date);
    final spoken = [
      name,
      if (day) longDate(event.date),
      if (where.isNotEmpty) where,
      if (event.dress.trim().isNotEmpty) event.dress.trim(),
      ?error,
    ].join(', ');
    final scaler = MediaQuery.textScalerOf(context).clamp(maxScaleFactor: 1.4);
    return Semantics(
      container: true,
      customSemanticsActions: {
        const CustomSemanticsAction(label: 'Move up'): ?onUp,
        const CustomSemanticsAction(label: 'Move down'): ?onDown,
      },
      child: GlassSurface(
        tone: GlassTone.well,
        shape: const GlassShape(28),
        padding: const EdgeInsets.fromLTRB(10, 10, 4, 10),
        child: Row(
          children: [
            Expanded(
              child: GlassPressable(
                onPressed: onEdit,
                semanticLabel: '$spoken. Edit',
                shape: const GlassShape(22),
                child: Row(
                  children: [
                    GlassSurface(
                      tone: GlassTone.amber,
                      shape: const GlassShape(22),
                      child: SizedBox(
                        width: 58,
                        height: 62,
                        child: day
                            ? Column(
                                mainAxisAlignment: MainAxisAlignment.center,
                                children: [
                                  Text(
                                    dayNumber(event.date),
                                    textScaler: scaler,
                                    style: OvType.cardTitle.copyWith(fontSize: 22, height: 1, color: OvColors.onAmber),
                                  ),
                                  const SizedBox(height: 3),
                                  Text(
                                    shortMonth(event.date),
                                    textScaler: scaler,
                                    style: OvType.cardTitle.copyWith(fontSize: 12, height: 1.1, color: OvColors.onAmber),
                                  ),
                                ],
                              )
                            : const Center(child: OvIcon(OvIcons.calendarHeart, size: 24, weight: 1.9)),
                      ),
                    ),
                    const SizedBox(width: 13),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          Text(name, style: OvType.cardTitle),
                          Text(
                            where.isEmpty ? 'Add the time and the place' : where,
                            style: OvType.caption.copyWith(height: 1.35),
                          ),
                          if (event.dress.trim().isNotEmpty)
                            Text(
                              event.dress.trim(),
                              style: OvType.caption.copyWith(height: 1.35, color: OvColors.goldStrong),
                            ),
                          if (error != null)
                            Text(error!, style: OvType.caption.copyWith(height: 1.35, color: OvColors.danger)),
                        ],
                      ),
                    ),
                  ],
                ),
              ),
            ),
            GlassPressable(
              onPressed: onRemove,
              semanticLabel: 'Remove $name',
              child: const SizedBox.square(
                dimension: 48,
                child: Center(child: OvIcon(OvIcons.trash2, size: 19, color: OvColors.inkMuted)),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

@immutable
class _EventWish {
  const _EventWish(this.position, {this.remove = false});
  final int position;
  final bool remove;
}

/// Reads and writes a part of an entry by the name the plan gives it.
abstract final class _EventParts {
  static const known = {'title', 'date', 'time', 'venue', 'dress', 'query'};

  static String read(EventItem event, String part) => switch (part) {
    'title' => event.title,
    'date' => event.date,
    'time' => event.time,
    'venue' => event.venue,
    'dress' => event.dress,
    'query' => event.query,
    _ => '',
  };

  static EventItem write(EventItem event, String part, String value) => switch (part) {
    'title' => event.copyWith(title: value),
    'date' => event.copyWith(date: value),
    'time' => event.copyWith(time: value),
    'venue' => event.copyWith(venue: value),
    'dress' => event.copyWith(dress: value),
    'query' => event.copyWith(query: value),
    _ => event,
  };

  /// What a well shows for a date or a time.
  static String words(FormPart part, String value) => switch (part.kind) {
    InputKind.date => isDate(value) ? longDate(value) : '',
    InputKind.time => clockTime(value),
    _ => value,
  };
}

/// Edits one entry, part by part as the plan lists them. Every change is kept as it is made, so closing the sheet
/// in any way loses nothing.
class _EventSheet extends StatefulWidget {
  const _EventSheet({
    required this.parts,
    required this.start,
    required this.mainDate,
    required this.position,
    required this.count,
    required this.ideas,
    required this.onChanged,
    required this.onMoved,
  });
  final List<FormPart> parts;
  final EventItem start;
  final String mainDate;
  final int position, count;
  final List<EventIdea> ideas;
  final void Function(int position, EventItem event) onChanged;
  final void Function(int from, int to) onMoved;

  @override
  State<_EventSheet> createState() => _EventSheetState();
}

class _EventSheetState extends State<_EventSheet> {
  late EventItem _event = widget.start;
  late int _at = widget.position;
  late final _shown = {
    for (final part in widget.parts)
      part.id: TextEditingController(text: _EventParts.words(part, _EventParts.read(_event, part.id))),
  };

  @override
  void dispose() {
    for (final field in _shown.values) {
      field.dispose();
    }
    super.dispose();
  }

  void _change(EventItem event) {
    setState(() => _event = event);
    widget.onChanged(_at, event);
  }

  void _take(EventIdea idea) {
    Haptics.select();
    final day = widget.mainDate;
    _change(
      _event.copyWith(
        title: idea.title,
        time: _event.time.isEmpty ? idea.time : null,
        date: day.isEmpty ? null : addDays(day, idea.dayOffset),
      ),
    );
    for (final part in widget.parts) {
      _shown[part.id]!.text = _EventParts.words(part, _EventParts.read(_event, part.id));
    }
  }

  void _move(int by) {
    final to = _at + by;
    if (to < 0 || to >= widget.count) return;
    Haptics.select();
    widget.onMoved(_at, to);
    setState(() => _at = to);
    SemanticsService.sendAnnouncement(View.of(context), 'Now number ${to + 1} of ${widget.count}', TextDirection.ltr);
  }

  Future<void> _pick(FormPart part) async {
    final value = _EventParts.read(_event, part.id);
    final chosen = part.kind == InputKind.date
        ? await pickDate(context, label: part.label, value: value, suggested: widget.mainDate, canClear: true)
        : await pickTime(context, label: part.label, value: value);
    if (chosen == null || !mounted) return;
    _change(_EventParts.write(_event, part.id, chosen));
    _shown[part.id]!.text = _EventParts.words(part, chosen);
  }

  Widget _field(FormPart part, {required bool last}) {
    final picked = part.kind == InputKind.date || part.kind == InputKind.time;
    if (picked) {
      return GlassField(
        label: part.label,
        controller: _shown[part.id],
        hint: 'Choose',
        icon: part.kind == InputKind.date ? OvIcons.calendarHeart : OvIcons.clock,
        onTap: () => _pick(part),
      );
    }
    final empty = _EventParts.read(_event, part.id).trim().isEmpty;
    return GlassField(
      label: part.label,
      controller: _shown[part.id],
      hint: part.hint.isEmpty ? null : part.hint,
      maxLength: part.maxLength > 0 ? part.maxLength : null,
      // Said once something else was filled in, not to somebody who has only just opened the sheet.
      error: part.required && empty && _event != widget.start ? 'Give it a name.' : null,
      textCapitalization: part.id == 'title' ? TextCapitalization.words : TextCapitalization.sentences,
      textInputAction: last ? TextInputAction.done : TextInputAction.next,
      onChanged: (typed) => _change(_EventParts.write(_event, part.id, typed)),
    );
  }

  @override
  Widget build(BuildContext context) {
    final roomy = MediaQuery.sizeOf(context).width >= 350 && MediaQuery.textScalerOf(context).scale(1) <= 1.3;
    final parts = widget.parts;
    final typed = [
      for (final part in parts)
        if (part.kind != InputKind.date && part.kind != InputKind.time) part.id,
    ];
    final fields = <Widget>[];
    for (var i = 0; i < parts.length; i++) {
      final part = parts[i], next = i + 1 < parts.length ? parts[i + 1] : null;
      // A day and its hour stand side by side.
      if (roomy && part.kind == InputKind.date && next?.kind == InputKind.time) {
        fields.add(
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            spacing: 10,
            children: [
              Expanded(child: _field(part, last: false)),
              Expanded(child: _field(next!, last: false)),
            ],
          ),
        );
        i++;
      } else {
        fields.add(_field(part, last: part.id == typed.lastOrNull));
      }
    }
    return Column(
      mainAxisSize: MainAxisSize.min,
      crossAxisAlignment: CrossAxisAlignment.stretch,
      spacing: 10,
      children: [
        if (_event.title.trim().isEmpty && widget.ideas.isNotEmpty)
          Semantics(
            container: true,
            label: 'Suggestions',
            child: Wrap(
              spacing: 8,
              runSpacing: 8,
              children: [
                for (final idea in widget.ideas.take(8)) GlassChip(label: idea.title, onPressed: () => _take(idea)),
              ],
            ),
          ),
        ...fields,
        Row(
          children: [
            if (widget.count > 1) ...[
              GlassIconButton(
                icon: OvIcons.arrowUp,
                label: 'Move up',
                size: 48,
                onPressed: _at > 0 ? () => _move(-1) : null,
              ),
              const SizedBox(width: 8),
              GlassIconButton(
                icon: OvIcons.arrowDown,
                label: 'Move down',
                size: 48,
                onPressed: _at < widget.count - 1 ? () => _move(1) : null,
              ),
            ],
            const Spacer(),
            GlassButton.quiet(
              label: 'Remove',
              icon: OvIcons.trash2,
              color: OvColors.danger,
              onPressed: () => Navigator.pop(context, _EventWish(_at, remove: true)),
            ),
          ],
        ),
        GlassButton(label: 'Done', icon: OvIcons.check, onPressed: () => Navigator.pop(context, _EventWish(_at))),
      ],
    );
  }
}
