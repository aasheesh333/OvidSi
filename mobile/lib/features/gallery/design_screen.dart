import 'dart:async';
import 'dart:math' as math;

import 'package:flutter/rendering.dart';
import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../app/routes.dart';
import '../../core/core.dart' hide TemplateFonts;
import '../../data/data.dart';
import '../../shared/shared.dart';
import 'essentials_sheet.dart';
import 'gallery_data.dart';
import 'poster_lift.dart';

/// One design: its poster, lifted out of the card that was pressed, how it opens and what floats over it, and the
/// one way to go on with it. A design the account cannot use says so in the approved sentence, and nothing more.
class DesignScreen extends ConsumerStatefulWidget {
  const DesignScreen({super.key, required this.templateId, this.occasionId});

  final String templateId;
  final String? occasionId;

  @override
  ConsumerState<DesignScreen> createState() => _DesignScreenState();
}

/// Whether the account may use a design.
enum _Access { open, locked, asking, unknown }

class _DesignScreenState extends ConsumerState<DesignScreen> with RestorationMixin {
  late final _occasion = RestorableStringN(widget.occasionId);
  late final Object _lift = PosterLift.tagFor(widget.templateId);
  bool _starting = false;

  /// An id this version of the app does not know is asked of the server once, which can take a moment.
  bool _asked = false;
  Timer? _asking;

  @override
  String? get restorationId => 'design';

  @override
  void restoreState(RestorationBucket? oldBucket, bool initialRestore) => registerForRestoration(_occasion, 'for');

  @override
  void initState() {
    super.initState();
    _asking = Timer(const Duration(milliseconds: 2600), () => setState(() => _asked = true));
  }

  @override
  void dispose() {
    _asking?.cancel();
    _occasion.dispose();
    super.dispose();
  }

  Occasion _occasionOf(TemplateSpec template) =>
      termOf(template.occasions, _occasion.value) ?? template.occasions.first;

  Future<void> _use(TemplateSpec template) async {
    if (_starting) return;
    final occasion = _occasionOf(template);
    // The first design of an occasion asks for the essentials; after that every design is one press.
    if (needsEssentials(template, occasion, ref.read(profilesProvider).value)) {
      final goesOn = await askEssentials(context, template: template, occasion: occasion);
      if (goesOn != true || !mounted) return;
    }
    setState(() => _starting = true);
    final id = await attempt(
      context,
      () => ref.read(invitationActionsProvider).createFrom(template, occasion: occasion),
    );
    if (!mounted) return;
    setState(() => _starting = false);
    // The studio takes this screen's place, so that back leads to the designs and not to a second invitation.
    if (id != null) unawaited(context.openStudio<void>(id, replace: true));
  }

  @override
  Widget build(BuildContext context) {
    final catalog = ref.watch(catalogProvider);
    final template = ref.watch(templateProvider(widget.templateId));
    final Widget content;
    if (template != null) {
      final account = ref.watch(accountProvider);
      final open = ref.watch(unlockedProvider((templateId: template.id, invitationId: null)));
      final occasion = _occasionOf(template);
      content = _Stage(
        template: template,
        lift: _lift,
        panel: _Panel(
          template: template,
          occasion: occasion,
          access: open
              ? _Access.open
              : (account.hasValue ? _Access.locked : (account.hasError ? _Access.unknown : _Access.asking)),
          trouble: account.hasError ? AppFailure.from(account.error!) : null,
          starting: _starting,
          onOccasion: (chosen) => setState(() => _occasion.value = chosen.id),
          onUse: () => _use(template),
          onTry: () => context.openDesignPreview<void>(template.id, occasionId: occasion.id),
          onRetry: () => ref.invalidate(accountProvider),
        ),
      );
    } else if (catalog.hasError && !catalog.hasValue) {
      content = StateView.failure(AppFailure.from(catalog.error!), onRetry: () => ref.invalidate(catalogProvider));
    } else if (!catalog.hasValue || !_asked) {
      content = const LoadingView(label: 'Loading the design');
    } else {
      content = StateView(
        icon: OvIcons.search,
        title: 'Nothing here any more',
        message: 'This design is no longer available.',
        action: 'See the designs',
        onAction: context.showDesigns,
      );
    }
    return ArtPage(
      label: template?.name ?? 'Design',
      template: template,
      child: Stack(
        fit: StackFit.expand,
        children: [
          content,
          Align(alignment: Alignment.topCenter, child: PageBar(onBack: context.goBack)),
        ],
      ),
    );
  }
}

