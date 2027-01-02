import 'dart:math' as math;

import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/core.dart';
import '../../shared/shared.dart';

/// The room behind signing in: the painted arch over the whole screen, a few drops of water on it, the name of the
/// app in the opening of the arch, and one card of glass at the bottom. On a wide window the painting takes one half
/// and the card the other.
///
/// The card rises with the keyboard and scrolls when there is not enough room; the painting stays where it is.
class AuthScene extends ConsumerStatefulWidget {
  const AuthScene({super.key, required this.label, required this.showBrand, required this.child});

  /// Name of the screen for screen readers.
  final String label;

  /// The name of the app gives way once the card holds a form.
  final bool showBrand;

  /// What is in the card.
  final Widget child;

  /// Whether the name of the app has room in the arch. Where it has none, the card shows it, small.
  static bool hasRoomForBrand(BuildContext context) {
    final layout = OvLayout.of(context);
    return layout.twoPanes || layout.size.height >= 720 && MediaQuery.textScalerOf(context).scale(10) <= 12;
  }

  static const _painting = 'sacred_mandir_classic';
  static const _blur = AssetImage('assets/blur/$_painting.webp');
  static const _poster = AssetImage('assets/posters/$_painting.webp');

  @override
  ConsumerState<AuthScene> createState() => _AuthSceneState();
}

class _AuthSceneState extends ConsumerState<AuthScene> {
  /// Keeps the card, its input and its focus when a phone is unfolded and the card moves to the other layout.
  final _card = GlobalKey();

  @override
  Widget build(BuildContext context) {
    final layout = OvLayout.of(context);
    final card = Entrance(
      index: 2,
      key: _card,
      // A layer of its own would keep the piece of the painting it was drawn with while the keyboard moves the card.
      fade: false,
      child: GlassSurface(
        shape: const GlassShape(40),
        padding: const EdgeInsets.fromLTRB(20, 26, 20, 10),
        child: widget.child,
      ),
    );
    return ArtPage(
      label: widget.label,
      // Beside the painting the light of the page stays back.
      brightness: .45,
      child: layout.twoPanes ? _twoPanes(context, layout, card) : _onePane(context, layout, card),
    );
  }

  Widget _onePane(BuildContext context, OvLayout layout, Widget card) {
    final keyboard = MediaQuery.viewInsetsOf(context).bottom;
    final height = layout.size.height;
    final roomy = AuthScene.hasRoomForBrand(context);
    return _Painting(
      size: layout.size,
      child: SingleChildScrollView(
        // In a form the lower edge, with the button, is what must stay in sight.
        reverse: !widget.showBrand,
        keyboardDismissBehavior: ScrollViewKeyboardDismissBehavior.onDrag,
        padding: EdgeInsets.only(bottom: keyboard),
        child: ConstrainedBox(
          constraints: BoxConstraints(minHeight: height - keyboard),
          child: Padding(
            padding: EdgeInsets.fromLTRB(12, layout.topInset, 12, 12 + (keyboard > 0 ? 0 : layout.safe.bottom * .5)),
            child: Column(
              mainAxisAlignment: MainAxisAlignment.end,
              children: [
                _Collapsing(
                  shown: widget.showBrand && roomy && keyboard == 0,
                  child: const Padding(padding: EdgeInsets.only(bottom: 26), child: _Brand()),
                ),
                OvColumn(maxWidth: 460, child: card),
              ],
            ),
          ),
        ),
      ),
    );
  }

  Widget _twoPanes(BuildContext context, OvLayout layout, Widget card) {
    final keyboard = MediaQuery.viewInsetsOf(context).bottom;
    final left = OvLayout.hingeOf(context) ?? layout.size.width * .5;
    return Row(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        SizedBox(
          width: left,
          child: _Painting(
            size: Size(left, layout.size.height),
            child: Align(
              alignment: const Alignment(0, .12),
              // Between the pillars.
              child: ConstrainedBox(
                constraints: BoxConstraints(maxWidth: left * .37),
                child: const _Brand(),
              ),
            ),
          ),
        ),
        Expanded(
          child: LayoutBuilder(
            builder: (context, constraints) => SingleChildScrollView(
              padding: EdgeInsets.only(bottom: keyboard),
              child: ConstrainedBox(
                constraints: BoxConstraints(minHeight: constraints.maxHeight - keyboard),
                child: Padding(
                  padding: EdgeInsets.fromLTRB(28, layout.safe.top + 20, 28, layout.safe.bottom + 20),
                  child: Center(
                    child: ConstrainedBox(constraints: const BoxConstraints(maxWidth: 440), child: card),
                  ),
                ),
              ),
            ),
          ),
        ),
      ],
    );
  }
}

/// The painting, sharp, with its blur for the glass that lies on it.
class _Painting extends StatelessWidget {
  const _Painting({required this.size, required this.child});

