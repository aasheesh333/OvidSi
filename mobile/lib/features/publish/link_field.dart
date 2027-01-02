import 'package:flutter/services.dart';
import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/core.dart' hide TemplateFonts;
import '../../data/data.dart';

/// What is known about the link in the field.
enum LinkMood {
  /// Nothing to check yet: the field is empty or the link too short.
  hint,
  checking,

  /// Nobody has it.
  free,

  /// The page of this invitation is online there already.
  own,

  /// Free, and the live page would move there.
  moves,

  /// It cannot be used. The only mood that stops publishing.
  refused,

  /// The server could not be asked. It decides again when the page is published.
  unknown,
}

@immutable
class LinkAnswer {
  const LinkAnswer(this.mood, this.words, [this.ideas = const []]);

  final LinkMood mood;
  final String words;

  /// Links to offer instead.
  final List<String> ideas;

  /// Puts what the server and the phone know about [slug] into one line of words.
  ///
  /// [refusal] is what the server said about this very link when publishing was tried, [liveSlug] the link of the
  /// page that is online now, and [check] the answer of `slugStatusProvider`, or null when it was not asked.
  factory LinkAnswer.of({
    required String slug,
    required String help,
    required String idea,
    required String domain,
    String? liveSlug,
    String? refusal,
    AsyncValue<SlugStatus>? check,
  }) {
    if (refusal != null) return LinkAnswer(LinkMood.refused, refusal, check?.value?.suggestions ?? const []);
    if (slugProblem(slug) case final problem?) {
      return LinkAnswer(LinkMood.hint, slug.isEmpty ? help : problem, [if (slug.isEmpty && idea.isNotEmpty) idea]);
    }
    if (check == null) return const LinkAnswer(LinkMood.checking, 'Checking this link');
    if (check.hasValue) {
      final status = check.requireValue;
      if (!status.available) return LinkAnswer(LinkMood.refused, slugMessage(status), status.suggestions);
      if (liveSlug == slug) return const LinkAnswer(LinkMood.own, 'Your page is online at this link.');
      if (liveSlug != null) {
        return LinkAnswer(
          LinkMood.moves,
          'This link is free. Your page moves here, and $liveSlug.$domain stops working.',
        );
      }
      return const LinkAnswer(LinkMood.free, 'This link is free.');
    }
    if (!check.hasError) return const LinkAnswer(LinkMood.checking, 'Checking this link');
    final failure = AppFailure.from(check.error!);
    return switch (failure.kind) {
      FailureKind.slugInvalid => LinkAnswer(LinkMood.refused, failure.message),
      FailureKind.offline => const LinkAnswer(
        LinkMood.unknown,
        'You are offline, so this link is not checked yet. It is checked when you publish.',
      ),
      _ => const LinkAnswer(LinkMood.unknown, 'This link could not be checked now. It is checked when you publish.'),
    };
  }
}

/// The link of the page, checked while it is typed, with links to take instead when it is not free. The field comes
/// from the form plan like every other: [spec] is its entry there.
class LinkField extends ConsumerStatefulWidget {
  const LinkField({
    super.key,
    required this.invitationId,
    required this.spec,
    required this.help,
    required this.slug,
    required this.idea,
    required this.onChanged,
    this.liveSlug,
    this.refusal,
    this.enabled = true,
  });

  final String invitationId;
  final FieldSpec spec;

  /// Shown while there is nothing to say about the link itself.
  final String help;
  final String slug;

  /// A link made from the names, offered while the field is empty. '' when there is none.
  final String idea;
  final ValueChanged<String> onChanged;
  final String? liveSlug;
  final String? refusal;
  final bool enabled;

  @override
  ConsumerState<LinkField> createState() => _LinkFieldState();
}

class _LinkFieldState extends ConsumerState<LinkField> {
  late final _text = TextEditingController(text: widget.slug);

  @override
  void didUpdateWidget(LinkField old) {
    super.didUpdateWidget(old);
    // Changed elsewhere: by a suggestion, or by the names while the link still follows them.
    if (widget.slug != _text.text) {
      _text.value = TextEditingValue(
        text: widget.slug,
        selection: TextSelection.collapsed(offset: widget.slug.length),
      );
    }
  }

  @override
  void dispose() {
    _text.dispose();
    super.dispose();
  }

  void _take(String slug) {
    Haptics.select();
    widget.onChanged(slug);
  }

