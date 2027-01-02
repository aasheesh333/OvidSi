import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:ovidsi/core/core.dart';

import 'support.dart';

/// The kit under the conditions a real phone brings: the narrowest and the widest windows, double text size,
/// Hindi, and no movement. An overflow or an exception fails a test by itself.
const _sizes = [Size(320, 568), Size(390, 844), Size(673, 841), Size(840, 1100)];

const _hindiTitle = 'शादी का निमंत्रण सभी मेहमानों के लिए तैयार है';
const _hindiLong =
    'हमारे परिवार की ओर से आपको सादर आमंत्रित किया जाता है। कृपया समय पर पधारकर वर-वधू को आशीर्वाद दें और '
    'समारोह की शोभा बढ़ाएँ।';
const _longWord = 'Thiruvananthapuramvivahamahotsavam';

Widget _everything({ValueChanged<String>? onEvent}) {
  void say(String what) => onEvent?.call(what);
  return OvColumn(
    child: ListView(
      padding: const EdgeInsets.fromLTRB(20, 40, 20, 140),
      children: [
        const OvHeading.display(_hindiTitle),
        const SizedBox(height: 12),
        const OvHeading(_longWord),
        const SizedBox(height: 12),
        GlassButton(label: _hindiTitle, icon: OvIcons.share2, onPressed: () => say('primary')),
        const SizedBox(height: 12),
        GlassButton.secondary(label: _hindiTitle, busy: true, onPressed: () {}),
        const SizedBox(height: 12),
        Align(
          alignment: Alignment.centerLeft,
          child: GlassButton.quiet(label: _hindiTitle, icon: OvIcons.trash2, color: OvColors.danger, onPressed: () {}),
        ),
        const SizedBox(height: 12),
        LiquidFillButton(label: _hindiTitle, icon: OvIcons.wandSparkles, onPressed: () {}),
        const SizedBox(height: 12),
        const LiquidFillButton(label: _hindiTitle, workingLabel: _hindiTitle, progress: .4, onPressed: null),
        const SizedBox(height: 12),
        const GlassField(
          label: _hindiTitle,
          hint: _hindiLong,
          helper: _hindiLong,
          maxLength: 20,
          icon: OvIcons.calendarHeart,
        ),
        const SizedBox(height: 12),
        GlassField(
          label: 'Page address',
          controller: TextEditingController(text: 'thiruvananthapuram-vivaha-mahotsavam-2027-family'),
          prefix: 'https://',
          suffix: '.ovidsi.com',
          error: _hindiLong,
        ),
        const SizedBox(height: 12),
        GlassField(
          label: _hindiTitle,
          controller: TextEditingController(text: _hindiLong),
          onTap: () => say('picker'),
        ),
        const SizedBox(height: 12),
        GlassToggleRow(title: _hindiTitle, detail: _hindiLong, value: true, onChanged: (_) {}),
        const SizedBox(height: 12),
        GlassChipRow<int>(
          label: 'Occasion',
          options: const {0: 'शादी', 1: 'जन्मदिन', 2: 'Housewarming and pooja', 3: 'नामकरण', 4: 'Party', 5: 'गरबा'},
          value: 2,
          onChanged: (_) {},
          padding: EdgeInsets.zero,
        ),
        const SizedBox(height: 12),
        GlassSegmented<int>(
          label: 'Whose side',
          options: const {0: 'दोनों परिवार', 1: 'पहला परिवार', 2: 'दूसरा परिवार'},
          value: 1,
          onChanged: (_) {},
        ),
        const SizedBox(height: 12),
        DropletSlider(
          label: 'Section',
          sections: const [
            DropletTab(icon: OvIcons.link, label: 'Link'),
            DropletTab(icon: OvIcons.heart, label: 'People'),
            DropletTab(icon: OvIcons.calendarHeart, label: 'When'),
            DropletTab(icon: OvIcons.shirt, label: 'Guests'),
            DropletTab(icon: OvIcons.image, label: 'Photos'),
            DropletTab(icon: OvIcons.partyPopper, label: 'Events'),
            DropletTab(icon: OvIcons.wandSparkles, label: 'Extras'),
          ],
          index: 3,
          onChanged: (_) {},
        ),
        const SizedBox(height: 12),
        Wrap(
          spacing: 10,
          runSpacing: 10,
          children: [
            GlassIconButton(icon: OvIcons.chevronLeft, label: 'Back', onPressed: () {}),
            const GlassIconButton(icon: OvIcons.share2, label: 'Share', onPressed: null),
            const GlassChip(label: _hindiTitle, dot: OvColors.live),
            GlassChip(label: _hindiTitle, icon: OvIcons.heart, selected: true, onPressed: () {}),
            GlassToggle(label: 'RSVP', value: false, onChanged: (_) {}),
            const GlassProgressRing(),
            const GlassProgressRing(value: .6, size: 64, child: Text('60')),
          ],
        ),
        const SizedBox(height: 12),
        GlassCard(
          semanticLabel: _hindiTitle,
          onPressed: () => say('card'),
          child: const Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              OvHeading(_hindiTitle),
              Text(_hindiLong),
              SizedBox(height: 12),
              SkeletonGroup(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [Skeleton(height: 18), SizedBox(height: 8), Skeleton(width: 140, height: 14)],
                ),
              ),
            ],
          ),
        ),
      ],
    ),
  );
}

