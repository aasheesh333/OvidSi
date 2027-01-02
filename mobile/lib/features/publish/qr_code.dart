import 'dart:convert';

import 'package:flutter/widgets.dart';

/// A QR code for a short text such as the address of a page: bytes, error correction level M, sizes 1 to 6 (up to
/// 106 bytes). Written here because the app carries no package for it; the code follows ISO/IEC 18004.
@immutable
class QrCode {
  const QrCode._(this.size, this._dark);

  /// null when [text] is too long for the sizes this can draw.
  static QrCode? of(String text) {
    final bytes = utf8.encode(text);
    for (var version = 1; version <= _blocks.length; version++) {
      if (bytes.length <= _capacity(version)) return _make(version, bytes);
    }
    return null;
  }

  /// Modules along one side, without the quiet edge.
  final int size;
  final List<bool> _dark;

  bool isDark(int row, int column) => _dark[row * size + column];

  /// For each size: how many blocks, the data bytes in one block, and the check bytes added to each.
  static const _blocks = [(1, 16, 10), (1, 28, 16), (1, 44, 26), (2, 32, 18), (2, 43, 24), (4, 27, 16)];

  static int _dataBytes(int version) => _blocks[version - 1].$1 * _blocks[version - 1].$2;

  // Four bits for the mode and eight for the length come first.
  static int _capacity(int version) => _dataBytes(version) - 2;

  static QrCode _make(int version, List<int> bytes) {
    final (count, perBlock, checks) = _blocks[version - 1];
    final data = _pack(bytes, _dataBytes(version));
    final blocks = [for (var i = 0; i < count; i++) data.sublist(i * perBlock, (i + 1) * perBlock)];
    final corrections = [for (final block in blocks) _reedSolomon(block, checks)];
    final stream = [
      for (var i = 0; i < perBlock; i++)
        for (final block in blocks) block[i],
      for (var i = 0; i < checks; i++)
        for (final correction in corrections) correction[i],
    ];

    final size = 17 + version * 4;
    _Grid? best;
    var lowest = 1 << 30;
    for (var mask = 0; mask < 8; mask++) {
      final grid = _Grid(size)
        ..drawFixed(version)
        ..drawData(stream, mask)
        ..drawFormat(mask);
      final penalty = grid.penalty();
      if (penalty < lowest) {
        lowest = penalty;
        best = grid;
      }
    }
    return QrCode._(size, List.unmodifiable(best!.dark));
  }

  /// Mode, length, the bytes, an end mark, and filling up to [total] bytes.
  static List<int> _pack(List<int> bytes, int total) {
    final bits = <int>[];
    void add(int value, int length) {
      for (var i = length - 1; i >= 0; i--) {
        bits.add((value >> i) & 1);
      }
    }

    add(4, 4);
    add(bytes.length, 8);
    for (final byte in bytes) {
      add(byte, 8);
    }
    add(0, (total * 8 - bits.length).clamp(0, 4));
    while (bits.length % 8 != 0) {
      bits.add(0);
    }
    final packed = [
      for (var i = 0; i < bits.length; i += 8) bits.sublist(i, i + 8).fold(0, (byte, bit) => byte << 1 | bit),
    ];
    for (var pad = 0xEC; packed.length < total; pad ^= 0xEC ^ 0x11) {
      packed.add(pad);
    }
    return packed;
  }

  // Powers and logarithms in the field of 256 elements, with the polynomial x8 + x4 + x3 + x2 + 1.
  static final List<int> _exp = () {
    final exp = List.filled(512, 0);
    var x = 1;
    for (var i = 0; i < 255; i++) {
      exp[i] = x;
      x <<= 1;
      if (x & 0x100 != 0) x ^= 0x11D;
    }
    for (var i = 255; i < 512; i++) {
      exp[i] = exp[i - 255];
    }
    return exp;
  }();
  static final List<int> _log = () {
    final log = List.filled(256, 0);
    for (var i = 0; i < 255; i++) {
      log[_exp[i]] = i;
    }
    return log;
  }();

  static int _times(int a, int b) => a == 0 || b == 0 ? 0 : _exp[_log[a] + _log[b]];

