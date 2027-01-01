import 'package:flutter/rendering.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:ovidsi/core/core.dart';
import 'package:ovidsi/features/auth/sign_in_screen.dart';

import '../support.dart';

/// The drops drift for as long as the screen is open. Nothing else may be painted again because of them.
void main() {
  setUpAll(loadApp);

  testWidgets('at rest only the drops are painted again', (t) async {
    await openApp(t, signedIn: false);
    final painted = <RenderObject>{};
    debugOnProfilePaint = painted.add;
    await settle(t, 400);
    debugOnProfilePaint = null;
    final drops = find.byType(WaterDrop).evaluate().map((element) => element.renderObject!).toSet();
    bool belongsToDrop(RenderObject object) {
      for (RenderObject? up = object; up != null; up = up.parent) {
        if (drops.contains(up)) return true;
      }
      // The layer around a drop.
      var found = false;
      void look(RenderObject child) {
        found = found || drops.contains(child);
        if (!found && child is! RenderStack) child.visitChildren(look);
      }

      if (object is! RenderStack) object.visitChildren(look);
      return found;
    }

    expect(painted, isNotEmpty);
    expect(painted.where((object) => !belongsToDrop(object)), isEmpty);
    expect(find.byType(SignInScreen), findsOneWidget);
  });

  testWidgets('glass on this screen does not read the screen', (t) async {
    await openApp(t, signedIn: false);
    expect(screenReadings(t), 0);
    await t.tap(find.text('Use email'));
    await settle(t, 900);
    expect(screenReadings(t), 0);
  });
}
