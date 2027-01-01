import 'package:flutter/services.dart';
import 'package:image_picker/image_picker.dart';

import '../failure.dart';
import '../repositories/backend.dart';
import 'photo_compressor.dart';

/// The system photo picker, which needs no permission.
class DevicePhotoPicker implements PhotoPicker {
  DevicePhotoPicker([ImagePicker? picker]) : _picker = picker ?? ImagePicker();

  final ImagePicker _picker;

  @override
  Future<Uint8List?> pick() async {
    try {
      // The phone shrinks the picture first; decoding 50 megapixels in Dart
      // would take seconds and a lot of memory.
      final file = await _picker.pickImage(
        source: ImageSource.gallery,
        maxWidth: 2000,
        maxHeight: 2000,
        imageQuality: 92,
        requestFullMetadata: false,
      );
      return file == null ? null : await preparePhoto(await file.readAsBytes());
    } on PlatformException {
      throw AppFailure.photoUnreadable;
    }
  }
}
