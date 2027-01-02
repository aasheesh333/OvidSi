import 'dart:ui' show Color;

import 'package:flutter/foundation.dart';

import 'dates.dart';
import 'extra.dart';
import 'json.dart';
import 'registry.dart';
import 'template_legacy.dart';
import 'text.dart';
import 'vocabulary.dart';

@immutable
class TemplatePalette {
  const TemplatePalette({
    required this.ink,
    required this.accent,
    required this.surface,
    required this.wash,
    required this.deep,
    required this.onDeep,
  });

  final Color ink;
  final Color accent;
  final Color surface;
  final Color wash;
  final Color deep;
  final Color onDeep;
}

@immutable
class TemplateFonts {
  const TemplateFonts({
    required this.display,
    required this.heading,
    required this.upper,
    required this.scale,
  });

  /// Keys of the font list of the engine; the bundled files are
  /// `assets/fonts/<key>-<weight>.ttf`.
  final String display;
  final String heading;

  /// The names are set in capitals.
  final bool upper;
  final double scale;
}

@immutable
class ArtLayer {
  const ArtLayer({required this.src, required this.depth, required this.anim});

  final String src;
  final double depth;
  final String anim;

  /// The id of a picture uploaded in the admin panel, or null when the picture
  /// is bundled.
  String? get assetId => src.startsWith('db:') ? src.substring(3) : null;

  String? get bundledPath => assetId == null ? 'assets/engine/art/$src' : null;
}

/// Where the names sit on the 390 x 560 hero, in percent of its size.
@immutable
class NameBox {
  const NameBox({
    required this.x,
    required this.y,
    required this.w,
    required this.h,
    required this.depth,
    required this.lightText,
  });

  final double x;
  final double y;
  final double w;
  final double h;
  final double depth;
  final bool lightText;
}

/// A function suggested by a template, a number of days from the main date.
@immutable
class TemplateEvent {
  const TemplateEvent({
    required this.title,
    required this.dayOffset,
    required this.time,
    required this.venue,
    required this.dress,
  });

  final String title;
  final int dayOffset;
  final String time;
  final String venue;
  final String dress;
}

@immutable
class TemplateDefaults {
  const TemplateDefaults({
    this.blessing = '',
    this.welcome = '',
    this.dressCode = '',
    this.nearby = '',
    this.events = const [],
  });

  final String blessing;
  final String welcome;
  final String dressCode;
  final String nearby;
  final List<TemplateEvent> events;
}

/// A design (contract section 6), from the bundled catalogue or from
/// Firestore. Both are read the same way.
@immutable
class TemplateSpec {
  const TemplateSpec._({
    required this.id,
    required this.kind,
    required this.name,
    required this.subtitle,
    required this.occasions,
    required this.hosts,
    required this.style,
    required this.tier,
    required this.order,
    required this.palette,
    required this.fonts,
    required this.layers,
    required this.nameBox,
    required this.nightCards,
    required this.reveal,
    required this.ambient,
    required this.defaults,
    required this.needs,
    required this.extraFields,
    required this.hides,
    required this.sampleNames,
    required this.isBundled,
    required this.json,
  });

