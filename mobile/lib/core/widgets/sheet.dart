import 'dart:math' as math;

import 'package:flutter/physics.dart';
import 'package:flutter/widgets.dart';

import '../glass/scopes.dart';
import '../glass/shape.dart';
import '../glass/surface.dart';
import '../motion/haptics.dart';
import '../motion/springs.dart';
import '../theme/colors.dart';
import '../theme/type.dart';

/// Opens a glass sheet from the bottom edge. Completes with the value given to `Navigator.pop`.
///
/// [builder] returns the content only: the sheet adds the glass, the padding, the grabber and scrolling when the
/// content is taller than the screen. It stays above the keyboard.
Future<T?> showGlassSheet<T>(
  BuildContext context, {
  required String label,
  required WidgetBuilder builder,
  bool dismissible = true,
  EdgeInsets padding = GlassSheetRoute.defaultPadding,
}) => Navigator.of(
  context,
  rootNavigator: true,
).push(GlassSheetRoute<T>(label: label, builder: builder, dismissible: dismissible, padding: padding));

/// The same sheet as a page, for go_router's `pageBuilder`.
class GlassSheetPage<T> extends Page<T> {
  const GlassSheetPage({
    super.key,
    super.name,
    super.arguments,
    required this.label,
    required this.builder,
    this.dismissible = true,
    this.padding = GlassSheetRoute.defaultPadding,
  });

  final String label;
  final WidgetBuilder builder;
  final bool dismissible;
  final EdgeInsets padding;

  @override
  Route<T> createRoute(BuildContext context) =>
      GlassSheetRoute<T>(settings: this, label: label, builder: builder, dismissible: dismissible, padding: padding);
}

class GlassSheetRoute<T> extends PopupRoute<T> {
  GlassSheetRoute({
    super.settings,
    required this.label,
    required this.builder,
    this.dismissible = true,
    this.padding = defaultPadding,
  });

  static const defaultPadding = EdgeInsets.fromLTRB(20, 4, 20, 20);

  /// Name of the sheet for screen readers.
  final String label;
  final WidgetBuilder builder;

  /// Whether a tap outside, a drag down or the back gesture closes it.
  final bool dismissible;
  final EdgeInsets padding;

  static final _leave = SpringDescription.withDampingRatio(mass: 1, stiffness: 190, ratio: 1);

  double _releaseSpeed = 0;

  @override
  Color get barrierColor => OvColors.scrim;
  @override
  bool get barrierDismissible => dismissible;
  @override
  String get barrierLabel => 'Close';
  @override
  Duration get transitionDuration => const Duration(milliseconds: 800);

  bool get _still => navigator != null && reducedMotionOf(navigator!.context);

  @override
  Simulation? createSimulation({required bool forward}) {
    if (_still) return SpringSimulation(_leave, forward ? 1 : 0, forward ? 1 : 0, 0);
    return _spring(forward ? OvSprings.sheet : _leave, forward ? 1 : 0, _releaseSpeed);
  }

  Simulation _spring(SpringDescription spring, double target, double speed) => SpringSimulation(
    spring,
    controller!.value,
    target,
    speed,
    tolerance: const Tolerance(distance: .001, velocity: .01),
    snapToEnd: true,
  );

  bool get _isDisplaced => controller!.value < .999;

  void _dragBy(double fraction) => controller!.value -= fraction;

  void _release(double speed) {
    if (dismissible && (speed > .9 || (speed > -.2 && controller!.value < .62))) {
      Haptics.lift();
      _releaseSpeed = -math.max(speed, 0.0);
      navigator?.pop();
    } else {
      controller!.animateWith(_spring(OvSprings.sheet, 1, -speed));
    }
  }

  @override
  Widget buildPage(BuildContext context, Animation<double> animation, Animation<double> secondaryAnimation) =>
      _Sheet(route: this);

  // The sheet moves itself, by its own height; the default would move the whole screen.
  @override
  Widget buildTransitions(BuildContext context, Animation<double> animation, Animation<double> _, Widget child) =>
      child;
}

class _Sheet extends StatefulWidget {
  const _Sheet({required this.route});
  final GlassSheetRoute<Object?> route;

  @override
  State<_Sheet> createState() => _SheetState();
}

class _SheetState extends State<_Sheet> {
  final _scroll = ScrollController();
  final _body = GlobalKey();
  bool _pulling = false;

  double get _height => math.max(200, _body.currentContext?.size?.height ?? 400);

  @override
  void dispose() {
    _scroll.dispose();
    super.dispose();
  }

