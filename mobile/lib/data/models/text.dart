/// Cleaning of typed and stored text. Mirrors web/engine/text.js.
library;

// Control characters, and the invisible direction marks that can disguise a
// name or a link.
final _control = RegExp(
  '[\u0000-\u0008\u000B-\u001F\u007F-\u009F\u202A-\u202E\u2066-\u2069\uFEFF]',
);
final _newline = RegExp(r'\r\n?');
final _spaceBeforeNewline = RegExp(r'[ \t]+\n');
final _manyNewlines = RegExp(r'\n{3,}');
final _space = RegExp(r'\s+');

/// A trimmed single or multi line string of at most [max] characters.
String cleanText(Object? value, int max, {bool lines = false}) {
  final String given;
  if (value is String) {
    given = value;
  } else if (value is num && value.isFinite) {
    given = value is double && value == value.truncateToDouble()
        ? value.toInt().toString()
        : value.toString();
  } else {
    return '';
  }
  var text = given.replaceAll(_newline, '\n').replaceAll(_control, '');
  text = lines
      ? text
            .replaceAll(_spaceBeforeNewline, '\n')
            .replaceAll(_manyNewlines, '\n\n')
      : text.replaceAll(_space, ' ');
  return String.fromCharCodes(text.trim().runes.take(max)).trim();
}

/// An https address without credentials, or ''.
String httpsUrl(Object? value, [int max = 300]) {
  final text = cleanText(value, max + 1);
  if (text.isEmpty || text.length > max) return '';
  final uri = Uri.tryParse(text);
  if (uri == null ||
      !uri.isScheme('https') ||
      uri.userInfo.isNotEmpty ||
      !uri.host.contains('.')) {
    return '';
  }
  return (uri.path.isEmpty ? uri.replace(path: '/') : uri).toString();
}

String cleanPhone(Object? value, int max) {
  final text = cleanText(
    value,
    max,
  ).replaceAll(RegExp(r'[^\d+ ()-]'), '').trim();
  return text.replaceAll(RegExp(r'\D'), '').length >= 5 ? text : '';
}

String cleanHashtag(Object? value, int max) {
  final word = cleanText(value, max + 1)
      .replaceFirst(RegExp(r'^#+'), '')
      .replaceAll(RegExp(r'[^\p{L}\p{M}\p{N}_]', unicode: true), '');
  return word.isEmpty
      ? ''
      : '#${String.fromCharCodes(word.runes.take(max - 1))}';
}
