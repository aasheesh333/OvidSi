import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:ovidsi/app/routes.dart';
import 'package:ovidsi/core/core.dart' hide TemplateFonts;
import 'package:ovidsi/data/data.dart' hide TemplateFonts;
import 'package:ovidsi/features/gallery/design_screen.dart';
import 'package:ovidsi/features/gallery/gallery_data.dart';
import 'package:ovidsi/features/gallery/gallery_screen.dart';
import 'package:ovidsi/shared/shared.dart';

import 'gallery_support.dart';

const _wedding = Occasion('wedding');
const _haldi = Occasion('haldi');
const _engagement = Occasion('engagement');

/// A free design for a wedding or an engagement, one for the haldi, and one of Pro.
const _peony = 'blush_peony';
const _genda = 'genda_phool_haldi_utsav';
const _darbar = 'maharaja_velvet_darbar';

Finder _field(String label) =>
    find.descendant(of: find.widgetWithText(GlassField, label), matching: find.byType(EditableText));

String _typed(WidgetTester t, String label) => t.widget<EditableText>(_field(label)).controller.text;

List<String> _asked(WidgetTester t) => [for (final field in t.widgetList<GlassField>(find.byType(GlassField))) field.label];

GlassButton _button(WidgetTester t, String label) => t.widget<GlassButton>(find.widgetWithText(GlassButton, label));

/// The invitation the studio was opened with, as its form will find it.
Future<Invitation> _opened(WidgetTester t) async {
  final address = Uri.parse(addressOf(t));
  expect(address.pathSegments.first, 'pages', reason: '$address');
  final container = ProviderScope.containerOf(t.element(find.byType(GalleryApp)));
  final editor = invitationEditorProvider(address.pathSegments.last);
  final watching = container.listen(editor, (_, _) {});
  await settle(t, 200);
  final edit = container.read(editor).value;
  watching.close();
  expect(edit, isNotNull, reason: 'the studio finds the invitation');
  return edit!.invitation;
}