  /// Takes the part of a scroll that moves the sheet and gives back the rest. Positive is downwards.
  double _takeScroll(ScrollMetrics metrics, double offset) {
    final displaced = widget.route._isDisplaced;
    final atTop = metrics.pixels <= metrics.minScrollExtent;
    if (!widget.route.dismissible || !(atTop && offset > 0 || _pulling && displaced && offset < 0)) return offset;
    _pulling = true;
    widget.route._dragBy(offset / _height);
    return 0;
  }

  bool _endScroll(double pixelsPerSecond) {
    if (!_pulling) return false;
    _pulling = false;
    widget.route._release(-pixelsPerSecond / _height);
    return true;
  }

  @override
  Widget build(BuildContext context) {
    final media = MediaQuery.of(context);
    final route = widget.route;
    // A gesture bar is thin enough to lie over the glass; a button bar is not.
    final bar = media.viewPadding.bottom;
    final keyboard = media.viewInsets.bottom;
    final below = math.max(keyboard, bar > 36 ? bar : 0.0) + 10;
    final inner = route.padding + EdgeInsets.only(bottom: keyboard == 0 && bar <= 36 ? bar * .4 : 0);
    return Align(
      alignment: Alignment.bottomCenter,
      child: Padding(
        padding: EdgeInsets.fromLTRB(10, media.viewPadding.top + 20, 10, below),
        child: AnimatedBuilder(
          animation: route.animation!,
          builder: (context, child) {
            final t = route.animation!.value;
            return FractionalTranslation(
              translation: Offset(0, (1 - t) * 1.08),
              child: Transform.scale(scale: .9 + .1 * t, alignment: Alignment.bottomCenter, child: child),
            );
          },
          child: ConstrainedBox(
            constraints: const BoxConstraints(maxWidth: 540),
            child: Semantics(
              scopesRoute: true,
              namesRoute: true,
              explicitChildNodes: true,
              label: route.label,
              child: GestureDetector(
                key: _body,
                excludeFromSemantics: true,
                onVerticalDragUpdate: route.dismissible ? (d) => route._dragBy(d.delta.dy / _height) : null,
                onVerticalDragEnd: route.dismissible
                    ? (d) => route._release(d.velocity.pixelsPerSecond.dy / _height)
                    : null,
                child: GlassKeys.none(
                  child: GlassSurface(
                    live: true,
                    shape: const GlassShape(42),
                    child: DefaultTextStyle(
                      style: OvType.body,
                      child: const GlassShape(42).clipChild(
                        Column(
                          mainAxisSize: MainAxisSize.min,
                          crossAxisAlignment: CrossAxisAlignment.stretch,
                          children: [
                            if (route.dismissible) const _Grabber() else const SizedBox(height: 20),
                            Flexible(
                              child: ScrollConfiguration(
                                behavior: const _SheetScrolling(),
                                child: SingleChildScrollView(
                                  controller: _scroll,
                                  physics: _SheetPhysics(take: _takeScroll, end: _endScroll),
                                  padding: inner,
                                  child: Builder(builder: route.builder),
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
          ),
        ),
      ),
    );
  }
}

class _Grabber extends StatelessWidget {
  const _Grabber();

  @override
  Widget build(BuildContext context) => Semantics(
    container: true,
    button: true,
    label: 'Close',
    onTap: () => Navigator.maybePop(context),
    child: SizedBox(
      height: 24,
      child: Align(
        alignment: const Alignment(0, .1),
        child: Container(
          width: 38,
          height: 5,
          decoration: BoxDecoration(color: OvColors.ink.withValues(alpha: .38), borderRadius: BorderRadius.circular(3)),
        ),
      ),
    ),
  );
}

class _SheetScrolling extends ScrollBehavior {
  const _SheetScrolling();

  @override
  Widget buildOverscrollIndicator(BuildContext context, Widget child, ScrollableDetails details) => child;

  @override
  Widget buildScrollbar(BuildContext context, Widget child, ScrollableDetails details) => child;
}

/// Lets one finger scroll the content and then pull the sheet down once the content is at its top.
class _SheetPhysics extends ClampingScrollPhysics {
  const _SheetPhysics({required this.take, required this.end, super.parent});
  final double Function(ScrollMetrics metrics, double offset) take;
  final bool Function(double pixelsPerSecond) end;

  @override
  _SheetPhysics applyTo(ScrollPhysics? ancestor) => _SheetPhysics(take: take, end: end, parent: buildParent(ancestor));

  // Without this, content that fits would leave the drag to the sheet only where there is no content.
  @override
  bool shouldAcceptUserOffset(ScrollMetrics position) => true;

  @override
  double applyPhysicsToUserOffset(ScrollMetrics position, double offset) => take(position, offset);

  @override
  Simulation? createBallisticSimulation(ScrollMetrics position, double velocity) =>
      end(velocity) ? null : super.createBallisticSimulation(position, velocity);
}
