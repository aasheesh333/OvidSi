import 'package:flutter/physics.dart';
import 'package:flutter/widgets.dart';

/// The two springs that move everything.
abstract final class OvSprings {
  /// Drops, buttons, toggles: quick, with one visible overshoot.
  static final drop = SpringDescription.withDampingRatio(mass: 1, stiffness: 326, ratio: 0.58);

  /// Sheets, pages, cards: long and soft, barely past the end.
  static final sheet = SpringDescription.withDampingRatio(mass: 1, stiffness: 100, ratio: 0.86);
}

/// A spring as a [Curve], for widgets that only accept a duration. The spring settles at 1.
class SpringCurve extends Curve {
  SpringCurve(SpringDescription spring, Duration duration)
    : _simulation = SpringSimulation(spring, 0, 1, 0),
      _seconds = duration.inMicroseconds / Duration.microsecondsPerSecond;

  static final drop = SpringCurve(OvSprings.drop, const Duration(milliseconds: 720));
  static final sheet = SpringCurve(OvSprings.sheet, const Duration(milliseconds: 800));

  final SpringSimulation _simulation;
  final double _seconds;

  @override
  double transformInternal(double t) => _simulation.x(t * _seconds);
}

/// A number that moves to a target on a spring. It can be grabbed or sent elsewhere at any time and keeps its speed.
class SpringValue extends ChangeNotifier {
  SpringValue({required TickerProvider vsync, required this.spring, double value = 0, this.precision = 0.1})
    : _controller = AnimationController.unbounded(vsync: vsync, value: value),
      _target = value {
    _controller.addListener(notifyListeners);
  }

  final AnimationController _controller;
  final SpringDescription spring;

  /// Distance from the target at which the movement ends: 0.1 for pixels, about 0.001 for a 0 to 1 value.
  final double precision;

  double _target;
  double get target => _target;
  double get value => _controller.value;
  double get velocity => _controller.velocity;
  bool get isMoving => _controller.isAnimating;

  /// Follows a finger directly and stops any running movement.
  set value(double v) {
    _target = v;
    _controller.value = v;
  }

  TickerFuture to(double target, {double? velocity, bool jump = false}) {
    _target = target;
    if (jump) {
      _controller.value = target;
      return TickerFuture.complete();
    }
    return _controller.animateWith(
      SpringSimulation(
        spring,
        _controller.value,
        target,
        velocity ?? _controller.velocity,
        tolerance: Tolerance(distance: precision, velocity: precision * 10),
        snapToEnd: true,
      ),
    );
  }

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }
}

/// True when movement should be replaced by a cut or a short fade. Android and iOS report this in two different flags.
bool reducedMotionOf(BuildContext context) =>
    MediaQuery.disableAnimationsOf(context) || MediaQuery.reduceMotionOf(context);
