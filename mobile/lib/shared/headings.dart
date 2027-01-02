import 'package:flutter/widgets.dart';

import '../core/core.dart';

/// The large title at the top of a tab, with its room above and at the sides.
class ScreenTitle extends StatelessWidget {
  const ScreenTitle(this.text, {super.key, this.trailing});

  final String text;

  /// A chip or a round button at the right edge.
  final Widget? trailing;

  @override
  Widget build(BuildContext context) {
    final layout = OvLayout.of(context);
    return Padding(
      padding: EdgeInsets.fromLTRB(layout.gutter + 6, layout.topInset + 30, layout.gutter, 18),
      child: Row(
        children: [
          Expanded(child: OvHeading.display(text)),
          if (trailing != null) Padding(padding: const EdgeInsets.only(left: 12), child: trailing),
        ],
      ),
    );
  }
}

/// The title of a part of a screen, with an optional number and a quiet action.
class SectionHeading extends StatelessWidget {
  const SectionHeading(
    this.text, {
    super.key,
    this.count,
    this.action,
    this.onAction,
    this.padding = const EdgeInsets.fromLTRB(6, 26, 0, 12),
  }) : assert(action == null || onAction != null, 'An action needs something to do.');

  final String text;
  final int? count;
  final String? action;
  final VoidCallback? onAction;
  final EdgeInsetsGeometry padding;

  @override
  Widget build(BuildContext context) => Padding(
    padding: padding,
    child: Row(
      children: [
        Expanded(child: OvHeading(count == null ? text : '$text ($count)')),
        if (action != null) GlassButton.quiet(label: action!, color: OvColors.goldStrong, onPressed: onAction),
      ],
    ),
  );
}

/// The row at the top of a full screen: back, what this is, and at most two round buttons. It floats over the page:
/// put it in a [Stack] above the content. Everything in it shares one reading of the screen, which is one of the two
/// a screen can afford.
class PageBar extends StatelessWidget {
  const PageBar({
    super.key,
    required this.onBack,
    this.title,
    this.subtitle,
    this.closes = false,
    this.overWebView = false,
    this.actions = const [],
  });

  final VoidCallback onBack;
  final String? title;

  /// A second line, such as the name of the design.
  final Widget? subtitle;

  /// Shows a cross instead of an arrow, for a screen that ends something rather than being a step.
  final bool closes;

  /// For the screen that shows the finished page: glass that reads the screen must never lie over a web view. The
  /// bar then takes its light from the page behind everything and reads nothing.
  final bool overWebView;

  /// [GlassIconButton]s with `floating: true`, or without it when [overWebView] is set.
  final List<Widget> actions;

  /// Height without the system bar. Content below starts at [OvLayout.topInset] plus this plus some air.
  static const height = 50.0;

  @override
  Widget build(BuildContext context) {
    final layout = OvLayout.of(context);
    final text = title;
    return Padding(
      padding: EdgeInsets.fromLTRB(layout.gutter, layout.topInset, layout.gutter, 0),
      child: GlassGroup(
        child: Row(
          children: [
            GlassIconButton(
              icon: closes ? OvIcons.x : OvIcons.chevronLeft,
              label: closes ? 'Close' : 'Back',
              floating: !overWebView,
              onPressed: onBack,
            ),
            const SizedBox(width: 10),
            Expanded(
              child: text == null
                  ? const SizedBox(height: height)
                  : Align(
                      heightFactor: 1,
                      alignment: Alignment.centerLeft,
                      child: GlassSurface(
                        live: !overWebView,
                        floating: !overWebView,
                        shape: const GlassShape(25),
                        padding: const EdgeInsets.fromLTRB(18, 5, 18, 5),
                        child: ConstrainedBox(
                          constraints: const BoxConstraints(minHeight: height - 10, maxWidth: 420),
                          child: MediaQuery.withClampedTextScaling(
                            maxScaleFactor: 1.5,
                            child: Row(
                              children: [
                                Expanded(
                                  child: Column(
                                    mainAxisSize: MainAxisSize.min,
                                    crossAxisAlignment: CrossAxisAlignment.start,
                                    children: [
                                      Semantics(
                                        header: true,
                                        child: Text(
                                          text,
                                          maxLines: 1,
                                          overflow: TextOverflow.ellipsis,
                                          style: OvType.cardTitle,
                                        ),
                                      ),
                                      if (subtitle != null)
                                        DefaultTextStyle.merge(
                                          style: OvType.caption.copyWith(height: 1.25),
                                          maxLines: 1,
                                          overflow: TextOverflow.ellipsis,
                                          child: subtitle!,
                                        ),
                                    ],
                                  ),
                                ),
                              ],
                            ),
                          ),
                        ),
                      ),
                    ),
            ),
            for (final action in actions) Padding(padding: const EdgeInsets.only(left: 10), child: action),
          ],
        ),
      ),
    );
  }
}
