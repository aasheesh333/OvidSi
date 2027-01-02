import 'dart:async';
import 'dart:convert';
import 'dart:io';

import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/misc.dart' show Override;
import 'package:flutter_test/flutter_test.dart';
import 'package:ovidsi/app/routes.dart';
import 'package:ovidsi/core/core.dart' hide TemplateFonts;
import 'package:ovidsi/data/data.dart' hide TemplateFonts;
import 'package:ovidsi/data/demo/demo_backend.dart';
import 'package:ovidsi/features/pages/pages_screen.dart';
import 'package:ovidsi/features/preview/page_links.dart';
import 'package:ovidsi/features/preview/page_surface.dart';
import 'package:ovidsi/features/preview/page_surface_webview.dart';
import 'package:ovidsi/features/preview/preview_screen.dart';
import 'package:ovidsi/features/publish/publish_screen.dart';
import 'package:ovidsi/features/studio/studio_screen.dart';
import 'package:ovidsi/shared/shared.dart';

import '../support.dart';
import 'fake_page.dart';

void main() {
  setUpAll(loadApp);

  late FakePages pages;
  late List<Uri> outside;
  setUp(() {
    pages = FakePages();
    outside = [];
  });

  Future<DemoBackend> open(
    WidgetTester t, {
    String? at,
    DemoBackend? backend,
    bool pro = false,
    Size window = Window.phone,
    double textScale = 1,
    bool reducedMotion = false,
    bool highContrast = false,
    GlassLevel? glass,
    List<Override> overrides = const [],
  }) => openApp(
    t,
    at: at ?? AppRoutes.preview('demo-wedding'),
    backend: backend,
    pro: pro,
    window: window,
    textScale: textScale,
    reducedMotion: reducedMotion,
    highContrast: highContrast,
    glass: glass,
    overrides: [
      pages.override,
      outsideLinkProvider.overrideWithValue((context, link) async => outside.add(link)),
      ...overrides,
    ],
  );

  /// The entrance of the page is opened, and its play is over.
  Future<void> openEntrance(WidgetTester t, {FakePage? page}) async {
    (page ?? pages.made.last).say(const PageOpened(Duration(milliseconds: 1500)));
    await settle(t, 2400);
  }

  /// A button that is on the screen and can be pressed.
  Finder button(String label) => find.bySemanticsLabel(label).hitTestable();

  Future<void> press(WidgetTester t, String label) async {
    await t.tap(button(label));
    await settle(t, 900);
  }

  TemplateSpec design({required bool pro, String occasion = 'wedding'}) => appCatalog.templates.firstWhere(
    (template) => template.isPro == pro && template.occasions.first.id == occasion && template.json['kind'] != 'custom',
  );

  group('the page', () {
    testWidgets('of an invitation is shown once, closed, with the names of the person', (t) async {
      await open(t);
      expect(find.byType(PreviewScreen), findsOneWidget);
      expect(pages.made, hasLength(1), reason: 'one web view at a time');
      final page = pages.page;
      expect(page.shown, hasLength(1));
      expect(page.shown.single.opened, isFalse, reason: 'the entrance comes first');
      expect(page.details['name1'], 'Ananya');
      expect(page.details['name2'], 'Rohan');
      expect((page.payload['template']! as Map)['id'], 'sacred_mandir_classic');
      expect(page.payload['watermark'], isTrue, reason: 'a free page carries the signature');
      expect(find.byKey(const ValueKey('the page')), findsOneWidget);
    });

    testWidgets('of a Pro account carries no signature', (t) async {
      await open(t, pro: true);
      expect(pages.page.payload['watermark'], isFalse);
    });

    testWidgets('shows Hindi details as they were typed', (t) async {
      await open(t, backend: demoBackend(language: InviteLanguage.hindi));
      expect(pages.page.details['name1'], 'अनन्या');
      expect(pages.page.details['language'], 'hi');
    });

    testWidgets('is built for the chip of the phone as the server lists it', (t) async {
      const config = AppConfig(softWebViewHardware: ['mt6762']);
      await open(t, overrides: [configProvider.overrideWith((ref) => Stream.value(config))]);
      expect(pages.configs.single, config);
    });

    testWidgets('is drawn again when the details change, and stays open where it was', (t) async {
      final demo = await open(t, at: AppRoutes.designPreview('pehla_tara'));
      final page = pages.page;
      expect(page.details['name1'], 'Aarav');
      await openEntrance(t);
      page.say(const PageScrolled(480));
      await t.pump();
      demo.profiles.value = {
        for (final MapEntry(:key, :value) in demo.profiles.value.entries) key: value.copyWith(name1: 'Kabir'),
      };
      await settle(t, 400);
      expect(pages.made, hasLength(1), reason: 'the same web view');
      expect(page.shown, hasLength(2));
      expect(page.details['name1'], 'Kabir');
      expect(page.shown.last.opened, isTrue);
      expect(page.scrolls, [480]);
    });

    testWidgets('is not drawn again for the same details', (t) async {
      final demo = await open(t);
      demo.invitations.value = [...demo.invitations.value];
      await settle(t, 300);
      expect(pages.page.shown, hasLength(1));
    });

    testWidgets('is closed when the screen is left', (t) async {
      await open(t);
      final page = pages.page;
      await pressBack(t);
      expect(find.byType(PreviewScreen), findsNothing);
      expect(page.disposed, isTrue);
    });
  });

  group('the buttons', () {
    testWidgets('wait behind the entrance, rise when it has opened, and leave again for a replay', (t) async {
      await open(t);
      expect(button('Back'), findsOneWidget);
      expect(button('Publish'), findsNothing, reason: 'the closed entrance has the screen to itself');
      expect(button('Edit'), findsNothing);
      pages.page.say(const PageOpened(Duration(milliseconds: 1500)));
      await settle(t, 600);
      expect(button('Publish'), findsNothing, reason: 'not while the entrance is still playing');
      await settle(t, 1800);
      expect(button('Publish'), findsOneWidget);
      expect(button('Edit'), findsOneWidget);
      final bar = t.getRect(find.text('Publish'));
      expect(bar.bottom, lessThan(Window.phone.height - 20), reason: 'above the system bar');

      await press(t, 'Play the entrance again');
      expect(pages.page.replays, 1);
      expect(button('Publish'), findsNothing);
      await openEntrance(t);
      expect(button('Publish'), findsOneWidget);
    });

    testWidgets('are there at once with reduced motion', (t) async {
      await open(t, reducedMotion: true);
      pages.page.say(const PageOpened(Duration(milliseconds: 1500)));
      await t.pump();
      await t.pump();
      expect(button('Publish'), findsOneWidget);
      expect(t.getRect(find.text('Publish')).bottom, lessThan(Window.phone.height - 20));
    });

    testWidgets('take their room from the page, so that its own controls never lie under them', (t) async {
      await open(t);
      final room = pages.page.rooms.last;
      // Status bar 28 + 6, the round button 50, air 8.
      expect(room.top, 92);
      // System bar 20, gap 14, buttons 60, air 8.
      expect(room.bottom, 102);
      await openEntrance(t);
      final bar = t.getRect(button('Publish'));
      expect(Window.phone.height - bar.top, lessThanOrEqualTo(room.bottom));
      expect(t.getRect(button('Back')).bottom, lessThanOrEqualTo(room.top));
    });

    testWidgets('grow with large text, and the page is told', (t) async {
      await open(t, window: Window.small, textScale: 2);
      await openEntrance(t);
      final bar = t.getRect(button('Publish'));
      expect(bar.height, greaterThan(60));
      expect(pages.page.rooms.last.bottom, greaterThanOrEqualTo(Window.small.height - bar.top));
      expect(t.getRect(button('Edit')).width, greaterThanOrEqualTo(48));
    });

    testWidgets('make way for the keyboard, so a guest reply can be tried', (t) async {
      await open(t);
      await openEntrance(t);
      await setKeyboard(t, 300);
      expect(button('Publish'), findsNothing);
      await setKeyboard(t, 0);
      expect(button('Publish'), findsOneWidget);
    });

    testWidgets('read nothing of the screen, in any setting of the glass', (t) async {
      for (final glass in [GlassLevel.balanced, GlassLevel.full]) {
        pages = FakePages();
        await open(t, glass: glass);
        expect(screenReadings(t), 0, reason: '$glass, closed');
        await openEntrance(t);
        expect(screenReadings(t), 0, reason: '$glass, open');
        await t.pumpWidget(const SizedBox());
      }
    });

    testWidgets('are named for a screen reader, in the order of the screen', (t) async {
      final handle = t.ensureSemantics();
      await open(t);
      await openEntrance(t);
      final labels = ['Back', 'Edit', 'Play the entrance again', 'Publish'];
      final tops = [for (final label in labels) t.getRect(button(label)).center];
      for (final label in labels) {
        expect(t.getSemantics(button(label)), isSemantics(isButton: true, hasTapAction: true, label: label));
      }
      expect(tops.first.dy, lessThan(tops[1].dy));
      expect(tops[1].dx, lessThan(tops[2].dx));
      expect(tops[2].dx, lessThan(tops[3].dx));
      handle.dispose();
    });

    testWidgets('fit every window, also with the largest text', (t) async {
      for (final MapEntry(key: name, value: window) in Window.all.entries) {
        for (final scale in [1.0, 2.0]) {
          pages = FakePages();
          await open(t, window: window, textScale: scale);
          await openEntrance(t);
          final bar = t.getRect(button('Publish'));
          expect(bar.left, greaterThanOrEqualTo(0), reason: '$name at $scale');
          expect(bar.right, lessThanOrEqualTo(window.width), reason: '$name at $scale');
          expect(bar.bottom, lessThanOrEqualTo(window.height), reason: '$name at $scale');
          await t.pumpWidget(const SizedBox());
        }
      }
    });
  });

  group('moving on', () {
    testWidgets('publish is one tap away', (t) async {
      await open(t);
      await openEntrance(t);
      await press(t, 'Publish');
      expect(find.byType(PublishScreen), findsOneWidget);
      await pressBack(t);
      expect(find.byType(PreviewScreen), findsOneWidget);
      expect(pages.made, hasLength(1), reason: 'the page was kept, not made again');
    });

    testWidgets('edit goes back to the studio the preview was opened from', (t) async {
      await open(t, at: AppRoutes.studio('demo-wedding'));
      unawaited(t.element(find.byType(StudioScreen)).openPreview<void>('demo-wedding'));
      await settle(t, 900);
      await openEntrance(t);
      await press(t, 'Edit');
      expect(find.byType(PreviewScreen), findsNothing);
      expect(find.byType(StudioScreen), findsOneWidget);
      await pressBack(t);
      expect(find.byType(StudioScreen), findsNothing, reason: 'there was one studio, not two');
      expect(find.byType(PagesScreen), findsOneWidget);
    });

    testWidgets('edit goes back to the studio under a preview that a link opened', (t) async {
      await open(t);
      await openEntrance(t);
      await press(t, 'Edit');
      expect(find.byType(PreviewScreen), findsNothing);
      expect(find.byType(StudioScreen), findsOneWidget);
      await pressBack(t);
      expect(find.byType(PagesScreen), findsOneWidget);
    });

    testWidgets('edit opens the studio when the preview was opened from somewhere else', (t) async {
      await open(t, at: AppRoutes.pages);
      unawaited(t.element(find.byType(PagesScreen)).openPreview<void>('demo-wedding'));
      await settle(t, 900);
      expect(find.byType(StudioScreen), findsNothing);
      await openEntrance(t);
      await press(t, 'Edit');
      expect(find.byType(PreviewScreen), findsNothing);
      expect(t.widget<StudioScreen>(find.byType(StudioScreen)).invitationId, 'demo-wedding');
      await pressBack(t);
      expect(find.byType(StudioScreen), findsNothing);
      expect(find.byType(PagesScreen), findsOneWidget);
    });
  });

  group('a design before anything is stored', () {
    testWidgets('shows the person\'s own details, with the words the design brings where they wrote none', (t) async {
      final demo = demoBackend();
      final wedding = demo.profiles.value.entries.firstWhere((entry) => entry.key.id == 'wedding');
      demo.profiles.value = {...demo.profiles.value, wedding.key: wedding.value.copyWith(blessing: '', events: [])};
      final template = design(pro: false);
      await open(t, backend: demo, at: AppRoutes.designPreview(template.id));
      final details = pages.page.details;
      expect(details['name1'], 'Ananya');
      expect(details['blessing'], template.defaults.blessing);
      expect((details['events']! as List).length, template.defaults.events.length);
      expect(find.text('Sample names'), findsNothing);
    });

    testWidgets('shows sample people of the right occasion when nothing is filled in, and says so', (t) async {
      await open(t, at: AppRoutes.designPreview('naya_dwar'));
      expect(pages.page.payload.containsKey('details'), isFalse);
      expect(pages.page.payload['occasion'], 'housewarming');
      expect(find.text('Sample names'), findsOneWidget);
    });

    testWidgets('takes the occasion that was asked for when the design is made for it', (t) async {
      final both = appCatalog.templates.firstWhere((template) => template.occasions.length > 1);
      final second = both.occasions[1].id;
      await open(t, at: AppRoutes.designPreview(both.id, occasionId: second));
      expect(pages.page.payload['occasion'], second);
      await t.pumpWidget(const SizedBox());
      pages = FakePages();
      await open(t, at: AppRoutes.designPreview(both.id, occasionId: 'no-such-occasion'));
      expect(pages.page.payload['occasion'], both.occasions.first.id);
    });

    testWidgets('starts an invitation in one tap and goes on to its form', (t) async {
      final demo = await open(t, at: AppRoutes.designPreview('pehla_tara'));
      await openEntrance(t);
      expect(button('Publish'), findsNothing);
      await press(t, 'Use this design');
      // The demo answers the question for the fill-once details late in a test.
      await settle(t, 8000);
      expect(find.byType(PreviewScreen), findsNothing, reason: 'the form takes the place of the preview');
      final studio = t.widget<StudioScreen>(find.byType(StudioScreen));
      expect(studio.invitationId, isNot('demo-birthday'));
      expect(demo.invitations.value, hasLength(2), reason: 'nothing is stored before the person changes something');
    });

    testWidgets('leads to the fill-once details for editing', (t) async {
      await open(t, at: AppRoutes.designPreview('pehla_tara'));
      await openEntrance(t);
      await press(t, 'Edit your details');
      expect(addressOf(t), AppRoutes.designPreview('pehla_tara'));
      expect(find.byType(PreviewScreen), findsNothing);
      await pressBack(t);
      expect(find.byType(PreviewScreen), findsOneWidget);
    });

    testWidgets('that is not unlocked says the approved sentence and offers no way on', (t) async {
      final locked = design(pro: true);
      await open(t, at: AppRoutes.designPreview(locked.id));
      await openEntrance(t);
      expect(find.text(TierMark.lockedSentence), findsOneWidget);
      expect(button('Use this design'), findsNothing);
      expect(button('Play the entrance again'), findsOneWidget, reason: 'it can still be looked at');
      await t.pumpWidget(const SizedBox());

      pages = FakePages();
      await open(t, at: AppRoutes.designPreview(locked.id), pro: true);
      await openEntrance(t);
      expect(find.text(TierMark.lockedSentence), findsNothing);
      expect(button('Use this design'), findsOneWidget);
    });

    testWidgets('an invitation in a design that is not unlocked cannot go on to publishing', (t) async {
      final demo = demoBackend();
      final locked = design(pro: true);
      demo.invitations.value = [
        for (final invitation in demo.invitations.value)
          invitation.id == 'demo-wedding' ? invitation.withTemplate(locked) : invitation,
      ];
      await open(t, backend: demo);
      await openEntrance(t);
      expect(find.text(TierMark.lockedSentence), findsOneWidget);
      expect(button('Publish'), findsNothing);
      expect(button('Edit'), findsOneWidget);
    });
  });

  group('links in the page', () {
    const film = 'https://videos.example.com/watch?v=abc';

    Future<void> openWithFilm(WidgetTester t) async {
      final demo = demoBackend();
      demo.invitations.value = [
        for (final invitation in demo.invitations.value)
          invitation.copyWith(details: invitation.details.copyWith(film: film, contactPhone: '+91 98765 43210')),
      ];
      await open(t, backend: demo);
      await openEntrance(t);
    }

    testWidgets('to the map, the phone and the film open outside the app', (t) async {
      await openWithFilm(t);
      const links = [
        'https://www.google.com/maps/search/?api=1&query=Surya%20Garden%2C%20Jaipur',
        'tel:+919876543210',
        'https://wa.me/919876543210',
        film,
      ];
      for (final link in links) {
        pages.page.say(PageLink(link));
      }
      await settle(t, 300);
      expect(outside.map((link) => '$link'), links);
    });

    testWidgets('to anywhere else stay shut, and say where they do work', (t) async {
      await openWithFilm(t);
      const links = [
        'https://calendar.google.com/calendar/render?action=TEMPLATE&text=Wedding',
        'https://evil.example.com/',
        'https://videos.example.com/watch?v=other',
        'intent://scan/#Intent;scheme=zxing;end',
        'javascript:alert(1)',
        'file:///data/data/com.aistudio.ovidsi.krmvxp/shared_prefs/x.xml',
      ];
      for (final link in links) {
        pages.page.say(PageLink(link));
      }
      await settle(t, 300);
      expect(outside, isEmpty);
      expect(find.text('This button works on your live page.'), findsWidgets);
      expect(find.byType(PreviewScreen), findsOneWidget);
    });

    test('are told apart by what the engine writes, not by how they look', () {
      expect(linkKind('https://www.google.com/maps/search/?api=1&query=x'), LinkKind.map);
      expect(linkKind('https://www.google.com/maps/search/?api=1&query=%E0%A4%9C%E0%A4%AF%E0%A4%AA%E0%A5%81%E0%A4%B0'), LinkKind.map);
      expect(linkKind('tel:+919876543210'), LinkKind.phone);
      expect(linkKind('https://wa.me/919876543210'), LinkKind.phone);
      expect(linkKind(film, film: film), LinkKind.film);
      expect(linkKind('https://Videos.Example.com/watch?v=abc', film: film), LinkKind.film);
      expect(linkKind('https://example.com/', film: 'https://example.com'), LinkKind.film);

      for (final link in [
        '',
        'not a link',
        'http://www.google.com/maps/search/?api=1&query=x',
        'https://www.google.com/maps/search/../../accounts',
        'https://www.google.com.evil.example/maps/search/',
        'https://user@www.google.com/maps/search/',
        'https://www.google.com:8443/maps/search/',
        'https://www.google.com/url?q=https://evil.example',
        'https://wa.me/919876543210?text=pay',
        'https://wa.me/qr/ABC',
        'tel:*%2321%23',
        'tel://919876543210',
        'sms:+919876543210',
        'https://videos.example.com/watch?v=abc#t=1',
        'https://videos.example.com/watch?v=abcd',
        'market://details?id=x',
        'about:blank',
      ]) {
        expect(linkKind(link, film: film), LinkKind.none, reason: link);
      }
      expect(linkKind(film), LinkKind.none, reason: 'no film link was given');
      expect(linkKind('http://videos.example.com/x', film: 'http://videos.example.com/x'), LinkKind.none);
    });
  });

  group('without the moving page', () {
    testWidgets('on a phone without a web view the cover stands in and the buttons stay', (t) async {
      // No pretended page: tests have no web view, like such a phone.
      await openApp(t, at: AppRoutes.preview('demo-wedding'));
      expect(find.byType(TemplatePoster), findsOneWidget);
      expect(find.textContaining('This is the cover of your page.'), findsOneWidget);
      expect(button('Publish'), findsOneWidget);
      expect(button('Edit'), findsOneWidget);
      expect(button('Play the entrance again'), findsNothing, reason: 'there is no entrance to play');
      expect(screenReadings(t), 0);
      await press(t, 'Publish');
      expect(find.byType(PublishScreen), findsOneWidget);
    });

    testWidgets('a web view that is too old says how to mend it', (t) async {
      await open(t);
      final page = pages.page;
      page.say(const PageFailed(PageFault.tooOld));
      await settle(t, 400);
      expect(page.disposed, isTrue);
      expect(find.byKey(const ValueKey('the page')), findsNothing);
      expect(find.byType(TemplatePoster), findsOneWidget);
      expect(find.textContaining('update "Android System WebView"'), findsOneWidget);
      expect(button('Publish'), findsOneWidget);
    });

    testWidgets('a page that breaks gives way to the cover, also after it was open', (t) async {
      await open(t);
      await openEntrance(t);
      pages.page.say(const PageFailed(PageFault.broken));
      await settle(t, 400);
      expect(find.textContaining('could not be opened on this phone'), findsOneWidget);
      expect(button('Publish'), findsOneWidget);
      expect(pages.made, hasLength(1), reason: 'it is not tried again and again');
    });

    testWidgets('the cover fits every window, also with the largest text', (t) async {
      for (final MapEntry(key: name, value: window) in Window.all.entries) {
        for (final scale in [1.0, 2.0]) {
          await openApp(t, at: AppRoutes.preview('demo-wedding'), window: window, textScale: scale);
          final bar = t.getRect(button('Publish'));
          expect(bar.bottom, lessThanOrEqualTo(window.height), reason: '$name at $scale');
          // The line scrolls in its own window when it is longer than the room it has.
          final note = t.getRect(find.ancestor(of: find.byType(StateNote), matching: find.byType(SingleChildScrollView)));
          expect(note.bottom, lessThanOrEqualTo(bar.top), reason: '$name at $scale: the line stays above the buttons');
          await t.pumpWidget(const SizedBox());
        }
      }
    });

    testWidgets('a page that waits shows the light of the design and a ring, and nothing of an empty page', (t) async {
      pages.answers = false;
      await open(t);
      expect(find.bySemanticsLabel('Opening your page'), findsOneWidget);
      pages.page.say(const PageReady());
      await settle(t, 900);
      expect(find.bySemanticsLabel('Opening your page'), findsNothing);
    });
  });

  group('what cannot be shown', () {
    testWidgets('an invitation that is gone says so, and the way back works', (t) async {
      await open(t, at: AppRoutes.preview('no-such-invitation'));
      expect(find.text('Nothing here any more'), findsOneWidget);
      expect(pages.made, isEmpty);
      await press(t, 'Back');
      expect(find.byType(PreviewScreen), findsNothing);
    });

    testWidgets('a design that was taken away says so', (t) async {
      await open(t, at: AppRoutes.designPreview('no_such_design'));
      expect(find.textContaining('no longer available'), findsOneWidget);
      expect(pages.made, isEmpty);
    });

    testWidgets('offline with nothing on the phone, and on a full day, it says which and offers to try again', (t) async {
      for (final (failure, title) in [(AppFailure.offline, 'You are offline'), (AppFailure.dailyLimit, 'A very busy day')]) {
        var tries = 0;
        pages = FakePages();
        final demo = demoBackend();
        await open(
          t,
          backend: demo,
          overrides: [
            invitationsProvider.overrideWith(
              (ref) => tries++ == 0 ? Stream.error(failure) : Stream.value(demo.invitations.value),
            ),
          ],
        );
        expect(find.text(title), findsOneWidget);
        expect(pages.made, isEmpty);
        await press(t, 'Try again');
        expect(pages.made, hasLength(1), reason: title);
        expect(pages.page.details['name1'], 'Ananya');
        await t.pumpWidget(const SizedBox());
      }
    });
  });

  testWidgets('Android closes the app in the background: the page comes back open, where it was', (t) async {
    await open(t);
    await openEntrance(t);
    pages.page.say(const PageScrolled(640));
    await t.pump();
    await t.restartAndRestore();
    await settle(t, 900);
    expect(find.byType(PreviewScreen), findsOneWidget);
    expect(pages.made, hasLength(2));
    final page = pages.made.last;
    expect(page.shown.single.opened, isTrue);
    expect(page.scrolls, [640]);
    expect(button('Publish'), findsOneWidget, reason: 'an open page has its buttons');
  });

  testWidgets('a closed entrance comes back closed', (t) async {
    await open(t);
    await t.restartAndRestore();
    await settle(t, 900);
    expect(pages.made.last.shown.single.opened, isFalse);
    expect(button('Publish'), findsNothing);
  });

  group('what the page says', () {
    test('is read as one of four short messages, and anything else is nothing', () {
      expect(pageEventOf('{"type":"ready"}'), isA<PageReady>());
      expect((pageEventOf('{"type":"opened","openMs":1600}')! as PageOpened).takes, const Duration(milliseconds: 1600));
      expect((pageEventOf('{"type":"scrolled","y":412.5}')! as PageScrolled).y, 412.5);
      expect((pageEventOf('{"type":"failed"}')! as PageFailed).fault, PageFault.broken);

      expect((pageEventOf('{"type":"opened","openMs":-5}')! as PageOpened).takes, Duration.zero);
      expect((pageEventOf('{"type":"opened","openMs":"soon"}')! as PageOpened).takes, Duration.zero);
      expect((pageEventOf('{"type":"opened","openMs":1e12}')! as PageOpened).takes, const Duration(seconds: 8));
      expect((pageEventOf('{"type":"scrolled","y":-40}')! as PageScrolled).y, 0);

      for (final Object? message in [
        null,
        42,
        '',
        'ready',
        '[]',
        '"ready"',
        '{"type":"publish"}',
        '{"type":["ready"]}',
        '{"type":"ready"',
        '{"type":"scrolled","y":${'9' * 500}}',
      ]) {
        expect(pageEventOf(message), isNull, reason: '$message');
      }
    });

    test('the app answers with scripts that carry the payload as text', () {
      final payload = {
        'template': {'id': 'x'},
        'details': {'name1': "A'</script><script>alert(1)</script>", 'name2': 'line\u2028break "quoted" \\'},
        '__proto__': {'polluted': true},
      };
      final script = PageScripts.show(payload, opened: true);
      final text = RegExp(r'OvidSiEngine\.mount\((".*")\)\}catch', dotAll: true).firstMatch(script)!.group(1)!;
      expect(jsonDecode(jsonDecode(text) as String), payload, reason: 'the payload is one string, read by JSON.parse');
      expect(script, contains('#open'));
      expect(PageScripts.show(payload), isNot(contains('#open')));
      expect(PageScripts.safeArea(92.4, 101.6), 'window.OvidSi&&window.OvidSi.setSafeArea(92,102)');
      expect(PageScripts.safeArea(double.nan, -3), 'window.OvidSi&&window.OvidSi.setSafeArea(0,0)');
      expect(PageScripts.scrollTo(640.2), 'window.scrollTo(0,640)');

      // For test/features/preview/page_bridge.mjs, which runs them in a real browser.
      File('build/preview/scripts.json')
        ..createSync(recursive: true)
        ..writeAsStringSync(
          jsonEncode({
            'closed': PageScripts.show(_browserPayload),
            'opened': PageScripts.show(_browserPayload, opened: true),
            'replay': PageScripts.replay,
            'safeArea': PageScripts.safeArea(92, 102),
            'scrollTo': PageScripts.scrollTo(640),
          }),
        );
    });

    test('a web view older than the engine needs is known by its name', () {
      const old =
          'Mozilla/5.0 (Linux; Android 7.0; SM-J701F Build/NRD90M; wv) AppleWebKit/537.36 (KHTML, like Gecko) '
          'Version/4.0 Chrome/64.0.3282.137 Mobile Safari/537.36';
      expect(PageScripts.chromiumOf(old), 64);
      expect(PageScripts.chromiumOf(old.replaceFirst('64.0', '131.0')), 131);
      expect(PageScripts.chromiumOf('Mozilla/5.0 (iPhone) AppleWebKit/605.1.15 Mobile/15E148'), isNull);
      expect(PageScripts.chromiumOf(null), isNull);
      expect(PageScripts.oldestChromium, 80);
    });

    test('only the page that comes with the app may load in the web view', () {
      const own = 'file:///android_asset/flutter_assets/assets/engine/preview.html';
      expect(WebViewPageSurface.isOwnPage(own), isTrue);
      expect(WebViewPageSurface.isOwnPage('$own#open'), isTrue);
      expect(
        WebViewPageSurface.isOwnPage('file:///var/containers/App.framework/flutter_assets/assets/engine/preview.html'),
        isTrue,
      );
      for (final other in [
        'https://ovidsi.com/flutter_assets/assets/engine/preview.html',
        'file://evil.example/flutter_assets/assets/engine/preview.html',
        '$own?next=https://evil.example',
        'file:///android_asset/flutter_assets/assets/engine/engine.js',
        'file:///data/data/com.aistudio.ovidsi.krmvxp/databases/x',
        'about:blank',
        'javascript:1',
        '',
      ]) {
        expect(WebViewPageSurface.isOwnPage(other), isFalse, reason: other);
      }
    });
  });
}

/// A page with everything on it, for the browser check.
final _browserPayload = {
  'templateId': 'sacred_mandir_classic',
  'occasion': 'wedding',
  'watermark': true,
};
