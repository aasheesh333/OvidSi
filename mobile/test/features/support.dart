import 'dart:convert';
import 'dart:io';
import 'dart:ui' as ui;

import 'package:flutter/rendering.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_riverpod/misc.dart' show Override;
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:ovidsi/app/app.dart';
import 'package:ovidsi/app/routes.dart';
import 'package:ovidsi/core/core.dart' hide TemplateFonts;
import 'package:ovidsi/data/data.dart' hide TemplateFonts;
import 'package:ovidsi/data/demo/demo_backend.dart';
import 'package:ovidsi/data/repositories/bundled_catalog.dart';
import 'package:ovidsi/shared/shared.dart';
import 'package:shared_preferences/shared_preferences.dart';

/// How to test a screen:
///
/// ```dart
/// void main() {
///   setUpAll(loadApp);
///
///   testWidgets('guests', (t) async {
///     final demo = await openApp(t, at: AppRoutes.guests('demo-wedding'));
///     expect(find.text('Farah Siddiqui'), findsOneWidget);
///     await shoot(t, 'pages/guests');
///   });
/// }
/// ```
///
/// Everything runs on the demo backend and the real designs, in the real app with its router. Pictures land in
/// `build/shots/features/` or in the folder named by the environment variable SHOTS.
///
/// Movements are endless on some screens, so use [settle] instead of `pumpAndSettle`.
///
/// Also here: [openWidget] for one widget without the app, [setWindow] and [setKeyboard] while a screen is open,
/// [showPictures] after new pictures came into view, [pressBack], [addressOf], [screenReadings], and [demoBackend]
/// with [inHindi] to prepare the data first.

/// Windows to try. Every screen has to work in all of them.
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

/// The day on which the demo takes place.
final demoNow = DateTime(2027);

/// The designs that come with the app. Ready after [loadApp].
late Catalog appCatalog;

/// For `setUpAll`: the designs, the fonts and the lens, which the test runner leaves out.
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

/// A demo that answers at once, with the real designs. With [language] Hindi, the names and details are in Hindi.
DemoBackend demoBackend({
  bool signedIn = true,
  bool pro = false,
  bool seeded = true,
  AdOutcome adOutcome = AdOutcome.earned,
  InviteLanguage language = InviteLanguage.english,
  Duration pause = Duration.zero,
}) {
  final demo = DemoBackend(
    signedIn: signedIn,
    pro: pro,
    seeded: seeded,
    adOutcome: adOutcome,
    catalog: appCatalog,
    now: demoNow,
    pause: pause,
  );
  if (language == InviteLanguage.hindi) {
    demo.profiles.value = {for (final MapEntry(:key, :value) in demo.profiles.value.entries) key: inHindi(value)};
    demo.invitations.value = [for (final i in demo.invitations.value) i.copyWith(details: inHindi(i.details))];
  }
  return demo;
}

Details inHindi(Details details) => details.hosts == Hosts.couple
    ? details.copyWith(
        name1: 'अनन्या',
        name2: 'रोहन',
        family1: 'सुनीता और राजेश शर्मा',
        family2: 'नीलम और विक्रम मेहरा',
        blessing: 'बड़ों के आशीर्वाद से',
        welcome: 'हम आपको अपने विवाह में सादर आमंत्रित करते हैं। आपका आना हमारे लिए सबसे बड़ा उपहार होगा।',
        venueName: 'सूर्या गार्डन, जयपुर',
        language: InviteLanguage.hindi,
      )
    : details.copyWith(
        name1: 'आरव',
        family1: 'प्रिया और निखिल कपूर',
        welcome: 'केक, खेल और बहुत सारे गुब्बारे होंगे।',
        venueName: 'बैलून हाउस, पुणे',
        language: InviteLanguage.hindi,
      );

