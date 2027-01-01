import 'package:flutter/foundation.dart';

import 'dates.dart';
import 'details_legacy.dart';
import 'text.dart';
import 'vocabulary.dart';

abstract final class DetailLimits {
  static const name = 60;
  static const headline = 80;
  static const family = 120;
  static const blessing = 220;
  static const welcome = 500;
  static const story = 800;
  static const venueName = 140;
  static const venueQuery = 250;
  static const dressCode = 300;
  static const nearby = 300;
  static const film = 300;
  static const hashtag = 40;
  static const contactName = 60;
  static const contactPhone = 20;
  static const photos = 6;
  static const events = 12;
  static const eventTitle = 80;
  static const eventVenue = 120;
  static const eventDress = 60;
  static const eventQuery = 200;
  static const age = 120;
}

/// One function or programme item of a celebration.
@immutable
class EventItem {
  const EventItem({
    this.title = '',
    this.date = '',
    this.time = '',
    this.venue = '',
    this.dress = '',
    this.query = '',
  });

  factory EventItem.fromMap(Object? raw) {
    final map = raw is Map ? raw : const {};
    return EventItem(
      title: cleanText(map['title'], DetailLimits.eventTitle),
      date: isDate(map['date']) ? map['date'] as String : '',
      time: isTime(map['time']) ? map['time'] as String : '',
      venue: cleanText(map['venue'], DetailLimits.eventVenue),
      dress: cleanText(map['dress'], DetailLimits.eventDress),
      query: cleanText(map['query'], DetailLimits.eventQuery),
    );
  }

  final String title;

  /// 'YYYY-MM-DD' or ''.
  final String date;

  /// 'HH:MM' (24 hours) or ''.
  final String time;
  final String venue;
  final String dress;

  /// What is searched on the map; '' uses the venue.
  final String query;

  Map<String, Object> toMap() => {
    'title': title,
    'date': date,
    'time': time,
    'venue': venue,
    'dress': dress,
    'query': query,
  };

  EventItem copyWith({
    String? title,
    String? date,
    String? time,
    String? venue,
    String? dress,
    String? query,
  }) => EventItem(
    title: title ?? this.title,
    date: date ?? this.date,
    time: time ?? this.time,
    venue: venue ?? this.venue,
    dress: dress ?? this.dress,
    query: query ?? this.query,
  );

  @override
  bool operator ==(Object other) =>
      other is EventItem &&
      other.title == title &&
      other.date == date &&
      other.time == time &&
      other.venue == venue &&
      other.dress == dress &&
      other.query == query;

  @override
  int get hashCode => Object.hash(title, date, time, venue, dress, query);
}

/// Which optional parts the page shows.
@immutable
class Modules {
  const Modules({
    this.countdown = true,
    this.scratch = true,
    this.rsvp = true,
    this.gallery = true,
    this.story = true,
    this.nearby = true,
  });

  /// A part is on unless it was switched off.
  factory Modules.fromMap(Object? raw) {
    final map = raw is Map ? raw : const {};
    bool on(String key) => map[key] != false;
    return Modules(
      countdown: on('countdown'),
      scratch: on('scratch'),
      rsvp: on('rsvp'),
      gallery: on('gallery'),
      story: on('story'),
      nearby: on('nearby'),
    );
  }

  final bool countdown;
  final bool scratch;
  final bool rsvp;
  final bool gallery;
  final bool story;
  final bool nearby;

  Map<String, Object> toMap() => {
    'countdown': countdown,
    'scratch': scratch,
    'rsvp': rsvp,
    'gallery': gallery,
    'story': story,
    'nearby': nearby,
  };

  Modules copyWith({
    bool? countdown,
    bool? scratch,
    bool? rsvp,
    bool? gallery,
    bool? story,
    bool? nearby,
  }) => Modules(
    countdown: countdown ?? this.countdown,
    scratch: scratch ?? this.scratch,
    rsvp: rsvp ?? this.rsvp,
    gallery: gallery ?? this.gallery,
    story: story ?? this.story,
    nearby: nearby ?? this.nearby,
  );

  @override
  bool operator ==(Object other) =>
      other is Modules && mapEquals(other.toMap(), toMap());

  @override
  int get hashCode =>
      Object.hash(countdown, scratch, rsvp, gallery, story, nearby);
}

