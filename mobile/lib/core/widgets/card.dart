import 'package:flutter/widgets.dart';

import '../glass/pressable.dart';
import '../glass/shape.dart';
import '../glass/surface.dart';
import '../glass/tone.dart';

/// A glass card. With [onPressed] the whole card is a button and needs a [semanticLabel].
class GlassCard extends StatelessWidget {
  const GlassCard({
    super.key,
    this.tone = GlassTone.smoked,
    this.radius = 36,
    this.padding = const EdgeInsets.all(20),
    this.live = false,
    this.onPressed,
    this.onLongPress,
    this.semanticLabel,
    this.selected,
    required this.child,
  }) : assert(onPressed == null || semanticLabel != null, 'A card that can be pressed needs a semanticLabel.');

  final GlassTone tone;
  final double radius;
  final EdgeInsetsGeometry padding;

  /// See [GlassSurface.live].
  final bool live;
  final VoidCallback? onPressed;
  final VoidCallback? onLongPress;
  final String? semanticLabel;
  final bool? selected;
  final Widget child;

  @override
  Widget build(BuildContext context) {
    final shape = GlassShape(radius);
    final card = GlassSurface(tone: tone, shape: shape, live: live, padding: padding, child: child);
    if (onPressed == null) return card;
    return GlassPressable(
      onPressed: onPressed,
      onLongPress: onLongPress,
      semanticLabel: semanticLabel!,
      selected: selected,
      shape: shape,
      child: card,
    );
  }
}
