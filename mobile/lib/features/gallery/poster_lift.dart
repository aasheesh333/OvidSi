import 'package:flutter/widgets.dart';

import '../../core/core.dart';

/// Lets the poster of a design rise out of the card that was pressed and grow into the large poster of the design
/// screen, and sink back into the card on the way back.
///
/// The gallery wraps each card in [PosterLift.card] and calls [PosterLift.from] when one is pressed; the design
/// screen wraps its poster in [PosterLift.poster]. A design opened any other way, by a link or after Android
/// restored the app, has no card to rise from and simply stands there.
///
/// The way there is a spring, like every other movement: the poster arrives a little past its place and settles.
class PosterLift extends StatelessWidget {
  /// Around a card. [place] tells the cards of one design apart when it is on the screen twice.
  PosterLift.card({super.key, required String place, required String templateId, required this.child})
    : tag = _tag(place, templateId),
      _settles = false;

  /// Around the large poster. [tag] comes from [tagFor], asked once when the screen opens.
  const PosterLift.poster({super.key, required this.tag, required this.child}) : _settles = true;

  final Object tag;
  final Widget child;
  final bool _settles;

  static String? _pressed;

  static String _tag(String place, String templateId) => 'poster $place $templateId';

  /// Remembers which card the person pressed.
  static void from(String place, String templateId) => _pressed = _tag(place, templateId);

  /// The tag of the card [templateId] was opened from, or one that no card has.
  static Object tagFor(String templateId) {
    final pressed = _pressed;
    _pressed = null;
    return pressed != null && pressed.endsWith(' $templateId') ? pressed : Object();
  }

  static final _rise = SpringCurve(OvSprings.sheet, const Duration(milliseconds: 620));

  @override
  Widget build(BuildContext context) => HeroMode(
    enabled: !reducedMotionOf(context),
    child: Hero(
      tag: tag,
      // Asked of the side the poster flies to: up on the spring, down with the page that leaves.
      createRectTween: (begin, end) =>
          _LiftTween(begin: begin, end: end, curve: _settles ? _rise : Curves.easeInOutCubic),
      flightShuttleBuilder: _shuttle,
      child: child,
    ),
  );

  /// In flight the large poster is shown, and over it the card it came from, whose name plate melts away in the
  /// first part of the way instead of vanishing.
  static Widget _shuttle(
    BuildContext context,
    Animation<double> animation,
    HeroFlightDirection direction,
    BuildContext from,
    BuildContext to,
  ) {
    final rising = direction == HeroFlightDirection.push;
    final card = ((rising ? from : to).widget as Hero).child;
    final poster = ((rising ? to : from).widget as Hero).child;
    return IgnorePointer(
      child: ExcludeSemantics(
        child: Stack(
          fit: StackFit.expand,
          children: [
            poster,
            FadeTransition(
              opacity: animation.drive(
                Tween<double>(begin: 1, end: 0).chain(CurveTween(curve: const Interval(0, .3))),
              ),
              child: card,
            ),
          ],
        ),
      ),
    );
  }
}

/// The framework moves a flight along its own fixed curve. This takes that curve out again and puts [curve] in its
/// place, so the poster moves like the page it belongs to.
class _LiftTween extends RectTween {
  _LiftTween({super.begin, super.end, required this.curve});

  final Curve curve;

  @override
  Rect? lerp(double t) => Rect.lerp(begin, end, curve.transform(_straightened(t)));

  static double _straightened(double t) {
    if (t <= 0) return 0;
    if (t >= 1) return 1;
    var low = 0.0, high = 1.0;
    for (var step = 0; step < 16; step++) {
      final middle = (low + high) / 2;
      Curves.fastOutSlowIn.transform(middle) < t ? low = middle : high = middle;
    }
    return (low + high) / 2;
  }
}
