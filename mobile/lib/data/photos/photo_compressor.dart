import 'package:flutter/foundation.dart';
import 'package:image/image.dart' as img;

import '../failure.dart';

/// The server refuses more than 400 KB.
const maxPhotoBytes = 400 * 1024;
const _target = 380 * 1024;
const _longestSide = 1600;

/// A JPEG of at most 400 KB, turned the right way up and without the location
/// and camera data a phone adds. Runs on another isolate.
Future<Uint8List> preparePhoto(Uint8List bytes) async {
  final jpeg = await compute(_prepare, bytes);
  if (jpeg == null) {
    throw AppFailure.photoUnreadable;
  }
  return jpeg;
}

Uint8List? _prepare(Uint8List bytes) {
  final img.Image source;
  try {
    final decoded = img.decodeImage(bytes);
    if (decoded == null) return null;
    source = img.bakeOrientation(decoded);
  } on Exception {
    return null;
  } on RangeError {
    return null; // A file that was cut off.
  }
  var side = _longestSide;
  while (true) {
    final picture = _onWhite(_fit(source, side));
    for (final quality in const [86, 78, 68, 58]) {
      final jpeg = img.encodeJpg(picture, quality: quality);
      if (jpeg.length <= _target) return jpeg;
    }
    side = side * 3 ~/ 4;
  }
}

img.Image _fit(img.Image source, int side) {
  final longest = source.width > source.height ? source.width : source.height;
  if (longest <= side) return source;
  return img.copyResize(
    source,
    width: source.width >= source.height ? side : null,
    height: source.height > source.width ? side : null,
    interpolation: img.Interpolation.average,
  );
}

/// A JPEG has no transparency, and a copy without the original's metadata.
img.Image _onWhite(img.Image source) {
  final canvas = img.Image(width: source.width, height: source.height)
    ..clear(img.ColorRgb8(255, 255, 255));
  return img.compositeImage(canvas, source);
}
