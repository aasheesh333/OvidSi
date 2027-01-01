import 'package:flutter/widgets.dart';

import '../../app/routes.dart';
import '../../shared/shared.dart';

/// One design: its poster, what it is for, and the ways to go on with it.
class DesignScreen extends StatelessWidget {
  const DesignScreen({super.key, required this.templateId, this.occasionId});

  final String templateId;
  final String? occasionId;

  @override
  Widget build(BuildContext context) => ArtPage(
    child: Align(
      alignment: Alignment.topCenter,
      child: PageBar(title: 'Design', onBack: context.goBack),
    ),
  );
}
