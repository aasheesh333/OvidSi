/// Questions only one design asks (contract section 11.2). The design describes
/// them, `details.extra` holds the answers. Mirrors web/engine/schema/extra.js.
library;

import 'package:flutter/foundation.dart';

import 'dates.dart';
import 'detail_field.dart';
import 'json.dart';
import 'registry.dart';
import 'text.dart';

/// One question of a design, complete.
@immutable
class ExtraField {
  const ExtraField({
    required this.key,
    required this.type,
    required this.label,
    this.hint = '',
    this.max = 0,
    this.required = false,
    this.options = const [],
  });

  /// The name of the answer in `details.extra`.
  final String key;

  /// `text longtext number date time url choice toggle`.
  final String type;
  final String label;

  /// The line under the question.
  final String hint;

  /// The longest text or the largest number; 0 where that has no meaning.
  final int max;
  final bool required;
  final List<FieldChoice> options;

  /// How problems and the page name it: `extra.<key>`.
  String get id => 'extra.$key';

  FieldKind get kind => fieldKindOf(type);
}

abstract final class ExtraLimits {
  static const fields = 8;
  static const answers = 20;
  static const label = 40;
  static const hint = 120;
  static const options = 12;
  static const number = 1000000000;

  /// The longest answer a design may allow, and the one when it does not say.
  static const most = {'text': 300, 'longtext': 800, 'url': 300, 'number': number};
  static const usual = {'text': 120, 'longtext': 500, 'url': 300, 'number': number};
}

const _types = ['text', 'longtext', 'number', 'date', 'time', 'url', 'choice', 'toggle'];
final _key = RegExp(r'^[a-z][A-Za-z0-9]{1,31}$');
final _optionId = RegExp(r'^[A-Za-z0-9][A-Za-z0-9_-]{0,39}$');

// Names the page engine cannot tell from its own.
const _reserved = {
  'names',
  'constructor',
  'hasOwnProperty',
  'isPrototypeOf',
  'propertyIsEnumerable',
  'toString',
  'valueOf',
  'toLocaleString',
};

bool _isKey(Object? key, Registry registry) =>
    key is String &&
    _key.hasMatch(key) &&
    registry.field(key) == null &&
    !_reserved.contains(key);

/// The English words of a label; a label in one language stands for both.
String _label(Object? value, int max) {
  final given = value is Map ? value : {'en': value};
  final en = cleanText(given['en'], max);
  return en.isEmpty ? cleanText(given['hi'], max) : en;
}

List<FieldChoice> _options(Object? raw) {
  final seen = <String>{};
  return [
    for (final option in listOf(raw))
      if (option is Map)
        if (option['id'] case final String id
            when _optionId.hasMatch(id) && seen.add(id))
          (id, _label(option['label'], ExtraLimits.label)),
  ].take(ExtraLimits.options).map((option) {
    final (id, label) = option;
    return FieldChoice(id, label.isEmpty ? id : label);
  }).toList();
}

/// The questions of a design as it stores them. Never throws. One without a
/// usable key is left out; a type this version does not know, or a choice
/// without options, is asked as text.
List<ExtraField> normalizeExtraFields(Object? raw, {Registry? registry}) {
  final known = registry ?? Registry.current;
  final seen = <String>{};
  final usable = [
    for (final field in listOf(raw))
      if (field is Map && _isKey(field['key'], known) && seen.add('${field['key']}'))
        field,
  ];
  return [
    for (final field in usable.take(ExtraLimits.fields))
      () {
        final key = field['key']! as String;
        final options = _options(field['options']);
        final given = field['type'];
        final type =
            _types.contains(given) && (given != 'choice' || options.isNotEmpty)
            ? given! as String
            : 'text';
        final most = ExtraLimits.most[type] ?? 0;
        final max = field['max'];
        final label = _label(field['label'], ExtraLimits.label);
        return ExtraField(
          key: key,
          type: type,
          label: label.isEmpty ? key : label,
          hint: cleanText(field['hint'], ExtraLimits.hint),
          max: most == 0
              ? 0
              : max is num && max.isFinite && max == max.truncate() && max > 0
              ? (max > most ? most : max.toInt())
              : ExtraLimits.usual[type]!,
          required: field['required'] == true && type != 'toggle',
          options: type == 'choice' ? options : const [],
        );
      }(),
  ];
}

