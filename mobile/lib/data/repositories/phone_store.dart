import 'dart:async';
import 'dart:io';

/// Small texts kept on this phone past the end of the app: what was typed and
/// not sent yet, and the last list of designs added since this version.
abstract interface class PhoneStore {
  /// null when there is none.
  Future<String?> read(String name);

  /// Whole or not at all. Writes of the same name keep their order.
  Future<void> write(String name, String text);
  Future<void> remove(String name);
}

/// The name under which the unsent changes of a person are kept.
String draftsName(String uid) => 'drafts.$uid';

/// One file for each name, in a folder that is not part of a backup.
class FilePhoneStore implements PhoneStore {
  FilePhoneStore(this._folder);

  final Future<Directory> Function() _folder;
  Future<void> _last = Future.value();

  Future<File> _file(String name) async {
    final folder = Directory('${(await _folder()).path}/ovidsi');
    return File('${folder.path}/${Uri.encodeComponent(name)}');
  }

  Future<T> _inTurn<T>(Future<T> Function() action) {
    final result = _last.then((_) => action());
    _last = result.then<void>((_) {}, onError: (Object _) {});
    return result;
  }

  @override
  Future<String?> read(String name) => _inTurn(() async {
    try {
      return await (await _file(name)).readAsString();
    } on PathNotFoundException {
      return null;
    }
  });

  @override
  Future<void> write(String name, String text) => _inTurn(() async {
    final file = await _file(name);
    await file.parent.create(recursive: true);
    // Renaming is one step, so an app that ends here leaves the old text.
    final next = await File('${file.path}.new')
        .writeAsString(text, flush: true);
    await next.rename(file.path);
  });

  @override
  Future<void> remove(String name) => _inTurn(() async {
    try {
      await (await _file(name)).delete();
    } on PathNotFoundException {
      return;
    }
  });
}

/// For the demo and for tests.
class MemoryPhoneStore implements PhoneStore {
  final texts = <String, String>{};

  @override
  Future<String?> read(String name) async => texts[name];

  @override
  Future<void> write(String name, String text) async => texts[name] = text;

  @override
  Future<void> remove(String name) async => texts.remove(name);
}
