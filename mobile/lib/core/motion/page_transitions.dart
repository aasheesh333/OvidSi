import 'package:flutter/services.dart';
import 'package:material_ui/material_ui.dart';

import 'springs.dart';

/// Pages come up softly on the sheet spring over the page below. On Android the system back gesture
/// drives the same movement under the finger. Used through `buildOvTheme`; iOS keeps its own edge swipe.
class OvPageTransitionsBuilder extends PageTransitionsBuilder {
  const OvPageTransitionsBuilder();

  @override
  Duration get transitionDuration => const Duration(milliseconds: 620);

  @override
  Duration get reverseTransitionDuration => const Duration(milliseconds: 420);

  @override
  Widget buildTransitions<T>(
    PageRoute<T> route,
    BuildContext context,
    Animation<double> animation,
    Animation<double> secondaryAnimation,
    Widget child,
  ) => _BackGesture(
    route: route,
    child: _PageMotion(route: route, enter: animation, child: child),
  );
}

class _PageMotion extends StatelessWidget {
  const _PageMotion({required this.route, required this.enter, required this.child});
  final PageRoute<Object?> route;
  final Animation<double> enter;
  final Widget child;

  static final _spring = SpringCurve(OvSprings.sheet, const Duration(milliseconds: 620));

  @override
  Widget build(BuildContext context) {
    if (reducedMotionOf(context)) return FadeTransition(opacity: enter, child: child);
    return AnimatedBuilder(
      animation: enter,
      builder: (context, child) {
        final held = route.popGestureInProgress;
        final t = held
            ? enter.value
            : (enter.status == AnimationStatus.reverse ? Curves.easeInOutCubic : _spring).transform(enter.value);
        // A page opacity below 1 is applied to the whole screen, which live glass can take; smaller groups could not.
        return Opacity(
          opacity: held ? 1 : (t * 1.8).clamp(0, 1).toDouble(),
          child: Transform.translate(
            offset: Offset(0, held ? 0 : 34 * (1 - t)),
            child: Transform.scale(
              scale: held ? .9 + .1 * t : .965 + .035 * t,
              child: ClipRRect(
                clipBehavior: t < 1 && held ? Clip.antiAlias : Clip.none,
                borderRadius: BorderRadius.circular(36),
                child: child,
              ),
            ),
          ),
        );
      },
      child: child,
    );
  }
}

/// Forwards the Android back gesture to the route while it is on top.
class _BackGesture extends StatefulWidget {
  const _BackGesture({required this.route, required this.child});
  final PageRoute<Object?> route;
  final Widget child;

  @override
  State<_BackGesture> createState() => _BackGestureState();
}

class _BackGestureState extends State<_BackGesture> with WidgetsBindingObserver {
  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    super.dispose();
  }

  @override
  bool handleStartBackGesture(PredictiveBackEvent backEvent) {
    if (backEvent.isButtonEvent || !widget.route.isCurrent || !widget.route.popGestureEnabled) return false;
    widget.route.handleStartBackGesture(progress: 1 - backEvent.progress);
    return true;
  }

  @override
  void handleUpdateBackGestureProgress(PredictiveBackEvent backEvent) =>
      widget.route.handleUpdateBackGestureProgress(progress: 1 - backEvent.progress);

  @override
  void handleCancelBackGesture() => widget.route.handleCancelBackGesture();

  @override
  void handleCommitBackGesture() => widget.route.handleCommitBackGesture();

  @override
  Widget build(BuildContext context) => widget.child;
}
