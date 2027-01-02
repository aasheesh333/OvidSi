import 'dart:async';

import 'package:flutter/rendering.dart';
import 'package:flutter/scheduler.dart';
import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../app/routes.dart';
import '../../core/core.dart' hide TemplateFonts;
import '../../data/data.dart';
import '../../shared/shared.dart';
import 'page_links.dart';
import 'page_surface.dart';
import 'preview_subject.dart';

/// Opens a link of the page outside the app. Tests put a pretended one here.
final outsideLinkProvider = Provider<Future<void> Function(BuildContext context, Uri link)>(
  (ref) =>
      (context, link) => openWeb(context, link, inBrowser: true),
);

/// The finished page, as guests will see it: either an invitation, or a design with the fill-once details before
/// anything is stored.
///
/// The page itself is the engine's, in one web view that fills the screen. It starts closed, behind its entrance.
/// The app adds a way back, and once the entrance has opened three buttons that rise from the lower edge: edit, play
/// the entrance again, and go on to publishing. The page is told how much room they take and keeps its own floating
/// controls above them. Nothing over the page reads the screen.
///
/// Where the web view is missing, too old or broken, the cover of the page stands in, and the buttons stay.
class PreviewScreen extends ConsumerStatefulWidget {
  const PreviewScreen.invitation({super.key, required String this.invitationId}) : templateId = null, occasionId = null;
  const PreviewScreen.design({super.key, required String this.templateId, this.occasionId}) : invitationId = null;

  final String? invitationId;
  final String? templateId;
  final String? occasionId;

  @override
  ConsumerState<PreviewScreen> createState() => _PreviewScreenState();
}

class _PreviewScreenState extends ConsumerState<PreviewScreen> with RestorationMixin, TickerProviderStateMixin {
  /// Kept when Android closes the app in the background: whether the entrance was open, and how far down.
  final _opened = RestorableBool(false);
  final _scroll = RestorableDouble(0);

  late final _bar = SpringValue(vsync: this, spring: OvSprings.sheet, precision: .002);

  PageSurface? _surface;
  StreamSubscription<PageEvent>? _heard;

  /// The payload the page was last asked to show.
  String? _shown;

  /// The page has not answered the last `show` yet.
  bool _waiting = false;
  bool _ready = false;
  bool _coverGone = false;
  bool _noSurface = false;
  PageFault? _fault;
  bool _busy = false;

  /// The buttons are wanted: the entrance is open, or there is no page to open.
  bool _controls = false;
  bool _typing = false;
  Timer? _rise;
  double _barHeight = 0;
  (int, int)? _room;

  PreviewRequest get _request => switch (widget.invitationId) {
    final id? => PreviewRequest.invitation(id),
    null => PreviewRequest.design(widget.templateId!, widget.occasionId),
  };

  bool get _still => _noSurface || _fault != null;

  @override
  String get restorationId => 'preview';

  @override
  void restoreState(RestorationBucket? oldBucket, bool initialRestore) {
    registerForRestoration(_opened, 'opened');
    registerForRestoration(_scroll, 'scroll');
  }

