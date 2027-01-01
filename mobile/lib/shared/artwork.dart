import 'package:flutter/painting.dart';

import '../core/core.dart' show AmbientPalette;
import '../data/data.dart' hide TemplateFonts;
import 'kept_image.dart';

/// The pictures and the light of a design. Bundled designs have a poster and a blur picture in the app; designs added
/// in the admin panel have only their layers, which then stand in for both.
extension TemplateArtwork on TemplateSpec {
  AmbientPalette get light =>
      AmbientPalette(wash: palette.wash, deep: palette.deep, accent: palette.accent, onDeep: palette.onDeep);

  /// What `ArtworkBackdrop` and `GlassStill` want. null when the design has no picture at all.
  ImageProvider? blurImage(TemplateRepository pictures) {
    if (blurAsset case final asset?) return AssetImage(asset);
    if (layers.isEmpty) return null;
    return ResizeImage(layerImage(layers.first, pictures), width: 48);
  }

  /// The picture or pictures that make up the poster, lowest first.
  List<ImageProvider> posterImages(TemplateRepository pictures) => [
    if (posterAsset case final asset?)
      AssetImage(asset)
    else
      for (final layer in layers) layerImage(layer, pictures),
  ];

  static ImageProvider layerImage(ArtLayer layer, TemplateRepository pictures) => switch (layer.assetId) {
    final id? => KeptImage.of(pictures.assetUrl(id)),
    null => AssetImage(layer.bundledPath!),
  };
}
