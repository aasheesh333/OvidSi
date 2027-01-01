import 'dart:ui' as ui;

import 'package:flutter/rendering.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:ovidsi/core/core.dart';
import 'package:ovidsi/dev/glass_gallery.dart';

import 'support.dart';

const _tabs = [
  DropletTab(icon: OvIcons.sparkles, label: 'Templates'),
  DropletTab(icon: OvIcons.bookHeart, label: 'My Pages'),
  DropletTab(icon: OvIcons.userRound, label: 'Account'),
];

/// Independent readings of the screen: surfaces that share a key count once.
int _readings(WidgetTester t) {
  final keys = <Object>{};
  void visit(Layer? layer) {
    for (; layer != null; layer = layer.nextSibling) {
      if (layer is BackdropFilterLayer) keys.add(layer.backdropKey ?? layer);
      if (layer is ContainerLayer) visit(layer.firstChild);
    }
  }

  // ignore: invalid_use_of_protected_member
  visit(t.binding.renderViews.first.layer);
  return keys.length;
}

void main() {
  setUpAll(loadKit);

  group('buttons', () {
    testWidgets('tap, keyboard, label and size', (t) async {
      setPhone(t);
      var taps = 0;
      final focus = FocusNode();
      addTearDown(focus.dispose);
      await t.pumpWidget(
        host(
          GlassPressable(
            onPressed: () => taps++,
            semanticLabel: 'Close',
            focusNode: focus,
            child: const SizedBox.square(dimension: 20),
          ),
        ),
      );
      expect(t.getSize(find.byType(GlassPressable)), const Size(48, 48));
      await t.tap(find.bySemanticsLabel('Close'));
      focus.requestFocus();
      await t.pump();
      await t.sendKeyEvent(LogicalKeyboardKey.enter);
      await settle(t, 800);
      expect(taps, 2);
      expect(
        t.getSemantics(find.bySemanticsLabel('Close')),
        isSemantics(label: 'Close', isButton: true, isEnabled: true, hasTapAction: true, isFocusable: true),
      );
    });

    testWidgets('disabled and busy buttons do nothing', (t) async {
      setPhone(t);
      var taps = 0;
      await t.pumpWidget(
        host(
          Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              const GlassButton(label: 'Next', onPressed: null),
              GlassButton(label: 'Saving', busy: true, onPressed: () => taps++),
            ],
          ),
        ),
      );
      await t.tap(find.text('Next'));
      await t.tap(find.text('Saving'));
      expect(taps, 0);
      expect(
        t.getSemantics(find.bySemanticsLabel('Next')),
        isSemantics(isButton: true, hasEnabledState: true, isEnabled: false),
      );
    });
  });

  group('droplet controls', () {
    Widget bar(ValueNotifier<int> index) => ValueListenableBuilder(
      valueListenable: index,
      builder: (_, i, _) => DropletTabBar(tabs: _tabs, index: i, onChanged: (v) => index.value = v),
    );

    testWidgets('tab bar: tap, drag, semantics', (t) async {
      setPhone(t);
      final index = ValueNotifier(0);
      await t.pumpWidget(host(bar(index)));
      await t.tap(find.text('My Pages'));
      await settle(t);
      expect(index.value, 1);
      expect(
        t.getSemantics(find.bySemanticsLabel('My Pages')),
        isSemantics(label: 'My Pages', isSelected: true, hasTapAction: true, role: ui.SemanticsRole.tab),
      );
      final drag = await t.startGesture(t.getCenter(find.text('My Pages')));
      for (var i = 0; i < 12; i++) {
        await drag.moveBy(const Offset(10, 0));
        await t.pump(const Duration(milliseconds: 16));
      }
      await drag.up();
      await settle(t);
      expect(index.value, 2);
      t.semantics.tap(find.semantics.byLabel('Templates'));
      await settle(t);
      expect(index.value, 0);
    });

    testWidgets('arrow keys move the drop', (t) async {
      setPhone(t);
      final index = ValueNotifier(0);
      await t.pumpWidget(host(bar(index)));
      await t.sendKeyEvent(LogicalKeyboardKey.tab);
      await t.pump();
      await t.sendKeyEvent(LogicalKeyboardKey.arrowRight);
      await settle(t);
      expect(index.value, 1);
    });

    testWidgets('reduced motion cuts to the new tab', (t) async {
      setPhone(t);
      final index = ValueNotifier(0);
      await t.pumpWidget(host(bar(index), reducedMotion: true));
      await t.pump(const Duration(seconds: 1));
      await t.tap(find.text('Account'));
      await t.pump();
      expect(t.hasRunningAnimations, isFalse);
      expect(index.value, 2);
    });

    testWidgets('segmented control scrolls when large text does not fit', (t) async {
      setPhone(t, size: const Size(320, 640));
      var value = 'a';
      await t.pumpWidget(
        host(
          textScale: 2,
          StatefulBuilder(
            builder: (_, setState) => GlassSegmented(
              label: 'Order of names',
              options: const {'a': 'Both families', 'b': 'First side', 'c': 'Second side'},
              value: value,
              onChanged: (v) => setState(() => value = v),
            ),
          ),
        ),
      );
      await t.pump();
      t.semantics.tap(find.semantics.byLabel('Second side'));
      await settle(t);
      expect(value, 'c');
      expect(t.getRect(find.text('Second side')).right, lessThan(320));
    });

    testWidgets('section slider keeps 46 dp or more per section on a narrow phone', (t) async {
      setPhone(t, size: const Size(320, 640));
      await t.pumpWidget(
        host(
          DropletSlider(
            label: 'Sections',
            sections: [for (var i = 0; i < 7; i++) DropletTab(icon: OvIcons.heart, label: 'Section $i')],
            index: 6,
            onChanged: (_) {},
          ),
        ),
      );
      await settle(t, 400);
      final last = find.bySemanticsLabel('Section 6');
      expect(t.getSize(last).width, greaterThanOrEqualTo(46));
      expect(t.getRect(last).right, lessThanOrEqualTo(320));
    });
  });

  group('field', () {
    testWidgets('label, limit, counter and error are available to everyone', (t) async {
      setPhone(t);
      final text = TextEditingController();
      addTearDown(text.dispose);
      await t.pumpWidget(
        host(GlassField(label: 'Blessing', controller: text, maxLength: 10, error: 'Please shorten this')),
      );
      // The whole well takes the tap, not only the line of text.
      await t.tapAt(t.getTopLeft(find.byType(GlassField)) + const Offset(200, 14));
      await t.pump();
      expect(t.testTextInput.isVisible, isTrue);
      t.testTextInput.enterText('123456789012345');
      await t.pump();
      expect(text.text, '1234567890');
      expect(find.text('10/10'), findsOneWidget);
      final node = t.getSemantics(find.byType(EditableText));
      expect(node, isSemantics(isTextField: true, value: '1234567890'));
      expect(node.label, contains('Blessing'));
      expect(find.semantics.byLabel('Please shorten this'), isSemantics(isLiveRegion: true));
      expect(t.getSize(find.byType(GlassSurface)).height, greaterThanOrEqualTo(48));
    });

    testWidgets('a picking field opens its picker and no keyboard', (t) async {
      setPhone(t);
      var opened = 0;
      await t.pumpWidget(host(GlassField(label: 'Date', onTap: () => opened++)));
      await t.tap(find.byType(GlassField));
      await t.pump();
      expect(opened, 1);
      expect(t.testTextInput.isVisible, isFalse);
    });
  });

  testWidgets('toggle row flips by tap and by assistive technology', (t) async {
    setPhone(t);
    var on = false;
    await t.pumpWidget(
      host(
        StatefulBuilder(
          builder: (_, setState) =>
              GlassToggleRow(title: 'Countdown', value: on, onChanged: (v) => setState(() => on = v)),
        ),
      ),
    );
    await t.tap(find.text('Countdown'));
    await settle(t, 800);
    expect(on, isTrue);
    expect(t.getSemantics(find.bySemanticsLabel('Countdown')), isSemantics(isToggled: true, hasTapAction: true));
    t.semantics.tap(find.semantics.byLabel('Countdown'));
    await settle(t, 800);
    expect(on, isFalse);
  });

  group('sheet', () {
    Future<Future<String?>> open(WidgetTester t, {bool dismissible = true, int lines = 2}) async {
      setPhone(t);
      await t.pumpWidget(host(const SizedBox()));
      final result = showGlassSheet<String>(
        t.element(find.byType(ArtworkBackdrop)),
        label: 'Details',
        dismissible: dismissible,
        builder: (context) => Column(
          children: [
            for (var i = 0; i < lines; i++) SizedBox(height: 60, child: Text('Line $i')),
            GlassButton(label: 'Use', onPressed: () => Navigator.pop(context, 'used')),
          ],
        ),
      );
      await settle(t);
      return result;
    }

    testWidgets('gives back a value', (t) async {
      final result = await open(t);
      await t.tap(find.text('Use'));
      await settle(t);
      expect(await result, 'used');
      expect(find.text('Line 0'), findsNothing);
    });

    testWidgets('a pull closes it, a short pull does not', (t) async {
      await open(t);
      final home = t.getTopLeft(find.text('Line 0'));
      await t.drag(find.text('Line 0'), const Offset(0, 30));
      await settle(t);
      expect(t.getTopLeft(find.text('Line 0')), offsetMoreOrLessEquals(home, epsilon: .5));
      await t.fling(find.text('Line 0'), const Offset(0, 120), 1500);
      await settle(t);
      expect(find.text('Line 0'), findsNothing);
    });

    testWidgets('tall content scrolls first and closes from its top', (t) async {
      await open(t, lines: 30);
      await t.drag(find.text('Line 5'), const Offset(0, -300));
      await settle(t);
      expect(t.getTopLeft(find.text('Line 8')).dy, lessThan(400));
      await t.drag(find.text('Line 9'), const Offset(0, 250));
      await settle(t);
      expect(find.text('Line 9'), findsOneWidget);
      await t.fling(find.text('Line 4'), const Offset(0, 300), 2000);
      await settle(t);
      expect(find.text('Line 4'), findsNothing);
    });

    testWidgets('a required sheet stays', (t) async {
      await open(t, dismissible: false);
      await t.tapAt(const Offset(195, 60));
      await t.fling(find.text('Line 0'), const Offset(0, 200), 2000);
      await settle(t);
      expect(find.text('Line 0'), findsOneWidget);
    });

    testWidgets('moves above the keyboard', (t) async {
      await open(t);
      t.view.viewInsets = const FakeViewPadding(bottom: 600);
      await settle(t, 200);
      expect(t.getRect(find.text('Use')).bottom, lessThan(844 - 300));
    });
  });

  testWidgets('dialog answers with the chosen action', (t) async {
    setPhone(t);
    await t.pumpWidget(host(const SizedBox()));
    final result = showGlassDialog<bool>(
      t.element(find.byType(ArtworkBackdrop)),
      title: 'Take it down?',
      actions: const [GlassDialogAction('Yes', value: true), GlassDialogAction('No', value: false)],
    );
    await settle(t, 800);
    await t.tap(find.text('No'));
    await settle(t, 800);
    expect(await result, isFalse);
  });

  testWidgets('toast is announced, replaced by the next one, and leaves by itself', (t) async {
    setPhone(t);
    await t.pumpWidget(host(const SizedBox()));
    final context = t.element(find.byType(ArtworkBackdrop));
    GlassToast.show(context, 'Link copied');
    await settle(t, 400);
    expect(find.semantics.byLabel('Link copied'), isSemantics(isLiveRegion: true));
    final words = t.widget<RichText>(find.descendant(of: find.text('Link copied'), matching: find.byType(RichText)));
    expect(words.text.style?.decoration, anyOf(isNull, TextDecoration.none));
    GlassToast.show(context, 'Draft saved', kind: GlassToastKind.success);
    await settle(t, 400);
    expect(find.text('Link copied'), findsNothing);
    await settle(t, 6000);
    expect(find.text('Draft saved'), findsNothing);
  });

  for (final reduced in [false, true]) {
    testWidgets('liquid button fills, then settles${reduced ? ' without movement' : ''}', (t) async {
      setPhone(t);
      var settled = 0;
      Widget at(double? progress, {bool done = false}) => host(
        reducedMotion: reduced,
        LiquidFillButton(
          label: 'Publish',
          workingLabel: 'Publishing',
          doneLabel: 'Your page is live',
          progress: progress,
          done: done,
          onPressed: () {},
          onSettled: () => settled++,
        ),
      );
      await t.pumpWidget(at(null));
      await t.pumpWidget(at(.4));
      await settle(t, 1200);
      expect(find.semantics.byLabel('Publishing'), isSemantics(value: '40%', isLiveRegion: true));
      if (reduced) expect(t.hasRunningAnimations, isFalse);
      await t.pumpWidget(at(1, done: true));
      await settle(t, 2000);
      expect(settled, 1);
      expect(find.semantics.byLabel('Your page is live'), findsOne);
      expect(t.hasRunningAnimations, isFalse);
    });
  }

  group('glass', () {
    testWidgets('high contrast and "off" draw no filter at all', (t) async {
      setPhone(t);
      const card = GlassCard(live: true, child: Text('Card'));
      await t.pumpWidget(host(card));
      expect(_readings(t), 1);
      await t.pumpWidget(host(card, highContrast: true));
      expect(_readings(t), 0);
      await t.pumpWidget(host(card, level: GlassLevel.off));
      expect(_readings(t), 0);
    });

    /// The colour of the picture on screen at [at], in logical pixels.
    Future<Color> colourAt(WidgetTester t, Offset at) async {
      // ignore: invalid_use_of_protected_member
      final layer = t.binding.renderViews.first.layer! as OffsetLayer;
      // The whole picture is drawn, as a crop would move the lens away from what it reads.
      final ratio = t.view.devicePixelRatio;
      final screen = Offset.zero & t.view.physicalSize;
      final pixels = await t.runAsync(() async {
        final image = await layer.toImage(screen);
        final data = await image.toByteData();
        image.dispose();
        return data!;
      });
      final p = ((at.dy * ratio).round() * screen.width.round() + (at.dx * ratio).round()) * 4;
      return Color.fromARGB(255, pixels!.getUint8(p), pixels.getUint8(p + 1), pixels.getUint8(p + 2));
    }

    double contrast(Color a, Color b) {
      final (x, y) = (a.computeLuminance() + .05, b.computeLuminance() + .05);
      return x > y ? x / y : y / x;
    }

    testWidgets('text stays readable on every tone, even over white', (t) async {
      setPhone(t);
      for (final level in [GlassLevel.full, GlassLevel.balanced]) {
        for (final floating in [false, true]) {
          for (final tone in [GlassTone.smoked, GlassTone.clear, GlassTone.amber, GlassTone.ivory]) {
            for (final ground in [const Color(0xFFFFFFFF), const Color(0xFF000000)]) {
              await t.pumpWidget(
                GlassSettings(
                  level: level,
                  child: MaterialApp(
                    home: ColoredBox(
                      color: ground,
                      child: Center(
                        child: SizedBox(
                          width: 200,
                          height: 50,
                          child: GlassSurface(tone: tone, shape: GlassShape.pill, floating: floating, live: true),
                        ),
                      ),
                    ),
                  ),
                ),
              );
              await settle(t, 120);
              final behind = await colourAt(t, const Offset(195, 418));
              expect(
                contrast(tone.ink, behind),
                greaterThanOrEqualTo(4.5),
                reason: '$tone over $ground, floating $floating, $level: $behind',
              );
            }
          }
        }
      }
    });

    testWidgets('a group looks the same as separate surfaces', (t) async {
      setPhone(t);
      final colours = <List<Color>>[];
      for (final grouped in [false, true]) {
        const surfaces = Column(
          mainAxisAlignment: MainAxisAlignment.center,
          spacing: 40,
          children: [
            SizedBox(width: 300, height: 120, child: GlassSurface(live: true)),
            SizedBox(width: 300, height: 120, child: GlassSurface(live: true)),
          ],
        );
        await t.pumpWidget(
          host(
            Stack(
              alignment: Alignment.center,
              children: [
                Positioned.fill(
                  child: Image(image: artworks[1].painting, fit: BoxFit.cover),
                ),
                grouped ? const GlassGroup(child: surfaces) : surfaces,
              ],
            ),
          ),
        );
        await showPictures(t);
        expect(_readings(t), grouped ? 1 : 2);
        colours.add([
          for (final y in [330.0, 500.0]) await colourAt(t, Offset(120, y)),
        ]);
      }
      for (var i = 0; i < 2; i++) {
        expect(contrast(colours[0][i], colours[1][i]), lessThan(1.05));
      }
    });

    testWidgets('reduced motion stops every endless movement', (t) async {
      setPhone(t);
      t.platformDispatcher.accessibilityFeaturesTestValue = const FakeAccessibilityFeatures(disableAnimations: true);
      addTearDown(t.platformDispatcher.clearAccessibilityFeaturesTestValue);
      for (var page = 0; page < 3; page++) {
        await t.pumpWidget(GlassGalleryApp(artworks: artworks, page: page));
        await showPictures(t);
        expect(t.hasRunningAnimations, isFalse, reason: 'page $page');
        await t.pumpWidget(const SizedBox());
      }
    });

    testWidgets('a change of tier keeps what was typed', (t) async {
      setPhone(t);
      const card = GlassCard(live: true, child: GlassField(label: 'Name'));
      await t.pumpWidget(host(card));
      await t.enterText(find.byType(GlassField), 'Ananya');
      await t.pumpWidget(host(card, level: GlassLevel.off));
      expect(find.text('Ananya'), findsOneWidget);
    });

    testWidgets('no screen of the gallery reads the screen more than twice, plus the tab drop', (t) async {
      final lens = ui.ImageFilter.isShaderFilterSupported;
      for (final (page, most) in [(0, 2), (1, lens ? 4 : 3), (2, 2)]) {
        setPhone(t);
        await t.pumpWidget(GlassGalleryApp(artworks: artworks, page: page, level: GlassLevel.full));
        await settle(t, 800);
        expect(_readings(t), lessThanOrEqualTo(most), reason: 'page $page');
        await t.pumpWidget(const SizedBox());
      }
    });
  });

  test('palette reads template colours and survives bad ones', () {
    final palette = AmbientPalette.fromHex({'wash': '#C9707F', 'deep': 'red', 'accent': 4});
    expect(palette.wash, const Color(0xFFC9707F));
    expect(palette.deep, AmbientPalette.standard.deep);
  });

  testWidgets('spring overshoots, keeps its speed when sent elsewhere, and lands exactly', (t) async {
    final spring = SpringValue(vsync: t, spring: OvSprings.drop);
    addTearDown(spring.dispose);
    spring.to(100);
    var most = 0.0;
    await t.pump();
    for (var i = 0; i < 20; i++) {
      await t.pump(const Duration(milliseconds: 16));
      if (spring.value > most) most = spring.value;
    }
    expect(most, inInclusiveRange(104, 116));
    final speed = spring.velocity;
    spring.to(-50);
    expect(spring.velocity, closeTo(speed, 1));
    await settle(t, 1600);
    expect(spring.value, -50);
  });
}
