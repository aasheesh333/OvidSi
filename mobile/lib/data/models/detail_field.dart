import 'details.dart';
import 'vocabulary.dart';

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
  photos,
  events,
  link,
}

/// Every control of the form. [maxLength] is 0 where it has no meaning.
enum DetailField {
  slug(FieldKind.link, 48),
  name1(FieldKind.text, DetailLimits.name),
  name2(FieldKind.text, DetailLimits.name),
  hostSide(FieldKind.choice),
  age(FieldKind.number, 3),
  headline(FieldKind.text, DetailLimits.headline),
  family1(FieldKind.text, DetailLimits.family),
  family2(FieldKind.text, DetailLimits.family),
  blessing(FieldKind.multiline, DetailLimits.blessing),
  welcome(FieldKind.multiline, DetailLimits.welcome),
  story(FieldKind.multiline, DetailLimits.story),
  date(FieldKind.date),
  time(FieldKind.time),
  venueName(FieldKind.text, DetailLimits.venueName),
  venueQuery(FieldKind.text, DetailLimits.venueQuery),
  reveal(FieldKind.choice),
  language(FieldKind.choice),
  dressCode(FieldKind.multiline, DetailLimits.dressCode),
  nearby(FieldKind.text, DetailLimits.nearby),
  film(FieldKind.url, DetailLimits.film),
  hashtag(FieldKind.text, DetailLimits.hashtag),
  contactName(FieldKind.text, DetailLimits.contactName),
  contactPhone(FieldKind.phone, DetailLimits.contactPhone),
  photos(FieldKind.photos),
  events(FieldKind.events),
  showCountdown(FieldKind.toggle),
  showScratch(FieldKind.toggle),
  showRsvp(FieldKind.toggle),
  showGallery(FieldKind.toggle),
  showStory(FieldKind.toggle),
  showNearby(FieldKind.toggle);

  const DetailField(this.kind, [this.maxLength = 0]);

  final FieldKind kind;
  final int maxLength;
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
