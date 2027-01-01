import 'dart:ui' as ui;

import 'package:flutter/foundation.dart';
import 'package:flutter/widgets.dart';

import 'shader.dart';

/// How a surface is drawn.
enum GlassTier {
  /// Bends the picture behind it. Small floating controls only.
  lens,

  /// Blur, tint and painted light.
  frost,

  /// Opaque with a border, for high contrast or when glass is switched off.
  solid,
}

/// The "Glass effects" choice in Account, and the value of `config/app.glassAndroid`.
enum GlassLevel {
  full,
  balanced,
  off;

  /// Reads a stored name. Anything unknown gives null, which means automatic.
  static GlassLevel? parse(String? name) => GlassLevel.values.where((l) => l.name == name).firstOrNull;
}

/// Put one above the app's navigator. Without it, glass uses the automatic level.
class GlassSettings extends InheritedWidget {
  const GlassSettings({super.key, this.level, this.androidDefault = GlassLevel.balanced, required super.child});

  /// The person's own choice; null follows the platform.
  final GlassLevel? level;

  /// What Android uses when the person has not chosen.
  final GlassLevel androidDefault;

  static GlassLevel levelOf(BuildContext context) {
    final settings = context.dependOnInheritedWidgetOfExactType<GlassSettings>();
    return settings?.level ??
        (defaultTargetPlatform == TargetPlatform.android
            ? settings?.androidDefault ?? GlassLevel.balanced
            : GlassLevel.full);
  }

  /// The tier for a surface at this place. Only [floating] controls are ever given the lens.
  static GlassTier tierOf(BuildContext context, {bool floating = false}) {
    final level = levelOf(context);
    if (level == GlassLevel.off || MediaQuery.highContrastOf(context)) return GlassTier.solid;
    final canBend = ui.ImageFilter.isShaderFilterSupported && GlassShader.program != null;
    return floating && level == GlassLevel.full && canBend ? GlassTier.lens : GlassTier.frost;
  }

  @override
  bool updateShouldNotify(GlassSettings old) => old.level != level || old.androidDefault != androidDefault;
}
