import 'dart:async';

import 'package:flutter/services.dart';
import 'package:flutter/widgets.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:ovidsi/app/routes.dart';
import 'package:ovidsi/core/core.dart';
import 'package:ovidsi/data/data.dart' hide TemplateFonts;
import 'package:ovidsi/data/demo/demo_backend.dart';
import 'package:ovidsi/features/auth/confirm_email_screen.dart';
import 'package:ovidsi/features/auth/email_confirmation.dart';
import 'package:ovidsi/features/auth/sign_in_screen.dart';
import 'package:ovidsi/features/gallery/gallery_screen.dart';

import '../support.dart';

/// Answers only when told to, and remembers what it was asked.
class _Auth extends DemoAuth {
  _Auth() : super(signedIn: false, pause: Duration.zero);

  final asked = <String>[];
  Completer<void>? hold;
  AppFailure? fail;
  bool closeSheet = false;

  Future<void> _ask(String what) async {
    asked.add(what);
    await hold?.future;
    if (fail case final failure?) throw failure;
  }

  @override
  Future<AuthUser?> signInWithGoogle() async {
    await _ask('google');
    return closeSheet ? null : super.signInWithGoogle();
  }

  @override
  Future<AuthUser> signInWithPassword({required String email, required String password}) async {
    await _ask('sign in $email $password');
    return super.signInWithPassword(email: email, password: password);
  }

  @override
  Future<AuthUser> createAccount({required String email, required String password, String displayName = ''}) async {
    await _ask('create $email $password');
    return super.createAccount(email: email, password: password);
  }

  @override
  Future<void> sendPasswordReset(String email) => _ask('reset $email');
}