/// The poster with its panel: above each other on a phone, side by side where the window is wide. The poster takes
/// the room the panel leaves, and the whole scrolls when large text needs more than there is.
class _Stage extends StatelessWidget {
  const _Stage({required this.template, required this.lift, required this.panel});
  final TemplateSpec template;
  final Object lift;
  final Widget panel;

  /// Width by height of the hero of every design.
  static const _shape = 390 / 560;

  @override
  Widget build(BuildContext context) {
    final layout = OvLayout.of(context);
    final below = ArtPage.bottomRoomOf(context);
    final poster = _Poster(template: template, lift: lift);
    final card = Entrance(index: 1, child: panel);
    if (layout.twoPanes) {
      final hinge = OvLayout.hingeOf(context);
      final side = math.min(440.0, layout.size.width * .46);
      return Padding(
        padding: EdgeInsets.only(top: layout.topInset, left: layout.gutter, right: layout.gutter),
        child: Row(
          children: [
            // Beside the back button, so that the poster can be as tall as the window.
            Expanded(
              child: Padding(
                padding: EdgeInsets.fromLTRB(60, 0, 0, below),
                child: Center(child: AspectRatio(aspectRatio: _shape, child: poster)),
              ),
            ),
            SizedBox(width: hinge == null ? 24 : 36),
            SizedBox(
              width: hinge == null ? side : math.min(side, layout.size.width - hinge - layout.gutter - 18),
              child: Center(
                child: SingleChildScrollView(
                  padding: EdgeInsets.only(top: 8, bottom: below),
                  child: card,
                ),
              ),
            ),
          ],
        ),
      );
    }
    final above = layout.topInset + PageBar.height + 12;
    return LayoutBuilder(
      builder: (context, window) => SingleChildScrollView(
        padding: EdgeInsets.fromLTRB(layout.gutter, above, layout.gutter, below),
        child: Center(
          child: ConstrainedBox(
            constraints: const BoxConstraints(maxWidth: 520),
            child: _PosterOverPanel(
              room: window.maxHeight - above - below,
              shape: _shape,
              children: [poster, card],
            ),
          ),
        ),
      ),
    );
  }
}

/// The large poster. A screen reader hears what the picture shows.
class _Poster extends StatelessWidget {
  const _Poster({required this.template, required this.lift});
  final TemplateSpec template;
  final Object lift;

  static const _radius = 40.0;

  @override
  Widget build(BuildContext context) => Semantics(
    image: true,
    label: template.subtitle.isEmpty ? 'The design ${template.name}' : template.subtitle,
    child: PosterLift.poster(
      tag: lift,
      child: DecoratedBox(
        decoration: ShapeDecoration(
          shape: RoundedSuperellipseBorder(borderRadius: BorderRadius.circular(_radius)),
          shadows: const [
            BoxShadow(color: Color(0x800A0206), offset: Offset(0, 22), blurRadius: 60, spreadRadius: -18),
          ],
        ),
        child: DecoratedBox(
          position: DecorationPosition.foreground,
          decoration: ShapeDecoration(
            shape: RoundedSuperellipseBorder(
              borderRadius: BorderRadius.circular(_radius),
              side: const BorderSide(color: Color(0x4DFFECD2)),
            ),
          ),
          child: TemplatePoster(template: template, radius: _radius),
        ),
      ),
    ),
  );
}

class _Panel extends StatelessWidget {
  const _Panel({
    required this.template,
    required this.occasion,
    required this.access,
    required this.trouble,
    required this.starting,
    required this.onOccasion,
    required this.onUse,
    required this.onTry,
    required this.onRetry,
  });

  final TemplateSpec template;
  final Occasion occasion;
  final _Access access;
  final AppFailure? trouble;
  final bool starting;
  final ValueChanged<Occasion> onOccasion;
  final VoidCallback onUse, onTry, onRetry;

