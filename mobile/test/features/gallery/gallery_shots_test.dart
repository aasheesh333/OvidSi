import 'package:flutter_test/flutter_test.dart';
import 'package:ovidsi/app/routes.dart';
import 'package:ovidsi/data/data.dart' hide TemplateFonts;
import 'package:ovidsi/shared/shared.dart';

import 'gallery_support.dart';

/// Pictures of the gallery and the design screen, to be looked at next to design/shots/02 to 05.
void main() {
  setUpAll(loadApp);

  testWidgets('the gallery of somebody who comes back', (t) async {
    await openGallery(t);
    await shoot(t, 'gallery/home');
    await t.drag(find.byType(TemplateCard).last, const Offset(0, -520));
    await settle(t, 1200);
    await showPictures(t);
    await shoot(t, 'gallery/home_scrolled');
  });

  testWidgets('the gallery of somebody new', (t) async {
    await openGallery(t, seeded: false);
    await shoot(t, 'gallery/home_new');
  });

  testWidgets('a free design and a design of Pro', (t) async {
    await openGallery(t, at: AppRoutes.design('emerald_noor_nikah'));
    await shoot(t, 'gallery/design_free');
    await closeApp(t);
    await openGallery(t, at: AppRoutes.design('maharaja_velvet_darbar'));
    await shoot(t, 'gallery/design_pro');
  });

  for (final MapEntry(key: name, value: window) in Window.all.entries) {
    testWidgets('gallery and design, $name', (t) async {
      await openGallery(t, window: window);
      await shoot(t, 'gallery/window_${name}_home');
      await closeApp(t);
      await openGallery(t, at: AppRoutes.design('blush_peony'), window: window);
      await shoot(t, 'gallery/window_${name}_design');
    });
  }

  testWidgets('text at 200 % on a small phone, with Hindi names', (t) async {
    final demo = demoBackend();
    demo.profiles.value = {
      for (final MapEntry(:key, :value) in demo.profiles.value.entries)
        key: value.copyWith(name1: 'अनन्या', name2: value.hosts == Hosts.couple ? 'रोहन' : '', language: InviteLanguage.hindi),
    };
    demo.invitations.value = [
      for (final invitation in demo.invitations.value)
        invitation.copyWith(details: demo.profiles.value[invitation.details.occasion]),
    ];
    await openGallery(t, backend: demo, window: Window.small, textScale: 2);
    await shoot(t, 'gallery/large_text_home');
    await closeApp(t);
    await openGallery(t, backend: demo, at: AppRoutes.design('blush_peony'), window: Window.small, textScale: 2);
    await shoot(t, 'gallery/large_text_design');
  });
}
