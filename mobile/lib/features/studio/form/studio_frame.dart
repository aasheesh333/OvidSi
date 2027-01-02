import 'dart:math' as math;
import 'dart:ui' show lerpDouble;

import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../app/routes.dart';
import '../../../core/core.dart' hide TemplateFonts;
import '../../../data/data.dart' hide TemplateFonts;
import '../../../shared/shared.dart';
import 'form_binding.dart';
import 'form_plan.dart';

/// The room a form lives in: the design above with the names as they are typed, and below it one sheet of glass
/// with the sections, the fields of the section in view, and the way on.
///
/// The keyboard never covers what is being typed or the button that leads on: the glass ends where the keyboard
/// begins, its top rises to make room, and the design draws back to a strip in which the names stay in sight. On a
/// wide window the design stands beside the form instead.
///
/// It reads the screen once, for the bar at the top. The sheet is painted onto the soft light of the page.
class StudioFrame extends StatefulWidget {
  const StudioFrame({
    super.key,
    required this.label,
    required this.title,
    this.subtitle,
    required this.template,
    required this.details,
    required this.sections,
    required this.section,
    required this.onSection,
    required this.hands,
    required this.content,
    this.onDesign,
    this.secondLabel,
    this.onSecond,
    required this.lastLabel,
    required this.lastIcon,
    required this.onLast,
    this.busy = false,
  });

  /// Name of the screen, read out when it opens.
  final String label;
  final String title;
  final Widget? subtitle;

  /// The design the details are shown in. null while it is not known, or gone.
  final TemplateSpec? template;
  final Details details;

  final List<FormSection> sections;
  final int section;
  final ValueChanged<int> onSection;
  final FormHands hands;

  /// The fields of the section in view.
  final Widget content;

  /// Offers "Change design" on the picture.
  final VoidCallback? onDesign;

  /// The quiet button: see the page.
  final String? secondLabel;
  final VoidCallback? onSecond;

  /// The main button at the last section. Before that it leads to the next section.
  final String lastLabel;
  final OvIconData lastIcon;
  final VoidCallback onLast;

  /// The main button is at work.
  final bool busy;

  @override
  State<StudioFrame> createState() => _StudioFrameState();
}

class _StudioFrameState extends State<StudioFrame> with SingleTickerProviderStateMixin {
  late final _top = SpringValue(vsync: this, spring: OvSprings.sheet, precision: .2);
  late _Room _room;
  bool _placed = false;

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    _room = _Room.of(context);
    if ((_top.target - _room.top).abs() < .5 && _placed) return;
    // The lower edge follows the keyboard itself. The upper one follows on a spring.
    _top.to(_room.top, jump: !_placed || reducedMotionOf(context));
    _placed = true;
  }

  @override
  void dispose() {
    _top.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final room = _room;
    final layout = OvLayout.of(context);
    final design = widget.template;
    final bar = PageBar(onBack: context.goBack, title: widget.title, subtitle: widget.subtitle);
    final sheet = Entrance(
      fade: false,
      rise: 34,
      child: _Sheet(frame: widget, typing: room.typing, under: room.under),
    );
    final names = widget.details.displayNames;
    final spoken = design == null
        ? ''
        : names.isEmpty
        ? 'Your page in the design ${design.name}'
        : 'Your page: $names, in the design ${design.name}';

    if (room.wide) {
      final left = room.left;
      return ArtPage(
        label: widget.label,
        template: design,
        child: Stack(
          children: [
            Positioned(left: 0, top: 0, width: left, child: bar),
            if (design != null)
              Positioned(
                left: layout.gutter,
                width: left - layout.gutter * 2,
                top: room.window + 6,
                bottom: 16 + layout.safe.bottom,
                child: Center(
                  child: AspectRatio(
                    aspectRatio: 390 / 560,
                    child: DecoratedBox(
                      decoration: ShapeDecoration(
                        shape: RoundedSuperellipseBorder(borderRadius: BorderRadius.circular(32)),
                        shadows: const [
                          BoxShadow(color: Color(0xB30A0206), offset: Offset(0, 18), blurRadius: 30, spreadRadius: -16),
                        ],
                      ),
                      child: Semantics(
                        container: true,
                        image: true,
                        label: spoken,
                        child: TemplatePoster(
                          template: design,
                          details: widget.details,
                          child: widget.onDesign == null
                              ? null
                              : Align(
                                  alignment: Alignment.bottomCenter,
                                  child: Padding(
                                    padding: const EdgeInsets.all(12),
                                    child: _DesignChip(onPressed: widget.onDesign!),
                                  ),
                                ),
                        ),
                      ),
                    ),
                  ),
                ),
              ),
            Positioned(
              left: left,
              right: layout.gutter,
              top: room.top,
              bottom: room.bottom,
              child: Align(
                alignment: Alignment.centerLeft,
                child: ConstrainedBox(constraints: const BoxConstraints(maxWidth: 640), child: sheet),
              ),
            ),
          ],
        ),
      );
    }

    return ArtPage(
      label: widget.label,
      template: design,
      child: AnimatedBuilder(
        animation: _top,
        child: sheet,
        builder: (context, sheet) {
          final top = _top.value;
          final drawn = ((room.rest - top) / math.max(1, room.rest - room.window - 140)).clamp(0, 1).toDouble();
          return Stack(
            children: [
              if (design != null)
                _Hero(
                  template: design,
                  details: widget.details,
                  label: spoken,
                  window: room.window,
                  sheetTop: top,
                  drawn: drawn,
                ),
              Align(alignment: Alignment.topCenter, child: bar),
              if (design != null && widget.onDesign != null && top - room.window >= 64)
                Positioned(
                  right: room.side + 6,
                  top: top - 56,
                  child: Consumer(
                    builder: (context, ref, chip) =>
                        GlassStill(image: design.blurImage(ref.watch(backendProvider).templates), child: chip!),
                    child: _DesignChip(onPressed: widget.onDesign!),
                  ),
                ),
              Positioned(left: room.side, right: room.side, top: top, bottom: room.bottom, child: sheet!),
            ],
          );
        },
      ),
    );
  }
}

