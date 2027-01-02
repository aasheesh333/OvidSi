import 'dart:async';
import 'dart:math' as math;

import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../app/routes.dart';
import '../../core/core.dart' hide TemplateFonts;
import '../../data/data.dart';
import '../../shared/shared.dart';
import 'link_field.dart';
import 'live_view.dart';
import 'page_actions.dart';

/// Puts an invitation online, and shows its link when it is live.
///
/// Two faces. **Compose**: the cover of the page, its link with live checking, what is still missing, and one
/// button. That button asks the server, offers the one short ad when the server wants it, and fills like water while
/// the page is published. **Live**: the link in a drop of glass, with share, copy, open and a QR code.
///
/// The screen says a page is online only when the server said so: in the answer to publishing, or in the list of the
/// person's pages. Every failure says what happened to the page and what helps.
class PublishScreen extends ConsumerStatefulWidget {
  const PublishScreen({super.key, required this.invitationId});

  final String invitationId;

  @override
  ConsumerState<PublishScreen> createState() => _PublishScreenState();
}

enum _Face { compose, live }

class _PublishScreenState extends ConsumerState<PublishScreen> {
  /// Chosen here: by a publish that went through, or by the person. null follows what the server has.
  _Face? _chosen;

  /// The page went online in this visit.
  PublishedPage? _fresh;
  bool _celebrate = false;

  /// The link the server refused when publishing was tried, and what it said.
  ({String slug, String words})? _refused;

  /// Whether the run that is under way began with a page that was online already. Kept, so that the words on the
  /// sheet do not change under the button while it works.
  bool? _wasOnline;

  /// How full the button is, while it works.
  double? _level;
  Timer? _creep;

  String get _id => widget.invitationId;

  @override
  void dispose() {
    _creep?.cancel();
    super.dispose();
  }

  /// The button fills in steps, one for each thing that happens, and creeps on within a step so that it never
  /// stands still while something is going on.
  void _follow(DeployState state) {
    final from = _floorOf(state);
    final to = switch (state) {
      DeployChecking() => .3,
      DeployAd() => .5,
      DeployPublishing() => .86,
      DeployConfirming() => .95,
      _ => from,
    };
    _creep?.cancel();
    if (state is DeployIdle) _wasOnline = null;
    if (state case DeployFailed(:final failure)
        when failure.kind == FailureKind.slugTaken || failure.kind == FailureKind.slugInvalid) {
      _refused = (slug: _slug, words: failure.message);
    }
    if (from == null || to == null) return setState(() => _level = null);
    setState(() => _level = math.max(_level ?? 0, from));
    if (to > from && !reducedMotionOf(context)) {
      _creep = Timer.periodic(const Duration(milliseconds: 380), (_) {
        if (mounted) setState(() => _level = _level! + (to - _level!) * .14);
      });
    }
  }

  /// Where the button stands at the least in a state. A publish can be under way when the screen opens: an ad that
  /// was watched is carried through even when the screen was left.
  static double? _floorOf(DeployState state) => switch (state) {
    DeployChecking() => .1,
    DeployAd() => .34,
    DeployPublishing() => .56,
    DeployConfirming() => .86,
    DeployLive() => 1,
    _ => null,
  };

  String get _slug => ref.read(invitationEditorProvider(_id)).value?.invitation.slug ?? '';

  DeployController get _deploy => ref.read(deployProvider(_id).notifier);

  void _press(DeployState state) {
    FocusManager.instance.primaryFocus?.unfocus();
    if (state is! DeployOffer) _wasOnline = ref.read(liveSiteProvider(_id)) != null;
    unawaited(switch (state) {
      DeployOffer() => _deploy.watchAd(),
      DeployFailed() => _deploy.retry(),
      _ => _deploy.start(),
    });
  }

  void _arrive(PublishedPage page) => setState(() {
    _fresh = page;
    _celebrate = true;
    _chosen = _Face.live;
  });

  void _compose() {
    _deploy.cancel();
    setState(() {
      _celebrate = false;
      _chosen = _Face.compose;
    });
  }

  /// To the part of the form where something is missing. The studio lies below this screen and takes its section
  /// from the address.
  void _toStudio([String? section]) => GoRouter.of(context).go(AppRoutes.studio(_id, section: section));