  @override
  Widget build(BuildContext context) {
    final goesOn = access == _Access.open || access == _Access.asking;
    final entrance = GlassButton.secondary(label: 'Try the entrance', icon: OvIcons.play, onPressed: onTry);
    return GlassCard(
      radius: 42,
      padding: const EdgeInsets.fromLTRB(20, 20, 20, 20),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          OvHeading(template.name),
          const SizedBox(height: 10),
          Wrap(
            spacing: 16,
            runSpacing: 6,
            crossAxisAlignment: WrapCrossAlignment.center,
            children: [
              _Trait(
                icon: iconNamed(template.reveal.icon, or: OvIcons.doorOpen),
                words: template.reveal.label,
                says: 'Opens with: ${template.reveal.label}',
              ),
              if (template.ambient != Ambient.none)
                _Trait(
                  icon: iconNamed(template.ambient.icon, or: OvIcons.sparkles),
                  words: template.ambient.label,
                  says: 'In the air: ${template.ambient.label}',
                ),
              if (showLockedTemplates()) TierMark(isPro: template.isPro),
            ],
          ),
          if (template.occasions.length > 1)
            Padding(
              padding: const EdgeInsets.only(top: 14),
              child: Semantics(
                container: true,
                label: 'Occasion',
                child: Wrap(
                  spacing: 8,
                  runSpacing: 8,
                  children: [
                    for (final one in template.occasions)
                      GlassChip(label: one.label, selected: one == occasion, onPressed: () => onOccasion(one)),
                  ],
                ),
              ),
            ),
          const SizedBox(height: 18),
          if (goesOn) ...[
            GlassButton(
              label: 'Use this design',
              icon: OvIcons.wandSparkles,
              busy: starting || access == _Access.asking,
              onPressed: onUse,
            ),
            const SizedBox(height: 10),
            entrance,
          ] else ...[
            if (access == _Access.locked)
              const LockedNote()
            else
              StateNote.failure(trouble ?? AppFailure.unknown, onRetry: onRetry),
            const SizedBox(height: 16),
            entrance,
          ],
        ],
      ),
    );
  }
}

/// A small icon with the two words that go with it.
class _Trait extends StatelessWidget {
  const _Trait({required this.icon, required this.words, required this.says});
  final OvIconData icon;
  final String words, says;

  @override
  Widget build(BuildContext context) => Semantics(
    label: says,
    child: ExcludeSemantics(
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          OvIcon(icon, size: 16, weight: 1.9, color: OvColors.inkMuted),
          const SizedBox(width: 6),
          Flexible(child: Text(words, style: OvType.body.copyWith(color: OvColors.inkSoft))),
        ],
      ),
    ),
  );
}

/// Lays out the poster above the panel. The panel takes the height its words need; the poster takes what is left
/// of [room], in its own shape, and never less than a poster needs to be one. Both are known in one pass, so
/// nothing jumps into place after the first frame.
class _PosterOverPanel extends MultiChildRenderObjectWidget {
  const _PosterOverPanel({required this.room, required this.shape, required super.children});

  /// Height of the window that is free for both.
  final double room;
  final double shape;

  @override
  RenderObject createRenderObject(BuildContext context) => _RenderPosterOverPanel(room, shape);

  @override
  void updateRenderObject(BuildContext context, _RenderPosterOverPanel renderObject) => renderObject
    ..room = room
    ..shape = shape;
}

class _Slot extends ContainerBoxParentData<RenderBox> {}

class _RenderPosterOverPanel extends RenderBox
    with ContainerRenderObjectMixin<RenderBox, _Slot>, RenderBoxContainerDefaultsMixin<RenderBox, _Slot> {
  _RenderPosterOverPanel(this._room, this._shape);

  static const _gap = 16.0;
  static const _least = 230.0;

  double _room;
  set room(double value) {
    if (value == _room) return;
    _room = value;
    markNeedsLayout();
  }

  double _shape;
  set shape(double value) {
    if (value == _shape) return;
    _shape = value;
    markNeedsLayout();
  }

  @override
  void setupParentData(RenderBox child) {
    if (child.parentData is! _Slot) child.parentData = _Slot();
  }

  @override
  void performLayout() {
    final poster = firstChild!;
    final panel = lastChild!;
    final width = constraints.maxWidth;
    panel.layout(BoxConstraints.tightFor(width: width), parentUsesSize: true);
    final left = _room.isFinite ? _room - panel.size.height - _gap : _least;
    var height = math.max(_least, math.min(left, width / _shape));
    final posterWidth = math.min(width, height * _shape);
    height = posterWidth / _shape;
    poster.layout(BoxConstraints.tight(Size(posterWidth, height)));
    final area = math.max(height, left);
    (poster.parentData! as _Slot).offset = Offset((width - posterWidth) / 2, (area - height) / 2);
    (panel.parentData! as _Slot).offset = Offset(0, area + _gap);
    size = constraints.constrain(Size(width, area + _gap + panel.size.height));
  }

  @override
  bool hitTestChildren(BoxHitTestResult result, {required Offset position}) =>
      defaultHitTestChildren(result, position: position);

  @override
  void paint(PaintingContext context, Offset offset) => defaultPaint(context, offset);
}