  /// The check bytes of [data]: the rest of its division by the generator polynomial of [degree].
  static List<int> _reedSolomon(List<int> data, int degree) {
    var generator = [1];
    for (var i = 0; i < degree; i++) {
      final next = List.filled(generator.length + 1, 0);
      for (var j = 0; j < generator.length; j++) {
        next[j] ^= generator[j];
        next[j + 1] ^= _times(generator[j], _exp[i]);
      }
      generator = next;
    }
    final rest = List.filled(degree, 0, growable: true);
    for (final byte in data) {
      final factor = byte ^ rest.removeAt(0);
      rest.add(0);
      for (var i = 0; i < degree; i++) {
        rest[i] ^= _times(generator[i + 1], factor);
      }
    }
    return rest;
  }
}

class _Grid {
  _Grid(this.size) : dark = List.filled(size * size, false), fixed = List.filled(size * size, false);

  final int size;
  final List<bool> dark;

  /// Modules that belong to the pattern and carry no data.
  final List<bool> fixed;

  void _set(int row, int column, bool isDark) {
    dark[row * size + column] = isDark;
    fixed[row * size + column] = true;
  }

  void drawFixed(int version) {
    for (final (row, column) in [(0, 0), (0, size - 7), (size - 7, 0)]) {
      for (var y = -1; y <= 7; y++) {
        for (var x = -1; x <= 7; x++) {
          final (r, c) = (row + y, column + x);
          if (r < 0 || c < 0 || r >= size || c >= size) continue;
          final ring = y == 0 || y == 6 || x == 0 || x == 6;
          final eye = y >= 2 && y <= 4 && x >= 2 && x <= 4;
          _set(r, c, y >= 0 && y <= 6 && x >= 0 && x <= 6 && (ring || eye));
        }
      }
    }
    for (var i = 8; i < size - 8; i++) {
      _set(6, i, i.isEven);
      _set(i, 6, i.isEven);
    }
    if (version > 1) {
      // One small square near the corner without an eye.
      final centre = size - 7;
      for (var y = -2; y <= 2; y++) {
        for (var x = -2; x <= 2; x++) {
          _set(centre + y, centre + x, y.abs() == 2 || x.abs() == 2 || (y == 0 && x == 0));
        }
      }
    }
    // Room for the format, written later, and the one module that is always dark.
    for (var i = 0; i < 9; i++) {
      if (!fixed[8 * size + i]) _set(8, i, false);
      if (!fixed[i * size + 8]) _set(i, 8, false);
    }
    for (var i = 0; i < 8; i++) {
      _set(8, size - 1 - i, false);
      _set(size - 1 - i, 8, false);
    }
    _set(size - 8, 8, true);
  }

  static bool _masked(int mask, int row, int column) => switch (mask) {
    0 => (row + column).isEven,
    1 => row.isEven,
    2 => column % 3 == 0,
    3 => (row + column) % 3 == 0,
    4 => (row ~/ 2 + column ~/ 3).isEven,
    5 => row * column % 2 + row * column % 3 == 0,
    6 => (row * column % 2 + row * column % 3).isEven,
    _ => ((row + column) % 2 + row * column % 3).isEven,
  };

  /// Lays the bits in pairs of columns from the lower right corner, snaking up and down.
  void drawData(List<int> bytes, int mask) {
    var bit = 0;
    var upwards = true;
    for (var right = size - 1; right > 0; right -= 2) {
      if (right == 6) right--;
      for (var step = 0; step < size; step++) {
        final row = upwards ? size - 1 - step : step;
        for (final column in [right, right - 1]) {
          if (fixed[row * size + column]) continue;
          final value = bit < bytes.length * 8 && (bytes[bit >> 3] >> (7 - (bit & 7))) & 1 == 1;
          dark[row * size + column] = value != _masked(mask, row, column);
          bit++;
        }
      }
      upwards = !upwards;
    }
  }

