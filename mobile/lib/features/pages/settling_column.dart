import 'package:flutter/widgets.dart';

import '../../core/core.dart';

/// A column that never jumps. A child that is new makes room for itself softly, and one that is gone closes up over
/// a moment, so that a page that was deleted, taken down or published does not throw the rest about.
///
/// Every child needs a key of its own, which is how the column knows who came and who left.
class SettlingColumn extends StatefulWidget {
  const SettlingColumn({super.key, required this.children, this.gap = 14});

  final List<Widget> children;

  /// Room below every child. It closes up with the child.
  final double gap;

  @override
  State<SettlingColumn> createState() => _SettlingColumnState();
}

class _Item {
  _Item(this.child, this.room);
  Widget child;

  /// 0 takes no room, 1 all of it.
  final AnimationController room;
  bool leaving = false;

  Key get key => child.key!;
}

class _SettlingColumnState extends State<SettlingColumn> with TickerProviderStateMixin {
  static const _time = Duration(milliseconds: 520);

  late List<_Item> _items = [for (final child in widget.children) _item(child, shown: true)];

  _Item _item(Widget child, {required bool shown}) {
    assert(child.key != null, 'Every child of a SettlingColumn needs a key.');
    return _Item(child, AnimationController(vsync: this, duration: _time, value: shown ? 1 : 0));
  }

  @override
  void didUpdateWidget(SettlingColumn old) {
    super.didUpdateWidget(old);
    final still = reducedMotionOf(context);
    final before = {for (final item in _items) item.key: item};
    final next = <_Item>[];
    for (final child in widget.children) {
      final known = before.remove(child.key);
      if (known == null) {
        next.add(_item(child, shown: still)..room.forward());
      } else {
        known.child = child;
        if (known.leaving) {
          // It came back before it was gone.
          known.leaving = false;
          known.room.forward();
        }
        next.add(known);
      }
    }
    // Whoever is not in the list any more stays where it was while it closes up.
    for (final (at, item) in _items.indexed) {
      if (!before.containsKey(item.key)) continue;
      if (still) {
        item.room.dispose();
        continue;
      }
      if (!item.leaving) {
        item.leaving = true;
        item.room.reverse().whenCompleteOrCancel(() {
          if (!mounted || !item.leaving) return;
          setState(() => _items.remove(item));
          item.room.dispose();
        });
      }
      next.insert(at.clamp(0, next.length), item);
    }
    _items = next;
  }

  @override
  void dispose() {
    for (final item in _items) {
      item.room.dispose();
    }
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => Column(
    mainAxisSize: MainAxisSize.min,
    crossAxisAlignment: CrossAxisAlignment.stretch,
    children: [
      for (final item in _items)
        _Room(
          key: item.key,
          room: item.room,
          leaving: item.leaving,
          child: Padding(padding: EdgeInsets.only(bottom: widget.gap), child: item.child),
        ),
    ],
  );
}

class _Room extends StatelessWidget {
  const _Room({super.key, required this.room, required this.leaving, required this.child});
  final AnimationController room;
  final bool leaving;
  final Widget child;

  // The parts around the child are the same at rest and on the move, so that nothing inside starts again.
  @override
  Widget build(BuildContext context) => AnimatedBuilder(
    animation: room,
    builder: (context, child) {
      final t = room.value;
      // Room opens on the spring of the sheets and closes a little faster than it opened.
      final size = leaving ? Curves.easeInOutCubic.transform(t) : SpringCurve.sheet.transform(t).clamp(0.0, 1.0);
      return ClipRect(
        clipBehavior: t == 1 ? Clip.none : Clip.hardEdge,
        child: Align(
          alignment: Alignment.topCenter,
          heightFactor: t == 1 ? 1 : size,
          child: Opacity(opacity: leaving ? Curves.easeIn.transform(t) : 1, child: child),
        ),
      );
    },
    // Nothing that is on its way out can be pressed or read out.
    child: IgnorePointer(
      ignoring: leaving,
      child: ExcludeSemantics(excluding: leaving, child: child),
    ),
  );
}
