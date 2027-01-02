/// The one list of categories, groups and form fields (contract section 11.1).
///
/// It is read from the catalogue that comes with the app, which the web build
/// writes from `web/engine/schema`. Categories made in the admin panel are put
/// over the built-in ones. Nothing in the app names a field's words or a
/// category's form: a new category needs no new version of the app.
library;

import 'package:flutter/foundation.dart';

import 'dates.dart';
import 'json.dart';
import 'text.dart';
import 'vocabulary.dart';

/// One field of the form, as `fields.json` describes it.
@immutable
class RegistryField {
  const RegistryField._(this.json, this.id);

  final JsonMap json;
  final String id;

  /// The form section it stands in.
  String get group => json['group'] is String ? json['group']! as String : '';

  /// `text longtext number date time phone url choice toggle photo photos
  /// events`, or one a later version adds.
  String get type => json['type'] is String ? json['type']! as String : 'text';

  /// The longest text, the largest number or the most entries. 0 without one.
  int get max => switch (json['max']) {
    final num max when max.isFinite && max > 0 => max.toInt(),
    _ => 0,
  };

  String get label => englishOf(json['label']) ?? id;

  /// The line under the field.
  String get hint => json['hint'] is String ? json['hint']! as String : '';

  /// The text inside the empty field.
  String? get example => json['example'] is String ? json['example']! as String : null;

  /// Asked only with this number of names.
  String? get hosts => json['hosts'] is String ? json['hosts']! as String : null;

  /// The field this switch belongs to.
  String? get switchFor =>
      json['switchFor'] is String ? json['switchFor']! as String : null;

  /// Where the value is stored in the details, such as `modules.story`.
  String get path => json['path'] is String ? json['path']! as String : id;

  bool get isSwitch => type == 'toggle';
  bool get isLong => type == 'longtext';

  /// The parts of one entry, for a list such as the plan of the day.
  List<RegistryField> get parts => _fieldsOf(json['item']);
}

List<RegistryField> _fieldsOf(Object? list) => [
  for (final field in listOf(list))
    if (field is Map && field['id'] is String)
      RegistryField._(mapOf(field), field['id']! as String),
];

/// A kind of celebration, complete: its form, its words and its place in the
/// gallery.
@immutable
class CategorySpec {
  const CategorySpec._(this.json);

  final JsonMap json;

  String get id => json['id']! as String;
  String get label => englishOf(json['label']) ?? id;
  String get icon => json['icon'] is String ? json['icon']! as String : 'mail';
  String get group => json['group'] is String ? json['group']! as String : '';
  num get order => json['order'] is num ? json['order']! as num : 0;
  JsonMap get form => mapOf(json['form']);

  /// How many names it can have, the usual number first.
  List<Hosts> get hosts {
    final known = [
      for (final id in listOf(json['hosts'])) ?termOf(Hosts.values, id),
    ];
    return known.isEmpty ? const [Hosts.single, Hosts.couple] : known;
  }

  /// A form that speaks of a child when the age says so.
  bool get hasChildForm => mapOf(form['variants'])['child'] is Map;
}

/// A tab of the gallery with the categories under it.
@immutable
class CategoryGroup {
  const CategoryGroup._(this.id, this.label, this.icon, this.categories);

  final String id;
  final String label;
  final String icon;
  final List<String> categories;
}

typedef FormGroup = ({String id, String icon, String label, String hint});

class Registry {
  Registry._({
    required this.fields,
    required this.formGroups,
    required List<CategorySpec> builtIn,
    required List<CategoryGroup> groups,
    required this._options,
    required this.fonts,
    this.added = const {},
  }) : _builtIn = builtIn,
       _groupIds = [for (final group in groups) group.id],
       _fieldsById = {for (final field in fields) field.id: field} {
    final byId = {for (final category in builtIn) category.id: category};
    final general = byId[generalId] ?? _bare;
    for (final MapEntry(key: id, value: raw) in added.entries) {
      byId[id] = _complete(raw, byId[id], general);
    }
    // In the order of the gallery; those with the same place stay as they came.
    final inOrder = byId.values.indexed.toList()
      ..sort((a, b) {
        final order = a.$2.order.compareTo(b.$2.order);
        return order != 0 ? order : a.$1.compareTo(b.$1);
      });
    categories = List.unmodifiable([for (final (_, category) in inOrder) category]);
    _byId = byId;
    this.groups = List.unmodifiable([
      for (final group in groups)
        CategoryGroup._(group.id, group.label, group.icon, [
          for (final category in categories)
            if (category.group == group.id) category.id,
        ]),
    ]);
  }

