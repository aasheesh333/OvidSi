import 'dart:async';

import 'package:flutter/rendering.dart';
import 'package:flutter/services.dart';
import 'package:flutter/widgets.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:ovidsi/app/routes.dart';
import 'package:ovidsi/core/core.dart' hide TemplateFonts;
import 'package:ovidsi/data/data.dart' hide TemplateFonts;
import 'package:ovidsi/features/gallery/gallery_data.dart';
import 'package:ovidsi/features/gallery/hero_rail.dart';
import 'package:ovidsi/shared/shared.dart';

import 'gallery_support.dart';

const _weddings = OccasionGroup('wedding');
const _birthday = OccasionGroup('birthday');

/// A window that shows every design of a group at once, so that a test can count them.
const _wall = Size(1600, 2400);

List<TemplateSpec> _in(WidgetTester t, Type part) => [
  for (final card in find.descendant(of: find.byType(part), matching: find.byType(TemplateCard)).evaluate())
    (card.widget as TemplateCard).template,
];

List<String> _grid(WidgetTester t) => [for (final design in _in(t, SliverGrid)) design.id];
List<String> _row(WidgetTester t) => [for (final design in _in(t, HeroRail)) design.id];

List<String> _ids(Iterable<TemplateSpec> designs) => [for (final design in designs) design.id];

final _filters = find.byWidgetPredicate((w) => w is GlassIconButton && w.label.startsWith('Filters'));

Finder _chip(String label) => find.widgetWithText(GlassChip, label);

TemplateSpec? _light(WidgetTester t) => t.widget<ArtPage>(find.byType(ArtPage)).template;

