import 'dart:io';
import 'dart:ui' as ui;

import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:ovidsi/core/core.dart';
import 'package:ovidsi/dev/glass_gallery.dart';

import 'support.dart';

/// The gallery under hard conditions: small and large windows, large text, and halfway through each movement.
/// An overflow or an exception fails the test; the pictures land in `build/shots/<engine>/`.
void main() {
  final engine = ui.ImageFilter.isShaderFilterSupported ? 'lens' : 'frost';
  final folder = '${Platform.environment['SHOTS'] ?? 'build/shots'}/$engine';
  setUpAll(loadKit);

  Future<void> open(
    WidgetTester t, {
    required Size size,
    int page = 0,
    double textScale = 1,
    GlassLevel level = GlassLevel.full,
  }) async {
    setPhone(t, size: size);
    t.platformDispatcher.textScaleFactorTestValue = textScale;
    addTearDown(t.platformDispatcher.clearTextScaleFactorTestValue);
    await t.pumpWidget(GlassGalleryApp(artworks: artworks, page: page, level: level));
    await showPictures(t);
  }

  for (final (name, size) in const [
    ('small', Size(320, 640)),
    ('unfolded', Size(720, 760)),
    ('tablet', Size(1180, 820)),
  ]) {
    testWidgets('fits a $name window', (t) async {
      for (var page = 0; page < 3; page++) {
        await open(t, size: size, page: page);
        await shoot(t, '$folder/${name}_$page.png');
        await t.pumpWidget(const SizedBox());
      }
    });
  }

  testWidgets('double text size on a small phone', (t) async {
    for (var page = 0; page < 3; page++) {
      await open(t, size: const Size(360, 740), page: page, textScale: 2);
      await shoot(t, '$folder/text2_$page.png');
      if (page == 0) {
        await t.ensureVisible(find.bySemanticsLabel('Fill once, see it on every design'));
        await settle(t, 200);
        await t.tap(find.bySemanticsLabel('Fill once, see it on every design'));
        await showPictures(t);
        await shoot(t, '$folder/text2_sheet.png');
      }
      await t.pumpWidget(const SizedBox());
    }
  });

  testWidgets('halfway through opening', (t) async {
    await open(t, size: const Size(390, 844));
    await t.tap(find.bySemanticsLabel('Fill once, see it on every design'));
    await settle(t, 200);
    await shoot(t, '$folder/half_sheet.png');
    await settle(t);
    await t.tapAt(const Offset(195, 60));
    await settle(t);

    final context = t.element(find.byType(ArtworkBackdrop));
    showGlassDialog<void>(context, title: 'Halfway', actions: const [GlassDialogAction('Close')]).ignore();
    await settle(t, 120);
    await shoot(t, '$folder/half_dialog.png');
    await settle(t);
    await t.tap(find.text('Close'));
    await settle(t);

    Navigator.of(context)
        .push(
          MaterialPageRoute<void>(
            builder: (_) => Scaffold(
              body: ArtworkBackdrop(
                image: artworks[1].blur,
                child: Stack(
                  children: [
                    Positioned.fill(
                      child: Image(image: artworks[1].painting, fit: BoxFit.cover),
                    ),
                    Positioned(
                      left: 20,
                      top: 60,
                      child: GlassIconButton(icon: OvIcons.x, label: 'Leave', floating: true, onPressed: () {}),
                    ),
                    const Positioned(
                      left: 20,
                      right: 20,
                      top: 300,
                      height: 200,
                      child: GlassCard(live: true, child: Text('A live card while the page is coming in')),
                    ),
                  ],
                ),
              ),
            ),
          ),
        )
        .ignore();
    await showPictures(t);
    await shoot(t, '$folder/page_after.png');
    Navigator.of(context).pop();
    await settle(t, 240);
    await shoot(t, '$folder/half_page.png');
    await settle(t);
  });
}
