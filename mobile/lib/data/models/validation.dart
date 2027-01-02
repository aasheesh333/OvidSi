import 'package:flutter/foundation.dart';

import 'dates.dart';
import 'detail_field.dart';
import 'details.dart';
import 'extra.dart';
import 'field_plan.dart';
import 'text.dart';

enum EventField { title, date, time, venue, dress, query }

@immutable
class DetailProblem {
  const DetailProblem(
    this.field,
    this.message, {
    this.eventIndex,
    this.eventField,
    this.extraKey,
    this.blocks = true,
  });

  final DetailField field;
  final String message;

  /// The question of a design that is meant, when [field] is
  /// [DetailField.extra].
  final String? extraKey;

  /// The field as the registry and the server name it: `name1`, or
  /// `extra.<key>` for a question of a design.
  String get id => extraKey == null ? field.id : 'extra.$extraKey';

  /// Set when [field] is [DetailField.events] and one event is meant.
  final int? eventIndex;
  final EventField? eventField;

  /// false for advice that does not stop publishing.
  final bool blocks;
}

/// What is still missing before a page can go live: the required fields of
/// the form in its order, then the required questions of the design. The same
/// list in the same words as the server gives.
List<DetailProblem> requiredMissing(Details details, {FieldPlan? plan}) {
  final form = plan ?? FieldPlan.forDetails(details);
  return [
    for (final spec in form.fields)
      if (_isMissing(details, spec)) DetailProblem(spec.field, _missing(spec)),
    for (final spec in form.extraFields)
      if (_isMissing(details, spec))
        DetailProblem(
          DetailField.extra,
          _missing(spec),
          extraKey: spec.extraKey,
        ),
  ];
}

bool _isMissing(Details details, FieldSpec spec) {
  if (!spec.required || spec.kind == FieldKind.link) return false;
  if (spec.extraKey case final key?) {
    return !hasExtraAnswer(details.extra, key);
  }
  return switch (spec.kind) {
    FieldKind.photos => details.photos.isEmpty,
    FieldKind.events => details.events.isEmpty,
    // A switch is always answered.
    FieldKind.toggle => false,
    _ => details.text(spec.field).trim().isEmpty,
  };
}

String _missing(FieldSpec spec) => switch (spec.type) {
  'date' => 'Choose the date.',
  'time' => 'Choose the time.',
  'photo' => 'Choose the cover photo.',
  'photos' => 'Add at least one photo.',
  'events' => 'Add at least one entry to "${spec.label}".',
  'choice' => 'Choose an answer for "${spec.label}".',
  _ => 'Fill in "${spec.label}".',
};

/// Everything wrong with the details, in the order of the form, then with the
/// answers to the questions of the design. Publishing needs a list without a
/// blocking problem. Give the [plan] of the chosen design, so that what the
/// design needs and asks is checked too.
List<DetailProblem> validateDetails(
  Details details, {
  FieldPlan? plan,
  DateTime? now,
}) {
  final form = plan ?? FieldPlan.forDetails(details);
  final problems = <DetailProblem>[];
  void add(DetailField field, String message, {bool blocks = true}) =>
      problems.add(DetailProblem(field, message, blocks: blocks));

  for (final spec in form.fields) {
    final field = spec.field;
    final value = details.text(field).trim();
    if (_isMissing(details, spec)) {
      add(field, _missing(spec));
      continue;
    }
    switch (spec.kind) {
      case FieldKind.link ||
          FieldKind.toggle ||
          FieldKind.choice ||
          FieldKind.photo:
        break;
      case FieldKind.events:
        problems.addAll(_eventProblems(details, spec));
      case FieldKind.photos:
        if (spec.max > 0 && details.photos.length > spec.max) {
          add(field, 'Keep at most ${spec.max} photos.');
        }
      case FieldKind.number:
        if (details.age < 0 || (spec.max > 0 && details.age > spec.max)) {
          add(field, 'Enter a number from 1 to ${spec.max}.');
        }
      case FieldKind.date:
        if (value.isEmpty) {
          add(field, 'Choose the date.');
        } else if (!isDate(value)) {
          add(field, 'Choose the date again.');
        } else if (daysUntil(value, now: now, timeZone: details.timeZone)! <
            0) {
          add(field, 'This date has passed.', blocks: false);
        }
      case FieldKind.time:
        if (value.isNotEmpty && !isTime(value)) {
          add(field, 'Choose the time again.');
        }
      case FieldKind.url:
        if (value.isNotEmpty && httpsUrl(value, spec.maxLength).isEmpty) {
          add(field, 'Use a full link that starts with https://');
        }
      case FieldKind.phone:
        if (value.isNotEmpty && cleanPhone(value, 200).isEmpty) {
          add(field, 'Enter a phone number with at least 5 digits.');
        } else if (value.length > spec.maxLength) {
          add(field, _tooLong(spec.maxLength));
        }
      case FieldKind.text || FieldKind.multiline:
        if (spec.maxLength > 0 && value.runes.length > spec.maxLength) {
          add(field, _tooLong(spec.maxLength));
        }
    }
  }
  return problems..addAll(_extraProblems(details, form.extraFields));
}

/// A missing answer in the words of the form, a wrong one in the words of the
/// server.
Iterable<DetailProblem> _extraProblems(
  Details details,
  List<FieldSpec> questions,
) sync* {
  final wrong = extraProblems(details.extra, [
    for (final spec in questions)
      ExtraField(
        key: spec.extraKey!,
        type: spec.type,
        label: spec.label,
        max: spec.max,
        options: spec.choices,
      ),
  ]);
  for (final spec in questions) {
    if (_isMissing(details, spec)) {
      yield DetailProblem(
        DetailField.extra,
        _missing(spec),
        extraKey: spec.extraKey,
      );
    }
    for (final problem in wrong.where((problem) => problem.field == spec.id)) {
      yield DetailProblem(
        DetailField.extra,
        problem.message,
        extraKey: spec.extraKey,
      );
    }
  }
}

String _tooLong(int max) => 'Keep this to $max characters.';

List<DetailProblem> _eventProblems(Details details, FieldSpec spec) {
  final problems = <DetailProblem>[];
  if (spec.max > 0 && details.events.length > spec.max) {
    problems.add(
      DetailProblem(DetailField.events, 'Keep at most ${spec.max} entries.'),
    );
  }
  final longest = {for (final part in spec.parts) part.id: part.maxLength};
  for (final (index, event) in details.events.indexed) {
    void add(EventField field, String message) => problems.add(
      DetailProblem(
        DetailField.events,
        message,
        eventIndex: index,
        eventField: field,
      ),
    );
    void limit(EventField field, String value) {
      final max = longest[field.name] ?? 0;
      if (max > 0 && value.trim().runes.length > max) add(field, _tooLong(max));
    }

    if (event.title.trim().isEmpty) add(EventField.title, 'Give it a name.');
    limit(EventField.title, event.title);
    if (event.date.isNotEmpty && !isDate(event.date)) {
      add(EventField.date, 'Choose the date again.');
    }
    if (event.time.isNotEmpty && !isTime(event.time)) {
      add(EventField.time, 'Choose the time again.');
    }
    limit(EventField.venue, event.venue);
    limit(EventField.dress, event.dress);
    limit(EventField.query, event.query);
  }
  return problems;
}