/// Everything a person tells us about a celebration (contract section 4). The
/// same shape is the fill-once profile, the invitation and the live page.
///
/// A value may hold unfinished typing; [Details.fromFirestore] and
/// [toFirestore] clean it exactly as the page engine does.
@immutable
class Details {
  Details({
    this.occasion = Occasion.wedding,
    Hosts? hosts,
    this.name1 = '',
    this.name2 = '',
    this.hostSide = HostSide.both,
    this.age = 0,
    this.headline = '',
    this.family1 = '',
    this.family2 = '',
    this.blessing = '',
    this.welcome = '',
    this.story = '',
    this.date = '',
    this.time = '',
    this.timeZone = defaultTimeZone,
    this.venueName = '',
    this.venueQuery = '',
    this.dressCode = '',
    this.nearby = '',
    this.film = '',
    this.hashtag = '',
    this.contactName = '',
    this.contactPhone = '',
    List<String> photos = const [],
    this.cover = '',
    this.language = InviteLanguage.english,
    this.reveal,
    this.modules = const Modules(),
    List<EventItem> events = const [],
  }) : hosts = hosts ?? occasion.hosts,
       photos = List.unmodifiable(photos),
       events = List.unmodifiable(events);

  /// Accepts schema 2 and documents of the old app. Never throws; unknown
  /// fields are dropped.
  factory Details.fromFirestore(Map<String, Object?>? raw) {
    final given = raw ?? const <String, Object?>{};
    final map = isLegacyDetails(given) ? fromLegacyDetails(given) : given;
    final occasion =
        termOf(Occasion.values, map['occasion']) ?? Occasion.wedding;
    final hosts = termOf(Hosts.values, map['hosts']) ?? occasion.hosts;
    final age = switch (map['age']) {
      final num n when n.isFinite => n.toInt(),
      final String s => (num.tryParse(s.trim()) ?? 0).toInt(),
      _ => 0,
    };
    String text(String key, int max, {bool lines = false}) =>
        cleanText(map[key], max, lines: lines);
    return Details(
      occasion: occasion,
      hosts: hosts,
      name1: text('name1', DetailLimits.name),
      name2: hosts == Hosts.couple ? text('name2', DetailLimits.name) : '',
      hostSide: termOf(HostSide.values, map['hostSide']) ?? HostSide.both,
      age: age > 0 && age <= DetailLimits.age ? age : 0,
      headline: text('headline', DetailLimits.headline),
      family1: text('family1', DetailLimits.family),
      family2: text('family2', DetailLimits.family),
      blessing: text('blessing', DetailLimits.blessing, lines: true),
      welcome: text('welcome', DetailLimits.welcome, lines: true),
      story: text('story', DetailLimits.story, lines: true),
      date: isDate(map['date']) ? map['date']! as String : '',
      time: isTime(map['time']) ? map['time']! as String : '',
      timeZone: isTimeZone(map['tz']) ? map['tz']! as String : defaultTimeZone,
      venueName: text('venueName', DetailLimits.venueName),
      venueQuery: text('venueQuery', DetailLimits.venueQuery),
      dressCode: text('dressCode', DetailLimits.dressCode, lines: true),
      nearby: text('nearby', DetailLimits.nearby),
      film: httpsUrl(map['film'], DetailLimits.film),
      hashtag: cleanHashtag(map['hashtag'], DetailLimits.hashtag),
      contactName: text('contactName', DetailLimits.contactName),
      contactPhone: cleanPhone(map['contactPhone'], DetailLimits.contactPhone),
      photos: _list(map['photos'])
          .map(_photoId)
          .where((id) => id.isNotEmpty)
          .toSet()
          .take(DetailLimits.photos)
          .toList(),
      cover: _photoId(map['cover']),
      language:
          termOf(InviteLanguage.values, map['language']) ??
          InviteLanguage.english,
      reveal: termOf(Reveal.values, map['reveal']),
      modules: Modules.fromMap(map['modules']),
      events: _list(map['events'])
          .take(DetailLimits.events)
          .map(EventItem.fromMap)
          .where((event) => event.title.isNotEmpty)
          .toList(),
    );
  }

  static const schema = 2;

  final Occasion occasion;
  final Hosts hosts;
  final String name1;
  final String name2;
  final HostSide hostSide;

  /// 0 means not shown. The years of an anniversary are kept here too.
  final int age;
  final String headline;
  final String family1;
  final String family2;
  final String blessing;
  final String welcome;
  final String story;
  final String date;
  final String time;
  final String timeZone;
  final String venueName;
  final String venueQuery;
  final String dressCode;
  final String nearby;
  final String film;
  final String hashtag;
  final String contactName;
  final String contactPhone;
  final List<String> photos;
  final String cover;
  final InviteLanguage language;