  /// Of the area it fills. Given instead of measured: a [LayoutBuilder] around a movement without end would lay out
  /// and paint the whole screen on every frame.
  final Size size;
  final Widget child;

  @override
  Widget build(BuildContext context) {
    final Size(width: w, height: h) = size;
    final unit = math.min(w / 390, h / 760).clamp(.7, 1.5);
    Widget drop(double x, double y, double size, double phase) => Positioned(
      left: w * x,
      top: h * y,
      // Each on a layer of its own, or the card would be painted again with them.
      child: RepaintBoundary(
        child: WaterDrop(size: size * unit, phase: phase),
      ),
    );
    return GlassStill(
      image: AuthScene._blur,
      child: Stack(
        fit: StackFit.expand,
        children: [
          // Water shows the painting itself, glass its blur.
          GlassStill(
            image: AuthScene._poster,
            child: Stack(
              fit: StackFit.expand,
              children: [
                const Image(image: AuthScene._poster, fit: BoxFit.cover, excludeFromSemantics: true),
                const DecoratedBox(
                  decoration: BoxDecoration(
                    gradient: LinearGradient(
                      begin: Alignment.topCenter,
                      end: Alignment.bottomCenter,
                      colors: [Color(0x4D2A0712), Color(0x002A0712), Color(0x002A0712), Color(0xD92A0712)],
                      stops: [0, .3, .52, 1],
                    ),
                  ),
                ),
                drop(.1, .145, 82, 0),
                drop(.738, .225, 60, .38),
                drop(.164, .268, 32, .7),
              ],
            ),
          ),
          child,
        ],
      ),
    );
  }
}

/// The mark and the name, in the ink of the painting, for the pale opening of the arch.
class _Brand extends StatelessWidget {
  const _Brand();

  static const _ink = Color(0xFF6B1F12);

  @override
  Widget build(BuildContext context) => Semantics(
    container: true,
    label: 'OvidSi, wedding invitation pages maker',
    child: ExcludeSemantics(
      child: MediaQuery.withClampedTextScaling(
        maxScaleFactor: 1.3,
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            const Entrance(child: BrandMark(height: 84)),
            const SizedBox(height: 12),
            Entrance(
              index: 1,
              child: Column(
                children: [
                  Text('OvidSi', style: OvType.display.copyWith(fontSize: 40, height: 1, color: _ink)),
                  const SizedBox(height: 7),
                  Text(
                    'Wedding invitation pages maker',
                    textAlign: TextAlign.center,
                    style: OvType.body.copyWith(fontSize: 12.5, fontWeight: FontWeight.w600, color: _ink),
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    ),
  );
}

/// Takes its child out of the column softly, and brings it back the same way.
class _Collapsing extends StatelessWidget {
  const _Collapsing({required this.shown, required this.child});
  final bool shown;
  final Widget child;

  @override
  Widget build(BuildContext context) => TweenAnimationBuilder(
    tween: Tween(end: shown ? 1.0 : 0.0),
    // On the same spring as the card below it, so that the two move as one.
    duration: reducedMotionOf(context) ? Duration.zero : AuthStepSwitcher._time,
    curve: AuthStepSwitcher._spring,
    builder: (context, t, child) => t <= 0
        ? const SizedBox.shrink()
        : Opacity(
            opacity: t.clamp(0, 1),
            child: ClipRect(
              clipBehavior: t < 1 ? Clip.hardEdge : Clip.none,
              child: Align(alignment: Alignment.bottomCenter, heightFactor: t, child: child),
            ),
          ),
    child: child,
  );
}

/// The content of the card, which grows and shrinks on a spring when one step follows another. Steps with the same
/// key are one step: their fields stay as they are, and the keyboard stays open.
class AuthStepSwitcher extends StatelessWidget {
  const AuthStepSwitcher({super.key, required this.child});
  final Widget child;

  static const _time = Duration(milliseconds: 560);
  static final _spring = SpringCurve(OvSprings.sheet, _time);

  @override
  Widget build(BuildContext context) {
    final still = reducedMotionOf(context);
    return AnimatedSize(
      duration: still ? Duration.zero : _time,
      curve: _spring,
      alignment: Alignment.topCenter,
      clipBehavior: Clip.none,
      child: AnimatedSwitcher(
        duration: still ? Duration.zero : const Duration(milliseconds: 260),
        switchInCurve: const Interval(.35, 1, curve: Curves.easeOut),
        switchOutCurve: const Interval(.5, 1, curve: Curves.easeIn),
        layoutBuilder: (current, previous) => Stack(
          alignment: Alignment.topCenter,
          clipBehavior: Clip.none,
          children: [
            // The card has the height of the new step at once.
            for (final old in previous) Positioned(left: 0, right: 0, top: 0, child: IgnorePointer(child: old)),
            ?current,
          ],
        ),
        child: child,
      ),
    );
  }
}
