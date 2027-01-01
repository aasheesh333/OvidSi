import 'package:flutter/widgets.dart';

import '../../app/routes.dart';
import '../../shared/shared.dart';

/// Puts an invitation online, and shows its link when it is live.
class PublishScreen extends StatelessWidget {
  const PublishScreen({super.key, required this.invitationId});

  final String invitationId;

  @override
  Widget build(BuildContext context) => ArtPage(
    child: Align(
      alignment: Alignment.topCenter,
      child: PageBar(title: 'Publish', onBack: context.goBack),
    ),
  );
}
