import 'dart:convert';
import 'dart:io';
import 'dart:ui' as ui;

import 'package:flutter/rendering.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_riverpod/misc.dart' show Override;
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';
import 'package:ovidsi/app/routes.dart';
import 'package:ovidsi/core/core.dart' hide TemplateFonts;
import 'package:ovidsi/data/data.dart' hide TemplateFonts;
import 'package:ovidsi/data/demo/demo_backend.dart';
import 'package:ovidsi/data/repositories/bundled_catalog.dart';
import 'package:ovidsi/features/gallery/design_screen.dart';
import 'package:ovidsi/features/gallery/gallery_screen.dart';
import 'package:ovidsi/features/shell/app_shell.dart';
import 'package:ovidsi/features/shell/tab_stage.dart';
import 'package:ovidsi/shared/shared.dart';
import 'package:shared_preferences/shared_preferences.dart';

/// The gallery and the design screen in the frame of the app: the same addresses, the same three tabs with their
/// bar, the same page transitions, the demo backend and the real designs. The screens of the other teams are
/// replaced by a page that only says its address, so these tests run whatever state those screens are in.
/// `in_app_test.dart` proves the same in the app itself.
///
/// The helpers are those of `../support.dart`, which cannot be imported here because it brings the whole app.

abstract final class Window {
  static const small = Size(320, 568);
  static const phone = Size(390, 844);
  static const tall = Size(412, 915);
  static const sideways = Size(844, 390);
  static const unfolded = Size(673, 841);
  static const tablet = Size(1280, 800);

  static const all = {
    'small': small,
    'phone': phone,
    'tall': tall,
    'sideways': sideways,
    'unfolded': unfolded,
    'tablet': tablet,
  };
}

final demoNow = DateTime(2027);
late Catalog appCatalog;

Future<void> loadApp() async {
  TestWidgetsFlutterBinding.ensureInitialized();
  await GlassShader.load();
  appCatalog = await BundledCatalog().load();
  final manifest = jsonDecode(await rootBundle.loadString('FontManifest.json')) as List<Object?>;
  for (final family in manifest.cast<Map<String, Object?>>()) {
    final loader = FontLoader(family['family']! as String);
    for (final font in (family['fonts']! as List<Object?>).cast<Map<String, Object?>>()) {
      loader.addFont(rootBundle.load(font['asset']! as String));
    }
    await loader.load();
  }
}

DemoBackend demoBackend({bool signedIn = true, bool pro = false, bool seeded = true, Duration pause = Duration.zero}) =>
    DemoBackend(signedIn: signedIn, pro: pro, seeded: seeded, catalog: appCatalog, now: demoNow, pause: pause);

/// A page of another team: it says where the app is, and goes back.
class OtherScreen extends StatelessWidget {
  const OtherScreen(this.address, {super.key});
  final String address;

  @override
  Widget build(BuildContext context) => ArtPage(
    child: Stack(
      children: [
        Center(child: Text(address, textAlign: TextAlign.center)),
        Align(alignment: Alignment.topCenter, child: PageBar(onBack: context.goBack)),
      ],
    ),
  );
}

class GalleryApp extends ConsumerStatefulWidget {
  const GalleryApp({super.key, required this.at});
  final String at;

  @override
  ConsumerState<GalleryApp> createState() => _GalleryAppState();
}

class _GalleryAppState extends ConsumerState<GalleryApp> {
  late final GoRouter _router = _build();