  @override
  void initState() {
    super.initState();
    ref.listenManual(previewSubjectProvider(_request), (_, next) => _follow(next.value));
    // After the first build, when what was kept is known again.
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted) _follow(ref.read(previewSubjectProvider(_request)).value);
    });
  }

  @override
  void dispose() {
    _rise?.cancel();
    unawaited(_heard?.cancel());
    _surface?.dispose();
    _bar.dispose();
    _opened.dispose();
    _scroll.dispose();
    super.dispose();
  }

  /// Shows [subject] on the page, unless the page shows it already.
  void _follow(PreviewSubject? subject) {
    if (subject == null || _still || subject.payload == _shown) return;
    var surface = _surface;
    if (surface == null) {
      surface = ref.read(pageSurfaceProvider)(ref.read(configProvider).value ?? const AppConfig());
      if (surface == null) {
        setState(() => _noSurface = true);
        _setControls(true);
        return;
      }
      _heard = surface.events.listen(_hear);
      setState(() => _surface = surface);
    }
    _shown = subject.payload;
    _waiting = true;
    unawaited(surface.show(subject.payloadMap, opened: _opened.value));
  }

  void _hear(PageEvent event) {
    if (!mounted) return;
    switch (event) {
      case PageReady():
        _waiting = false;
        _room = null;
        _tellRoom();
        if (_opened.value) {
          if (_scroll.value > 0) unawaited(_surface?.scrollTo(_scroll.value));
          _setControls(true);
        }
        if (!_ready) setState(() => _ready = true);
      case PageOpened(:final takes):
        _opened.value = true;
        _rise?.cancel();
        // The buttons come once the entrance is out of the way.
        if (reducedMotionOf(context) || takes == Duration.zero) {
          _setControls(true);
        } else {
          _rise = Timer(takes * .6, () => _setControls(true));
        }
      case PageScrolled(:final y):
        // A page that was just drawn starts at the top; where the person was is put back after that.
        if (!_waiting && (y - _scroll.value).abs() >= 24) _scroll.value = y;
      case PageLink(:final url):
        _followLink(url);
      case PageFailed(:final fault):
        unawaited(_heard?.cancel());
        _surface?.dispose();
        setState(() {
          _surface = null;
          _fault = fault;
        });
        _setControls(true);
    }
  }

  void _setControls(bool shown) {
    if (!mounted) return;
    _rise?.cancel();
    if (_controls != shown) setState(() => _controls = shown);
    _moveBar();
  }

  /// The buttons rise when they are wanted, and make way for the keyboard.
  void _moveBar() {
    final target = _controls && !_typing ? 1.0 : 0.0;
    if (_bar.target != target) unawaited(_bar.to(target, jump: reducedMotionOf(context)));
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    _typing = MediaQuery.viewInsetsOf(context).bottom > 0;
    _moveBar();
  }

  /// Tells the page how much of its edges the app's buttons cover.
  void _tellRoom() {
    final surface = _surface;
    if (surface == null || _waiting || !mounted) return;
    final layout = OvLayout.of(context);
    final room = (
      (layout.topInset + _topHeight + 8).round(),
      (MediaQuery.viewPaddingOf(context).bottom + _barGap + _barHeight + 8).round(),
    );
    if (room == _room) return;
    _room = room;
    unawaited(surface.setSafeArea(top: room.$1.toDouble(), bottom: room.$2.toDouble()));
  }

  static const _topHeight = 50.0;
  static const _barGap = 14.0;

  void _followLink(String url) {
    final subject = ref.read(previewSubjectProvider(_request)).value;
    if (linkKind(url, film: subject?.details?.film ?? '') == LinkKind.none) {
      GlassToast.show(context, 'This button works on your live page.', icon: OvIcons.externalLink);
      return;
    }
    unawaited(ref.read(outsideLinkProvider)(context, Uri.parse(url)));
  }

  void _replay() {
    _opened.value = false;
    _scroll.value = 0;
    _setControls(false);
    unawaited(_surface?.replay());
  }

  /// To the form. From the studio the preview is one step away, so that step is taken back; opened from anywhere
  /// else, the studio takes the place of the preview.
  void _edit(PreviewSubject subject) {
    final id = widget.invitationId;
    if (id == null) {
      unawaited(context.openDetails<void>(subject.occasion.id));
      return;
    }
    final router = GoRouter.of(context);
    final studio = AppRoutes.studio(id);
    final below = _addressBelow(router);
    if (below == null) return router.go(studio);
    if (Uri.parse(below).path == studio) return context.pop();
    unawaited(context.openStudio<void>(id, replace: true));
  }

  /// The address of the screen under the one on top.
  static String? _addressBelow(GoRouter router) {
    List<RouteMatchBase> flat(List<RouteMatchBase> matches) => [
      for (final match in matches)
        if (match is ShellRouteMatch) ...flat(match.matches) else match,
    ];
    final screens = flat(router.routerDelegate.currentConfiguration.matches);
    return screens.length < 2 ? null : screens[screens.length - 2].matchedLocation;
  }

  /// Starts an invitation in this design and goes on to its form.
  Future<void> _use(PreviewSubject subject) async {
    if (_busy) return;
    setState(() => _busy = true);
    final id = await attempt(
      context,
      () => ref.read(invitationActionsProvider).createFrom(subject.template, occasion: subject.occasion),
    );
    if (!mounted) return;
    setState(() => _busy = false);
    if (id != null) unawaited(context.openStudio<void>(id, replace: true));
  }

  void _retry() {
    ref
      ..invalidate(catalogProvider)
      ..invalidate(invitationsProvider)
      ..invalidate(profilesProvider);
  }

  @override
  Widget build(BuildContext context) {
    final subject = ref.watch(previewSubjectProvider(_request));
    return ArtPage(
      label: 'Preview',
      template: subject.value?.template,
      fadeBottom: false,
      resizeForKeyboard: true,
      child: Stack(
        fit: StackFit.expand,
        children: [
          switch (subject) {
            AsyncValue(hasValue: true, :final value?) => _page(context, value),
            AsyncError(:final error) => StateView.failure(AppFailure.from(error), onRetry: _retry),
            _ => const LoadingView(label: 'Opening your page'),
          },
          _TopRow(onBack: context.goBack, sample: subject.value != null && subject.value!.details == null),
        ],
      ),
    );
  }

  Widget _page(BuildContext context, PreviewSubject subject) {
    final surface = _surface;
    final layout = OvLayout.of(context);
    final bottom = MediaQuery.viewPaddingOf(context).bottom;
    final still = reducedMotionOf(context);
    final deep = subject.template.palette.deep;
    final bar = _Bar(
      subject: subject,
      forInvitation: widget.invitationId != null,
      busy: _busy,
      onEdit: () => _edit(subject),
      onReplay: _still ? null : _replay,
      onPublish: () => unawaited(context.openPublish<void>(widget.invitationId!)),
      onUse: () => unawaited(_use(subject)),
    );
    return Stack(
      fit: StackFit.expand,
      children: [
        if (surface != null) KeyedSubtree(key: const ValueKey('page'), child: surface.build(context)),
        if (_still)
          _Cover(subject: subject, fault: _fault, room: bottom + _barGap + _barHeight + 12)
        else if (!_coverGone)
          IgnorePointer(
            ignoring: _ready,
            child: AnimatedOpacity(
              opacity: _ready ? 0 : 1,
              duration: still ? Duration.zero : const Duration(milliseconds: 420),
              curve: Curves.easeOut,
              onEnd: () => setState(() => _coverGone = _ready),
              child: _Waiting(subject: subject),
            ),
          ),
        // A soft shade under the buttons, so they read on a light page. It reads nothing.
        if (!_still)
          Positioned(
            left: 0,
            right: 0,
            bottom: 0,
            height: bottom + _barGap + _barHeight + 56,
            child: IgnorePointer(
              child: AnimatedBuilder(
                animation: _bar,
                builder: (context, _) => Opacity(
                  opacity: _bar.value.clamp(0, 1).toDouble(),
                  child: DecoratedBox(
                    decoration: BoxDecoration(
                      gradient: LinearGradient(
                        begin: Alignment.topCenter,
                        end: Alignment.bottomCenter,
                        colors: [deep.withValues(alpha: 0), deep.withValues(alpha: .62), deep.withValues(alpha: .9)],
                        stops: const [0, .55, 1],
                      ),
                    ),
                  ),
                ),
              ),
            ),
          ),
        Positioned(
          left: layout.gutter,
          right: layout.gutter,
          bottom: bottom + _barGap,
          child: AnimatedBuilder(
            animation: _bar,
            builder: (context, child) {
              final shown = _bar.target == 1;
              return Transform.translate(
                offset: Offset(0, (1 - _bar.value) * (_barHeight + bottom + _barGap + 24)),
                child: IgnorePointer(
                  ignoring: !shown,
                  child: ExcludeSemantics(excluding: !shown, child: child),
                ),
              );
            },
            child: Align(
              alignment: Alignment.bottomCenter,
              heightFactor: 1,
              child: ConstrainedBox(
                constraints: const BoxConstraints(maxWidth: 520),
                child: _Measured(
                  onHeight: (height) {
                    _barHeight = height;
                    if (mounted) setState(_tellRoom);
                  },
                  child: bar,
                ),
              ),
            ),
          ),
        ),
      ],
    );
  }
}

