import 'package:flutter/foundation.dart';

import 'template.dart';
import 'vocabulary.dart';

/// Every design the app knows, in order, and how an id (old or new) finds its
/// design.
@immutable
class Catalog {
  const Catalog({
    required this.templates,
    this.exactAliases = const {},
    this.suffixAliases = const {},
  });

  /// Reads `assets/catalog.json`, which the web build writes.
  factory Catalog.fromJson(Map<String, Object?> json) {
    final aliases = json['aliases'];
    Map<String, String> table(String key) => {
      if (aliases is Map && aliases[key] is Map)
        for (final MapEntry(:key, :value) in (aliases[key]! as Map).entries)
          '$key': '$value',
    };
    return Catalog(
      templates: _sorted([
        for (final spec in json['templates'] as List? ?? const [])
          TemplateSpec.fromMap(
            (spec as Map).cast<String, Object?>(),
            isBundled: true,
          ),
      ]),
      exactAliases: table('exact'),
      suffixAliases: table('bySuffix'),
    );
  }

  final List<TemplateSpec> templates;
  final Map<String, String> exactAliases;
  final Map<String, String> suffixAliases;

  /// Adds live designs from Firestore. One with a known id takes the place of
  /// the bundled design.
  Catalog merge(List<TemplateSpec> live) {
    final replaced = {for (final spec in live) spec.id};
    return Catalog(
      templates: _sorted([
        ...live,
        for (final spec in templates)
          if (!replaced.contains(spec.id)) spec,
      ]),
      exactAliases: exactAliases,
      suffixAliases: suffixAliases,
    );
  }

  /// The id used today for [id].
  String currentId(String id) {
    final exact = exactAliases[id];
    if (exact != null) return exact;
    // Old ids carried a collection name in front of the first underscore.
    final cut = id.indexOf('_');
    return cut < 0 ? id : suffixAliases[id.substring(cut + 1)] ?? id;
  }

  TemplateSpec? find(String id) => _byId(id) ?? _byId(currentId(id));

  List<TemplateSpec> forOccasion(Occasion occasion) => [
    for (final spec in templates)
      if (spec.occasions.contains(occasion)) spec,
  ];

  List<TemplateSpec> forGroup(OccasionGroup group) => [
    for (final spec in templates)
      if (spec.groups.contains(group)) spec,
  ];

  TemplateSpec? _byId(String id) {
    for (final spec in templates) {
      if (spec.id == id) return spec;
    }
    return null;
  }

  static List<TemplateSpec> _sorted(List<TemplateSpec> specs) =>
      List.unmodifiable(
        specs..sort((a, b) {
          final order = a.order.compareTo(b.order);
          return order != 0 ? order : a.name.compareTo(b.name);
        }),
      );
}
