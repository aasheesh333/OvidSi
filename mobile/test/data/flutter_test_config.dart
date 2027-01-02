import 'dart:async';

import 'support.dart';

/// Runs before every test file in this folder. The app reads the categories
/// and the fields of the form from its catalogue before it shows anything, so
/// the tests of the data layer start with them too.
Future<void> testExecutable(FutureOr<void> Function() testMain) async {
  useBundledRegistry();
  await testMain();
}
