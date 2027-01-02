/// The shared vocabulary (contract section 3). Ids are written out because
/// enum names may change in an obfuscated build. Icons are Lucide names.
///
/// Categories and their groups are no fixed list: they come from the registry,
/// which the server can add to.
library;

import 'package:flutter/foundation.dart';

import 'registry.dart';

abstract interface class Term {
  String get id;
  String get label;
}

/// The term with this id, or null.
T? termOf<T extends Term>(List<T> values, Object? id) {
  for (final value in values) {
    if (value.id == id) return value;
  }
  return null;
}

/// A tab of the gallery: a group of categories. Which groups there are, and in
/// which words, says the registry.
@immutable
class OccasionGroup implements Term {
  const OccasionGroup(this.id);

  /// Where the usual invitation is found.
  static const wedding = OccasionGroup('wedding');

  /// Where a category goes whose group this app does not know.
  static const other = OccasionGroup(Registry.otherGroup);

  /// Every group in the order of the gallery.
  static List<OccasionGroup> get values => [
    for (final group in Registry.current.groups) OccasionGroup(group.id),
  ];

  @override
  final String id;

  CategoryGroup get _known => Registry.current.group(id);

  @override
  String get label => _known.label;
  String get icon => _known.icon;

  List<Occasion> get occasions => [
    for (final category in _known.categories) Occasion(category),
  ];

  @override
  bool operator ==(Object other) => other is OccasionGroup && other.id == id;

  @override
  int get hashCode => id.hashCode;

  @override
  String toString() => 'OccasionGroup($id)';
}

enum Hosts implements Term {
  couple('couple', 'Two names'),
  single('single', 'One name');

  const Hosts(this.id, this.label);

  @override
  final String id;
  @override
  final String label;
}

enum HostSide implements Term {
  both('both', 'Both families'),
  first('first', 'First family'),
  second('second', 'Second family');

  const HostSide(this.id, this.label);

  @override
  final String id;
  @override
  final String label;
}

/// A kind of celebration, the contract's "occasion", named by the id of its
/// category. Its words, its group and its form come from the registry, so one
/// that was made in the admin panel works like a built-in one. An id nobody
/// knows stays as it is and is treated as a general invitation.
@immutable
class Occasion implements Term {
  const Occasion(this.id);

  /// What a missing category reads as.
  static const wedding = Occasion(Registry.usualId);

  /// For anything without a category of its own.
  static const invitation = Occasion(Registry.generalId);

  /// Two built-in categories by name, for the demo and for tests.
  static const birthday = Occasion('birthday');
  static const anniversary = Occasion('anniversary');

  /// Every category in the order of the gallery.
  static List<Occasion> get values => [
    for (final category in Registry.current.categories) Occasion(category.id),
  ];

  /// The occasion a stored document names: a wedding when it names none, a
  /// general invitation when the name cannot be an id.
  static Occasion read(Object? id) => id is! String || id.isEmpty
      ? wedding
      : Registry.isCategoryId(id)
      ? Occasion(id)
      : invitation;

  @override
  final String id;

  CategorySpec get _category => Registry.current.category(id);

  /// Whether the app has a category of this id, built in or from the server.
  bool get isKnown => Registry.current.has(id);

  @override
  String get label => _category.label;
  String get icon => _category.icon;

  /// A category whose group this app does not know stands under "other".
  OccasionGroup get group =>
      OccasionGroup(Registry.current.groupOf(id).id);

  /// How many names this occasion usually has.
  Hosts get hosts => _category.hosts.first;

  /// Every number of names it can have, the usual one first.
  List<Hosts> get shapes => _category.hosts;

  @override
  bool operator ==(Object other) => other is Occasion && other.id == id;

  @override
  int get hashCode => id.hashCode;

  @override
  String toString() => 'Occasion($id)';
}

enum TemplateStyle implements Term {
  temple('temple', 'Temple'),
  palace('palace', 'Palace'),
  nikah('nikah', 'Nikah'),
  sikh('sikh', 'Sikh'),
  south('south', 'South Indian'),
  textile('textile', 'Textile'),
  floral('floral', 'Floral'),
  modern('modern', 'Modern'),
  destination('destination', 'Destination'),
  kids('kids', 'Kids'),
  glam('glam', 'Glam'),
  festive('festive', 'Festive');

  const TemplateStyle(this.id, this.label);

  @override
  final String id;
  @override
  final String label;
}

enum Reveal implements Term {
  doors('doors', 'Royal doors', 'door-open'),
  arch('arch', 'Temple arch', 'landmark'),
  envelope('envelope', 'Wax seal', 'mail-open'),
  curtain('curtain', 'Velvet curtain', 'theater'),
  lotus('lotus', 'Lotus bloom', 'flower-2'),
  jharokha('jharokha', 'Jharokha window', 'app-window'),
  diya('diya', 'Diya lighting', 'flame'),
  scroll('scroll', 'Royal scroll', 'scroll-text');

  const Reveal(this.id, this.label, this.icon);

  @override
  final String id;
  @override
  final String label;
  final String icon;
}

enum Ambient implements Term {
  petals('petals', 'Rose petals', 'flower'),
  marigold('marigold', 'Marigold', 'flower-2'),
  goldDust('gold_dust', 'Gold dust', 'sparkles'),
  starlight('starlight', 'Starlight', 'star'),
  fireflies('fireflies', 'Fireflies', 'lightbulb'),
  snow('snow', 'Snow', 'snowflake'),
  confetti('confetti', 'Confetti', 'party-popper'),
  bubbles('bubbles', 'Bubbles', 'circle'),
  none('none', 'None', 'ban');

  const Ambient(this.id, this.label, this.icon);

  @override
  final String id;
  @override
  final String label;
  final String icon;
}

enum Tier implements Term {
  free('free', 'Free'),
  pro('pro', 'Pro');

  const Tier(this.id, this.label);

  @override
  final String id;
  @override
  final String label;
}

enum InviteLanguage implements Term {
  english('en', 'English'),
  hindi('hi', 'हिन्दी');

  const InviteLanguage(this.id, this.label);

  @override
  final String id;
  @override
  final String label;
}
