import 'dart:async';

import 'package:flutter/widgets.dart';

import '../glass/scopes.dart';
import '../glass/shape.dart';
import '../glass/surface.dart';
import '../icons/ov_icon.dart';
import '../icons/ov_icons.dart';
import '../motion/haptics.dart';
import '../motion/springs.dart';
import '../theme/ambient.dart';
import '../theme/colors.dart';
import '../theme/type.dart';
import 'buttons.dart';

enum GlassToastKind { info, success, problem }

/// A short message that drops in from the top edge and leaves by itself. Only one is shown at a time.
abstract final class GlassToast {
  static OverlayEntry? _entry;

  /// [action] adds a text button, for example "Undo". Messages with an action stay longer.
  static void show(
    BuildContext context,
    String message, {
    GlassToastKind kind = GlassToastKind.info,
    OvIconData? icon,
    String? action,
    VoidCallback? onAction,
  }) {
    dismiss();
    switch (kind) {
      case GlassToastKind.success:
        Haptics.success();
      case GlassToastKind.problem:
        Haptics.warning();
      case GlassToastKind.info:
        break;
    }
    final overlay = Overlay.of(context, rootOverlay: true);
    final palette = AmbientPalette.of(context);
    late final OverlayEntry entry;
    entry = OverlayEntry(
      builder: (_) => _Toast(
        message: message,
        kind: kind,
        icon: icon,
        palette: palette,
        action: action,
        onAction: onAction,
        onGone: () => _remove(entry),
      ),
    );
    _entry = entry;
    overlay.insert(entry);
  }

  static void dismiss() {
    if (_entry case final entry?) _remove(entry);
  }

  static void _remove(OverlayEntry entry) {
    if (_entry == entry) _entry = null;
    if (!entry.mounted) return;
    entry.remove();
    entry.dispose();
  }
}

class _Toast extends StatefulWidget {
  const _Toast({
    required this.message,
    required this.kind,
    required this.icon,
    required this.palette,
    required this.action,
    required this.onAction,
    required this.onGone,
  });
  final String message;
  final GlassToastKind kind;
  final OvIconData? icon;
  final AmbientPalette palette;
  final String? action;
  final VoidCallback? onAction, onGone;

  @override
  State<_Toast> createState() => _ToastState();
}

class _ToastState extends State<_Toast> with SingleTickerProviderStateMixin {
  /// 0 is above the screen, 1 in place.
  late final _at = SpringValue(vsync: this, spring: OvSprings.drop, precision: .004);
  Timer? _leave;
  bool _started = false;

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (_started) return;
    _started = true;
    _at.to(1, jump: reducedMotionOf(context));
    // Screen readers and switch users get no time limit on something they may want to press.
    if (widget.action != null && MediaQuery.accessibleNavigationOf(context)) return;
    _leave = Timer(Duration(milliseconds: 2600 + widget.message.length * 35 + (widget.action == null ? 0 : 2500)), _go);
  }

  void _go() {
    _leave?.cancel();
    _at.to(-.2, jump: reducedMotionOf(context)).whenCompleteOrCancel(() => widget.onGone?.call());
  }

  @override
  void dispose() {
    _leave?.cancel();
    _at.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final (icon, ink) = switch (widget.kind) {
      GlassToastKind.info => (widget.icon ?? OvIcons.info, OvColors.gold),
      GlassToastKind.success => (widget.icon ?? OvIcons.circleCheck, OvColors.success),
      GlassToastKind.problem => (widget.icon ?? OvIcons.circleAlert, OvColors.danger),
    };
    const shape = GlassShape(26);
    final top = MediaQuery.viewPaddingOf(context).top + 8;
    final face = ConstrainedBox(
      constraints: const BoxConstraints(minHeight: 52, maxWidth: 440),
      child: Padding(
        padding: EdgeInsets.fromLTRB(16, 4, widget.action == null ? 18 : 4, 4),
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            OvIcon(icon, size: 20, weight: 2, color: ink),
            const SizedBox(width: 10),
            Flexible(
              child: Padding(
                padding: const EdgeInsets.symmetric(vertical: 9),
                child: Text(
                  widget.message,
                  style: OvType.body.copyWith(
                    fontSize: 14.5,
                    height: 1.35,
                    fontWeight: FontWeight.w600,
                    color: OvColors.ink,
                  ),
                ),
              ),
            ),
            if (widget.action != null)
              GlassButton.quiet(
                label: widget.action!,
                color: OvColors.goldStrong,
                onPressed: () {
                  widget.onAction?.call();
                  _go();
                },
              ),
          ],
        ),
      ),
    );
    return Positioned(
      left: 14,
      right: 14,
      top: top,
      child: AnimatedBuilder(
        animation: _at,
        builder: (context, child) {
          final t = _at.value;
          return Transform.translate(
            offset: Offset(0, (1 - t) * -(top + 76)),
            child: Transform.scale(scale: (.7 + .3 * t).clamp(.5, 1.1).toDouble(), child: child),
          );
        },
        child: Align(
          alignment: Alignment.topCenter,
          child: GestureDetector(
            excludeFromSemantics: true,
            onVerticalDragEnd: (d) {
              if ((d.primaryVelocity ?? 0) < -50) _go();
            },
            child: Semantics(
              liveRegion: true,
              container: true,
              // Nearly opaque of its own, so a passing message costs no reading of the screen.
              child: DecoratedBox(
                decoration: ShapeDecoration(
                  color: Color.lerp(widget.palette.deep, const Color(0xFF1C050C), .4)!.withValues(alpha: .86),
                  shape: RoundedSuperellipseBorder(borderRadius: BorderRadius.circular(26)),
                ),
                // An overlay entry has no text style of its own to build on.
                child: DefaultTextStyle(
                  style: OvType.body,
                  child: GlassStill(
                    child: GlassSurface(shape: shape, child: face),
                  ),
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}
