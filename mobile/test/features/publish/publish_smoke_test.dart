import 'package:flutter_test/flutter_test.dart';
import 'package:ovidsi/app/routes.dart';
import 'package:ovidsi/features/publish/publish_screen.dart';

import '../support.dart';

void main() {
  setUpAll(loadApp);

  testWidgets('smoke', (t) async {
    final demo = await openApp(t, at: AppRoutes.publish('demo-birthday'));
    expect(find.byType(PublishScreen), findsOneWidget);
    await shoot(t, 'publish/smoke-compose');
    await t.tap(find.text('Publish').last);
    await settle(t, 1200);
    await shoot(t, 'publish/smoke-offer');
    await t.tap(find.text('Watch the ad and publish').last);
    await t.pump(const Duration(milliseconds: 100));
    await shoot(t, 'publish/smoke-filling');
    await settle(t, 800);
    await shoot(t, 'publish/smoke-gather');
    await settle(t, 3000);
    await shoot(t, 'publish/smoke-live');
    expect(demo.sites.value.any((s) => s.invitationId == 'demo-birthday'), isTrue);
  });

  testWidgets('smoke live', (t) async {
    await openApp(t, at: AppRoutes.publish('demo-wedding'));
    await shoot(t, 'publish/smoke-live-return');
  });
}
