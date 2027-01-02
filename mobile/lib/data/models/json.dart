/// Reading plain JSON that may hold anything. Mirrors web/engine/schema/shape.js.
library;

typedef JsonMap = Map<String, Object?>;

/// The map itself, or an empty one for anything else.
JsonMap mapOf(Object? value) => value is Map<String, Object?>
    ? value
    : value is Map
    ? {for (final entry in value.entries) '${entry.key}': entry.value}
    : const {};

List<Object?> listOf(Object? value) => value is List ? value : const [];

/// The texts of a list, in order and without anything else.
List<String> textsOf(Object? value) => [
  for (final item in listOf(value))
    if (item is String) item,
];

/// The English words of `{en, hi}`. null when there are none.
String? englishOf(Object? value) => switch (value) {
  final String text => text,
  {'en': final String text} => text,
  _ => null,
};

/// [over] on top of [base]. Maps are merged, everything else is replaced.
JsonMap merge(JsonMap base, JsonMap over) {
  final result = {...base};
  for (final MapEntry(:key, :value) in over.entries) {
    final under = result[key];
    result[key] = value is Map && under is Map
        ? merge(mapOf(under), mapOf(value))
        : value;
  }
  return result;
}
