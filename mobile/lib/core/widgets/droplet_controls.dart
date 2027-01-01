import 'dart:math' as math;

import 'package:flutter/widgets.dart';

import '../glass/droplet.dart';
import '../glass/shape.dart';
import '../glass/surface.dart';
import '../glass/tone.dart';
import '../icons/ov_icon.dart';
import '../theme/colors.dart';
import '../theme/type.dart';

double _textWidth(BuildContext context, String text, TextStyle style, TextScaler scaler) {
  final painter = TextPainter(
    text: TextSpan(text: text, style: DefaultTextStyle.of(context).style.merge(style)),
    textDirection: TextDirection.ltr,
    textScaler: scaler,
    maxLines: 1,
  )..layout();
  final width = painter.width;
  painter.dispose();
  return width;
}

@immutable
class DropletTab {
  const DropletTab({required this.icon, required this.label});
  final OvIconData icon;
  final String label;
}

/// The main tab bar: a smoked bar with a water drop that runs to the chosen tab. Tap, drag the drop, or use arrows.
///
/// Place it above the page content in a [Stack]; [barHeight] tells lists how much room to leave.
class DropletTabBar extends StatelessWidget {
  const DropletTabBar({super.key, required this.tabs, required this.index, required this.onChanged});

  final List<DropletTab> tabs;
  final int index;
  final ValueChanged<int> onChanged;

  static const _inset = 5.0;

  static TextScaler _scaler(BuildContext context) => MediaQuery.textScalerOf(context).clamp(maxScaleFactor: 1.5);

  static double barHeight(BuildContext context) => 54 + _scaler(context).scale(14);

  @override
  Widget build(BuildContext context) {
    final scaler = _scaler(context);
    final height = barHeight(context);
    return LayoutBuilder(
      builder: (context, constraints) {
        final roomy = math.min(constraints.maxWidth, 100.0 * tabs.length * scaler.scale(1) + _inset * 2);
        final width = (roomy - _inset * 2) / tabs.length;
        return Center(
          heightFactor: 1,
          widthFactor: 1,
          child: GlassSurface(
            floating: true,
            live: true,
            shape: GlassShape.pill,
            child: MediaQuery(
              data: MediaQuery.of(context).copyWith(textScaler: scaler),
              child: DropletRail(
                tabs: true,
                look: DropletLook.water,
                height: height,
                inset: _inset,
                widths: List.filled(tabs.length, width),
                labels: [for (final t in tabs) t.label],
                index: index,
                onChanged: onChanged,
                itemBuilder: (context, i, near) {
                  final ink = Color.lerp(OvColors.inkIdle, const Color(0xFFFFEBC4), near)!;
                  return Transform.scale(
                    scale: 1 + .08 * near,
                    child: Column(
                      mainAxisAlignment: MainAxisAlignment.center,
                      children: [
                        OvIcon(tabs[i].icon, size: 22, weight: 1.7 + .3 * near, color: ink),
                        const SizedBox(height: 3),
                        Padding(
                          padding: const EdgeInsets.symmetric(horizontal: 4),
                          child: FittedBox(
                            child: Text(
                              tabs[i].label,
                              maxLines: 1,
                              style: OvType.tab.copyWith(
                                color: ink,
                                fontWeight: near > .5 ? FontWeight.w700 : FontWeight.w600,
                              ),
                            ),
                          ),
                        ),
                      ],
                    ),
                  );
                },
              ),
            ),
          ),
        );
      },
    );
  }
}

/// A few exclusive options in one capsule, with a clear drop on the chosen one. When the labels do not fit side by
/// side, for example with large text, the capsule scrolls.
class GlassSegmented<T> extends StatelessWidget {
  const GlassSegmented({
    super.key,
    required this.options,
    required this.value,
    required this.onChanged,
    required this.label,
    this.tone = GlassTone.well,
  });

  /// Value and label of every option, in order.
  final Map<T, String> options;
  final T value;
  final ValueChanged<T> onChanged;

  /// What is being chosen, for screen readers.
  final String label;

  /// [GlassTone.well] inside a card, [GlassTone.smoked] directly on the page.
  final GlassTone tone;

  static final _style = OvType.button.copyWith(fontSize: 14);

  @override
  Widget build(BuildContext context) {
    final scaler = MediaQuery.textScalerOf(context);
    final values = options.keys.toList();
    final labels = options.values.toList();
    final natural = [for (final l in labels) _textWidth(context, l, _style, scaler) + 24];
    final height = math.max(48.0, scaler.scale(18) + 30);
    return LayoutBuilder(
      builder: (context, constraints) {
        final share = (constraints.maxWidth - 8) / labels.length;
        final fits = constraints.hasBoundedWidth && natural.every((w) => w <= share);
        final rail = DropletRail(
          look: DropletLook.clear,
          height: height,
          widths: fits ? List.filled(labels.length, share) : natural,
          labels: labels,
          groupLabel: label,
          index: math.max(0, values.indexOf(value)),
          onChanged: (i) => onChanged(values[i]),
          draggable: fits,
          itemBuilder: (context, i, near) => Center(
            child: Text(
              labels[i],
              maxLines: 1,
              style: _style.copyWith(color: Color.lerp(OvColors.inkIdle, OvColors.ink, near)),
            ),
          ),
        );
        return GlassSurface(
          tone: tone,
          shape: GlassShape.pill,
          child: fits
              ? rail
              : ClipRSuperellipse(
                  borderRadius: BorderRadius.circular(height / 2),
                  child: _FollowingRail(rail: rail),
                ),
        );
      },
    );
  }
}

