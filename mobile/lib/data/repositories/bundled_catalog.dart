import 'dart:convert';

import 'package:flutter/services.dart';

import '../models/catalog.dart';

/// The catalogue that comes with the app, read once.
class BundledCatalog {
  BundledCatalog({AssetBundle? bundle, this.path = 'assets/catalog.json'})
    : _bundle = bundle ?? rootBundle;

  final AssetBundle _bundle;
  final String path;
  Future<Catalog>? _catalog;

  Future<Catalog> load() => _catalog ??= _read();

  Future<Catalog> _read() async {
    final text = await _bundle.loadString(path, cache: false);
    return Catalog.fromJson(jsonDecode(text) as Map<String, Object?>);
  }
}
