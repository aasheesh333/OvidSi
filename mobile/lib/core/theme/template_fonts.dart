/// Native fonts for the names shown on a poster. Keys are those of `web/engine/fonts.js`, used in a template's
/// `fonts.display` and `fonts.heading`.
abstract final class TemplateFonts {
  static const _families = {
    'playfair': 'OV Classic',
    'cinzel': 'OV Roman',
    'great_vibes': 'OV Vow',
    'cormorant': 'OV Garden',
    'marcellus': 'OV Temple',
    'italiana': 'OV Atelier',
    'pinyon': 'OV Letter',
    'yeseva': 'OV Bloom',
    'bodoni': 'OV Vogue',
    'limelight': 'OV Deco',
    'fredoka': 'OV Play',
    'baloo': 'OV Gola',
    'rozha': 'OV Mahal',
    'tiro': 'OV Patra',
    'amita': 'OV Kalam',
    'jakarta': 'OV Sans',
    'mukta': 'OV Hindi Sans',
  };

  /// The font that draws Devanagari for each font, as in `web/engine/fonts.js`: a partner, or the font itself.
  static const _devanagari = {
    'playfair': 'tiro',
    'cinzel': 'rozha',
    'great_vibes': 'amita',
    'cormorant': 'tiro',
    'marcellus': 'tiro',
    'italiana': 'tiro',
    'pinyon': 'amita',
    'yeseva': 'rozha',
    'bodoni': 'rozha',
    'limelight': 'rozha',
    'fredoka': 'baloo',
    'jakarta': 'mukta',
    'baloo': 'baloo',
    'rozha': 'rozha',
    'tiro': 'tiro',
    'amita': 'amita',
    'mukta': 'mukta',
  };

  /// Font family for a key. Unknown keys get the heading serif.
  static String family(String key) => _families[key] ?? _families['playfair']!;

  static List<String> fallback(String key) => [_families[_devanagari[key]] ?? _families['rozha']!, _families['mukta']!];
}
