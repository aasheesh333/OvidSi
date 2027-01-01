import 'package:flutter/foundation.dart';
import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:ovidsi/app/bootstrap.dart';
import 'package:ovidsi/data/data.dart';
import 'package:ovidsi/data/demo/demo_backend.dart';

const _full = Env(
  firebaseProjectId: 'p',
  firebaseSenderId: '1',
  firebaseAndroidApiKey: 'k',
  firebaseAndroidAppId: 'a',
  firestoreDatabaseId: 'd',
  googleWebClientId: 'w',
  apiBase: 'https://api.example.com',
  admobAndroidRewardedId: 'ca-app-pub-1/2',
);

void main() {
  group('settings', () {
    test('name what is missing for each platform', () {
      expect(_full.problems(TargetPlatform.android), isEmpty);
      expect(_full.problems(TargetPlatform.iOS), [
        'FIREBASE_IOS_API_KEY',
        'FIREBASE_IOS_APP_ID',
        'GOOGLE_IOS_CLIENT_ID',
      ]);
      expect(
        const Env().problems(TargetPlatform.android),
        contains('API_BASE'),
      );
      expect(
        const Env(apiBase: 'http://x.example').problems(),
        contains('API_BASE'),
      );
    });

    test('a release build refuses the demo', () {
      const release = Env(demoRequested: true, isRelease: true);
      expect(release.demo, isFalse);
      expect(release.problems(), ['DEMO']);
      const debug = Env(demoRequested: true, isRelease: false);
      expect(debug.demo, isTrue);
      expect(debug.problems(), isEmpty);
    });

    test('real ads are for release builds only', () {
      expect(
        _full.rewardedUnit(TargetPlatform.android),
        startsWith('ca-app-pub-3940256099942544/'),
      );
      const release = Env(
        admobAndroidRewardedId: 'ca-app-pub-1/2',
        isRelease: true,
      );
      expect(release.rewardedUnit(TargetPlatform.android), 'ca-app-pub-1/2');
      expect(
        release.rewardedUnit(TargetPlatform.iOS),
        startsWith('ca-app-pub-3940256099942544/'),
      );
    });

    test('addresses', () {
      expect('${_full.pageUri('a-b')}', 'https://a-b.ovidsi.com');
      expect('${_full.privacyUri}', 'https://ovidsi.com/privacy');
    });
  });

  testWidgets('missing settings are shown by name', (tester) async {
    final (flutter, platform) = (
      FlutterError.onError,
      PlatformDispatcher.instance.onError,
    );
    await bootstrap(const SizedBox(), env: const Env());
    await tester.pump();
    FlutterError.onError = flutter;
    PlatformDispatcher.instance.onError = platform;
    expect(find.text('Setup needed'), findsOneWidget);
    expect(find.text('FIREBASE_PROJECT_ID'), findsOneWidget);
    expect(tester.takeException(), isNull);
  });

  testWidgets('a failed start can be tried again', (tester) async {
    final (flutter, platform) = (
      FlutterError.onError,
      PlatformDispatcher.instance.onError,
    );
    var tries = 0;
    final reported = <Object>[];
    Future<Backend> open(Env env) async {
      FlutterError.onError = (details) => reported.add(details.exception);
      if (tries++ == 0) throw StateError('no Firebase');
      return DemoBackend(pause: Duration.zero);
    }

    final app = Consumer(
      builder: (_, ref, _) => Text(
        ref.watch(authUserProvider).value?.displayName ?? 'waiting',
        textDirection: TextDirection.ltr,
      ),
    );
    await bootstrap(app, env: _full, openBackend: open);
    await tester.pump();
    expect(find.text('OvidSi cannot start'), findsOneWidget);
    expect(reported.single, isA<StateError>());
    await tester.tap(find.text('Try again'));
    await tester.pumpAndSettle();
    FlutterError.onError = flutter;
    PlatformDispatcher.instance.onError = platform;
    expect(find.text('Ananya Sharma'), findsOneWidget);
  });
}
