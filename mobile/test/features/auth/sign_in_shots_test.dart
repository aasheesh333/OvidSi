import 'package:flutter_test/flutter_test.dart';
import 'package:ovidsi/core/core.dart';

import '../support.dart';

/// Pictures of signing in, and a check that nothing overflows on the way.
void main() {
  setUpAll(loadApp);

  for (final MapEntry(key: name, value: window) in Window.all.entries) {
    testWidgets('welcome and form, $name', (t) async {
      await openApp(t, signedIn: false, window: window);
      await shoot(t, 'auth/welcome_$name');
      await t.ensureVisible(find.bySemanticsLabel('Use email'));
      await t.tap(find.bySemanticsLabel('Use email'));
      await settle(t);
      await shoot(t, 'auth/form_$name');
      await setKeyboard(t, window.height < 450 ? 180 : 290);
      await shoot(t, 'auth/keyboard_$name');
    });
  }

  for (final window in const ['small', 'phone']) {
    testWidgets('large text, $window', (t) async {
      await openApp(t, signedIn: false, window: Window.all[window]!, textScale: 2);
      await shoot(t, 'auth/large_text_$window');
      await t.ensureVisible(find.bySemanticsLabel('Use email'));
      await t.tap(find.bySemanticsLabel('Use email'));
      await settle(t);
      await shoot(t, 'auth/large_text_form_$window');
    });
  }

  testWidgets('high contrast', (t) async {
    await openApp(t, signedIn: false, highContrast: true);
    await shoot(t, 'auth/high_contrast');
  });

  testWidgets('lens', (t) async {
    await openApp(t, signedIn: false, glass: GlassLevel.full);
    await shoot(t, 'auth/full_glass');
  });
}
