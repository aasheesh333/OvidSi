import 'dart:math' as math;

import 'package:flutter/widgets.dart';

enum OvWindow {
  /// Under 600 dp wide: phones, and the outer screen of a foldable.
  phone,

  /// 600 to 839 dp wide: an unfolded foldable, a small tablet.
  unfolded,

  /// 840 dp and wider, and at least 480 dp high.
  tablet,
}

/// Sizes that follow the window, not the device, so a fold or a split screen changes them at once.
@immutable
class OvLayout {
  const OvLayout._(this.window, this.size, this.safe);

  factory OvLayout.of(BuildContext context) {
    final size = MediaQuery.sizeOf(context);
    final window = size.width < 600
        ? OvWindow.phone
        : (size.width < 840 || size.height < 480 ? OvWindow.unfolded : OvWindow.tablet);
    return OvLayout._(window, size, MediaQuery.viewPaddingOf(context));
  }

  final OvWindow window;
  final Size size;
  final EdgeInsets safe;

  /// Space between content and the screen edge.
  double get gutter => switch (window) {
    OvWindow.phone => size.width < 360 ? 12 : 14,
    OvWindow.unfolded => 24,
    OvWindow.tablet => 32,
  };

  /// Painting on one side and controls on the other, instead of above each other.
  bool get twoPanes => size.width >= 600 && size.width > size.height * .9;

  /// Columns of template cards.
  int get gridColumns => math.max(2, (size.width - gutter * 2) ~/ 190);

  /// Widest comfortable column for forms and text.
  double get contentWidth => math.min(size.width - gutter * 2, 560);

  /// Side padding that centres a [contentWidth] column.
  double get contentGutter => math.max(gutter, (size.width - contentWidth) / 2);

  /// Height of a top row of controls below the status bar.
  double get topInset => math.max(safe.top + 6, 16);

  /// The part of the window left of a hinge, when one runs from top to bottom.
  static double? hingeOf(BuildContext context) {
    for (final feature in MediaQuery.displayFeaturesOf(context)) {
      final b = feature.bounds;
      if (b.left > 0 && b.height >= MediaQuery.sizeOf(context).height * .9) return b.center.dx;
    }
    return null;
  }
}

/// Centres a column of forms or text and keeps it at a comfortable width.
class OvColumn extends StatelessWidget {
  const OvColumn({super.key, this.maxWidth = 560, required this.child});
  final double maxWidth;
  final Widget child;

  @override
  Widget build(BuildContext context) => Align(
    alignment: Alignment.topCenter,
    heightFactor: 1,
    child: ConstrainedBox(
      constraints: BoxConstraints(maxWidth: maxWidth),
      child: child,
    ),
  );
}
