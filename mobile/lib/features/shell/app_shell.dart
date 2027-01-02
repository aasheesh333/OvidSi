import 'dart:math' as math;

import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/core.dart';

/// The three tabs and the tab bar with its drop of water.
///
/// Inside a tab, `MediaQuery.paddingOf(context).bottom` includes the bar, so lists that use it (or
/// `ArtPage.bottomRoomOf`) end above it. While the keyboard is open it covers the bar, and the padding shrinks to
/// what the bar still needs above the keyboard, usually nothing.
class AppShell extends StatelessWidget {
  const AppShell({super.key, required this.shell});

  final StatefulNavigationShell shell;

  static const tabs = [
    DropletTab(icon: OvIcons.sparkles, label: 'Designs'),
    DropletTab(icon: OvIcons.bookHeart, label: 'My pages'),
    DropletTab(icon: OvIcons.userRound, label: 'Account'),
  ];

  @override
  Widget build(BuildContext context) {
    final media = MediaQuery.of(context);
    // Above a thin gesture bar it can sit close to the edge, above three buttons it cannot.
    final below = media.viewPadding.bottom;
    final gap = below == 0 ? 22.0 : below + (below > 36 ? 10 : 4);
    final room = gap + DropletTabBar.barHeight(context);
    // Back goes to the first tab before it leaves the app.
    return PopScope(
      canPop: shell.currentIndex == 0,
      onPopInvokedWithResult: (popped, _) {
        if (!popped) shell.goBranch(0);
      },
      child: Stack(
        fit: StackFit.expand,
        children: [
          MediaQuery(
            // An open keyboard covers the bar, and then only what still shows above it needs room.
            data: media.copyWith(
              padding: media.padding.copyWith(bottom: math.max(media.padding.bottom, room - media.viewInsets.bottom)),
            ),
            child: shell,
          ),
          Positioned(
            left: 20,
            right: 20,
            bottom: gap,
            child: Center(
              heightFactor: 1,
              child: _PressAgain(
                onPressed: _toTop,
                index: shell.currentIndex,
                child: RepaintBoundary(
                  child: Material(
                    type: MaterialType.transparency,
                    child: DropletTabBar(tabs: tabs, index: shell.currentIndex, onChanged: shell.goBranch),
                  ),
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }

  /// The main list of the open tab, whatever the screen calls it, glides back to its beginning.
  void _toTop() {
    ScrollableState? list;
    void look(Element element) {
      if (list != null) return;
      if (element case StatefulElement(state: final ScrollableState state)
          when state.axisDirection == AxisDirection.down) {
        list = state;
      } else {
        element.visitChildElements(look);
      }
    }

    shell.route.branches[shell.currentIndex].navigatorKey.currentContext?.visitChildElements(look);
    final position = list?.position;
    if (list == null || position == null || !position.hasPixels || position.pixels <= 0) return;
    if (reducedMotionOf(list!.context)) {
      position.jumpTo(0);
    } else {
      position.animateTo(0, duration: const Duration(milliseconds: 800), curve: SpringCurve.sheet);
    }
  }
}

/// Notices a press on the tab that is open already, which the tab bar does not report.
class _PressAgain extends StatefulWidget {
  const _PressAgain({required this.index, required this.onPressed, required this.child});
  final int index;
  final VoidCallback onPressed;
  final Widget child;

  @override
  State<_PressAgain> createState() => _PressAgainState();
}

class _PressAgainState extends State<_PressAgain> {
  Offset? _down;

  bool _onOpenTab(Offset at) {
    final width = context.size?.width ?? 0;
    return width > 0 && (at.dx / width * AppShell.tabs.length).floor() == widget.index;
  }

  @override
  Widget build(BuildContext context) => Listener(
    onPointerDown: (e) => _down = _onOpenTab(e.localPosition) ? e.localPosition : null,
    onPointerUp: (e) {
      final down = _down;
      _down = null;
      if (down != null && (e.localPosition - down).distance < 12) widget.onPressed();
    },
    onPointerCancel: (_) => _down = null,
    child: widget.child,
  );
}