/// A scrolling row of filters with an amber drop on the chosen one. Runs to the screen edges; [padding] is the page
/// gutter.
class GlassChipRow<T> extends StatelessWidget {
  const GlassChipRow({
    super.key,
    required this.options,
    required this.value,
    required this.onChanged,
    required this.label,
    this.padding = const EdgeInsets.symmetric(horizontal: 14),
  });

  final Map<T, String> options;
  final T value;
  final ValueChanged<T> onChanged;
  final String label;
  final EdgeInsets padding;

  static final _style = OvType.button.copyWith(fontSize: 14);

  @override
  Widget build(BuildContext context) {
    final scaler = MediaQuery.textScalerOf(context);
    final values = options.keys.toList();
    final labels = options.values.toList();
    return _FollowingRail(
      padding: padding,
      rail: DropletRail(
        look: DropletLook.amber,
        height: math.max(48.0, scaler.scale(18) + 30),
        inset: 2,
        widths: [for (final l in labels) math.max(56, _textWidth(context, l, _style, scaler) + 36)],
        labels: labels,
        groupLabel: label,
        index: math.max(0, values.indexOf(value)),
        onChanged: (i) => onChanged(values[i]),
        draggable: false,
        itemBuilder: (context, i, near) => Center(
          child: Text(
            labels[i],
            maxLines: 1,
            style: _style.copyWith(color: Color.lerp(OvColors.inkSoft, OvColors.onAmber, near)),
          ),
        ),
      ),
    );
  }
}

/// Icons for the sections of a screen, in a well, with an amber drop that can be dragged across them.
class DropletSlider extends StatelessWidget {
  const DropletSlider({
    super.key,
    required this.sections,
    required this.index,
    required this.onChanged,
    required this.label,
  });

  /// [DropletTab.label] is read by screen readers; only the icon is shown.
  final List<DropletTab> sections;
  final int index;
  final ValueChanged<int> onChanged;
  final String label;

  static const height = 58.0;

  @override
  Widget build(BuildContext context) => LayoutBuilder(
    builder: (context, constraints) {
      const margin = 6.0;
      final share = (constraints.maxWidth - margin * 2) / sections.length;
      final fits = share >= 46;
      final rail = DropletRail(
        tabs: true,
        look: DropletLook.amber,
        height: height,
        inset: 3,
        margin: margin,
        round: true,
        widths: List.filled(sections.length, fits ? share : 52),
        labels: [for (final s in sections) s.label],
        groupLabel: label,
        index: index,
        onChanged: onChanged,
        draggable: fits,
        itemBuilder: (context, i, near) => Center(
          child: OvIcon(
            sections[i].icon,
            size: 22 * (1 + .14 * near),
            weight: 1.7 + .4 * near,
            color: Color.lerp(OvColors.inkIdle, OvColors.onAmber, near),
          ),
        ),
      );
      return GlassSurface(
        tone: GlassTone.well,
        shape: GlassShape.pill,
        child: fits
            ? rail
            : ClipRSuperellipse(
                borderRadius: BorderRadius.circular(height / 2),
                child: _FollowingRail(rail: rail),
              ),
      );
    },
  );
}

/// Scrolls a rail sideways and keeps the chosen item in view.
class _FollowingRail extends StatefulWidget {
  const _FollowingRail({required this.rail, this.padding = EdgeInsets.zero});
  final DropletRail rail;
  final EdgeInsets padding;

  @override
  State<_FollowingRail> createState() => _FollowingRailState();
}

class _FollowingRailState extends State<_FollowingRail> {
  final _scroll = ScrollController();

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) => _reveal(animate: false));
  }

  @override
  void didUpdateWidget(_FollowingRail old) {
    super.didUpdateWidget(old);
    if (old.rail.index != widget.rail.index) {
      WidgetsBinding.instance.addPostFrameCallback((_) => _reveal(animate: true));
    }
  }

  void _reveal({required bool animate}) {
    if (!mounted || !_scroll.hasClients) return;
    final rail = widget.rail;
    final before = rail.widths.take(rail.index).fold(0.0, (a, b) => a + b);
    final position = _scroll.position;
    final target = (widget.padding.left + before + rail.widths[rail.index] / 2 - position.viewportDimension / 2)
        .clamp(0.0, position.maxScrollExtent)
        .toDouble();
    if ((target - position.pixels).abs() < 1) return;
    if (animate && !MediaQuery.disableAnimationsOf(context)) {
      _scroll.animateTo(target, duration: const Duration(milliseconds: 520), curve: Curves.easeOutCubic);
    } else {
      _scroll.jumpTo(target);
    }
  }

  @override
  void dispose() {
    _scroll.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => SingleChildScrollView(
    controller: _scroll,
    scrollDirection: Axis.horizontal,
    padding: widget.padding,
    clipBehavior: Clip.none,
    child: widget.rail,
  );
}
