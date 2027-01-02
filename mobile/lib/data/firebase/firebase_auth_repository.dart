import 'dart:async';

import 'package:firebase_auth/firebase_auth.dart';
import 'package:flutter/foundation.dart';
import 'package:google_sign_in/google_sign_in.dart';

import '../failure.dart';
import '../repositories/auth_repository.dart';

class FirebaseAuthRepository implements AuthRepository {
  FirebaseAuthRepository({
    required this._auth,
    required this._googleWebClientId,
    required this._googleIosClientId,
  });

  final FirebaseAuth _auth;
  final String _googleWebClientId;
  final String _googleIosClientId;
  Future<void>? _googleReady;

  /// From the last Apple sign-in; revokes our access when the account goes.
  String? _appleCode;

  static bool get _isIos => defaultTargetPlatform == TargetPlatform.iOS;

  @override
  Set<SignInMethod> get available => {
    SignInMethod.password,
    SignInMethod.google,
    if (_isIos) SignInMethod.apple,
  };

  @override
  Stream<AuthUser?> watch() => _auth.userChanges().map(_read).distinct();

  @override
  AuthUser? get current => _read(_auth.currentUser);

  @override
  Future<AuthUser> createAccount({
    required String email,
    required String password,
    String displayName = '',
  }) => _guard(() async {
    final result = await _auth.createUserWithEmailAndPassword(
      email: email.trim(),
      password: password,
    );
    final name = displayName.trim();
    if (name.isNotEmpty) {
      await result.user!.updateDisplayName(name);
      await _auth.currentUser?.reload();
    }
    return current ?? _read(result.user)!;
  });

  @override
  Future<AuthUser> signInWithPassword({
    required String email,
    required String password,
  }) => _guard(() async {
    final result = await _auth.signInWithEmailAndPassword(
      email: email.trim(),
      password: password,
    );
    return _read(result.user)!;
  });

  @override
  Future<AuthUser?> signInWithGoogle() => _guard(() async {
    final credential = await _googleCredential();
    if (credential == null) return null;
    final result = await _auth.signInWithCredential(credential);
    return _read(result.user);
  });

  @override
  Future<AuthUser?> signInWithApple() => _guard(() async {
    final result = await _appleSheet(() => _auth.signInWithProvider(_apple));
    return _read(result?.user);
  });

  @override
  Future<void> sendPasswordReset(String email) => _guard(() async {
    try {
      await _auth.sendPasswordResetEmail(email: email.trim());
    } on FirebaseAuthException catch (error) {
      // Telling people which emails have an account would be a leak.
      if (error.code != 'user-not-found') rethrow;
    }
  });

  @override
  Future<bool> reauthenticate({String? password}) => _guard(() async {
    final user = _auth.currentUser;
    if (user == null) throw AppFailure.signedOut;
    if (password != null) {
      await user.reauthenticateWithCredential(
        EmailAuthProvider.credential(
          email: user.email ?? '',
          password: password,
        ),
      );
    } else if (_read(user)!.methods.contains(SignInMethod.apple) && _isIos) {
      final result = await _appleSheet(
        () => user.reauthenticateWithProvider(_apple),
      );
      if (result == null) return false;
    } else {
      final credential = await _googleCredential();
      if (credential == null) return false;
      await user.reauthenticateWithCredential(credential);
    }
    await user.getIdToken(true);
    return true;
  });

  /// Apple asks for this when an account is deleted. It is not a reason to keep
  /// the account when Apple cannot be reached.
  Future<void> revokeApple() async {
    final code = _appleCode;
    if (code == null) return;
    try {
      await _auth.revokeTokenWithAuthorizationCode(code);
    } on FirebaseException catch (error) {
      debugPrint('Apple access was not revoked: ${error.code}');
    }
    _appleCode = null;
  }

  @override
  Future<void> signOut() => _guard(() async {
    try {
      await _prepareGoogle();
      await GoogleSignIn.instance.signOut();
    } on Object catch (error) {
      // Whatever Google's part does, for example on a phone without Play
      // services, the person must get out of the account.
      debugPrint('Google sign-out: $error');
    }
    _appleCode = null;
    await _auth.signOut();
  });

  /// May run once only for the life of the app.
  Future<void> _prepareGoogle() =>
      _googleReady ??= GoogleSignIn.instance.initialize(
        clientId: _isIos ? _googleIosClientId : null,
        serverClientId: _googleWebClientId,
      );

  Future<OAuthCredential?> _googleCredential() async {
    await _prepareGoogle();
    try {
      final account = await GoogleSignIn.instance.authenticate();
      final idToken = account.authentication.idToken;
      if (idToken == null) throw AppFailure.unknown;
      return GoogleAuthProvider.credential(idToken: idToken);
    } on GoogleSignInException catch (error) {
      if (error.code == GoogleSignInExceptionCode.canceled) {
        // A wrong fingerprint in the Firebase console also ends up here.
        debugPrint('Google sign-in closed: ${error.description}');
        return null;
      }
      throw error.code == GoogleSignInExceptionCode.interrupted
          ? AppFailure.busy
          : AppFailure.unknown;
    }
  }

  static AppleAuthProvider get _apple => AppleAuthProvider()
    ..addScope('email')
    ..addScope('name');

  Future<UserCredential?> _appleSheet(
    Future<UserCredential> Function() open,
  ) async {
    try {
      final result = await open();
      _appleCode = result.additionalUserInfo?.authorizationCode;
      return result;
    } on FirebaseAuthException catch (error) {
      if (const {'canceled', 'web-context-canceled'}.contains(error.code)) {
        return null;
      }
      rethrow;
    }
  }

  static Future<T> _guard<T>(Future<T> Function() action) async {
    try {
      return await action();
    } catch (error) {
      throw AppFailure.from(error);
    }
  }

  static AuthUser? _read(User? user) => user == null
      ? null
      : AuthUser(
          uid: user.uid,
          email: user.email ?? '',
          displayName: user.displayName ?? '',
          methods: {
            for (final info in user.providerData)
              ?switch (info.providerId) {
                'password' => SignInMethod.password,
                'google.com' => SignInMethod.google,
                'apple.com' => SignInMethod.apple,
                _ => null,
              },
          },
        );
}
