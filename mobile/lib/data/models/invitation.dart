import 'package:flutter/foundation.dart';

import 'details.dart';
import 'details_legacy.dart';
import 'slug.dart';
import 'stored_time.dart';
import 'template.dart';

/// `users/{uid}/invitations/{id}`: the details, the chosen design and the
/// chosen link. [paid] is written by the server only.
@immutable
class Invitation {
  const Invitation({
    required this.id,
    required this.userId,
    required this.templateId,
    required this.slug,
    required this.details,
    this.paid = false,
    this.paidSource = '',
    this.createdAt,
    this.updatedAt,
    this.isStored = false,
    this.isLegacy = false,
  });

  factory Invitation.fromFirestore(String id, Map<String, Object?> data) {
    String text(String key) => data[key] is String ? data[key]! as String : '';
    return Invitation(
      id: id,
      userId: text('userId'),
      templateId: text('templateId'),
      slug: sanitizeSlug(text('slug')),
      details: Details.fromFirestore(data),
      paid: data['paid'] == true,
      paidSource: text('paidSource'),
      createdAt: storedTime(data['createdAt']),
      updatedAt: storedTime(data['updatedAt']),
      isStored: true,
      isLegacy: isLegacyDetails(data),
    );
  }

  final String id;
  final String userId;
  final String templateId;
  final String slug;
  final Details details;
  final bool paid;

  /// `razorpay`, `admin` or `apple`; '' when [paid] is false.
  final String paidSource;
  final DateTime? createdAt;
  final DateTime? updatedAt;

  /// false until the first save.
  final bool isStored;

  /// Written by the old app and not saved since.
  final bool isLegacy;

  /// What the owner may write, without timestamps.
  Map<String, Object> toFirestore() => {
    ...details.toFirestore(),
    'userId': userId,
    'templateId': templateId,
    'slug': sanitizeSlug(slug),
  };

  Invitation copyWith({
    String? templateId,
    String? slug,
    Details? details,
    bool? paid,
    String? paidSource,
    DateTime? createdAt,
    DateTime? updatedAt,
    bool? isStored,
    bool? isLegacy,
  }) => Invitation(
    id: id,
    userId: userId,
    templateId: templateId ?? this.templateId,
    slug: slug ?? this.slug,
    details: details ?? this.details,
    paid: paid ?? this.paid,
    paidSource: paidSource ?? this.paidSource,
    createdAt: createdAt ?? this.createdAt,
    updatedAt: updatedAt ?? this.updatedAt,
    isStored: isStored ?? this.isStored,
    isLegacy: isLegacy ?? this.isLegacy,
  );

  /// The same invitation in another design. Words the person typed stay; the
  /// entrance follows the new design unless the person chose one. Answers to
  /// the questions of earlier designs stay too, as many as can be stored, and
  /// those the new design asks for come first.
  Invitation withTemplate(TemplateSpec template) => copyWith(
    templateId: template.id,
    details: details.keepingExtra(
      template.extraFields.map((question) => question.key),
    ),
  );

  @override
  bool operator ==(Object other) =>
      other is Invitation &&
      other.id == id &&
      other.userId == userId &&
      other.templateId == templateId &&
      other.slug == slug &&
      other.details == details &&
      other.paid == paid &&
      other.paidSource == paidSource &&
      other.createdAt == createdAt &&
      other.updatedAt == updatedAt &&
      other.isStored == isStored &&
      other.isLegacy == isLegacy;

  @override
  int get hashCode => Object.hash(
    id,
    userId,
    templateId,
    slug,
    details,
    paid,
    paidSource,
    createdAt,
    updatedAt,
    isStored,
    isLegacy,
  );
}
