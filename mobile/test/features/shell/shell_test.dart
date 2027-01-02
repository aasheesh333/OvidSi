import 'dart:async';
import 'dart:ui' show SemanticsRole;

import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';
import 'package:ovidsi/app/router.dart';
import 'package:ovidsi/app/routes.dart';
import 'package:ovidsi/core/core.dart';
import 'package:ovidsi/data/data.dart' hide TemplateFonts;
import 'package:ovidsi/features/account/account_screen.dart';
import 'package:ovidsi/features/auth/sign_in_screen.dart';
import 'package:ovidsi/features/gallery/design_screen.dart';
import 'package:ovidsi/features/gallery/gallery_screen.dart';
import 'package:ovidsi/features/pages/guests_screen.dart';
import 'package:ovidsi/features/pages/pages_screen.dart';
import 'package:ovidsi/features/preview/preview_screen.dart';
import 'package:ovidsi/features/publish/publish_screen.dart';
import 'package:ovidsi/features/shell/app_shell.dart';
import 'package:ovidsi/features/shell/tab_stage.dart';
import 'package:ovidsi/features/studio/details_screen.dart';
import 'package:ovidsi/features/studio/studio_screen.dart';
import 'package:ovidsi/shared/shared.dart';

import '../support.dart';

void main() {
  setUpAll(loadApp);

  Future<void> press(WidgetTester t, String tab) async {
    await t.tap(find.descendant(of: find.byType(DropletTabBar), matching: find.text(tab)).first);
    await settle(t, 900);
  }

  BuildContext inside(WidgetTester t, Type screen) => t.element(find.byType(screen));

  testWidgets('every address opens its screen with its arguments', (t) async {
    final wanted = <String, bool Function(Widget)>{
      AppRoutes.designs: (w) => w is GalleryScreen,
      AppRoutes.design('pehla_tara', occasionId: 'birthday'): (w) =>
          w is DesignScreen && w.templateId == 'pehla_tara' && w.occasionId == 'birthday',
      AppRoutes.designPreview('pehla_tara'): (w) => w is PreviewScreen && w.templateId == 'pehla_tara',
      AppRoutes.details('wedding'): (w) => w is DetailsScreen && w.occasionId == 'wedding',
      AppRoutes.pages: (w) => w is PagesScreen,
      AppRoutes.studio('demo-wedding', section: 'venue'): (w) =>
          w is StudioScreen && w.invitationId == 'demo-wedding' && w.section == 'venue',
      AppRoutes.preview('demo-wedding'): (w) => w is PreviewScreen && w.invitationId == 'demo-wedding',
      AppRoutes.publish('demo-wedding'): (w) => w is PublishScreen && w.invitationId == 'demo-wedding',
      AppRoutes.guests('demo-wedding'): (w) => w is GuestsScreen && w.invitationId == 'demo-wedding',
      AppRoutes.account: (w) => w is AccountScreen,
      '/no/such/place': (w) => w is UnknownAddress,
    };
    for (final MapEntry(key: address, value: isIt) in wanted.entries) {
      await openApp(t, at: address, wait: false);
      await settle(t, 300);
      expect(find.byWidgetPredicate(isIt), findsOneWidget, reason: address);
      await t.pumpWidget(const SizedBox());
    }
  });

  testWidgets('a deep address has its way back: guests, studio, pages, designs, out', (t) async {
    await openApp(t, at: AppRoutes.guests('demo-wedding'));
    expect(await pressBack(t), isTrue);
    expect(find.byType(StudioScreen), findsOneWidget);
    expect(find.byType(GuestsScreen), findsNothing);
    expect(await pressBack(t), isTrue);
    expect(find.byType(StudioScreen), findsNothing);
    expect(find.byType(PagesScreen), findsOneWidget);
    expect(await pressBack(t), isTrue);
    expect(t.widget<TabStage>(find.byType(TabStage)).index, 0);
    expect(await pressBack(t), isFalse, reason: 'from the first tab, back leaves the app');
  });

  testWidgets('Android knows when back leaves the app, and can show the home screen behind it', (t) async {
    final told = <bool>[];
    t.binding.defaultBinaryMessenger.setMockMethodCallHandler(SystemChannels.platform, (call) async {
      if (call.method == 'SystemNavigator.setFrameworkHandlesBack') told.add(call.arguments as bool);
      return null;
    });
    t.binding.handleAppLifecycleStateChanged(AppLifecycleState.resumed);
    await openApp(t);
    expect(told.lastOrNull ?? false, isFalse);
    await press(t, 'My pages');
    expect(told.last, isTrue);
    await press(t, 'Designs');
    expect(told.last, isFalse);
    inside(t, GalleryScreen).openDetails<void>('wedding');
    await settle(t, 900);
    expect(told.last, isTrue);
  });

  testWidgets('the back gesture takes the page with the finger, and lets it go again', (t) async {
    Future<void> gesture(String method, [double progress = 0]) async {
      await t.binding.defaultBinaryMessenger.handlePlatformMessage(
        'flutter/backgesture',
        const StandardMethodCodec().encodeMethodCall(
          MethodCall(
            method,
            method.startsWith('start') || method.startsWith('update')
                ? {
                    'touchOffset': [5.0, 300.0],
                    'progress': progress,
                    'swipeEdge': 0,
                  }
                : null,
          ),
        ),
        (_) {},
      );
      await settle(t, 200);
    }

    await openApp(t, at: AppRoutes.pages);
    inside(t, PagesScreen).openStudio<void>('demo-wedding');
    await settle(t, 900);
    final whole = t.getRect(find.byType(StudioScreen)).width;
    await gesture('startBackGesture');
    await gesture('updateBackGestureProgress', .6);
    expect(t.getRect(find.byType(StudioScreen)).width, lessThan(whole));
    expect(find.byType(PagesScreen), findsOneWidget, reason: 'the page below shows');
    await gesture('cancelBackGesture');
    await settle(t, 900);
    expect(t.getRect(find.byType(StudioScreen)).width, whole);
    await gesture('startBackGesture');
    await gesture('updateBackGestureProgress', .6);
    await gesture('commitBackGesture');
    await settle(t, 900);
    expect(find.byType(StudioScreen), findsNothing);
  });

  testWidgets('tabs stay alive and come back as they were', (t) async {
    await openApp(t);
    final gallery = inside(t, GalleryScreen);
    await press(t, 'My pages');
    expect(t.widget<TabStage>(find.byType(TabStage)).index, 1);
    expect(find.byType(GalleryScreen), findsNothing);
    expect(find.byType(GalleryScreen, skipOffstage: false), findsOneWidget);
    await press(t, 'Account');
    await press(t, 'Designs');
    expect(inside(t, GalleryScreen), same(gallery));
  });

  testWidgets('turning back halfway, the new tab leaves the way it came and nothing jumps', (t) async {
    await openApp(t);
    Finder tab(String label) => find.descendant(of: find.byType(DropletTabBar), matching: find.text(label)).first;
    // The outermost one around the screen that still belongs to the stage.
    double shown(Type screen) => t
        .widget<Opacity>(
          find
              .descendant(
                of: find.byType(TabStage),
                matching: find.ancestor(of: find.byType(screen, skipOffstage: false), matching: find.byType(Opacity)),
                skipOffstage: false,
              )
              .first,
        )
        .opacity;
    await t.tap(tab('Account'));
    await t.pump();
    await t.pump(const Duration(milliseconds: 70));
    final halfway = shown(AccountScreen);
    expect(halfway, inExclusiveRange(.3, .9));
    await t.tap(tab('Designs'));
    await t.pump();
    await t.pump(const Duration(milliseconds: 16));
    expect(shown(AccountScreen), closeTo(halfway, .15), reason: 'it goes on from where it was');
    expect(shown(GalleryScreen), 1, reason: 'the tab below never left');
    await settle(t, 900);
    expect(t.widget<TabStage>(find.byType(TabStage)).index, 0);
    expect(find.byType(AccountScreen), findsNothing);
    expect(find.byType(GalleryScreen), findsOneWidget);

    // And three tabs in a row end on the last one.
    await t.tap(tab('My pages'));
    await t.pump(const Duration(milliseconds: 60));
    await t.tap(tab('Account'));
    await settle(t, 900);
    expect(find.byType(AccountScreen), findsOneWidget);
    expect(find.byType(PagesScreen), findsNothing);
    expect(find.byType(GalleryScreen), findsNothing);
  });

  testWidgets('a screen opened from any tab covers the tab bar, and back returns to that tab', (t) async {
    await openApp(t);
    await press(t, 'Account');
    inside(t, AccountScreen).openStudio<void>('demo-wedding');
    await settle(t, 900);
    expect(find.byType(StudioScreen), findsOneWidget);
    expect(find.byType(DropletTabBar), findsNothing);
    await pressBack(t);
    expect(find.byType(DropletTabBar), findsOneWidget);
    expect(t.widget<TabStage>(find.byType(TabStage)).index, 2);
  });

  testWidgets('goBack from a screen without a screen below leads to its tab', (t) async {
    await openApp(t, at: AppRoutes.account);
    inside(t, AccountScreen).openStudio<void>('demo-wedding', replace: true);
    await settle(t, 900);
    inside(t, StudioScreen).goBack();
    await settle(t, 900);
    expect(find.byType(DropletTabBar), findsOneWidget);
    expect(t.widget<TabStage>(find.byType(TabStage)).index, 1, reason: 'the studio belongs to My pages');
  });

  testWidgets('Android closes the app in the background: the same screens are there again', (t) async {
    await openApp(t);
    await press(t, 'My pages');
    inside(t, PagesScreen).openStudio<void>('demo-wedding');
    await settle(t, 900);
    await t.restartAndRestore();
    await settle(t, 900);
    expect(find.byType(StudioScreen), findsOneWidget);
    expect(t.widget<StudioScreen>(find.byType(StudioScreen)).invitationId, 'demo-wedding');
    await pressBack(t);
    expect(t.widget<TabStage>(find.byType(TabStage)).index, 1);
  });

  testWidgets('signed out, a deep address waits behind the door', (t) async {
    await openApp(t, signedIn: false, at: AppRoutes.guests('demo-wedding'));
    expect(find.byType(SignInScreen), findsOneWidget);
    await t.tap(find.text('Continue with Google'));
    await settle(t, 1200);
    expect(find.byType(GuestsScreen), findsOneWidget);
    expect(find.byType(SignInScreen), findsNothing);
  });

  testWidgets('signing out leads to the door, and the next person starts at the designs', (t) async {
    final demo = await openApp(t, at: AppRoutes.studio('demo-wedding'));
    await demo.auth.signOut();
    await settle(t, 1200);
    expect(find.byType(SignInScreen), findsOneWidget);
    await t.tap(find.text('Continue with Google'));
    await settle(t, 1200);
    expect(find.byType(GalleryScreen), findsOneWidget);
    expect(find.byType(StudioScreen), findsNothing);
  });

  Future<void> linkFromOutside(WidgetTester t, String address) async {
    await t.binding.defaultBinaryMessenger.handlePlatformMessage(
      'flutter/navigation',
      const JSONMethodCodec().encodeMethodCall(
        MethodCall('pushRouteInformation', {'location': address, 'state': null}),
      ),
      (_) {},
    );
    await settle(t, 1200);
  }

  testWidgets('a link that arrives after somebody signed out waits behind the door like any other', (t) async {
    final demo = await openApp(t, at: AppRoutes.studio('demo-wedding'));
    await demo.auth.signOut();
    await settle(t, 1200);
    expect(addressOf(t), AppRoutes.signIn, reason: 'the place of the one who left is forgotten');
    await linkFromOutside(t, AppRoutes.guests('demo-wedding'));
    expect(find.byType(SignInScreen), findsOneWidget);
    await t.tap(find.text('Continue with Google'));
    await settle(t, 1200);
    expect(find.byType(GuestsScreen), findsOneWidget);
  });

  testWidgets('the glass follows the choice kept on this phone, and without one the server', (t) async {
    GlassLevel level() => GlassSettings.levelOf(inside(t, GalleryScreen));
    await openApp(t);
    expect(level(), GlassLevel.balanced);
    await t.pumpWidget(const SizedBox());

    await openApp(
      t,
      overrides: [configProvider.overrideWith((ref) => Stream.value(const AppConfig(glassAndroid: AndroidGlass.full)))],
    );
    expect(level(), GlassLevel.full);
    final choice = ProviderScope.containerOf(inside(t, GalleryScreen)).read(glassLevelProvider.notifier);
    choice.choose(GlassLevel.off);
    await settle(t, 200);
    expect(level(), GlassLevel.off);
    expect(StoredChoices.read('glass'), 'off');
    choice.choose(null);
    await settle(t, 200);
    expect(level(), GlassLevel.full);
    await t.pumpWidget(const SizedBox());

    await openApp(t, glass: GlassLevel.off);
    expect(level(), GlassLevel.off, reason: 'read before the first frame');
  });

  testWidgets('the tab bar costs one reading of the screen, and none with high contrast', (t) async {
    for (final glass in [GlassLevel.balanced, GlassLevel.full]) {
      await openApp(t, glass: glass);
      // Where the lens can run, the drop bends the bar below it, which is a reading of its own.
      final lens = GlassSettings.tierOf(inside(t, GalleryScreen), floating: true) == GlassTier.lens;
      for (final tab in ['Designs', 'My pages', 'Account']) {
        await press(t, tab);
        expect(screenReadings(t), lens ? 2 : 1, reason: '$tab, $glass');
      }
      await t.pumpWidget(const SizedBox());
    }
    await openApp(t, highContrast: true);
    expect(screenReadings(t), 0);
    await t.pumpWidget(const SizedBox());
    await openApp(t, glass: GlassLevel.off);
    expect(screenReadings(t), 0);
  });

  testWidgets('lists inside a tab end above the tab bar', (t) async {
    await openApp(t);
    final bar = t.getTopLeft(find.byType(DropletTabBar)).dy;
    expect(MediaQuery.paddingOf(inside(t, GalleryScreen)).bottom, closeTo(Window.phone.height - bar, .5));
  });

  testWidgets('an open keyboard covers the tab bar, and a tab then keeps no room for it', (t) async {
    await openApp(t);
    await setKeyboard(t, 300);
    expect(MediaQuery.paddingOf(inside(t, GalleryScreen)).bottom, 0);
    expect(MediaQuery.viewInsetsOf(inside(t, GalleryScreen)).bottom, 300);
    await setKeyboard(t, 0);
    expect(MediaQuery.paddingOf(inside(t, GalleryScreen)).bottom, greaterThan(70));
  });

  testWidgets('with reduced motion a tab is there at once', (t) async {
    await openApp(t, reducedMotion: true);
    await t.tap(find.descendant(of: find.byType(DropletTabBar), matching: find.text('Account')).first);
    await t.pump();
    await t.pump();
    expect(find.byType(GalleryScreen), findsNothing);
    expect(find.byType(AccountScreen), findsOneWidget);
  });

  testWidgets('every tab is a button with its state for screen readers', (t) async {
    final handle = t.ensureSemantics();
    await openApp(t);
    final tab = t.getSemantics(find.bySemanticsLabel(RegExp('^My pages')).first);
    expect(tab.role, SemanticsRole.tab);
    expect(tab, isSemantics(label: 'My pages', hasSelectedState: true, isSelected: false, hasTapAction: true));
    handle.dispose();
  });

  testWidgets('a link from outside opens over what is there', (t) async {
    await openApp(t, at: AppRoutes.account);
    await linkFromOutside(t, AppRoutes.guests('demo-wedding'));
    expect(find.byType(GuestsScreen), findsOneWidget);
    expect(await pressBack(t), isTrue);
    expect(find.byType(StudioScreen), findsOneWidget, reason: 'with the screens that lead to it below');
  });

  testWidgets('a tab that is not open stops listening to the server, and listens again when it comes back', (t) async {
    setWindow(t, Window.phone);
    var paused = false;
    final server = StreamController<int>(onPause: () => paused = true, onResume: () => paused = false);
    addTearDown(server.close);
    final pages = StreamProvider<int>((ref) => server.stream, retry: noRetry);
    final router = GoRouter(
      initialLocation: '/0',
      routes: [
        StatefulShellRoute(
          builder: (_, _, shell) => AppShell(shell: shell),
          navigatorContainerBuilder: (_, shell, tabs) => TabStage(index: shell.currentIndex, children: tabs),
          branches: [
            for (var i = 0; i < 3; i++)
              StatefulShellBranch(
                routes: [
                  GoRoute(
                    path: '/$i',
                    builder: (_, _) => i == 0
                        ? Consumer(builder: (_, ref, _) => Text('pages ${ref.watch(pages).value}'))
                        : Text('tab $i'),
                  ),
                ],
              ),
          ],
        ),
      ],
    );
    addTearDown(router.dispose);
    await t.pumpWidget(
      ProviderScope(
        retry: noRetry,
        child: MaterialApp.router(theme: buildOvTheme(), routerConfig: router),
      ),
    );
    server.add(3);
    await settle(t, 200);
    expect(find.text('pages 3'), findsOneWidget);
    expect(paused, isFalse);
    await press(t, 'Account');
    expect(paused, isTrue, reason: 'kept alive, but it costs nothing');
    await press(t, 'Designs');
    expect(paused, isFalse);
    expect(find.text('pages 3'), findsOneWidget, reason: 'and what it had is still there');
  });

  testWidgets('pressing the open tab again glides its list back to the start', (t) async {
    setWindow(t, Window.tablet);
    final router = GoRouter(
      initialLocation: '/0',
      routes: [
        StatefulShellRoute(
          builder: (_, _, shell) => AppShell(shell: shell),
          navigatorContainerBuilder: (_, shell, tabs) => TabStage(index: shell.currentIndex, children: tabs),
          branches: [
            for (var i = 0; i < 3; i++)
              StatefulShellBranch(
                routes: [
                  GoRoute(
                    path: '/$i',
                    builder: (_, _) => ListView.builder(itemExtent: 100, itemBuilder: (_, n) => Text('tab $i row $n')),
                  ),
                ],
              ),
          ],
        ),
      ],
    );
    addTearDown(router.dispose);
    await t.pumpWidget(MaterialApp.router(theme: buildOvTheme(), routerConfig: router));
    await t.drag(find.byType(ListView), const Offset(0, -900));
    await settle(t);
    expect(find.text('tab 0 row 0'), findsNothing);
    await press(t, 'My pages');
    expect(find.text('tab 1 row 0'), findsOneWidget);
    await press(t, 'Designs');
    expect(find.text('tab 0 row 0'), findsNothing, reason: 'changing tabs keeps the place');
    await press(t, 'Designs');
    expect(find.text('tab 0 row 0'), findsOneWidget);
  });
}