  @override
  Widget build(BuildContext context) {
    ref.listen(deployProvider(_id), (_, next) => _follow(next));
    final editor = ref.watch(invitationEditorProvider(_id));
    final deploy = ref.watch(deployProvider(_id));
    final site = ref.watch(liveSiteProvider(_id));
    final edit = editor.value;
    final catalog = ref.watch(catalogProvider);
    final template = edit == null ? null : ref.watch(templateProvider(edit.invitation.templateId));

    final Widget body;
    if (edit == null) {
      body = editor.hasError
          ? StateView.failure(
              AppFailure.from(editor.error!),
              onRetry: () => ref.invalidate(invitationEditorProvider(_id)),
            )
          : const LoadingView(label: 'Opening');
    } else if (template == null && !catalog.hasValue) {
      body = catalog.hasError
          ? StateView.failure(AppFailure.from(catalog.error!), onRetry: () => ref.invalidate(catalogProvider))
          : const LoadingView(label: 'Opening');
    } else {
      final online = _fresh != null
          ? Uri.tryParse(_fresh!.url)
          : site == null
          ? null
          : Uri.tryParse(site.liveUrl);
      final behind = site != null && site.isBehind(edit.invitation);
      // While the button still fills and gathers, the screen waits for it.
      final settled = deploy is! DeployLive || _chosen == _Face.live;
      final face = online == null || !settled
          ? _Face.compose
          : _chosen ?? (site != null && !behind ? _Face.live : _Face.compose);
      body = AnimatedSwitcher(
        duration: reducedMotionOf(context) ? Duration.zero : const Duration(milliseconds: 520),
        // Each face brings its own springs; here the old one only makes way.
        transitionBuilder: (child, animation) => FadeTransition(
          opacity: CurvedAnimation(parent: animation, curve: const Interval(.45, 1, curve: Curves.easeOut)),
          child: child,
        ),
        child: face == _Face.live
            ? LiveView(
                key: const ValueKey(_Face.live),
                page: online!,
                details: edit.details,
                celebrate: _celebrate,
                onDone: context.showPages,
                // Right after publishing the list of pages may still hold the earlier one.
                onPublishChanges: behind && deploy is! DeployLive ? _compose : null,
              )
            : _Compose(
                key: const ValueKey(_Face.compose),
                invitationId: _id,
                edit: edit,
                template: template,
                deploy: deploy,
                level: _level ?? _floorOf(deploy),
                updates: _wasOnline ?? online != null,
                online: online,
                liveSlug: site?.slug,
                refusal: _refused != null && _refused!.slug == edit.invitation.slug ? _refused!.words : null,
                onSlug: (slug) => ref.read(invitationEditorProvider(_id).notifier).setSlug(slug),
                onPress: () => _press(deploy),
                onCancel: _deploy.cancel,
                onSettled: () {
                  if (deploy case DeployLive(:final page)) _arrive(page);
                },
                onSection: _toStudio,
                onSeeLive: online == null ? null : () => setState(() => _chosen = _Face.live),
                onPages: context.showPages,
              ),
      );
    }

    return ArtPage(
      label: 'Publish',
      template: template,
      resizeForKeyboard: true,
      child: Stack(
        fit: StackFit.expand,
        children: [
          body,
          Align(
            alignment: Alignment.topCenter,
            child: PageBar(closes: true, onBack: context.goBack),
          ),
        ],
      ),
    );
  }
}

/// The cover of the page above, and below it the sheet with the link and the one button.
class _Compose extends ConsumerWidget {
  const _Compose({
    super.key,
    required this.invitationId,
    required this.edit,
    required this.template,
    required this.deploy,
    required this.level,
    required this.updates,
    required this.online,
    required this.liveSlug,
    required this.refusal,
    required this.onSlug,
    required this.onPress,
    required this.onCancel,
    required this.onSettled,
    required this.onSection,
    required this.onSeeLive,
    required this.onPages,
  });

  final String invitationId;
  final InvitationEdit edit;

  /// null when the design was taken out of the gallery and cannot be found any more.
  final TemplateSpec? template;
  final DeployState deploy;
  final double? level;

  /// A page of this invitation is online already, and this would bring it up to date.
  final bool updates;

