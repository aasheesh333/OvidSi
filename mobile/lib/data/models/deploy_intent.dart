import 'package:flutter/foundation.dart';

/// The server's answer to "may this invitation go live, and how".
@immutable
class DeployIntent {
  const DeployIntent({
    required this.id,
    required this.needsAd,
    required this.watermark,
    required this.slug,
  });

  final String id;

  /// One rewarded ad comes first.
  final bool needsAd;

  /// The page will carry the small OvidSi signature.
  final bool watermark;
  final String slug;
}

@immutable
class PublishedPage {
  const PublishedPage({
    required this.slug,
    required this.url,
    required this.watermark,
  });

  final String slug;
  final String url;
  final bool watermark;
}

/// What the server says about a link.
@immutable
class SlugStatus {
  const SlugStatus({
    required this.slug,
    required this.available,
    this.mine = false,
    this.reason = '',
    this.suggestions = const [],
  });

  final String slug;
  final bool available;

  /// Already in use by this person.
  final bool mine;
  final String reason;
  final List<String> suggestions;

  bool get canUse => available || mine;
}
