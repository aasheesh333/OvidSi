import 'package:flutter/widgets.dart';

import '../../shared/shared.dart';

/// First tab: every design, with the names of the person on it.
class GalleryScreen extends StatelessWidget {
  const GalleryScreen({super.key});

  @override
  Widget build(BuildContext context) => const ArtPage(child: Column(children: [ScreenTitle('Designs')]));
}
