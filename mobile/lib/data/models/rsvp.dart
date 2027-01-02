import 'package:flutter/foundation.dart';

import 'stored_time.dart';
import 'text.dart';

/// A reply a guest left on the live page.
@immutable
class Rsvp {
  const Rsvp({
    required this.id,
    required this.guestName,
    required this.attending,
    required this.guestCount,
    this.message = '',
    this.createdAt,
  });

  factory Rsvp.fromFirestore(String id, Map<String, Object?> data) => Rsvp(
    id: id,
    guestName: cleanText(data['guestName'], 80),
    attending: data['attending'] == true,
    guestCount: switch (data['guestCount']) {
      final num n when n.isFinite && n >= 1 => n.toInt(),
      _ => 1,
    },
    message: cleanText(data['message'], 400, lines: true),
    createdAt: storedTime(data['createdAt']),
  );

  final String id;
  final String guestName;
  final bool attending;

  /// People coming, the guest included.
  final int guestCount;
  final String message;
  final DateTime? createdAt;

  @override
  bool operator ==(Object other) =>
      other is Rsvp &&
      other.id == id &&
      other.guestName == guestName &&
      other.attending == attending &&
      other.guestCount == guestCount &&
      other.message == message &&
      other.createdAt == createdAt;

  @override
  int get hashCode =>
      Object.hash(id, guestName, attending, guestCount, message, createdAt);
}

@immutable
class RsvpSummary {
  const RsvpSummary({
    required this.replies,
    required this.attending,
    required this.declined,
    required this.people,
  });

  factory RsvpSummary.of(List<Rsvp> rsvps) {
    final coming = rsvps.where((rsvp) => rsvp.attending);
    return RsvpSummary(
      replies: rsvps.length,
      attending: coming.length,
      declined: rsvps.length - coming.length,
      people: coming.fold(0, (sum, rsvp) => sum + rsvp.guestCount),
    );
  }

  final int replies;
  final int attending;
  final int declined;

  /// Everyone expected, with the people each guest brings.
  final int people;
}
