import 'package:flutter/widgets.dart';

import '../../shared/shared.dart';

/// Second tab: the live pages and the saved invitations.
class PagesScreen extends StatelessWidget {
  const PagesScreen({super.key});

  @override
  Widget build(BuildContext context) => const ArtPage(child: Column(children: [ScreenTitle('My pages')]));
}
