import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:flutter/services.dart';
import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:intl/date_symbol_data_local.dart';

import '../core/env.dart';
import '../data/demo/demo_backend.dart';
import '../data/firebase/firebase_backend.dart';
import '../data/providers.dart';
import '../data/repositories/backend.dart';

/// Starts the app: settings, Firebase or the demo data, then [app]. The native
/// splash stays until the first frame. Whatever goes wrong ends in a screen
/// that says so, never in a crash or an endless splash.
Future<void> bootstrap(
  Widget app, {
  Env env = Env.current,
  Future<Backend> Function(Env env) openBackend = _openBackend,
}) async {
  WidgetsFlutterBinding.ensureInitialized();
  _catchErrors();
  // Newer Android does this by itself; older ones need to be asked.
  unawaited(SystemChrome.setEnabledSystemUIMode(SystemUiMode.edgeToEdge));
  await initializeDateFormatting('hi');

  final problems = env.problems();
  if (problems.isNotEmpty) {
    runApp(StartProblem.settings(problems, debug: !env.isRelease));
    return;
  }

  final Backend backend;
  try {
    backend = await openBackend(env);
  } catch (error, stack) {
    _report(error, stack);
    runApp(
      StartProblem.failed(
        onRetry: () => bootstrap(app, env: env, openBackend: openBackend),
      ),
    );
    return;
  }

  runApp(
    ProviderScope(
      retry: noRetry,
      overrides: [
        envProvider.overrideWithValue(env),
        backendProvider.overrideWithValue(backend),
      ],
      child: app,
    ),
  );
  // The consent form, where the law wants one, needs a screen under it.
  WidgetsBinding.instance.addPostFrameCallback(
    (_) => unawaited(backend.ads.gatherConsent()),
  );
}

Future<Backend> _openBackend(Env env) async =>
    env.demo ? DemoBackend() : await FirebaseBackend.start(env);

void _catchErrors() {
  FlutterError.onError = FlutterError.presentError;
  // Errors nobody waited for, from every zone.
  PlatformDispatcher.instance.onError = (error, stack) {
    _report(error, stack);
    return true;
  };
}

void _report(Object error, StackTrace stack) => FlutterError.reportError(
  FlutterErrorDetails(exception: error, stack: stack),
);

/// Shown instead of the app when it cannot start.
class StartProblem extends StatelessWidget {
  const StartProblem._(this.title, this.text, this.keys, this.onRetry);

  /// Debug builds name the settings that are missing.
  factory StartProblem.settings(List<String> keys, {required bool debug}) {
    if (!debug) {
      return const StartProblem._(
        'OvidSi cannot start',
        'This copy of the app is not complete. Please install it again from '
            'the store.',
        [],
        null,
      );
    }
    return StartProblem._(
      'Setup needed',
      'Copy config/app.example.json to config/app.json, fill in the keys '
          'below and start with --dart-define-from-file=config/app.json. To '
          'look around first, start with --dart-define=DEMO=true.',
      keys,
      null,
    );
  }

  factory StartProblem.failed({required VoidCallback onRetry}) =>
      StartProblem._(
        'OvidSi cannot start',
        'Something went wrong while starting. Check your connection and try '
            'again.',
        const [],
        onRetry,
      );

  final String title;
  final String text;
  final List<String> keys;
  final VoidCallback? onRetry;

  static const _ivory = Color(0xFFFFF6EA);
  static const _gold = Color(0xFFE3BE78);

  @override
  Widget build(BuildContext context) => Directionality(
    textDirection: TextDirection.ltr,
    child: ColoredBox(
      color: const Color(0xFF2A0712),
      child: SafeArea(
        child: Center(
          child: SingleChildScrollView(
            padding: const EdgeInsets.all(28),
            child: ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 460),
              child: DefaultTextStyle(
                style: const TextStyle(
                  color: _ivory,
                  fontSize: 16,
                  height: 1.5,
                ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Semantics(
                      header: true,
                      child: Text(
                        title,
                        style: const TextStyle(fontSize: 28, height: 1.2),
                      ),
                    ),
                    const SizedBox(height: 12),
                    Text(text),
                    const SizedBox(height: 16),
                    for (final key in keys)
                      Padding(
                        padding: const EdgeInsets.only(bottom: 6),
                        child: Text(key, style: const TextStyle(color: _gold)),
                      ),
                    if (onRetry case final retry?)
                      Semantics(
                        button: true,
                        child: GestureDetector(
                          behavior: HitTestBehavior.opaque,
                          onTap: retry,
                          child: const SizedBox(
                            height: 48,
                            child: Align(
                              alignment: Alignment.centerLeft,
                              child: Text(
                                'Try again',
                                style: TextStyle(color: _gold, fontSize: 18),
                              ),
                            ),
                          ),
                        ),
                      ),
                  ],
                ),
              ),
            ),
          ),
        ),
      ),
    ),
  );
}
