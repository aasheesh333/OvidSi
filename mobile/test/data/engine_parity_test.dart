import 'dart:convert';
import 'dart:io';

import 'package:flutter_test/flutter_test.dart';
import 'package:intl/date_symbol_data_local.dart';
import 'package:ovidsi/data/data.dart';

/// The app and the page engine must read every document the same way. The cases
/// are written by fixtures/make_engine_cases.mjs.
void main() {
  final cases = jsonDecode(
    File('test/data/fixtures/engine_cases.json').readAsStringSync(),
  ) as Map<String, Object?>;
  List<Map<String, Object?>> list(String key) =>
      (cases[key]! as List).cast<Map<String, Object?>>();

  setUpAll(() => initializeDateFormatting('hi'));

  for (final (index, entry) in list('details').indexed) {
    test('details $index', () {
      final raw = entry['raw'] as Map<String, Object?>?;
      final details = Details.fromFirestore(raw);
      expect(details.toFirestore(), entry['clean']);
      expect(details.normalized(), details);
    });
  }

  for (final (index, entry) in list('templates').indexed) {
    test('template $index', () {
      final clean = entry['clean']! as Map<String, Object?>;
      final spec = TemplateSpec.fromMap(entry['raw']! as Map<String, Object?>);
      final again = TemplateSpec.fromMap(clean);
      expect(spec.id, clean['id']);
      expect(spec.name, again.name);
      expect(spec.occasions, again.occasions);
      expect(spec.style, again.style);
      expect(spec.tier, again.tier);
      expect(spec.order, again.order);
      expect(spec.reveal, again.reveal);
      expect(spec.ambient, again.ambient);
      expect(spec.nightCards, again.nightCards);
      expect(spec.palette.ink, again.palette.ink);
      expect(spec.palette.surface, again.palette.surface);
      expect(spec.fonts.display, again.fonts.display);
      expect(spec.nameBox.x, again.nameBox.x);
      expect(spec.nameBox.w, again.nameBox.w);
      expect(spec.nameBox.lightText, again.nameBox.lightText);
      expect(spec.defaults.events.length, again.defaults.events.length);
    });
  }

  test('date labels', () {
    for (final entry in list('dates')) {
      final date = entry['date']! as String;
      expect(longDate(date), entry['en']);
      expect(longDate(date, InviteLanguage.hindi), entry['hi']);
    }
  });

  test('time labels', () {
    for (final entry in list('times')) {
      final time = entry['time']! as String;
      expect(clockTime(time), entry['en']);
      expect(clockTime(time, InviteLanguage.hindi), entry['hi']);
    }
  });

  test('default headlines', () {
    for (final entry in list('headlines')) {
      expect(
        defaultHeadline(
          termOf(Occasion.values, entry['occasion'])!,
          age: entry['age']! as int,
        ),
        entry['en'],
      );
    }
  });

  test('occasions', () {
    expect([
      for (final o in Occasion.values)
        {
          'id': o.id,
          'label': o.label,
          'group': o.group.id,
          'hosts': o.hosts.id,
          'icon': o.icon,
        },
    ], cases['occasions']);
  });

  test('old template ids', () {
    final aliases = cases['aliases']! as Map<String, Object?>;
    final catalog = Catalog.fromJson({
      'templates': <Object?>[],
      'aliases': aliases['table'],
    });
    for (final MapEntry(:key, :value)
        in (aliases['today']! as Map<String, Object?>).entries) {
      expect(catalog.currentId(key), value);
    }
  });
}
