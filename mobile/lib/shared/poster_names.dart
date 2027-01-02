import 'dart:math' as math;
import 'dart:ui' as ui;

import 'package:flutter/foundation.dart';
import 'package:flutter/painting.dart';
import 'package:flutter/widgets.dart' show StringCharacters;

import '../core/core.dart' show TemplateFonts;
import '../data/data.dart' hide TemplateFonts;

/// The names to write on a poster, in the order the hosts chose.
@immutable
class PosterNames {
  const PosterNames(this.first, [this.second = '', this.joiner = '&']);

  /// What the finished page will show for these details. null while a name is missing.
  static PosterNames? ofDetails(Details details) {
    final first = details.name1.trim();
    if (details.hosts == Hosts.single) return first.isEmpty ? null : PosterNames(first);
    final second = details.name2.trim();
    if (first.isEmpty || second.isEmpty) return null;
    // As on the finished page, whose words follow the language of the invitation.
    final joiner = details.language == InviteLanguage.hindi ? 'और' : '&';
    return details.hostSide == HostSide.second
        ? PosterNames(second, first, joiner)
        : PosterNames(first, second, joiner);
  }

  /// The person's own names when the details they filled in once belong to this design, and otherwise the fictional
  /// names that come with it. A design for two is never shown with one name, nor the other way round.
  static PosterNames ofPerson(TemplateSpec template, Map<Occasion, Details> profiles) {
    final own = <PosterNames>[];
    for (final MapEntry(key: occasion, value: details) in profiles.entries) {
      if (details.hosts != template.hosts) continue;
      final names = ofDetails(details);
      if (names == null) continue;
      if (template.occasions.contains(occasion)) return names;
      // A couple is the same couple at the wedding, the haldi and the reception.
      if (_isWeddingFunction(occasion) && template.occasions.any(_isWeddingFunction)) own.add(names);
    }
    return own.firstOrNull ?? ofSample(template);
  }

  static PosterNames ofSample(TemplateSpec template) => switch (template.sampleNames) {
    [final first, final second, ...] => PosterNames(first, second),
    [final first] => PosterNames(first),
    _ => template.hosts == Hosts.single ? const PosterNames('Aarav') : const PosterNames('Ananya', 'Rohan'),
  };

  static bool _isWeddingFunction(Occasion occasion) =>
      occasion.group == OccasionGroup.wedding && occasion != Occasion.anniversary;

  final String first, second;

  /// What stands between two names.
  final String joiner;

  List<String> get all => [first, if (second.isNotEmpty) second];

  @override
  bool operator ==(Object other) =>
      other is PosterNames && other.first == first && other.second == second && other.joiner == joiner;

  @override
  int get hashCode => Object.hash(first, second, joiner);
}

/// The names set in the design's own lettering and fitted into its name box, as `web/engine/page/names.js` does for
/// the finished page. Sizes are in hero units: the hero of every design is 390 by 560.
class PosterLettering {
  factory PosterLettering(TemplateSpec template, PosterNames names) {
    final box = template.nameBox;
    final width = box.w / 100 * hero.width;
    final height = math.max(60.0, box.h / 100 * hero.height);
    final upper = template.fonts.upper;
    final texts = [for (final name in names.all) upper ? name.toUpperCase() : name];
    final faces = [for (final name in texts) _Face.of(template.fonts.display, name)];
    final lineHeight = faces.any((f) => f.devanagari) ? 1.4 : (_scripts.contains(template.fonts.display) ? 1.2 : 1.12);
    final joiner = texts.length > 1 ? _joinerSize * _joinerHeight : 0.0;
    final tracking = upper ? .02 : 0.0;

    final cap =
        _baseSize *
        template.fonts.scale *
        (texts.length > 1 ? 1 : _alone) *
        (faces.every((f) => f.devanagari) ? _devanagariSize : 1);

    // The largest size that fits wins; of nearly equal ones the one with fewer lines.
    ({double size, List<List<String>> names}) largest(List<List<List<String>>> options) {
      ({double size, List<List<String>> names})? best;
      for (final first in options.first) {
        for (final second in options.length > 1 ? options[1] : const [<String>[]]) {
          var widest = .1;
          for (final line in first) {
            widest = math.max(widest, faces.first.measure(line, tracking));
          }
          for (final line in second) {
            widest = math.max(widest, faces.last.measure(line, tracking));
          }
          final lines = first.length + second.length;
          final size = math.min(cap, math.min(width / widest, height / (lines * lineHeight + joiner)));
          if (best == null || size > best.size * 1.06) {
            best = (size: size, names: [first, if (second.isNotEmpty) second]);
          }
        }
      }
      return best!;
    }

    final breaks = [for (final (i, text) in texts.indexed) _lineBreaks(text, (t) => faces[i].measure(t, tracking))];
    var best = largest(breaks);
    // One very long word is cut in half when its letters would otherwise be small.
    if (best.size / template.fonts.scale < _smallestBeforeSplit) {
      final wider = largest([
        for (final (i, text) in texts.indexed)
          [...breaks[i], if (!text.contains(' ') && text.runes.length > 12) _halves(text)],
      ]);
      if (wider.size > best.size * 1.3) best = wider;
    }
    final (:size, names: lines) = best;

    final ground = box.lightText ? template.palette.deep : template.palette.surface;
    final ink = box.lightText
        ? template.palette.onDeep
        : (template.palette.ink.computeLuminance() < .25 ? template.palette.ink : template.palette.deep);
    final accent = _readable(
      box.lightText ? Color.lerp(template.palette.accent, const Color(0xFFFFF1CF), .3)! : template.palette.accent,
      ground,
    );
    TextStyle style(_Face face) => face.sized(size, lineHeight).copyWith(letterSpacing: size * tracking, color: ink);
    final painter = TextPainter(
      textAlign: TextAlign.center,
      textDirection: TextDirection.ltr,
      textHeightBehavior: const TextHeightBehavior(leadingDistribution: TextLeadingDistribution.even),
      text: TextSpan(
        children: [
          TextSpan(text: lines.first.join('\n'), style: style(faces.first)),
          if (lines.length > 1) ...[
            TextSpan(
              text: '\n${names.joiner}\n',
              style: _Face.of(
                template.fonts.display,
                names.joiner,
              ).sized(size * _joinerSize, _joinerHeight).copyWith(color: accent),
            ),
            TextSpan(text: lines.last.join('\n'), style: style(faces.last)),
          ],
        ],
      ),
    )..layout(minWidth: width, maxWidth: width * 1.2);
    return PosterLettering._(painter, Offset(box.x / 100 * hero.width, box.y / 100 * hero.height), size, [
      for (final name in lines) name.length,
    ], accent);
  }

