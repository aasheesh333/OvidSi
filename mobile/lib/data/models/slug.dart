/// The part of a live link in front of the domain.
library;

import 'details.dart';
import 'vocabulary.dart';

const minSlugLength = 3;
const maxSlugLength = 48;

String sanitizeSlug(String raw) {
  final cleaned = _trimDashes(
    raw.toLowerCase().replaceAll(RegExp('[^a-z0-9]+'), '-'),
  );
  return cleaned.length <= maxSlugLength
      ? cleaned
      : _trimDashes(cleaned.substring(0, maxSlugLength));
}

/// A message for the field, or null when the link can be checked.
String? slugProblem(String slug) {
  if (slug.isEmpty) return 'Choose a link for your page.';
  if (slug.length < minSlugLength) return 'Use at least 3 letters or numbers.';
  if (slug.length > maxSlugLength) return 'Use at most 48 letters or numbers.';
  if (!RegExp(r'^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$').hasMatch(slug)) {
    return 'Use small letters, numbers and dashes only.';
  }
  return null;
}

/// A link made from the names, for example 'ananya-rohan' or
/// 'aarav-birthday'. '' when the names hold no Latin letters.
String suggestSlug(Details details) {
  final names = [
    details.name1,
    if (details.hosts == Hosts.couple) details.name2,
  ].map(_firstWord).where((name) => name.isNotEmpty).toList();
  final ordered = details.hostSide == HostSide.second
      ? names.reversed.toList()
      : names;
  if (names.isEmpty) return '';
  final slug = sanitizeSlug(
    ordered.length > 1
        ? ordered.join('-')
        : '${ordered.single}-${details.occasion.id}',
  );
  return slugProblem(slug) == null ? slug : '';
}

// 'The Mehra family' is better known as 'mehra'.
String _firstWord(String name) {
  final words = sanitizeSlug(name)
      .split('-')
      .where((word) => word.isNotEmpty && word != 'the')
      .toList();
  return words.isEmpty ? '' : words.first;
}

String _trimDashes(String text) => text.replaceAll(RegExp(r'^-+|-+$'), '');