Widget _withTabs(Widget page) => Stack(
  children: [
    Positioned.fill(child: page),
    Positioned(
      left: 0,
      right: 0,
      bottom: 0,
      child: SafeArea(
        child: Center(
          child: DropletTabBar(
            tabs: const [
              DropletTab(icon: OvIcons.sparkles, label: 'टेम्पलेट'),
              DropletTab(icon: OvIcons.bookHeart, label: 'मेरे पेज'),
              DropletTab(icon: OvIcons.userRound, label: 'खाता'),
            ],
            index: 1,
            onChanged: (_) {},
          ),
        ),
      ),
    ),
  ],
);

/// Scrolls through the whole page, so that every part is laid out and painted once.
Future<void> _scrollThrough(WidgetTester t) async {
  final list = find.byType(Scrollable).first;
  for (var i = 0; i < 40; i++) {
    final position = t.state<ScrollableState>(list).position;
    if (position.pixels >= position.maxScrollExtent) break;
    position.jumpTo((position.pixels + 300).clamp(0, position.maxScrollExtent).toDouble());
    await t.pump(const Duration(milliseconds: 40));
    expect(t.takeException(), isNull, reason: 'at ${position.pixels.round()}');
  }
}

void main() {
  setUpAll(loadKit);

  group('every control fits', () {
    for (final size in _sizes) {
      for (final scale in [1.0, 2.0]) {
        for (final level in [GlassLevel.full, GlassLevel.off]) {
          final name = '${size.width.round()}x${size.height.round()}, text $scale, glass ${level.name}';
          testWidgets(name, (t) async {
            setPhone(t, size: size);
            await t.pumpWidget(
              host(_withTabs(_everything()), textScale: scale, level: level, reducedMotion: level == GlassLevel.off),
            );
            await settle(t, 400);
            expect(t.takeException(), isNull);
            await _scrollThrough(t);
          });
        }
      }
    }
  });

  testWidgets('targets are 48 dp and named at 320 dp with double text', (t) async {
    final handle = t.ensureSemantics();
    setPhone(t, size: _sizes.first);
    await t.pumpWidget(host(_withTabs(_everything()), textScale: 2));
    await settle(t, 400);
    for (var i = 0; i < 12; i++) {
      await expectLater(t, meetsGuideline(androidTapTargetGuideline));
      await expectLater(t, meetsGuideline(labeledTapTargetGuideline));
      final position = t.state<ScrollableState>(find.byType(Scrollable).first).position;
      if (position.pixels >= position.maxScrollExtent) break;
      position.jumpTo((position.pixels + 420).clamp(0, position.maxScrollExtent).toDouble());
      await settle(t, 120);
    }
    handle.dispose();
  });

  testWidgets('a dialog with three answers stays on a small phone with double text', (t) async {
    setPhone(t, size: _sizes.first);
    await t.pumpWidget(host(const SizedBox(), textScale: 2));
    final answer = showGlassDialog<String>(
      t.element(find.byType(ArtworkBackdrop)),
      title: _hindiTitle,
      message: _hindiLong,
      icon: OvIcons.trash2,
      actions: const [
        GlassDialogAction('हाँ, इसे हमेशा के लिए हटा दें', value: 'delete', kind: GlassButtonKind.primary),
        GlassDialogAction('Take the page down only', value: 'down'),
        GlassDialogAction('रहने दें', value: 'keep', kind: GlassButtonKind.quiet),
      ],
    );
    await settle(t, 900);
    expect(t.takeException(), isNull);
    final last = find.bySemanticsLabel('रहने दें');
    await t.ensureVisible(last);
    await settle(t, 200);
    final screen = Offset.zero & _sizes.first;
    expect(screen.contains(t.getCenter(last)), isTrue, reason: 'the last answer can be reached');
    await t.tap(last);
    await settle(t, 900);
    expect(await answer, 'keep');
  });

  testWidgets('a long toast with an action fits 320 dp with double text', (t) async {
    setPhone(t, size: _sizes.first);
    await t.pumpWidget(host(const SizedBox(), textScale: 2));
    var undone = false;
    GlassToast.show(
      t.element(find.byType(ArtworkBackdrop)),
      _hindiLong,
      kind: GlassToastKind.problem,
      action: 'वापस लें',
      onAction: () => undone = true,
    );
    await settle(t, 800);
    expect(t.takeException(), isNull);
    final toast = t.getRect(find.text(_hindiLong));
    expect(toast.left, greaterThanOrEqualTo(0));
    expect(toast.right, lessThanOrEqualTo(320));
    await t.tap(find.bySemanticsLabel('वापस लें'));
    expect(undone, isTrue);
    await settle(t, 1200);
    expect(find.text(_hindiLong), findsNothing);
  });

  testWidgets('a tall sheet scrolls on a small phone with double text and keeps its field above the keyboard', (
    t,
  ) async {
    setPhone(t, size: _sizes.first);
    await t.pumpWidget(host(const SizedBox(), textScale: 2));
    showGlassSheet<void>(
      t.element(find.byType(ArtworkBackdrop)),
      label: _hindiTitle,
      builder: (_) => Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        mainAxisSize: MainAxisSize.min,
        children: [
          const OvHeading(_hindiTitle),
          const Text(_hindiLong),
          const SizedBox(height: 12),
          const GlassField(label: _hindiTitle, key: ValueKey('name')),
          const SizedBox(height: 12),
          GlassToggleRow(title: _hindiTitle, detail: _hindiLong, value: true, onChanged: (_) {}),
          const SizedBox(height: 12),
          GlassButton(label: _hindiTitle, onPressed: () {}),
        ],
      ),
    ).ignore();
    await settle(t, 1200);
    expect(t.takeException(), isNull);
    await t.ensureVisible(find.byKey(const ValueKey('name')));
    await settle(t, 200);
    await t.tap(find.byKey(const ValueKey('name')));
    t.view.viewInsets = const FakeViewPadding(bottom: 260 * 2);
    await settle(t, 800);
    expect(t.takeException(), isNull);
    final typing = t.getRect(find.byType(EditableText));
    expect(typing.top, greaterThanOrEqualTo(0));
    expect(typing.bottom, lessThanOrEqualTo(568 - 260), reason: 'the line being typed is not under the keyboard');
  });

  group('at rest', () {
    Widget quiet() => _withTabs(
      OvColumn(
        child: ListView(
          padding: const EdgeInsets.all(20),
          children: [
            const OvHeading.display('Invitations'),
            GlassButton(label: 'Publish', onPressed: () {}),
            const SizedBox(height: 12),
            LiquidFillButton(label: 'Publish', onPressed: () {}),
            const SizedBox(height: 12),
            const GlassField(label: 'Name'),
            const SizedBox(height: 12),
            GlassToggleRow(title: 'RSVP', value: true, onChanged: (_) {}),
            const SizedBox(height: 12),
            GlassSegmented<int>(label: 'Side', options: const {0: 'Both', 1: 'First'}, value: 0, onChanged: (_) {}),
            const SizedBox(height: 12),
            const GlassProgressRing(value: .4),
            const SizedBox(height: 12),
            const EntranceStagger(children: [GlassCard(child: Text('One')), GlassCard(child: Text('Two'))]),
          ],
        ),
      ),
    );

    for (final level in GlassLevel.values) {
      testWidgets('nothing asks for another frame, glass ${level.name}', (t) async {
        setPhone(t);
        await t.pumpWidget(host(quiet(), level: level));
        await settle(t, 3000);
        expect(t.binding.hasScheduledFrame, isFalse, reason: 'a screen without endless movement must go to sleep');
        expect(t.binding.transientCallbackCount, 0);
      });
    }

    /// Counts how often a neighbour in the same layer is painted while [act] runs for a second and a half.
    /// With [measured] the page sits in a LayoutBuilder, as an adaptive screen does: there, a widget that rebuilds
    /// with every frame has the page laid out and painted again each time.
    Future<int> paintsBeside(
      WidgetTester t,
      Widget control,
      Future<void> Function() act, {
      required bool measured,
    }) async {
      setPhone(t);
      final probe = _PaintProbe();
      final page = Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          CustomPaint(painter: probe, size: const Size(40, 40)),
          control,
        ],
      );
      await t.pumpWidget(host(measured ? LayoutBuilder(builder: (_, _) => page) : page));
      await settle(t, 600);
      final before = probe.paints;
      await act();
      await settle(t, 1500);
      return probe.paints - before;
    }

    // A movement lasts thirty frames and more. Whatever shares its layer is painted again with each of them, which
    // on a full screen is every card, shadow and line of text.
    const few = 4;

    for (final measured in [false, true]) {
      final where = measured ? ' in a measured page' : '';

      testWidgets('pressing a button repaints neither the page nor its neighbours$where', (t) async {
        final paints = await paintsBeside(t, GlassButton(label: 'Publish', onPressed: () {}), () async {
          final press = await t.startGesture(t.getCenter(find.text('Publish')));
          await settle(t, 400);
          await press.up();
        }, measured: measured);
        expect(paints, lessThan(few), reason: 'a press is the business of the button alone');
      });

      testWidgets('a drop that runs to another tab repaints only its own bar$where', (t) async {
        var index = 0;
        final paints = await paintsBeside(
          t,
          StatefulBuilder(
            builder: (context, setState) => DropletTabBar(
              tabs: const [
                DropletTab(icon: OvIcons.sparkles, label: 'Templates'),
                DropletTab(icon: OvIcons.bookHeart, label: 'My pages'),
                DropletTab(icon: OvIcons.userRound, label: 'Account'),
              ],
              index: index,
              onChanged: (i) => setState(() => index = i),
            ),
          ),
          () => t.tap(find.text('Account')),
          measured: measured,
        );
        expect(index, 2);
        expect(paints, lessThan(few));
      });

      testWidgets('a segmented control and a section slider repaint only themselves$where', (t) async {
        var side = 0, section = 0;
        final paints = await paintsBeside(
          t,
          StatefulBuilder(
            builder: (context, setState) => Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                GlassSegmented<int>(
                  label: 'Side',
                  options: const {0: 'Both', 1: 'First', 2: 'Second'},
                  value: side,
                  onChanged: (v) => setState(() => side = v),
                ),
                DropletSlider(
                  label: 'Section',
                  sections: const [
                    DropletTab(icon: OvIcons.link, label: 'Link'),
                    DropletTab(icon: OvIcons.heart, label: 'People'),
                    DropletTab(icon: OvIcons.image, label: 'Photos'),
                  ],
                  index: section,
                  onChanged: (i) => setState(() => section = i),
                ),
              ],
            ),
          ),
          () async {
            await t.tap(find.text('Second'));
            await t.tap(find.bySemanticsLabel('Photos'));
          },
          measured: measured,
        );
        expect((side, section), (2, 2));
        // Two rebuilds of the page itself, one for each choice.
        expect(paints, lessThan(few + 2));
      });

      testWidgets('a switch that flips repaints only itself$where', (t) async {
        var on = false;
        final paints = await paintsBeside(
          t,
          StatefulBuilder(
            builder: (context, setState) =>
                GlassToggleRow(title: 'RSVP', value: on, onChanged: (v) => setState(() => on = v)),
          ),
          () => t.tap(find.text('RSVP')),
          measured: measured,
        );
        expect(on, isTrue);
        expect(paints, lessThan(few));
      });

      testWidgets('the publish button fills without repainting the page around it$where', (t) async {
        final paints = await paintsBeside(
          t,
          const LiquidFillButton(label: 'Publish', progress: .4, onPressed: null),
          () async {},
          measured: measured,
        );
        expect(paints, lessThan(few));
      });

      testWidgets('what moves without end keeps to itself: drop, ring, skeleton$where', (t) async {
        final paints = await paintsBeside(
          t,
          const Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              WaterDrop(size: 80),
              GlassProgressRing(),
              SkeletonGroup(child: Skeleton(width: 120, height: 16)),
            ],
          ),
          () async {},
          measured: measured,
        );
        expect(paints, lessThan(few));
      });
    }

    testWidgets('an unrelated rebuild above does not rebuild the glass below it', (t) async {
      setPhone(t);
      var builds = 0;
      final tick = ValueNotifier(0);
      final page = GlassCard(
        child: Builder(
          builder: (_) {
            builds++;
            return const Text('Inside');
          },
        ),
      );
      await t.pumpWidget(
        host(
          ValueListenableBuilder(
            valueListenable: tick,
            builder: (_, value, child) => Column(mainAxisSize: MainAxisSize.min, children: [Text('$value'), child!]),
            child: page,
          ),
        ),
      );
      await settle(t, 400);
      final before = builds;
      for (var i = 1; i <= 20; i++) {
        tick.value = i;
        await t.pump(const Duration(milliseconds: 16));
      }
      expect(builds, before);
    });
  });

  testWidgets('everything that moves stops when its screen goes away', (t) async {
    setPhone(t);
    await t.pumpWidget(host(_withTabs(_everything())));
    await settle(t, 200);
    // In the middle of a press, a toast, a sheet and a fill.
    final press = await t.startGesture(t.getCenter(find.byType(GlassButton).first));
    GlassToast.show(t.element(find.byType(ArtworkBackdrop)), 'Saved', action: 'Undo', onAction: () {});
    await settle(t, 80);
    await t.pumpWidget(const SizedBox());
    await press.cancel();
    GlassToast.dismiss();
    await t.pump(const Duration(seconds: 12));
    expect(t.takeException(), isNull);
    expect(t.binding.transientCallbackCount, 0, reason: 'no ticker outlives its widget');
  });

  testWidgets('reduced motion: a press, a sheet and a toast arrive without travelling', (t) async {
    setPhone(t);
    await t.pumpWidget(host(GlassButton(label: 'Open', onPressed: () {}), reducedMotion: true));
    await settle(t, 200);
    final context = t.element(find.byType(ArtworkBackdrop));
    showGlassSheet<void>(context, label: 'Details', builder: (_) => const Text('In the sheet')).ignore();
    await t.pump();
    await t.pump(const Duration(milliseconds: 16));
    final first = t.getTopLeft(find.text('In the sheet'));
    await settle(t, 600);
    expect(t.getTopLeft(find.text('In the sheet')), first, reason: 'the sheet is in place with its first frame');

    GlassToast.show(context, 'Saved');
    await t.pump();
    await t.pump(const Duration(milliseconds: 16));
    final toast = t.getTopLeft(find.text('Saved'));
    await settle(t, 300);
    expect(t.getTopLeft(find.text('Saved')), toast);
    GlassToast.dismiss();
    await settle(t, 100);
  });

  testWidgets('no more than two readings of the screen with a sheet over a page of glass', (t) async {
    setPhone(t);
    await t.pumpWidget(host(_withTabs(_everything()), level: GlassLevel.balanced));
    await settle(t, 300);
    showGlassSheet<void>(
      t.element(find.byType(ArtworkBackdrop)),
      label: 'Details',
      builder: (_) => Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          const GlassField(label: 'Name'),
          GlassToggleRow(title: 'RSVP', value: true, onChanged: (_) {}),
          GlassButton(label: 'Save', onPressed: () {}),
        ],
      ),
    ).ignore();
    await settle(t, 1200);
    final readings = <Object>{};
    var lone = 0;
    for (final filter in t.widgetList<BackdropFilter>(find.byType(BackdropFilter))) {
      filter.backdropGroupKey == null ? lone++ : readings.add(filter.backdropGroupKey!);
    }
    // The tab bar under the scrim and the sheet itself.
    expect(readings.length + lone, lessThanOrEqualTo(2));
  });

  testWidgets('a field keeps its text and its place in the text when the window changes size', (t) async {
    setPhone(t, size: const Size(390, 844));
    final controller = TextEditingController();
    addTearDown(controller.dispose);
    await t.pumpWidget(host(OvColumn(child: GlassField(label: 'Name', controller: controller))));
    await t.enterText(find.byType(TextField), 'Ananya');
    controller.selection = const TextSelection.collapsed(offset: 3);
    t.view.physicalSize = const Size(840, 1100) * 2;
    await settle(t, 200);
    t.view.physicalSize = const Size(320, 568) * 2;
    await settle(t, 200);
    expect(controller.text, 'Ananya');
    expect(controller.selection.baseOffset, 3);
    expect(t.testTextInput.isVisible, isTrue, reason: 'the keyboard stays open');
  });
}

class _PaintProbe extends CustomPainter {
  int paints = 0;

  @override
  void paint(Canvas canvas, Size size) => paints++;

  @override
  bool shouldRepaint(_PaintProbe old) => false;
}
