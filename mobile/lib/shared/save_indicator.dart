import 'package:flutter/widgets.dart';

import '../core/core.dart';
import '../data/data.dart' show SavePhase, SaveStatus;

/// Tells in one quiet line what became of the last change: saving, saved, kept on the phone, or not saved. Empty
/// until something was changed.
class SaveIndicator extends StatelessWidget {
  const SaveIndicator(this.status, {super.key, this.onRetry});

  final SaveStatus status;

  /// Makes a failed save a button to try again.
  final VoidCallback? onRetry;

  @override
  Widget build(BuildContext context) {
    final failed = status.phase == SavePhase.failed;
    final (icon, ink) = switch (status.phase) {
      SavePhase.saved => (OvIcons.check, OvColors.success),
      SavePhase.savedOffline => (OvIcons.smartphone, OvColors.success),
      SavePhase.failed => (OvIcons.circleAlert, OvColors.danger),
      SavePhase.incomplete => (OvIcons.pencil, OvColors.inkMuted),
      _ => (null, OvColors.inkMuted),
    };
    final line = status.label.isEmpty
        ? const SizedBox.shrink()
        : Semantics(
            key: ValueKey(status.label),
            // Only what needs an answer interrupts a screen reader; "Saving" after every pause would not let it read.
            liveRegion: failed || status.phase == SavePhase.incomplete,
            child: Row(
              mainAxisSize: MainAxisSize.min,
              children: [
                if (icon != null)
                  Padding(
                    padding: const EdgeInsets.only(right: 5),
                    child: OvIcon(icon, size: 14, weight: 2.2, color: ink),
                  ),
                Flexible(
                  child: Text(
                    failed && onRetry != null ? 'Not saved. Try again' : status.label,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: OvType.caption.copyWith(height: 1.25, color: ink),
                  ),
                ),
              ],
            ),
          );
    final shown = AnimatedSwitcher(
      duration: const Duration(milliseconds: 220),
      layoutBuilder: (current, previous) =>
          Stack(alignment: Alignment.centerLeft, children: [...previous, ?current]),
      child: line,
    );
    if (!failed || onRetry == null) return shown;
    return Semantics(
      button: true,
      onTap: onRetry,
      child: GestureDetector(
        behavior: HitTestBehavior.opaque,
        excludeFromSemantics: true,
        onTap: onRetry,
        child: shown,
      ),
    );
  }
}
