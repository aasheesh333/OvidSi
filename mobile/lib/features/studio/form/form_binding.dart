import 'dart:async';

import 'package:flutter/widgets.dart';

import '../../../core/core.dart' show SpringCurve, reducedMotionOf;
import '../../../data/data.dart' hide TemplateFonts;
import 'form_plan.dart';

/// What a form keeps in its hands while it is open: where the cursor is, which fields the person has been at, and
/// where each field is on the screen, so that a tap on "still missing" can lead there.
class FormHands extends ChangeNotifier {
  final _nodes = <String, FocusNode>{};
  final _keys = <String, GlobalKey>{};
  final _visited = <String>{};
  bool _showAll = false;
  String? _focused;
  bool _closed = false;

  /// The typed fields of the section on the screen, in order. The keyboard's "next" walks along it.
  List<String> order = const [];

  /// The field the cursor is in, if any.
  String? get focused => _focused;

  FocusNode nodeOf(String id) => _nodes.putIfAbsent(id, () {
    final node = FocusNode(debugLabel: id);
    node.addListener(() => _focusMoved(id, node));
    return node;
  });

  GlobalKey keyOf(String id) => _keys.putIfAbsent(id, () => GlobalKey(debugLabel: 'field $id'));

  /// A problem is named only where the person has been, or everywhere once they asked for the page to go live.
  /// Nobody is told off for a form they have not filled in yet.
  bool shows(String id) => _showAll || _visited.contains(id);

  void showAll() {
    if (_showAll) return;
    _showAll = true;
    notifyListeners();
  }

  void visit(String id) {
    if (_visited.add(id)) notifyListeners();
  }

  /// The typed field after [id] in this section, or null at the last one.
  String? after(String id) {
    final at = order.indexOf(id);
    return at < 0 || at + 1 >= order.length ? null : order[at + 1];
  }

  /// The keyboard's own "next": on to the next typed field, or away with the keyboard after the last.
  void next() {
    final here = _focused;
    final there = here == null ? null : after(here);
    if (there == null) {
      FocusManager.instance.primaryFocus?.unfocus();
    } else {
      unawaited(bring(there));
    }
  }

  /// Scrolls to a field once it is on the screen and, for a typed one, puts the cursor in it.
  Future<void> bring(String id, {bool focus = true}) async {
    await WidgetsBinding.instance.endOfFrame;
    final context = _keys[id]?.currentContext;
    if (_closed || context == null || !context.mounted) return;
    final still = reducedMotionOf(context);
    if (focus && _nodes.containsKey(id)) _nodes[id]!.requestFocus();
    await Scrollable.ensureVisible(
      context,
      alignment: .2,
      duration: still ? Duration.zero : const Duration(milliseconds: 520),
      curve: SpringCurve.sheet,
    );
  }

  void _focusMoved(String id, FocusNode node) {
    if (node.hasFocus) {
      if (_focused == id) return;
      _focused = id;
    } else {
      if (_focused != id) return;
      _focused = null;
      _visited.add(id);
    }
    notifyListeners();
  }

  @override
  void dispose() {
    _closed = true;
    for (final node in _nodes.values) {
      node.dispose();
    }
    super.dispose();
  }
}

/// The link of a page, where the screen can keep one.
@immutable
class LinkHands {
  const LinkHands({required this.slug, required this.invitationId, required this.domain, required this.set});
  final String slug;
  final String invitationId;

  /// Pages live at `<slug>.<domain>`.
  final String domain;
  final ValueChanged<String> set;
}

/// Photos, where the screen can keep them.
@immutable
class PhotoHands {
  const PhotoHands({
    required this.uploading,
    required this.add,
    required this.remove,
    required this.setCover,
    required this.urlOf,
  });

  /// A photo is on its way to the server.
  final bool uploading;

  /// Opens the picker and uploads. Throws an AppFailure.
  final Future<void> Function() add;
  final Future<void> Function(String photoId) remove;
  final ValueChanged<String> setCover;
  final Uri Function(String photoId) urlOf;
}

/// Everything a field needs to show its value and to change it.
@immutable
class FormBinding {
  const FormBinding({
    required this.plan,
    required this.details,
    required this.change,
    required this.hands,
    this.errors = const {},
    this.eventErrors = const {},
    this.template,
    this.link,
    this.photos,
  });

  final FormPlan plan;
  final Details details;
  final void Function(Details Function(Details details) update) change;
  final FormHands hands;

  /// What to say under a field, by the id of its item. Only for fields the person has been at.
  final Map<String, String> errors;

  /// The same for one entry of the plan of the day, by its position.
  final Map<int, String> eventErrors;

  /// The design the details are shown in, for its colours and its own entrance.
  final TemplateSpec? template;
  final LinkHands? link;
  final PhotoHands? photos;

  void write(FormItem item, String value) => change((details) => item.write(details, value));
}
