import 'dart:async';

import 'package:flutter/widgets.dart';

import '../../../core/core.dart' hide TemplateFonts;
import '../../../data/data.dart' hide TemplateFonts;
import '../../../shared/shared.dart';
import 'form_binding.dart';
import 'form_plan.dart';
import 'section_view.dart';
import 'sheets.dart';
import 'studio_frame.dart';

/// A form on the screen: the plan, the details as they are now, and what to do with a change. It keeps what only
/// the screen knows (the section in view, where the cursor is, which fields were visited) and hands everything else
/// through. The invitation and the fill-once details are both shown by it.
class FormStage extends StatefulWidget {
  const FormStage({
    super.key,
    required this.restorationId,
    required this.label,
    required this.title,
    required this.subtitle,
    required this.save,
    required this.onSaveAgain,
    required this.plan,
    required this.details,
    required this.change,
    required this.problems,
    this.template,
    this.link,
    this.photos,
    this.note,
    this.startSection,
    this.onDesign,
    this.secondLabel,
    this.onSecond,
    required this.lastLabel,
    required this.lastIcon,
    required this.onLast,
    required this.doneWords,
    this.goOnFromList = true,
  });

  /// Under which the section in view is kept while Android has the app closed.
  final String restorationId;
  final String label, title;

  /// Under the title while there is nothing to say about saving.
  final String subtitle;
  final SaveStatus save;
  final VoidCallback onSaveAgain;

  final FormPlan plan;
  final Details details;
  final void Function(Details Function(Details details) update) change;

  /// What the data layer finds wrong with the details.
  final List<DetailProblem> problems;
  final TemplateSpec? template;
  final LinkHands? link;
  final PhotoHands? photos;

  /// A line above the fields.
  final Widget? note;

  /// The name of the section to open at, from the address of the screen.
  final String? startSection;
  final VoidCallback? onDesign;
  final String? secondLabel;
  final VoidCallback? onSecond;

  /// The step after the form. It is taken only when nothing needed is missing; until then the button leads to what
  /// is missing.
  final String lastLabel;
  final OvIconData lastIcon;
  final Future<void> Function() onLast;

  /// What the list of missing things says when there are none.
  final String doneWords;

  /// Offers the step after the form in that list too.
  final bool goOnFromList;

  @override
  State<FormStage> createState() => FormStageState();
}

class FormStageState extends State<FormStage> with RestorationMixin {
  final _section = RestorableIntN(null);
  final _hands = FormHands();
  bool _busy = false;

  @override
  String get restorationId => widget.restorationId;

  @override
  void restoreState(RestorationBucket? oldBucket, bool initialRestore) => registerForRestoration(_section, 'section');

  @override
  void initState() {
    super.initState();
    // Which problems are named depends on where the person has been.
    _hands.addListener(_changed);
  }

  void _changed() => setState(() {});

  @override
  void dispose() {
    _hands
      ..removeListener(_changed)
      ..dispose();
    _section.dispose();
    super.dispose();
  }

  int get _at {
    final last = widget.plan.sections.length - 1;
    return (_section.value ?? widget.plan.indexOf(widget.startSection)).clamp(0, last < 0 ? 0 : last).toInt();
  }

  List<MissingItem> get _missing => widget.plan.missing(widget.details, widget.problems);

  void _show(int section) {
    if (section == _at || section < 0 || section >= widget.plan.sections.length) return;
    FocusManager.instance.primaryFocus?.unfocus();
    setState(() => _section.value = section);
  }

  /// Leads to a field that still needs something.
  void _goTo(MissingItem item) {
    _hands.visit(item.itemId);
    _show(item.section);
    unawaited(_hands.bring(item.itemId));
  }

  Future<void> _showMissing() async {
    final missing = _missing;
    final choice = await showMissing(
      context,
      plan: widget.plan,
      missing: missing,
      progress: widget.plan.progress(missing),
      done: widget.doneWords,
      goOn: widget.goOnFromList ? widget.lastLabel : null,
      goOnIcon: widget.lastIcon,
    );
    if (!mounted || choice == null) return;
    if (choice.item case final item?) {
      _goTo(item);
    } else if (choice.goOn) {
      await _last();
    }
  }

  Future<void> _last() async {
    final open = _missing.where((item) => item.blocks).toList();
    if (open.isNotEmpty) {
      _hands.showAll();
      _goTo(open.first);
      GlassToast.show(
        context,
        open.length == 1 ? open.first.message : '${open.length} things are still needed. This is the first.',
        icon: OvIcons.pencil,
      );
      return;
    }
    if (_busy) return;
    setState(() => _busy = true);
    try {
      await widget.onLast();
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final plan = widget.plan;
    final missing = _missing;
    final open = missing.where((item) => item.blocks).length;
    final form = FormBinding(
      plan: plan,
      details: widget.details,
      change: widget.change,
      hands: _hands,
      template: widget.template,
      link: widget.link,
      photos: widget.photos,
      errors: {
        for (final item in missing)
          if (item.eventIndex == null && _hands.shows(item.itemId)) item.itemId: item.message,
      },
      eventErrors: {
        for (final item in missing) ?item.eventIndex: item.message,
      },
    );
    final save = widget.save;
    return StudioFrame(
      label: widget.label,
      title: widget.title,
      subtitle: save.label.isEmpty
          ? Text(widget.subtitle)
          : SaveIndicator(save, onRetry: save.phase == SavePhase.failed ? widget.onSaveAgain : null),
      template: widget.template,
      details: widget.details,
      sections: plan.sections,
      section: _at,
      onSection: _show,
      hands: _hands,
      onDesign: widget.onDesign,
      secondLabel: widget.secondLabel,
      onSecond: widget.onSecond,
      lastLabel: widget.lastLabel,
      lastIcon: widget.lastIcon,
      onLast: _last,
      busy: _busy,
      content: SectionView(
        section: plan.sections[_at],
        form: form,
        progress: ProgressDrop(progress: plan.progress(missing), open: open, onPressed: _showMissing),
        note:
            widget.note ??
            (save.phase == SavePhase.failed
                ? StateNote(
                    icon: OvIcons.circleAlert,
                    message: save.failure?.message ?? 'This could not be saved.',
                    action: 'Try again',
                    onAction: widget.onSaveAgain,
                  )
                : null),
      ),
    );
  }
}
