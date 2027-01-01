/// The words of the form for each occasion. Examples use fictional names.
library;

import 'detail_field.dart';
import 'vocabulary.dart';

typedef Ask = ({String label, String hint});

class OccasionCopy {
  const OccasionCopy({
    required this.peopleTitle,
    required this.name1,
    required this.shows,
    required this.theDay,
    required this.blessingHint,
    required this.welcomeHint,
    required this.eventSuggestions,
    this.name2 = (label: '', hint: ''),
    this.hostSideLabel = 'Whose name comes first',
    this.hostSides = const ['Both', 'First name', 'Second name'],
    this.age = (label: '', hint: ''),
    this.exampleAge = 0,
    this.family1 = (label: 'Hosted by', hint: 'Sunita and Anil Mehra'),
    this.family2 = (label: '', hint: ''),
    this.story = (label: '', hint: ''),
    this.dateLabel = 'Date',
    this.suggestedTime = '18:00',
    this.venue = (label: 'Venue', hint: 'Surya Garden, Jaipur'),
    this.dressHint = 'Festive and comfortable',
    this.nearby = (
      label: 'Places nearby',
      hint: 'Hawa Mahal, Amber Fort, Johari Bazaar',
    ),
    this.filmLabel = 'Film or live stream link',
    this.hashtagHint = '#AForeverThing',
    this.photosTitle = 'Photos',
    this.eventsTitle = 'The plan',
    this.addEventLabel = 'Add to the plan',
  });

  final String peopleTitle;
  final Ask name1;
  final Ask name2;
  final String hostSideLabel;
  final List<String> hostSides;
  final Ask age;
  final int exampleAge;
  final Ask family1;
  final Ask family2;
  final Ask story;
  final String blessingHint;
  final String welcomeHint;
  final String dateLabel;

  /// Used in 'Counts down to ...'.
  final String theDay;
  final String suggestedTime;
  final Ask venue;
  final String dressHint;
  final Ask nearby;
  final String filmLabel;
  final String hashtagHint;
  final String photosTitle;
  final String eventsTitle;
  final String addEventLabel;
  final List<String> eventSuggestions;

  /// The optional fields this occasion asks for.
  final Set<DetailField> shows;
}

const _bride = (label: "Bride's name", hint: 'Ananya');
const _groom = (label: "Groom's name", hint: 'Rohan');
const _brideFamily = (
  label: "Bride's family",
  hint: 'Sunita and Rajesh Sharma',
);
const _groomFamily = (label: "Groom's family", hint: 'Neelam and Vikram Mehra');
const _sides = ['Both families', "Bride's side", "Groom's side"];
const _ourStory = (label: 'Our story', hint: 'How you met, in a few lines');

const _weddingFields = {
  DetailField.family1,
  DetailField.family2,
  DetailField.story,
  DetailField.nearby,
  DetailField.hashtag,
  DetailField.showScratch,
};
const _functionFields = {
  DetailField.family1,
  DetailField.family2,
  DetailField.hashtag,
  DetailField.showScratch,
};

