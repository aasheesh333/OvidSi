import 'dart:async';

import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../core/core.dart';
import '../data/data.dart' show AppFailure, FailureKind;

/// What a screen shows when it has nothing else to show: nothing there yet, an error, no connection, or the limit of
/// the day. An icon in a drop of glass, a few kind words, and the one thing that helps.
class StateView extends StatelessWidget {
  const StateView({
    super.key,
    required this.icon,
    required this.title,
    this.message,
    this.action,
    this.onAction,
    this.actionIcon,
    this.second,
    this.onSecond,
    this.compact = false,
  }) : _problem = false;

  /// Says what went wrong and offers [onRetry] when trying again can help.
  StateView.failure(
    AppFailure failure, {
    super.key,
    VoidCallback? onRetry,
    this.second,
    this.onSecond,
    this.compact = false,
  }) : icon = switch (failure.kind) {
         FailureKind.offline => OvIcons.wifiOff,
         FailureKind.timeout => OvIcons.loaderCircle,
         FailureKind.dailyLimit || FailureKind.rateLimited || FailureKind.busy => OvIcons.moon,
         FailureKind.signedOut || FailureKind.needsRecentSignIn => OvIcons.lock,
         FailureKind.notFound || FailureKind.designGone => OvIcons.search,
         _ => OvIcons.circleAlert,
       },
       title = switch (failure.kind) {
         FailureKind.offline => 'You are offline',
         FailureKind.timeout => 'This takes longer than usual',
         FailureKind.dailyLimit => 'A very busy day',
         FailureKind.rateLimited || FailureKind.busy => 'One moment, please',
         FailureKind.signedOut || FailureKind.needsRecentSignIn => 'Please sign in',
         FailureKind.notFound || FailureKind.designGone => 'Nothing here any more',
         _ => 'That did not work',
       },
       // The title has said it already.
       message = failure.kind == FailureKind.offline
           ? failure.message.replaceFirst('You are offline. ', '')
           : failure.message,
       action = failure.canRetry && onRetry != null ? 'Try again' : null,
       onAction = failure.canRetry ? onRetry : null,
       actionIcon = OvIcons.refreshCw,
       _problem = true;

  final OvIconData icon;
  final String title;
  final String? message;

  final String? action;
  final VoidCallback? onAction;
  final OvIconData? actionIcon;

  /// A quiet second way out, below the main one.
  final String? second;
  final VoidCallback? onSecond;

  /// For a part of a screen instead of the whole: smaller, and not centred in the height.
  final bool compact;
  final bool _problem;

  @override
  Widget build(BuildContext context) {
    final drop = compact ? 64.0 : 92.0;
    final body = Semantics(
      container: true,
      liveRegion: _problem,
      child: ConstrainedBox(
        constraints: const BoxConstraints(maxWidth: 360),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            ExcludeSemantics(
              child: GlassSurface(
                tone: GlassTone.clear,
                shape: GlassShape.pill,
                gloss: !compact,
                child: SizedBox.square(
                  dimension: drop,
                  child: Center(
                    child: OvIcon(icon, size: drop * .38, weight: 1.6, color: OvColors.gold),
                  ),
                ),
              ),
            ),
            SizedBox(height: compact ? 14 : 22),
            OvHeading(title, align: TextAlign.center),
            if (message != null)
              Padding(
                padding: const EdgeInsets.only(top: 8),
                child: Text(message!, textAlign: TextAlign.center, style: OvType.body),
              ),
            if (action != null)
              Padding(
                padding: EdgeInsets.only(top: compact ? 16 : 24),
                child: _problem
                    ? GlassButton.secondary(label: action!, icon: actionIcon, expand: false, onPressed: onAction)
                    : GlassButton(label: action!, icon: actionIcon, expand: false, onPressed: onAction),
              ),
            if (second != null)
              Padding(
                padding: const EdgeInsets.only(top: 6),
                child: GlassButton.quiet(label: second!, onPressed: onSecond),
              ),
          ],
        ),
      ),
    );
    if (compact) {
      return Padding(
        padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 24),
        child: Center(heightFactor: 1, child: body),
      );
    }
    final padding = MediaQuery.paddingOf(context);
    return LayoutBuilder(
      builder: (context, constraints) {
        final inset = EdgeInsets.fromLTRB(28, padding.top + 24, 28, padding.bottom + 24);
        final content = Padding(
          padding: inset,
          child: Center(child: body),
        );
        if (!constraints.hasBoundedHeight) return content;
        // Scrolls when large text needs more room than there is.
        return SingleChildScrollView(
          child: ConstrainedBox(
            constraints: BoxConstraints(minHeight: constraints.maxHeight),
            child: content,
          ),
        );
      },
    );
  }
}

/// Stands where a part of a screen failed to build, in the builds people use, instead of a grey box. It leans on
/// nothing above it, because whatever is above may be what failed. main() makes it the `ErrorWidget.builder`.
class BrokenPart extends StatelessWidget {
  const BrokenPart({super.key});

