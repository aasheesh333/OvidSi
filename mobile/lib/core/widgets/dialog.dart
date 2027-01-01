import 'package:flutter/widgets.dart';

import '../glass/scopes.dart';
import '../glass/shape.dart';
import '../glass/surface.dart';
import '../icons/ov_icon.dart';
import '../motion/springs.dart';
import '../theme/colors.dart';
import '../theme/type.dart';
import 'buttons.dart';
import 'heading.dart';

@immutable
class GlassDialogAction<T> {
  const GlassDialogAction(this.label, {this.value, this.kind = GlassButtonKind.secondary, this.icon});
  final String label;

  /// What the dialog completes with.
  final T? value;
  final GlassButtonKind kind;
  final OvIconData? icon;
}

/// A short question in the middle of the screen. Actions are stacked, the main one first.
/// Completes with the value of the chosen action, or null when it is dismissed.
Future<T?> showGlassDialog<T>(
  BuildContext context, {
  required String title,
  String? message,
  OvIconData? icon,
  Widget? content,
  required List<GlassDialogAction<T>> actions,
  bool dismissible = true,
}) => Navigator.of(context, rootNavigator: true).push(
  RawDialogRoute<T>(
    barrierColor: OvColors.scrim,
    barrierDismissible: dismissible,
    barrierLabel: 'Close',
    transitionDuration: const Duration(milliseconds: 420),
    // The glass grows and is never faded: a fade would cut it off from the screen it reads, and the frost would only
    // appear at the end.
    transitionBuilder: (context, animation, _, child) => reducedMotionOf(context)
        ? child
        : ScaleTransition(
            scale: Tween(
              begin: .04,
              end: 1.0,
            ).animate(CurvedAnimation(parent: animation, curve: _spring, reverseCurve: Curves.easeInCubic)),
            child: child,
          ),
    pageBuilder: (context, _, _) =>
        _GlassDialog<T>(title: title, message: message, icon: icon, content: content, actions: actions),
  ),
);

/// Calmer than a drop: the whole distance is covered here, so a large overshoot would push the edges off a phone.
final _spring = SpringCurve(
  SpringDescription.withDampingRatio(mass: 1, stiffness: 326, ratio: .76),
  const Duration(milliseconds: 420),
);

class _GlassDialog<T> extends StatelessWidget {
  const _GlassDialog({required this.title, this.message, this.icon, this.content, required this.actions});
  final String title;
  final String? message;
  final OvIconData? icon;
  final Widget? content;
  final List<GlassDialogAction<T>> actions;

  @override
  Widget build(BuildContext context) => SafeArea(
    child: Padding(
      padding: EdgeInsets.fromLTRB(26, 26, 26, 26 + MediaQuery.viewInsetsOf(context).bottom),
      child: Center(
        child: ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: 360),
          child: Semantics(
            scopesRoute: true,
            namesRoute: true,
            explicitChildNodes: true,
            label: title,
            child: GlassKeys.none(
              child: GlassSurface(
                live: true,
                shape: const GlassShape(38),
                child: DefaultTextStyle(
                  style: OvType.body,
                  child: FadeTransition(
                    opacity: CurvedAnimation(parent: ModalRoute.of(context)!.animation!, curve: const Interval(.2, .7)),
                    child: SingleChildScrollView(
                      padding: const EdgeInsets.fromLTRB(20, 26, 20, 18),
                      child: Column(
                        mainAxisSize: MainAxisSize.min,
                        crossAxisAlignment: CrossAxisAlignment.stretch,
                        children: [
                          if (icon != null)
                            Padding(
                              padding: const EdgeInsets.only(bottom: 12),
                              child: Center(child: OvIcon(icon!, size: 34, weight: 1.5, color: OvColors.gold)),
                            ),
                          OvHeading(title, align: TextAlign.center),
                          if (message != null)
                            Padding(
                              padding: const EdgeInsets.only(top: 8),
                              child: Text(message!, textAlign: TextAlign.center, style: OvType.body),
                            ),
                          if (content != null) Padding(padding: const EdgeInsets.only(top: 14), child: content),
                          const SizedBox(height: 20),
                          for (final (i, action) in actions.indexed)
                            Padding(
                              padding: EdgeInsets.only(top: i == 0 ? 0 : 10),
                              child: GlassButton(
                                label: action.label,
                                kind: action.kind,
                                icon: action.icon,
                                height: 52,
                                onPressed: () => Navigator.of(context).pop(action.value),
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
        ),
      ),
    ),
  );
}
