import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:shared_preferences/shared_preferences.dart';

import '../core/core.dart';

/// Small choices that belong to this phone, such as the strength of the glass. Nothing personal goes in here.
///
/// main() opens it before the first frame, so that no screen first shows one thing and then another. When the store
/// cannot be opened, the app runs on its defaults and choices last until it is closed.
abstract final class StoredChoices {
  static SharedPreferences? _store;

  static Future<void> open() async {
    try {
      // Never longer than a blink: the first frame waits for this.
      _store = await SharedPreferences.getInstance().timeout(const Duration(seconds: 2));
    } on Exception catch (error) {
      debugPrint('The choices on this phone could not be read: $error');
    }
  }

  static String? read(String key) {
    final value = _store?.get(key);
    return value is String ? value : null;
  }

  /// null forgets the choice.
  static Future<void> write(String key, String? value) async {
    if (value == null) {
      await _store?.remove(key);
    } else {
      await _store?.setString(key, value);
    }
  }
}

/// "Glass effects" in Account. null follows the phone and `config/app.glassAndroid`.
final glassLevelProvider = NotifierProvider<GlassLevelChoice, GlassLevel?>(GlassLevelChoice.new);

class GlassLevelChoice extends Notifier<GlassLevel?> {
  static const _key = 'glass';

  @override
  GlassLevel? build() => GlassLevel.parse(StoredChoices.read(_key));

  void choose(GlassLevel? level) {
    state = level;
    StoredChoices.write(_key, level?.name);
  }
}