/// The way back, and a word when the people on the page are not the person's own.
class _TopRow extends StatelessWidget {
  const _TopRow({required this.onBack, required this.sample});
  final VoidCallback onBack;
  final bool sample;

  @override
  Widget build(BuildContext context) {
    final layout = OvLayout.of(context);
    return Align(
      alignment: Alignment.topLeft,
      child: Padding(
        padding: EdgeInsets.fromLTRB(layout.gutter, layout.topInset, layout.gutter, 0),
        child: Row(
          children: [
            _OverPage(
              child: GlassIconButton(
                icon: OvIcons.chevronLeft,
                label: 'Back',
                tone: GlassTone.smoked,
                onPressed: onBack,
              ),
            ),
            if (sample) ...[
              const SizedBox(width: 10),
              Flexible(
                child: _OverPage(
                  radius: 22,
                  child: MediaQuery.withClampedTextScaling(
                    maxScaleFactor: 1.5,
                    child: const GlassChip(label: 'Sample names', icon: OvIcons.userRound),
                  ),
                ),
              ),
            ],
          ],
        ),
      ),
    );
  }
}

/// Darkens what lies right behind a piece of glass. Over the page no glass may read the screen, so it cannot frost
/// what is behind it; this keeps light icons readable on a light page all the same.
class _OverPage extends StatelessWidget {
  const _OverPage({required this.child, this.radius = 999});
  final Widget child;
  final double radius;

