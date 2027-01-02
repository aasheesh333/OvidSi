/// Reads the documents written by the old Android app (weddings only).
/// Mirrors web/engine/legacy.js.
library;

import 'dates.dart';

const _detailKeys = [
  'brideName',
  'groomName',
  'weddingDateLabel',
  'weddingDateMillis',
  'primaryVenueName',
];

/// Fields only the old app wrote. They are removed when such an invitation is
/// saved again.
const legacyInvitationKeys = [
  ..._detailKeys,
  'templateTier',
  'familyBlessing',
  'openingStyle',
  'primaryVenueMapQuery',
  'welcomeMessage',
  'wardrobeGuide',
  'nearbyPlaces',
  'videoLink',
  'coverPhotoUri',
  'showCountdown',
  'showScratchDate',
  'showRsvpSection',
];

bool isLegacyDetails(Map<String, Object?> raw) =>
    raw['schema'] != 2 &&
    !raw.containsKey('name1') &&
    _detailKeys.any(raw.containsKey);

// The old app joined lists with bullets.
String _commaList(Object? value) => (value ?? '')
    .toString()
    .split(RegExp(r'\s*[•|]\s*'))
    .where((part) => part.isNotEmpty)
    .join(', ');

String _bulletLines(Object? value) => (value ?? '')
    .toString()
    .split(RegExp(r'\s*•\s*'))
    .where((part) => part.isNotEmpty)
    .join('\n');

const _hostSide = {'bride': 'first', 'groom': 'second', 'both': 'both'};

Map<String, Object?> fromLegacyDetails(Map<String, Object?> raw) {
  final label = parseDateLabel(raw['weddingDateLabel']);
  final millis = raw['weddingDateMillis'];
  final date = label.isNotEmpty
      ? label
      // Past this number there is no calendar day.
      : millis is num && millis > 0 && millis < 8e15
      ? indianDay(millis.toInt())
      : '';
  final events = [
    for (final event in raw['events'] is List ? raw['events']! as List : [])
      if (event is Map)
        {
          'title': event['title'],
          'date': parseDateLabel(event['dateLabel']),
          'time': parseTimeLabel(event['timeLabel']),
          'venue': event['venue'],
          'dress': event['dressCode'],
          'query': event['mapQuery'],
        },
  ];
  // The old form never asked for the hour of the wedding; its last function
  // that day is the wedding itself.
  final sameDay = events.where((e) => e['date'] == date && e['time'] != '');
  return {
    'occasion': 'wedding',
    'hosts': 'couple',
    'name1': raw['brideName'],
    'name2': raw['groomName'],
    'hostSide': _hostSide[raw['hostSide']],
    'blessing': raw['familyBlessing'],
    'welcome': raw['welcomeMessage'],
    'date': date,
    'time': sameDay.isEmpty ? '' : sameDay.last['time'],
    'venueName': raw['primaryVenueName'],
    'venueQuery': raw['primaryVenueMapQuery'],
    'dressCode': _bulletLines(raw['wardrobeGuide']),
    'nearby': _commaList(raw['nearbyPlaces']),
    'film': raw['videoLink'],
    'reveal': raw['openingStyle'],
    'modules': {
      'countdown': raw['showCountdown'],
      'scratch': raw['showScratchDate'],
      'rsvp': raw['showRsvpSection'],
    },
    'events': events,
  };
}
