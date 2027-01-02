import 'dart:convert';

import 'package:flutter/services.dart';

import '../models/catalog.dart';
import '../models/registry.dart';

/// The catalogue that comes with the app, read once. With it come the
/// categories and form fields, which the whole app works with from then on.
class BundledCatalog {
  BundledCatalog({AssetBundle? bundle, this.path = 'assets/catalog.json'})
    : _bundle = bundle ?? rootBundle;

  final AssetBundle _bundle;
  final String path;
  Future<Catalog>? _catalog;

  Future<Catalog> load() => _catalog ??= _read();

  Future<Catalog> _read() async {
    final text = await _bundle.loadString(path, cache: false);
    final catalog = Catalog.fromJson(jsonDecode(text) as Map<String, Object?>);
    // Categories of the server, once they are there, are not forgotten for it.
    if (!Registry.isReady) Registry.current = catalog.registry;
    return catalog;
  }
}
