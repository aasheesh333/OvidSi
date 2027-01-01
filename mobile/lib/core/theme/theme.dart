import 'package:material_ui/material_ui.dart';

import '../motion/page_transitions.dart';
import 'colors.dart';
import 'type.dart';

/// The Material theme behind the glass: text selection, system pickers, licences page and page transitions.
ThemeData buildOvTheme() {
  const scheme = ColorScheme.dark(
    primary: OvColors.goldStrong,
    onPrimary: OvColors.onAmber,
    secondary: OvColors.goldLabel,
    onSecondary: OvColors.onAmber,
    surface: Color(0xFF3A0F1B),
    onSurface: OvColors.ink,
    onSurfaceVariant: OvColors.inkMuted,
    outline: Color(0xFFB98F7C),
    error: OvColors.danger,
    onError: OvColors.ground,
  );
  final base = ThemeData(
    colorScheme: scheme,
    scaffoldBackgroundColor: OvColors.ground,
    fontFamily: OvType.sans,
    fontFamilyFallback: OvType.sansFallback,
    splashFactory: NoSplash.splashFactory,
    highlightColor: const Color(0x00000000),
    textSelectionTheme: const TextSelectionThemeData(
      cursorColor: OvColors.goldLabel,
      selectionColor: Color(0x66F0CF8E),
      selectionHandleColor: OvColors.goldStrong,
    ),
    // Apple platforms are left out on purpose: they keep their own transition with the edge swipe.
    pageTransitionsTheme: const PageTransitionsTheme(
      builders: {
        TargetPlatform.android: OvPageTransitionsBuilder(),
        TargetPlatform.linux: OvPageTransitionsBuilder(),
        TargetPlatform.windows: OvPageTransitionsBuilder(),
      },
    ),
  );
  return base.copyWith(
    textTheme: base.textTheme
        .apply(bodyColor: OvColors.ink, displayColor: OvColors.ink)
        .copyWith(
          headlineLarge: OvType.display,
          headlineMedium: OvType.title,
          titleLarge: OvType.heading,
          bodyLarge: OvType.input,
          bodyMedium: OvType.body,
          labelLarge: OvType.button,
        ),
  );
}
