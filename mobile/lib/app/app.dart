import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../core/core.dart' hide TemplateFonts;
import '../data/data.dart';
import '../features/auth/email_confirmation.dart';
import '../shared/shared.dart';
import 'router.dart';

/// The app: its look, the strength of its glass, and the way between its screens.
class TheApp extends ConsumerStatefulWidget {
  const TheApp({super.key, this.initialLocation});

  /// Where to start instead of the designs, for tests. A link from outside and a restored state come first.
  final String? initialLocation;

  @override
  ConsumerState<TheApp> createState() => _TheAppState();
}

class _TheAppState extends ConsumerState<TheApp> {
  final _changes = _Signal();
  late final GoRouter _router;
  bool _leftHere = false;

  @override
  void initState() {
    super.initState();
    ref.listenManual(authUserProvider, (before, now) {
      if (before?.value != null && now.value == null) _leftHere = true;
      if (before?.value?.uid != now.value?.uid || before?.hasValue != now.hasValue) _changes.send();
    });
    _router = buildRouter(gate: _gate, changes: _changes, initialLocation: widget.initialLocation);
  }

  AuthGate _gate() {
    // The screens open at the moment of signing out belong to the one who left. A link that arrives later does not.
    final left = _leftHere;
    _leftHere = false;
    final person = ref.read(authUserProvider).value;
    return AuthGate(
      signedIn: person != null,
      newAccount: ref.read(newAccountProvider),
      hasPassword: person?.hasPassword ?? false,
      keepPlace: !left,
    );
  }

  @override
  void dispose() {
    _router.dispose();
    _changes.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final known = ref.watch(authUserProvider.select((user) => user.hasValue || user.hasError));
    final fullGlass = ref.watch(configProvider.select((c) => c.value?.glassAndroid == AndroidGlass.full));
    return GlassSettings(
      level: ref.watch(glassLevelProvider),
      androidDefault: fullGlass ? GlassLevel.full : GlassLevel.balanced,
      child: MaterialApp.router(
        title: 'OvidSi',
        debugShowCheckedModeBanner: false,
        theme: buildOvTheme(),
        routerConfig: _router,
        restorationScopeId: 'ovidsi',
        scrollBehavior: const _Scrolling(),
        // The words of the app are English for now. India first, for the order of day and month in the pickers.
        supportedLocales: const [Locale('en', 'IN'), Locale('en')],
        localizationsDelegates: GlobalMaterialLocalizations.delegates,
        // Until it is known who is there, no screen may start: it would read nothing and then everything again.
        builder: (context, screens) => known ? screens! : const _Opening(),
      ),
    );
  }
}

class _Signal extends ChangeNotifier {
  void send() => notifyListeners();
}

/// The splash picture once more, in the same place, for the moment before the first screen.
class _Opening extends StatelessWidget {
  const _Opening();

  @override
  Widget build(BuildContext context) => const AnnotatedRegion(
    value: ArtPage.systemBars,
    child: ColoredBox(
      color: OvColors.ground,
      child: Center(child: BrandMark(height: 178)),
    ),
  );
}

/// Every list gives way softly at its ends and comes back on a spring.
class _Scrolling extends MaterialScrollBehavior {
  const _Scrolling();

  @override
  ScrollPhysics getScrollPhysics(BuildContext context) =>
      const BouncingScrollPhysics(parent: RangeMaintainingScrollPhysics());

  @override
  Widget buildOverscrollIndicator(BuildContext context, Widget child, ScrollableDetails details) => child;

  @override
  Widget buildScrollbar(BuildContext context, Widget child, ScrollableDetails details) =>
      kIsWeb ? super.buildScrollbar(context, child, details) : child;
}
