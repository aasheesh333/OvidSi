import 'dart:convert';
import 'dart:io';
import 'dart:ui' as ui;

import 'package:flutter/rendering.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:ovidsi/core/core.dart';
import 'package:ovidsi/dev/glass_gallery.dart';

const _nikah = AmbientPalette(
  wash: Color(0xFF78A574),
  deep: Color(0xFF0E2A18),
  accent: Color(0xFFD9A441),
  onDeep: OvColors.ink,
);
const _floral = AmbientPalette(
  wash: Color(0xFFC9707F),
  deep: Color(0xFF3A1420),
  accent: Color(0xFFB78B4B),
  onDeep: OvColors.ink,
);
const _sunset = AmbientPalette(
  wash: Color(0xFFCC6A48),
  deep: Color(0xFF2E1410),
  accent: Color(0xFFD9A441),
  onDeep: OvColors.ink,
);

GalleryArtwork artwork(String file, String name, AmbientPalette palette) => GalleryArtwork(
  name: name,
  painting: MemoryImage(File('test/core/fixtures/$file.jpg').readAsBytesSync()),
  blur: MemoryImage(File('test/core/fixtures/${file}_blur.png').readAsBytesSync()),
  palette: palette,
);

final artworks = [
  artwork('nikah', 'Emerald Noor Nikah', _nikah),
  artwork('royal', 'Sacred Mandir Classic', AmbientPalette.standard),
  artwork('floral', 'Blush Peony Wax Seal', _floral),
  artwork('sunset', 'Udaipur Lakeside Resort', _sunset),
];

/// Loads the lens and the app fonts, which the test runner leaves out.
Future<void> loadKit() async {
  TestWidgetsFlutterBinding.ensureInitialized();
  await GlassShader.load();
  final manifest = jsonDecode(await rootBundle.loadString('FontManifest.json')) as List<Object?>;
  for (final family in manifest.cast<Map<String, Object?>>()) {
    final loader = FontLoader(family['family']! as String);
    for (final font in (family['fonts']! as List<Object?>).cast<Map<String, Object?>>()) {
      loader.addFont(rootBundle.load(font['asset']! as String));
    }
    await loader.load();
  }
}

void setPhone(WidgetTester t, {Size size = const Size(390, 844), double ratio = 2}) {
  t.view.devicePixelRatio = ratio;
  t.view.physicalSize = size * ratio;
  t.view.padding = FakeViewPadding(top: 24 * ratio);
  t.view.viewPadding = FakeViewPadding(top: 24 * ratio);
  addTearDown(t.view.reset);
}

/// A plain app around one widget, with the kit's theme.
Widget host(
  Widget child, {
  GlassLevel? level,
  bool reducedMotion = false,
  bool highContrast = false,
  double textScale = 1,
}) => GlassSettings(
  level: level,
  child: MaterialApp(
    theme: buildOvTheme(),
    builder: (context, app) => MediaQuery(
      data: MediaQuery.of(context).copyWith(
        disableAnimations: reducedMotion,
        highContrast: highContrast,
        textScaler: TextScaler.linear(textScale),
      ),
      child: app!,
    ),
    home: Scaffold(
      body: ArtworkBackdrop(child: Center(child: child)),
    ),
  ),
);

/// Waits for real image decoding, then runs the clock.
Future<void> showPictures(WidgetTester t) async {
  await t.runAsync(() async {
    for (final element in find.byType(Image).evaluate().toList()) {
      await precacheImage((element.widget as Image).image, element);
    }
    for (final art in artworks) {
      await precacheImage(art.blur, t.element(find.byType(Scaffold).first));
    }
  });
  await settle(t);
}

/// Runs the clock in frames, because some movements start only after others. Endless ones rule out pumpAndSettle.
Future<void> settle(WidgetTester t, [int milliseconds = 2400]) async {
  for (var i = 0; i < milliseconds; i += 40) {
    await t.pump(const Duration(milliseconds: 40));
  }
}

/// Writes the whole screen to [path]. A smaller area would shift the lens.
Future<void> shoot(WidgetTester t, String path) async {
  // ignore: invalid_use_of_protected_member
  final layer = t.binding.renderViews.first.layer! as OffsetLayer;
  await t.runAsync(() async {
    final image = await layer.toImage(Offset.zero & t.view.physicalSize);
    final png = await image.toByteData(format: ui.ImageByteFormat.png);
    File(path)
      ..createSync(recursive: true)
      ..writeAsBytesSync(png!.buffer.asUint8List());
    image.dispose();
  });
}