  /// Fills every gap and never throws. Reads a design the way the page engine
  /// does (`normalizeTemplate`), with the fields and fonts of [registry].
  factory TemplateSpec.fromMap(
    Map<String, Object?> given, {
    String? id,
    bool isBundled = false,
    Registry? registry,
  }) {
    final known = registry ?? Registry.current;
    final raw = isLegacyTemplate(given) ? fromLegacyTemplate(given) : given;
    final templateId = id ?? _string(raw['id'], 'custom');
    final palette = _map(raw['palette']);
    final fonts = _map(raw['fonts']);
    final box = _map(raw['nameBox']);
    final defaults = _map(raw['defaults']);
    final sample = _map(raw['sample']);
    final ink = _color(palette['ink'], const Color(0xFF6E1F12));
    final night = raw['card'] == 'night';
    // A category nobody knows here is kept: it may come from the server.
    final occasions = {
      for (final id in _list(raw['occasions']))
        if (Registry.isCategoryId(id)) Occasion(id! as String),
    }.take(_mostOccasions).toList();
    String font(Object? key) =>
        key is String && (known.fonts.isEmpty || known.fonts.containsKey(key))
        ? _string(key, 'playfair')
        : 'playfair';
    final display = font(fonts['display']);
    final lettering = mapOf(known.fonts[display]);
    // What a host types or chooses. A switch is theirs alone to turn.
    bool isContent(Object? id) =>
        id is String && !(known.field(id)?.isSwitch ?? true);
    String words(String field) => cleanText(
      defaults[field],
      known.limit(field),
      lines: known.field(field)?.isLong ?? false,
    );
    String part(Map<Object?, Object?> event, String name) =>
        cleanText(event[name], known.limit('events', name));
    final layers = [
      for (final layer in _list(_map(raw['art'])['layers']))
        if (_isLayerSrc(_map(layer)['src']))
          ArtLayer(
            src: _map(layer)['src']! as String,
            depth: _number(_map(layer)['depth'], 0, 1, 0.3),
            anim: _string(_map(layer)['anim'], 'none'),
          ),
    ];
    return TemplateSpec._(
      id: templateId,
      kind: raw['kind'] == 'custom' ? 'custom' : 'scene',
      name: _string(cleanText(raw['name'], 80), 'Untitled'),
      subtitle: cleanText(raw['subtitle'], 120),
      occasions: List.unmodifiable(
        occasions.isEmpty ? [Occasion.wedding] : occasions,
      ),
      hosts: termOf(Hosts.values, raw['hosts']) ?? Hosts.couple,
      style: termOf(TemplateStyle.values, raw['style']) ?? TemplateStyle.palace,
      tier: termOf(Tier.values, raw['tier']) ?? Tier.pro,
      order: _number(raw['order'], 0, 1000000, 9999).toInt(),
      palette: TemplatePalette(
        ink: ink,
        accent: _color(palette['accent'], const Color(0xFFC6922E)),
        surface: _color(palette['surface'], const Color(0xFFFBF6EC)),
        wash: _color(
          palette['wash'],
          Color.lerp(ink, const Color(0xFFFFFFFF), 0.35)!,
        ),
        deep: _color(
          palette['deep'],
          Color.lerp(ink, const Color(0xFF000000), 0.45)!,
        ),
        onDeep: _color(palette['onDeep'], const Color(0xFFFFF6EA)),
      ),
      fonts: TemplateFonts(
        display: display,
        heading: font(fonts['heading']),
        upper: fonts['upper'] == true && lettering['upperOk'] != false,
        scale: _number(
          fonts['scale'],
          0.5,
          2.5,
          lettering['baseScale'] is num ? lettering['baseScale']! as num : 1,
        ),
      ),
      layers: List.unmodifiable(layers),
      nameBox: NameBox(
        x: _number(box['x'], 10, 90, 50),
        y: _number(box['y'], 8, 80, 48),
        w: _number(box['w'], 20, 96, 62),
        h: _number(box['h'], 10, 60, 30),
        depth: _number(
          box['depth'],
          0,
          1,
          layers.length == 1 ? layers.first.depth : 0.3,
        ),
        lightText: box['tone'] == 'light' || (box['tone'] != 'dark' && night),
      ),
      nightCards: night,
      reveal: termOf(Reveal.values, raw['reveal']) ?? Reveal.doors,
      ambient: termOf(Ambient.values, raw['ambient']) ?? Ambient.none,
      defaults: TemplateDefaults(
        blessing: words('blessing'),
        welcome: words('welcome'),
        dressCode: words('dressCode'),
        nearby: words('nearby'),
        events: [
          for (final event
              in _list(defaults['events']).take(_mostEvents).map(_map))
            if (part(event, 'title').isNotEmpty)
              TemplateEvent(
                title: part(event, 'title'),
                dayOffset: _number(event['dayOffset'], -30, 30, 0).toInt(),
                time: isTime(event['time']) ? event['time']! as String : '',
                venue: part(event, 'venue'),
                dress: part(event, 'dress'),
              ),
        ],
      ),
      needs: List.unmodifiable({
        for (final id in _list(raw['needs']))
          if (isContent(id)) id! as String,
      }),
      extraFields: List.unmodifiable(
        normalizeExtraFields(raw['extraFields'], registry: known),
      ),
      hides: Map.unmodifiable({
        // Listed twice, the first reason counts.
        for (final entry in _list(raw['hides']).reversed.map(_map))
          if (isContent(entry['field']) && !_alwaysShown.contains(entry['field']))
            entry['field']! as String: cleanText(entry['why'], 200),
      }),
      sampleNames: [
        for (final key in ['name1', 'name2'])
          if (cleanText(sample[key], 60).isNotEmpty) cleanText(sample[key], 60),
      ],
      isBundled: isBundled,
      json: Map.unmodifiable(_plainJson({...given, 'id': templateId})),
    );
  }

  final String id;

  /// `scene`: pictures, colours and a name box, and the engine draws the
  /// page. `custom`: the design brings its own page (contract section 11.3).
  final String kind;
  final String name;
  final String subtitle;

