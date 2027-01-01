import 'package:flutter/services.dart';
import 'package:material_ui/material_ui.dart';

import '../glass/shape.dart';
import '../glass/surface.dart';
import '../glass/tone.dart';
import '../icons/ov_icon.dart';
import '../icons/ov_icons.dart';
import '../motion/springs.dart';
import '../theme/colors.dart';
import '../theme/type.dart';

/// A text field in a well, with its label inside. The whole well can be tapped.
///
/// For a value picked elsewhere (a date, a template) pass [onTap] and a [controller] with the text to show.
class GlassField extends StatefulWidget {
  const GlassField({
    super.key,
    required this.label,
    this.controller,
    this.focusNode,
    this.hint,
    this.helper,
    this.error,
    this.maxLength,
    this.minLines = 1,
    this.maxLines = 1,
    this.prefix,
    this.suffix,
    this.icon,
    this.trailing,
    this.onChanged,
    this.onSubmitted,
    this.onTap,
    this.enabled = true,
    this.autofocus = false,
    this.keyboardType,
    this.textInputAction,
    this.textCapitalization = TextCapitalization.sentences,
    this.inputFormatters,
    this.autofillHints,
    this.autocorrect = true,
    this.obscureText = false,
  });

  final String label;
  final TextEditingController? controller;
  final FocusNode? focusNode;
  final String? hint;

  /// A line below the well. [error] takes its place.
  final String? helper;
  final String? error;

  /// Stops input at this length and shows a counter once half of it is used.
  final int? maxLength;
  final int minLines, maxLines;

  /// Fixed text around the input, such as `https://` and `.ovidsi.com`.
  final String? prefix, suffix;
  final OvIconData? icon;

  /// At the right edge, for example a small button. Keep it 48 dp high or less.
  final Widget? trailing;
  final ValueChanged<String>? onChanged;
  final ValueChanged<String>? onSubmitted;
  final VoidCallback? onTap;
  final bool enabled, autofocus, autocorrect;

  /// Hides the input, for a password. Needs a single line.
  final bool obscureText;
  final TextInputType? keyboardType;
  final TextInputAction? textInputAction;
  final TextCapitalization textCapitalization;
  final List<TextInputFormatter>? inputFormatters;
  final Iterable<String>? autofillHints;

  @override
  State<GlassField> createState() => _GlassFieldState();
}

class _GlassFieldState extends State<GlassField> {
  TextEditingController? _ownController;
  FocusNode? _ownFocus;

  TextEditingController get _controller => widget.controller ?? (_ownController ??= TextEditingController());
  FocusNode get _focus => widget.focusNode ?? (_ownFocus ??= FocusNode());

  @override
  void dispose() {
    _ownController?.dispose();
    _ownFocus?.dispose();
    super.dispose();
  }

  void _press() {
    if (!widget.enabled) return;
    if (widget.onTap != null) {
      widget.onTap!();
    } else {
      _focus.requestFocus();
    }
  }

