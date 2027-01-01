import 'dart:io';
import 'dart:math';
import 'dart:typed_data';

import 'package:flutter_test/flutter_test.dart';
import 'package:image/image.dart' as img;
import 'package:ovidsi/data/data.dart';
import 'package:ovidsi/data/photos/photo_compressor.dart';

void main() {
  test('the limit is the one the server has', () {
    final limits = File('../cloudflare-worker/src/limits.js');
    expect(limits.readAsStringSync(), contains('bytes: 150 * 1024'));
    expect(maxPhotoBytes, 150 * 1024);
  });

  test('a large photo is as wide as a page needs, not wider', () async {
    final sky = img.Image(width: 1600, height: 1200);
    for (final pixel in sky) {
      pixel.setRgb(90 + pixel.y ~/ 12, 130 + pixel.x ~/ 20, 220);
    }
    final jpeg = await preparePhoto(img.encodeJpg(sky, quality: 95));
    final read = img.decodeJpg(jpeg)!;
    expect((read.width, read.height), (1280, 960));
    expect(jpeg.length, lessThanOrEqualTo(maxPhotoBytes));
  });

  test('a noisy large photo fits the limit', () async {
    final random = Random(1);
    final noise = img.Image(width: 1900, height: 1300);
    for (final pixel in noise) {
      pixel.setRgb(
        random.nextInt(256),
        random.nextInt(256),
        random.nextInt(256),
      );
    }
    final jpeg = await preparePhoto(img.encodeJpg(noise, quality: 95));
    expect(jpeg.length, lessThanOrEqualTo(maxPhotoBytes));
    final read = img.decodeJpg(jpeg)!;
    expect(read.width / read.height, closeTo(1900 / 1300, 0.01));
  });

  test('a turned photo is set upright and loses its camera data', () async {
    final photo = img.Image(width: 80, height: 40);
    photo.exif.imageIfd
      ..orientation = 6
      ..make = 'Camera';
    photo.exif.gpsIfd.setGpsLocation(latitude: 26.9, longitude: 75.8);
    final before = img.encodeJpg(photo);
    expect(img.decodeJpg(before)!.exif.gpsIfd.isEmpty, isFalse);
    final read = img.decodeJpg(await preparePhoto(before))!;
    expect(read.exif.gpsIfd.isEmpty, isTrue);
    expect((read.width, read.height), (40, 80));
    expect(read.exif.imageIfd.make, isNull);
    expect(read.exif.imageIfd.hasOrientation, isFalse);
  });

  test(
    'a small picture is not blown up, and see-through turns white',
    () async {
      final sticker = img.Image(width: 30, height: 20, numChannels: 4);
      final read = img.decodeJpg(await preparePhoto(img.encodePng(sticker)))!;
      expect((read.width, read.height), (30, 20));
      expect(read.getPixel(5, 5).r, greaterThan(250));
    },
  );

  test('something else is refused', () async {
    for (final bytes in [
      <int>[],
      List.filled(50, 7),
      [0xFF, 0xD8, 0xFF, 0xE0],
    ]) {
      await expectLater(
        preparePhoto(Uint8List.fromList(bytes)),
        throwsA(
          isA<AppFailure>().having(
            (f) => f.kind,
            'kind',
            FailureKind.photoUnreadable,
          ),
        ),
      );
    }
  });
}
