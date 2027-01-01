import 'package:flutter/widgets.dart';

import '../../shared/shared.dart';

/// Third tab: the person, the settings of the app, and the way out.
class AccountScreen extends StatelessWidget {
  const AccountScreen({super.key});

  @override
  Widget build(BuildContext context) => const ArtPage(child: Column(children: [ScreenTitle('Account')]));
}