  PosterLettering._(this._painter, this._centre, this.size, this.linesPerName, this._accent);

  static const hero = Size(390, 560);

  // As in the engine.
  static const _baseSize = 30.0;
  static const _alone = 1.3;
  static const _joinerSize = .6;
  static const _joinerHeight = 1.35;

  static const _smallestBeforeSplit = 15.0;

  /// Devanagari names are short, and their letters are small beside capitals.
  static const _devanagariSize = 1.2;
  static const _scripts = {'great_vibes', 'pinyon', 'amita'};

  /// `baseScale` and the weights of every font in `web/engine/fonts.js`, by the name of its family in the app. A test
  /// holds this against the catalogue that comes with the app.
  @visibleForTesting
  static const fontsByFamily = <String, ({double scale, List<int> weights})>{
    'OV Classic': (scale: 1.1, weights: [500, 600]),
    'OV Roman': (scale: 1, weights: [500, 600]),
    'OV Vow': (scale: 1.45, weights: [400]),
    'OV Garden': (scale: 1.22, weights: [500, 600]),
    'OV Temple': (scale: 1.06, weights: [400]),
    'OV Atelier': (scale: 1.18, weights: [400]),
    'OV Letter': (scale: 1.42, weights: [400]),
    'OV Bloom': (scale: 1.04, weights: [400]),
    'OV Vogue': (scale: 1.08, weights: [500, 600]),
    'OV Deco': (scale: .98, weights: [400]),
    'OV Play': (scale: 1.12, weights: [500, 600]),
    'OV Gola': (scale: 1.2, weights: [500, 600]),
    'OV Mahal': (scale: 1.08, weights: [400]),
    'OV Patra': (scale: 1.12, weights: [400]),
    'OV Kalam': (scale: 1.12, weights: [400, 700]),
    'OV Sans': (scale: 1, weights: [400, 500, 600, 700]),
    'OV Hindi Sans': (scale: 1.08, weights: [400, 600]),
  };

  final TextPainter _painter;
  final Offset _centre;

  /// Of the letters, in hero units.
  final double size;

  /// How many lines each name takes.
  final List<int> linesPerName;
  final Color _accent;

  /// Of the widest line and of all lines, in hero units.
  double get inkWidth => _painter.computeLineMetrics().fold(0, (widest, line) => math.max(widest, line.width));
  double get height => _painter.height;

  /// Draws onto a poster that fills [area] with [BoxFit.cover].
  void paint(Canvas canvas, Size area, Alignment alignment) {
    final scale = math.max(area.width / hero.width, area.height / hero.height);
    final shift = alignment.alongOffset(area - hero * scale as Offset);
    canvas.save();
    canvas.translate(shift.dx, shift.dy);
    canvas.scale(scale);
    final at = _centre - _painter.size.center(Offset.zero);
    _painter.paint(canvas, at);
    if (linesPerName.length > 1) _paintHairlines(canvas, at, _painter.computeLineMetrics()[linesPerName.first]);
    canvas.restore();
  }

  /// A fine line on both sides of the joiner, fading outwards.
  void _paintHairlines(Canvas canvas, Offset at, ui.LineMetrics line) {
    final y = at.dy + line.baseline - line.ascent + line.height / 2;
    final gap = line.width / 2 + size * .3;
    final length = math.min(size * 1.44, _painter.width / 2 - gap);
    if (length <= 0) return;
    for (final side in const [-1.0, 1.0]) {
      final from = Offset(_centre.dx + side * gap, y), to = Offset(_centre.dx + side * (gap + length), y);
      canvas.drawLine(
        from,
        to,
        Paint()
          ..strokeWidth = 1
          ..shader = ui.Gradient.linear(from, to, [_accent, _accent.withValues(alpha: 0)]),
      );
    }
  }

