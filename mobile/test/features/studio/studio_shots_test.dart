import 'package:flutter_test/flutter_test.dart';
import 'package:ovidsi/app/routes.dart';

import '../support.dart';
import 'studio_support.dart';

/// Pictures of the studio, to lay beside design/shots/06-studio-1 to 7.
void main() {
  setUpAll(loadApp);

  testWidgets('every section of the wedding', (t) async {
    final demo = demoBackend();
    givePhotos(demo, ['one', 'two', 'three']);
    await openApp(t, backend: demo, at: AppRoutes.studio(weddingId));
    final titles = sectionTitles(t);
    for (final (at, title) in titles.indexed) {
      await showSection(t, title);
      await showPictures(t);
      await shoot(t, 'studio/section_${at + 1}');
    }
  });
}
