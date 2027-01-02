import 'package:flutter/widgets.dart';

import '../../core/core.dart' hide TemplateFonts;
import '../../data/data.dart';

/// What the sheet shows at one moment. The gallery works it out, so the sheet and the list behind it never
/// disagree.
@immutable
class FilterView {
  const FilterView({
    required this.tier,
    required this.style,
    required this.styles,
    required this.free,
    required this.pro,
    required this.shown,
    required this.showsTiers,
  });

  final Tier? tier;
  final TemplateStyle? style;

  /// The styles the designs on the screen come in.
  final List<TemplateStyle> styles;

  /// How many designs of the chosen style are free, and how many belong to Pro.
  final int free, pro;

  /// How many designs the choices leave.
  final int shown;

  /// Off where locked designs are not listed at all; then nothing speaks of free or Pro.
  final bool showsTiers;

  bool get isActive => tier != null || style != null;
  int get chosen => (tier == null ? 0 : 1) + (style == null ? 0 : 1);
}

/// Free or Pro, and the style: the two choices that stay out of the way until somebody wants them. The list behind
/// the sheet changes with every press.
Future<void> showFilterSheet(
  BuildContext context, {
  required Listenable changes,
  required FilterView Function() view,
  required ValueChanged<Tier?> onTier,
  required ValueChanged<TemplateStyle?> onStyle,
}) => showGlassSheet<void>(
  context,
  label: 'Filters',
  builder: (context) => ListenableBuilder(
    listenable: changes,
    builder: (context, _) {
      final now = view();
      return Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          if (now.showsTiers) ...[
            GlassSegmented<Tier?>(
              label: 'Free or Pro',
              options: {null: 'All ${now.free + now.pro}', Tier.free: 'Free ${now.free}', Tier.pro: 'Pro ${now.pro}'},
              value: now.tier,
              onChanged: onTier,
            ),
            const SizedBox(height: 18),
          ],
          Semantics(
            container: true,
            label: 'Style',
            child: Wrap(
              spacing: 8,
              runSpacing: 8,
              children: [
                GlassChip(label: 'Every style', selected: now.style == null, onPressed: () => onStyle(null)),
                for (final style in now.styles)
                  GlassChip(label: style.label, selected: now.style == style, onPressed: () => onStyle(style)),
              ],
            ),
          ),
          const SizedBox(height: 22),
          GlassButton(
            label: switch (now.shown) {
              0 => 'No designs',
              1 => 'Show 1 design',
              final count => 'Show $count designs',
            },
            onPressed: now.shown == 0 ? null : () => Navigator.pop(context),
          ),
          if (now.isActive)
            Center(
              child: GlassButton.quiet(
                label: 'Clear',
                onPressed: () {
                  onTier(null);
                  onStyle(null);
                },
              ),
            ),
        ],
      );
    },
  ),
);
