import 'package:flutter/foundation.dart';

import '../../../core/core.dart' show OvIconData, OvIcons;
import '../../../data/data.dart';

/// What the form of an invitation or of the fill-once details asks, ready to be drawn.
///
/// It is made from the [FieldPlan] of the data layer and from nothing else: which sections there are, which fields,
/// in which words and in which order is decided there, by the registry and by the server. This file is the only
/// place in the studio that reads a [FieldPlan], so a change of its shape is mended here.
///
/// Two things are decided here, because they are about the screen and not about the form:
/// - what only the chosen design asks ([FieldPlan.extraFields]) stands with the parts of the page, or in a section
///   of its own when the form has no such part,
/// - a field the design leaves out (`hides`, contract 11.2) says so in a quiet line, and stays.
@immutable
class FormPlan {
  const FormPlan._(this.sections, this.eventIdeas, this.addEventLabel);

  /// [link] and [photos] say whether the screen can keep a link and photos; the fill-once details have neither.
  /// Without [page], what belongs to one page and not to a person is left out: how it opens and what drifts over
  /// it. Chosen once for every design, it would take away each design's own.
  factory FormPlan.of(
    FieldPlan plan, {
    TemplateSpec? template,
    bool link = true,
    bool photos = true,
    bool page = true,
  }) {
    final hides = {
      for (final entry in _list(template?.json['hides']))
        if (entry is Map && entry['field'] is String) entry['field'] as String,
    };
    bool fits(FormItem item) =>
        (link || item.kind != InputKind.link) &&
        (photos || !item.kind.isPhoto) &&
        (page || !(item.choosesEntrance || item.choosesAmbient));
    final sections = <FormSection>[
      for (final section in plan.sections)
        FormSection(
          id: section.id,
          icon: iconNamed(section.icon),
          title: section.title,
          help: section.help,
          items: [
            for (final spec in section.fields)
              if (_item(spec, hides) case final item when fits(item)) item,
          ],
        ),
    ].where((section) => section.items.isNotEmpty).toList();

    final asked = [for (final spec in plan.extraFields) _item(spec, hides)];
    if (asked.isNotEmpty) {
      // They belong to the page itself, which is the last thing the form asks about.
      final at = sections.indexWhere((section) => section.id == PlanSection.extras.name);
      if (at < 0) {
        sections.add(
          FormSection(id: 'design', icon: OvIcons.wandSparkles, title: 'For this design', help: '', items: asked),
        );
      } else {
        sections[at] = sections[at].withItems([...asked, ...sections[at].items]);
      }
    }
    return FormPlan._(
      List.unmodifiable(sections),
      [for (final event in plan.suggestedEvents) EventIdea(event.title, time: event.time, dayOffset: event.dayOffset)],
      plan.addEventLabel.isEmpty ? 'Add to the plan' : plan.addEventLabel,
    );
  }

  /// For a test or a preview of the form itself.
  @visibleForTesting
  const FormPlan.ofSections(this.sections, {this.eventIdeas = const [], this.addEventLabel = 'Add to the plan'});

  final List<FormSection> sections;

  /// What the plan of the day often has, offered when something is added to it.
  final List<EventIdea> eventIdeas;
  final String addEventLabel;

  Iterable<FormItem> get items => sections.expand((section) => section.items);

  /// The position of the section called [id], or of the first one.
  int indexOf(String? id) {
    final at = sections.indexWhere((section) => section.id == id);
    return at < 0 ? 0 : at;
  }

  int sectionOf(String itemId) {
    final at = sections.indexWhere((section) => section.items.any((item) => item.id == itemId));
    return at < 0 ? 0 : at;
  }

  FormItem? item(String id) {
    for (final item in items) {
      if (item.id == id) return item;
    }
    return null;
  }

  /// What still stands between these details and a page that can go live, in the order of the form. [problems] are
  /// those of the data layer. Anything the plan calls needed that is empty and that no problem names is added, so
  /// that nothing needed can be overlooked.
  List<MissingItem> missing(Details details, List<DetailProblem> problems) {
    final found = <MissingItem>[];
    final named = <String>{};
    for (final problem in problems) {
      final item = _itemOf(problem);
      if (item == null) continue;
      if (problem.eventIndex == null && !named.add(item.id)) continue;
      named.add(item.id);
      found.add(
        MissingItem(
          itemId: item.id,
          section: sectionOf(item.id),
          label: item.label,
          message: problem.message,
          blocks: problem.blocks,
          eventIndex: problem.eventIndex,
        ),
      );
    }
    for (final item in items) {
      if (!item.required || named.contains(item.id) || !item.isEmpty(details)) continue;
      found.add(
        MissingItem(
          itemId: item.id,
          section: sectionOf(item.id),
          label: item.label,
          message: item.kind.isPicked ? 'Choose "${item.label}".' : 'Fill in "${item.label}".',
        ),
      );
    }
    final order = [for (final item in items) item.id];
    return found..sort((a, b) => order.indexOf(a.itemId).compareTo(order.indexOf(b.itemId)));
  }

