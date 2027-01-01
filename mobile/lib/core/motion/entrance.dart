import 'dart:async';
import 'dart:math' as math;

import 'package:flutter/widgets.dart';

import 'springs.dart';

/// Lets the children of a screen rise into place one after another, once, when they first appear.
///
/// Wrap each block in [Entrance] with its position. Blocks that hold live glass or a lens should use `fade: false`:
/// a surface that reads the screen goes blank while it is partly transparent.
class Entrance extends StatefulWidget {
  const Entrance({super.key, this.index = 0, this.fade = true, this.rise = 26, required this.child});

  /// Position in the sequence. Positions after the eighth start together, so a long list never makes people wait.
  final int index;
  final bool fade;
  final double rise;
  final Widget child;

  @override
  State<Entrance> createState() => _EntranceState();
}

class _EntranceState extends State<Entrance> with SingleTickerProviderStateMixin {
  late final _at = SpringValue(vsync: this, spring: OvSprings.sheet, precision: .002);
  Timer? _wait;
  bool _started = false;

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (_started) return;
    _started = true;
    if (reducedMotionOf(context)) {
      _at.to(1, jump: true);
      return;
    }
    _wait = Timer(Duration(milliseconds: 60 * math.min(widget.index, 8)), () => _at.to(1));
  }

  @override
  void dispose() {
    _wait?.cancel();
    _at.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => AnimatedBuilder(
    animation: _at,
    builder: (context, child) {
      final t = _at.value;
      final moved = Transform.translate(
        offset: Offset(0, (1 - t) * widget.rise),
        child: Transform.scale(scale: .97 + .03 * t, child: child),
      );
      return widget.fade ? Opacity(opacity: (t * 1.4).clamp(0, 1).toDouble(), child: moved) : moved;
    },
    child: widget.child,
  );
}

/// A column whose children enter one after another.
class EntranceStagger extends StatelessWidget {
  const EntranceStagger({super.key, required this.children, this.gap = 14, this.startIndex = 0, this.fade = true});

  final List<Widget> children;

  /// Space between children.
  final double gap;

  /// Position of the first child, when something above it enters too.
  final int startIndex;
  final bool fade;

  @override
  Widget build(BuildContext context) => Column(
    mainAxisSize: MainAxisSize.min,
    crossAxisAlignment: CrossAxisAlignment.stretch,
    spacing: gap,
    children: [for (final (i, child) in children.indexed) Entrance(index: startIndex + i, fade: fade, child: child)],
  );
}
