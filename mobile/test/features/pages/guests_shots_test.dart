import 'package:flutter/widgets.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:ovidsi/app/routes.dart';
import 'package:ovidsi/core/core.dart';
import 'package:ovidsi/data/data.dart' hide TemplateFonts;

import '../support.dart';
import 'picture.dart';

void main() {
  setUpAll(loadApp);

  final guests = AppRoutes.guests('demo-wedding');

  for (final MapEntry(key: name, value: window) in Window.all.entries) {
    shot('guests, $name', (t) async {
      await openApp(t, at: guests, window: window);
      await shoot(t, 'guests/few_$name');
    });

    shot('many guests, $name', (t) async {
      final demo = demoBackend();
      fillGuests(demo);
      await openApp(t, at: guests, window: window, backend: demo);
      await shoot(t, 'guests/many_$name');
    });
  }

  shot('many guests with text at 200 % on a small phone, searched, and scrolled', (t) async {
    final demo = demoBackend();
    fillGuests(demo);
    await openApp(t, at: guests, window: Window.small, textScale: 2, backend: demo);
    await shoot(t, 'guests/large_text');
    await t.drag(find.byType(Scrollable).first, const Offset(0, -520));
    await settle(t);
    await shoot(t, 'guests/large_text_down');
  });

  shot('a search with the keyboard open, and one that finds nobody', (t) async {
    final demo = demoBackend();
    fillGuests(demo);
    await openApp(t, at: guests, backend: demo);
    final search = find.descendant(of: find.widgetWithText(GlassField, 'Search'), matching: find.byType(EditableText));
    await t.tap(search);
    await setKeyboard(t, 300);
    await t.enterText(search, 'kolkata');
    await settle(t, 600);
    await shoot(t, 'guests/search');
    await t.enterText(search, 'nobody of that name');
    await settle(t, 600);
    await shoot(t, 'guests/search_nobody');
  });

  shot('one reply in full, and the question before it is removed', (t) async {
    final demo = demoBackend();
    fillGuests(demo);
    await openApp(t, at: guests, backend: demo);
    await pressLabel(t, RegExp('^Simran Gill'));
    await shoot(t, 'guests/reply');
    await press(t, find.text('Remove this reply'));
    await shoot(t, 'guests/ask_remove');
  });

  shot('no replies, loading, offline and a list that could not be refreshed', (t) async {
    final empty = demoBackend()..rsvps.value = {};
    await openApp(t, at: guests, backend: empty);
    await shoot(t, 'guests/empty');
    await t.pumpWidget(const SizedBox());
    await openApp(t, at: AppRoutes.guests('demo-birthday'));
    await shoot(t, 'guests/empty_not_live');
    await t.pumpWidget(const SizedBox());
    await openApp(t, at: guests, overrides: [rsvpsProvider('demo-wedding').overrideWith((ref) => const Stream.empty())]);
    await shoot(t, 'guests/loading');
    await t.pumpWidget(const SizedBox());
    await openApp(
      t,
      at: guests,
      overrides: [rsvpsProvider('demo-wedding').overrideWith((ref) => Stream.error(AppFailure.offline))],
    );
    await shoot(t, 'guests/offline');
    await t.pumpWidget(const SizedBox());
    final demo = demoBackend();
    await openApp(
      t,
      at: guests,
      backend: demo,
      overrides: [
        rsvpsProvider('demo-wedding').overrideWith((ref) async* {
          yield demo.rsvps.value['demo-wedding']!;
          throw AppFailure.dailyLimit;
        }),
      ],
    );
    await shoot(t, 'guests/stale');
  });

  shot('high contrast, glass off, and the lens', (t) async {
    await openApp(t, at: guests, highContrast: true);
    await shoot(t, 'guests/high_contrast');
    await t.pumpWidget(const SizedBox());
    await openApp(t, at: guests, glass: GlassLevel.off);
    await shoot(t, 'guests/glass_off');
    await t.pumpWidget(const SizedBox());
    final demo = demoBackend();
    fillGuests(demo);
    await openApp(t, at: guests, glass: GlassLevel.full, backend: demo);
    await t.drag(find.byType(Scrollable).first, const Offset(0, -140));
    await settle(t);
    await shoot(t, 'guests/glass_full');
  });
}
