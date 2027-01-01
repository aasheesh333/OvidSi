import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:ovidsi/data/repositories/bundled_catalog.dart';

/// Fails when artwork was added and `dart run config/sync_assets.dart` was not.
void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  test('every bundled design comes with its pictures', () async {
    final catalog = await BundledCatalog().load();
    final manifest = await AssetManifest.loadFromAssetBundle(rootBundle);
    final bundled = manifest.listAssets().toSet();
    expect(catalog.templates, isNotEmpty);
    expect(
      {
        'assets/engine/preview.html',
        'assets/engine/engine.js',
        for (final template in catalog.templates) ...[
          template.posterAsset,
          template.blurAsset,
          for (final layer in template.layers) ?layer.bundledPath,
        ],
      }.difference(bundled),
      isEmpty,
    );
  });
}