  GoRouter _build() {
    final root = GlobalKey<NavigatorState>();
    GoRoute screen(String path, Widget Function(GoRouterState) build, [List<RouteBase> routes = const []]) =>
        GoRoute(path: path, parentNavigatorKey: root, builder: (_, state) => build(state), routes: routes);
    StatefulShellBranch tab(String path, Widget screen, [List<RouteBase> above = const []]) => StatefulShellBranch(
      restorationScopeId: 'tab-$path',
      routes: [GoRoute(path: path, builder: (_, _) => screen, routes: above)],
    );
    return GoRouter(
      navigatorKey: root,
      restorationScopeId: 'app',
      initialLocation: widget.at,
      routes: [
        StatefulShellRoute(
          restorationScopeId: 'tabs',
          pageBuilder: (context, state, shell) =>
              MaterialPage<void>(key: state.pageKey, restorationId: 'tabs', child: AppShell(shell: shell)),
          navigatorContainerBuilder: (context, shell, tabs) => TabStage(index: shell.currentIndex, children: tabs),
          branches: [
            tab(AppRoutes.designs, const GalleryScreen(), [
              screen('details/:occasionId', (s) => OtherScreen('${s.uri}')),
              screen(
                ':templateId',
                (s) => DesignScreen(
                  templateId: s.pathParameters['templateId']!,
                  occasionId: s.uri.queryParameters['occasion'],
                ),
                [screen('preview', (s) => OtherScreen('${s.uri}'))],
              ),
            ]),
            tab(AppRoutes.pages, const OtherScreen(AppRoutes.pages), [
              screen(':invitationId', (s) => OtherScreen('${s.uri}')),
            ]),
            tab(AppRoutes.account, const OtherScreen(AppRoutes.account)),
          ],
        ),
      ],
    );
  }

  @override
  void dispose() {
    _router.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => GlassSettings(
    level: ref.watch(glassLevelProvider),
    child: MaterialApp.router(
      debugShowCheckedModeBanner: false,
      theme: buildOvTheme(),
      routerConfig: _router,
      restorationScopeId: 'ovidsi',
      scrollBehavior: const _Scrolling(),
      supportedLocales: const [Locale('en', 'IN'), Locale('en')],
      localizationsDelegates: GlobalMaterialLocalizations.delegates,
    ),
  );
}

class _Scrolling extends MaterialScrollBehavior {
  const _Scrolling();

  @override
  ScrollPhysics getScrollPhysics(BuildContext context) =>
      const BouncingScrollPhysics(parent: RangeMaintainingScrollPhysics());

  @override
  Widget buildOverscrollIndicator(BuildContext context, Widget child, ScrollableDetails details) => child;