  /// The categories it is made for. One this app does not know yet is kept.
  final List<Occasion> occasions;
  final Hosts hosts;
  final TemplateStyle style;
  final Tier tier;
  final int order;
  final TemplatePalette palette;
  final TemplateFonts fonts;
  final List<ArtLayer> layers;
  final NameBox nameBox;
  final bool nightCards;
  final Reveal reveal;
  final Ambient ambient;
  final TemplateDefaults defaults;

  /// Fields that must be filled before this design can go live, beyond what
  /// the occasion requires (contract section 11.2).
  final List<String> needs;

  /// Questions only this design asks. The answers are in `details.extra`.
  final List<ExtraField> extraFields;

  /// Fields this design leaves out of the page, each with its reason.
  final Map<String, String> hides;

  /// Fictional names to show on the poster before the person has typed any.
  final List<String> sampleNames;

  /// Comes with the app, so its poster and blur are bundled too.
  final bool isBundled;

  /// The document as plain JSON, for the preview page, which reads it itself.
  final Map<String, Object?> json;

  bool get isPro => tier == Tier.pro;
  bool get isCustom => kind == 'custom';

  /// Brings its own page, which the list of designs leaves out for its size.
  bool get lacksLayout => isCustom && json['layout'] == null;

  /// The pictures it needs from the server: those uploaded in the admin panel.
  List<String> get assetIds => [
    for (final layer in layers) ?layer.assetId,
  ];

  Set<OccasionGroup> get groups => {for (final o in occasions) o.group};

  /// The hero without names, 780 x 1120. null for a design added in the admin
  /// panel: draw its [layers] instead.
  String? get posterAsset => isBundled ? 'assets/posters/$id.webp' : null;

  /// The blurred backdrop, 48 x 69, to be scaled up.
  String? get blurAsset => isBundled ? 'assets/blur/$id.webp' : null;

  @override
  bool operator ==(Object other) =>
      other is TemplateSpec &&
      other.id == id &&
      other.isBundled == isBundled &&
      _deepEquals(other.json, json);

  @override
  int get hashCode => Object.hash(id, isBundled, name, order);

  static bool _deepEquals(Object? a, Object? b) {
    if (a is Map && b is Map) {
      return a.length == b.length &&
          a.keys.every((k) => b.containsKey(k) && _deepEquals(a[k], b[k]));
    }
    if (a is List && b is List) {
      return a.length == b.length &&
          [for (var i = 0; i < a.length; i++) i]
              .every((i) => _deepEquals(a[i], b[i]));
    }
    return a == b;
  }

  /// Drops what JSON cannot hold, such as Firestore timestamps.
  static Map<String, Object?> _plainJson(Map<Object?, Object?> map) => {
    for (final MapEntry(:key, :value) in map.entries)
      if (_isJson(value)) '$key': _plain(value),
  };

  static bool _isJson(Object? v) =>
      v == null ||
      v is String ||
      v is num ||
      v is bool ||
      v is List ||
      v is Map;

  static Object? _plain(Object? value) => switch (value) {
    Map() => _plainJson(value),
    List() => [for (final item in value.where(_isJson)) _plain(item)],
    _ => value,
  };

  static Map<Object?, Object?> _map(Object? value) =>
      value is Map ? value : const {};
  static List<Object?> _list(Object? value) => value is List ? value : const [];
  static String _string(Object? value, String fallback) =>
      value is String && value.isNotEmpty ? value : fallback;

  static double _number(Object? value, num min, num max, num fallback) =>
      (value is num && value.isFinite ? value.clamp(min, max) : fallback)
          .toDouble();

  static final _hex = RegExp(r'^#[0-9A-Fa-f]{6}$');
  static Color _color(Object? value, Color fallback) =>
      value is String && _hex.hasMatch(value)
      ? Color(0xFF000000 | int.parse(value.substring(1), radix: 16))
      : fallback;

  static const _mostOccasions = 40;
  static const _mostEvents = 12;

  /// Without these a page is no invitation, so no design can leave them out.
  static const _alwaysShown = {'name1', 'name2', 'date'};

  static final _layerFile = RegExp(
    r'^(?!.*\.\.)[A-Za-z0-9_-]+(?:/[A-Za-z0-9_-]+)*\.(?:webp|png|jpg|jpeg|svg|avif)$',
  );
  static final _dbAsset = RegExp(r'^db:[A-Za-z0-9_-]{1,128}$');
  static bool _isLayerSrc(Object? value) =>
      value is String &&
      (_layerFile.hasMatch(value) || _dbAsset.hasMatch(value));
}
