/// The shared vocabulary (contract section 3). Ids are written out because
/// enum names may change in an obfuscated build. Icons are Lucide names.
library;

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

enum OccasionGroup implements Term {
  wedding('wedding', 'Wedding', 'heart'),
  birthday('birthday', 'Birthday', 'cake'),
  party('party', 'Party', 'party-popper'),
  baby('baby', 'Baby', 'baby'),
  home('home', 'Home and pooja', 'house');

  const OccasionGroup(this.id, this.label, this.icon);

  @override
  final String id;
  @override
  final String label;
  final String icon;

  List<Occasion> get occasions => [
    for (final occasion in Occasion.values)
      if (occasion.group == this) occasion,
  ];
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

enum Occasion implements Term {
  wedding('wedding', 'Wedding', OccasionGroup.wedding, Hosts.couple, 'heart'),
  saveTheDate(
    'savethedate',
    'Save the date',
    OccasionGroup.wedding,
    Hosts.couple,
    'calendar-heart',
  ),
  engagement(
    'engagement',
    'Engagement',
    OccasionGroup.wedding,
    Hosts.couple,
    'gem',
  ),
  haldi('haldi', 'Haldi', OccasionGroup.wedding, Hosts.couple, 'sun'),
  mehendi('mehendi', 'Mehendi', OccasionGroup.wedding, Hosts.couple, 'hand'),
  sangeet('sangeet', 'Sangeet', OccasionGroup.wedding, Hosts.couple, 'music'),
  reception(
    'reception',
    'Reception',
    OccasionGroup.wedding,
    Hosts.couple,
    'wine',
  ),
  anniversary(
    'anniversary',
    'Anniversary',
    OccasionGroup.wedding,
    Hosts.couple,
    'infinity',
  ),
  birthday(
    'birthday',
    'Birthday',
    OccasionGroup.birthday,
    Hosts.single,
    'cake',
  ),
  party('party', 'Party', OccasionGroup.party, Hosts.single, 'party-popper'),
  garba('garba', 'Garba night', OccasionGroup.party, Hosts.single, 'drum'),
  babyShower(
    'babyshower',
    'Baby shower',
    OccasionGroup.baby,
    Hosts.couple,
    'baby',
  ),
  naming(
    'naming',
    'Naming ceremony',
    OccasionGroup.baby,
    Hosts.single,
    'sparkles',
  ),
  housewarming(
    'housewarming',
    'Housewarming',
    OccasionGroup.home,
    Hosts.single,
    'house',
  ),
  pooja('pooja', 'Pooja', OccasionGroup.home, Hosts.single, 'flame');

  const Occasion(this.id, this.label, this.group, this.hosts, this.icon);

  @override
  final String id;
  @override
  final String label;
  final OccasionGroup group;

  /// How many names this occasion usually has.
  final Hosts hosts;
  final String icon;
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
