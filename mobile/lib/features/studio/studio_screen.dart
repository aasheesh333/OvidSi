import 'package:flutter/widgets.dart';

import '../../app/routes.dart';
import '../../shared/shared.dart';

/// The form of one invitation, with its design above it.
class StudioScreen extends StatelessWidget {
  const StudioScreen({super.key, required this.invitationId, this.section});

  final String invitationId;
  final String? section;

  @override
  Widget build(BuildContext context) => ArtPage(
    child: Align(
      alignment: Alignment.topCenter,
      child: PageBar(title: 'Studio', onBack: context.goBack),
    ),
  );
}
