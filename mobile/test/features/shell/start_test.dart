import 'package:flutter/foundation.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:ovidsi/app/app.dart';
import 'package:ovidsi/app/bootstrap.dart';
import 'package:ovidsi/core/core.dart';
import 'package:ovidsi/data/data.dart' hide TemplateFonts;
import 'package:ovidsi/features/auth/sign_in_screen.dart';
import 'package:ovidsi/features/gallery/gallery_screen.dart';
import 'package:ovidsi/shared/shared.dart';
import 'package:shared_preferences/shared_preferences.dart';

import '../support.dart';

/// The way main() takes: the choices kept on the phone, then bootstrap with the app itself.
void main() {
  setUpAll(loadApp);

  Future<void> start(WidgetTester t, {required bool signedIn}) async {
    final (flutter, platform) = (FlutterError.onError, PlatformDispatcher.instance.onError);
    setWindow(t, Window.phone);
    SharedPreferences.setMockInitialValues({'glass': 'off'});
    await StoredChoices.open();
    await bootstrap(
      const TheApp(),
      env: const Env(demoRequested: true, apiBase: 'https://api.example.com'),
      openBackend: (_) async => demoBackend(signedIn: signedIn),
    );
    FlutterError.onError = flutter;
    PlatformDispatcher.instance.onError = platform;
    await t.pump();
  }

  testWidgets('somebody who is signed in sees the designs, with the glass they chose', (t) async {
    await start(t, signedIn: true);
    await settle(t, 900);
    expect(find.byType(GalleryScreen), findsOneWidget);
    expect(find.byType(DropletTabBar), findsOneWidget);
    expect(GlassSettings.levelOf(t.element(find.byType(GalleryScreen))), GlassLevel.off);
  });

  testWidgets('somebody new sees the way in', (t) async {
    await start(t, signedIn: false);
    await settle(t, 900);
    expect(find.byType(SignInScreen), findsOneWidget);
    expect(find.text('Continue with Google'), findsOneWidget);
  });
}