  /// Where the page is online now, if it is.
  final Uri? online;
  final String? liveSlug;
  final String? refusal;
  final ValueChanged<String> onSlug;
  final VoidCallback onPress;
  final VoidCallback onCancel;
  final VoidCallback onSettled;
  final ValueChanged<String?> onSection;
  final VoidCallback? onSeeLive;
  final VoidCallback onPages;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final layout = OvLayout.of(context);
    final design = template;
    final sheet = GlassSurface(
      shape: const GlassShape(42),
      child: const GlassShape(42).clipChild(
        SingleChildScrollView(
          padding: const EdgeInsets.fromLTRB(16, 24, 16, 16),
          child: AnimatedSize(
            duration: reducedMotionOf(context) ? Duration.zero : const Duration(milliseconds: 420),
            curve: SpringCurve.sheet,
            alignment: Alignment.topCenter,
            child: _content(context, ref),
          ),
        ),
      ),
    );
    final cover = design == null
        ? const SizedBox.shrink()
        : _Cover(template: design, details: edit.details, large: layout.window != OvWindow.phone);
    final top = layout.topInset + PageBar.height + 10;
    final bottom = MediaQuery.paddingOf(context).bottom + 10;
    if (layout.twoPanes) {
      return Padding(
        padding: EdgeInsets.fromLTRB(layout.gutter, top, layout.gutter, bottom),
        child: Row(
          children: [
            Expanded(child: cover),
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
            Expanded(child: cover),
            ConstrainedBox(
              constraints: BoxConstraints(maxHeight: box.maxHeight, maxWidth: 560),
              child: Entrance(index: 1, child: sheet),
            ),
          ],
        ),
      ),
    );
  }

  Widget _content(BuildContext context, WidgetRef ref) {
    final invitation = edit.invitation;
    final design = template;
    final state = deploy;
    final failure = state is DeployFailed ? state.failure : null;

    if (design == null || failure?.kind == FailureKind.designGone) {
      return _Stop(
        icon: OvIcons.search,
        words: 'This design is no longer available. Please choose another.',
        action: 'Back to your invitation',
        onAction: () => onSection(null),
      );
    }
    final unlocked = ref.watch(unlockedProvider((templateId: invitation.templateId, invitationId: invitationId)));
    if (!unlocked || failure?.kind == FailureKind.proRequired) {
      // All the app says about a design that is not unlocked.
      return Padding(
        padding: const EdgeInsets.fromLTRB(6, 0, 6, 8),
        child: showLockedTemplates() ? const LockedNote() : Text(AppFailure.proRequired.message, style: OvType.body),
      );
    }

    final plan = edit.planFor(design);
    final link = plan.specOf(DetailField.slug);
    final missing = [
      for (final problem in edit.problems(template: design))
        if (problem.blocks && problem.field != DetailField.slug) problem,
    ];
    final check = slugProblem(invitation.slug) == null
        ? ref.watch(slugStatusProvider((slug: invitation.slug, invitationId: invitationId)))
        : null;
    final linkRefused = refusal != null || (check?.hasValue ?? false) && !check!.requireValue.available;
    final working = level != null && state is! DeployLive;
    final offer = state is DeployOffer ? state : null;
    final pro = hasPro(
      template: design,
      catalog: ref.watch(catalogProvider).requireValue,
      account: ref.watch(accountProvider).value,
      invitation: invitation,
    );

    // The title stays through a whole run; the line under it says where the run stands.
    final title = updates ? 'Publish your changes' : 'Put your page online';
    final words = switch (state) {
      DeployOffer(closedEarly: true) =>
        'The ad was closed before its end, so nothing was published. Watch it to the end and your page goes live.',
      DeployOffer() || DeployAd() => 'Watch one short ad and your page goes live.',
      DeployPublishing() || DeployConfirming() || DeployLive() => 'Your page is going online.',
      _ when updates => 'Guests see the page as it was until you do.',
      _ when pro => 'Choose the link your guests will open.',
      _ => 'Choose the link your guests will open. Free pages carry a small OvidSi signature.',
    };
    final canGoOn = !failureStops(failure);
    final label = switch (state) {
      DeployOffer() => 'Watch the ad and publish',
      DeployFailed(:final failure) when failure.kind == FailureKind.adUnconfirmed => 'Check again',
      DeployFailed(:final failure) when failure.canRetry => 'Try again',
      // The link and the button keep their words while the check draws itself.
      _ when updates => 'Publish changes',
      _ => 'Publish',
    };
    final blocked = missing.isNotEmpty || slugProblem(invitation.slug) != null || linkRefused;

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      mainAxisSize: MainAxisSize.min,
      children: [
        Padding(
          padding: const EdgeInsets.fromLTRB(6, 0, 6, 4),
          child: AnimatedSwitcher(
            duration: reducedMotionOf(context) ? Duration.zero : const Duration(milliseconds: 260),
            layoutBuilder: (current, previous) =>
                Stack(alignment: Alignment.topLeft, children: [...previous, ?current]),
            child: Column(
              key: ValueKey(words),
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                OvHeading(title, style: OvType.title),
                const SizedBox(height: 8),
                Semantics(liveRegion: offer != null, child: Text(words, style: OvType.body)),
              ],
            ),
          ),
        ),
        const SizedBox(height: 12),
        if (link != null)
          LinkField(
            invitationId: invitationId,
            spec: link,
            help: plan.section(PlanSection.link).help,
            slug: invitation.slug,
            idea: suggestSlug(edit.details),
            liveSlug: liveSlug,
            refusal: refusal,
            enabled: !working && offer == null && state is! DeployLive,
            onChanged: onSlug,
          ),
        if (missing.isNotEmpty) ...[
          const SizedBox(height: 14),
          _Missing(plan: plan, problems: missing, onSection: onSection),
        ],
        if (failure != null && failureNote(failure) != null) ...[
          const SizedBox(height: 12),
          StateNote(
            icon: failureNote(failure)!,
            message: failure.message,
            action: switch (failure.kind) {
              FailureKind.tooManyPages => 'My pages',
              FailureKind.detailsInvalid => 'Edit',
              _ => null,
            },
            onAction: switch (failure.kind) {
              FailureKind.tooManyPages => onPages,
              FailureKind.detailsInvalid => () => onSection(null),
              _ => null,
            },
          ),
        ],
        if (state is DeployConfirming) ...[
          const SizedBox(height: 12),
          const StateNote(icon: OvIcons.timer, message: 'Your ad is being confirmed. This can take a minute.'),
        ],
        if (canGoOn) ...[
          const SizedBox(height: 14),
          LiquidFillButton(
            label: label,
            icon: offer != null ? OvIcons.play : OvIcons.send,
            progress: level,
            workingLabel: switch (state) {
              DeployAd() => 'Opening the ad',
              DeployPublishing() => 'Publishing your page',
              DeployConfirming() => 'Confirming your ad',
              _ => 'Checking your page',
            },
            done: state is DeployLive,
            doneLabel: 'Your page is live',
            onSettled: onSettled,
            onPressed: blocked ? null : onPress,
          ),
        ],
        if (offer != null)
          Padding(
            padding: const EdgeInsets.only(top: 6),
            child: Center(child: GlassButton.quiet(label: 'Not now', onPressed: onCancel)),
          )
        else if (onSeeLive != null && !working && state is! DeployLive)
          Padding(
            padding: const EdgeInsets.only(top: 12),
            child: Center(
              child: GlassChip(
                label: '${spokenLink(online!)} is online',
                dot: OvColors.live,
                onPressed: onSeeLive,
              ),
            ),
          ),
      ],
    );
  }
}

