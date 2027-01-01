import 'dart:async';
import 'dart:io';
import 'dart:ui' as ui;

import 'package:flutter/foundation.dart';
import 'package:flutter/painting.dart';
import 'package:http/http.dart' as http;
import 'package:path_provider/path_provider.dart';

/// A picture from our server that is fetched once and then kept in the cache folder of the phone. Our picture
/// addresses never change what they show, so a kept file is never out of date; Android clears the folder when it
/// needs the room. This keeps the picture there when the person is offline, and keeps us inside the free daily
/// requests.
@immutable
class KeptImage extends ImageProvider<KeptImage> {
  const KeptImage(this.url);

  final Uri url;

  /// What [url] shows, without keeping a copy when it is not a web address or there is no folder to keep it in.
  static ImageProvider of(Uri url) => url.data != null
      ? MemoryImage(url.data!.contentAsBytes())
      : kIsWeb
      ? NetworkImage('$url')
      : KeptImage(url);

  static Future<Directory>? _folder;
  static Future<Directory> _openFolder() async =>
      Directory('${(await getApplicationCacheDirectory()).path}/pictures').create(recursive: true);

  @override
  Future<KeptImage> obtainKey(ImageConfiguration configuration) => SynchronousFuture(this);

  @override
  ImageStreamCompleter loadImage(KeptImage key, ImageDecoderCallback decode) => OneFrameImageStreamCompleter(
    _load(decode).then((frame) => ImageInfo(image: frame, debugLabel: '$url')),
    informationCollector: () => [DiagnosticsProperty('Picture', url)],
  );

  Future<ui.Image> _load(ImageDecoderCallback decode) async {
    try {
      final file = await _file();
      if (file != null && await file.exists()) {
        try {
          return await _decode(await file.readAsBytes(), decode);
        } on Exception {
          // Cut short by a full disk or a crash. Fetch it again.
          await file.delete();
        }
      }
      final response = await http.get(url).timeout(const Duration(seconds: 30));
      if (response.statusCode != 200) throw HttpException('${response.statusCode}', uri: url);
      final image = await _decode(response.bodyBytes, decode);
      if (file != null) unawaited(_keep(file, response.bodyBytes));
      return image;
    } on Object {
      // Forget the failure, or the picture would stay broken until the app is closed.
      scheduleMicrotask(() => PaintingBinding.instance.imageCache.evict(this));
      rethrow;
    }
  }

  static Future<ui.Image> _decode(Uint8List bytes, ImageDecoderCallback decode) async {
    final codec = await decode(await ui.ImmutableBuffer.fromUint8List(bytes));
    try {
      return (await codec.getNextFrame()).image;
    } finally {
      codec.dispose();
    }
  }

  Future<File?> _file() async {
    try {
      final folder = await (_folder ??= _openFolder());
      return File('${folder.path}/${Uri.encodeComponent('${url.host}${url.path}')}');
    } on Exception {
      _folder = null;
      return null;
    }
  }

  static Future<void> _keep(File file, Uint8List bytes) async {
    try {
      // Written aside and moved, so that a half-written file is never read.
      final part = File('${file.path}.part');
      await part.writeAsBytes(bytes, flush: true);
      await part.rename(file.path);
    } on Exception catch (error) {
      debugPrint('A picture was not kept: $error');
    }
  }

  @override
  bool operator ==(Object other) => other is KeptImage && other.url == url;

  @override
  int get hashCode => url.hashCode;
}
