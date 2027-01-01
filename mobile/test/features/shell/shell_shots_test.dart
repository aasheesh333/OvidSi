import 'dart:async';

import 'package:flutter_test/flutter_test.dart';
import 'package:ovidsi/app/routes.dart';
import 'package:ovidsi/core/core.dart';
import 'package:ovidsi/data/data.dart' hide TemplateFonts;
import 'package:ovidsi/shared/shared.dart';

import '../support.dart';

void main() {
  setUpAll(loadApp);

  for (final MapEntry(key: name, value: window) in Window.all.entries) {
    testWidgets('tabs, $name', (t) async {
      await openApp(t, at: AppRoutes.pages, window: window);
      await shoot(t, 'shell/pages_$name');
    });
  }

  testWidgets('tabs with text at 200 % on a small phone', (t) async {
    await openApp(t, at: AppRoutes.account, window: Window.small, textScale: 2);
    await shoot(t, 'shell/large_text');
  });

  testWidgets('from one tab to the next', (t) async {
    await openApp(t);
    await t.tap(find.descendant(of: find.byType(DropletTabBar), matching: find.text('Account')).first);
    for (final (i, milliseconds) in [60, 80, 120, 160].indexed) {
      await t.pump();
      await t.pump(Duration(milliseconds: milliseconds));
      await shoot(t, 'shell/change_$i');
    }
    await settle(t);
  });

  testWidgets('before it is known who is there, the picture of the splash stays', (t) async {
    final who = StreamController<AuthUser?>();
    addTearDown(who.close);
    final demo = demoBackend();
    await openApp(t, backend: demo, overrides: [authUserProvider.overrideWith((ref) => who.stream)]);
    expect(find.byType(BrandMark), findsOneWidget);
    expect(find.byType(DropletTabBar), findsNothing);
    await shoot(t, 'shell/opening');
    who.add(demo.auth.current);
    await settle(t, 900);
    expect(find.byType(DropletTabBar), findsOneWidget);
  });

  testWidgets('an unknown address', (t) async {
    await openApp(t, at: '/nowhere');
    await shoot(t, 'shell/unknown');
    await t.tap(find.text('See the designs'));
    await settle(t, 900);
    expect(find.byType(DropletTabBar), findsOneWidget);
  });
}