  @override
  Widget build(BuildContext context) => DecoratedBox(
    decoration: BoxDecoration(
      color: GlassSettings.tierOf(context) == GlassTier.solid ? null : const Color(0x8F1B060B),
      borderRadius: BorderRadius.circular(radius),
    ),
    child: child,
  );
}

/// The three buttons at the lower edge. A design the account cannot put online gets the approved sentence in place
/// of the button that would go on, and nothing more.
class _Bar extends StatelessWidget {
  const _Bar({
    required this.subject,
    required this.forInvitation,
    required this.busy,
    required this.onEdit,
    required this.onReplay,
    required this.onPublish,
    required this.onUse,
  });

  final PreviewSubject subject;
  final bool forInvitation;
  final bool busy;
  final VoidCallback onEdit;

  /// null when there is no entrance to play.
  final VoidCallback? onReplay;
  final VoidCallback onPublish;
  final VoidCallback onUse;

  @override
  Widget build(BuildContext context) {
    final round = [
      _OverPage(
        child: GlassIconButton(
          icon: OvIcons.pencil,
          label: forInvitation ? 'Edit' : 'Edit your details',
          tone: GlassTone.smoked,
          size: 60,
          iconSize: 21,
          onPressed: onEdit,
        ),
      ),
      if (onReplay != null)
        _OverPage(
          child: GlassIconButton(
            icon: OvIcons.rotateCcw,
            label: 'Play the entrance again',
            tone: GlassTone.smoked,
            size: 60,
            iconSize: 21,
            onPressed: onReplay,
          ),
        ),
    ];
    if (!subject.unlocked) {
      return Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.stretch,
        spacing: 10,
        children: [
          _OverPage(
            radius: 28,
            child: GlassSurface(
              shape: const GlassShape(28),
              padding: const EdgeInsets.fromLTRB(16, 14, 16, 14),
              // Where designs that are not unlocked are never listed, nothing is said about what unlocks them.
              child: showLockedTemplates() ? const LockedNote() : Text(AppFailure.proRequired.message, style: OvType.body),
            ),
          ),
          Row(spacing: 10, children: round),
        ],
      );
    }
    return Row(
      spacing: 10,
      children: [
        ...round,
        Expanded(
          child: forInvitation
              ? GlassButton(label: 'Publish', icon: OvIcons.send, height: 60, onPressed: onPublish)
              : GlassButton(label: 'Use this design', icon: OvIcons.check, height: 60, busy: busy, onPressed: onUse),
        ),
      ],
    );
  }
}

