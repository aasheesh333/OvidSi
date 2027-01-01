// Flutter bundles only the folders pubspec.yaml names, without what is inside
// their subfolders. This writes the list from assets/, after `npm run build` in
// web/ has added or removed artwork:
//   dart run config/sync_assets.dart
import 'dart:io';

const _start = '  # Written by config/sync_assets.dart';
const _end = '  # End of the written list';

void main() {
  final folders = [
    for (final entry in Directory('assets').listSync(recursive: true))
      if (entry is Directory && entry.listSync().whereType<File>().isNotEmpty)
        entry.path.replaceAll(r'\', '/'),
  ].where((path) => path != 'assets/fonts').toList()..sort();
  final list = [
    _start,
    '  assets:',
    '    - assets/catalog.json',
    for (final folder in folders) '    - $folder/',
    _end,
  ].join('\n');

  final file = File('pubspec.yaml');
  final text = file.readAsStringSync();
  final (from, to) = (text.indexOf(_start), text.indexOf(_end));
  if (from < 0 || to < from) {
    stderr.writeln('pubspec.yaml has lost the marks around the asset list.');
    exit(1);
  }
  file.writeAsStringSync(text.replaceRange(from, to + _end.length, list));
  stdout.writeln('${folders.length} asset folders');
}