void main() {
  setUpAll(loadApp);

  late _Auth auth;
  late DemoEmailConfirmation mail;
  setUp(() {
    auth = _Auth();
    mail = DemoEmailConfirmation();
  });

  Future<void> open(WidgetTester t, {Size window = Window.phone, double textScale = 1}) => openApp(
    t,
    signedIn: false,
    window: window,
    textScale: textScale,
    overrides: [authRepositoryProvider.overrideWithValue(auth), emailConfirmationProvider.overrideWithValue(mail)],
  );

  Future<void> press(WidgetTester t, String label) async {
    final button = find.text(label).last;
    await t.ensureVisible(button);
    await t.pump();
    await t.tap(button);
    await settle(t, 900);
  }

  Finder field(String label) =>
      find.descendant(of: find.widgetWithText(GlassField, label), matching: find.byType(EditableText));
  Future<void> type(WidgetTester t, String label, String text) async {
    await t.enterText(field(label), text);
    await settle(t, 120);
  }

  String typed(WidgetTester t, String label) => t.widget<EditableText>(field(label)).controller.text;
  bool focused(WidgetTester t, String label) => t.widget<EditableText>(field(label)).focusNode.hasFocus;

  testWidgets('Google leads to the designs', (t) async {
    await open(t);
    await press(t, 'Continue with Google');
    expect(auth.asked, ['google']);
    expect(find.byType(GalleryScreen), findsOneWidget);
  });

  testWidgets('closing the Google sheet says nothing and leaves everything ready', (t) async {
    auth.closeSheet = true;
    await open(t);
    await press(t, 'Continue with Google');
    expect(find.byType(SignInScreen), findsOneWidget);
    await press(t, 'Continue with Google');
    expect(auth.asked, ['google', 'google']);
  });

  testWidgets('a second press while signing in does nothing', (t) async {
    auth.hold = Completer();
    await open(t);
    await press(t, 'Continue with Google');
    await t.tap(find.byType(GlassButton).first);
    await t.tap(find.text('Use email'));
    await settle(t, 400);
    expect(auth.asked, ['google']);
    expect(find.text('Welcome back'), findsNothing);
    auth.hold!.complete();
    await settle(t, 900);
    expect(find.byType(GalleryScreen), findsOneWidget);
  });

  testWidgets('offline is said in the card, and trying again works', (t) async {
    auth.fail = AppFailure.offline;
    await open(t);
    await press(t, 'Continue with Google');
    expect(find.text(AppFailure.offline.message), findsOneWidget);
    auth.fail = null;
    await press(t, 'Continue with Google');
    expect(find.byType(GalleryScreen), findsOneWidget);
  });

  testWidgets('on a day when the server is full, that is said kindly and nothing typed is lost', (t) async {
    auth.fail = AppFailure.dailyLimit;
    await open(t);
    await press(t, 'Use email');
    await type(t, 'Email', 'farah@example.com');
    await type(t, 'Password', 'mango-tree');
    await press(t, 'Sign in');
    expect(find.textContaining('OvidSi is full for today'), findsOneWidget);
    expect(find.textContaining('safe on this phone'), findsNothing, reason: 'a password is never kept');
    expect(typed(t, 'Email'), 'farah@example.com');
    expect(typed(t, 'Password'), 'mango-tree');
    expect(auth.asked, hasLength(1), reason: 'nothing tries again by itself');
    await shoot(t, 'auth/daily_limit');
    auth.fail = null;
    await press(t, 'Sign in');
    expect(find.byType(GalleryScreen), findsOneWidget);
  });

  testWidgets('with a keyboard alone: next leads from the address to the password, done sends', (t) async {
    await open(t);
    await t.sendKeyEvent(LogicalKeyboardKey.tab);
    await t.sendKeyEvent(LogicalKeyboardKey.tab);
    await t.pump();
    expect(find.bySemanticsLabel('Use email'), findsOneWidget);
    await t.sendKeyEvent(LogicalKeyboardKey.enter);
    await settle(t, 900);
    expect(find.text('Welcome back'), findsOneWidget, reason: 'the second button was reached and pressed by keys');
    expect(focused(t, 'Email'), isTrue);
    t.testTextInput.enterText('farah@example.com');
    await t.testTextInput.receiveAction(TextInputAction.next);
    await settle(t, 200);
    expect(focused(t, 'Password'), isTrue);
    t.testTextInput.enterText('mango-tree');
    await t.testTextInput.receiveAction(TextInputAction.done);
    await settle(t, 900);
    expect(auth.asked, ['sign in farah@example.com mango-tree']);
    expect(find.byType(GalleryScreen), findsOneWidget);
  });

  testWidgets('an address and a password are checked before anything is sent', (t) async {
    await open(t);
    await press(t, 'Use email');
    await press(t, 'Sign in');
    expect(find.text('Please type your email address.'), findsOneWidget);
    expect(focused(t, 'Email'), isTrue);
    await type(t, 'Email', 'farah@');
    expect(find.text('Please type your email address.'), findsNothing, reason: 'typing clears the message');
    await press(t, 'Sign in');
    expect(find.text('This email address is not complete.'), findsOneWidget);
    await type(t, 'Email', ' farah@example.com ');
    await press(t, 'Sign in');
    expect(find.text('Please type your password.'), findsOneWidget);
    expect(focused(t, 'Password'), isTrue);
    expect(auth.asked, isEmpty);
    await type(t, 'Password', 'secret');
    await press(t, 'Sign in');
    expect(auth.asked, ['sign in farah@example.com secret'], reason: 'old passwords may be short');
    expect(find.byType(GalleryScreen), findsOneWidget);
  });

  testWidgets('a wrong password is said at the password, and nothing typed is lost', (t) async {
    await open(t);
    await press(t, 'Use email');
    await type(t, 'Email', 'farah@example.com');
    await type(t, 'Password', DemoAuth.wrongPassword);
    await press(t, 'Sign in');
    expect(find.text('The email or password is not right.'), findsOneWidget);
    expect(typed(t, 'Email'), 'farah@example.com');
    expect(typed(t, 'Password'), DemoAuth.wrongPassword);
    expect(focused(t, 'Password'), isTrue);
  });

  testWidgets('the keyboard, a turn of the phone and the other steps keep what was typed', (t) async {
    await open(t);
    await press(t, 'Use email');
    await type(t, 'Email', 'farah@example.com');
    await type(t, 'Password', 'mango-tree');
    await setKeyboard(t, 300);
    expect(typed(t, 'Password'), 'mango-tree');
    expect(t.getBottomLeft(find.text('Sign in').last).dy, lessThan(Window.phone.height - 300));
    expect(t.getRect(field('Email')).top, greaterThan(28));
    await setKeyboard(t, 0);
    setWindow(t, Window.sideways);
    await settle(t);
    expect(typed(t, 'Email'), 'farah@example.com');
    expect(typed(t, 'Password'), 'mango-tree');
    await press(t, 'Create account');
    expect(typed(t, 'Email'), 'farah@example.com');
    expect(typed(t, 'Password'), 'mango-tree');
  });

  testWidgets('a new account goes past the page about the message, which never holds anybody up', (t) async {
    await open(t);
    await press(t, 'Use email');
    await press(t, 'Create account');
    await type(t, 'Email', 'farah@example.com');
    await type(t, 'Password', 'mango');
    await press(t, 'Create account');
    expect(find.text('Use at least 8 characters.'), findsOneWidget);
    expect(auth.asked, isEmpty);
    await type(t, 'Password', 'mango-tree');
    await press(t, 'Create account');
    expect(auth.asked, ['create farah@example.com mango-tree']);
    expect(find.byType(ConfirmEmailScreen), findsOneWidget);
    expect(mail.sent, 1);
    await showPictures(t);
    await shoot(t, 'auth/confirm');

    // A second message only after a while.
    await press(t, 'Send it again');
    expect(mail.sent, 1);
    await t.pump(const Duration(seconds: 61));
    await press(t, 'Send it again');
    expect(mail.sent, 2);

    await press(t, 'Go to the designs');
    expect(find.byType(GalleryScreen), findsOneWidget);
    expect(await pressBack(t), isFalse, reason: 'there is no way back to the message');
  });

  testWidgets('coming back from the message with a confirmed address moves on by itself', (t) async {
    await open(t);
    await press(t, 'Use email');
    await press(t, 'Create account');
    await type(t, 'Email', 'farah@example.com');
    await type(t, 'Password', 'mango-tree');
    await press(t, 'Create account');
    for (final confirmed in [false, true]) {
      mail.confirmed = confirmed;
      for (final state in [AppLifecycleState.inactive, AppLifecycleState.hidden, AppLifecycleState.paused]) {
        t.binding.handleAppLifecycleStateChanged(state);
      }
      for (final state in [AppLifecycleState.hidden, AppLifecycleState.inactive, AppLifecycleState.resumed]) {
        t.binding.handleAppLifecycleStateChanged(state);
      }
      await settle(t, 900);
      expect(find.byType(GalleryScreen), confirmed ? findsOneWidget : findsNothing);
    }
    expect(find.text('Your email is confirmed'), findsOneWidget);
    await settle(t, 6000);
  });

  testWidgets('led to that page later, it calls nothing sent, and sends only when asked', (t) async {
    await openApp(t, at: AppRoutes.confirmEmail, overrides: [emailConfirmationProvider.overrideWithValue(mail)]);
    expect(find.byType(ConfirmEmailScreen), findsOneWidget);
    expect(find.text('Confirm your email'), findsOneWidget);
    expect(find.textContaining('We sent'), findsNothing);
    expect(mail.sent, 0);
    await press(t, 'Send it again');
    expect(mail.sent, 1);
    expect(find.textContaining('We sent a link to ananya@example.com'), findsOneWidget);
    await settle(t, 6000);
  });

  testWidgets('led to that page with an address that is confirmed already, it moves on at once', (t) async {
    mail.confirmed = true;
    await openApp(t, at: AppRoutes.confirmEmail, overrides: [emailConfirmationProvider.overrideWithValue(mail)]);
    expect(find.byType(GalleryScreen), findsOneWidget);
    expect(find.byType(ConfirmEmailScreen), findsNothing);
    await settle(t, 6000);
  });

  testWidgets('the message could not be sent: said so, and the way on is open', (t) async {
    mail.failure = AppFailure.offline;
    await open(t);
    await press(t, 'Use email');
    await press(t, 'Create account');
    await type(t, 'Email', 'farah@example.com');
    await type(t, 'Password', 'mango-tree');
    await press(t, 'Create account');
    expect(find.textContaining('could not be sent'), findsOneWidget);
    expect(find.textContaining('We sent'), findsNothing);
    await press(t, 'Go to the designs');
    expect(find.byType(GalleryScreen), findsOneWidget);
  });

  testWidgets('an address that has an account is said at the address, and signing in keeps it', (t) async {
    auth.fail = const AppFailure(FailureKind.emailInUse, 'This email already has an account.');
    await open(t);
    await press(t, 'Use email');
    await press(t, 'Create account');
    await type(t, 'Email', 'farah@example.com');
    await type(t, 'Password', 'mango-tree');
    await press(t, 'Create account');
    expect(find.text('This email already has an account.'), findsOneWidget);
    auth.fail = null;
    await press(t, 'I have an account');
    expect(find.text('This email already has an account.'), findsNothing);
    await press(t, 'Sign in');
    expect(find.byType(GalleryScreen), findsOneWidget, reason: 'no page about confirming after a failed try');
  });

  testWidgets('a new password: says only what is known, and waits before sending again', (t) async {
    await open(t);
    await press(t, 'Use email');
    await type(t, 'Email', 'farah@example.com');
    await press(t, 'Forgot password?');
    expect(find.widgetWithText(GlassField, 'Password'), findsNothing);
    expect(typed(t, 'Email'), 'farah@example.com');
    await press(t, 'Send the link');
    expect(auth.asked, ['reset farah@example.com']);
    expect(find.textContaining('If farah@example.com has an account'), findsOneWidget);
    await shoot(t, 'auth/reset_sent');
    await press(t, 'Send it again');
    expect(auth.asked, hasLength(1));
    await t.pump(const Duration(seconds: 61));
    await press(t, 'Send it again');
    expect(auth.asked, hasLength(2));
    await press(t, 'Back to sign in');
    expect(typed(t, 'Email'), 'farah@example.com');
    await settle(t, 5000);
  });

  testWidgets('back goes one step at a time, then out', (t) async {
    await open(t);
    await press(t, 'Use email');
    await press(t, 'Create account');
    expect(await pressBack(t), isTrue);
    expect(find.text('Welcome back'), findsOneWidget);
    expect(await pressBack(t), isTrue);
    expect(find.text('Continue with Google'), findsOneWidget);
    expect(await pressBack(t), isFalse);
  });

  testWidgets('Android closes the app: the step and the address are kept, the password is not', (t) async {
    await open(t);
    await press(t, 'Use email');
    await press(t, 'Create account');
    await type(t, 'Email', 'farah@example.com');
    await type(t, 'Password', 'mango-tree');
    await t.restartAndRestore();
    await settle(t, 900);
    expect(find.text('Create your account'), findsOneWidget);
    expect(typed(t, 'Email'), 'farah@example.com');
    expect(typed(t, 'Password'), isEmpty);
  });

  testWidgets('Android closes the app after the link was sent: it can be sent again', (t) async {
    await open(t);
    await press(t, 'Use email');
    await type(t, 'Email', 'farah@example.com');
    await press(t, 'Forgot password?');
    await press(t, 'Send the link');
    await t.restartAndRestore();
    await settle(t, 900);
    expect(find.text('Check your email'), findsOneWidget);
    await press(t, 'Send it again');
    expect(auth.asked, ['reset farah@example.com', 'reset farah@example.com']);
    await settle(t, 6000);
  });

  testWidgets('the eye shows and hides the password', (t) async {
    await open(t);
    await press(t, 'Use email');
    expect(t.widget<EditableText>(field('Password')).obscureText, isTrue);
    await t.tap(find.bySemanticsLabel('Show password'));
    await settle(t, 200);
    expect(t.widget<EditableText>(field('Password')).obscureText, isFalse);
    await t.tap(find.bySemanticsLabel('Hide password'));
    await settle(t, 200);
    expect(t.widget<EditableText>(field('Password')).obscureText, isTrue);
  });

  testWidgets('the phone knows which field is which', (t) async {
    await open(t);
    await press(t, 'Use email');
    expect(t.widget<EditableText>(field('Email')).autofillHints, contains(AutofillHints.username));
    expect(t.widget<EditableText>(field('Password')).autofillHints, [AutofillHints.password]);
    await press(t, 'Create account');
    expect(t.widget<EditableText>(field('Password')).autofillHints, [AutofillHints.newPassword]);
  });

  for (final (window, scale) in [
    (Window.small, 2.0),
    (Window.small, 1.0),
    (Window.sideways, 1.3),
    (Window.phone, 2.0),
  ]) {
    testWidgets('everything can be reached at $window, text at $scale', (t) async {
      await open(t, window: window, textScale: scale);
      await press(t, 'Use email');
      await setKeyboard(t, 200);
      await type(t, 'Email', 'farah@example.com');
      await type(t, 'Password', 'mango-tree');
      await press(t, 'Create account');
      await press(t, 'Create account');
      expect(auth.asked, ['create farah@example.com mango-tree']);
      await setKeyboard(t, 0);
      await press(t, 'Go to the designs');
      expect(find.byType(GalleryScreen), findsOneWidget);
    });
  }

  testWidgets('read aloud: title, sentence, ways in, terms; large enough to press', (t) async {
    final handle = t.ensureSemantics();
    await open(t);
    await expectLater(t, meetsGuideline(androidTapTargetGuideline));
    await expectLater(t, meetsGuideline(labeledTapTargetGuideline));
    final order = [for (final node in t.semantics.simulatedAccessibilityTraversal()) node.label];
    final wanted = ['OvidSi,', 'Invitations worth keeping', 'Fill in', 'Continue with Google', 'Use email', 'Terms'];
    final at = [for (final w in wanted) order.indexWhere((label) => label.startsWith(w))];
    expect(at, isNot(contains(-1)), reason: '$order');
    expect(at, [...at]..sort(), reason: '$order');
    await press(t, 'Use email');
    await expectLater(t, meetsGuideline(labeledTapTargetGuideline));
    handle.dispose();
  });

  testWidgets('no address can be read from outside the door', (t) async {
    await openApp(t, signedIn: false, at: AppRoutes.account);
    expect(find.byType(SignInScreen), findsOneWidget);
  });
}
