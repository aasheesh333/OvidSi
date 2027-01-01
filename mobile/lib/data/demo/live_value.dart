import 'dart:async';

/// A value in memory that can be watched, like a Firestore document.
class LiveValue<T> {
  LiveValue(this._value);

  T _value;
  final _changes = StreamController<T>.broadcast();

  T get value => _value;

  set value(T next) {
    _value = next;
    _changes.add(next);
  }

  /// The current value at once, then every change.
  Stream<T> watch() => Stream.multi((listener) {
    listener.add(_value);
    final changes = _changes.stream.listen(listener.add);
    listener.onCancel = changes.cancel;
  });
}
