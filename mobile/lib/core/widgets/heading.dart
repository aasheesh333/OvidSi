import 'package:flutter/widgets.dart';

import '../theme/type.dart';

/// A heading in the serif, marked as one for screen readers.
///
/// Headings are large to begin with, so they grow with the text size only up to 1.4: beyond that, single words no
/// longer fit on a phone and break in the middle.
class OvHeading extends StatelessWidget {
  const OvHeading(this.text, {super.key, this.style, this.align = TextAlign.start, this.maxLines});

  /// Title of a screen.
  const OvHeading.display(this.text, {super.key, this.align = TextAlign.start, this.maxLines}) : style = OvType.display;

  final String text;

  /// [OvType.heading] unless given.
  final TextStyle? style;
  final TextAlign align;
  final int? maxLines;

  @override
  Widget build(BuildContext context) => Semantics(
    header: true,
    child: Text(
      text,
      style: style ?? OvType.heading,
      textAlign: align,
      maxLines: maxLines,
      overflow: maxLines == null ? null : TextOverflow.ellipsis,
      textScaler: MediaQuery.textScalerOf(context).clamp(maxScaleFactor: 1.4),
    ),
  );
}
