import 'package:flutter/foundation.dart';
import 'package:flutter/widgets.dart';

import 'app/app.dart';
import 'app/bootstrap.dart';
import 'core/core.dart' show GlassShader;
import 'shared/state_view.dart' show BrokenPart;
import 'shared/stored_choices.dart';

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  // A part that fails to build says so in words. While developing, the red page with the reason stays.
  if (!kDebugMode) ErrorWidget.builder = (_) => const BrokenPart();
  // Both belong to the very first frame, and neither can keep the app from starting.
  await Future.wait([GlassShader.load(), StoredChoices.open()]);
  await bootstrap(const TheApp());
}