  /// A problem of a question of the design is named `extra.<key>`; any other by its field.
  FormItem? _itemOf(DetailProblem problem) {
    final id = problemId(problem);
    for (final item in items) {
      if (id == null ? item.field == problem.field && item.field != DetailField.extra : item.id == id) return item;
    }
    return null;
  }

  /// How much of what is needed is there, 0 to 1.
  double progress(List<MissingItem> missing) {
    final needed = items.where((item) => item.required).map((item) => item.id).toSet();
    final open = missing.where((item) => item.blocks).map((item) => item.itemId).toSet();
    final all = needed.union(open).length;
    return all == 0 ? 1 : 1 - open.length / all;
  }

  static List<Object?> _list(Object? value) => value is List ? value : const [];

  static FormItem _item(FieldSpec spec, Set<String> hides) {
    final kind = _kindOf(spec.kind);
    return FormItem(
      id: spec.id,
      field: spec.field,
      kind: kind,
      label: spec.label,
      hint: spec.hint,
      help: hides.contains(spec.id) ? 'This design leaves this out. It stays for other designs.' : spec.help,
      required: spec.required,
      suggested: spec.suggested,
      maxLength: spec.maxLength,
      most: spec.max,
      choices: [for (final choice in spec.choices) FormChoice(choice.value, choice.label)],
      parts: [
        for (final part in spec.parts)
          FormPart(
            id: part.id,
            label: part.label,
            kind: _kindOf(part.kind),
            hint: part.hint,
            maxLength: part.maxLength,
            required: part.required,
          ),
      ],
      read: switch (kind) {
        InputKind.toggle => (details) => details.isOnOf(spec) ? _on : '',
        InputKind.photos => (details) => details.photos.isEmpty ? '' : '${details.photos.length}',
        InputKind.events => (details) => details.events.isEmpty ? '' : '${details.events.length}',
        _ => (details) => details.textOf(spec),
      },
      write: kind == InputKind.toggle
          ? (details, value) => details.withToggleOf(spec, value == _on)
          : (details, value) => details.withTextOf(spec, value),
    );
  }

  /// The data layer already asks a type it does not know as text (contract 11.5). A kind added to its list later is
  /// asked as text here too, until this form learns to draw it.
  static InputKind _kindOf(FieldKind kind) => switch (kind) {
    FieldKind.link => InputKind.link,
    FieldKind.multiline => InputKind.longText,
    FieldKind.number => InputKind.number,
    FieldKind.date => InputKind.date,
    FieldKind.time => InputKind.time,
    FieldKind.url => InputKind.url,
    FieldKind.phone => InputKind.phone,
    FieldKind.toggle => InputKind.toggle,
    FieldKind.choice => InputKind.choice,
    FieldKind.photo => InputKind.photo,
    FieldKind.photos => InputKind.photos,
    FieldKind.events => InputKind.events,
    _ => InputKind.text,
  };

  static const _on = 'on';
}

/// The name a problem of the data layer gives to a question of a design, when it has one.
///
/// TODO(data): `DetailProblem` names such a question only by `DetailField.extra` so far. Once it carries the name,
/// return it here.
String? problemId(DetailProblem problem) => null;

/// Something the plan of the day often has: its usual hour, and how many days from the main date it is.
@immutable
class EventIdea {
  const EventIdea(this.title, {this.time = '', this.dayOffset = 0});
  final String title, time;
  final int dayOffset;
}

/// How a field is asked.
enum InputKind {
  link,
  text,
  longText,
  number,
  date,
  time,
  phone,
  url,
  choice,
  toggle,
  photo,
  photos,
  events;

  /// Typed with the keyboard.
  bool get isTyped => const {link, text, longText, number, phone, url}.contains(this);
  bool get isPhoto => this == photo || this == photos;

  /// Chosen rather than written.
  bool get isPicked => const {date, time, choice, photo, photos, events}.contains(this);
}

@immutable
class FormChoice {
  const FormChoice(this.value, this.label);
  final String value, label;
}

/// One part of an entry of a list, such as the place of a ceremony.
@immutable
class FormPart {
  const FormPart({
    required this.id,
    required this.label,
    required this.kind,
    this.hint = '',
    this.maxLength = 0,
    this.required = false,
  });

  /// `title date time venue dress query` for the plan of the day.
  final String id;
  final String label;
  final InputKind kind;
  final String hint;
  final int maxLength;
  final bool required;
}

@immutable
class FormSection {
  const FormSection({required this.id, required this.icon, required this.title, this.help = '', required this.items});

  /// The name that can stand in the address of the screen, such as `when`.
  final String id;
  final OvIconData icon;
  final String title, help;
  final List<FormItem> items;