  @override
  Widget build(BuildContext context) {
    final multiline = widget.maxLines > 1;
    final picks = widget.onTap != null;
    final plain = OvType.input.copyWith(fontWeight: FontWeight.w400, color: OvColors.inkMuted);
    final input = Semantics(
      label: widget.label,
      hint: widget.error ?? widget.helper,
      button: picks ? true : null,
      child: TextField(
        controller: _controller,
        focusNode: _focus,
        enabled: widget.enabled,
        readOnly: picks,
        showCursor: picks ? false : null,
        enableInteractiveSelection: !picks,
        onTap: widget.onTap,
        autofocus: widget.autofocus,
        minLines: widget.minLines,
        maxLines: widget.maxLines,
        maxLength: widget.maxLength,
        maxLengthEnforcement: MaxLengthEnforcement.truncateAfterCompositionEnds,
        buildCounter: (_, {required currentLength, required isFocused, required maxLength}) => null,
        onChanged: widget.onChanged,
        onSubmitted: widget.onSubmitted,
        keyboardType: widget.keyboardType ?? (multiline ? TextInputType.multiline : null),
        textInputAction: widget.textInputAction ?? (multiline ? TextInputAction.newline : TextInputAction.next),
        textCapitalization: widget.textCapitalization,
        inputFormatters: widget.inputFormatters,
        autofillHints: widget.autofillHints,
        autocorrect: widget.autocorrect,
        obscureText: widget.obscureText,
        enableSuggestions: !widget.obscureText,
        keyboardAppearance: Brightness.dark,
        cursorColor: OvColors.goldLabel,
        cursorRadius: const Radius.circular(2),
        scrollPadding: const EdgeInsets.fromLTRB(20, 40, 20, 120),
        style: OvType.input.copyWith(
          fontWeight: widget.prefix != null || widget.suffix != null ? FontWeight.w700 : null,
          color: widget.enabled ? OvColors.ink : OvColors.ink.withValues(alpha: .55),
        ),
        decoration: InputDecoration.collapsed(
          hintText: widget.hint,
          hintStyle: plain.copyWith(color: OvColors.inkMuted.withValues(alpha: .62)),
        ),
      ),
    );
    final line = widget.prefix == null && widget.suffix == null
        ? input
        // Wraps, so large text pushes the ending to the next line instead of off the edge.
        : Wrap(
            crossAxisAlignment: WrapCrossAlignment.center,
            children: [
              if (widget.prefix != null) ExcludeSemantics(child: Text(widget.prefix!, style: plain)),
              IntrinsicWidth(child: input),
              if (widget.suffix != null) ExcludeSemantics(child: Text(widget.suffix!, style: plain)),
            ],
          );
    final well = GestureDetector(
      behavior: HitTestBehavior.opaque,
      excludeFromSemantics: true,
      onTap: _press,
      child: ListenableBuilder(
        listenable: _focus,
        builder: (context, child) => _WellRing(
          color: widget.error != null ? OvColors.danger : (_focus.hasFocus ? OvColors.goldLabel : null),
          child: child!,
        ),
        child: GlassSurface(
          tone: GlassTone.well,
          shape: const GlassShape(22),
          padding: EdgeInsets.fromLTRB(16, 10, widget.trailing == null ? 16 : 6, 11),
          child: ConstrainedBox(
            constraints: const BoxConstraints(minHeight: 35),
            child: Row(
              children: [
                if (widget.icon != null)
                  Padding(
                    padding: const EdgeInsets.only(right: 12),
                    child: OvIcon(widget.icon!, size: 20, color: OvColors.gold),
                  ),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      ExcludeSemantics(child: _labelLine()),
                      const SizedBox(height: 2),
                      line,
                    ],
                  ),
                ),
                if (widget.trailing != null)
                  Padding(padding: const EdgeInsets.only(left: 8), child: widget.trailing)
                else if (picks)
                  const OvIcon(OvIcons.chevronRight, size: 18, color: OvColors.inkMuted),
              ],
            ),
          ),
        ),
      ),
    );
    return Material(
      type: MaterialType.transparency,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        mainAxisSize: MainAxisSize.min,
        children: [well, _below(context)],
      ),
    );
  }

  Widget _labelLine() {
    final label = Text(widget.label, style: OvType.label);
    final max = widget.maxLength;
    if (max == null) return label;
    return ValueListenableBuilder(
      valueListenable: _controller,
      builder: (context, value, _) {
        final used = value.text.characters.length;
        return Row(
          children: [
            Expanded(child: label),
            if (used * 2 >= max)
              Text(
                '$used/$max',
                style: OvType.label.copyWith(
                  fontWeight: FontWeight.w500,
                  color: used >= max ? OvColors.danger : OvColors.inkMuted,
                ),
              ),
          ],
        );
      },
    );
  }

  Widget _below(BuildContext context) {
    final text = widget.error ?? widget.helper;
    return AnimatedSize(
      duration: reducedMotionOf(context) ? Duration.zero : const Duration(milliseconds: 260),
      curve: Curves.easeOutCubic,
      alignment: Alignment.topCenter,
      child: text == null
          ? const SizedBox(width: double.infinity)
          : Padding(
              padding: const EdgeInsets.fromLTRB(16, 6, 16, 2),
              child: widget.error == null
                  ? ExcludeSemantics(child: Text(text, style: OvType.caption))
                  : Semantics(
                      liveRegion: true,
                      child: Row(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          const Padding(
                            padding: EdgeInsets.only(top: 1, right: 6),
                            child: OvIcon(OvIcons.circleAlert, size: 16, color: OvColors.danger),
                          ),
                          Expanded(
                            child: Text(text, style: OvType.caption.copyWith(color: OvColors.danger)),
                          ),
                        ],
                      ),
                    ),
            ),
    );
  }
}

class _WellRing extends StatelessWidget {
  const _WellRing({required this.color, required this.child});
  final Color? color;
  final Widget child;

  @override
  Widget build(BuildContext context) => TweenAnimationBuilder(
    tween: ColorTween(end: color ?? OvColors.goldLabel.withValues(alpha: 0)),
    duration: const Duration(milliseconds: 180),
    builder: (context, ring, child) => CustomPaint(foregroundPainter: _RingPainter(ring!), child: child),
    child: child,
  );
}

class _RingPainter extends CustomPainter {
  const _RingPainter(this.color);
  final Color color;

  @override
  void paint(Canvas canvas, Size size) {
    if (color.a == 0) return;
    const GlassShape(22).draw(
      canvas,
      Offset.zero & size,
      Paint()
        ..style = PaintingStyle.stroke
        ..strokeWidth = 1.6
        ..color = color,
      inset: .8,
    );
  }

  @override
  bool shouldRepaint(_RingPainter old) => old.color != color;
}