  void dispose() => _painter.dispose();

  static List<String> _halves(String word) {
    final letters = word.characters;
    final half = (letters.length / 2).ceil();
    return ['${letters.take(half)}-', '${letters.skip(half)}'];
  }

  /// The ways to break a name into one, two or three lines, each with its widest line as narrow as can be.
  static List<List<String>> _lineBreaks(String name, double Function(String line) measure) {
    final words = name.split(RegExp(r'\s+')).where((w) => w.isNotEmpty).toList();
    List<String> into(List<String> words, int count) {
      if (count == 1) return [words.join(' ')];
      late List<String> best;
      var narrowest = double.infinity;
      for (var i = 1; i <= words.length - count + 1; i++) {
        final lines = [words.take(i).join(' '), ...into(words.sublist(i), count - 1)];
        final width = lines.map(measure).reduce(math.max);
        if (width < narrowest) (best, narrowest) = (lines, width);
      }
      return best;
    }

    return [for (var count = 1; count <= math.min(words.length, 3); count++) into(words, count)];
  }

  static Color _readable(Color color, Color ground) {
    double contrast(Color a) {
      final x = a.computeLuminance() + .05, y = ground.computeLuminance() + .05;
      return math.max(x, y) / math.min(x, y);
    }

    final towards = ground.computeLuminance() > .18 ? const Color(0xFF000000) : const Color(0xFFFFFFFF);
    for (var step = 0.0; step < 1; step += .08) {
      final shade = Color.lerp(color, towards, step)!;
      if (contrast(shade) >= 4.5) return shade;
    }
    return towards;
  }
}

/// The font one name is set in.
class _Face {
  _Face._(this.style, this._swash, this._adjust, {required this.devanagari});

  factory _Face.of(String key, String text) {
    final devanagari = _isDevanagari.hasMatch(text);
    final own = TemplateFonts.family(key);
    final fallback = TemplateFonts.fallback(key);
    final family = devanagari ? fallback.first : own;
    // The page asks every name for weight 600, and each font answers with what it has.
    final ownWeights = PosterLettering.fontsByFamily[own]?.weights ?? const [400];
    final asked = ownWeights.firstWhere((weight) => weight >= 600, orElse: () => ownWeights.last);
    final weight = (PosterLettering.fontsByFamily[family]?.weights ?? const [400]).reduce(
      (best, weight) => (weight - asked).abs() < (best - asked).abs() ? weight : best,
    );
    // It also sets the Devanagari partner of a font as large as the font itself would look.
    final adjust =
        (PosterLettering.fontsByFamily[family]?.scale ?? 1) / (PosterLettering.fontsByFamily[own]?.scale ?? 1);
    return _Face._(
      TextStyle(fontFamily: family, fontFamilyFallback: fallback, fontWeight: FontWeight.values[weight ~/ 100 - 1]),
      PosterLettering._scripts.contains(key) ? 1.1 : 1.03,
      (adjust - 1).abs() < .01 ? 1 : (adjust * 100).roundToDouble() / 100,
      devanagari: devanagari,
    );
  }

  static final _isDevanagari = RegExp('[\u0900-\u097F]');

  final TextStyle style;

  /// Room for the strokes that reach past the letters.
  final double _swash;

  /// How much larger or smaller than the size of the names this font is drawn.
  final double _adjust;
  final bool devanagari;

  /// The style for names of [size] on lines of [lineHeight] times that size.
  TextStyle sized(double size, double lineHeight) =>
      style.copyWith(fontSize: size * _adjust, height: lineHeight / _adjust);

  /// Width in em.
  double measure(String line, double tracking) {
    if (!devanagari) return (_width(line) * _adjust + tracking * line.length) * _swash;
    // As the page counts Devanagari: letter by letter, and a sign by what it adds to a letter. Letters that join are
    // narrower than that, so such names get a little more air, on the poster as on the page.
    var width = 0.0;
    for (final rune in line.runes) {
      final advance = _advances.putIfAbsent((style.fontFamily!, style.fontWeight!, rune), () {
        final sign = String.fromCharCode(rune);
        return _isSign.hasMatch(sign) ? math.max(0, _width('क$sign') - _width('क')) : _width(sign);
      });
      width += advance * _adjust + tracking;
    }
    return width * _swash;
  }

  /// In em of the font itself, so that every design that uses the font can share them.
  static final _advances = <(String, FontWeight, int), double>{};
  static final _isSign = RegExp('[\u0900-\u0903\u093A-\u093C\u093E-\u094F\u0951-\u0957\u0962\u0963]');

  double _width(String text) {
    final painter = TextPainter(
      text: TextSpan(text: text, style: style.copyWith(fontSize: 100)),
      textDirection: TextDirection.ltr,
      maxLines: 1,
    )..layout();
    final width = painter.width / 100;
    painter.dispose();
    return width;
  }
}