  /// null uses the entrance of the template.
  final Reveal? reveal;
  final Modules modules;
  final List<EventItem> events;

  /// The first name or names are filled in, so this can be stored.
  bool get canBeSaved => name1.trim().isNotEmpty;

  /// The names in the order the hosts chose, for example 'Ananya & Rohan'.
  String get displayNames {
    final first = name1.trim();
    final second = hosts == Hosts.couple ? name2.trim() : '';
    final ordered = hostSide == HostSide.second
        ? [second, first]
        : [first, second];
    return ordered.where((name) => name.isNotEmpty).join(' & ');
  }

  Map<String, Object> _toMap() => {
    'schema': schema,
    'occasion': occasion.id,
    'hosts': hosts.id,
    'name1': name1,
    'name2': name2,
    'hostSide': hostSide.id,
    'age': age,
    'headline': headline,
    'family1': family1,
    'family2': family2,
    'blessing': blessing,
    'welcome': welcome,
    'story': story,
    'date': date,
    'time': time,
    'tz': timeZone,
    'venueName': venueName,
    'venueQuery': venueQuery,
    'dressCode': dressCode,
    'nearby': nearby,
    'film': film,
    'hashtag': hashtag,
    'contactName': contactName,
    'contactPhone': contactPhone,
    'photos': photos,
    'cover': cover,
    'language': language.id,
    'reveal': reveal?.id ?? '',
    'modules': modules.toMap(),
    'events': [for (final event in events) event.toMap()],
  };

  /// The same details with every field cleaned and cut to its limit.
  Details normalized() => Details.fromFirestore(_toMap());

  /// The cleaned map, without timestamps. Also the payload of the preview.
  Map<String, Object> toFirestore() => normalized()._toMap();

  Details copyWith({
    Occasion? occasion,
    Hosts? hosts,
    String? name1,
    String? name2,
    HostSide? hostSide,
    int? age,
    String? headline,
    String? family1,
    String? family2,
    String? blessing,
    String? welcome,
    String? story,
    String? date,
    String? time,
    String? timeZone,
    String? venueName,
    String? venueQuery,
    String? dressCode,
    String? nearby,
    String? film,
    String? hashtag,
    String? contactName,
    String? contactPhone,
    List<String>? photos,
    String? cover,
    InviteLanguage? language,
    ValueGetter<Reveal?>? reveal,
    Modules? modules,
    List<EventItem>? events,
  }) => Details(
    occasion: occasion ?? this.occasion,
    hosts: hosts ?? this.hosts,
    name1: name1 ?? this.name1,
    name2: name2 ?? this.name2,
    hostSide: hostSide ?? this.hostSide,
    age: age ?? this.age,
    headline: headline ?? this.headline,
    family1: family1 ?? this.family1,
    family2: family2 ?? this.family2,
    blessing: blessing ?? this.blessing,
    welcome: welcome ?? this.welcome,
    story: story ?? this.story,
    date: date ?? this.date,
    time: time ?? this.time,
    timeZone: timeZone ?? this.timeZone,
    venueName: venueName ?? this.venueName,
    venueQuery: venueQuery ?? this.venueQuery,
    dressCode: dressCode ?? this.dressCode,
    nearby: nearby ?? this.nearby,
    film: film ?? this.film,
    hashtag: hashtag ?? this.hashtag,
    contactName: contactName ?? this.contactName,
    contactPhone: contactPhone ?? this.contactPhone,
    photos: photos ?? this.photos,
    cover: cover ?? this.cover,
    language: language ?? this.language,
    reveal: reveal == null ? this.reveal : reveal(),
    modules: modules ?? this.modules,
    events: events ?? this.events,
  );

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is Details &&
          other.modules == modules &&
          listEquals(other.events, events) &&
          listEquals(other.photos, photos) &&
          listEquals(other._scalars, _scalars);

  @override
  int get hashCode => Object.hash(
    Object.hashAll(_scalars),
    modules,
    Object.hashAll(photos),
    Object.hashAll(events),
  );

  List<Object?> get _scalars => [
    occasion, hosts, name1, name2, hostSide, age, headline, family1, family2, //
    blessing, welcome, story, date, time, timeZone, venueName, venueQuery,
    dressCode, nearby, film, hashtag, contactName, contactPhone, cover,
    language, reveal,
  ];

  static List<Object?> _list(Object? value) => value is List ? value : const [];

  static final _photoPattern = RegExp(r'^[A-Za-z0-9_-]{1,128}$');
  static String _photoId(Object? value) =>
      value is String && _photoPattern.hasMatch(value) ? value : '';
}
