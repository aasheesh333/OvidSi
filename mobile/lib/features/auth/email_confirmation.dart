import 'package:firebase_auth/firebase_auth.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../data/data.dart';

/// Confirms that an email address belongs to the person who typed it. The data layer has no call for this yet, so
/// this adapter talks to Firebase by itself; move it into `AuthRepository` and delete it here.
abstract interface class EmailConfirmation {
  /// Sends the message with the link. The free plan allows 1,000 of them a day, so only on a new account or a press.
  Future<void> send();

  /// Asks the server, because the link is opened in a browser. Accounts without a password are confirmed by Google.
  Future<bool> isConfirmed();
}

final emailConfirmationProvider = Provider<EmailConfirmation>(
  (ref) => ref.watch(envProvider).demo ? DemoEmailConfirmation() : const _FirebaseEmailConfirmation(),
);

/// True from the moment an account is made with an email address until the page about confirming it is left.
final newAccountProvider = NotifierProvider<NewAccount, bool>(NewAccount.new);

class NewAccount extends Notifier<bool> {
  @override
  bool build() => false;

  void set(bool value) => state = value;
}

class _FirebaseEmailConfirmation implements EmailConfirmation {
  const _FirebaseEmailConfirmation();

  User? get _user => FirebaseAuth.instance.currentUser;

  @override
  Future<void> send() async {
    try {
      await _user?.sendEmailVerification();
    } on Object catch (error) {
      throw AppFailure.from(error);
    }
  }

  @override
  Future<bool> isConfirmed() async {
    try {
      await _user?.reload();
      return _user?.emailVerified ?? false;
    } on Object catch (error) {
      throw AppFailure.from(error);
    }
  }
}

class DemoEmailConfirmation implements EmailConfirmation {
  int sent = 0;
  bool confirmed = false;
  AppFailure? failure;

  @override
  Future<void> send() async {
    if (failure case final failure?) throw failure;
    sent++;
  }

  @override
  Future<bool> isConfirmed() async => confirmed;
}
