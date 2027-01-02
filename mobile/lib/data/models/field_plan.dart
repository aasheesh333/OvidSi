/// The form of an occasion: which fields are asked, in which order and in
/// which words.
///
/// It is made from the registry and from nothing else, by the rules of
/// `web/engine/schema/form.js`, so the app, the website and the server ask for
/// the same things:
///   1. Words: the form, then its variant for the number of names, then for a
///      child the variants `child` and `childSingle` or `childCouple`. A later
///      one replaces only what it names.
///   2. A field is asked when the category requires it, offers it, or the
///      design needs it. A field for two names is asked only of two. A switch
///      for a field is asked whenever that field is.
///   3. Without a label of its own, a switch is called what its field is
///      called, and the plan of the day what its section is called.
///   4. The example of the line under the names is the line the page would
///      show by itself.
///   5. A switch starts on, unless the category says otherwise or it is not
///      asked.
library;

import 'package:flutter/foundation.dart';

import 'detail_field.dart';
import 'details.dart';
import 'extra.dart';
import 'headline.dart';
import 'json.dart';
import 'registry.dart';
import 'slug.dart';
import 'template.dart';
import 'vocabulary.dart';

/// The sections this version of the app knows by name. Which sections a form
/// has, in which order and in which words, says the registry: see
/// [SectionSpec.id], [SectionSpec.icon] and [SectionSpec.title].
enum PlanSection {
  /// The app's own: the page link, which belongs to the invitation.
  link('link'),
  people('heart'),
  when('calendar-heart'),
  venue('map-pin'),
  guests('shirt'),
  photos('image'),
  events('party-popper'),
  extras('wand-sparkles'),

  /// A section a later registry adds.
  other('sparkles');

  const PlanSection(this.icon);

  /// A Lucide icon name.
  final String icon;

  static PlanSection _of(String id) {
    for (final section in values) {
      if (section.name == id && section != link) return section;
    }
    return other;
  }
}

