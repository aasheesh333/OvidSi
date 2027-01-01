import 'dart:io';

import 'package:flutter_test/flutter_test.dart';
import 'package:ovidsi/data/repositories/phone_store.dart';

void main() {
  late Directory folder;
  late FilePhoneStore store;

  setUp(() async {
    folder = await Directory.systemTemp.createTemp('ovidsi');
    store = FilePhoneStore(() async => folder);
  });
  tearDown(() => folder.delete(recursive: true));

  test('keeps a text for the next start', () async {
    expect(await store.read('drafts.a/b'), isNull);
    await store.write('drafts.a/b', 'रोहन और अनन्या');
    final next = FilePhoneStore(() async => folder);
    expect(await next.read('drafts.a/b'), 'रोहन और अनन्या');
    expect(await next.read('catalog'), isNull);
    await next.remove('drafts.a/b');
    await next.remove('drafts.a/b');
    expect(await next.read('drafts.a/b'), isNull);
  });

  test('the last of many writes wins', () async {
    await Future.wait([for (var i = 0; i < 50; i++) store.write('a', 'v$i')]);
    expect(await store.read('a'), 'v49');
    expect(folder.listSync(recursive: true).whereType<File>(), hasLength(1));
  });

  test('a write that was cut off leaves the old text', () async {
    await store.write('a', 'old');
    File('${folder.path}/ovidsi/a.new').writeAsStringSync('ne');
    expect(await store.read('a'), 'old');
    await store.write('a', 'new');
    expect(await store.read('a'), 'new');
  });

  test('one failure does not stop the next write', () async {
    Directory('${folder.path}/ovidsi/a').createSync(recursive: true);
    await expectLater(store.write('a', 'x'), throwsA(isA<IOException>()));
    await store.write('b', 'y');
    expect(await store.read('b'), 'y');
  });
}
