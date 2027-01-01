import 'dart:math' as math;

import 'package:flutter/widgets.dart';

/// Path data on a 24 by 24 grid: absolute M, L, C and Z commands only.
@immutable
class OvIconData {
  const OvIconData(this.data);
  final String data;

  static final Map<String, Path> _paths = {};
  Path get path => _paths[data] ??= _parse(data);

  static Path _parse(String data) {
    final path = Path();
    for (final m in RegExp('([MLCZ])([^MLCZ]*)').allMatches(data)) {
      final v = [
        for (final n in m[2]!.split(' '))
          if (n.isNotEmpty) double.parse(n),
      ];
      switch (m[1]) {
        case 'M':
          path.moveTo(v[0], v[1]);
        case 'L':
          path.lineTo(v[0], v[1]);
        case 'C':
          path.cubicTo(v[0], v[1], v[2], v[3], v[4], v[5]);
        case 'Z':
          path.close();
      }
    }
    return path;
  }
}

/// Draws an [OvIconData]. Size and colour fall back to the surrounding [IconTheme].
///
/// Leave [label] out when the text beside the icon already says what it means.
class OvIcon extends StatelessWidget {
  const OvIcon(this.icon, {super.key, this.size, this.color, this.weight = 1.7, this.label, this.progress = 1});

  final OvIconData icon;
  final double? size;
  final Color? color;

  /// Stroke width on the 24 grid.
  final double weight;
  final String? label;

  /// How much of the outline is drawn, 0 to 1. Lets a check draw itself.
  final double progress;

  @override
  Widget build(BuildContext context) {
    final theme = IconTheme.of(context);
    final side = size ?? theme.size ?? 22;
    final drawing = CustomPaint(
      size: Size.square(side),
      painter: _IconPainter(icon, color ?? theme.color ?? const Color(0xFFFFF6EA), weight, progress),
    );
    return label == null ? ExcludeSemantics(child: drawing) : Semantics(label: label, image: true, child: drawing);
  }
}

class _IconPainter extends CustomPainter {
  const _IconPainter(this.icon, this.color, this.weight, this.progress);
  final OvIconData icon;
  final Color color;
  final double weight, progress;

  @override
  void paint(Canvas canvas, Size size) {
    if (progress <= 0) return;
    canvas.scale(math.min(size.width, size.height) / 24);
    final pen = Paint()
      ..style = PaintingStyle.stroke
      ..strokeWidth = weight
      ..strokeCap = StrokeCap.round
      ..strokeJoin = StrokeJoin.round
      ..color = color;
    if (progress >= 1) {
      canvas.drawPath(icon.path, pen);
      return;
    }
    for (final part in icon.path.computeMetrics()) {
      canvas.drawPath(part.extractPath(0, part.length * progress), pen);
    }
  }

  @override
  bool shouldRepaint(_IconPainter old) =>
      old.icon.data != icon.data || old.color != color || old.weight != weight || old.progress != progress;
}