class _DesignChip extends StatelessWidget {
  const _DesignChip({required this.onPressed});
  final VoidCallback onPressed;

  @override
  Widget build(BuildContext context) => MediaQuery.withClampedTextScaling(
    maxScaleFactor: 1.3,
    child: GlassChip(label: 'Change design', icon: OvIcons.palette, onPressed: onPressed),
  );
}

/// Where everything goes in this window, with this keyboard.
@immutable
class _Room {
  const _Room({
    required this.wide,
    required this.window,
    required this.rest,
    required this.top,
    required this.bottom,
    required this.side,
    required this.left,
    required this.typing,
    required this.under,
  });

  factory _Room.of(BuildContext context) {
    final layout = OvLayout.of(context);
    final size = layout.size;
    final keyboard = MediaQuery.viewInsetsOf(context).bottom;
    final systemBar = layout.safe.bottom;
    final window = layout.topInset + PageBar.height + 8;
    // A gesture bar is thin enough to lie under the glass; a bar of buttons is not.
    final bottom = keyboard > 0 ? keyboard + 8 : (systemBar > 36 ? systemBar + 6 : 10.0);
    final under = keyboard == 0 && systemBar <= 36 ? systemBar * .4 : 0.0;
    if (layout.twoPanes) {
      return _Room(
        wide: true,
        window: window,
        rest: layout.topInset,
        top: layout.topInset,
        bottom: bottom,
        side: layout.gutter,
        left: (size.width * .4).clamp(250, 470).toDouble(),
        typing: keyboard > 0,
        under: under,
      );
    }
    final rest = math.max(window + 96, math.min(size.height * .41, size.height - 330));
    // With the keyboard open the form needs its room first. What is left goes to a strip of the design.
    final spare = (size.height - keyboard - 8 - window - 330).clamp(0, 140).toDouble();
    return _Room(
      wide: false,
      window: window,
      rest: rest,
      top: keyboard > 0 ? window + (spare >= 64 ? spare : 0) : rest,
      bottom: bottom,
      side: math.max(10, (size.width - 620) / 2),
      left: 0,
      typing: keyboard > 0,
      under: under,
    );
  }

  final bool wide;

  /// Where the bar at the top ends.
  final double window;

  /// The top of the sheet while nothing is typed, and now.
  final double rest, top;

  /// Room below and beside the sheet.
  final double bottom, side;

  /// Width of the side with the design, on a wide window.
  final double left;
  final bool typing;

  /// Room inside the sheet for a gesture bar that lies under it.
  final double under;
}

/// The design at the top of the screen, fading into the page behind the sheet. It moves so that the names are in
/// sight: just above the sheet at rest, in the middle of the strip that is left while the keyboard is open.
class _Hero extends StatelessWidget {
  const _Hero({
    required this.template,
    required this.details,
    required this.label,
    required this.window,
    required this.sheetTop,
    required this.drawn,
  });
  final TemplateSpec template;
  final Details details;
  final String label;
  final double window, sheetTop;

