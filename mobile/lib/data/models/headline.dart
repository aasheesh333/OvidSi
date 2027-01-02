/// The line under the names when the host has not written one, and whether a
/// form speaks of a child. Mirrors web/engine/schema/words.js and form.js.
library;

import 'json.dart';
import 'registry.dart';
import 'vocabulary.dart';

const _ones = [
  '', 'one', 'two', 'three', 'four', 'five', 'six', //
  'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve',
];
const _tens = {
  20: 'twenty',
  30: 'thirty',
  40: 'forty',
  50: 'fifty',
  60: 'sixty',
  70: 'seventy',
  80: 'eighty',
  90: 'ninety',
};
const _hindiOrdinals = {
  1: 'पहला',
  2: 'दूसरा',
  3: 'तीसरा',
  4: 'चौथा',
  5: 'पाँचवाँ',
  6: 'छठा',
  7: 'सातवाँ',
  8: 'आठवाँ',
  9: 'नौवाँ',
  10: 'दसवाँ',
};

String _number(num age) => age == age.roundToDouble() ? '${age.round()}' : '$age';

/// What a line with an age may hold: `{age}` 25, `{ageWord}` twenty-five in
/// English, `{ageOrdinal}` पाँचवाँ in Hindi.
String? _mark(String name, num age, bool hindi) => switch (name) {
  'age' => _number(age),
  'ageWord' when !hindi =>
    age > 0 && age < _ones.length && age == age.round()
        ? _ones[age.round()]
        : _tens[age] ?? _number(age),
  'ageOrdinal' when hindi => _hindiOrdinals[age] ?? '${_number(age)}वाँ',
  _ => null,
};

final _marks = RegExp(r'\{(\w*)\}');

/// The words of a category for the line under the names. [age] 0 means that
/// none is shown.
String headlineOf(CategorySpec category, InviteLanguage language, [num age = 0]) {
  final copy = mapOf(mapOf(category.json['copy'])[language.id]);
  final usual = copy['headline'] is String ? copy['headline']! as String : '';
  if (age == 0 || !age.isFinite) return usual;
  final byAge = mapOf(copy['headlineWithAge']);
  final line = byAge[_number(age)] ?? byAge['other'];
  if (line is! String || line.isEmpty) return usual;
  final hindi = language == InviteLanguage.hindi;
  return line.replaceAllMapped(
    _marks,
    (mark) => _mark(mark[1]!, age, hindi) ?? mark[0]!,
  );
}

/// The line under the names for an occasion, in the words of the page engine.
String defaultHeadline(
  Occasion occasion, {
  int age = 0,
  InviteLanguage language = InviteLanguage.english,
  Registry? registry,
}) => headlineOf(
  (registry ?? Registry.current).category(occasion.id),
  language,
  age,
);

/// Up to this age a birthday is a child's.
const _childUpTo = 12;

/// Whether the form should speak of a child. [style] is the style of the
/// chosen design, used while no age is filled in.
bool isForChild(CategorySpec category, {int age = 0, TemplateStyle? style}) {
  if (!category.hasChildForm) return false;
  return age > 0 ? age <= _childUpTo : style == TemplateStyle.kids;
}
