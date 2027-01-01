import 'package:flutter/widgets.dart';

import '../../app/routes.dart';
import '../../shared/shared.dart';

/// The details of an occasion, filled in once and shown in every design.
class DetailsScreen extends StatelessWidget {
  const DetailsScreen({super.key, required this.occasionId});

  final String occasionId;

  @override
  Widget build(BuildContext context) => ArtPage(
    child: Align(
      alignment: Alignment.topCenter,
      child: PageBar(title: 'Your details', onBack: context.goBack),
    ),
  );
}
