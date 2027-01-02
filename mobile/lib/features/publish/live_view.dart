import 'dart:async';
import 'dart:math' as math;

import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/core.dart' hide TemplateFonts;
import '../../data/data.dart';
import 'page_actions.dart';
import 'qr_code.dart';

/// The moment a page is online, and the place to come back to for its link: a drop of amber glass with a check, the
/// address in a drop of its own, and the ways to hand it to guests.
class LiveView extends ConsumerWidget {
  const LiveView({
    super.key,
    required this.page,
    required this.details,
    required this.celebrate,
    required this.onDone,
    this.onPublishChanges,
  });

  /// The address the server gave.
  final Uri page;
  final Details details;

  /// The page went online a moment ago: the drop lands and scatters. Otherwise everything is simply there.
  final bool celebrate;
  final VoidCallback onDone;

  /// Set when the invitation was changed since: guests still see the earlier page.
  final VoidCallback? onPublishChanges;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final layout = OvLayout.of(context);
    final actions = ref.watch(pageActionsProvider);
    final code = QrCode.of('$page');
    final link = spokenLink(page);
    final sheet = GlassSurface(
      shape: const GlassShape(42),
      child: const GlassShape(42).clipChild(
        SingleChildScrollView(
          padding: const EdgeInsets.fromLTRB(16, 28, 16, 16),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            mainAxisSize: MainAxisSize.min,
            children: [
              Padding(
                padding: const EdgeInsets.symmetric(horizontal: 10),
                child: Column(
                  children: [
                    OvHeading('Your page is live', style: OvType.title.copyWith(fontSize: 30), align: TextAlign.center),
                    const SizedBox(height: 10),
                    Text(
                      onPublishChanges == null
                          ? 'Guests open it at this link. Nothing to install.'
                          : 'Guests still see it as it was before your last changes.',
                      textAlign: TextAlign.center,
                      style: OvType.body,
                    ),
                  ],
                ),
              ),
              const SizedBox(height: 16),
              _Landing(
                celebrate: celebrate,
                child: GlassSurface(
                  tone: GlassTone.well,
                  shape: const GlassShape(30),
                  padding: const EdgeInsets.fromLTRB(18, 6, 6, 6),
                  child: Row(
                    children: [
                      Expanded(
                        child: Padding(
                          padding: const EdgeInsets.symmetric(vertical: 8),
                          child: Semantics(
                            label: 'Link of your page',
                            child: Text(link, style: OvType.cardTitle),
                          ),
                        ),
                      ),
                      const SizedBox(width: 10),
                      GlassButton.secondary(
                        label: 'Copy',
                        semanticLabel: 'Copy the link',
                        expand: false,
                        height: 48,
                        onPressed: () => unawaited(actions.copy(context, page)),
                      ),
                    ],
                  ),
                ),
              ),
              const SizedBox(height: 14),
              if (onPublishChanges != null) ...[
                GlassButton(label: 'Publish changes', icon: OvIcons.send, height: 60, onPressed: onPublishChanges),
                const SizedBox(height: 10),
                GlassButton.secondary(
                  label: 'Share with guests',
                  icon: OvIcons.share2,
                  onPressed: () => unawaited(actions.share(context, details: details, page: page)),
                ),
              ] else
                GlassButton(
                  label: 'Share with guests',
                  icon: OvIcons.share2,
                  height: 60,
                  onPressed: () => unawaited(actions.share(context, details: details, page: page)),
                ),
              const SizedBox(height: 12),
              _Ways([
                (
                  icon: OvIcons.messageCircle,
                  label: 'WhatsApp',
                  onPressed: () => unawaited(actions.whatsApp(context, details: details, page: page)),
                ),
                (icon: OvIcons.externalLink, label: 'Open', onPressed: () => unawaited(actions.open(context, page))),
                if (code != null)
                  (
                    icon: OvIcons.qrCode,
                    label: 'QR code',
                    onPressed: () => unawaited(_showCode(context, code, link)),
                  ),
              ]),
              const SizedBox(height: 12),
              GlassButton.secondary(label: 'Done', onPressed: onDone),
            ],
          ),
        ),
      ),
    );
    final drop = LayoutBuilder(
      builder: (context, box) {
        final side = math.min(156.0, math.min(box.maxWidth * .4, (box.maxHeight - 40) * .56));
        return side < 56 ? const SizedBox.shrink() : Center(child: LiveDrop(size: side, celebrate: celebrate));
      },
    );
    final top = layout.topInset + 50 + 10;
    final bottom = MediaQuery.paddingOf(context).bottom + 10;
    if (layout.twoPanes) {
      return Padding(
        padding: EdgeInsets.fromLTRB(layout.gutter, top, layout.gutter, bottom),
        child: Row(
          children: [
            Expanded(child: drop),
            SizedBox(
              width: math.min(480, (layout.size.width - layout.gutter * 2) * .56),
              child: Center(child: Entrance(index: 1, child: sheet)),
            ),
          ],
        ),
      );
    }
    return Padding(
      padding: EdgeInsets.fromLTRB(10, top, 10, bottom),
      child: LayoutBuilder(
        builder: (context, box) => Column(
          children: [
            Expanded(child: drop),
            ConstrainedBox(
              constraints: BoxConstraints(maxHeight: box.maxHeight, maxWidth: 560),
              child: Entrance(index: 2, child: sheet),
            ),
          ],
        ),
      ),
    );
  }

  static Future<void> _showCode(BuildContext context, QrCode code, String link) => showGlassSheet<void>(
    context,
    label: 'QR code of your page',
    builder: (context) => Column(
      mainAxisSize: MainAxisSize.min,
      children: [
        const SizedBox(height: 6),
        OvHeading('Scan to open', style: OvType.title, align: TextAlign.center),
        const SizedBox(height: 8),
        Text(
          'Guests point their camera at it. Print it on a card, or show it on this phone.',
          textAlign: TextAlign.center,
          style: OvType.body,
        ),
        const SizedBox(height: 18),
        ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: 248),
          child: QrImage(code, label: 'QR code for $link'),
        ),
        const SizedBox(height: 14),
        Text(link, textAlign: TextAlign.center, style: OvType.cardTitle),
        const SizedBox(height: 16),
        GlassButton.secondary(label: 'Close', onPressed: () => Navigator.pop(context)),
      ],
    ),
  );
}