/// Whether [failure] ends publishing for now, so that no button to go on is offered.
bool failureStops(AppFailure? failure) =>
    failure != null && const {FailureKind.tooManyPages, FailureKind.updateApp}.contains(failure.kind);

/// The icon of the line that tells a failure, or null when something else on the screen tells it: a link that was
/// refused is told at the link.
OvIconData? failureNote(AppFailure failure) => switch (failure.kind) {
  FailureKind.slugTaken || FailureKind.slugInvalid => null,
  FailureKind.offline => OvIcons.wifiOff,
  FailureKind.dailyLimit || FailureKind.rateLimited || FailureKind.busy || FailureKind.adLimit => OvIcons.moon,
  FailureKind.timeout || FailureKind.adUnconfirmed || FailureKind.expired => OvIcons.timer,
  _ => OvIcons.circleAlert,
};

/// The cover of the page, leaning a little, as large as the room above the sheet allows.
class _Cover extends StatelessWidget {
  const _Cover({required this.template, required this.details, required this.large});
  final TemplateSpec template;
  final Details details;
  final bool large;

  @override
  Widget build(BuildContext context) => LayoutBuilder(
    builder: (context, box) {
      final height = math.min(large ? 430.0 : 322.0, box.maxHeight - 34);
      if (height < 120) return const SizedBox.shrink();
      return Center(
        child: Entrance(
          child: Transform.rotate(
            angle: -3 * math.pi / 180,
            child: SizedBox(
              height: height,
              width: math.min(height * 240 / 322, box.maxWidth - 40),
              child: DecoratedBox(
                decoration: BoxDecoration(
                  borderRadius: BorderRadius.circular(36),
                  boxShadow: const [
                    BoxShadow(color: Color(0xCC0A0206), offset: Offset(0, 34), blurRadius: 56, spreadRadius: -26),
                  ],
                ),
                child: DecoratedBox(
                  position: DecorationPosition.foreground,
                  decoration: ShapeDecoration(
                    shape: RoundedSuperellipseBorder(
                      borderRadius: BorderRadius.circular(36),
                      side: const BorderSide(color: Color(0x59FFECD2)),
                    ),
                  ),
                  child: ExcludeSemantics(
                    child: TemplatePoster(template: template, details: details, radius: 36),
                  ),
                ),
              ),
            ),
          ),
        ),
      );
    },
  );
}