void main() {
  setUpAll(loadApp);

  group('the design', () {
    testWidgets('says its name, how it opens and what floats over it, and offers two ways on', (t) async {
      await openGallery(t, at: AppRoutes.design('emerald_noor_nikah'));
      final design = appCatalog.find('emerald_noor_nikah')!;
      expect(find.text(design.name), findsOneWidget);
      expect(find.text(design.reveal.label), findsOneWidget);
      expect(find.text(design.ambient.label), findsOneWidget);
      expect(find.text('Free'), findsOneWidget);
      expect(find.bySemanticsLabel(design.subtitle), findsOneWidget, reason: 'the picture is described');
      expect(_button(t, 'Use this design').kind, GlassButtonKind.primary);
      expect(_button(t, 'Try the entrance').kind, GlassButtonKind.secondary);
      expect(t.widget<ArtPage>(find.byType(ArtPage)).template, design, reason: 'the screen takes its light from it');
      expect(screenReadings(t), lessThanOrEqualTo(2));

      await press(t, 'Try the entrance');
      expect(addressOf(t), AppRoutes.designPreview(design.id, occasionId: design.occasions.first.id));
    });

    testWidgets('a design for two occasions lets the person say which, and keeps the answer', (t) async {
      await openGallery(t, at: AppRoutes.design(_peony));
      expect(find.widgetWithText(GlassChip, 'Wedding'), findsOneWidget);
      await t.tap(find.widgetWithText(GlassChip, 'Engagement'));
      await settle(t, 600);
      await t.restartAndRestore();
      await settle(t, 900);
      expect(t.widget<GlassChip>(find.widgetWithText(GlassChip, 'Engagement')).selected, isTrue);
      await press(t, 'Try the entrance');
      expect(addressOf(t), AppRoutes.designPreview(_peony, occasionId: 'engagement'));
    });

    testWidgets('the occasion chosen in the gallery comes along', (t) async {
      await openGallery(t, at: AppRoutes.design(_peony, occasionId: 'engagement'));
      expect(t.widget<GlassChip>(find.widgetWithText(GlassChip, 'Engagement')).selected, isTrue);
    });

    testWidgets('a design that is gone says so and leads back to the designs', (t) async {
      await openGallery(t, at: AppRoutes.design('no_such_design'), wait: false);
      await settle(t, 1200);
      expect(find.text('Nothing here any more'), findsNothing, reason: 'the server may still know it');
      await settle(t, 2400);
      expect(find.text('Nothing here any more'), findsOneWidget);
      await press(t, 'See the designs');
      expect(find.byType(GalleryScreen), findsOneWidget);
      expect(find.byType(DesignScreen), findsNothing);
    });

    testWidgets('without the designs it says why and tries again', (t) async {
      var tries = 0;
      await openGallery(
        t,
        at: AppRoutes.design(_peony),
        overrides: [
          catalogProvider.overrideWith(
            (ref) => tries++ == 0 ? Stream<Catalog>.error(AppFailure.dailyLimit) : Stream.value(appCatalog),
          ),
        ],
      );
      expect(find.text('A very busy day'), findsOneWidget);
      expect(find.text('Use this design'), findsNothing);
      await press(t, 'Try again');
      expect(find.text('Use this design'), findsOneWidget);
    });
  });

  group('Pro', () {
    testWidgets('a design the account cannot use says the approved sentence and nothing else', (t) async {
      final demo = await openGallery(t, at: AppRoutes.design(_darbar));
      expect(find.text(TierMark.lockedSentence), findsOneWidget);
      expect(find.text('Use this design'), findsNothing);
      expect(find.text('Try the entrance'), findsOneWidget);
      expect(paymentWords.firstMatch(wordsOn(t))?[0], isNull);
      final said = wordsOn(t).toLowerCase();
      for (final word in ['unlock it', 'get pro', 'go pro', 'website', 'refresh']) {
        expect(said, isNot(contains(word)));
      }

      // The server says the account is Pro now: the design opens by itself.
      demo.account.value = demo.account.value.copyWith(proActive: true);
      await settle(t, 600);
      expect(find.text(TierMark.lockedSentence), findsNothing);
      expect(find.text('Use this design'), findsOneWidget);
    });

    testWidgets('a Pro account uses it like any other', (t) async {
      await openGallery(t, at: AppRoutes.design(_darbar), pro: true);
      expect(find.text(TierMark.lockedSentence), findsNothing);
      await press(t, 'Use this design');
      expect((await _opened(t)).templateId, _darbar);
    });

    testWidgets('while the account is not known, nothing is promised and nothing refused', (t) async {
      var tries = 0;
      final demo = demoBackend(pro: true);
      await openGallery(
        t,
        backend: demo,
        at: AppRoutes.design(_darbar),
        overrides: [
          accountProvider.overrideWith(
            (ref) => tries++ == 0 ? Stream<UserAccount?>.error(AppFailure.offline) : demo.account.watch(),
          ),
        ],
      );
      expect(find.text(TierMark.lockedSentence), findsNothing);
      expect(find.text('Use this design'), findsNothing);
      expect(find.text('You are offline. This is what your phone has.'), findsOneWidget);
      await press(t, 'Try again');
      expect(find.text('Use this design'), findsOneWidget);
    });
  });

  group('fill once', () {
    testWidgets('with the details known, one press opens the studio with the names in place', (t) async {
      await openGallery(t, at: AppRoutes.design(_peony));
      await press(t, 'Use this design');
      expect(find.byType(GlassField), findsNothing, reason: 'nothing is asked twice');
      final invitation = await _opened(t);
      expect(invitation.templateId, _peony);
      expect(invitation.details.occasion, _wedding);
      expect(invitation.details.displayNames, 'Ananya & Rohan');

      expect(await pressBack(t), isTrue);
      expect(find.byType(GalleryScreen), findsOneWidget);
      expect(find.byType(DesignScreen), findsNothing, reason: 'back does not lead to a second invitation');
    });

    testWidgets('the first design of an occasion asks for its essentials only, as its form names them', (t) async {
      final demo = await openGallery(t, at: AppRoutes.design(_peony), seeded: false);
      final design = appCatalog.find(_peony)!;
      await press(t, 'Use this design');

      final plan = FieldPlan.of(_wedding, hosts: design.hosts);
      final essentials = essentialsOf(plan);
      expect(_asked(t), [for (final spec in essentials) spec.label]);
      expect(essentials.length, lessThan(5));
      expect(essentials.every((spec) => spec.required), isTrue);
      expect(essentials.any((spec) => spec.kind == FieldKind.link), isFalse, reason: 'the link belongs to publishing');
      expect(_button(t, 'Continue').onPressed, isNull, reason: 'nothing can carry names that are not there');
      expect(paymentWords.firstMatch(wordsOn(t))?[0], isNull);

      final names = [for (final spec in essentials) if (spec.kind == FieldKind.text) spec];
      await t.enterText(_field(names.first.label), 'Meera');
      await settle(t, 200);
      expect(_button(t, 'Continue').onPressed, names.length == 1 ? isNotNull : isNull);
      await t.enterText(_field(names.last.label), 'कबीर');
      await settle(t, 200);
      expect(_button(t, 'Continue').onPressed, isNotNull, reason: 'the date can wait');

      final date = essentials.firstWhere((spec) => spec.kind == FieldKind.date);
      await t.tap(find.widgetWithText(GlassField, date.label));
      await settle(t, 900);
      await press(t, 'OK');
      expect(_typed(t, date.label), longDate(dateText(DateTime.now())));

      await press(t, 'Continue', wait: 1600);
      final invitation = await _opened(t);
      expect(invitation.details.name1, 'Meera');
      expect(invitation.details.name2, 'कबीर');
      expect(invitation.details.date, dateText(DateTime.now()));

      // From now on the details are theirs everywhere.
      final filled = demo.profiles.value[_wedding]!;
      expect(filled.displayNames, 'Meera & कबीर');
      expect(PosterNames.ofPerson(appCatalog.find('emerald_noor_nikah')!, demo.profiles.value).all, ['Meera', 'कबीर']);
      await pressBack(t);
      expect(find.text('Meera & कबीर, ${longDate(filled.date)}'), findsOneWidget);

      // And the next design of that occasion is one press.
      await t.tap(find.byType(TemplateCard).first);
      await settle(t, 1200);
      await press(t, 'Use this design');
      expect(find.byType(GlassField), findsNothing);
      expect((await _opened(t)).details.displayNames, 'Meera & कबीर');
    });

    testWidgets('names known from the wedding are filled in for the haldi, and kept for it', (t) async {
      final demo = await openGallery(t, at: AppRoutes.design(_genda));
      expect(demo.profiles.value.containsKey(_haldi), isFalse);
      await press(t, 'Use this design');

      final essentials = essentialsOf(FieldPlan.of(_haldi, hosts: appCatalog.find(_genda)!.hosts));
      final names = [for (final spec in essentials) if (spec.kind == FieldKind.text) spec];
      expect(_typed(t, names.first.label), 'Ananya');
      expect(_typed(t, names.last.label), 'Rohan');
      expect(_button(t, 'Continue').onPressed, isNotNull);

      await press(t, 'Continue', wait: 1600);
      final invitation = await _opened(t);
      expect(invitation.details.occasion, _haldi);
      expect(invitation.details.displayNames, 'Ananya & Rohan');
      expect(demo.profiles.value[_haldi]?.displayNames, 'Ananya & Rohan', reason: 'asked once for this occasion');
      expect(demo.profiles.value[_wedding]?.date, isNotEmpty, reason: 'the wedding keeps its own date');
    });

    testWidgets('the occasion chosen on the design is the one that is filled in and opened', (t) async {
      final demo = await openGallery(t, at: AppRoutes.design(_peony));
      await t.tap(find.widgetWithText(GlassChip, 'Engagement'));
      await settle(t, 600);
      await press(t, 'Use this design');
      expect(find.byType(GlassField), findsWidgets, reason: 'the engagement was never filled in');
      await press(t, 'Continue', wait: 1600);
      expect((await _opened(t)).details.occasion, _engagement);
      expect(demo.profiles.value[_engagement]?.displayNames, 'Ananya & Rohan');
    });

    testWidgets('closing the short form starts nothing', (t) async {
      final demo = await openGallery(t, at: AppRoutes.design(_peony), seeded: false);
      await press(t, 'Use this design');
      expect(find.byType(GlassField), findsWidgets);
      await pressBack(t);
      expect(find.byType(GlassField), findsNothing);
      expect(addressOf(t), AppRoutes.design(_peony));
      expect(demo.invitations.value, isEmpty);
      expect(_button(t, 'Use this design').busy, isFalse);
    });

    testWidgets('what was typed is there again after Android closed the app', (t) async {
      final demo = await openGallery(t, at: AppRoutes.design(_peony), seeded: false);
      await press(t, 'Use this design');
      final first = _asked(t).first;
      await t.enterText(_field(first), 'Meera');
      // The phone keeps a change a second after it was made.
      await settle(t, 1400);
      await closeApp(t);

      await openGallery(t, backend: demo, at: AppRoutes.design(_peony));
      await press(t, 'Use this design');
      expect(_typed(t, first), 'Meera');
      await pressBack(t);
    });

    testWidgets('the short form stays above the keyboard on a small phone with large text', (t) async {
      await openGallery(t, at: AppRoutes.design(_peony), seeded: false, window: Window.small, textScale: 2);
      await press(t, 'Use this design');
      await t.tap(_field(_asked(t).first));
      await setKeyboard(t, 260);
      final field = t.getRect(_field(_asked(t).first));
      expect(field.bottom, lessThanOrEqualTo(Window.small.height - 260));
      await setKeyboard(t, 0);
      await pressBack(t);
    });
  });

  group('the poster', () {
    Finder flying(String id) =>
        find.byWidgetPredicate((w) => w is TemplatePoster && w.template.id == id && w.radius == 40);

    testWidgets('lifts out of the card that was pressed, lands as the large poster, and sinks back', (t) async {
      await openGallery(t);
      final card = find.descendant(of: find.byType(SliverGrid), matching: find.byType(TemplateCard)).at(1);
      final id = t.widget<TemplateCard>(card).template.id;
      final from = t.getRect(card);
      await t.tap(card);
      await t.pump();
      await t.pump(const Duration(milliseconds: 40));
      final sizes = <double>[];
      for (var i = 0; i < 16; i++) {
        await t.pump(const Duration(milliseconds: 40));
        expect(flying(id), findsOneWidget, reason: 'one poster on the screen at every moment of the way');
        sizes.add(t.getSize(flying(id)).height);
      }
      await settle(t, 600);
      final to = t.getRect(flying(id));
      expect(find.byType(DesignScreen), findsOneWidget);
      expect(to.height, greaterThan(from.height * 1.5), reason: 'the poster is large');
      expect(sizes.first, lessThan(to.height * .8), reason: 'it starts near the size of the card');
      expect(sizes.reduce((a, b) => a > b ? a : b), greaterThan(to.height), reason: 'a spring goes a little too far');
      expect(sizes.last, moreOrLessEquals(to.height, epsilon: 2));

      expect(await pressBack(t), isTrue);
      expect(find.byType(DesignScreen), findsNothing);
      expect(t.getRect(card), from, reason: 'the card is back in its place');
    });

    testWidgets('a design opened by a link simply stands there', (t) async {
      await openGallery(t, at: AppRoutes.design(_peony), wait: false);
      await t.pump();
      await t.pump(const Duration(milliseconds: 80));
      expect(flying(_peony), findsOneWidget);
      await settle(t, 1200);
    });

    testWidgets('fits every window, also with text at 200 %, and the panel is never cut off', (t) async {
      for (final MapEntry(key: name, value: window) in Window.all.entries) {
        for (final scale in [1.0, 2.0]) {
          await openGallery(t, at: AppRoutes.design(_darbar), window: window, textScale: scale);
          final poster = t.getSize(flying(_darbar));
          expect(poster.height, greaterThanOrEqualTo(220), reason: '$name at $scale');
          expect(poster.width / poster.height, moreOrLessEquals(390 / 560, epsilon: .01), reason: '$name at $scale');
          final entrance = find.text('Try the entrance');
          await t.ensureVisible(entrance);
          await settle(t, 400);
          expect(t.getRect(entrance).bottom, lessThanOrEqualTo(window.height), reason: '$name at $scale');
          await closeApp(t);
        }
      }
    });
  });
}