  /// 0 at rest, 1 when the sheet is drawn up under the bar.
  final double drawn;

  @override
  Widget build(BuildContext context) {
    final width = MediaQuery.sizeOf(context).width;
    final full = width * 560 / 390;
    final box = template.nameBox;
    final centre = box.y / 100 * full, foot = (box.y + box.h / 2) / 100 * full;
    final atRest = math.max(0.0, foot - (sheetTop - 18));
    final inStrip = centre - (window + sheetTop) / 2;
    final shift = lerpDouble(atRest, inStrip, drawn)!.clamp(0, math.max(0.0, full - sheetTop - 34)).toDouble();
    final height = math.max(1.0, math.min(full - shift, sheetTop + 34));
    return Positioned(
      left: 0,
      right: 0,
      top: 0,
      height: height,
      child: Semantics(
        container: true,
        image: true,
        label: label,
        child: ShaderMask(
          blendMode: BlendMode.dstIn,
          shaderCallback: (area) => LinearGradient(
            begin: Alignment.topCenter,
            end: Alignment.bottomCenter,
            colors: const [Color(0xFF000000), Color(0xFF000000), Color(0x00000000)],
            stops: [0, ((sheetTop - 70) / height).clamp(0, 1).toDouble(), 1],
          ).createShader(area),
          child: ClipRect(
            child: OverflowBox(
              alignment: Alignment.topCenter,
              minHeight: full,
              maxHeight: full,
              child: Transform.translate(
                offset: Offset(0, -shift),
                child: TemplatePoster(template: template, details: details, radius: 0),
              ),
            ),
          ),
        ),
      ),
    );
  }
}

/// The sheet of glass: the sections, the fields of one of them, and the way on.
class _Sheet extends StatelessWidget {
  const _Sheet({required this.frame, required this.typing, required this.under});
  final StudioFrame frame;
  final bool typing;
  final double under;

  static const _shade = Color.fromRGBO(24, 4, 11, .5);

  @override
  Widget build(BuildContext context) {
    final sections = frame.sections;
    final still = reducedMotionOf(context);
    return GlassSurface(
      shape: const GlassShape(42),
      child: const GlassShape(42).clipChild(
        LayoutBuilder(
          builder: (context, constraints) {
            // On a small phone the keyboard leaves room for one field and the way on, and for nothing else.
            final tight = typing && constraints.maxHeight < 300;
            return Column(
              children: [
                if (sections.length > 1)
                  AnimatedSize(
                    duration: still ? Duration.zero : const Duration(milliseconds: 320),
                    curve: Curves.easeOutCubic,
                    alignment: Alignment.topCenter,
                    child: tight
                        ? const SizedBox(width: double.infinity)
                        : Padding(
                            padding: const EdgeInsets.fromLTRB(11, 11, 11, 0),
                            child: DropletSlider(
                              label: 'Sections',
                              sections: [
                                for (final section in sections) DropletTab(icon: section.icon, label: section.title),
                              ],
                              index: frame.section,
                              onChanged: frame.onSection,
                            ),
                          ),
                  ),
                Expanded(
                  child: Stack(
                    children: [
                      Positioned.fill(
                        child: KeyedSubtree(
                          // A section starts at its top, and its fields rise in anew.
                          key: ValueKey(sections[frame.section].id),
                          child: SingleChildScrollView(
                            padding: const EdgeInsets.fromLTRB(14, 14, 14, 24),
                            child: OvColumn(child: frame.content),
                          ),
                        ),
                      ),
                      // What scrolls away goes into shade, above and below.
                      const Positioned(
                        left: 0,
                        right: 0,
                        top: 0,
                        height: 14,
                        child: IgnorePointer(
                          child: DecoratedBox(
                            decoration: BoxDecoration(
                              gradient: LinearGradient(
                                begin: Alignment.topCenter,
                                end: Alignment.bottomCenter,
                                colors: [_shade, Color(0x0018040B)],
                              ),
                            ),
                          ),
                        ),
                      ),
                      const Positioned(
                        left: 0,
                        right: 0,
                        bottom: 0,
                        height: 26,
                        child: IgnorePointer(
                          child: DecoratedBox(
                            decoration: BoxDecoration(
                              gradient: LinearGradient(
                                begin: Alignment.bottomCenter,
                                end: Alignment.topCenter,
                                colors: [_shade, Color(0x0018040B)],
                              ),
                            ),
                          ),
                        ),
                      ),
                    ],
                  ),
                ),
                Padding(
                  padding: EdgeInsets.fromLTRB(12, 8, 12, 12 + under),
                  child: _WayOn(frame: frame, typing: typing, width: constraints.maxWidth - 24),
                ),
              ],
            );
          },
        ),
      ),
    );
  }
}

