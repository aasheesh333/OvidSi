import 'package:flutter/widgets.dart';

import '../glass/pressable.dart';
import '../glass/shape.dart';
import '../glass/surface.dart';
import '../glass/tone.dart';
import '../icons/ov_icon.dart';
import '../theme/type.dart';

/// A small capsule. With [onPressed] it can be chosen; without it, it is a badge such as "Live" or "37 designs".
/// For exclusive filters in a row use `GlassChipRow`.
class GlassChip extends StatelessWidget {
  const GlassChip({
    super.key,
    required this.label,
    this.icon,
    this.dot,
    this.selected = false,
    this.onPressed,
    this.floating = false,
    this.color,
  });

  final String label;
  final OvIconData? icon;

  /// A coloured dot before the label.
  final Color? dot;
  final bool selected;
  final VoidCallback? onPressed;

  /// See `GlassIconButton.floating`.
  final bool floating;
  final Color? color;

  @override
  Widget build(BuildContext context) {
    final tone = selected ? GlassTone.amber : (onPressed == null ? GlassTone.smoked : GlassTone.clear);
    final ink = color ?? tone.ink;
    final face = ConstrainedBox(
      constraints: BoxConstraints(minHeight: onPressed == null ? 36 : 44),
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 7),
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            if (dot != null)
              Container(
                width: 9,
                height: 9,
                margin: const EdgeInsets.only(right: 7),
                decoration: BoxDecoration(
                  color: dot,
                  shape: BoxShape.circle,
                  boxShadow: [BoxShadow(color: dot!.withValues(alpha: .6), blurRadius: 6)],
                ),
              ),
            if (icon != null)
              Padding(
                padding: const EdgeInsets.only(right: 7),
                child: OvIcon(icon!, size: 16, color: ink),
              ),
            Flexible(
              child: Text(
                label,
                style: OvType.button.copyWith(fontSize: onPressed == null ? 13 : 14, color: ink),
              ),
            ),
          ],
        ),
      ),
    );
    final glass = GlassSurface(
      tone: tone,
      shape: const GlassShape(22),
      floating: floating,
      live: floating,
      child: face,
    );
    if (onPressed == null) return glass;
    return GlassPressable(
      onPressed: onPressed,
      semanticLabel: label,
      selected: selected,
      shape: const GlassShape(22),
      child: glass,
    );
  }
}
