import 'dart:io';
import 'dart:ui' as ui;

import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:ovidsi/core/core.dart';
import 'package:ovidsi/dev/glass_gallery.dart';

import 'support.dart';

/// Pictures of the gallery for the eye, and a check that nothing overflows on the way.
/// Lens: `flutter test --enable-impeller`; frost: without the flag. They land in `build/shots/<engine>/`.
void main() {
  final engine = ui.ImageFilter.isShaderFilterSupported ? 'lens' : 'frost';
  final folder = '${Platform.environment['SHOTS'] ?? 'build/shots'}/$engine';
  setUpAll(loadKit);

  Future<void> open(WidgetTester t, {int page = 0, GlassLevel level = GlassLevel.full, int art = 0}) async {
    setPhone(t);
    await t.pumpWidget(
      GlassGalleryApp(artworks: [...artworks.skip(art), ...artworks.take(art)], page: page, level: level),
    );
    await showPictures(t);
  }

  testWidgets('cards', (t) async {
    await open(t);
    await shoot(t, '$folder/cards.png');
    await t.tap(find.bySemanticsLabel('Fill once, see it on every design'));
    await showPictures(t);
    await shoot(t, '$folder/sheet.png');
  });

  testWidgets('tab drop on its way', (t) async {
    await open(t);
    await t.tapAt(const Offset(195, 788));
    await t.pump();
    await t.pump(const Duration(milliseconds: 90));
    await shoot(t, '$folder/drop_moving.png');
    await t.pump(const Duration(seconds: 1));
    final hold = await t.startGesture(const Offset(195, 788));
    for (var i = 0; i < 12; i++) {
      await hold.moveBy(const Offset(5, 0));
      await t.pump(const Duration(milliseconds: 16));
    }
    await t.pump(const Duration(milliseconds: 200));
    await shoot(t, '$folder/drop_held.png');
    await hold.up();
    await t.pump(const Duration(seconds: 2));
  });

  testWidgets('studio', (t) async {
    await open(t, page: 1, art: 1);
    await shoot(t, '$folder/studio.png');
    await t.drag(find.byType(GlassField).first, const Offset(0, -420));
    await settle(t);
    await shoot(t, '$folder/studio_lower.png');
    await t.tap(find.bySemanticsLabel('Publish'));
    await settle(t, 1500);
    await shoot(t, '$folder/publish_filling.png');
    await settle(t, 3600);
    await t.tap(find.bySemanticsLabel('Save draft'));
    await settle(t, 900);
    await shoot(t, '$folder/publish_done.png');
    await settle(t, 6000);
  });

  testWidgets('account', (t) async {
    await open(t, page: 2, art: 1);
    await shoot(t, '$folder/account.png');
    await t.tap(find.text('Ask something'));
    await settle(t, 1000);
    await shoot(t, '$folder/dialog.png');
    await t.pumpWidget(const SizedBox());
  });

  testWidgets('solid', (t) async {
    await open(t, page: 2, art: 1, level: GlassLevel.off);
    await shoot(t, '$folder/solid.png');
    await t.pumpWidget(const SizedBox());
  });
}
