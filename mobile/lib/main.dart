import 'package:flutter/widgets.dart';

import 'app/app.dart';
import 'app/bootstrap.dart';
import 'core/core.dart' show GlassShader;
import 'shared/stored_choices.dart';

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  // Both belong to the very first frame, and neither can keep the app from starting.
  await Future.wait([GlassShader.load(), StoredChoices.open()]);
  await bootstrap(const TheApp());
}