  FormSection withItems(List<FormItem> items) => FormSection(id: id, icon: icon, title: title, help: help, items: items);
}

@immutable
class FormItem {
  const FormItem({
    required this.id,
    required this.kind,
    required this.label,
    this.field,
    this.hint = '',
    this.help = '',
    this.required = false,
    this.suggested = '',
    this.maxLength = 0,
    this.most = 0,
    this.choices = const [],
    this.parts = const [],
    required this.read,
    required this.write,
  });

  /// The name of the field, or `extra.<key>` for a question of the design.
  final String id;
  final InputKind kind;
  final String label;

  /// The field of the data layer, which its problems are named after. `DetailField.extra` for a question of the
  /// design, and null only in a form made by hand.
  final DetailField? field;

  /// An example, shown while the field is empty.
  final String hint;

  /// One line under the field.
  final String help;

  /// Needed before the page can go live: by the occasion, or by the design.
  final bool required;

  /// Where a picker starts.
  final String suggested;

  /// How many characters can be typed; 0 where nothing is typed or nothing limits it.
  final int maxLength;

  /// The most photos or entries of a list; 0 where nothing limits it.
  final int most;
  final List<FormChoice> choices;

  /// The parts of one entry, for the plan of the day.
  final List<FormPart> parts;

  /// The value as text: what was typed, a date as `yyyy-mm-dd`, the chosen option, `on` for a switch that is on.
  final String Function(Details details) read;
  final Details Function(Details details, String value) write;

  /// A choice among the ways a page can open, or among what can drift over it (contract section 3). Such a choice
  /// is known by what it offers, and is shown with a small picture of each.
  bool get choosesEntrance => _offersOnly(Reveal.values);
  bool get choosesAmbient => _offersOnly(Ambient.values);

  bool _offersOnly(List<Term> terms) =>
      kind == InputKind.choice && choices.isNotEmpty && choices.every((choice) => termOf(terms, choice.value) != null);

  bool isEmpty(Details details) => read(details).trim().isEmpty;
  bool isOn(Details details) => read(details) == 'on';
  Details turned(Details details, bool on) => write(details, on ? 'on' : '');
}

/// One thing to do before the page can go live, or a word of advice.
@immutable
class MissingItem {
  const MissingItem({
    required this.itemId,
    required this.section,
    required this.label,
    required this.message,
    this.blocks = true,
    this.eventIndex,
  });

  final String itemId;
  final int section;
  final String label, message;

  /// false for advice that does not stop the page from going live.
  final bool blocks;
  final int? eventIndex;
}

/// The icon with a Lucide name, as the plan gives it. One the kit does not carry becomes a small sparkle.
OvIconData iconNamed(String name) => _icons[name] ?? OvIcons.sparkles;

const _icons = <String, OvIconData>{
  'link': OvIcons.link,
  'heart': OvIcons.heart,
  'calendar': OvIcons.calendar,
  'calendar-days': OvIcons.calendarDays,
  'calendar-heart': OvIcons.calendarHeart,
  'clock': OvIcons.clock,
  'map-pin': OvIcons.mapPin,
  'navigation': OvIcons.navigation,
  'shirt': OvIcons.shirt,
  'users-round': OvIcons.usersRound,
  'user-round': OvIcons.userRound,
  'image': OvIcons.image,
  'images': OvIcons.images,
  'image-plus': OvIcons.imagePlus,
  'camera': OvIcons.camera,
  'party-popper': OvIcons.partyPopper,
  'wand-sparkles': OvIcons.wandSparkles,
  'sparkles': OvIcons.sparkles,
  'palette': OvIcons.palette,
  'sliders-horizontal': OvIcons.slidersHorizontal,
  'settings': OvIcons.settings,
  'gift': OvIcons.gift,
  'music': OvIcons.music,
  'film': OvIcons.film,
  'flame': OvIcons.flame,
  'flower-2': OvIcons.flower2,
  'star': OvIcons.star,
  'sun': OvIcons.sun,
  'moon': OvIcons.moon,
  'gem': OvIcons.gem,
  'cake': OvIcons.cake,
  'baby': OvIcons.baby,
  'house': OvIcons.house,
  'crown': OvIcons.crown,
  'phone': OvIcons.phone,
  'mail': OvIcons.mail,
  'globe': OvIcons.globe,
  'languages': OvIcons.languages,
  'type': OvIcons.type,
  'pencil': OvIcons.pencil,
  'tag': OvIcons.tag,
  'info': OvIcons.info,
  'message-circle': OvIcons.messageCircle,
  'hand-heart': OvIcons.handHeart,
  'timer': OvIcons.timer,
  'signature': OvIcons.signature,
  'door-open': OvIcons.doorOpen,
  'landmark': OvIcons.landmark,
  'theater': OvIcons.theater,
  'scroll-text': OvIcons.scrollText,
  'stamp': OvIcons.stamp,
};