/// Opens the app at [at] and waits until pictures and movements have settled. Give a [backend] to prepare it first;
/// otherwise one is made from the other arguments. Returns the backend.
Future<DemoBackend> openApp(
  WidgetTester t, {
  String at = AppRoutes.designs,
  DemoBackend? backend,
  bool signedIn = true,
  bool pro = false,
  bool seeded = true,
  InviteLanguage language = InviteLanguage.english,
  Size window = Window.phone,
  EdgeInsets bars = const EdgeInsets.only(top: 28, bottom: 20),
  double textScale = 1,
  bool reducedMotion = false,
  bool highContrast = false,
  GlassLevel? glass,
  List<Override> overrides = const [],
  bool wait = true,
}) async {
  final demo = backend ?? demoBackend(signedIn: signedIn, pro: pro, seeded: seeded, language: language);
  await _prepare(
    t,
    window: window,
    bars: bars,
    textScale: textScale,
    reducedMotion: reducedMotion,
    highContrast: highContrast,
    glass: glass,
  );
  await t.pumpWidget(_scope(demo, overrides, TheApp(initialLocation: at)));
  if (wait) await _arrive(t);
  return demo;
}

/// Shows one widget instead of the app, on the page with the light of a design. Navigation leads nowhere here.
Future<DemoBackend> openWidget(
  WidgetTester t,
  Widget widget, {
  DemoBackend? backend,
  InviteLanguage language = InviteLanguage.english,
  Size window = Window.phone,
  EdgeInsets bars = EdgeInsets.zero,
  double textScale = 1,
  bool reducedMotion = false,
  bool highContrast = false,
  List<Override> overrides = const [],
  bool wait = true,
}) async {
  final demo = backend ?? demoBackend(language: language);
  await _prepare(
    t,
    window: window,
    bars: bars,
    textScale: textScale,
    reducedMotion: reducedMotion,
    highContrast: highContrast,
  );
  await t.pumpWidget(
    _scope(
      demo,
      overrides,
      GlassSettings(
        child: MaterialApp(
          debugShowCheckedModeBanner: false,
          theme: buildOvTheme(),
          home: ArtPage(child: widget),
        ),
      ),
    ),
  );
  if (wait) await _arrive(t);
  return demo;
}

Future<void> _prepare(
  WidgetTester t, {
  required Size window,
  required EdgeInsets bars,
  required double textScale,
  required bool reducedMotion,
  required bool highContrast,
  GlassLevel? glass,
}) async {
  setWindow(t, window, bars: bars);
  t.platformDispatcher.textScaleFactorTestValue = textScale;
  t.platformDispatcher.accessibilityFeaturesTestValue = FakeAccessibilityFeatures(
    disableAnimations: reducedMotion,
    highContrast: highContrast,
  );
  addTearDown(t.platformDispatcher.clearAllTestValues);
  SharedPreferences.setMockInitialValues({if (glass != null) 'glass': glass.name});
  await StoredChoices.open();
}

Widget _scope(DemoBackend demo, List<Override> overrides, Widget child) => ProviderScope(
  retry: noRetry,
  overrides: [
    envProvider.overrideWithValue(const Env(demoRequested: true, apiBase: 'https://api.example.com')),
    backendProvider.overrideWithValue(demo),
    ...overrides,
  ],
  child: child,
);

Future<void> _arrive(WidgetTester t) async {
  await settle(t, 200);
  await showPictures(t);
  await settle(t);
}

/// Changes the size of the window, also while the app is open, as unfolding or turning a phone does.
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

/// Opens or, with 0, closes the keyboard.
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

/// Waits until every picture on the screen is decoded. Needed again after new ones have come into view.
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

/// Writes the whole screen to `<name>.png`, for example `shoot(t, 'auth/welcome')`.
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

/// How many times the picture in front reads what lies behind it. The limit for a screen is two; glass that shares
/// one reading through a `GlassGroup` counts once. Kept-alive tabs and covered screens are not painted, so they do
/// not count.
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

/// The address the app is at, with query.
String addressOf(WidgetTester t) {
  final app = t.widget<MaterialApp>(find.byType(MaterialApp));
  return '${app.routerConfig!.routeInformationProvider!.value.uri}';
}

/// The system back button or gesture. false when the app would be left.
Future<bool> pressBack(WidgetTester t) async {
  final stayed = await t.binding.handlePopRoute();
  await settle(t, 900);
  return stayed;
}
