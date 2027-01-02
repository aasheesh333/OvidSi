import 'package:flutter/foundation.dart';

import 'details.dart';
import 'vocabulary.dart';

/// How a field is drawn.
enum FieldKind {
  text,
  multiline,
  number,
  date,
  time,
  url,
  phone,
  toggle,
  choice,

  /// One of the photos, such as the cover.
  photo,
  photos,
  events,
  link,
}

/// The kind for a type of the registry. A type this version of the app does
/// not know is asked as text (contract section 11.5).
FieldKind fieldKindOf(String type) => switch (type) {
  'longtext' => FieldKind.multiline,
  'number' => FieldKind.number,
  'date' => FieldKind.date,
  'time' => FieldKind.time,
  'url' => FieldKind.url,
  'phone' => FieldKind.phone,
  'toggle' => FieldKind.toggle,
  'choice' => FieldKind.choice,
  'photo' => FieldKind.photo,
  'photos' => FieldKind.photos,
  'events' => FieldKind.events,
  _ => FieldKind.text,
};

@immutable
class FieldChoice {
  const FieldChoice(this.value, this.label, [this.icon]);

  /// Goes to [DetailsByField.withText].
  final String value;
  final String label;
  final String? icon;
}

/// Where the details keep each field of the registry. Which fields a form
/// asks, in which words and with which limits, says the registry alone.
///
/// Two are the app's own: [slug] is the page link, which belongs to the
/// invitation, and [extra] stands for a question only one design asks, whose
/// name is in its `FieldSpec` or `DetailProblem`.
enum DetailField {
  slug('slug'),
  name1('name1'),
  name2('name2'),
  hostSide('hostSide'),
  age('age'),
  headline('headline'),
  family1('family1'),
  family2('family2'),
  blessing('blessing'),
  welcome('welcome'),
  story('story'),
  date('date'),
  time('time'),
  venueName('venueName'),
  venueQuery('venueQuery'),
  reveal('reveal'),
  language('language'),
  dressCode('dressCode'),
  nearby('nearby'),
  film('film'),
  hashtag('hashtag'),
  contactName('contactName'),
  contactPhone('contactPhone'),
  photos('photos'),
  cover('cover'),
  events('events'),
  showCountdown('showCountdown'),
  showScratch('showScratch'),
  showRsvp('showRsvp'),
  showGallery('showGallery'),
  showStory('showStory'),
  showNearby('showNearby'),
  extra('extra');

  const DetailField(this.id);

  /// The id of the field in the registry.
  final String id;

  /// The field the registry calls [id], or null when the details have no
  /// place for it.
  static DetailField? of(String id) {
    for (final field in values) {
      if (field.id == id && field != slug && field != extra) return field;
    }
    return null;
  }
}

/// Reading and changing details by field, so a form can be drawn from its plan.
extension DetailsByField on Details {
  /// The value of a field that is typed or picked as text; '' for the others.
  String text(DetailField field) => switch (field) {
    DetailField.name1 => name1,
    DetailField.name2 => name2,
    DetailField.age => age == 0 ? '' : '$age',
    DetailField.headline => headline,
    DetailField.family1 => family1,
    DetailField.family2 => family2,
    DetailField.blessing => blessing,
    DetailField.welcome => welcome,
    DetailField.story => story,
    DetailField.date => date,
    DetailField.time => time,
    DetailField.venueName => venueName,
    DetailField.venueQuery => venueQuery,
    DetailField.dressCode => dressCode,
    DetailField.nearby => nearby,
    DetailField.film => film,
    DetailField.hashtag => hashtag,
    DetailField.contactName => contactName,
    DetailField.contactPhone => contactPhone,
    DetailField.hostSide => hostSide.id,
    DetailField.language => language.id,
    DetailField.reveal => reveal?.id ?? '',
    DetailField.cover => cover,
    _ => '',
  };

  /// A copy with a typed, picked or chosen value. Unknown choices and fields
  /// without text leave the details as they are.
  Details withText(DetailField field, String value) => switch (field) {
    DetailField.name1 => copyWith(name1: value),
    DetailField.name2 => copyWith(name2: value),
    DetailField.age => copyWith(age: int.tryParse(value.trim()) ?? 0),
    DetailField.headline => copyWith(headline: value),
    DetailField.family1 => copyWith(family1: value),
    DetailField.family2 => copyWith(family2: value),
    DetailField.blessing => copyWith(blessing: value),
    DetailField.welcome => copyWith(welcome: value),
    DetailField.story => copyWith(story: value),
    DetailField.date => copyWith(date: value),
    DetailField.time => copyWith(time: value),
    DetailField.venueName => copyWith(venueName: value),
    DetailField.venueQuery => copyWith(venueQuery: value),
    DetailField.dressCode => copyWith(dressCode: value),
    DetailField.nearby => copyWith(nearby: value),
    DetailField.film => copyWith(film: value),
    DetailField.hashtag => copyWith(hashtag: value),
    DetailField.contactName => copyWith(contactName: value),
    DetailField.contactPhone => copyWith(contactPhone: value),
    DetailField.hostSide => copyWith(hostSide: termOf(HostSide.values, value)),
    DetailField.language => copyWith(
      language: termOf(InviteLanguage.values, value),
    ),
    DetailField.reveal => copyWith(reveal: () => termOf(Reveal.values, value)),
    DetailField.cover => copyWith(cover: value),
    _ => this,
  };

  bool isOn(DetailField field) => switch (field) {
    DetailField.showCountdown => modules.countdown,
    DetailField.showScratch => modules.scratch,
    DetailField.showRsvp => modules.rsvp,
    DetailField.showGallery => modules.gallery,
    DetailField.showStory => modules.story,
    DetailField.showNearby => modules.nearby,
    _ => false,
  };

  Details withToggle(DetailField field, bool on) => copyWith(
    modules: switch (field) {
      DetailField.showCountdown => modules.copyWith(countdown: on),
      DetailField.showScratch => modules.copyWith(scratch: on),
      DetailField.showRsvp => modules.copyWith(rsvp: on),
      DetailField.showGallery => modules.copyWith(gallery: on),
      DetailField.showStory => modules.copyWith(story: on),
      DetailField.showNearby => modules.copyWith(nearby: on),
      _ => modules,
    },
  );
}
