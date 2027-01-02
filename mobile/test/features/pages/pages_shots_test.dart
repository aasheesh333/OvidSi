import 'package:flutter/widgets.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:ovidsi/app/routes.dart';
import 'package:ovidsi/core/core.dart';
import 'package:ovidsi/data/data.dart' hide TemplateFonts;

import '../support.dart';
import 'picture.dart';

void main() {
  setUpAll(loadApp);

  for (final MapEntry(key: name, value: window) in Window.all.entries) {
    shot('my pages, $name', (t) async {
      await openApp(t, at: AppRoutes.pages, window: window);
      await shoot(t, 'pages/list_$name');
    });

    shot('my pages with a little of everything, $name', (t) async {
      await openApp(t, at: AppRoutes.pages, window: window, backend: busyAccount());
      await shoot(t, 'pages/busy_$name');
    });
  }

  shot('my pages further down', (t) async {
    await openApp(t, at: AppRoutes.pages, backend: busyAccount());
    await t.drag(find.text('My pages').first, const Offset(0, -760));
    await settle(t);
    await showPictures(t);
    await shoot(t, 'pages/busy_phone_down');
  });

  shot('my pages with text at 200 % on a small phone', (t) async {
    await openApp(t, at: AppRoutes.pages, window: Window.small, textScale: 2, backend: busyAccount());
    await shoot(t, 'pages/large_text');
    await t.drag(find.text('My pages').first, const Offset(0, -620));
    await settle(t);
    await showPictures(t);
    await shoot(t, 'pages/large_text_down');
  });

  shot('my pages in Hindi', (t) async {
    await openApp(t, at: AppRoutes.pages, language: InviteLanguage.hindi);
    await shoot(t, 'pages/hindi');
  });

  shot('no pages yet', (t) async {
    await openApp(t, at: AppRoutes.pages, seeded: false);
    await shoot(t, 'pages/empty');
  });

  shot('loading, offline, a full day, and a list that could not be refreshed', (t) async {
    await openApp(t, at: AppRoutes.pages, overrides: stillLoading());
    await shoot(t, 'pages/loading');
    await t.pumpWidget(const SizedBox());
    await openApp(t, at: AppRoutes.pages, overrides: failing(AppFailure.offline));
    await shoot(t, 'pages/offline');
    await t.pumpWidget(const SizedBox());
    await openApp(t, at: AppRoutes.pages, overrides: failing(AppFailure.dailyLimit));
    await shoot(t, 'pages/full_day');
    await t.pumpWidget(const SizedBox());
    final demo = demoBackend();
    await openApp(t, at: AppRoutes.pages, backend: demo, overrides: stale(demo, AppFailure.offline));
    await shoot(t, 'pages/stale');
  });

  shot('what can be done with a page, and the question before it is deleted', (t) async {
    await openApp(t, at: AppRoutes.pages, backend: busyAccount());
    await t.tap(find.bySemanticsLabel('More for Ananya & Rohan'));
    await settle(t);
    await showPictures(t);
    await shoot(t, 'pages/sheet_live');
    await t.tap(find.text('Delete'));
    await settle(t);
    await shoot(t, 'pages/ask_delete');
    await t.tap(find.text('Keep it'));
    await settle(t);
    await t.drag(find.text('My pages').first, const Offset(0, -700));
    await settle(t);
    await t.tap(find.bySemanticsLabel('More for Meera & Kabir'));
    await settle(t);
    await showPictures(t);
    await shoot(t, 'pages/sheet_draft');
  });

  shot('high contrast, and glass switched off', (t) async {
    await openApp(t, at: AppRoutes.pages, highContrast: true);
    await shoot(t, 'pages/high_contrast');
    await t.pumpWidget(const SizedBox());
    await openApp(t, at: AppRoutes.pages, glass: GlassLevel.off);
    await shoot(t, 'pages/glass_off');
  });

  shot('with the lens, where the engine can bend glass', (t) async {
    await openApp(t, at: AppRoutes.pages, glass: GlassLevel.full);
    await shoot(t, 'pages/glass_full');
  });
}