OccasionCopy occasionCopy(
  Occasion occasion,
  Hosts hosts, {
  bool child = false,
}) {
  final couple = hosts == Hosts.couple;
  return switch (occasion) {
    Occasion.wedding => OccasionCopy(
      peopleTitle: couple ? 'The couple' : 'Who is getting married',
      name1: couple ? _bride : (label: 'Name', hint: 'Ananya'),
      name2: _groom,
      hostSideLabel: 'Who is inviting',
      hostSides: _sides,
      family1: couple
          ? _brideFamily
          : (label: 'Family', hint: _brideFamily.hint),
      family2: _groomFamily,
      story: _ourStory,
      blessingHint: 'With the blessings of our elders',
      welcomeHint:
          'With joyful hearts we invite you to celebrate our wedding with us.',
      dateLabel: 'Wedding date',
      theDay: 'the wedding',
      dressHint: 'Saffron, ivory and silk',
      photosTitle: 'Photos of the couple',
      eventsTitle: 'Ceremonies',
      addEventLabel: 'Add a ceremony',
      eventSuggestions: const [
        'Haldi', 'Mehendi', 'Sangeet', 'Baraat', 'Wedding ceremony', //
        'Nikah', 'Anand Karaj', 'Muhurtham', 'Reception',
      ],
      shows: _weddingFields,
    ),
    Occasion.saveTheDate => OccasionCopy(
      peopleTitle: couple ? 'The couple' : 'Who is getting married',
      name1: couple ? _bride : (label: 'Name', hint: 'Ananya'),
      name2: _groom,
      hostSideLabel: 'Who is inviting',
      hostSides: _sides,
      family1: couple
          ? _brideFamily
          : (label: 'Family', hint: _brideFamily.hint),
      family2: _groomFamily,
      story: _ourStory,
      blessingHint: 'Keep this day for us',
      welcomeHint: 'The invitation follows. Please keep the date free.',
      dateLabel: 'Wedding date',
      theDay: 'the wedding',
      venue: (label: 'City or venue', hint: 'Jaipur'),
      photosTitle: 'Photos of the couple',
      eventsTitle: 'Days to keep free',
      addEventLabel: 'Add a day',
      eventSuggestions: const ['Welcome dinner', 'Wedding', 'Reception'],
      shows: _weddingFields,
    ),
    Occasion.engagement => OccasionCopy(
      peopleTitle: couple ? 'The couple' : 'Who is getting engaged',
      name1: couple ? _bride : (label: 'Name', hint: 'Ananya'),
      name2: _groom,
      hostSideLabel: 'Who is inviting',
      hostSides: _sides,
      family1: couple
          ? _brideFamily
          : (label: 'Family', hint: _brideFamily.hint),
      family2: _groomFamily,
      story: _ourStory,
      blessingHint: 'With the blessings of our families',
      welcomeHint: 'Join us as we exchange rings and begin our journey.',
      dateLabel: 'Engagement date',
      theDay: 'the rings',
      suggestedTime: '19:00',
      dressHint: 'Pastels and soft gold',
      photosTitle: 'Photos of the couple',
      addEventLabel: 'Add a part of the evening',
      eventSuggestions: const [
        'Welcome', 'Roka', 'Ring ceremony', 'Dinner', 'Dancing', //
      ],
      shows: _weddingFields,
    ),
    Occasion.haldi => _weddingFunction(
      couple: couple,
      blessingHint: 'A little turmeric, a lot of love',
      welcomeHint: 'Come and colour us yellow.',
      theDay: 'the haldi',
      suggestedTime: '10:30',
      dressHint: 'Yellow, in clothes you do not mind staining',
      events: const ['Haldi', 'Folk songs', 'Lunch'],
    ),
    Occasion.mehendi => _weddingFunction(
      couple: couple,
      blessingHint: 'Henna, music and good company',
      welcomeHint: 'Come early, the henna takes its time.',
      theDay: 'the mehendi',
      suggestedTime: '16:00',
      dressHint: 'Green, with sleeves you can roll up',
      events: const ['Mehendi', 'Folk songs', 'Chaat and chai'],
    ),
    Occasion.sangeet => _weddingFunction(
      couple: couple,
      blessingHint: 'Two families, one dance floor',
      welcomeHint: 'Bring your dancing shoes. The families have practised.',
      theDay: 'the music',
      suggestedTime: '19:30',
      dressHint: 'Shimmer, mirror work and dancing shoes',
      events: const ['Welcome', 'Family performances', 'Dinner', 'Open floor'],
    ),
    Occasion.reception => _weddingFunction(
      couple: couple,
      blessingHint: 'Together with our families',
      welcomeHint: 'Join us for dinner as we celebrate our marriage.',
      theDay: 'the reception',
      suggestedTime: '19:30',
      dressHint: 'Formal evening wear',
      events: const ['Welcome', 'Dinner', 'Cake', 'Dancing'],
      travel: true,
    ),
    Occasion.anniversary => OccasionCopy(
      peopleTitle: couple ? 'The couple' : 'Whose anniversary',
      name1: couple
          ? (label: 'First name', hint: 'Meera')
          : (label: 'Name', hint: 'Meera and Arjun'),
      name2: (label: 'Second name', hint: 'Arjun'),
      age: (label: 'Years together', hint: '25'),
      exampleAge: 25,
      family1: (label: 'Hosted by', hint: 'Their children, Tara and Kabir'),
      story: _ourStory,
      blessingHint: 'Years of love, and counting',
      welcomeHint: 'Join us as we raise a glass to the years together.',
      theDay: 'the celebration',
      suggestedTime: '19:00',
      dressHint: 'A touch of silver',
      hashtagHint: '#TwentyFiveAndCounting',
      photosTitle: 'Photos through the years',
      eventSuggestions: const ['Welcome', 'Cake', 'Dinner', 'Dancing'],
      shows: const {
        DetailField.age,
        DetailField.family1,
        DetailField.story,
        DetailField.nearby,
        DetailField.hashtag,
        DetailField.showScratch,
      },
    ),
    Occasion.birthday => OccasionCopy(
      peopleTitle: child ? 'The birthday child' : 'The birthday person',
      name1: child
          ? (
              label: couple ? "First child's name" : "Child's name",
              hint: 'Aarav',
            )
          : (label: couple ? 'First name' : 'Name', hint: 'Nisha'),
      name2: child
          ? (label: "Second child's name", hint: 'Anvi')
          : (label: 'Second name', hint: 'Neil'),
      age: (label: 'Turning', hint: child ? '1' : '30'),
      exampleAge: child ? 1 : 30,
      family1: (
        label: child ? 'Parents' : 'Hosted by',
        hint: child ? 'Priya and Nikhil Kapoor' : 'Family and friends',
      ),
      story: (
        label: 'The story so far',
        hint: child
            ? 'First words, favourite songs, best friends'
            : 'The years in a few lines',
      ),
      blessingHint: child
          ? 'Our little star has a big day'
          : 'Another year wiser',
      welcomeHint: child
          ? 'There will be cake, games and far too many balloons.'
          : 'Good food, good music and all the people we like.',
      dateLabel: 'Party date',
      theDay: 'the party',
      suggestedTime: child ? '16:00' : '19:30',
      dressHint: child
          ? 'Bright colours and play shoes'
          : 'Something that shines',
      hashtagHint: child ? '#AaravTurnsOne' : '#NishaTurnsThirty',
      filmLabel: 'Video link',
      photosTitle: child ? 'Photos of the child' : 'Photos',
      eventSuggestions: child
          ? const ['Welcome', 'Games', 'Magic show', 'Cake', 'Snacks']
          : const ['Welcome', 'Cake', 'Dinner', 'Dancing'],
      shows: const {
        DetailField.age,
        DetailField.family1,
        DetailField.story,
        DetailField.hashtag,
        DetailField.showScratch,
      },
    ),
    Occasion.party => OccasionCopy(
      peopleTitle: couple ? 'The hosts' : 'The host',
      name1: (label: couple ? 'First host' : 'Host', hint: 'Nisha'),
      name2: (label: 'Second host', hint: 'Neil'),
      blessingHint: 'You, us and a good playlist',
      welcomeHint: 'Good music, good food and no speeches.',
      theDay: 'the party',
      suggestedTime: '20:00',
      dressHint: 'Anything you can dance in',
      hashtagHint: '#NightAtNishas',
      filmLabel: 'Video link',
      eventSuggestions: const ['Doors open', 'Dinner', 'Live music', 'Dancing'],
      shows: const {DetailField.hashtag, DetailField.showScratch},
    ),
    Occasion.garba => OccasionCopy(
      peopleTitle: 'The hosts',
      name1: (
        label: couple ? 'First host' : 'Family or group name',
        hint: couple ? 'Hetal' : 'The Patel family',
      ),
      name2: (label: 'Second host', hint: 'Jayesh'),
      family1: (label: 'With', hint: 'Hetal and Jayesh Patel'),
      blessingHint: 'Nine nights, one circle',
      welcomeHint: 'Bring your dandiya and your dancing shoes.',
      theDay: 'the first beat',
      suggestedTime: '20:00',
      dressHint: 'Chaniya choli and kediyu',
      hashtagHint: '#OneMoreRound',
      filmLabel: 'Video link',
      eventSuggestions: const ['Aarti', 'Garba', 'Dandiya', 'Snacks'],
      shows: const {
        DetailField.family1,
        DetailField.hashtag,
        DetailField.showScratch,
      },
    ),
    Occasion.babyShower => OccasionCopy(
      peopleTitle: couple ? 'The parents to be' : 'The parent to be',
      name1: couple
          ? (label: 'First parent', hint: 'Ishita')
          : (label: 'Name', hint: 'Ishita'),
      name2: (label: 'Second parent', hint: 'Dhruv'),
      family1: (label: 'Hosted by', hint: 'Both grandmothers'),
      blessingHint: 'A little one is on the way',
      welcomeHint: 'Join us for blessings, bangles and sweets.',
      theDay: 'the celebration',
      suggestedTime: '11:00',
      dressHint: 'Soft colours and comfortable shoes',
      filmLabel: 'Video link',
      eventSuggestions: const ['Blessings', 'Bangles', 'Games', 'Lunch'],
      shows: const {DetailField.family1, DetailField.showScratch},
    ),
    Occasion.naming => OccasionCopy(
      peopleTitle: couple ? 'The parents' : 'The family',
      name1: couple
          ? (label: 'First parent', hint: 'Priya')
          : (label: 'Family or baby name', hint: 'The Kapoor family'),
      name2: (label: 'Second parent', hint: 'Nikhil'),
      family1: (label: 'With love from', hint: 'Priya and Nikhil Kapoor'),
      blessingHint: 'Ten tiny fingers, one new name',
      welcomeHint: 'Join us as we share the name with you.',
      theDay: 'the naming',
      suggestedTime: '11:00',
      dressHint: 'Light and traditional',
      filmLabel: 'Video link',
      photosTitle: 'First photos',
      eventSuggestions: const ['Pooja', 'Naming', 'Blessings', 'Lunch'],
      shows: const {DetailField.family1, DetailField.showScratch},
    ),
    Occasion.housewarming => OccasionCopy(
      peopleTitle: couple ? 'The hosts' : 'The family',
      name1: couple
          ? (label: 'First host', hint: 'Sunita')
          : (label: 'Family name', hint: 'The Mehra family'),
      name2: (label: 'Second host', hint: 'Anil'),
      family1: (label: 'Hosted by', hint: 'Sunita and Anil Mehra'),
      story: (label: 'About the new home', hint: 'How you found it'),
      blessingHint: 'New doors, old friends',
      welcomeHint: 'Come and bless our home, and stay for lunch.',
      theDay: 'the open door',
      suggestedTime: '10:00',
      venue: (label: 'New address', hint: 'House 14, Lake View Road, Udaipur'),
      dressHint: 'Traditional, and shoes that slip off',
      nearby: (label: 'Landmarks nearby', hint: 'Opposite the city park'),
      filmLabel: 'Video link',
      photosTitle: 'Photos of the home',
      eventSuggestions: const ['Griha pravesh', 'Havan', 'House tour', 'Lunch'],
      shows: const {DetailField.family1, DetailField.story, DetailField.nearby},
    ),
    Occasion.pooja => OccasionCopy(
      peopleTitle: couple ? 'The hosts' : 'The family',
      name1: couple
          ? (label: 'First host', hint: 'Hetal')
          : (label: 'Family name', hint: 'The Trivedi family'),
      name2: (label: 'Second host', hint: 'Jayesh'),
      family1: (label: 'Hosted by', hint: 'Hetal and Jayesh Trivedi'),
      story: (label: 'About the pooja', hint: 'The occasion, in a few lines'),
      blessingHint: 'Join us in prayer',
      welcomeHint: 'Please join us for the pooja and stay for prasad.',
      theDay: 'the pooja',
      suggestedTime: '09:00',
      dressHint: 'Traditional and modest',
      nearby: (label: 'Landmarks nearby', hint: 'Behind the old clock tower'),
      filmLabel: 'Live stream link',
      eventsTitle: 'Order of the day',
      eventSuggestions: const ['Sthapana', 'Pooja', 'Aarti', 'Prasad'],
      shows: const {DetailField.family1, DetailField.story, DetailField.nearby},
    ),
  };
}