/// One part of an entry of a list, such as the place of a ceremony.
@immutable
class PartSpec {
  const PartSpec({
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
  final FieldKind kind;

  /// An example, shown while the part is empty.
  final String hint;
  final int maxLength;
  final bool required;
}

@immutable
class FieldSpec {
  const FieldSpec(
    this.field, {
    required this.label,
    this.hint = '',
    this.help = '',
    this.required = false,
    this.suggested = '',
    this.choices = const [],
    this.kind = FieldKind.text,
    this.type = 'text',
    this.maxLength = 0,
    this.max = 0,
    this.extraKey,
    this.parts = const [],
    this.addLabel = '',
  });

  /// Where the details keep the answer. [DetailField.extra] for a question of
  /// the design, which is named by [extraKey].
  final DetailField field;
  final String label;

  /// An example, shown while the field is empty.
  final String hint;

  /// One line under the field or the switch.
  final String help;

  /// Needed before the page can go live: by the occasion, or by the design.
  final bool required;

  /// Where a picker starts. Never stored unless the person accepts it.
  final String suggested;
  final List<FieldChoice> choices;

  /// How to draw it. A type this version does not know is [FieldKind.text].
  final FieldKind kind;

  /// The type as the registry names it, for example `longtext`.
  final String type;

  /// How many characters can be typed; 0 where nothing is typed.
  final int maxLength;

  /// The largest number, or the most photos or entries; for a text the same
  /// as [maxLength].
  final int max;

  /// The name of the answer in `details.extra`, for a question of the design.
  final String? extraKey;

  /// The parts of one entry, for the plan of the day.
  final List<PartSpec> parts;

  /// The words on the button that adds an entry.
  final String addLabel;

  /// The name the registry, the server and a problem use: `name1`, or
  /// `extra.<key>` for a question of the design.
  String get id => extraKey == null ? field.id : 'extra.$extraKey';
}

@immutable
class SectionSpec {
  const SectionSpec(
    this.section, {
    required this.title,
    required this.fields,
    this.help = '',
    this._id,
    this._icon,
  });

  final PlanSection section;
  final String title;
  final String help;
  final List<FieldSpec> fields;
  final String? _id;
  final String? _icon;

  /// The name of the section in the registry, such as `venue`.
  String get id => _id ?? section.name;

  /// A Lucide icon name.
  String get icon => _icon ?? section.icon;
}

/// Something the plan of the day often has, with its usual hour and how many
/// days from the main date it is.
@immutable
class SuggestedEvent {
  const SuggestedEvent(this.title, {this.time = '', this.dayOffset = 0});

  final String title;

  /// 'HH:MM' or ''.
  final String time;
  final int dayOffset;
}

/// Which questions an occasion asks, in order, and in which words.
@immutable
class FieldPlan {
  const FieldPlan._({
    required this.occasion,
    required this.hosts,
    required this.child,
    required this.sections,
    required this.extraFields,
    required this.suggestedEvents,
    required this.addEventLabel,
    required this.defaultModules,
  });

  /// [child] asks for a child's name and age where the occasion has such a
  /// form. [template] adds what the design needs and what only it asks.
  /// [registry] is the one in use unless another is given.
  factory FieldPlan.of(
    Occasion occasion, {
    Hosts? hosts,
    bool child = false,
    TemplateSpec? template,
    Registry? registry,
  }) {
    final known = registry ?? Registry.current;
    final category = known.category(occasion.id);
    final shape = category.hosts.contains(hosts) ? hosts! : category.hosts.first;
    final words = _wordsOf(category, shape, child);
    final needed = [
      for (final id in template?.needs ?? const <String>[])
        if (known.field(id) case final field? when !field.isSwitch) id,
    ];
    final required = {...textsOf(words['required']), ...needed};
    final asked = {...required, ...textsOf(words['optional'])};
    final startsOff = textsOf(words['startOff']);
    bool isAsked(RegistryField field) =>
        (field.hosts ?? shape.id) == shape.id &&
        (asked.contains(field.id) || asked.contains(field.switchFor));

    Object? word(String kind, String? id) => mapOf(words[kind])[id];
    String titleOf(FormGroup group) =>
        englishOf(word('titles', group.id)) ?? group.label;
    String labelOf(RegistryField field) =>
        englishOf(word('labels', field.id)) ??
        englishOf(word('labels', field.switchFor)) ??
        (field.type == 'events'
            ? known.formGroups
                      .where((group) => group.id == field.group)
                      .map(titleOf)
                      .firstOrNull ??
                  field.label
            : field.label);
    String exampleOf(RegistryField field) => switch (word('examples', field.id)) {
      final String example => example,
      _ when field.id == 'headline' => headlineOf(
        category,
        InviteLanguage.english,
        asked.contains('age') ? _numberOf(word('examples', 'age')) : 0,
      ),
      _ => field.example ?? '',
    };

    FieldSpec? draw(RegistryField field) {
      final place = DetailField.of(field.id);
      if (place == null) return null;
      final kind = fieldKindOf(field.type);
      final renamed = mapOf(word('options', field.id));
      return FieldSpec(
        place,
        type: field.type,
        kind: kind,
        label: labelOf(field),
        hint: exampleOf(field),
        help: switch (word('hints', field.id)) {
          final String hint => hint,
          _ => field.hint,
        },
        required: required.contains(field.id),
        suggested: switch (word('suggested', field.id) ??
            field.json['suggested']) {
          final String suggested => suggested,
          _ => '',
        },
        choices: [
          for (final option in known.optionsOf(field).whereType<Map>())
            if (option['id'] case final String id)
              FieldChoice(
                id,
                englishOf(renamed[id]) ?? englishOf(option['label']) ?? id,
                option['icon'] is String ? option['icon'] as String : null,
              ),
        ],
        max: field.max,
        maxLength: _typedLength(kind, field.max),
        parts: [
          for (final part in field.parts)
            PartSpec(
              id: part.id,
              label: part.label,
              kind: fieldKindOf(part.type),
              hint: part.example ?? '',
              maxLength: part.max,
              required: part.json['required'] == true,
            ),
        ],
        addLabel: field.json['addLabel'] == null
            ? ''
            : englishOf(words['addEvent'] ?? field.json['addLabel']) ?? '',
      );
    }

    final sections = [
      for (final group in known.formGroups)
        SectionSpec(
          PlanSection._of(group.id),
          id: group.id,
          icon: group.icon,
          title: titleOf(group),
          help: group.hint,
          fields: List.unmodifiable([
            for (final field in known.fields)
              if (field.group == group.id && isAsked(field)) ?draw(field),
          ]),
        ),
    ].where((section) => section.fields.isNotEmpty).toList();

    String example(DetailField field) =>
        sections
            .expand((section) => section.fields)
            .where((spec) => spec.field == field)
            .firstOrNull
            ?.hint ??
        '';
    final link = suggestSlug(
      Details(
        occasion: occasion,
        hosts: shape,
        name1: example(DetailField.name1),
        name2: example(DetailField.name2),
      ),
    );

    return FieldPlan._(
      occasion: occasion,
      hosts: shape,
      child: child,
      sections: List.unmodifiable([
        SectionSpec(
          PlanSection.link,
          title: 'Your link',
          help: 'Guests open your page at this address.',
          fields: [
            FieldSpec(
              DetailField.slug,
              kind: FieldKind.link,
              label: 'Page link',
              hint: link.isEmpty ? 'ananya-rohan' : link,
              required: true,
              maxLength: maxSlugLength,
              max: maxSlugLength,
            ),
          ],
        ),
        ...sections,
      ]),
      extraFields: List.unmodifiable([
        for (final question in template?.extraFields ?? const <ExtraField>[])
          FieldSpec(
            DetailField.extra,
            extraKey: question.key,
            type: question.type,
            kind: question.kind,
            label: question.label,
            help: question.hint,
            required: question.required,
            choices: question.options,
            max: question.max,
            maxLength: _typedLength(question.kind, question.max),
          ),
      ]),
      suggestedEvents: List.unmodifiable([
        for (final event in listOf(words['eventSuggestions']).whereType<Map>())
          if (englishOf(event['title']) case final title?)
            SuggestedEvent(
              title,
              time: event['time'] is String ? event['time'] as String : '',
              dayOffset: event['dayOffset'] is num
                  ? (event['dayOffset'] as num).toInt()
                  : 0,
            ),
      ]),
      addEventLabel:
          sections
              .expand((section) => section.fields)
              .where((spec) => spec.addLabel.isNotEmpty)
              .firstOrNull
              ?.addLabel ??
          englishOf(known.field('events')?.json['addLabel']) ??
          '',
      defaultModules: Modules.fromMap({
        for (final field in known.fields)
          if (field.isSwitch)
            field.path.split('.').last:
                isAsked(field) && !startsOff.contains(field.id),
      }),
    );
  }

  /// The plan for what was filled in so far. [template] is the chosen design:
  /// it adds what it needs and asks, and its style says whether a birthday
  /// without an age is a child's. [style] says the same without a design.
  factory FieldPlan.forDetails(
    Details details, {
    TemplateStyle? style,
    TemplateSpec? template,
    Registry? registry,
  }) {
    final known = registry ?? Registry.current;
    return FieldPlan.of(
      details.occasion,
      hosts: details.hosts,
      child: isForChild(
        known.category(details.occasion.id),
        age: details.age,
        style: template?.style ?? style,
      ),
      template: template,
      registry: known,
    );
  }

  /// The occasion that was asked for. One the registry does not know gets the
  /// form of a general invitation and keeps its id.
  final Occasion occasion;

  /// How many names the form asks: what was wanted when the occasion can have
  /// it, and its usual number otherwise.
  final Hosts hosts;

  /// The form speaks of a child.
  final bool child;

  /// The sections in order: the page link, then those of the registry.
  final List<SectionSpec> sections;

  /// What only the chosen design asks (contract section 11.2). The answers
  /// are kept in `details.extra`; read and write them with
  /// [DetailsBySpec.textOf] and its neighbours. Where they stand in the form
  /// is up to the screen.
  final List<FieldSpec> extraFields;

  /// What the plan of the day often has, for when an entry is added.
  final List<SuggestedEvent> suggestedEvents;
  final String addEventLabel;
  final Modules defaultModules;

  /// Names offered when an entry is added.
  List<String> get eventSuggestions => [
    for (final event in suggestedEvents) event.title,
  ];

  /// The fields of the sections, without the questions of the design.
  Iterable<FieldSpec> get fields => sections.expand((s) => s.fields);

  /// Everything the form asks: [fields], then [extraFields].
  Iterable<FieldSpec> get questions => fields.followedBy(extraFields);

  FieldSpec? specOf(DetailField field) {
    for (final spec in fields) {
      if (spec.field == field) return spec;
    }
    return null;
  }

  /// The question called [id], such as `venueName` or `extra.returnGift`.
  FieldSpec? specFor(String id) {
    for (final spec in questions) {
      if (spec.id == id) return spec;
    }
    return null;
  }

  SectionSpec section(PlanSection section) =>
      sections.firstWhere((s) => s.section == section);

  /// Empty details of this occasion, ready to be filled in.
  Details get blank =>
      Details(occasion: occasion, hosts: hosts, modules: defaultModules);

  static JsonMap _wordsOf(CategorySpec category, Hosts shape, bool child) {
    final form = category.form;
    final variants = mapOf(form['variants']);
    final capital = '${shape.id[0].toUpperCase()}${shape.id.substring(1)}';
    var words = <String, Object?>{
      'eventSuggestions': category.json['eventSuggestions'],
      for (final entry in form.entries)
        if (entry.key != 'variants') entry.key: entry.value,
    };
    for (final key in [shape.id, if (child) ...['child', 'child$capital']]) {
      words = merge(words, mapOf(variants[key]));
    }
    return words;
  }

  /// An example such as "30" as a number; 0 when it is none.
  static num _numberOf(Object? text) =>
      text is String ? num.tryParse(text.trim()) ?? 0 : 0;

  static int _typedLength(FieldKind kind, int max) => switch (kind) {
    FieldKind.text ||
    FieldKind.multiline ||
    FieldKind.url ||
    FieldKind.phone => max,
    FieldKind.number => max == 0 ? 0 : '$max'.length,
    _ => 0,
  };
}

/// Reading and changing any question of a plan, also one only a design asks.
extension DetailsBySpec on Details {
  /// The answer as text: what was typed, a date as `yyyy-mm-dd`, the chosen
  /// option. '' for a switch and for lists.
  String textOf(FieldSpec spec) => switch (spec.extraKey) {
    null => text(spec.field),
    final key => switch (extra[key]) {
      final String text => text,
      final num number when number.isFinite =>
        number == number.roundToDouble() ? '${number.round()}' : '$number',
      _ => '',
    },
  };

  /// A copy with the answer. An empty answer to a question of the design
  /// takes it away.
  Details withTextOf(FieldSpec spec, String value) => switch (spec.extraKey) {
    null => withText(spec.field, value),
    final key => withExtra(
      key,
      spec.kind == FieldKind.number
          ? num.tryParse(value.trim())
          : value.trim().isEmpty
          ? null
          : value,
    ),
  };

  bool isOnOf(FieldSpec spec) => switch (spec.extraKey) {
    null => isOn(spec.field),
    final key => extra[key] == true,
  };

  Details withToggleOf(FieldSpec spec, bool on) => switch (spec.extraKey) {
    null => withToggle(spec.field, on),
    final key => withExtra(key, on),
  };
}

extension OccasionPeople on Occasion {
  /// Whether the people of this occasion are those of [other], so that names
  /// filled in for one can start the form of the other: the couple of a
  /// wedding at their sangeet, the hosts of a housewarming at their pooja.
  /// True when both stand in the same group of the gallery and their forms
  /// ask for the names and families in the same words.
  bool samePeopleAs(Occasion other, {Hosts? hosts, Registry? registry}) {
    if (this == other) return true;
    final known = registry ?? Registry.current;
    final group = known.groupOf(id).id;
    if (group != known.groupOf(other.id).id || group == Registry.otherGroup) {
      return false;
    }
    final mine = FieldPlan.of(this, hosts: hosts, registry: known);
    final theirs = FieldPlan.of(other, hosts: hosts, registry: known);
    if (mine.hosts != theirs.hosts) return false;
    const people = [
      DetailField.name1,
      DetailField.name2,
      DetailField.family1,
      DetailField.family2,
    ];
    return people.every((field) {
      final (a, b) = (mine.specOf(field), theirs.specOf(field));
      return a == null || b == null || a.label == b.label;
    });
  }
}
