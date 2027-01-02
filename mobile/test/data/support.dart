import 'dart:convert';
import 'dart:io';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:ovidsi/data/data.dart';
import 'package:ovidsi/data/demo/demo_backend.dart';

/// The catalogue that comes with the app, as the web build wrote it.
final bundledJson =
    jsonDecode(File('assets/catalog.json').readAsStringSync())
        as Map<String, Object?>;

/// The categories and the fields of the form, as the app has them once it has
/// started. flutter_test_config.dart calls this before every test file here.
void useBundledRegistry() => Registry.current = Registry.fromJson(bundledJson);

Map<String, Object?> templateJson(
  String id, {
  String tier = 'free',
  List<String> occasions = const ['wedding'],
  String hosts = 'couple',
  String style = 'temple',
  int order = 10,
  Map<String, Object?> defaults = const {},
}) => {
  'id': id,
  'name': id,
  'subtitle': 'A design',
  'occasions': occasions,
  'hosts': hosts,
  'style': style,
  'tier': tier,
  'order': order,
  'defaults': defaults,
};

/// A few designs, with the categories and fields of the real catalogue.
final testCatalog = Catalog.fromJson({
  ...bundledJson,
  'templates': [
    templateJson(
      'sacred_mandir_classic',
      defaults: {
        'blessing': 'With joy',
        'events': [
          {'title': 'Haldi', 'dayOffset': -1, 'time': '10:30'},
          {'title': 'Wedding', 'dayOffset': 0, 'time': '18:00'},
        ],
      },
    ),
    templateJson('velvet', tier: 'pro', order: 20),
    templateJson(
      'pehla_tara',
      occasions: ['birthday'],
      hosts: 'single',
      style: 'kids',
      order: 30,
    ),
    templateJson('night', occasions: ['sangeet'], order: 40),
  ],
  'aliases': {
    'exact': {'royal_indian_pro': 'velvet'},
    'bySuffix': {'royal_imperial': 'velvet'},
  },
});

DemoBackend demoBackend({
  bool signedIn = true,
  bool pro = false,
  bool seeded = true,
  AdOutcome adOutcome = AdOutcome.earned,
}) => DemoBackend(
  signedIn: signedIn,
  pro: pro,
  seeded: seeded,
  adOutcome: adOutcome,
  catalog: testCatalog,
  now: DateTime(2027),
  pause: Duration.zero,
);

ProviderContainer containerFor(Backend backend) {
  TestWidgetsFlutterBinding.ensureInitialized(); // For the app's visibility.
  final container = ProviderContainer(
    retry: noRetry,
    overrides: [backendProvider.overrideWithValue(backend)],
  );
  addTearDown(container.dispose);
  return container;
}

/// Opens the streams the screens keep open.
Future<void> settle(ProviderContainer container) async {
  container
    ..listen(authUserProvider, (_, _) {})
    ..listen(catalogProvider, (_, _) {})
    ..listen(accountProvider, (_, _) {})
    ..listen(invitationsProvider, (_, _) {})
    ..listen(sitesProvider, (_, _) {});
  await pumpEventQueue();
}