typedef _Way = ({OvIconData icon, String label, VoidCallback onPressed});

/// The other ways to hand the link on: small tiles side by side, and under each other when large text or a narrow
/// window leaves no room for that.
class _Ways extends StatelessWidget {
  const _Ways(this.ways);
  final List<_Way> ways;

  @override
  Widget build(BuildContext context) => LayoutBuilder(
    builder: (context, box) {
      final scale = MediaQuery.textScalerOf(context).scale(14) / 14;
      final sideBySide = (box.maxWidth - 8 * (ways.length - 1)) / ways.length >= 84 * scale;
      if (!sideBySide) {
        return Column(
          spacing: 8,
          children: [
            for (final way in ways) GlassButton.secondary(label: way.label, icon: way.icon, onPressed: way.onPressed),
          ],
        );
      }
      return IntrinsicHeight(
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          spacing: 8,
          children: [
            for (final way in ways)
              Expanded(
                child: GlassPressable(
                  semanticLabel: way.label,
                  shape: const GlassShape(24),
                  onPressed: way.onPressed,
                  child: GlassSurface(
                    tone: GlassTone.clear,
                    shape: const GlassShape(24),
                    padding: const EdgeInsets.fromLTRB(14, 12, 10, 12),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      mainAxisAlignment: MainAxisAlignment.center,
                      spacing: 6,
                      children: [
                        OvIcon(way.icon, size: 21, color: OvColors.gold),
                        Text(way.label, style: OvType.button.copyWith(fontSize: 14)),
                      ],
                    ),
                  ),
                ),
              ),
          ],
        ),
      );
    },
  );
}

/// Lets the address land like a drop: it falls a little, swells past its size and settles.
class _Landing extends StatefulWidget {
  const _Landing({required this.celebrate, required this.child});
  final bool celebrate;
  final Widget child;

  @override
  State<_Landing> createState() => _LandingState();
}

class _LandingState extends State<_Landing> with SingleTickerProviderStateMixin {
  late final _at = SpringValue(vsync: this, spring: OvSprings.drop, value: widget.celebrate ? 0 : 1, precision: .002);
  Timer? _wait;
  bool _started = false;

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (_started || !widget.celebrate) return;
    _started = true;
    if (reducedMotionOf(context)) {
      _at.to(1, jump: true);
    } else {
      _wait = Timer(const Duration(milliseconds: 520), () => _at.to(1));
    }
  }

  @override
  void dispose() {
    _wait?.cancel();
    _at.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => AnimatedBuilder(
    animation: _at,
    builder: (context, child) {
      final t = _at.value;
      return Opacity(
        opacity: (t * 3).clamp(0, 1).toDouble(),
        child: Transform.translate(
          offset: Offset(0, (1 - t) * -26),
          // A drop is wider than high while it lands.
          child: Transform.scale(scaleX: .86 + .14 * t, scaleY: .7 + .3 * t, child: child),
        ),
      );
    },
    child: widget.child,
  );
}

