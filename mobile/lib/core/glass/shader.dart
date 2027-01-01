import 'dart:ui' as ui;

import 'package:flutter/foundation.dart';

/// Loads the lens once. Await [load] before `runApp`; until it is there, glass is drawn as frost.
abstract final class GlassShader {
  static ui.FragmentProgram? _program;
  static ui.FragmentProgram? get program => _program;

  static Future<void> load() async {
    if (!ui.ImageFilter.isShaderFilterSupported || _program != null) return;
    try {
      _program = await ui.FragmentProgram.fromAsset('shaders/glass_lens.frag');
    } catch (error, stack) {
      FlutterError.reportError(FlutterErrorDetails(exception: error, stack: stack, library: 'glass'));
    }
  }
}