  /// Reads `formGroups`, `fields`, `categories` and `categoryGroups` of
  /// `assets/catalog.json`. What is missing is left empty; never throws.
  factory Registry.fromJson(JsonMap catalog) {
    final fields = _fieldsOf(catalog['fields']);
    return Registry._(
      fields: List.unmodifiable(fields),
      formGroups: List.unmodifiable([
        for (final group in listOf(catalog['formGroups']).whereType<Map>())
          if (group['id'] case final String id)
            (
              id: id,
              icon: group['icon'] is String ? group['icon'] as String : '',
              label: englishOf(group['label']) ?? id,
              hint: group['hint'] is String ? group['hint'] as String : '',
            ),
      ]),
      builtIn: [
        for (final category in listOf(catalog['categories']))
          if (category is Map && category['id'] is String)
            CategorySpec._(mapOf(category)),
      ],
      groups: [
        for (final group in listOf(catalog['categoryGroups']).whereType<Map>())
          if (group['id'] case final String id)
            CategoryGroup._(
              id,
              englishOf(group['label']) ?? id,
              group['icon'] is String ? group['icon'] as String : 'mail',
              const [],
            ),
      ],
      options: {
        for (final field in fields)
          if (field.json['optionsFrom'] case final String list)
            list: listOf(catalog[list]),
      },
      fonts: mapOf(catalog['fonts']),
    );
  }

  /// Knows no field and no category. Every celebration is a bare invitation.
  static final none = Registry.fromJson(const {});

  static Registry? _current;

  /// What the app works with: set when the catalogue that comes with the app
  /// is read, and again when the categories of the server arrive. Read it when
  /// it is needed and do not keep it.
  static Registry get current {
    assert(
      _current != null,
      'The catalogue has not been read yet. Wait for catalogProvider, or in '
      'a test await BundledCatalog().load() first.',
    );
    return _current ?? none;
  }

  /// An empty registry is not taken: it would forget every category.
  static set current(Registry registry) {
    if (registry.fields.isNotEmpty) _current = registry;
  }

  static bool get isReady => _current != null;

  /// What a missing category reads as, the category for anything without its
  /// own, and the group for a category whose group this app does not know.
  static const usualId = 'wedding';
  static const generalId = 'invitation';
  static const otherGroup = 'other';

  /// Every field in the order of the form.
  final List<RegistryField> fields;

  /// The sections of the form in order.
  final List<FormGroup> formGroups;

  /// Every category in the order of the gallery.
  late final List<CategorySpec> categories;

  /// The tabs of the gallery in order.
  late final List<CategoryGroup> groups;

  /// Font keys of the engine with what it knows about each.
  final JsonMap fonts;

  /// Categories from the server as they came, by id. The preview page reads
  /// them itself.
  final Map<String, JsonMap> added;

  final List<CategorySpec> _builtIn;
  final Map<String, List<Object?>> _options;
  final List<String> _groupIds;
  final Map<String, RegistryField> _fieldsById;
  late final Map<String, CategorySpec> _byId;

  RegistryField? field(String? id) => _fieldsById[id];

  /// The longest text, the largest number or the most entries of a field; 0
  /// when it has none.
  int max(String fieldId) => _fieldsById[fieldId]?.max ?? 0;

  /// The same for cutting a text or a list: of a field, or of one [part] of
  /// its entries. Where no limit is known nothing is thrown away for it; the
  /// server cuts again.
  int limit(String fieldId, [String? part]) {
    final field = _fieldsById[fieldId];
    final max = part == null
        ? field?.max
        : field?.parts.where((one) => one.id == part).firstOrNull?.max;
    return max == null || max == 0 ? _noLimit : max;
  }

  static const _noLimit = 5000;

  bool has(String id) => _byId.containsKey(id);

  /// A category nobody knows, for example because it was deleted, is a
  /// general invitation.
  CategorySpec category(String id) => _byId[id] ?? _byId[generalId] ?? _bare;

  CategoryGroup group(String id) {
    CategoryGroup? other;
    for (final group in groups) {
      if (group.id == id) return group;
      if (group.id == otherGroup) other = group;
    }
    return other ?? const CategoryGroup._(otherGroup, 'Other', 'mail', []);
  }

