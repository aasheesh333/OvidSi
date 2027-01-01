import 'package:flutter/foundation.dart';

enum SignInMethod { password, google, apple }

@immutable
class AuthUser {
  const AuthUser({
    required this.uid,
    this.email = '',
    this.displayName = '',
    this.methods = const {},
  });

  final String uid;
  final String email;
  final String displayName;

  /// How this account can sign in.
  final Set<SignInMethod> methods;

  /// Re-authentication asks for the password first when there is one.
  bool get hasPassword => methods.contains(SignInMethod.password);

  @override
  bool operator ==(Object other) =>
      other is AuthUser &&
      other.uid == uid &&
      other.email == email &&
      other.displayName == displayName &&
      setEquals(other.methods, methods);

  @override
  int get hashCode =>
      Object.hash(uid, email, displayName, Object.hashAllUnordered(methods));
}

/// Signing in and out. Every method throws only an AppFailure.
abstract interface class AuthRepository {
  /// The signed-in person, or null. Emits the current state at once.
  Stream<AuthUser?> watch();
  AuthUser? get current;

  /// Google on both platforms, Apple on iOS.
  Set<SignInMethod> get available;

  Future<AuthUser> createAccount({
    required String email,
    required String password,
    String displayName = '',
  });
  Future<AuthUser> signInWithPassword({
    required String email,
    required String password,
  });

  /// null when the person closed the sheet.
  Future<AuthUser?> signInWithGoogle();

  /// null when the person closed the sheet.
  Future<AuthUser?> signInWithApple();

  /// Says nothing about whether the email has an account.
  Future<void> sendPasswordReset(String email);

  /// Needed right before an account is deleted. With [password] the password is
  /// checked; without it the Google or Apple sheet opens. false when the person
  /// closed the sheet.
  Future<bool> reauthenticate({String? password});

  Future<void> signOut();
}
