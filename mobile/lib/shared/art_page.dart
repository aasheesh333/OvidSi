import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../core/core.dart' hide TemplateFonts;
import '../data/data.dart';
import 'artwork.dart';

/// The ground of every screen: the light of a design behind everything, and light icons in the system bars.
///
/// One per screen. When [template] changes, the light fades over. Glass on it is painted without reading the screen.
/// The page runs under the system bars: keep clear of them with [OvLayout.topInset] and [bottomRoomOf].
class ArtPage extends ConsumerWidget {
  const ArtPage({
    super.key,
    this.label,
    this.template,
    this.brightness,
    this.fadeBottom = true,
    this.resizeForKeyboard = false,
    required this.child,
  });

  /// Name of the screen, read out when it opens.
  final String? label;

  /// The design whose light fills the screen. null takes the warm light of the app itself.
  final TemplateSpec? template;

  /// See [ArtworkBackdrop.brightness]. Left out, it is .7 for a design, and lower for the warm light of the app,
  /// whose reds are strong.
  final double? brightness;

  /// Darkens the lower edge, for a tab bar or a row of buttons.
  final bool fadeBottom;

  /// Shortens [child] while the keyboard is open. Leave it off when the screen looks after the keyboard by itself.
  final bool resizeForKeyboard;
  final Widget child;

  static const _home = AssetImage('assets/blur/sacred_mandir_classic.webp');

  /// Room to leave under the content of a screen: the system bar, and on a tab also the tab bar.
  static double bottomRoomOf(BuildContext context) => MediaQuery.paddingOf(context).bottom + 16;

  static const systemBars = SystemUiOverlayStyle(
    statusBarColor: Color(0x00000000),
    statusBarBrightness: Brightness.dark,
    statusBarIconBrightness: Brightness.light,
    systemNavigationBarColor: Color(0x00000000),
    systemNavigationBarIconBrightness: Brightness.light,
    systemNavigationBarContrastEnforced: false,
  );

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final design = template;
    return AnnotatedRegion(
      value: systemBars,
      child: Scaffold(
        backgroundColor: OvColors.ground,
        resizeToAvoidBottomInset: resizeForKeyboard,
        body: ArtworkBackdrop(
          image: design == null ? _home : design.blurImage(ref.watch(backendProvider).templates) ?? _home,
          palette: design?.light ?? AmbientPalette.standard,
          brightness: brightness ?? (design == null ? .5 : .7),
          fadeBottom: fadeBottom,
          child: label == null
              ? child
              : Semantics(scopesRoute: true, namesRoute: true, explicitChildNodes: true, label: label, child: child),
        ),
      ),
    );
  }
}
