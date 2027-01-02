import 'package:flutter/widgets.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:ovidsi/app/routes.dart';
import 'package:ovidsi/core/core.dart';
import 'package:ovidsi/data/data.dart' hide TemplateFonts;
import 'package:ovidsi/features/pages/guest_list.dart';
import 'package:ovidsi/features/pages/guests_screen.dart';
import 'package:ovidsi/features/pages/pages_screen.dart';

import '../support.dart';
import 'picture.dart';

void main() {
  setUpAll(loadApp);

  final guests = AppRoutes.guests('demo-wedding');
  Rsvp reply(String id, String name, {bool coming = true, int people = 1, String message = '', DateTime? at}) =>
      Rsvp(id: id, guestName: name, attending: coming, guestCount: people, message: message, createdAt: at);

  Finder field(String label) =>
      find.descendant(of: find.widgetWithText(GlassField, label), matching: find.byType(EditableText));
  List<String> namesShown(WidgetTester t) => [
    for (final card in t.widgetList<GlassCard>(find.byType(GlassCard)))
      if (card.onPressed != null) card.semanticLabel!.split('. ').first,
  ];

  group('the list of guests in words', () {
    final replies = [
      reply('1', 'Farah Siddiqui', people: 2, message: 'Counting the days.\nSo happy for you.'),
      reply('2', 'Ishita and Dhruv', coming: false, message: 'We are travelling.'),
      reply('3', 'Simran Gill'),
      reply('4', '  '),
    ];

    test('as text to send on: who comes with how many, then who cannot', () {
      expect(
        guestListText('Ananya & Rohan', replies),
        'Guests of Ananya & Rohan\n'
        '4 guests are coming.\n'
        '\n'
        'Coming (3)\n'
        '- Farah Siddiqui, 2 people: Counting the days. So happy for you.\n'
        '- Simran Gill\n'
        '- A guest\n'
        '\n'
        'Cannot come (1)\n'
        '- Ishita and Dhruv: We are travelling.',
      );
      expect(guestListText('', [replies[2]]), 'Guests\n1 guest is coming.\n\nComing (1)\n- Simran Gill');
    });

    test('search looks in names and messages, whatever the case, and needs every word', () {
      List<String> found(String search, [GuestFilter filter = GuestFilter.all]) => [
        for (final reply in guestsShown(replies, filter: filter, search: search)) reply.id,
      ];
      expect(found(''), ['1', '2', '3', '4']);
      expect(found('SIMRAN'), ['3']);
      expect(found('travelling'), ['2']);
      expect(found('days farah'), ['1']);
      expect(found('farah gill'), isEmpty);
      expect(found('', GuestFilter.coming), ['1', '3', '4']);
      expect(found('i', GuestFilter.declined), ['2']);
    });

    test('an answer in a word or two, and when it came', () {
      expect(answerOf(replies[0]), '2 people');
      expect(answerOf(replies[1]), 'Cannot come');
      expect(answerOf(replies[2]), 'Coming');
      expect(repliedAt(reply('5', 'x', at: DateTime(2027, 1, 1, 19, 5))), '1 Jan, 7:05 pm');
      expect(repliedAt(reply('5', 'x', at: DateTime(2027, 12, 31, 0, 30))), '31 Dec, 12:30 am');
      expect(repliedAt(replies[0]), '');
    });
  });

  testWidgets('at a glance: how many people come, from how many replies; then who, newest first', (t) async {
    await openApp(t, at: guests);
    expect(find.bySemanticsLabel('7 guests are coming. From 4 replies · 1 cannot come'), findsOneWidget);
    expect(find.text('7'), findsOneWidget);
    expect(find.text('Ananya & Rohan'), findsOneWidget, reason: 'whose guests these are');
    expect(namesShown(t), ['Farah Siddiqui', 'Karthik Raman', 'Ishita and Dhruv', 'Simran Gill']);
    expect(find.text('Counting the days. So happy for you.'), findsOneWidget);
    expect(find.text('4 people'), findsOneWidget);
    expect(find.text('Cannot come'), findsOneWidget);
    expect(find.text('Search'), findsNothing, reason: 'four replies need no search');
  });

  testWidgets('only those who come, or only those who cannot', (t) async {
    await openApp(t, at: guests);
    await press(t, find.text('Coming 3'));
    expect(namesShown(t), ['Farah Siddiqui', 'Karthik Raman', 'Simran Gill']);
    await press(t, find.text('Not coming 1'));
    expect(namesShown(t), ['Ishita and Dhruv']);
    await press(t, find.text('All 4'));
    expect(namesShown(t), hasLength(4));
  });

  testWidgets('from six replies on there is a search, through names and messages, also in Hindi', (t) async {
    final demo = demoBackend();
    fillGuests(demo);
    await openApp(t, at: guests, backend: demo);
    expect(find.text('Search'), findsOneWidget);
    await t.enterText(field('Search'), 'tenzin');
    await settle(t, 300);
    expect(namesShown(t).toSet(), {'Tenzin Dolma'});
    await t.enterText(field('Search'), 'दादी');
    await settle(t, 300);
    expect(namesShown(t), isNotEmpty);
    expect(find.textContaining('दादी भी'), findsWidgets);
    await t.enterText(field('Search'), 'nobody of that name');
    await settle(t, 300);
    expect(find.text('Nobody found'), findsOneWidget);
    expect(find.text('No reply has “nobody of that name” in it.'), findsOneWidget);
    await press(t, find.text('Show everyone'));
    expect(t.widget<EditableText>(field('Search')).controller.text, isEmpty);
    expect(namesShown(t), isNotEmpty);
    await t.enterText(field('Search'), 'gill');
    await settle(t, 300);
    await pressLabel(t, 'Clear the search');
    expect(t.widget<EditableText>(field('Search')).controller.text, isEmpty);
  });

  testWidgets('a long list is built as it is scrolled, not all at once', (t) async {
    final demo = demoBackend();
    fillGuests(demo, count: 400);
    await openApp(t, at: guests, backend: demo);
    expect(namesShown(t).length, lessThan(30));
    expect(find.bySemanticsLabel(RegExp('^640 guests are coming')), findsOneWidget);
  });

  testWidgets('the list goes out as plain words through the share sheet', (t) async {
    final outside = watchOutside(t);
    final demo = await openApp(t, at: guests);
    await pressLabel(t, 'Share the guest list');
    expect(outside.shared.single['text'], guestListText('Ananya & Rohan', demo.rsvps.value['demo-wedding']!));
    expect(outside.shared.single['subject'], 'Guests of Ananya & Rohan');
  });

  testWidgets('a reply arrives by itself while the screen is open', (t) async {
    final demo = await openApp(t, at: guests);
    demo.rsvps.value = {
      'demo-wedding': [
        reply('new', 'Joseph Kurian', people: 3, message: 'See you there!', at: demoNow),
        ...demo.rsvps.value['demo-wedding']!,
      ],
    };
    await settle(t, 900);
    expect(namesShown(t).first, 'Joseph Kurian');
    expect(find.text('10'), findsOneWidget);
    expect(find.text('All 5'), findsOneWidget);
  });

  testWidgets('the replies are listened to while the screen is open, and no longer once it is closed', (t) async {
    final demo = CountingBackend();
    demo.sites.value = [];
    await openApp(t, at: guests, backend: demo);
    expect(demo.listening, {'demo-wedding': 1});
    expect(await pressBack(t), isTrue);
    expect(find.byType(GuestsScreen), findsNothing);
    // The data layer lets go a moment later, for people who go back and forth.
    await t.pump(const Duration(seconds: 11));
    expect(demo.listening, {'demo-wedding': 0});
  });

  testWidgets('a reply opens in full and can be removed after a clear question', (t) async {
    final demo = await openApp(t, at: guests);
    await pressLabel(t, RegExp('^Karthik Raman'));
    expect(find.text('Remove this reply'), findsOneWidget);
    await press(t, find.text('Remove this reply'));
    expect(find.text('Remove this reply?'), findsOneWidget);
    expect(find.text('The reply of Karthik Raman is deleted for good. Your guest is not told.'), findsOneWidget);
    await press(t, find.text('Keep it'));
    expect(demo.rsvps.value['demo-wedding'], hasLength(4));
    await pressLabel(t, RegExp('^Karthik Raman'));
    await press(t, find.text('Remove this reply'));
    await press(t, find.text('Remove reply'));
    expect([for (final r in demo.rsvps.value['demo-wedding']!) r.guestName], isNot(contains('Karthik Raman')));
    expect(find.text('3'), findsOneWidget, reason: 'seven less four');
    expect(find.text('Removed'), findsOneWidget);
    await endMessages(t);
  });

  testWidgets('no replies yet: said so, and a page that is not live offers to publish', (t) async {
    final demo = demoBackend();
    demo.rsvps.value = {};
    await openApp(t, at: guests, backend: demo);
    expect(find.text('No replies yet'), findsOneWidget);
    expect(find.text('When your guests answer on the page, their replies arrive here.'), findsOneWidget);
    expect(find.text('Publish'), findsNothing);
    expect(find.bySemanticsLabel('Share the guest list'), findsNothing, reason: 'there is nothing to share');
    await t.pumpWidget(const SizedBox());
    await openApp(t, at: AppRoutes.guests('demo-birthday'));
    expect(find.text('Guests can reply once your page is live.'), findsOneWidget);
    await press(t, find.text('Publish'));
    expect(addressOf(t), AppRoutes.publish('demo-birthday'));
  });

  testWidgets('loading shows places, offline and a full day say so, and trying again works', (t) async {
    final never = rsvpsProvider('demo-wedding').overrideWith((ref) => const Stream.empty());
    await openApp(t, at: guests, overrides: [never]);
    expect(find.bySemanticsLabel('Loading the replies'), findsOneWidget);
    expect(find.text('No replies yet'), findsNothing);
    await t.pumpWidget(const SizedBox());

    final demo = demoBackend();
    var tries = 0;
    await openApp(
      t,
      at: guests,
      backend: demo,
      overrides: [
        rsvpsProvider('demo-wedding').overrideWith(
          (ref) => tries++ == 0 ? Stream.error(AppFailure.offline) : Stream.value(demo.rsvps.value['demo-wedding']!),
        ),
      ],
    );
    expect(find.text('You are offline'), findsOneWidget);
    expect(find.text('No replies yet'), findsNothing);
    await press(t, find.text('Try again'));
    expect(find.text('Farah Siddiqui'), findsOneWidget);
    await t.pumpWidget(const SizedBox());

    await openApp(
      t,
      at: guests,
      overrides: [rsvpsProvider('demo-wedding').overrideWith((ref) => Stream.error(AppFailure.dailyLimit))],
    );
    expect(find.text('A very busy day'), findsOneWidget);
  });

  testWidgets('replies the phone still has stay, with a line that says they may be old', (t) async {
    final demo = demoBackend();
    await openApp(
      t,
      at: guests,
      backend: demo,
      overrides: [
        rsvpsProvider('demo-wedding').overrideWith((ref) async* {
          yield demo.rsvps.value['demo-wedding']!;
          throw AppFailure.offline;
        }),
      ],
    );
    expect(find.text('You are offline. This is what your phone has.'), findsOneWidget);
    expect(find.text('Farah Siddiqui'), findsOneWidget);
  });

  testWidgets('an invitation that is gone says so and leads back to My pages', (t) async {
    await openApp(t, at: AppRoutes.guests('deleted-elsewhere'));
    expect(find.text('Nothing here any more'), findsOneWidget);
    await press(t, find.text('My pages'));
    expect(find.byType(PagesScreen), findsOneWidget);
    expect(find.byType(GuestsScreen), findsNothing);
  });

  for (final (window, scale) in [
    (Window.small, 1.0),
    (Window.small, 2.0),
    (Window.phone, 1.3),
    (Window.sideways, 1.0),
    (Window.sideways, 2.0),
    (Window.unfolded, 1.0),
    (Window.tablet, 2.0),
  ]) {
    testWidgets('everything has its place at $window, text at $scale, also above the keyboard', (t) async {
      final demo = demoBackend();
      fillGuests(demo);
      await openApp(t, at: guests, backend: demo, window: window, textScale: scale);
      await t.tap(field('Search'));
      await setKeyboard(t, window.height > 500 ? 280 : 160);
      await t.enterText(field('Search'), 'kolkata');
      await settle(t, 300);
      expect(namesShown(t), isNotEmpty);
      final typed = t.getRect(field('Search'));
      expect(typed.bottom, lessThan(window.height - (window.height > 500 ? 280 : 160)), reason: 'not under the keys');
      await setKeyboard(t, 0);
      await t.drag(find.byType(Scrollable).first, const Offset(0, -1200));
      await settle(t, 600);
    });
  }

  testWidgets('Android closes the app in the background: the search and the choice are kept', (t) async {
    final demo = demoBackend();
    fillGuests(demo);
    await openApp(t, at: guests, backend: demo);
    await press(t, find.textContaining('Coming '));
    await t.enterText(field('Search'), 'farah');
    await settle(t, 300);
    final before = namesShown(t);
    await t.restartAndRestore();
    await settle(t, 900);
    expect(find.byType(GuestsScreen), findsOneWidget);
    expect(t.widget<EditableText>(field('Search')).controller.text, 'farah');
    expect(namesShown(t), before);
    expect(namesShown(t).toSet(), {'Farah Siddiqui'});
  });

  testWidgets('read aloud: the screen, the number, then each reply as one sentence; large enough to press', (t) async {
    await openApp(t, at: guests);
    await expectLater(t, meetsGuideline(androidTapTargetGuideline));
    await expectLater(t, meetsGuideline(labeledTapTargetGuideline));
    final order = [for (final node in t.semantics.simulatedAccessibilityTraversal()) node.label];
    final wanted = [
      'Back',
      'Guests',
      'Share the guest list',
      '7 guests are coming',
      'Farah Siddiqui. 2 people. Counting the days. So happy for you. 31 Dec, 7:00 pm',
      'Simran Gill. Coming. 30 Dec, 10:00 pm',
    ];
    final at = [for (final w in wanted) order.indexWhere((label) => label.startsWith(w))];
    expect(at, isNot(contains(-1)), reason: '$order');
    expect(at, [...at]..sort(), reason: '$order');
  });

  testWidgets('the bar at the top is the only glass that reads the screen', (t) async {
    final demo = demoBackend();
    fillGuests(demo);
    await openApp(t, at: guests, backend: demo, glass: GlassLevel.balanced);
    expect(screenReadings(t), 1);
    await t.pumpWidget(const SizedBox());
    await openApp(t, at: guests, backend: demo, glass: GlassLevel.full);
    expect(screenReadings(t), lessThanOrEqualTo(2));
  });
}