  @override
  Widget build(BuildContext context) {
    final slug = widget.slug;
    final query = (slug: slug, invitationId: widget.invitationId);
    final asks = slugProblem(slug) == null;
    final domain = ref.watch(envProvider).siteDomain;
    final answer = LinkAnswer.of(
      slug: slug,
      help: widget.help,
      idea: widget.idea,
      domain: domain,
      liveSlug: widget.liveSlug,
      refusal: widget.refusal,
      check: asks ? ref.watch(slugStatusProvider(query)) : null,
    );
    final refused = answer.mood == LinkMood.refused;
    final still = reducedMotionOf(context);
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      mainAxisSize: MainAxisSize.min,
      children: [
        GlassField(
          label: widget.spec.label,
          hint: widget.spec.hint,
          controller: _text,
          icon: OvIcons.globe,
          suffix: '.$domain',
          error: refused ? answer.words : null,
          enabled: widget.enabled,
          maxLength: maxSlugLength,
          autocorrect: false,
          keyboardType: TextInputType.url,
          textInputAction: TextInputAction.done,
          textCapitalization: TextCapitalization.none,
          inputFormatters: const [SlugFormatter()],
          onChanged: widget.onChanged,
          trailing: switch (answer.mood) {
            LinkMood.checking => const Padding(
              padding: EdgeInsets.only(right: 10),
              child: GlassProgressRing(size: 20, label: 'Checking this link'),
            ),
            LinkMood.free || LinkMood.own || LinkMood.moves => const Padding(
              padding: EdgeInsets.only(right: 10),
              child: OvIcon(OvIcons.check, size: 20, weight: 2.4, color: OvColors.success),
            ),
            _ => null,
          },
        ),
        // The field says a refusal itself, in red. Everything else stands here.
        AnimatedSize(
          duration: still ? Duration.zero : const Duration(milliseconds: 260),
          curve: Curves.easeOutCubic,
          alignment: Alignment.topCenter,
          child: refused
              ? const SizedBox(width: double.infinity)
              : Padding(
                  padding: const EdgeInsets.fromLTRB(16, 6, 16, 2),
                  child: Semantics(
                    liveRegion: answer.mood != LinkMood.hint && answer.mood != LinkMood.checking,
                    child: Text(
                      answer.words,
                      key: ValueKey(answer.words),
                      style: OvType.caption.copyWith(
                        color: answer.mood == LinkMood.free || answer.mood == LinkMood.own
                            ? OvColors.success
                            : OvColors.inkMuted,
                      ),
                    ),
                  ),
                ),
        ),
        if (answer.ideas.isNotEmpty && widget.enabled)
          Padding(
            padding: const EdgeInsets.fromLTRB(4, 8, 4, 0),
            child: Semantics(
              container: true,
              label: 'Links you can take',
              child: Wrap(
                spacing: 8,
                runSpacing: 8,
                children: [
                  for (final idea in answer.ideas.take(3)) GlassChip(label: idea, onPressed: () => _take(idea)),
                ],
              ),
            ),
          ),
        if (answer.mood == LinkMood.unknown && widget.enabled)
          Align(
            alignment: Alignment.centerLeft,
            child: GlassButton.quiet(
              label: 'Check again',
              icon: OvIcons.refreshCw,
              color: OvColors.goldStrong,
              onPressed: () => ref.invalidate(slugStatusProvider(query)),
            ),
          ),
      ],
    );
  }
}

/// Keeps what is typed a link: small letters, numbers and single dashes, as long as a link may be.
class SlugFormatter extends TextInputFormatter {
  const SlugFormatter();

  static String clean(String typed) {
    final link = typed.toLowerCase().replaceAll(RegExp('[^a-z0-9]+'), '-').replaceFirst(RegExp('^-+'), '');
    return link.length <= maxSlugLength ? link : link.substring(0, maxSlugLength);
  }

  @override
  TextEditingValue formatEditUpdate(TextEditingValue old, TextEditingValue now) {
    final text = clean(now.text);
    if (text == now.text) return now;
    // The place in the text stays where it was, counted from the end.
    final fromEnd = now.text.length - now.selection.extentOffset.clamp(0, now.text.length);
    return TextEditingValue(
      text: text,
      selection: TextSelection.collapsed(offset: (text.length - fromEnd).clamp(0, text.length)),
    );
  }
}
