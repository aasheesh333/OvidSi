import 'package:flutter/widgets.dart';

import '../../app/routes.dart';
import '../../shared/shared.dart';

/// The replies to one invitation.
class GuestsScreen extends StatelessWidget {
  const GuestsScreen({super.key, required this.invitationId});

  final String invitationId;

  @override
  Widget build(BuildContext context) => ArtPage(
    child: Align(
      alignment: Alignment.topCenter,
      child: PageBar(title: 'Guests', onBack: context.goBack),
    ),
  );
}
