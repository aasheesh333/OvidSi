import 'package:flutter/foundation.dart';
import 'package:image/image.dart' as img;

import '../failure.dart';

/// The server refuses more (`cloudflare-worker/src/limits.js`): all photos of
/// everybody share its free gigabyte.
const maxPhotoBytes = 150 * 1024;

/// Sharp at the full width of a phone. Nothing on a page is wider.
const _longestSide = 1280;

/// A JPEG of at most 150 KB, turned the right way up and without the location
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
    // A damaged header can be read as a picture of no size.
    if (decoded == null || decoded.isEmpty) return null;
    source = img.bakeOrientation(decoded);
  } on Exception {
    return null;
  } on RangeError {
    return null; // A file that was cut off.
  }
  var side = _longestSide;
  while (true) {
    final picture = _onWhite(_fit(source, side));
    for (final quality in const [84, 76, 68, 60]) {
      final jpeg = img.encodeJpg(
        picture,
        quality: quality,
        chroma: img.JpegChroma.yuv420,
      );
      if (jpeg.length <= maxPhotoBytes) return jpeg;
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
