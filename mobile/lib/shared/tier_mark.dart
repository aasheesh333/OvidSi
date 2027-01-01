import 'package:flutter/widgets.dart';

import '../core/core.dart';

/// Says whether a design is free or belongs to OvidSi Pro: a small icon with a word.
///
/// Contract, hard rule 2: nothing here or near it may speak of a price or of getting Pro. A locked design shows
/// [lockedSentence] and nothing more.
class TierMark extends StatelessWidget {
  const TierMark({super.key, required this.isPro});

  final bool isPro;

  static const lockedSentence =
      'Available for OvidSi Pro accounts. Once active on your account, it unlocks here.';

  /// The same in words, for the label of a card.
  static String wordsFor({required bool isPro}) => isPro ? 'OvidSi Pro' : 'Free';

  @override
  Widget build(BuildContext context) => Row(
    mainAxisSize: MainAxisSize.min,
    children: [
      OvIcon(isPro ? OvIcons.crown : OvIcons.check, size: 16, weight: 2, color: OvColors.goldStrong),
      const SizedBox(width: 6),
      Flexible(
        child: Text(
          wordsFor(isPro: isPro),
          style: OvType.cardTitle.copyWith(fontSize: 13, color: OvColors.goldStrong),
        ),
      ),
    ],
  );
}

/// All the app ever says about a design the account cannot use yet: the crown and [TierMark.lockedSentence]. Show it
/// in place of the button that would go on, and add nothing to it.
class LockedNote extends StatelessWidget {
  const LockedNote({super.key});

  @override
  Widget build(BuildContext context) => Semantics(
    container: true,
    child: Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        const Padding(
          padding: EdgeInsets.only(top: 2, right: 10),
          child: OvIcon(OvIcons.crown, size: 18, weight: 2, color: OvColors.goldStrong),
        ),
        Expanded(child: Text(TierMark.lockedSentence, style: OvType.body)),
      ],
    ),
  );
}