/// What is there before the page has drawn itself: the light of the design, and a ring.
class _Waiting extends ConsumerWidget {
  const _Waiting({required this.subject});
  final PreviewSubject subject;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final blur = subject.template.blurImage(ref.watch(backendProvider).templates);
    return ColoredBox(
      color: OvColors.ground,
      child: Stack(
        fit: StackFit.expand,
        children: [
          if (blur != null)
            Opacity(
              opacity: .55,
              child: Image(
                image: blur,
                fit: BoxFit.cover,
                filterQuality: FilterQuality.medium,
                excludeFromSemantics: true,
                errorBuilder: (_, _, _) => const SizedBox.shrink(),
              ),
            ),
          const LoadingView(label: 'Opening your page'),
        ],
      ),
    );
  }
}

/// Stands in for the page on a phone that cannot show it: the cover, and one line that says why.
class _Cover extends StatelessWidget {
  const _Cover({required this.subject, required this.fault, required this.room});
  final PreviewSubject subject;
  final PageFault? fault;

  /// Kept free at the lower edge for the buttons.
  final double room;

  static String _words(PageFault? fault) => switch (fault) {
    PageFault.tooOld =>
      'This is the cover of your page. To see it move, update "Android System WebView" in the Play Store.',
    _ => 'This is the cover of your page. The moving preview could not be opened on this phone.',
  };

  @override
  Widget build(BuildContext context) {
    final layout = OvLayout.of(context);
    final note = ConstrainedBox(
      constraints: const BoxConstraints(maxWidth: 420),
      child: StateNote(icon: OvIcons.info, message: _words(fault)),
    );
    final cover = LayoutBuilder(
      builder: (context, constraints) => constraints.maxHeight < 120
          ? const SizedBox.shrink()
          : Center(
              child: AspectRatio(
                aspectRatio: 390 / 560,
                child: DecoratedBox(
                  decoration: BoxDecoration(
                    borderRadius: BorderRadius.circular(36),
                    boxShadow: const [
                      BoxShadow(color: Color(0xCC0A0206), offset: Offset(0, 30), blurRadius: 50, spreadRadius: -24),
                    ],
                  ),
                  child: TemplatePoster(template: subject.template, details: subject.details, radius: 36),
                ),
              ),
            ),
    );
    final top = layout.topInset + 50 + 14;
    return Padding(
      padding: EdgeInsets.fromLTRB(layout.gutter + 8, top, layout.gutter + 8, room),
      child: layout.twoPanes
          ? Row(
              spacing: 24,
              children: [
                Expanded(child: cover),
                Expanded(child: SingleChildScrollView(child: note)),
              ],
            )
          : Column(
              children: [
                Expanded(child: cover),
                const SizedBox(height: 14),
                Flexible(child: SingleChildScrollView(child: note)),
              ],
            ),
    );
  }
}

/// Reports the height of its child whenever it changes.
class _Measured extends SingleChildRenderObjectWidget {
  const _Measured({required this.onHeight, required super.child});
  final ValueChanged<double> onHeight;

  @override
  RenderObject createRenderObject(BuildContext context) => _RenderMeasured(onHeight);

  @override
  void updateRenderObject(BuildContext context, _RenderMeasured renderObject) => renderObject.onHeight = onHeight;
}

class _RenderMeasured extends RenderProxyBox {
  _RenderMeasured(this.onHeight);
  ValueChanged<double> onHeight;
  double? _told;

  @override
  void performLayout() {
    super.performLayout();
    final height = size.height;
    if (height == _told) return;
    _told = height;
    // Not while the tree is being laid out.
    SchedulerBinding.instance.addPostFrameCallback((_) {
      if (attached) onHeight(height);
    });
  }
}
