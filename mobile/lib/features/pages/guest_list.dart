import 'package:intl/intl.dart';

import '../../data/data.dart';

/// Which replies the list of guests shows.
enum GuestFilter { all, coming, declined }

/// The replies that pass [filter] and contain every word of [search], in the name or in the message. Upper and
/// lower case make no difference.
List<Rsvp> guestsShown(List<Rsvp> replies, {GuestFilter filter = GuestFilter.all, String search = ''}) {
  final words = search.toLowerCase().split(RegExp(r'\s+')).where((word) => word.isNotEmpty).toList();
  return [
    for (final reply in replies)
      if (switch (filter) {
            GuestFilter.all => true,
            GuestFilter.coming => reply.attending,
            GuestFilter.declined => !reply.attending,
          } &&
          _has(reply, words))
        reply,
  ];
}

bool _has(Rsvp reply, List<String> words) {
  if (words.isEmpty) return true;
  final text = '${reply.guestName}\n${reply.message}'.toLowerCase();
  return words.every(text.contains);
}

/// 'Coming', '4 people' or 'Cannot come'.
String answerOf(Rsvp reply) => !reply.attending
    ? 'Cannot come'
    : reply.guestCount > 1
    ? '${reply.guestCount} people'
    : 'Coming';

/// '1 Jan, 7:00 pm', in the time of this phone. '' when the server has not said when.
String repliedAt(Rsvp reply) {
  final at = reply.createdAt?.toLocal();
  if (at == null) return '';
  return '${DateFormat('d MMM', 'en').format(at)}, ${DateFormat('h:mm', 'en').format(at)} ${at.hour < 12 ? 'am' : 'pm'}';
}

/// The guest list as plain words, to send to a caterer or the family: who comes with how many, then who cannot.
String guestListText(String names, List<Rsvp> replies) {
  final summary = RsvpSummary.of(replies);
  String line(Rsvp reply) {
    final name = reply.guestName.trim().isEmpty ? 'A guest' : reply.guestName.trim();
    final people = reply.attending && reply.guestCount > 1 ? ', ${reply.guestCount} people' : '';
    final message = reply.message.trim().replaceAll(RegExp(r'\s+'), ' ');
    return '- $name$people${message.isEmpty ? '' : ': $message'}';
  }

  final coming = replies.where((reply) => reply.attending).map(line);
  final declined = replies.where((reply) => !reply.attending).map(line);
  return [
    names.isEmpty ? 'Guests' : 'Guests of $names',
    summary.people == 1 ? '1 guest is coming.' : '${summary.people} guests are coming.',
    if (coming.isNotEmpty) ...['', 'Coming (${summary.attending})', ...coming],
    if (declined.isNotEmpty) ...['', 'Cannot come (${summary.declined})', ...declined],
  ].join('\n');
}
