import 'dart:async';

import 'package:flutter/painting.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/misc.dart' show Override;
import 'package:flutter_test/flutter_test.dart';
import 'package:ovidsi/core/core.dart' show GlassToast;
import 'package:ovidsi/data/data.dart' hide TemplateFonts;
import 'package:ovidsi/data/demo/demo_backend.dart';

import '../support.dart';

/// What the app handed to the phone: texts for the share sheet, web pages to open, and what it copied.
class Outside {
  final shared = <Map<Object?, Object?>>[];
  final opened = <String>[];
  String? copied;
}

/// Stands in for the share sheet, the browser and the clipboard, and remembers what they were given.
Outside watchOutside(WidgetTester t) {
  final outside = Outside();
  final phone = t.binding.defaultBinaryMessenger;
  const share = MethodChannel('dev.fluttercommunity.plus/share');
  const browser = MethodChannel('plugins.flutter.io/url_launcher');
  phone.setMockMethodCallHandler(share, (call) async {
    outside.shared.add(call.arguments as Map<Object?, Object?>);
    return 'sent';
  });
  phone.setMockMethodCallHandler(browser, (call) async {
    if (call.method == 'launch') outside.opened.add((call.arguments as Map<Object?, Object?>)['url']! as String);
    return true;
  });
  phone.setMockMethodCallHandler(SystemChannels.platform, (call) async {
    if (call.method == 'Clipboard.setData') outside.copied = (call.arguments as Map<Object?, Object?>)['text'] as String?;
    return null;
  });
  addTearDown(() {
    phone.setMockMethodCallHandler(share, null);
    phone.setMockMethodCallHandler(browser, null);
    phone.setMockMethodCallHandler(SystemChannels.platform, null);
  });
  return outside;
}

/// Presses what [finder] finds, after bringing it into view, and waits for the answer.
Future<void> press(WidgetTester t, Finder finder, {int wait = 900}) async {
  await t.ensureVisible(finder.first);
  await t.pump();
  await t.tap(finder.first);
  await settle(t, wait);
}

/// Presses the button a screen reader knows by [label].
Future<void> pressLabel(WidgetTester t, Pattern label, {int wait = 900}) => press(t, find.bySemanticsLabel(label), wait: wait);

/// A message at the top leaves by itself after a while. A test does not wait for that.
Future<void> endMessages(WidgetTester t) async {
  GlassToast.dismiss();
  await t.pump();
}

/// A test that takes pictures. Tests draw shadows as solid blocks unless told otherwise, and a picture should show
/// what a phone shows.
void shot(String name, Future<void> Function(WidgetTester t) body) => testWidgets(name, (t) async {
  debugDisableShadows = false;
  try {
    await body(t);
  } finally {
    debugDisableShadows = true;
  }
});

/// A server that has not answered yet, for the lists My pages and Account are made of.
List<Override> stillLoading() => [
  invitationsProvider.overrideWith((ref) => Completer<List<Invitation>>().future.asStream()),
  sitesProvider.overrideWith((ref) => Completer<List<PublishedSite>>().future.asStream()),
];

/// A server that cannot be asked, on a phone that has nothing.
List<Override> failing(AppFailure failure) => [
  invitationsProvider.overrideWith((ref) => Stream.error(failure)),
  sitesProvider.overrideWith((ref) => Stream.error(failure)),
];

/// The lists as the phone has them, and then the news that they could not be refreshed.
List<Override> stale(DemoBackend demo, AppFailure failure) => [
  invitationsProvider.overrideWith((ref) async* {
    yield demo.invitations.value;
    throw failure;
  }),
  sitesProvider.overrideWith((ref) => Stream.value(demo.sites.value)),
];

