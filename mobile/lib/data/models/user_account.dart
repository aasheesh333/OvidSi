import 'package:flutter/foundation.dart';

import 'stored_time.dart';
import 'text.dart';

/// `users/{uid}`. [proActive] and [unlockedTemplateIds] are written by the
/// server only.
@immutable
class UserAccount {
  const UserAccount({
    required this.uid,
    this.displayName = '',
    this.email = '',
    this.proActive = false,
    this.unlockedTemplateIds = const [],
    this.emailUpdates = false,
    this.createdAt,
  });

  factory UserAccount.fromFirestore(String uid, Map<String, Object?>? data) {
    final map = data ?? const <String, Object?>{};
    final unlocked = map['unlockedTemplateIds'];
    return UserAccount(
      uid: uid,
      displayName: cleanText(map['displayName'], 80),
      email: cleanText(map['email'], 160),
      proActive: map['proActive'] == true,
      unlockedTemplateIds: unlocked is List
          ? List.unmodifiable(unlocked.whereType<String>())
          : const [],
      emailUpdates: map['emailUpdates'] == true,
      createdAt: storedTime(map['createdAt']),
    );
  }

  final String uid;
  final String displayName;
  final String email;
  final bool proActive;
  final List<String> unlockedTemplateIds;

  /// The person agreed to receive news by email.
  final bool emailUpdates;
  final DateTime? createdAt;

  UserAccount copyWith({
    String? displayName,
    String? email,
    bool? proActive,
    List<String>? unlockedTemplateIds,
    bool? emailUpdates,
  }) => UserAccount(
    uid: uid,
    displayName: displayName ?? this.displayName,
    email: email ?? this.email,
    proActive: proActive ?? this.proActive,
    unlockedTemplateIds: unlockedTemplateIds ?? this.unlockedTemplateIds,
    emailUpdates: emailUpdates ?? this.emailUpdates,
    createdAt: createdAt,
  );

  @override
  bool operator ==(Object other) =>
      other is UserAccount &&
      other.uid == uid &&
      other.displayName == displayName &&
      other.email == email &&
      other.proActive == proActive &&
      listEquals(other.unlockedTemplateIds, unlockedTemplateIds) &&
      other.emailUpdates == emailUpdates &&
      other.createdAt == createdAt;

  @override
  int get hashCode => Object.hash(
    uid,
    displayName,
    email,
    proActive,
    Object.hashAll(unlockedTemplateIds),
    emailUpdates,
    createdAt,
  );
}
