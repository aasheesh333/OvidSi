import 'package:cloud_firestore/cloud_firestore.dart';

/// Reads a moment from a Firestore field, a demo document or an API answer.
DateTime? storedTime(Object? value) => switch (value) {
  Timestamp() => value.toDate(),
  DateTime() => value,
  int() => DateTime.fromMillisecondsSinceEpoch(value),
  String() => DateTime.tryParse(value),
  _ => null,
};