void main() {
  setUpAll(loadApp);

  group('coming back', () {
    testWidgets('the page somebody was working on comes first, lights the screen, and is one press away', (t) async {
      await openGallery(t);
      final theirs = t.getTopLeft(find.byType(ContinueCard)).dx;
      final others = find.descendant(of: find.byType(HeroRail), matching: find.byType(TemplateCard));
      expect(others, findsWidgets);
      for (final card in others.evaluate()) {
        expect((card.renderObject! as RenderBox).localToGlobal(Offset.zero).dx, greaterThan(theirs));
      }
      expect(_light(t)?.id, 'sacred_mandir_classic');
      expect(_row(t), isNot(contains('sacred_mandir_classic')), reason: 'their design is not shown twice');
      expect(find.bySemanticsLabel('Continue your page. Ananya & Rohan'), findsOneWidget);

      await t.tap(find.byType(ContinueCard));
      await settle(t, 900);
      expect(addressOf(t), AppRoutes.studio('demo-wedding'));
    });

    testWidgets('the gallery opens with the kind of celebration their page is for', (t) async {
      final demo = demoBackend();
      demo.invitations.value = demo.invitations.value.reversed.toList();
      await openGallery(t, backend: demo, window: _wall);
      expect(_grid(t), _ids(appCatalog.forGroup(_birthday)));
      expect(find.bySemanticsLabel('Continue your page. Aarav'), findsOneWidget);
      expect(_light(t)?.id, 'pehla_tara');
    });

    testWidgets('somebody new sees the first designs and an invitation to fill in once', (t) async {
      await openGallery(t, seeded: false);
      expect(find.byType(ContinueCard), findsNothing);
      expect(find.text('Fill once, see it on every design'), findsOneWidget);
      expect(_row(t).first, appCatalog.templates.first.id);
      expect(_light(t)?.id, appCatalog.templates.first.id);
      await press(t, 'Fill once, see it on every design');
      expect(addressOf(t), AppRoutes.details('wedding'));
    });

    testWidgets('the details filled in once say whose they are and for when', (t) async {
      await openGallery(t);
      expect(find.text('Your details'), findsOneWidget);
      expect(find.text('Ananya & Rohan, 14 March 2027'), findsOneWidget);
      await press(t, 'Your details');
      expect(addressOf(t), AppRoutes.details('wedding'));
    });
  });

  group('finding a design', () {
    testWidgets('every kind of celebration that has a design, and its designs in order', (t) async {
      await openGallery(t, window: _wall);
      final groups = groupsOf(appCatalog.templates);
      expect(groups.length, greaterThanOrEqualTo(5));
      for (final group in groups) {
        await press(t, group.label);
        expect(_grid(t), _ids(appCatalog.forGroup(group)), reason: group.label);
      }
    });

    testWidgets('a group with several occasions offers them; the page of another celebration steps aside', (t) async {
      await openGallery(t, window: _wall);
      expect(find.text('Haldi'), findsOneWidget);
      await press(t, 'Haldi');
      expect(_grid(t), _ids(appCatalog.forOccasion(const Occasion('haldi'))));
      expect(find.byType(HeroRail), findsNothing, reason: 'one design needs no row of large cards');
      expect(_light(t)?.id, 'genda_phool_haldi_utsav');
      await press(t, 'Fill once, see it on every design');
      expect(addressOf(t), AppRoutes.details('haldi'));
      await pressBack(t);

      await press(t, 'Birthday');
      expect(find.text('Haldi'), findsNothing);
      expect(find.text('All'), findsNothing, reason: 'one occasion needs no choice');
      expect(find.byType(ContinueCard), findsNothing, reason: 'their page is a wedding');
      await press(t, 'Wedding');
      expect(find.byType(ContinueCard), findsOneWidget);
      expect(_grid(t), _ids(appCatalog.forGroup(_weddings)), reason: 'the occasion was let go');
    });

    testWidgets('free or Pro and the style wait behind one button, and the list follows every press', (t) async {
      await openGallery(t, window: _wall);
      final wedding = appCatalog.forGroup(_weddings);
      final free = wedding.where((design) => !design.isPro).toList();
      expect(find.text('Free ${free.length}'), findsNothing);

      await t.tap(_filters);
      await settle(t, 1000);
      expect(find.text('All ${wedding.length}'), findsOneWidget);
      expect(find.text('Pro ${wedding.length - free.length}'), findsOneWidget);
      await press(t, 'Free ${free.length}');
      expect(_grid(t), _ids(free));
      expect(find.text('Show ${free.length} designs'), findsOneWidget);
      expect(find.byType(ContinueCard), findsNothing);

      await t.tap(_chip(TemplateStyle.nikah.label));
      await settle(t, 900);
      expect(_grid(t), _ids(free.where((design) => design.style == TemplateStyle.nikah)));

      await press(t, 'Clear');
      expect(_grid(t), _ids(wedding));
      await press(t, 'Show ${wedding.length} designs');
      expect(find.text('Clear'), findsNothing, reason: 'the sheet is closed');
      expect(t.widget<GlassIconButton>(_filters).label, 'Filters');
    });

    testWidgets('a choice that leaves nothing says so and offers the way back', (t) async {
      await openGallery(t, window: _wall);
      final wedding = appCatalog.forGroup(_weddings);
      final none = stylesOf(wedding).firstWhere((style) => wedding.every((d) => d.style != style || d.isPro));
      await t.tap(_filters);
      await settle(t, 1000);
      await press(t, 'Free ${wedding.where((design) => !design.isPro).length}');
      await t.tap(_chip(none.label));
      await settle(t, 900);
      expect(t.widget<GlassButton>(find.widgetWithText(GlassButton, 'No designs')).onPressed, isNull);
      await pressBack(t);

      expect(find.text('No designs here'), findsOneWidget);
      expect(t.widget<GlassIconButton>(_filters).label, 'Filters, 2 chosen');
      await press(t, 'Show all');
      expect(_grid(t), _ids(wedding));
    });

    testWidgets('the row of large cards rests on a card, and the card in front lights the screen', (t) async {
      await openGallery(t, seeded: false);
      final row = _in(t, HeroRail);
      expect(_light(t)?.id, row.first.id);
      await t.fling(find.byType(HeroRail), const Offset(-160, 0), 900);
      await settle(t, 2400);
      final scroll = Scrollable.of(t.element(find.byType(TemplateCard).first)).position;
      expect(scroll.pixels % 280, moreOrLessEquals(0, epsilon: .5), reason: 'it rests on a card');
      expect(scroll.pixels, greaterThan(0));
      expect(_light(t)?.id, row[(scroll.pixels / 280).round()].id);
    });
  });

  group('cost', () {
    testWidgets('only the designs near the screen are built, and the screen is read at most twice', (t) async {
      await openGallery(t);
      final wedding = appCatalog.forGroup(_weddings).length;
      expect(wedding, greaterThan(30));
      expect(find.byType(TemplateCard, skipOffstage: false).evaluate().length, lessThan(16));
      expect(screenReadings(t), lessThanOrEqualTo(2));
      await t.tap(_filters);
      await settle(t, 1000);
      expect(screenReadings(t), lessThanOrEqualTo(2));
    });

    testWidgets('a card that is scrolled back into view stands still', (t) async {
      await openGallery(t);
      final list = find.byType(CustomScrollView);
      await t.drag(list, const Offset(0, -3000));
      await settle(t, 1600);
      await t.drag(list, const Offset(0, 3000));
      await t.pump();
      await t.pump(const Duration(milliseconds: 40));
      final opacities = find.descendant(of: find.byType(SliverGrid), matching: find.byType(Opacity));
      expect(opacities, findsNothing, reason: 'nothing rises in while the list moves');
      await settle(t, 1600);
    });

    testWidgets('with less motion nothing moves by itself and no poster flies', (t) async {
      await openGallery(t, reducedMotion: true);
      expect(t.binding.transientCallbackCount, 0);
      await t.tap(find.descendant(of: find.byType(SliverGrid), matching: find.byType(TemplateCard)).first);
      await t.pump();
      await t.pump(const Duration(milliseconds: 100));
      expect(t.widgetList<HeroMode>(find.byType(HeroMode)).every((mode) => !mode.enabled), isTrue);
      await settle(t, 900);
      expect(addressOf(t), startsWith('${AppRoutes.designs}/'));
    });

    testWidgets('with high contrast the glass is solid and reads nothing', (t) async {
      await openGallery(t, highContrast: true);
      expect(screenReadings(t), 0);
    });
  });

  group('when something is missing', () {
    testWidgets('until the designs are known the gallery shows its shape, then the designs', (t) async {
      final designs = StreamController<Catalog>();
      addTearDown(designs.close);
      await openGallery(t, overrides: [catalogProvider.overrideWith((ref) => designs.stream)], wait: false);
      await settle(t, 400);
      expect(find.bySemanticsLabel('Loading designs'), findsOneWidget);
      expect(find.widgetWithText(ScreenTitle, 'Designs'), findsOneWidget);
      expect(find.byType(TemplateCard), findsNothing);
      designs.add(appCatalog);
      await settle(t, 800);
      expect(find.byType(TemplateCard), findsWidgets);
    });

    testWidgets('no designs at all: the reason in words, and trying again works', (t) async {
      var tries = 0;
      await openGallery(
        t,
        overrides: [
          catalogProvider.overrideWith(
            (ref) => tries++ == 0 ? Stream<Catalog>.error(AppFailure.offline) : Stream.value(appCatalog),
          ),
        ],
      );
      expect(find.text('You are offline'), findsOneWidget);
      expect(find.byType(TemplateCard), findsNothing);
      await press(t, 'Try again');
      await showPictures(t);
      expect(find.byType(TemplateCard), findsWidgets);
    });

    testWidgets('offline, the designs of the phone stay, with one quiet line and the sample names', (t) async {
      var tries = 0;
      final demo = demoBackend();
      await openGallery(
        t,
        backend: demo,
        overrides: [
          invitationsProvider.overrideWith(
            (ref) => tries++ == 0
                ? Stream<List<Invitation>>.error(AppFailure.offline)
                : Stream.value(demo.invitations.value),
          ),
        ],
      );
      expect(find.text('You are offline. This is what your phone has.'), findsOneWidget);
      expect(find.byType(ContinueCard), findsNothing, reason: 'nothing is claimed that is not known');
      expect(find.byType(TemplateCard), findsWidgets);
      await press(t, 'Try again');
      expect(find.text('You are offline. This is what your phone has.'), findsNothing);
      expect(find.byType(ContinueCard), findsOneWidget);
    });

    testWidgets('on a day that is full the gallery says so kindly and still shows every design', (t) async {
      await openGallery(
        t,
        overrides: [
          profilesProvider.overrideWith((ref) => Stream<Map<Occasion, Details>>.error(AppFailure.dailyLimit)),
        ],
      );
      expect(find.text('A very busy day. This is what your phone has until tomorrow.'), findsOneWidget);
      expect(find.text('Fill once, see it on every design'), findsOneWidget);
      expect(find.byType(TemplateCard), findsWidgets);
    });
  });

  group('everywhere', () {
    testWidgets('Android closes the app: the celebration, the occasion and the filters are still chosen', (t) async {
      await openGallery(t, window: _wall);
      await press(t, 'Engagement');
      await t.tap(_filters);
      await settle(t, 1000);
      await t.tap(_chip(TemplateStyle.floral.label));
      await settle(t, 900);
      await pressBack(t);
      final chosen = _grid(t);
      expect(chosen, isNotEmpty);
      expect(chosen.length, lessThan(appCatalog.forOccasion(const Occasion('engagement')).length));

      await t.restartAndRestore();
      await settle(t, 900);
      expect(_grid(t), chosen);
      expect(t.widget<GlassIconButton>(_filters).label, 'Filters, 1 chosen');
    });

    for (final MapEntry(key: name, value: window) in Window.all.entries) {
      testWidgets('fits a $name window, also with text at 200 %', (t) async {
        for (final scale in [1.0, 2.0]) {
          await openGallery(t, window: window, textScale: scale);
          await t.tap(_filters);
          await settle(t, 1000);
          await pressBack(t);
          await t.drag(find.byType(CustomScrollView), const Offset(0, -900));
          await settle(t, 1200);
          await closeApp(t);
        }
      });
    }

    testWidgets('a turned phone keeps what was chosen and where the list stood', (t) async {
      await openGallery(t);
      await press(t, 'Birthday');
      await t.drag(find.byType(CustomScrollView), const Offset(0, -400));
      await settle(t, 1200);
      final before = Scrollable.of(t.element(find.byType(SliverGrid))).position.pixels;
      expect(before, greaterThan(0));
      setWindow(t, Window.sideways);
      await settle(t, 900);
      expect(_in(t, SliverGrid).every((design) => design.groups.contains(_birthday)), isTrue);
      expect(Scrollable.of(t.element(find.byType(SliverGrid))).position.pixels, greaterThan(0));
    });

    testWidgets('a screen reader hears the title, the filters, each choice and each design, in that order', (t) async {
      final handle = t.ensureSemantics();
      await openGallery(t);
      final said = <String>[];
      void read(SemanticsNode node) {
        if (node.isInvisible) return;
        if (node.label.isNotEmpty) said.add(node.label.replaceAll('\n', ' '));
        node.debugListChildrenInOrder(DebugSemanticsDumpOrder.traversalOrder).forEach(read);
      }

      read(t.getSemantics(find.byType(CustomScrollView)));
      int at(String words) => said.indexWhere((label) => label.contains(words));
      expect(at('Designs'), greaterThanOrEqualTo(0));
      final order = [
        at('Designs'),
        at('Filters'),
        at('Wedding'),
        at('Continue your page. Ananya & Rohan'),
        at('Your details. Ananya & Rohan, 14 March 2027'),
        at('Sacred Mandir Classic. Free'),
      ];
      expect(order, everyElement(greaterThanOrEqualTo(0)), reason: '$said');
      expect(order, orderedEquals([...order]..sort()), reason: '$said');
      handle.dispose();
    });

    testWidgets('the keyboard alone reaches a design and opens it', (t) async {
      await openGallery(t, seeded: false);
      for (var i = 0; i < 40 && !addressOf(t).startsWith('${AppRoutes.designs}/'); i++) {
        await t.sendKeyEvent(LogicalKeyboardKey.tab);
        await t.pump();
        final focused = FocusManager.instance.primaryFocus?.context;
        if (focused != null && focused.findAncestorWidgetOfExactType<TemplateCard>() != null) {
          await t.sendKeyEvent(LogicalKeyboardKey.enter);
          await settle(t, 900);
        }
      }
      expect(addressOf(t), startsWith('${AppRoutes.designs}/'));
    });

    testWidgets('no word about paying, on the gallery or behind the filter button', (t) async {
      await openGallery(t);
      expect(paymentWords.firstMatch(wordsOn(t))?[0], isNull);
      await t.tap(_filters);
      await settle(t, 1000);
      expect(paymentWords.firstMatch(wordsOn(t))?[0], isNull);
    });
  });
}