  CategoryGroup groupOf(String categoryId) => group(category(categoryId).group);

  /// The choices of a field: its own, or a list of the catalogue it names.
  List<Object?> optionsOf(RegistryField field) => switch (field.json['options']) {
    final List<Object?> own => own,
    _ => _options[field.json['optionsFrom']] ?? const [],
  };

  /// The same registry with these categories of the server over the built-in
  /// ones. One with a built-in id changes only what it holds. What cannot be
  /// read is left out, as `createRegistry` of the engine does.
  Registry withCategories(Iterable<Object?> stored) => Registry._(
    fields: fields,
    formGroups: formGroups,
    builtIn: _builtIn,
    groups: groups,
    options: _options,
    fonts: fonts,
    added: {
      for (final raw in stored)
        if (raw is Map && isCategoryId(raw['id']))
          raw['id']! as String: mapOf(raw),
    },
  );

  static final _id = RegExp(r'^[a-z][a-z0-9_]{1,31}$');
  static final _icon = RegExp(r'^[a-z0-9]+(?:-[a-z0-9]+)*$');
  static final _ageKey = RegExp(r'^(?:other|[1-9]\d{0,2})$');

  /// Whether this can be the id of a category, known here or not.
  static bool isCategoryId(Object? id) => id is String && _id.hasMatch(id);

  static const _bare = CategorySpec._({
    'id': generalId,
    'group': otherGroup,
    'form': {
      'required': ['name1', 'date'],
    },
  });

  // ---- reading a stored category (web/engine/schema/category.js) ----

  static const _labelMax = 40;
  static const _hintMax = 120;
  static const _headlineMax = 80;
  static const _mostSuggestions = 12;
  static const _variants = [
    'single',
    'couple',
    'child',
    'childSingle',
    'childCouple',
  ];
  static const _alwaysRequired = ['name1', 'date'];

  /// [base] is the built-in category of the same id. Without one the gaps are
  /// filled from [general], the general invitation.
  CategorySpec _complete(JsonMap raw, CategorySpec? base, CategorySpec general) {
    final start =
        base?.json ??
        {
          'id': raw['id'],
          'group': otherGroup,
          'icon': 'mail',
          'hosts': const ['single', 'couple'],
          'order': 1000,
          'form': {
            'startOff': const <Object?>[],
            'variants': const <String, Object?>{},
            'required': general.form['required'],
            'optional': general.form['optional'],
          },
          'copy': {
            for (final lang in const ['en', 'hi'])
              lang: {
                'headline': mapOf(mapOf(general.json['copy'])[lang])['headline'],
              },
          },
          'eventSuggestions': const <Object?>[],
        };
    final merged = merge(start, _read(raw));
    final form = mapOf(merged['form']);
    final order = [for (final field in fields) field.id];
    final required = {..._alwaysRequired, ...textsOf(form['required'])}.toList()
      ..sort((a, b) => order.indexOf(a).compareTo(order.indexOf(b)));
    return CategorySpec._({
      ...merged,
      'label': merged['label'] ?? raw['id'],
      'form': {
        ...form,
        'required': required,
        'optional': [
          for (final id in textsOf(form['optional']))
            if (!required.contains(id)) id,
        ],
      },
    });
  }

  /// The usable parts of a stored category.
  JsonMap _read(JsonMap raw) {
    final hosts = _ids(raw['hosts'], [for (final h in Hosts.values) h.id]);
    final order = raw['order'];
    final icon = raw['icon'];
    return {
      if (raw['group'] case final String group)
        'group': _groupIds.contains(group) ? group : otherGroup,
      'label': ?_both(raw['label'], _labelMax),
      if (icon is String && icon.length <= 40 && _icon.hasMatch(icon))
        'icon': icon,
      if (hosts != null && hosts.isNotEmpty) 'hosts': hosts,
      if (order is num && order.isFinite && order >= 0)
        'order': order > 100000 ? 100000 : order,
      if (raw['form'] case final Map form) 'form': _readForm(mapOf(form)),
      'copy': ?_keys(
        raw['copy'],
        const ['en', 'hi'],
        (words, _) => words is Map ? _readCopy(words) : null,
      ),
      'eventSuggestions': ?_suggestions(raw['eventSuggestions']),
    };
  }

