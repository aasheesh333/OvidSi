import 'package:flutter/widgets.dart';

import '../glass/pressable.dart';
import '../glass/shape.dart';
import '../glass/surface.dart';
import '../glass/tone.dart';
import '../icons/ov_icon.dart';
import '../theme/colors.dart';
import '../theme/type.dart';
import 'progress_ring.dart';

enum GlassButtonKind {
  /// Amber. One per screen.
  primary,

  /// Clear glass.
  secondary,

  /// Text and icon without glass.
  quiet,
}

/// A wide button. Null [onPressed] disables it; [busy] shows a ring and ignores taps.
class GlassButton extends StatelessWidget {
  const GlassButton({
    super.key,
    required this.label,
    required this.onPressed,
    this.kind = GlassButtonKind.primary,
    this.icon,
    this.busy = false,
    this.expand = true,
    this.height = 56,
    this.color,
    this.semanticLabel,
  });

  const GlassButton.secondary({
    super.key,
    required this.label,
    required this.onPressed,
    this.icon,
    this.busy = false,
    this.expand = true,
    this.height = 54,
    this.semanticLabel,
  }) : kind = GlassButtonKind.secondary,
       color = null;

  const GlassButton.quiet({
    super.key,
    required this.label,
    required this.onPressed,
    this.icon,
    this.busy = false,
    this.expand = false,
    this.height = 48,
    this.color,
    this.semanticLabel,
  }) : kind = GlassButtonKind.quiet;

  final String label;
  final VoidCallback? onPressed;
  final GlassButtonKind kind;
  final OvIconData? icon;
  final bool busy;

  /// Fills the width it is given; otherwise it is as wide as its label.
  final bool expand;

  /// Least height. Large text makes the button taller.
  final double height;

  /// Text colour of a quiet button, for example [OvColors.danger].
  final Color? color;
  final String? semanticLabel;

  @override
  Widget build(BuildContext context) {
    final enabled = onPressed != null;
    final tone = kind == GlassButtonKind.primary && enabled ? GlassTone.amber : GlassTone.clear;
    final base = color ?? tone.ink;
    final ink = enabled ? base : base.withValues(alpha: .5);
    final content = ConstrainedBox(
      constraints: BoxConstraints(minHeight: height, minWidth: expand ? double.infinity : 0),
      child: Padding(
        padding: EdgeInsets.symmetric(horizontal: kind == GlassButtonKind.quiet ? 14 : 22, vertical: 10),
        child: Row(
          mainAxisSize: expand ? MainAxisSize.max : MainAxisSize.min,
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            if (busy)
              Padding(
                padding: const EdgeInsets.only(right: 10),
                child: GlassProgressRing(size: 20, color: ink),
              )
            else if (icon != null)
              Padding(
                padding: const EdgeInsets.only(right: 9),
                child: OvIcon(icon!, size: 20, weight: kind == GlassButtonKind.primary ? 2 : 1.7, color: ink),
              ),
            Flexible(
              child: Text(
                label,
                textAlign: TextAlign.center,
                style: OvType.button.copyWith(
                  color: ink,
                  fontWeight: kind == GlassButtonKind.primary ? FontWeight.w700 : FontWeight.w600,
                ),
              ),
            ),
          ],
        ),
      ),
    );
    return GlassPressable(
      onPressed: busy ? null : onPressed,
      semanticLabel: semanticLabel ?? label,
      child: kind == GlassButtonKind.quiet ? content : GlassSurface(tone: tone, shape: GlassShape.pill, child: content),
    );
  }
}

/// A round button with an icon. [label] is required because the icon alone says nothing to a screen reader.
class GlassIconButton extends StatelessWidget {
  const GlassIconButton({
    super.key,
    required this.icon,
    required this.label,
    required this.onPressed,
    this.tone = GlassTone.clear,
    this.size = 50,
    this.iconSize = 22,
    this.iconColor,
    this.floating = false,
    this.selected,
  });

  final OvIconData icon;
  final String label;
  final VoidCallback? onPressed;
  final GlassTone tone;
  final double size, iconSize;
  final Color? iconColor;

  /// True when it lies over a painting or moving content rather than on a card. It is then a lens where possible.
  final bool floating;
  final bool? selected;

  @override
  Widget build(BuildContext context) {
    final ink = iconColor ?? tone.ink;
    final face = SizedBox.square(
      dimension: size,
      child: Center(
        child: OvIcon(icon, size: iconSize, weight: 1.9, color: onPressed == null ? ink.withValues(alpha: .45) : ink),
      ),
    );
    return GlassPressable(
      onPressed: onPressed,
      semanticLabel: label,
      selected: selected,
      child: floating
          ? LensControl(tone: tone, child: face)
          : GlassSurface(tone: tone, shape: GlassShape.pill, child: face),
    );
  }
}