/// The row at the foot of the sheet. While something is typed it leads to the next field; otherwise to the next
/// section, and from the last one to what comes after the form.
class _WayOn extends StatelessWidget {
  const _WayOn({required this.frame, required this.typing, required this.width});
  final StudioFrame frame;
  final bool typing;
  final double width;

  @override
  Widget build(BuildContext context) => ListenableBuilder(
    listenable: frame.hands,
    builder: (context, _) {
      final hands = frame.hands;
      final at = hands.focused;
      if (typing && at != null) {
        return Row(
          children: [
            GlassIconButton(
              icon: OvIcons.chevronDown,
              label: 'Hide the keyboard',
              onPressed: () => FocusManager.instance.primaryFocus?.unfocus(),
            ),
            const SizedBox(width: 10),
            Expanded(
              child: GlassButton(
                key: const ValueKey('next-field'),
                label: hands.after(at) == null ? 'Done' : 'Next',
                height: 50,
                onPressed: hands.next,
              ),
            ),
          ],
        );
      }
      final last = frame.section >= frame.sections.length - 1;
      final small = width < 300 || MediaQuery.textScalerOf(context).scale(1) > 1.3;
      final second = frame.secondLabel;
      return Row(
        children: [
          if (second != null && small)
            GlassIconButton(icon: OvIcons.eye, label: second, size: 58, onPressed: frame.onSecond)
          else if (second != null)
            Expanded(
              child: GlassButton.secondary(label: second, icon: OvIcons.eye, height: 58, onPressed: frame.onSecond),
            ),
          if (second != null) const SizedBox(width: 10),
          Expanded(
            child: GlassButton(
              key: const ValueKey('way-on'),
              label: last ? frame.lastLabel : 'Next',
              icon: last ? frame.lastIcon : null,
              height: 58,
              busy: frame.busy,
              onPressed: last ? frame.onLast : () => frame.onSection(frame.section + 1),
            ),
          ),
        ],
      );
    },
  );
}

/// The same room before the form is there: the bar, and the sheet with soft shapes where the fields will be.
class StudioWaiting extends StatelessWidget {
  const StudioWaiting({super.key, required this.title});
  final String title;

  @override
  Widget build(BuildContext context) {
    final room = _Room.of(context);
    return ArtPage(
      label: title,
      child: Stack(
        children: [
          Align(
            alignment: Alignment.topCenter,
            child: PageBar(onBack: context.goBack, title: title),
          ),
          Positioned(
            left: room.wide ? room.left : room.side,
            right: room.wide ? OvLayout.of(context).gutter : room.side,
            top: room.top,
            bottom: room.bottom,
            child: Align(
              alignment: Alignment.centerLeft,
              child: ConstrainedBox(
                constraints: BoxConstraints(maxWidth: room.wide ? 640 : double.infinity),
                child: const GlassSurface(
                  shape: GlassShape(42),
                  padding: EdgeInsets.fromLTRB(14, 11, 14, 14),
                  child: SkeletonGroup(
                    label: 'Opening your details',
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.stretch,
                      spacing: 10,
                      children: [
                        Skeleton(height: 58, shape: GlassShape.pill),
                        SizedBox(height: 4),
                        Skeleton(width: 190, height: 28),
                        Skeleton(height: 62, shape: GlassShape(22)),
                        Skeleton(height: 62, shape: GlassShape(22)),
                        Flexible(child: Skeleton(height: 96, shape: GlassShape(22))),
                      ],
                    ),
                  ),
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }
}

/// The form could not be opened, or there is nothing to open.
class StudioTrouble extends StatelessWidget {
  const StudioTrouble({super.key, required this.title, required this.child});
  final String title;

  /// A `StateView`.
  final Widget child;

  @override
  Widget build(BuildContext context) => ArtPage(
    label: title,
    child: Stack(
      children: [
        Positioned.fill(child: child),
        Align(
          alignment: Alignment.topCenter,
          child: PageBar(onBack: context.goBack, title: title),
        ),
      ],
    ),
  );
}
