import 'package:flutter/foundation.dart';

import 'details.dart';
import 'invitation.dart';
import 'stored_time.dart';

/// `published_sites/{slug}`: a page guests can open. Written by the server.
@immutable
class PublishedSite {
  const PublishedSite({
    required this.slug,
    required this.userId,
    required this.liveUrl,
    required this.invitationId,
    required this.templateId,
    required this.watermark,
    required this.status,
    required this.details,
    this.deployedAt,
    this.views = 0,
  });

  factory PublishedSite.fromFirestore(
    String slug,
    Map<String, Object?> data, {
    required String siteDomain,
  }) {
    String text(String key) => data[key] is String ? data[key]! as String : '';
    final details = data['details'];
    final url = text('liveUrl');
    return PublishedSite(
      slug: slug,
      userId: text('userId'),
      liveUrl: url.startsWith('https://') ? url : 'https://$slug.$siteDomain',
      invitationId: text('invitationId'),
      templateId: text('templateId'),
      // The old app wrote watermarkEnabled, and no status.
      watermark: (data['watermark'] ?? data['watermarkEnabled']) != false,
      status: data['status'] is String ? text('status') : 'live',
      details: Details.fromFirestore(
        details is Map ? details.cast<String, Object?>() : data,
      ),
      deployedAt: storedTime(data['deployedAt']),
      views: switch (data['views']) {
        final num n when n.isFinite && n > 0 => n.toInt(),
        _ => 0,
      },
    );
  }

  final String slug;
  final String userId;
  final String liveUrl;
  final String invitationId;
  final String templateId;

  /// The page carries the small OvidSi signature.
  final bool watermark;
  final String status;
  final Details details;
  final DateTime? deployedAt;
  final int views;

  bool get isLive => status == 'live';

  /// The invitation was changed after this page went live.
  bool isBehind(Invitation invitation) =>
      invitation.templateId != templateId ||
      invitation.slug != slug ||
      invitation.details.normalized() != details;

  @override
  bool operator ==(Object other) =>
      other is PublishedSite &&
      other.slug == slug &&
      other.userId == userId &&
      other.liveUrl == liveUrl &&
      other.invitationId == invitationId &&
      other.templateId == templateId &&
      other.watermark == watermark &&
      other.status == status &&
      other.details == details &&
      other.deployedAt == deployedAt &&
      other.views == views;

  @override
  int get hashCode => Object.hash(
    slug,
    userId,
    liveUrl,
    invitationId,
    templateId,
    watermark,
    status,
    details,
    deployedAt,
    views,
  );
}
