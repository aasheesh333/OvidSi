import 'package:flutter/foundation.dart';

import 'dates.dart';
import 'detail_field.dart';
import 'details.dart';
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
    this.blocks = true,
  });

  final DetailField field;
  final String message;

  /// Set when [field] is [DetailField.events] and one event is meant.
  final int? eventIndex;
  final EventField? eventField;

  /// false for advice that does not stop publishing.
  final bool blocks;
}

/// Everything wrong with the details, in the order of the form. Publishing
/// needs a list without a blocking problem.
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
    switch (spec.kind) {
      case FieldKind.link || FieldKind.toggle || FieldKind.choice:
        break;
      case FieldKind.events:
        problems.addAll(_eventProblems(details, now));
      case FieldKind.photos:
        if (details.photos.length > DetailLimits.photos) {
          add(field, 'Keep at most ${DetailLimits.photos} photos.');
        }
      case FieldKind.number:
        if (details.age < 0 || details.age > DetailLimits.age) {
          add(field, 'Enter a number from 1 to ${DetailLimits.age}.');
        }
      case FieldKind.date:
        if (value.isEmpty) {
          add(field, 'Choose the date.');
        } else if (!isDate(value)) {
          add(field, 'Choose the date again.');
        } else if (daysUntil(value, now: now)! < 0) {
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
        if (spec.required && value.isEmpty) {
          add(field, 'Fill in "${spec.label}".');
        } else if (value.runes.length > spec.maxLength) {
          add(field, _tooLong(spec.maxLength));
        }
    }
  }
  return problems;
}

String _tooLong(int max) => 'Keep this to $max characters.';

List<DetailProblem> _eventProblems(Details details, DateTime? now) {
  final problems = <DetailProblem>[];
  if (details.events.length > DetailLimits.events) {
    problems.add(
      const DetailProblem(
        DetailField.events,
        'Keep at most ${DetailLimits.events} entries.',
      ),
    );
  }
  for (final (index, event) in details.events.indexed) {
    void add(EventField field, String message) => problems.add(
      DetailProblem(
        DetailField.events,
        message,
        eventIndex: index,
        eventField: field,
      ),
    );
    void limit(EventField field, String value, int max) {
      if (value.trim().runes.length > max) add(field, _tooLong(max));
    }

    if (event.title.trim().isEmpty) add(EventField.title, 'Give it a name.');
    limit(EventField.title, event.title, DetailLimits.eventTitle);
    if (event.date.isNotEmpty && !isDate(event.date)) {
      add(EventField.date, 'Choose the date again.');
    }
    if (event.time.isNotEmpty && !isTime(event.time)) {
      add(EventField.time, 'Choose the time again.');
    }
    limit(EventField.venue, event.venue, DetailLimits.eventVenue);
    limit(EventField.dress, event.dress, DetailLimits.eventDress);
    limit(EventField.query, event.query, DetailLimits.eventQuery);
  }
  return problems;
}
