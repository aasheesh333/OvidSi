import 'package:cloud_firestore/cloud_firestore.dart';

/// Reads a moment from a Firestore field, a demo document or an API answer.
DateTime? storedTime(Object? value) => switch (value) {
  Timestamp() => value.toDate(),
  DateTime() => value,
  // Beyond this there is no such moment.
  int() when value.abs() <= 8640000000000000 =>
    DateTime.fromMillisecondsSinceEpoch(value),
  String() => DateTime.tryParse(value),
  _ => null,
};