  /// Level M and the mask, protected by ten check bits, twice.
  void drawFormat(int mask) {
    final data = mask; // The two bits of level M are 00.
    var rest = data;
    for (var i = 0; i < 10; i++) {
      rest = (rest << 1) ^ ((rest >> 9) * 0x537);
    }
    final bits = ((data << 10) | rest) ^ 0x5412;
    bool at(int i) => (bits >> i) & 1 == 1;
    void put(int row, int column, int i) => dark[row * size + column] = at(i);

    // Once around the eye in the upper left corner,
    for (var i = 0; i <= 5; i++) {
      put(i, 8, i);
    }
    put(7, 8, 6);
    put(8, 8, 7);
    put(8, 7, 8);
    for (var i = 9; i < 15; i++) {
      put(8, 14 - i, i);
    }
    // and once more, split between the two other eyes.
    for (var i = 0; i < 8; i++) {
      put(8, size - 1 - i, i);
    }
    for (var i = 8; i < 15; i++) {
      put(size - 15 + i, 8, i);
    }
  }

  /// How hard this grid is to read, by the four rules of the standard. The mask with the lowest value is used.
  int penalty() {
    var total = 0;
    bool at(int row, int column, bool turned) => turned ? dark[column * size + row] : dark[row * size + column];
    for (final turned in [false, true]) {
      for (var row = 0; row < size; row++) {
        var run = 1;
        for (var column = 1; column < size; column++) {
          if (at(row, column, turned) == at(row, column - 1, turned)) {
            run++;
            if (run == 5) total += 3;
            if (run > 5) total++;
          } else {
            run = 1;
          }
        }
        // Something that looks like the eye of a finder.
        const eye = [true, false, true, true, true, false, true, false, false, false, false];
        for (var column = 0; column + 11 <= size; column++) {
          var forwards = true, backwards = true;
          for (var i = 0; i < 11; i++) {
            if (at(row, column + i, turned) != eye[i]) forwards = false;
            if (at(row, column + i, turned) != eye[10 - i]) backwards = false;
          }
          if (forwards) total += 40;
          if (backwards) total += 40;
        }
      }
    }
    for (var row = 0; row < size - 1; row++) {
      for (var column = 0; column < size - 1; column++) {
        final colour = dark[row * size + column];
        if (colour == dark[row * size + column + 1] &&
            colour == dark[(row + 1) * size + column] &&
            colour == dark[(row + 1) * size + column + 1]) {
          total += 3;
        }
      }
    }
    final darkCount = dark.where((module) => module).length;
    total += ((darkCount * 20 - dark.length * 10).abs() ~/ dark.length) * 10;
    return total;
  }
}

/// Draws a [QrCode] dark on light, with the quiet edge a camera needs.
class QrImage extends StatelessWidget {
  const QrImage(this.code, {super.key, required this.label});
  final QrCode code;

  /// Said by a screen reader in place of the picture.
  final String label;

  static const quiet = 4;
  static const _ink = Color(0xFF2A0712);
  static const _paper = Color(0xFFFFFBF4);

  @override
  Widget build(BuildContext context) => Semantics(
    image: true,
    label: label,
    child: AspectRatio(
      aspectRatio: 1,
      child: ClipRSuperellipse(
        borderRadius: BorderRadius.circular(24),
        child: CustomPaint(painter: _QrPainter(code)),
      ),
    ),
  );
}

class _QrPainter extends CustomPainter {
  const _QrPainter(this.code);
  final QrCode code;

  @override
  void paint(Canvas canvas, Size size) {
    canvas.drawRect(Offset.zero & size, Paint()..color = QrImage._paper);
    // Whole pixels for each module, so no hairlines show between them.
    final module = (size.shortestSide / (code.size + QrImage.quiet * 2)).floorToDouble();
    if (module < 1) return;
    final start = Offset((size.width - module * code.size) / 2, (size.height - module * code.size) / 2);
    final ink = Paint()
      ..color = QrImage._ink
      ..isAntiAlias = false;
    for (var row = 0; row < code.size; row++) {
      for (var column = 0; column < code.size; column++) {
        if (!code.isDark(row, column)) continue;
        canvas.drawRect(start + Offset(column * module, row * module) & Size.square(module), ink);
      }
    }
  }

  @override
  bool shouldRepaint(_QrPainter old) => old.code != code;
}
