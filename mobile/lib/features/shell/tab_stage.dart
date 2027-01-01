import 'package:flutter/widgets.dart';

import '../../core/core.dart';

/// Holds the three tabs. All stay alive with their scroll position and input; only the chosen one is laid out, drawn
/// and animated. On a change the new tab comes in over the old one, from the side its button is on.
class TabStage extends StatefulWidget {
  const TabStage({super.key, required this.index, required this.children});

  final int index;
  final List<Widget> children;

  @override
  State<TabStage> createState() => _TabStageState();
}

class _TabStageState extends State<TabStage> with SingleTickerProviderStateMixin {
  late final _enter = AnimationController(vsync: this, duration: const Duration(milliseconds: 420), value: 1);
  int? _leaving;

  static final _spring = SpringCurve(
    SpringDescription.withDampingRatio(mass: 1, stiffness: 210, ratio: .9),
    const Duration(milliseconds: 420),
  );

  @override
  void initState() {
    super.initState();
    _enter.addStatusListener((status) {
      if (status == AnimationStatus.completed && _leaving != null) setState(() => _leaving = null);
    });
  }

  @override
  void didUpdateWidget(TabStage old) {
    super.didUpdateWidget(old);
    if (old.index == widget.index) return;
    if (reducedMotionOf(context)) {
      _leaving = null;
      _enter.value = 1;
    } else {
      _leaving = old.index;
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
    final from = _leaving == null ? 0.0 : (widget.index > _leaving! ? 1.0 : -1.0);
    // The new tab lies on top, whatever its position.
    final order = [
      for (var i = 0; i < widget.children.length; i++)
        if (i != widget.index) i,
      widget.index,
    ];
    return Stack(
      fit: StackFit.expand,
      children: [
        for (final i in order)
          _Tab(
            key: ValueKey(i),
            active: i == widget.index,
            shown: i == widget.index || i == _leaving,
            enter: i == widget.index ? _enter : const AlwaysStoppedAnimation(1),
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