/// An account with a little of everything: two live pages, one of them changed since it went live, a draft in
/// Hindi with long names, a page that was taken down, and an invitation that has no name yet.
DemoBackend busyAccount() {
  final demo = demoBackend();
  final [wedding, birthday] = demo.invitations.value;
  Invitation draft(String id, String template, Details details, {bool stored = true}) => Invitation(
    id: id,
    userId: wedding.userId,
    templateId: template,
    slug: '',
    details: details,
    isStored: stored,
  );
  demo.invitations.value = [
    wedding.copyWith(details: wedding.details.copyWith(venueName: 'Rambagh Lawns, Jaipur')),
    birthday,
    draft(
      'draft-nikah',
      'emerald_noor_nikah',
      Details(name1: 'ज़ोया फ़ातिमा सिद्दीक़ी', name2: 'इमरान अहमद क़ुरैशी', date: '2027-11-22', language: InviteLanguage.hindi),
    ),
    draft('draft-down', 'blush_peony', Details(name1: 'Meera', name2: 'Kabir', date: '2028-02-06')),
    draft('draft-new', 'neon_nukkad', Details(hosts: Hosts.single), stored: false),
  ];
  demo.sites.value = [
    ...demo.sites.value,
    PublishedSite(
      slug: 'aarav-turns-one',
      userId: wedding.userId,
      liveUrl: 'https://aarav-turns-one.ovidsi.com',
      invitationId: birthday.id,
      templateId: birthday.templateId,
      watermark: true,
      status: 'live',
      details: birthday.details,
      deployedAt: demoNow.subtract(const Duration(days: 1)),
    ),
    PublishedSite(
      slug: 'meera-kabir',
      userId: wedding.userId,
      liveUrl: 'https://meera-kabir.ovidsi.com',
      invitationId: 'draft-down',
      templateId: 'blush_peony',
      watermark: true,
      status: 'down',
      details: Details(name1: 'Meera', name2: 'Kabir'),
    ),
  ];
  return demo;
}

/// Many replies, some long, some in Hindi, for the list of guests.
void fillGuests(DemoBackend demo, {int count = 24}) {
  const names = [
    'Farah Siddiqui',
    'Karthik Raman',
    'Ishita and Dhruv',
    'Simran Gill',
    'नीलम और विक्रम मेहरा',
    'Joseph Kurian',
    'Tenzin Dolma',
    'Aditi Banerjee and family from Kolkata, all seven of us',
  ];
  const messages = [
    'Counting the days. So happy for you.',
    '',
    'हम सब आ रहे हैं, दादी भी। बहुत बहुत बधाई!',
    'We are travelling that week, but our hearts are with you both. Please send many photos, and save us a piece of '
        'the cake. We will visit as soon as we are back and bring the gift with us.',
  ];
  demo.rsvps.value = {
    'demo-wedding': [
      for (var i = 0; i < count; i++)
        Rsvp(
          id: 'reply-$i',
          guestName: names[i % names.length],
          attending: i % 5 != 2,
          guestCount: 1 + i % 4,
          message: messages[i % messages.length],
          createdAt: demoNow.subtract(Duration(hours: 3 + i * 5)),
        ),
    ],
  };
}

/// A demo that counts who listens to the replies of which invitation.
class CountingBackend extends DemoBackend {
  CountingBackend() : super(catalog: appCatalog, now: demoNow, pause: Duration.zero);

  final listening = <String, int>{};

  @override
  UserBackend forUser(AuthUser user) => _CountingUser(super.forUser(user), listening);
}

class _CountingUser implements UserBackend {
  _CountingUser(this._user, this._listening);
  final UserBackend _user;
  final Map<String, int> _listening;

  @override
  String get uid => _user.uid;
  @override
  AccountRepository get account => _user.account;
  @override
  ProfileRepository get profiles => _user.profiles;
  @override
  InvitationRepository get invitations => _user.invitations;
  @override
  SiteRepository get sites => _user.sites;
  @override
  PhotoRepository get photos => _user.photos;
  @override
  DeployRepository get deploys => _user.deploys;
  @override
  RsvpRepository get rsvps => _CountingRsvps(_user.rsvps, _listening);
}

class _CountingRsvps implements RsvpRepository {
  _CountingRsvps(this._rsvps, this._listening);
  final RsvpRepository _rsvps;
  final Map<String, int> _listening;

  @override
  Stream<List<Rsvp>> watch(String invitationId) {
    late final StreamController<List<Rsvp>> out;
    StreamSubscription<List<Rsvp>>? source;
    out = StreamController(
      onListen: () {
        _listening[invitationId] = (_listening[invitationId] ?? 0) + 1;
        source = _rsvps.watch(invitationId).listen(out.add, onError: out.addError);
      },
      onCancel: () {
        _listening[invitationId] = _listening[invitationId]! - 1;
        return source?.cancel();
      },
    );
    return out.stream;
  }

  @override
  Future<void> delete(String invitationId, String rsvpId) => _rsvps.delete(invitationId, rsvpId);
}