  JsonMap _readForm(JsonMap raw) {
    final ids = [for (final field in fields) field.id];
    final switches = [
      for (final field in fields)
        if (field.isSwitch) field.id,
    ];
    final required = raw['required'];
    final optional = raw['optional'];
    return {
      // A switch is always answered. One listed as required is simply asked.
      if (_ids(required, ids) case final known?)
        'required': [
          for (final id in known)
            if (!switches.contains(id)) id,
        ],
      if (optional is List)
        'optional': _ids([
          ...optional,
          ...listOf(required).where(switches.contains),
        ], ids),
      'startOff': ?_ids(raw['startOff'], switches),
      ..._readWords(raw),
      'variants': ?_keys(
        raw['variants'],
        _variants,
        (variant, _) => {
          ..._readWords(mapOf(variant)),
          'eventSuggestions': ?_suggestions(
            variant is Map ? variant['eventSuggestions'] : null,
          ),
        },
      ),
    };
  }

  JsonMap _readWords(JsonMap raw) {
    final ids = _fieldsById.keys;
    JsonMap? labels(Object? value, Iterable<String> keys) =>
        _keys(value, keys, (label, _) => _both(label, _labelMax));
    return {
      'titles': ?labels(raw['titles'], [for (final g in formGroups) g.id]),
      'labels': ?labels(raw['labels'], ids),
      'hints': ?_keys(raw['hints'], ids, (hint, _) => _text(hint, _hintMax)),
      'examples': ?_keys(raw['examples'], ids, (example, id) {
        final field = _fieldsById[id]!;
        final longest = field.max == 0 || field.max > _hintMax
            ? _hintMax
            : field.max;
        return _text(example, field.type == 'number' ? 3 : longest);
      }),
      'options': ?_keys(
        raw['options'],
        ids,
        (names, id) => labels(names, [
          for (final option in listOf(_fieldsById[id]!.json['options']))
            if (option is Map && option['id'] is String) option['id'] as String,
        ]),
      ),
      'suggested': ?_keys(
        raw['suggested'],
        const ['time'],
        (time, _) => isTime(time) ? time : null,
      ),
      'addEvent': ?_both(raw['addEvent'], _labelMax),
    };
  }

  /// Of the words of the page the app needs the line under the names only.
  static JsonMap _readCopy(Map<Object?, Object?> raw) {
    String? line(Object? value, String _) {
      final text = _text(value, _headlineMax);
      return text == null || text.isEmpty ? null : text;
    }

    final byAge = raw['headlineWithAge'];
    return {
      'headline': ?line(raw['headline'], ''),
      if (byAge is Map)
        'headlineWithAge': _keys(byAge, [
          for (final key in byAge.keys)
            if (key is String && _ageKey.hasMatch(key)) key,
        ], line),
    };
  }

  static List<JsonMap>? _suggestions(Object? value) => value is! List
      ? null
      : [
          for (final event in value.take(_mostSuggestions))
            if (_both(event is Map ? event['title'] : null, 80)
                case final title?)
              {
                'title': title,
                'time': event is Map && isTime(event['time'])
                    ? event['time']
                    : '',
                'dayOffset': switch (event is Map ? event['dayOffset'] : null) {
                  final num day
                      when day.isFinite &&
                          day == day.truncate() &&
                          day.abs() <= 30 =>
                    day.toInt(),
                  _ => 0,
                },
              },
        ];

  /// The entries of a map whose key is known and whose value can be read.
  static JsonMap? _keys(
    Object? raw,
    Iterable<String> keys,
    Object? Function(Object? value, String key) read,
  ) => raw is! Map
      ? null
      : {
          for (final key in keys)
            if (raw.containsKey(key)) key: ?read(raw[key], key),
        };

  static String? _text(Object? value, int max) =>
      value is String ? cleanText(value, max) : null;

  /// `{en, hi}`; a single text, or a text in one language, is used for both.
  static JsonMap? _both(Object? value, int max) {
    final given = value is Map ? value : {'en': value};
    final en = _text(given['en'], max) ?? '';
    final hi = _text(given['hi'], max) ?? '';
    if (en.isEmpty && hi.isEmpty) return null;
    return {'en': en.isEmpty ? hi : en, 'hi': hi.isEmpty ? en : hi};
  }

  static List<String>? _ids(Object? value, Iterable<String> known) =>
      value is! List
      ? null
      : {
          for (final id in value)
            if (id is String && known.contains(id)) id,
        }.toList();
}
