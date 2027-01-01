/// Templates published from the old admin screen. Mirrors web/engine/legacy.js.
library;

const _templateKeys = [
  'primaryHex',
  'artworkKey',
  'openingStyle',
  'culture',
  'fontStyle',
];

bool isLegacyTemplate(Map<String, Object?> raw) =>
    raw['palette'] == null &&
    raw['art'] == null &&
    _templateKeys.any(raw.containsKey);

const _styleByCulture = {
  'SACRED_TEMPLE': 'temple',
  'ROYAL_INDIAN': 'palace',
  'NIKAH_WALIMA': 'nikah',
  'CLASSIC_FLORAL': 'floral',
  'DESTINATION': 'destination',
};

// Each old painting lives on as the art of the template that kept it.
const _artByKey = {
  'royal_indian': (
    template: 'sacred_mandir_classic',
    nameBox: {'x': 50, 'y': 55, 'w': 36, 'h': 29},
    wash: '#D25E3A',
  ),
  'nikah_heritage': (
    template: 'emerald_noor_nikah',
    nameBox: {'x': 50, 'y': 50, 'w': 42, 'h': 36},
    wash: '#78A574',
  ),
  'ivory_floral': (
    template: 'blush_peony',
    nameBox: {'x': 50, 'y': 48, 'w': 62, 'h': 27},
    wash: '#C9707F',
  ),
  'destination_sunset': (
    template: 'udaipur_lakeside_resort',
    nameBox: {'x': 50, 'y': 27, 'w': 72, 'h': 26},
    wash: '#CC6A48',
  ),
};

Map<String, Object?> fromLegacyTemplate(Map<String, Object?> raw) {
  final art = _artByKey[raw['artworkKey']] ?? _artByKey['royal_indian']!;
  return {
    'id': raw['id'] ?? raw['templateId'],
    'name': raw['name'] ?? raw['templateName'],
    'subtitle': raw['subtitle'],
    'occasions': ['wedding'],
    'hosts': 'couple',
    'style': _styleByCulture[raw['culture']],
    'tier': raw['tier'],
    'palette': {
      'ink': raw['primaryHex'],
      'accent': raw['accentHex'],
      'surface': raw['surfaceHex'],
      'wash': art.wash,
    },
    'fonts': {
      'display': raw['fontStyle'],
      'upper': raw['fontStyle'] == 'cinzel',
    },
    'art': {
      'layers': [
        {'src': '${art.template}/back.webp', 'depth': 0.15, 'anim': 'none'},
      ],
    },
    'nameBox': art.nameBox,
    'reveal': raw['openingStyle'],
    'ambient': raw['ambientEffect'],
  };
}