  @override
  Widget build(BuildContext context) => Directionality(
    textDirection: TextDirection.ltr,
    child: Center(
      child: Padding(
        padding: const EdgeInsets.all(20),
        child: Text(
          'This part could not be shown. Please go back and try again.',
          textAlign: TextAlign.center,
          style: OvType.body,
        ),
      ),
    ),
  );
}

/// One quiet line for a screen that still shows what this phone has, but could not get the latest: offline, the
/// limit of the day, a server that is busy. Put it above the content; [StateView.failure] is for a screen that has
/// nothing to show.
class StateNote extends StatelessWidget {
  const StateNote({super.key, required this.icon, required this.message, this.action, this.onAction})
    : assert(action == null || onAction != null, 'An action needs something to do.');

  /// What the phone still shows may be old. Offers [onRetry] when trying again can help.
  StateNote.failure(AppFailure failure, {super.key, VoidCallback? onRetry})
    : icon = switch (failure.kind) {
        FailureKind.offline => OvIcons.wifiOff,
        FailureKind.dailyLimit || FailureKind.rateLimited || FailureKind.busy => OvIcons.moon,
        _ => OvIcons.circleAlert,
      },
      message = switch (failure.kind) {
        FailureKind.offline => 'You are offline. This is what your phone has.',
        FailureKind.dailyLimit => 'A very busy day. This is what your phone has until tomorrow.',
        _ => 'This could not be refreshed. It is what your phone has.',
      },
      action = failure.canRetry && onRetry != null ? 'Try again' : null,
      onAction = failure.canRetry ? onRetry : null;

  /// The failure of a stream that still has something to show, or null. Use it as
  /// `if (StateNote.staleOf(pages) case final failure?) StateNote.failure(failure, onRetry: ...)`.
  static AppFailure? staleOf(AsyncValue<Object?> value) =>
      value.hasValue && value.hasError ? AppFailure.from(value.error!) : null;

  final OvIconData icon;
  final String message;
  final String? action;
  final VoidCallback? onAction;

  @override
  Widget build(BuildContext context) => Semantics(
    container: true,
    liveRegion: true,
    child: GlassSurface(
      tone: GlassTone.well,
      shape: const GlassShape(22),
      padding: const EdgeInsets.fromLTRB(14, 6, 6, 6),
      child: ConstrainedBox(
        constraints: const BoxConstraints(minHeight: 48),
        child: Row(
          children: [
            OvIcon(icon, size: 18, weight: 1.9, color: OvColors.gold),
            const SizedBox(width: 10),
            Expanded(
              child: Padding(
                padding: const EdgeInsets.symmetric(vertical: 6),
                child: Text(message, style: OvType.caption.copyWith(color: OvColors.inkSoft)),
              ),
            ),
            if (action != null) GlassButton.quiet(label: action!, color: OvColors.goldStrong, onPressed: onAction),
          ],
        ),
      ),
    ),
  );
}

/// A turning ring in the middle, for the moment before a screen knows what to show and a [Skeleton] of the content
/// would say nothing. It waits a moment before it appears: most things are there sooner, and nothing should flash.
class LoadingView extends StatefulWidget {
  const LoadingView({super.key, this.label = 'Loading'});

  /// Read out by a screen reader.
  final String label;

  @override
  State<LoadingView> createState() => _LoadingViewState();
}

class _LoadingViewState extends State<LoadingView> {
  bool _shown = false;
  Timer? _wait;

  @override
  void initState() {
    super.initState();
    _wait = Timer(const Duration(milliseconds: 320), () => setState(() => _shown = true));
  }

  @override
  void dispose() {
    _wait?.cancel();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => Center(
    child: AnimatedOpacity(
      opacity: _shown ? 1 : 0,
      // A screen reader says it at once.
      alwaysIncludeSemantics: true,
      duration: reducedMotionOf(context) ? Duration.zero : const Duration(milliseconds: 260),
      child: GlassProgressRing(label: widget.label),
    ),
  );
}

/// Shows a stream of the data layer in all its states. Once there is something to show it stays, also when a later
/// update fails: what people have on the screen is never taken away from them.
class AsyncView<T> extends StatelessWidget {
  const AsyncView({
    super.key,
    required this.value,
    required this.loading,
    required this.onRetry,
    required this.builder,
    this.compact = false,
  });

  final AsyncValue<T> value;

  /// The same layout as the content, made of [Skeleton]s, so that nothing jumps when the content arrives.
  final Widget loading;

  /// Usually `() => ref.invalidate(theProvider)`.
  final VoidCallback onRetry;
  final Widget Function(BuildContext context, T data) builder;
  final bool compact;

  @override
  Widget build(BuildContext context) => switch (value) {
    AsyncValue(hasValue: true, :final value) => builder(context, value as T),
    AsyncError(:final error) => StateView.failure(AppFailure.from(error), onRetry: onRetry, compact: compact),
    _ => loading,
  };
}