OccasionCopy _weddingFunction({
  required bool couple,
  required String blessingHint,
  required String welcomeHint,
  required String theDay,
  required String suggestedTime,
  required String dressHint,
  required List<String> events,
  bool travel = false,
}) => OccasionCopy(
  peopleTitle: couple ? 'The couple' : 'Who it is for',
  name1: couple ? _bride : (label: 'Name', hint: 'Ananya'),
  name2: _groom,
  hostSideLabel: 'Who is inviting',
  hostSides: _sides,
  family1: couple ? _brideFamily : (label: 'Family', hint: _brideFamily.hint),
  family2: _groomFamily,
  blessingHint: blessingHint,
  welcomeHint: welcomeHint,
  theDay: theDay,
  suggestedTime: suggestedTime,
  dressHint: dressHint,
  photosTitle: 'Photos of the couple',
  eventSuggestions: events,
  shows: travel ? {..._functionFields, DetailField.nearby} : _functionFields,
);

const _ones = [
  '', 'one', 'two', 'three', 'four', 'five', 'six', //
  'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve',
];
const _tens = {
  20: 'twenty',
  30: 'thirty',
  40: 'forty',
  50: 'fifty',
  60: 'sixty',
  70: 'seventy',
  80: 'eighty',
  90: 'ninety',
};

/// The English line under the names when the host has not written one. The same
/// words as the page engine.
String defaultHeadline(Occasion occasion, {int age = 0}) {
  if (age > 0 && occasion == Occasion.birthday) {
    return 'is turning ${age < _ones.length ? _ones[age] : _tens[age] ?? age}';
  }
  if (age > 0 && occasion == Occasion.anniversary) {
    return age == 1 ? 'One year together' : '$age years together';
  }
  return switch (occasion) {
    Occasion.wedding || Occasion.saveTheDate => 'are getting married',
    Occasion.engagement => 'are getting engaged',
    Occasion.haldi => 'Haldi ceremony',
    Occasion.mehendi => 'Mehendi celebration',
    Occasion.sangeet => 'Sangeet night',
    Occasion.reception => 'Wedding reception',
    Occasion.anniversary => 'Wedding anniversary',
    Occasion.birthday => 'Birthday celebration',
    Occasion.party => 'You are invited',
    Occasion.garba => 'Garba night',
    Occasion.babyShower => 'Baby shower',
    Occasion.naming => 'Naming ceremony',
    Occasion.housewarming => 'Housewarming',
    Occasion.pooja => 'Pooja',
  };
}
