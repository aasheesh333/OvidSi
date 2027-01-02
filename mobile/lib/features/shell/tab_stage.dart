import 'package:flutter/widgets.dart';

import '../../core/core.dart';

/// Holds the three tabs. All stay alive with their scroll position and input; only the chosen one is laid out, drawn
/// and animated. On a change the new tab comes in over the old one, from the side its button is on, and leaves the
/// same way when the person turns back before it has arrived.
class TabStage extends StatefulWidget {
  const TabStage({super.key, required this.index, required this.children});

  final int index;
  final List<Widget> children;

  @override
  State<TabStage> createState() => _TabStageState();
}

class _TabStageState extends State<TabStage> with SingleTickerProviderStateMixin {
  late final _enter = AnimationController(vsync: this, duration: const Duration(milliseconds: 420), value: 1);

  /// The tab that comes in, or goes out again when the person turns back halfway. At rest it is the open tab.
  late int _moving = widget.index;

  /// The tab it moves over, while it moves.
  int? _below;

  /// The moving tab is on its way out again.
  bool _turnedBack = false;

  static final _spring = SpringCurve(
    SpringDescription.withDampingRatio(mass: 1, stiffness: 210, ratio: .9),
    const Duration(milliseconds: 420),
  );

  @override
  void initState() {
    super.initState();
    _enter.addStatusListener((status) {
      if (_below == null) return;
      if (status == AnimationStatus.completed) {
        setState(() => _below = null);
      } else if (status == AnimationStatus.dismissed && _turnedBack) {
        // It went back out, and the tab below is the open one again.
        setState(() {
          _moving = _below!;
          _below = null;
          _turnedBack = false;
        });
        _enter.value = 1;
      }
    });
  }

  @override
  void didUpdateWidget(TabStage old) {
    super.didUpdateWidget(old);
    if (old.index == widget.index) return;
    if (reducedMotionOf(context)) {
      _below = null;
      _turnedBack = false;
      _moving = widget.index;
      _enter.value = 1;
    } else if (widget.index == _below) {
      // Back before it had arrived: the same tab leaves the way it came, so nothing jumps.
      _turnedBack = true;
      _enter.reverse();
    } else if (widget.index == _moving && _below != null) {
      _turnedBack = false;
      _enter.forward();
    } else {
      _turnedBack = false;
      _below = old.index;
      _moving = widget.index;
      _enter.forward(from: 0);
    }
  }

  @override
  void dispose() {
    _enter.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final below = _below;
    final from = below == null ? 0.0 : (_moving > below ? 1.0 : -1.0);
    // The moving tab lies on top, whatever its position.
    final order = [
      for (var i = 0; i < widget.children.length; i++)
        if (i != _moving) i,
      _moving,
    ];
    return Stack(
      fit: StackFit.expand,
      children: [
        for (final i in order)
          _Tab(
            key: ValueKey(i),
            active: i == widget.index,
            shown: i == _moving || i == below,
            enter: i == _moving ? _enter : const AlwaysStoppedAnimation(1),
            from: from,
            child: widget.children[i],
          ),
      ],
    );
  }
}

class _Tab extends StatelessWidget {
  const _Tab({
    super.key,
    required this.active,
    required this.shown,
    required this.enter,
    required this.from,
    required this.child,
  });

  final bool active, shown;
  final Animation<double> enter;
  final double from;
  final Widget child;

  @override
  Widget build(BuildContext context) => Offstage(
    offstage: !shown,
    child: TickerMode(
      enabled: active,
      child: ExcludeFocus(
        excluding: !active,
        child: ExcludeSemantics(
          excluding: !active,
          child: IgnorePointer(
            ignoring: !active,
            child: AnimatedBuilder(
              animation: enter,
              builder: (context, child) {
                final t = enter.value;
                return Opacity(
                  opacity: Curves.easeOut.transform((t * 3).clamp(0, 1)),
                  child: Transform.translate(
                    offset: Offset((1 - _TabStageState._spring.transform(t)) * 36 * from, 0),
                    child: child,
                  ),
                );
              },
              child: child,
            ),
          ),
        ),
      ),
    ),
  );
}