/// `details.extra` without anything that cannot be stored: texts, numbers and
/// switches under usable names, at most [ExtraLimits.answers]. Answers stay
/// when the design changes. [asked] are the questions of the design in use,
/// whose answers are kept first when there are too many.
Map<String, Object> normalizeExtraValues(
  Object? raw, {
  Iterable<String> asked = const [],
  Registry? registry,
}) {
  if (raw is! Map) return const {};
  final known = registry ?? Registry.current;
  final answers = <String, Object>{};
  for (final MapEntry(:key, :value) in raw.entries) {
    if (!_isKey(key, known)) continue;
    final answer = switch (value) {
      final String text => cleanText(text, 800, lines: true),
      final num number
          when number.isFinite && number.abs() <= ExtraLimits.number =>
        number,
      final bool on => on,
      _ => '',
    };
    if (answer != '') answers[key as String] = answer;
  }
  final first = asked.toSet();
  return Map.fromEntries(
    [
      ...answers.entries.where((answer) => first.contains(answer.key)),
      ...answers.entries.where((answer) => !first.contains(answer.key)),
    ].take(ExtraLimits.answers),
  );
}

/// Whether a question was answered. 0 and "no" are answers.
bool hasExtraAnswer(Map<Object?, Object?> values, String key) {
  final value = values[key];
  return value != null && !(value is String && value.trim().isEmpty);
}

/// One answer as the page may use it, or '' when there is none.
Object extraValue(Map<Object?, Object?> values, ExtraField field) {
  final value = values[field.key] ?? '';
  return switch (field.type) {
    'toggle' => value == true,
    'number' =>
      value is num && value.isFinite && value.abs() <= field.max ? value : '',
    'date' => isDate(value) ? value : '',
    'time' => isTime(value) ? value : '',
    'url' => httpsUrl(value, field.max),
    'choice' => field.options.any((option) => option.value == value) ? value : '',
    _ => cleanText(value, field.max, lines: field.type == 'longtext'),
  };
}

typedef ExtraProblem = ({String field, String message});

/// What is wrong with the answers to a design's questions, each named
/// `extra.<key>`. The same words as the server uses when it refuses a page.
List<ExtraProblem> extraProblems(Object? values, List<ExtraField> fields) {
  final given = values is Map ? values : const <Object?, Object?>{};
  final problems = <ExtraProblem>[];
  if (given.length > ExtraLimits.answers) {
    problems.add((
      field: 'extra',
      message: 'At most ${ExtraLimits.answers} extra answers can be kept.',
    ));
  }
  for (final field in fields) {
    void add(String message) => problems.add((field: field.id, message: message));
    final value = given[field.key];
    if (!hasExtraAnswer(given, field.key)) {
      if (field.required) add('Fill in "${field.label}".');
    } else if (field.type == 'text' || field.type == 'longtext') {
      if (value is! String) {
        add('Write this as text.');
      } else if (value.trim().runes.length > field.max) {
        add('Keep this to ${field.max} characters.');
      }
    } else if (field.type == 'toggle'
        ? value is! bool
        : extraValue(given, field) == '') {
      add(switch (field.type) {
        'number' => 'Enter a number, at most ${field.max}.',
        'date' => 'Choose the date again.',
        'time' => 'Choose the time again.',
        'url' => 'Use a full link that starts with https://',
        'choice' => 'Choose one of the listed options.',
        _ => 'Switch this on or off.',
      });
    }
  }
  return problems;
}