  @override
  Widget buildScrollbar(BuildContext context, Widget child, ScrollableDetails details) => child;
}

/// Opens the gallery, or the design at [at], and waits until pictures and movements have settled.
Future<DemoBackend> openGallery(
  WidgetTester t, {
  String at = AppRoutes.designs,
  DemoBackend? backend,
  bool pro = false,
  bool seeded = true,
  Size window = Window.phone,
  EdgeInsets bars = const EdgeInsets.only(top: 28, bottom: 20),
  double textScale = 1,
  bool reducedMotion = false,
  bool highContrast = false,
  GlassLevel? glass,
  List<Override> overrides = const [],
  bool wait = true,
}) async {
  final demo = backend ?? demoBackend(pro: pro, seeded: seeded);
  setWindow(t, window, bars: bars);
  t.platformDispatcher.textScaleFactorTestValue = textScale;
  t.platformDispatcher.accessibilityFeaturesTestValue = FakeAccessibilityFeatures(
    disableAnimations: reducedMotion,
    highContrast: highContrast,
  );
  addTearDown(t.platformDispatcher.clearAllTestValues);
  SharedPreferences.setMockInitialValues({if (glass != null) 'glass': glass.name});
  await StoredChoices.open();
  await t.pumpWidget(
    ProviderScope(
      retry: noRetry,
      overrides: [
        envProvider.overrideWithValue(const Env(demoRequested: true, apiBase: 'https://api.example.com')),
        backendProvider.overrideWithValue(demo),
        ...overrides,
      ],
      child: GalleryApp(at: at),
    ),
  );
  if (wait) {
    await settle(t, 200);
    await showPictures(t);
    await settle(t);
  }
  return demo;
}

/// Takes the app off the screen, so that a test can open it again in another way.
Future<void> closeApp(WidgetTester t) async {
  await t.pumpWidget(const SizedBox());
  await t.pump();
}

void setWindow(
  WidgetTester t,
  Size window, {
  EdgeInsets bars = const EdgeInsets.only(top: 28, bottom: 20),
  double ratio = 2,
}) {
  t.view.devicePixelRatio = ratio;
  t.view.physicalSize = window * ratio;
  final padding = FakeViewPadding(top: bars.top * ratio, bottom: bars.bottom * ratio);
  t.view.padding = padding;
  t.view.viewPadding = padding;
  addTearDown(t.view.reset);
}

Future<void> setKeyboard(WidgetTester t, double height) async {
  final ratio = t.view.devicePixelRatio;
  t.view.viewInsets = FakeViewPadding(bottom: height * ratio);
  t.view.padding = FakeViewPadding(top: t.view.viewPadding.top, bottom: height > 0 ? 0 : t.view.viewPadding.bottom);
  await settle(t, 800);
}

/// Runs the clock in frames. Some movements never end, which rules out `pumpAndSettle`.
Future<void> settle(WidgetTester t, [int milliseconds = 1600]) async {
  for (var i = 0; i < milliseconds; i += 40) {
    await t.pump(const Duration(milliseconds: 40));
  }
}

Future<void> showPictures(WidgetTester t) async {
  for (var round = 0; round < 3; round++) {
    final wanted = <ImageProvider, Element>{};
    void want(Finder finder, ImageProvider? Function(Widget widget) of) {
      for (final element in finder.evaluate()) {
        if (of(element.widget) case final image?) wanted[image] = element;
      }
    }

    want(find.byType(Image), (w) => (w as Image).image);
    want(find.byType(ArtworkBackdrop), (w) => (w as ArtworkBackdrop).image);
    want(find.byType(GlassStill), (w) => (w as GlassStill).image);
    await t.runAsync(() async {
      for (final MapEntry(key: image, value: element) in wanted.entries) {
        await precacheImage(image, element, onError: (_, _) {});
      }
    });
    await settle(t, 240);
  }
}

/// Writes the whole screen to `<name>.png` under build/shots/features, or under $SHOTS.
Future<void> shoot(WidgetTester t, String name) async {
  final folder = '${Platform.environment['SHOTS'] ?? 'build/shots'}/features';
  // ignore: invalid_use_of_protected_member
  final layer = t.binding.renderViews.first.layer! as OffsetLayer;
  await t.runAsync(() async {
    final image = await layer.toImage(Offset.zero & t.view.physicalSize);
    final png = await image.toByteData(format: ui.ImageByteFormat.png);
    File('$folder/$name.png')
      ..createSync(recursive: true)
      ..writeAsBytesSync(png!.buffer.asUint8List());
    image.dispose();
  });
}

/// How many times the picture in front reads what lies behind it. The limit for a screen is two.
int screenReadings(WidgetTester t) {
  final readings = <Object>{};
  void visit(Layer? layer) {
    for (; layer != null; layer = layer.nextSibling) {
      if (layer is BackdropFilterLayer) readings.add(layer.backdropKey ?? layer);
      if (layer is ContainerLayer) visit(layer.firstChild);
    }
  }

  // ignore: invalid_use_of_protected_member
  visit(t.binding.renderViews.first.layer);
  return readings.length;
}

/// The address of the screen in front, with its query.
String addressOf(WidgetTester t) {
  final app = t.widget<MaterialApp>(find.byType(MaterialApp));
  return '${(app.routerConfig! as GoRouter).state.uri}';
}

Future<bool> pressBack(WidgetTester t) async {
  final stayed = await t.binding.handlePopRoute();
  await settle(t, 900);
  return stayed;
}

/// Presses the first thing that shows [words].
Future<void> press(WidgetTester t, String words, {int wait = 900}) async {
  await t.tap(find.text(words).first);
  await settle(t, wait);
}

/// Everything the screen says, to the eye and to a screen reader.
String wordsOn(WidgetTester t) => [
  for (final element in find.byType(Text).evaluate()) (element.widget as Text).data ?? '',
  for (final element in find.byType(Semantics).evaluate()) (element.widget as Semantics).properties.label ?? '',
  for (final element in find.byType(GlassPressable).evaluate()) (element.widget as GlassPressable).semanticLabel,
].join('\n');

/// Words that would break hard rule 2 of the contract.
final paymentWords = RegExp(
  r'\b(price|pricing|buy|purchase|upgrade|checkout|pay|payment|subscribe|subscription|our website|rupees|inr)\b|₹|\$\d',
  caseSensitive: false,
);