/// The amber drop with the check. When it [celebrate]s it lands on a spring, small drops fly out of it and two rings
/// run outwards; then it rests, and nothing moves any more.
class LiveDrop extends StatefulWidget {
  const LiveDrop({super.key, required this.size, required this.celebrate});
  final double size;
  final bool celebrate;

  @override
  State<LiveDrop> createState() => _LiveDropState();
}

class _LiveDropState extends State<LiveDrop> with TickerProviderStateMixin {
  late final _land = SpringValue(vsync: this, spring: OvSprings.drop, value: widget.celebrate ? 0 : 1, precision: .002);
  late final _burst = AnimationController(
    vsync: this,
    duration: const Duration(milliseconds: 2600),
    value: widget.celebrate ? 0 : 1,
  );
  bool _started = false;

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (_started || !widget.celebrate) return;
    _started = true;
    if (reducedMotionOf(context)) {
      _land.to(1, jump: true);
      _burst.value = 1;
    } else {
      _land.to(1);
      _burst.forward();
    }
  }

  @override
  void dispose() {
    _land.dispose();
    _burst.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final side = widget.size;
    final k = side / 156;
    // Eleven small drops around the large one, as far out and as large as in the design.
    final drops = [
      for (var i = 0; i < 11; i++)
        (angle: i * 32.7 * math.pi / 180, reach: (104.0 + (i * 17) % 34) * k, size: (8.0 + (i * 7) % 15) * k, wait: i % 4 * .012),
    ];
    return ExcludeSemantics(
      child: RepaintBoundary(
        child: SizedBox.square(
          dimension: side * 2.1,
          child: AnimatedBuilder(
            animation: Listenable.merge([_land, _burst]),
            builder: (context, _) {
              final t = _burst.value;
              return Stack(
                alignment: Alignment.center,
                clipBehavior: Clip.none,
                children: [
                  CustomPaint(size: Size.square(side * 2.1), painter: _RingsPainter(t, side)),
                  for (final drop in drops)
                    Transform.translate(
                      offset:
                          Offset(math.sin(drop.angle), -math.cos(drop.angle)) *
                          (drop.reach * Curves.easeOutExpo.transform(((t - .07 - drop.wait) / .42).clamp(0, 1).toDouble())),
                      child: Transform.scale(
                        scale: Curves.easeOutBack.transform(((t - .07 - drop.wait) / .3).clamp(0, 1).toDouble()),
                        child: GlassSurface(
                          tone: GlassTone.amber,
                          shape: GlassShape.pill,
                          child: SizedBox.square(dimension: drop.size),
                        ),
                      ),
                    ),
                  Transform.scale(
                    scale: _land.value.clamp(0, 1.3).toDouble(),
                    child: GlassSurface(
                      tone: GlassTone.amber,
                      shape: GlassShape.pill,
                      gloss: true,
                      child: SizedBox.square(
                        dimension: side,
                        child: Center(
                          child: OvIcon(
                            OvIcons.check,
                            size: side * .45,
                            weight: 2.2,
                            color: const Color(0xFF4A2208),
                            progress: Curves.easeOutCubic.transform(((t - .1) / .22).clamp(0, 1).toDouble()),
                          ),
                        ),
                      ),
                    ),
                  ),
                ],
              );
            },
          ),
        ),
      ),
    );
  }
}

/// A fine ring around the drop, and two that run outwards once while it lands.
class _RingsPainter extends CustomPainter {
  const _RingsPainter(this.t, this.side);
  final double t;
  final double side;

  @override
  void paint(Canvas canvas, Size size) {
    final centre = size.center(Offset.zero);
    final pen = Paint()
      ..style = PaintingStyle.stroke
      ..strokeWidth = 1.5;
    canvas.drawCircle(centre, side * .62, pen..color = const Color(0x52FFE2A8));
    for (final start in const [.08, .36]) {
      final run = ((t - start) / .6).clamp(0, 1).toDouble();
      if (run <= 0 || run >= 1) continue;
      final eased = Curves.easeOut.transform(run);
      canvas.drawCircle(
        centre,
        side * (.54 + .5 * eased),
        pen..color = Color.fromRGBO(255, 226, 168, .85 * (1 - eased)),
      );
    }
  }

  @override
  bool shouldRepaint(_RingsPainter old) => old.t != t || old.side != side;
}
