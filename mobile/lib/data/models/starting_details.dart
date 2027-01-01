/// What a new invitation or profile starts with.
library;

import 'dates.dart';
import 'details.dart';
import 'field_plan.dart';
import 'template.dart';
import 'vocabulary.dart';

/// The first form of an occasion nobody has filled in yet. Names and families
/// are carried over from a profile of the same kind, so a couple that filled in
/// the wedding does not type them again for the sangeet.
Details startingProfile(
  Occasion occasion,
  Map<Occasion, Details> profiles, {
  Hosts? hosts,
}) {
  final own = profiles[occasion];
  if (own != null) return own;
  final blank = FieldPlan.of(occasion, hosts: hosts).blank;
  Details? related;
  for (final MapEntry(key: other, value: details) in profiles.entries) {
    if (_shareNames(other, occasion) && details.hosts == blank.hosts) {
      related = details;
      break;
    }
  }
  if (related == null) return blank;
  return blank.copyWith(
    name1: related.name1,
    name2: related.name2,
    hostSide: related.hostSide,
    family1: related.family1,
    family2: related.family2,
    hashtag: related.hashtag,
    contactName: related.contactName,
    contactPhone: related.contactPhone,
    language: related.language,
    timeZone: related.timeZone,
  );
}

bool _shareNames(Occasion a, Occasion b) =>
    _isWeddingFunction(a) && _isWeddingFunction(b);

bool _isWeddingFunction(Occasion occasion) =>
    occasion.group == OccasionGroup.wedding && occasion != Occasion.anniversary;

/// Details for [template], filled from the profile. Empty texts and an empty
/// programme take the suggestions of the template.
Details fillTemplate(TemplateSpec template, Details profile) {
  final defaults = template.defaults;
  String or(String own, String suggestion) => own.isEmpty ? suggestion : own;
  return profile.copyWith(
    blessing: or(profile.blessing, defaults.blessing),
    welcome: or(profile.welcome, defaults.welcome),
    dressCode: or(profile.dressCode, defaults.dressCode),
    nearby: or(profile.nearby, defaults.nearby),
    events: profile.events.isNotEmpty
        ? profile.events
        : [
            for (final event in defaults.events)
              EventItem(
                title: event.title,
                date: addDays(profile.date, event.dayOffset),
                time: event.time,
                venue: event.venue,
                dress: event.dress,
              ),
          ],
  );
}

/// The occasion to use when a design is opened from the gallery.
Occasion occasionFor(TemplateSpec template, [Occasion? wanted]) =>
    wanted != null && template.occasions.contains(wanted)
    ? wanted
    : template.occasions.first;
