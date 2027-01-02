/// Dates are stored as date + time + time zone and only become words when
/// shown. Mirrors web/engine/dates.js.
library;

import 'package:intl/intl.dart';

import 'vocabulary.dart';

const defaultTimeZone = 'Asia/Kolkata';

final _date = RegExp(r'^(\d{4})-(\d{2})-(\d{2})$');
final _time = RegExp(r'^([01]\d|2[0-3]):([0-5]\d)$');
final _zone = RegExp(r'^(UTC|GMT|[A-Za-z]+(/[A-Za-z0-9_+-]+){1,2})$');

/// 'YYYY-MM-DD' as a UTC midnight, or null when it is not a real date.
DateTime? parseDate(Object? value) {
  if (value is! String) return null;
  final m = _date.firstMatch(value);
  if (m == null) return null;
  final [year, month, day] = [1, 2, 3].map((i) => int.parse(m[i]!)).toList();
  final date = DateTime.utc(year, month, day);
  return year >= 1900 && date.month == month && date.day == day ? date : null;
}

bool isDate(Object? value) => parseDate(value) != null;
bool isTime(Object? value) => value is String && _time.hasMatch(value);

/// Checks the form only; the server checks the name itself.
bool isTimeZone(Object? value) => value is String && _zone.hasMatch(value);

/// Writes the calendar day of [date], ignoring its time and zone.
String dateText(DateTime date) =>
    '${date.year.toString().padLeft(4, '0')}-${_two(date.month)}-${_two(date.day)}';

String timeText(int hour, int minute) => '${_two(hour)}:${_two(minute)}';

String _two(int n) => n.toString().padLeft(2, '0');

String addDays(String date, int days) {
  final parsed = parseDate(date);
  return parsed == null ? '' : dateText(parsed.add(Duration(days: days)));
}

const _indiaAhead = Duration(hours: 5, minutes: 30);

/// Whole days from today to [date]; negative once it has passed. Today is the
/// day in India for a celebration there, wherever the phone is. For any other
/// place it is the phone's own day, because the app carries no table of time
/// zones.
int? daysUntil(
  String date, {
  DateTime? now,
  String timeZone = defaultTimeZone,
}) {
  final target = parseDate(date);
  if (target == null) return null;
  final moment = now ?? DateTime.now();
  final today = timeZone == defaultTimeZone
      ? moment.toUtc().add(_indiaAhead)
      : moment;
  return target
      .difference(DateTime.utc(today.year, today.month, today.day))
      .inDays;
}

/// The calendar day in India at an instant. The old app was used only there.
String indianDay(int millis) => dateText(
  DateTime.fromMillisecondsSinceEpoch(millis, isUtc: true).add(_indiaAhead),
);

String _format(String date, String pattern, InviteLanguage language) {
  final parsed = parseDate(date);
  return parsed == null ? '' : DateFormat(pattern, language.id).format(parsed);
}

/// '18 December 2027'
String longDate(
  String date, [
  InviteLanguage language = InviteLanguage.english,
]) => _format(date, 'd MMMM y', language);

/// 'Saturday'
String weekdayName(
  String date, [
  InviteLanguage language = InviteLanguage.english,
]) => _format(date, 'EEEE', language);

/// 'Dec'
String shortMonth(
  String date, [
  InviteLanguage language = InviteLanguage.english,
]) => _format(date, 'MMM', language);

/// '18'
String dayNumber(String date) => parseDate(date)?.day.toString() ?? '';

const _hindiDayParts = [
  (4, 'रात'),
  (12, 'सुबह'),
  (16, 'दोपहर'),
  (20, 'शाम'),
  (24, 'रात'),
];

/// '6:30 pm', or 'शाम 6:30 बजे'.
String clockTime(
  String time, [
  InviteLanguage language = InviteLanguage.english,
]) {
  if (!isTime(time)) return '';
  final [h, m] = time.split(':').map(int.parse).toList();
  final hour = h % 12 == 0 ? 12 : h % 12;
  if (language == InviteLanguage.hindi) {
    final part = _hindiDayParts.firstWhere((p) => h < p.$1).$2;
    return '$part $hour${m == 0 ? '' : ':${_two(m)}'} बजे';
  }
  return '$hour:${_two(m)} ${h < 12 ? 'am' : 'pm'}';
}

const _months = [
  'jan', 'feb', 'mar', 'apr', 'may', 'jun', //
  'jul', 'aug', 'sep', 'oct', 'nov', 'dec',
];

/// Reads the labels the old app stored: '18 December 2026', 'Dec 18, 2026'.
String parseDateLabel(Object? label) {
  final text = (label ?? '').toString().toLowerCase();
  final year = RegExp(r'\b(19|20)\d{2}\b').firstMatch(text)?[0];
  final month = _months.indexWhere((m) => RegExp('\\b$m').hasMatch(text)) + 1;
  final day = RegExp(r'\b(\d{1,2})(?:st|nd|rd|th)?\b')
      .firstMatch(year == null ? text : text.replaceFirst(year, ' '))?[1];
  if (year == null || month == 0 || day == null) {
    return isDate(text.trim()) ? text.trim() : '';
  }
  final date = '$year-${_two(month)}-${day.padLeft(2, '0')}';
  return isDate(date) ? date : '';
}

/// Reads '10:30 AM', '7 PM', '18:30'.
String parseTimeLabel(Object? label) {
  final m = RegExp(
    r'(\d{1,2})(?:[:.](\d{2}))?\s*([ap])?\.?m?',
    caseSensitive: false,
  ).firstMatch((label ?? '').toString());
  if (m == null) return '';
  var hour = int.parse(m[1]!);
  final half = m[3]?.toLowerCase();
  if (half != null) hour = hour % 12 + (half == 'p' ? 12 : 0);
  final time = '${_two(hour)}:${m[2] ?? '00'}';
  return isTime(time) ? time : '';
}
