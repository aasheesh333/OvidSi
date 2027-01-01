import 'dart:async';

import 'package:firebase_core/firebase_core.dart' show FirebaseException;
import 'package:flutter/foundation.dart';
import 'package:http/http.dart' show ClientException;

enum FailureKind {
  offline,
  timeout,
  signedOut,
  needsRecentSignIn,
  wrongPassword,
  emailInUse,
  weakPassword,
  invalidEmail,
  accountDisabled,
  otherSignInMethod,
  slugTaken,
  slugInvalid,
  detailsInvalid,
  proRequired,
  designGone,
  adLimit,
  adUnconfirmed,
  tooManyPages,
  tooManyPhotos,
  photoTooLarge,
  photoUnreadable,
  rateLimited,

  /// The day's free allowance of the server is used up. It starts again once a
  /// day; what was typed waits on the phone.
  dailyLimit,
  notFound,
  expired,
  notAllowed,
  updateApp,
  busy,
  unknown,
}

/// The one error type the screens see. [message] can be shown as it is.
@immutable
class AppFailure implements Exception {
  const AppFailure(this.kind, this.message, {this.fields = const {}});

  /// Turns anything a plugin, Firestore or the network throws into words.
  factory AppFailure.from(Object error) => switch (error) {
    AppFailure() => error,
    TimeoutException() => timeout,
    ClientException() => offline,
    FirebaseException(:final code) => _fromFirebase(code),
    _ => unknown,
  };

  /// From the error body of the API (contract section 8).
  factory AppFailure.fromApi(
    int status,
    String code,
    String message, [
    Map<String, String> fields = const {},
  ]) {
    final known = switch (code) {
      'slug_taken' => AppFailure(
        FailureKind.slugTaken,
        _or(message, 'This link is taken. Please choose another.'),
      ),
      'invalid_slug' => AppFailure(
        FailureKind.slugInvalid,
        _or(message, 'This link cannot be used. Please choose another.'),
      ),
      'invalid_details' => AppFailure(
        FailureKind.detailsInvalid,
        _or(message, 'Something in the details needs another look.'),
        fields: fields,
      ),
      'pro_required' => proRequired,
      'template_not_found' => const AppFailure(
        FailureKind.designGone,
        'This design is no longer available. Please choose another.',
      ),
      'ad_limit' => const AppFailure(
        FailureKind.adLimit,
        'No ad is available right now, and today\'s pages without one are used '
        'up. Your invitation is saved. Please try again later.',
      ),
      'too_many_pages' => AppFailure(
        FailureKind.tooManyPages,
        _or(message, 'Please take down a page you no longer need first.'),
      ),
      'too_many_photos' => AppFailure(
        FailureKind.tooManyPhotos,
        _or(message, 'Please remove a photo you no longer need first.'),
      ),
      'too_large' => const AppFailure(
        FailureKind.photoTooLarge,
        'This photo is too large. Please choose another.',
      ),
      'not_an_image' => photoUnreadable,
      'daily_limit' => dailyLimit,
      'recent_sign_in_required' => needsRecentSignIn,
      'app_check_failed' => const AppFailure(
        FailureKind.updateApp,
        'Please update OvidSi and try again.',
      ),
      'intent_expired' || 'intent_not_found' => const AppFailure(
        FailureKind.expired,
        'This took too long. Please start again.',
      ),
      'invitation_not_found' || 'page_not_found' => const AppFailure(
        FailureKind.notFound,
        'This was not found. It may have been removed on another phone.',
      ),
      _ => null,
    };
    return known ??
        switch (status) {
          401 => signedOut,
          403 => notAllowed,
          404 => const AppFailure(
            FailureKind.notFound,
            'This was not found. It may have been removed on another phone.',
          ),
          // Without one of our codes it comes from the host, not from a check of
          // ours: nobody's fault, and it lasts until the next day.
          429 => code.isEmpty ? dailyLimit : rateLimited,
          409 || >= 500 => busy,
          _ => unknown,
        };
  }

  final FailureKind kind;
  final String message;

  /// Messages for single details, keyed like the details map
  /// ('date', 'events.0.time').
  final Map<String, String> fields;

