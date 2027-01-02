import 'package:flutter/widgets.dart';

import '../../app/routes.dart';
import '../../shared/shared.dart';

/// The finished page, as guests will see it: either an invitation, or a design with the fill-once details before
/// anything is stored.
class PreviewScreen extends StatelessWidget {
  const PreviewScreen.invitation({super.key, required String this.invitationId}) : templateId = null, occasionId = null;
  const PreviewScreen.design({super.key, required String this.templateId, this.occasionId}) : invitationId = null;

  final String? invitationId;
  final String? templateId;
  final String? occasionId;

  @override
  Widget build(BuildContext context) => ArtPage(
    child: Align(
      alignment: Alignment.topCenter,
      // Over the web view no glass may read the screen.
      child: PageBar(title: 'Preview', overWebView: true, onBack: context.goBack),
    ),
  );
}
