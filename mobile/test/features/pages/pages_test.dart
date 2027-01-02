import 'dart:io';

import 'package:flutter/services.dart';
import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:ovidsi/app/routes.dart';
import 'package:ovidsi/core/core.dart';
import 'package:ovidsi/data/data.dart' hide TemplateFonts;
import 'package:ovidsi/features/gallery/gallery_screen.dart';
import 'package:ovidsi/features/pages/page_actions.dart';
import 'package:ovidsi/features/pages/page_cards.dart';
import 'package:ovidsi/features/pages/page_list.dart';
import 'package:ovidsi/features/pages/pages_screen.dart';
import 'package:ovidsi/features/pages/settling_column.dart';
import 'package:ovidsi/shared/shared.dart';

import '../support.dart';
import 'picture.dart';

void main() {
  setUpAll(loadApp);

  Invitation invitation(String id, {String name = 'Meera', bool stored = true}) => Invitation(
    id: id,
    userId: 'demo-person',
    templateId: 'blush_peony',
    slug: id,
    details: Details(name1: name, name2: name.isEmpty ? '' : 'Kabir'),
    isStored: stored,
  );
  PublishedSite site(String slug, String invitationId, {String status = 'live', DateTime? at, Details? details}) =>
      PublishedSite(
        slug: slug,
        userId: 'demo-person',
        liveUrl: 'https://$slug.ovidsi.com',
        invitationId: invitationId,
        templateId: 'blush_peony',
        watermark: true,
        status: status,
        details: details ?? Details(name1: 'Meera', name2: 'Kabir'),
        deployedAt: at,
      );

  group('what My pages is made of', () {
    test('live pages come first, the newest first; the rest are drafts', () {
      final list = PageList.of(
        [invitation('a'), invitation('b'), invitation('c')],
        [site('b', 'b', at: DateTime(2027, 1, 1)), site('c', 'c', at: DateTime(2027, 1, 2))],
      );
      expect([for (final page in list.live) page.key], ['c', 'b']);
      expect([for (final page in list.drafts) page.key], ['a']);
      expect(list.live.first.address, 'c.ovidsi.com');
      expect(list.drafts.single.isLive, isFalse);
    });

    test('a page that was taken down is a draft again, and is remembered as having been live', () {
      final list = PageList.of([invitation('a')], [site('a', 'a', status: 'down')]);
      expect(list.live, isEmpty);
      expect(list.drafts.single.wasLive, isTrue);
      expect(statusOf(list.drafts.single), 'Taken down');
    });

    test('a live page whose invitation is gone is still shown, so that it can be taken down', () {
      final list = PageList.of([], [site('old', 'gone')]);
      expect(list.live.single.invitation, isNull);
      expect(list.live.single.names, 'Meera & Kabir');
      expect(list.drafts, isEmpty);
    });

    test('what was changed after publishing is told apart from what guests see', () {
      final same = PageList.of([invitation('a')], [site('a', 'a')]);
      expect(same.live.single.hasUnpublishedChanges, isFalse);
      final changed = PageList.of([invitation('a')], [site('a', 'a', details: Details(name1: 'Mira', name2: 'Kabir'))]);
      expect(changed.live.single.hasUnpublishedChanges, isTrue);
    });

    test('an invitation without a name is only on this phone, and is called that', () {
      final list = PageList.of([invitation('new', name: '', stored: false)], []);
      expect(list.drafts.single.onPhoneOnly, isTrue);
      expect(list.drafts.single.names, 'No names yet');
      expect(statusOf(list.drafts.single), 'On this phone only');
    });

    test('there is a list only when both the invitations and the pages have answered', () {
      const none = AsyncLoading<List<Invitation>>();
      const noSites = AsyncLoading<List<PublishedSite>>();
      expect(PagesView.of(none, noSites).isLoading, isTrue);
      expect(PagesView.of(AsyncData([invitation('a')]), noSites).list, isNull, reason: 'live or not is not known yet');
      final failed = PagesView.of(AsyncData([invitation('a')]), AsyncError(AppFailure.offline, StackTrace.empty));
      expect(failed.list, isNull);
      expect(failed.failure, AppFailure.offline);
      expect(PagesView.of(const AsyncData([]), const AsyncData([])).list!.isEmpty, isTrue);
    });

    test('guests in a line, and visits never as an exact number', () {
      const guests = RsvpSummary(replies: 4, attending: 3, declined: 1, people: 7);
      expect(guestsLine(guests), '7 coming, from 4 replies. 1 cannot come.');
      expect(guestsLine(const RsvpSummary(replies: 0, attending: 0, declined: 0, people: 0)), 'No replies yet');
      expect(guestsLine(const RsvpSummary(replies: 1, attending: 0, declined: 1, people: 0)), '1 reply. 1 cannot come.');
      expect(visitsText(128), 'About 128 visits');
      expect(visitsText(0), 'Not enough visits yet');
    });
  });

  testWidgets('a live page shows its poster, its address, that it is live and how many come; a draft says draft', (
    t,
  ) async {
    await openApp(t, at: AppRoutes.pages);
    expect(find.byType(LivePageCard), findsOneWidget);
    expect(find.text('ananya-rohan.ovidsi.com'), findsOneWidget);
    expect(find.text('Live'), findsOneWidget);
    expect(find.text('Sacred Mandir Classic'), findsOneWidget);
    expect(find.text('7 coming'), findsOneWidget);
    expect(find.descendant(of: find.byType(LivePageCard), matching: find.byType(TemplatePoster)), findsOneWidget);
    expect(find.text('Drafts (1)'), findsOneWidget);
    expect(find.text('Aarav'), findsOneWidget);
    expect(find.text('Draft · 25 January 2027'), findsOneWidget);
    expect(find.descendant(of: find.byType(DraftPageCard), matching: find.text('Live')), findsNothing);
  });

  testWidgets('copy puts the address on the clipboard and says so; share hands the invitation to the phone', (t) async {
    final outside = watchOutside(t);
    await openApp(t, at: AppRoutes.pages);
    await pressLabel(t, 'Copy link');
    expect(outside.copied, 'https://ananya-rohan.ovidsi.com');
    expect(find.text('Link copied'), findsOneWidget);
    await endMessages(t);
    await pressLabel(t, 'Share the link');
    expect(outside.shared.single['text'], contains('https://ananya-rohan.ovidsi.com'));
    expect(outside.shared.single['text'], contains('Ananya & Rohan'));
    expect(outside.shared.single['text'], endsWith('Opens in your browser. Nothing to install.'));
  });

  testWidgets('guests, view, edit and publish each lead to their screen and back', (t) async {
    await openApp(t, at: AppRoutes.pages);
    for (final (label, address) in [
      (RegExp('^7 guests are coming'), AppRoutes.guests('demo-wedding')),
      (RegExp(r'^Ananya & Rohan, Sacred Mandir Classic\. Live\. View'), AppRoutes.preview('demo-wedding')),
      ('View', AppRoutes.preview('demo-birthday')),
      ('Edit', AppRoutes.studio('demo-birthday')),
      ('Publish', AppRoutes.publish('demo-birthday')),
    ]) {
      await pressLabel(t, label);
      expect(addressOf(t), address, reason: '$label');
      expect(await pressBack(t), isTrue);
      expect(addressOf(t), AppRoutes.pages);
    }
  });

  testWidgets('a page changed after it went live says that guests do not see it yet, and leads to publishing', (
    t,
  ) async {
    final demo = demoBackend();
    final wedding = demo.invitations.value.first;
    await openApp(t, at: AppRoutes.pages, backend: demo);
    expect(find.text('Changes not yet published'), findsNothing);
    demo.invitations.value = [
      wedding.copyWith(details: wedding.details.copyWith(venueName: 'Rambagh Lawns, Jaipur')),
      demo.invitations.value.last,
    ];
    await settle(t, 400);
    expect(find.text('Changes not yet published'), findsOneWidget);
    expect(find.text('Live'), findsOneWidget, reason: 'the page itself is still live');
    await pressLabel(t, RegExp('^Changes not yet published'));
    expect(addressOf(t), AppRoutes.publish('demo-wedding'));
  });

  testWidgets('the sheet of a live page and of a draft offer what fits each', (t) async {
    await openApp(t, at: AppRoutes.pages);
    await pressLabel(t, 'More for Ananya & Rohan');
    for (final word in ['Edit', 'View', 'Duplicate', 'Take down', 'Delete']) {
      expect(find.bySemanticsLabel(RegExp('^$word')), findsWidgets, reason: word);
    }
    expect(find.bySemanticsLabel('Guests. 7 coming, from 4 replies. 1 cannot come.'), findsOneWidget);
    expect(find.textContaining('About 128 visits'), findsOneWidget);
    final down = t.getTopLeft(find.text('Take down')).dy;
    expect(down, greaterThan(t.getTopLeft(find.text('Duplicate')).dy), reason: 'what cannot be taken back comes last');
    expect(await pressBack(t), isTrue);
    expect(find.text('Take down'), findsNothing);
    expect(addressOf(t), AppRoutes.pages, reason: 'back closed the sheet and nothing else');
    await pressLabel(t, 'More for Aarav');
    expect(find.text('Take down'), findsNothing);
    expect(find.text('Delete this draft'), findsOneWidget);
    expect(find.bySemanticsLabel('Publish'), findsWidgets);
  });

  testWidgets('holding a card opens the same sheet', (t) async {
    await openApp(t, at: AppRoutes.pages);
    await t.longPress(find.bySemanticsLabel(RegExp(r'^Ananya & Rohan, Sacred Mandir Classic\. Live')));
    await settle(t, 900);
    expect(find.text('Take down'), findsOneWidget);
  });

  testWidgets('duplicate makes a draft with a link of its own and offers to edit it', (t) async {
    final demo = await openApp(t, at: AppRoutes.pages);
    await pressLabel(t, 'More for Aarav');
    await press(t, find.text('Duplicate'));
    expect(demo.invitations.value, hasLength(3));
    final copy = demo.invitations.value.first;
    expect(copy.slug, 'aarav-birthday-2');
    expect(find.text('Drafts (2)'), findsOneWidget);
    expect(find.text('Copied as a new draft'), findsOneWidget);
    await press(t, find.text('Edit').last);
    expect(addressOf(t), AppRoutes.studio(copy.id));
  });

  testWidgets('taking a page down asks first in plain words; after a yes the page is a draft again', (t) async {
    final demo = await openApp(t, at: AppRoutes.pages);
    Future<void> ask() async {
      await pressLabel(t, 'More for Ananya & Rohan');
      await press(t, find.text('Take down'));
    }

    await ask();
    expect(find.text('Take this page down?'), findsOneWidget);
    expect(
      find.text(
        'Guests who open ananya-rohan.ovidsi.com will read that it is no longer available. '
        'Your invitation and the replies stay, and you can publish it again.',
      ),
      findsOneWidget,
    );
    await press(t, find.text('Keep it'));
    expect(demo.sites.value, hasLength(1));
    expect(find.text('Live'), findsOneWidget);
    await ask();
    await press(t, find.text('Take it down'));
    expect(demo.sites.value, isEmpty);
    expect(find.text('Live'), findsNothing);
    expect(find.byType(LivePageCard), findsNothing);
    expect(find.text('Drafts (2)'), findsOneWidget);
    expect(find.text('Taken down. It can take a minute everywhere.'), findsOneWidget);
    expect(demo.invitations.value, hasLength(2), reason: 'the invitation itself stays');
    await endMessages(t);
  });

  testWidgets('when taking down does not work, the page stays live and the reason is said', (t) async {
    final demo = await openApp(t, at: AppRoutes.pages);
    demo.failNext = AppFailure.offline;
    await pressLabel(t, 'More for Ananya & Rohan');
    await press(t, find.text('Take down'));
    await press(t, find.text('Take it down'));
    expect(find.text(AppFailure.offline.message), findsOneWidget);
    expect(find.text('Live'), findsOneWidget);
    expect(find.textContaining('Taken down'), findsNothing);
    await endMessages(t);
    demo.isFull = true;
    await pressLabel(t, 'More for Ananya & Rohan');
    await press(t, find.text('Take down'));
    await press(t, find.text('Take it down'));
    expect(find.text('Sorry, OvidSi is full for today. Please try again after 2 pm, India time.'), findsOneWidget);
    expect(find.text('Live'), findsOneWidget);
    await endMessages(t);
  });

  testWidgets('deleting asks with the address and what goes with it, and only a yes deletes', (t) async {
    final demo = await openApp(t, at: AppRoutes.pages);
    await pressLabel(t, 'More for Ananya & Rohan');
    await press(t, find.text('Delete'));
    expect(find.text('Delete this page?'), findsOneWidget);
    expect(
      find.text(
        'ananya-rohan.ovidsi.com goes offline. The invitation, its photos and the replies of your guests are '
        'deleted. This cannot be undone.',
      ),
      findsOneWidget,
    );
    expect(await pressBack(t), isTrue, reason: 'back is a no');
    expect(demo.invitations.value, hasLength(2));
    await pressLabel(t, 'More for Ananya & Rohan');
    await press(t, find.text('Delete'));
    await press(t, find.text('Delete page'));
    expect([for (final i in demo.invitations.value) i.id], ['demo-birthday']);
    expect(demo.sites.value, isEmpty, reason: 'the page went offline with it');
    expect(demo.rsvps.value['demo-wedding'], isNull);
    expect(find.text('ananya-rohan.ovidsi.com'), findsNothing);
    expect(find.text('Deleted'), findsOneWidget);
    await endMessages(t);
    await pressLabel(t, 'More for Aarav');
    await press(t, find.text('Delete this draft'));
    expect(find.text('The invitation of Aarav and its photos are deleted. This cannot be undone.'), findsOneWidget);
    await press(t, find.text('Delete draft'));
    expect(demo.invitations.value, isEmpty);
    expect(find.text('No pages yet'), findsOneWidget);
    await endMessages(t);
  });

  testWidgets('while the server works on a page, its card says so and cannot be pressed again', (t) async {
    final demo = demoBackend(pause: const Duration(milliseconds: 600));
    await openApp(t, at: AppRoutes.pages, backend: demo);
    await pressLabel(t, 'More for Ananya & Rohan');
    await press(t, find.text('Take down'));
    await press(t, find.text('Take it down'), wait: 200);
    expect(find.bySemanticsLabel('Working'), findsOneWidget);
    expect(find.bySemanticsLabel('More for Ananya & Rohan'), findsNothing);
    expect(find.text('Live'), findsOneWidget, reason: 'live until the server has done it');
    final share = t.widget<GlassButton>(find.widgetWithText(GlassButton, 'Share'));
    expect(share.onPressed, isNull);
    await settle(t, 1600);
    expect(find.text('Live'), findsNothing);
    await endMessages(t);
  });

  testWidgets('a card that goes closes up softly, and a new one makes room: nothing jumps', (t) async {
    final demo = await openApp(t, at: AppRoutes.pages);
    final draft = find.byType(DraftPageCard);
    final before = t.getTopLeft(draft).dy;
    demo.sites.value = [];
    await t.pump();
    await t.pump(const Duration(milliseconds: 40));
    expect(find.byType(LivePageCard), findsOneWidget, reason: 'still closing up');
    final during = t.getTopLeft(find.byType(DraftPageCard).last).dy;
    expect((during - before).abs(), lessThan(140), reason: 'the draft below has not leapt up');
    await settle(t, 900);
    expect(find.byType(LivePageCard), findsNothing);
    expect(find.byType(DraftPageCard), findsNWidgets(2));
  });

  testWidgets('with reduced motion cards come and go at once and the live mark rests', (t) async {
    final demo = await openApp(t, at: AppRoutes.pages, reducedMotion: true);
    demo.sites.value = [];
    await t.pump();
    await t.pump();
    expect(find.byType(LivePageCard), findsNothing);
    await t.pumpWidget(const SizedBox());
    await openApp(t, at: AppRoutes.pages, reducedMotion: true);
    await settle(t, 400);
    expect(t.binding.hasScheduledFrame, isFalse, reason: 'nothing moves by itself');
  });

  testWidgets('no pages yet: says so and leads to the designs', (t) async {
    await openApp(t, at: AppRoutes.pages, seeded: false);
    expect(find.text('No pages yet'), findsOneWidget);
    await press(t, find.text('See the designs'));
    expect(find.byType(GalleryScreen), findsOneWidget);
    expect(addressOf(t), AppRoutes.designs);
  });

  testWidgets('while the pages load there are places for them, and nothing is called empty', (t) async {
    await openApp(t, at: AppRoutes.pages, overrides: stillLoading());
    expect(find.bySemanticsLabel('Loading your pages'), findsOneWidget);
    expect(find.text('No pages yet'), findsNothing);
    expect(find.text('Live'), findsNothing);
  });

  testWidgets('offline with nothing on the phone: said kindly, and trying again works', (t) async {
    final demo = demoBackend();
    var tries = 0;
    await openApp(
      t,
      at: AppRoutes.pages,
      backend: demo,
      overrides: [
        invitationsProvider.overrideWith(
          (ref) => tries++ == 0 ? Stream.error(AppFailure.offline) : Stream.value(demo.invitations.value),
        ),
      ],
    );
    expect(find.text('You are offline'), findsOneWidget);
    expect(find.text('No pages yet'), findsNothing);
    expect(find.byType(LivePageCard), findsNothing);
    await press(t, find.text('Try again'));
    expect(find.text('ananya-rohan.ovidsi.com'), findsOneWidget);
  });

  testWidgets('on a day when the server is full, that is said without blame, and nothing is called empty', (t) async {
    await openApp(t, at: AppRoutes.pages, overrides: failing(AppFailure.dailyLimit));
    expect(find.text('A very busy day'), findsOneWidget);
    expect(find.textContaining('Please try again after 2 pm, India time.'), findsOneWidget);
    expect(find.text('No pages yet'), findsNothing);
  });

  testWidgets('what the phone still has stays on the screen, with a line that says it may be old', (t) async {
    final demo = demoBackend();
    await openApp(t, at: AppRoutes.pages, backend: demo, overrides: stale(demo, AppFailure.offline));
    expect(find.text('You are offline. This is what your phone has.'), findsOneWidget);
    expect(find.text('ananya-rohan.ovidsi.com'), findsOneWidget);
    expect(find.text('Aarav'), findsOneWidget);
  });

  testWidgets('no page is called live, and none a draft, when the server could not say which are live', (t) async {
    await openApp(
      t,
      at: AppRoutes.pages,
      overrides: [sitesProvider.overrideWith((ref) => Stream.error(AppFailure.offline))],
    );
    expect(find.text('Live'), findsNothing);
    expect(find.byType(DraftPageCard), findsNothing);
    expect(find.text('Publish'), findsNothing);
    expect(find.text('You are offline'), findsOneWidget);
  });

  testWidgets('a live page without its invitation can still be shared, opened and taken down', (t) async {
    final outside = watchOutside(t);
    final demo = demoBackend();
    demo.invitations.value = [demo.invitations.value.last];
    await openApp(t, at: AppRoutes.pages, backend: demo);
    expect(find.text('ananya-rohan.ovidsi.com'), findsOneWidget);
    expect(find.text('7 coming'), findsNothing);
    await pressLabel(t, 'Open in the browser');
    expect(outside.opened, ['https://ananya-rohan.ovidsi.com']);
    await pressLabel(t, 'More for Ananya & Rohan');
    expect(find.text('Edit'), findsNothing, reason: 'there is no invitation to edit');
    expect(find.text('Delete'), findsNothing);
    await press(t, find.text('Take down'));
    expect(find.textContaining('you can publish it again'), findsNothing);
    await press(t, find.text('Take it down'));
    expect(demo.sites.value, isEmpty);
    await endMessages(t);
  });

  testWidgets('an invitation whose design is gone still has its card and every way on', (t) async {
    final demo = demoBackend();
    demo.invitations.value = [demo.invitations.value.last.copyWith(templateId: 'no_such_design')];
    demo.sites.value = [];
    await openApp(t, at: AppRoutes.pages, backend: demo);
    expect(find.text('This design is no longer available'), findsOneWidget);
    await pressLabel(t, 'Edit');
    expect(addressOf(t), AppRoutes.studio('demo-birthday'));
  });

  for (final MapEntry(key: name, value: window) in Window.all.entries) {
    for (final scale in [1.0, 1.3, 2.0]) {
      testWidgets('everything has its place at $name, text at $scale', (t) async {
        await openApp(t, at: AppRoutes.pages, window: window, textScale: scale, backend: busyAccount());
        expect(find.byType(LivePageCard), findsNWidgets(2));
        expect(find.byType(DraftPageCard, skipOffstage: false), findsNWidgets(3));
        await t.drag(find.byType(Scrollable).first, const Offset(0, -3000));
        await settle(t, 600);
        await press(t, find.widgetWithText(GlassButton, 'Publish'));
        expect(addressOf(t), startsWith('/pages/draft-'));
      });
    }
  }

  testWidgets('a phone that is unfolded keeps the cards and puts the drafts beside the live pages', (t) async {
    await openApp(t, at: AppRoutes.pages, window: Window.phone);
    final card = t.state(find.byType(SettlingColumn).first);
    expect(t.getTopLeft(find.byType(DraftPageCard)).dy, greaterThan(t.getBottomLeft(find.byType(LivePageCard)).dy));
    setWindow(t, Window.unfolded);
    await settle(t, 600);
    expect(t.state(find.byType(SettlingColumn).first), same(card));
    expect(t.getTopLeft(find.byType(DraftPageCard)).dx, greaterThan(t.getTopRight(find.byType(LivePageCard)).dx));
  });

  testWidgets('names in Hindi, very long names and a very long address all fit', (t) async {
    final demo = demoBackend(language: InviteLanguage.hindi);
    final wedding = demo.invitations.value.first;
    final long = Details(
      name1: 'Sri Venkata Subrahmanya Ananthapadmanabha Lakshminarasimha Raghavendra',
      name2: 'Thiruvengadam Balasubramanian Meenakshisundaram Chandrasekaran',
    );
    demo.invitations.value = [
      wedding,
      demo.invitations.value.last.copyWith(details: long),
    ];
    demo.sites.value = [
      PublishedSite(
        slug: 'a-very-long-address-that-somebody-really-chose-1234',
        userId: wedding.userId,
        liveUrl: 'https://a-very-long-address-that-somebody-really-chose-1234.ovidsi.com',
        invitationId: wedding.id,
        templateId: wedding.templateId,
        watermark: true,
        status: 'live',
        details: wedding.details,
      ),
    ];
    await openApp(t, at: AppRoutes.pages, backend: demo, window: Window.small, textScale: 1.3);
    expect(find.text('a-very-long-address-that-somebody-really-chose-1234.ovidsi.com'), findsOneWidget);
    expect(find.bySemanticsLabel(RegExp('^अनन्या & रोहन')), findsOneWidget);
    expect(find.textContaining('Sri Venkata'), findsOneWidget);
  });

  testWidgets('read aloud in order, every button with a name and large enough to press', (t) async {
    await openApp(t, at: AppRoutes.pages);
    await expectLater(t, meetsGuideline(androidTapTargetGuideline));
    await expectLater(t, meetsGuideline(labeledTapTargetGuideline));
    final order = [for (final node in t.semantics.simulatedAccessibilityTraversal()) node.label];
    final wanted = [
      'My pages',
      'Ananya & Rohan, Sacred Mandir Classic. Live. View',
      'ananya-rohan.ovidsi.com',
      '7 guests are coming. See the replies',
      'Share the link',
      'Drafts (1)',
      'Aarav, Pehla Tara, Draft, 25 January 2027',
      'Publish',
      'Designs',
    ];
    final at = [for (final w in wanted) order.indexWhere((label) => label.startsWith(w))];
    expect(at, isNot(contains(-1)), reason: '$order');
    expect(at, [...at]..sort(), reason: '$order');
    await pressLabel(t, 'More for Ananya & Rohan');
    await expectLater(t, meetsGuideline(androidTapTargetGuideline));
    await expectLater(t, meetsGuideline(labeledTapTargetGuideline));
  });

  testWidgets('with a keyboard alone: tab reaches the buttons of every card, enter presses one', (t) async {
    await openApp(t, at: AppRoutes.pages);
    final reached = <String>[];
    String? focused() =>
        FocusManager.instance.primaryFocus?.context?.findAncestorWidgetOfExactType<GlassPressable>()?.semanticLabel;
    for (var i = 0; i < 16 && focused() != 'Publish'; i++) {
      await t.sendKeyEvent(LogicalKeyboardKey.tab);
      await t.pump();
      if (focused() case final label?) reached.add(label);
    }
    expect(reached, containsAll(['Copy link', 'Share the link', 'More for Aarav', 'View', 'Edit', 'Publish']));
    await t.sendKeyEvent(LogicalKeyboardKey.enter);
    await settle(t, 900);
    expect(addressOf(t), AppRoutes.publish('demo-birthday'));
  });

  testWidgets('the cards read nothing from the screen: only the tab bar does, and a sheet when it is open', (t) async {
    await openApp(t, at: AppRoutes.pages, glass: GlassLevel.balanced, backend: busyAccount());
    expect(screenReadings(t), 1);
    await pressLabel(t, 'More for Ananya & Rohan');
    expect(screenReadings(t), 2);
  });

  testWidgets('replies are listened to for live pages only, and not while another tab is open', (t) async {
    final demo = CountingBackend();
    await openApp(t, at: AppRoutes.pages, backend: demo);
    expect(demo.listening, {'demo-wedding': 1}, reason: 'the draft has no guests to count');
    await t.tap(find.descendant(of: find.byType(DropletTabBar), matching: find.text('Designs')).first);
    await settle(t, 900);
    // The data layer waits a moment before it lets go, for people who change tabs back and forth.
    await t.pump(const Duration(seconds: 11));
    expect(demo.listening, {'demo-wedding': 0});
  });

  testWidgets('Android closes the app in the background: My pages is there again, where it was', (t) async {
    await openApp(t, at: AppRoutes.pages, window: Window.small, backend: busyAccount());
    await t.drag(find.byType(Scrollable).first, const Offset(0, -500));
    await settle(t, 900);
    final at = t.state<ScrollableState>(find.byType(Scrollable).first).position.pixels;
    expect(at, greaterThan(300));
    await t.restartAndRestore();
    await settle(t, 900);
    expect(find.byType(PagesScreen), findsOneWidget);
    expect(t.state<ScrollableState>(find.byType(Scrollable).first).position.pixels, closeTo(at, 1));
  });

  test('no word about paying, and no word about Pro, anywhere in My pages, Guests and Account', () {
    final money = RegExp(
      r'\b(price|pricing|buy|purchase|upgrade|checkout|pay|payment|subscribe|subscription|our website|rupees|inr)\b|₹|\$\d',
      caseSensitive: false,
    );
    var mentionsOfPro = 0;
    for (final folder in ['lib/features/pages', 'lib/features/account']) {
      for (final file in Directory(folder).listSync(recursive: true).whereType<File>()) {
        // Only what can reach the screen or a screen reader: the text inside quotes.
        final shown = RegExp(r"'((?:[^'\\\n]|\\.)*)'").allMatches(file.readAsStringSync()).map((m) => m[1]!);
        for (final text in shown) {
          expect(money.hasMatch(text), isFalse, reason: '${file.path}: $text');
          if (RegExp(r'\bPro\b').hasMatch(text)) {
            mentionsOfPro++;
            expect(file.path, anyOf(endsWith('account_screen.dart'), endsWith('account_sheets.dart')), reason: text);
          }
        }
      }
    }
    // The account says it when Pro is active, and says what ends when such an account is deleted. Nothing else.
    expect(mentionsOfPro, lessThanOrEqualTo(5));
  });
}