  /// The same action may work later.
  bool get canRetry => const {
    FailureKind.offline,
    FailureKind.timeout,
    FailureKind.rateLimited,
    FailureKind.dailyLimit,
    FailureKind.busy,
    FailureKind.adUnconfirmed,
    FailureKind.expired,
    FailureKind.unknown,
  }.contains(kind);

  static const offline = AppFailure(
    FailureKind.offline,
    'You are offline. Connect to the internet and try again.',
  );
  static const timeout = AppFailure(
    FailureKind.timeout,
    'The connection is slow. Please try again.',
  );
  static const photoUnreadable = AppFailure(
    FailureKind.photoUnreadable,
    'This photo could not be opened. Please choose another.',
  );
  static const signedOut = AppFailure(
    FailureKind.signedOut,
    'Please sign in again.',
  );
  static const needsRecentSignIn = AppFailure(
    FailureKind.needsRecentSignIn,
    'For your safety, please sign in once more and try again.',
  );
  static const notAllowed = AppFailure(
    FailureKind.notAllowed,
    'This could not be saved with your account.',
  );
  static const rateLimited = AppFailure(
    FailureKind.rateLimited,
    'Too many tries. Please wait a few minutes.',
  );

  /// The hour is the one the server gives.
  static const dailyLimit = AppFailure(
    FailureKind.dailyLimit,
    'Sorry, OvidSi is full for today. What you typed is safe on this phone. '
    'Please try again after 2 pm, India time.',
  );
  static const busy = AppFailure(
    FailureKind.busy,
    'The service is busy. Please try again in a moment.',
  );
  static const adUnconfirmed = AppFailure(
    FailureKind.adUnconfirmed,
    'Your ad is still being confirmed. Please check again in a minute.',
  );
  static const unknown = AppFailure(
    FailureKind.unknown,
    'Something went wrong. Please try again.',
  );

  /// The iOS app does not speak about Pro to people who do not have it.
  static AppFailure get proRequired => AppFailure(
    FailureKind.proRequired,
    defaultTargetPlatform == TargetPlatform.iOS
        ? 'This design is not available for your account. Please choose another.'
        : 'Available for OvidSi Pro accounts. Once active on your account, it '
              'unlocks here.',
  );

  static String _or(String message, String fallback) =>
      message.isEmpty ? fallback : message;

  static AppFailure _fromFirebase(String code) => switch (code) {
    'network-request-failed' || 'unavailable' => offline,
    'deadline-exceeded' => timeout,
    'permission-denied' => notAllowed,
    'unauthenticated' || 'user-token-expired' => signedOut,
    'not-found' => const AppFailure(
      FailureKind.notFound,
      'This was not found. It may have been removed on another phone.',
    ),
    'resource-exhausted' || 'quota-exceeded' => dailyLimit,
    'too-many-requests' => rateLimited,
    'requires-recent-login' => needsRecentSignIn,
    'user-mismatch' => const AppFailure(
      FailureKind.wrongPassword,
      'That is a different account. Please use the one you are signed in with.',
    ),
    'invalid-credential' ||
    'wrong-password' ||
    'user-not-found' ||
    'INVALID_LOGIN_CREDENTIALS' => const AppFailure(
      FailureKind.wrongPassword,
      'The email or password is not right.',
    ),
    'email-already-in-use' => const AppFailure(
      FailureKind.emailInUse,
      'This email already has an account. Please sign in.',
    ),
    'weak-password' => const AppFailure(
      FailureKind.weakPassword,
      'Use at least 8 characters for the password.',
    ),
    'invalid-email' || 'missing-email' => const AppFailure(
      FailureKind.invalidEmail,
      'This email address is not complete.',
    ),
    'user-disabled' => const AppFailure(
      FailureKind.accountDisabled,
      'This account has been switched off. Please contact us.',
    ),
    'account-exists-with-different-credential' => const AppFailure(
      FailureKind.otherSignInMethod,
      'This email is used with another way of signing in. Please use that one.',
    ),
    _ => unknown,
  };

  @override
  bool operator ==(Object other) =>
      other is AppFailure &&
      other.kind == kind &&
      other.message == message &&
      mapEquals(other.fields, fields);

  @override
  int get hashCode => Object.hash(kind, message);

  @override
  String toString() => 'AppFailure.${kind.name}: $message';
}