/// What the form still needs before the page can go online. Each line leads to its place in the form.
class _Missing extends StatelessWidget {
  const _Missing({required this.plan, required this.problems, required this.onSection});
  final FieldPlan plan;
  final List<DetailProblem> problems;
  final ValueChanged<String?> onSection;

  SectionSpec? _sectionOf(DetailField field) {
    for (final section in plan.sections) {
      if (section.fields.any((spec) => spec.field == field)) return section;
    }
    return null;
  }

  @override
  Widget build(BuildContext context) => Column(
    crossAxisAlignment: CrossAxisAlignment.stretch,
    mainAxisSize: MainAxisSize.min,
    children: [
      Padding(
        padding: const EdgeInsets.fromLTRB(8, 0, 8, 8),
        child: Semantics(header: true, child: Text('Still missing', style: OvType.label)),
      ),
      GlassSurface(
        tone: GlassTone.well,
        shape: const GlassShape(24),
        padding: const EdgeInsets.symmetric(vertical: 4),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            for (final problem in problems.take(4))
              () {
                final section = _sectionOf(problem.field);
                final where = [
                  ?section?.title,
                  if (problem.eventIndex case final index?) 'number ${index + 1}',
                ].join(', ');
                return GlassPressable(
                  semanticLabel: '${problem.message} $where. Opens the form.',
                  shape: const GlassShape(20),
                  onPressed: () => onSection(section?.section.name),
                  child: ConstrainedBox(
                    constraints: const BoxConstraints(minHeight: 52),
                    child: Padding(
                      padding: const EdgeInsets.fromLTRB(14, 8, 10, 8),
                      child: Row(
                        children: [
                          const OvIcon(OvIcons.circleAlert, size: 18, weight: 1.9, color: OvColors.gold),
                          const SizedBox(width: 12),
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              mainAxisSize: MainAxisSize.min,
                              children: [
                                Text(problem.message, style: OvType.cardTitle),
                                if (where.isNotEmpty) Text(where, style: OvType.caption),
                              ],
                            ),
                          ),
                          const OvIcon(OvIcons.chevronRight, size: 18, color: OvColors.inkMuted),
                        ],
                      ),
                    ),
                  ),
                );
              }(),
            if (problems.length > 4)
              Padding(
                padding: const EdgeInsets.fromLTRB(14, 6, 14, 10),
                child: Align(
                  alignment: Alignment.centerLeft,
                  child: Text('And ${problems.length - 4} more in the form.', style: OvType.caption),
                ),
              ),
          ],
        ),
      ),
    ],
  );
}

/// One line and one way out, for a page that cannot be published as it is.
class _Stop extends StatelessWidget {
  const _Stop({required this.icon, required this.words, required this.action, required this.onAction});
  final OvIconData icon;
  final String words;
  final String action;
  final VoidCallback onAction;

  @override
  Widget build(BuildContext context) => Column(
    crossAxisAlignment: CrossAxisAlignment.stretch,
    mainAxisSize: MainAxisSize.min,
    children: [
      Semantics(
        liveRegion: true,
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Padding(
              padding: const EdgeInsets.fromLTRB(6, 2, 10, 0),
              child: OvIcon(icon, size: 18, weight: 2, color: OvColors.gold),
            ),
            Expanded(child: Text(words, style: OvType.body)),
          ],
        ),
      ),
      const SizedBox(height: 16),
      GlassButton.secondary(label: action, onPressed: onAction),
    ],
  );
}
