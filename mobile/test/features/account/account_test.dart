import 'package:flutter/services.dart';
import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/misc.dart' show Override;
import 'package:flutter_test/flutter_test.dart';
import 'package:ovidsi/app/routes.dart';
import 'package:ovidsi/core/core.dart';
import 'package:ovidsi/data/data.dart' hide TemplateFonts;
import 'package:ovidsi/data/demo/demo_backend.dart';
import 'package:ovidsi/features/account/account_screen.dart';
import 'package:ovidsi/features/account/account_sheets.dart';
import 'package:ovidsi/features/auth/email_confirmation.dart';
import 'package:ovidsi/features/auth/sign_in_screen.dart';
import 'package:ovidsi/features/pages/page_list.dart';
import 'package:ovidsi/shared/shared.dart';
import 'package:shared_preferences/shared_preferences.dart';

import '../pages/picture.dart';
import '../support.dart';

/// Signs in as whoever the test wants, and answers "is it really you" as the test says.
class _Auth extends DemoAuth {
  _Auth(this.who) : super(signedIn: true, pause: Duration.zero);

  final AuthUser who;
  final asked = <String>[];
  bool closesSheet = false;
  AppFailure? fail;

  @override
  Stream<AuthUser?> watch() => super.watch().map((user) => user == null ? null : who);

  @override
  AuthUser? get current => super.current == null ? null : who;

  @override
  Future<bool> reauthenticate({String? password}) async {
    asked.add(password == null ? 'sheet' : 'password $password');
    if (fail case final failure?) throw failure;
    if (closesSheet) return false;
    return super.reauthenticate(password: password);
  }
}

class _Backend extends DemoBackend {
  _Backend(this._auth, {super.pro, super.pause = Duration.zero}) : super(catalog: appCatalog, now: demoNow);

  final _Auth _auth;

  @override
  DemoAuth get auth => _auth;
}

class _Ads extends DemoAds {
  _Ads() : super(AdOutcome.earned, Duration.zero);

  int shown = 0;

  @override
  Future<bool> privacyOptionsRequired() async => true;

  @override
  Future<void> showPrivacyOptions() async => shown++;
}

const _withGoogle = AuthUser(
  uid: 'demo-person',
  email: 'ananya@example.com',
  displayName: 'Ananya Sharma',
  methods: {SignInMethod.google},
);

void main() {
  setUpAll(loadApp);

  late DemoEmailConfirmation mail;
  setUp(() => mail = DemoEmailConfirmation()..confirmed = true);

  Future<_Backend> open(
    WidgetTester t, {
    AuthUser who = DemoAuth.person,
    bool pro = false,
    Duration pause = Duration.zero,
    Size window = Window.phone,
    double textScale = 1,
    GlassLevel? glass,
    List<Override> overrides = const [],
  }) async {
    final demo = _Backend(_Auth(who), pro: pro, pause: pause);
    await openApp(
      t,
      at: AppRoutes.account,
      backend: demo,
      window: window,
      textScale: textScale,
      glass: glass,
      overrides: [emailConfirmationProvider.overrideWithValue(mail), ...overrides],
    );
    return demo;
  }

  Finder field(String label) =>
      find.descendant(of: find.widgetWithText(GlassField, label), matching: find.byType(EditableText));

  Future<void> openDelete(WidgetTester t) async {
    await press(t, find.text('Delete account'));
    expect(find.text('Delete your account?'), findsOneWidget);
  }

  testWidgets('who is signed in, with their first letter, and how many pages they have', (t) async {
    await open(t);
    expect(find.text('Ananya Sharma'), findsOneWidget);
    expect(find.text('ananya@example.com'), findsOneWidget);
    expect(find.text('A'), findsOneWidget);
    expect(find.bySemanticsLabel('2 pages'), findsOneWidget);
    expect(find.bySemanticsLabel('1 live'), findsOneWidget);
  });

  testWidgets('a number that is not known is not called nought', (t) async {
    await open(t, overrides: failing(AppFailure.offline));
    expect(find.text('0'), findsNothing);
    expect(find.text('–'), findsNWidgets(2));
    await t.pumpWidget(const SizedBox());
    await open(t, overrides: stillLoading());
    expect(find.text('0'), findsNothing);
    expect(find.text('–'), findsNothing);
    expect(find.bySemanticsLabel('Loading your pages'), findsNWidgets(2));
  });

  testWidgets('the name can be changed, and the new one is there at once', (t) async {
    final demo = await open(t);
    await pressLabel(t, 'Your name: Ananya Sharma. Change it');
    expect(t.widget<EditableText>(field('Name')).controller.text, 'Ananya Sharma');
    await t.enterText(field('Name'), '  Ananya Mehra ');
    await press(t, find.text('Save'));
    expect(demo.account.value.displayName, 'Ananya Mehra');
    expect(find.text('Ananya Mehra'), findsOneWidget);
    expect(find.textContaining('Saved'), findsNothing, reason: 'the name itself is the answer');
    await pressLabel(t, 'Your name: Ananya Mehra. Change it');
    expect(await pressBack(t), isTrue);
    expect(demo.account.value.displayName, 'Ananya Mehra', reason: 'closing the sheet changes nothing');
  });

  testWidgets('a name in Hindi shows its first letter whole', (t) async {
    final demo = await open(t);
    demo.account.value = demo.account.value.copyWith(displayName: 'क्षितिज शर्मा');
    await settle(t, 300);
    expect(find.text('क्षि'), findsOneWidget);
  });

  testWidgets('an address that is not confirmed offers the link once, and then waits', (t) async {
    mail.confirmed = false;
    await open(t);
    expect(find.text('Confirm your email'), findsOneWidget);
    expect(mail.sent, 0, reason: 'nothing goes out unasked');
    await press(t, find.text('Confirm your email'));
    expect(mail.sent, 1);
    expect(find.text('A link is on its way to ananya@example.com'), findsOneWidget);
    expect(find.text('Link sent. Check your email'), findsOneWidget);
    await endMessages(t);
    await t.tap(find.text('Link sent. Check your email'));
    await settle(t, 300);
    expect(mail.sent, 1, reason: 'only so many of these go out in a day');
    await t.pump(const Duration(seconds: 61));
    expect(find.text('Confirm your email'), findsOneWidget);
  });

  testWidgets('coming back from the mail app with a confirmed address says so by itself', (t) async {
    mail.confirmed = false;
    await open(t);
    expect(find.text('Email confirmed'), findsNothing);
    mail.confirmed = true;
    t.binding.handleAppLifecycleStateChanged(AppLifecycleState.resumed);
    await settle(t, 300);
    expect(find.text('Email confirmed'), findsOneWidget);
    expect(find.text('Confirm your email'), findsNothing);
  });

  testWidgets('a link that could not be sent says why and can be tried again at once', (t) async {
    mail
      ..confirmed = false
      ..failure = AppFailure.offline;
    await open(t);
    await press(t, find.text('Confirm your email'));
    expect(find.text(AppFailure.offline.message), findsOneWidget);
    expect(find.text('Link sent. Check your email'), findsNothing);
    await endMessages(t);
    mail.failure = null;
    await press(t, find.text('Confirm your email'));
    expect(mail.sent, 1);
    await endMessages(t);
  });

  testWidgets('who signs in with Google has nothing to confirm and is told how they sign in', (t) async {
    mail.confirmed = false;
    await open(t, who: _withGoogle);
    expect(find.text('Signed in with Google'), findsOneWidget);
    expect(find.text('Confirm your email'), findsNothing);
    expect(find.text('Email confirmed'), findsNothing);
  });

  testWidgets('glass effects: Full, Balanced and Off, kept on this phone and applied at once', (t) async {
    await open(t);
    BuildContext inside() => t.element(find.byType(AccountScreen));
    expect(GlassSettings.levelOf(inside()), GlassLevel.balanced, reason: 'what Android starts with');
    expect(find.text('Frosted glass. Smooth on most phones.'), findsOneWidget);
    await press(t, find.text('Off'));
    expect(GlassSettings.levelOf(inside()), GlassLevel.off);
    expect(find.text('No glass. The easiest to read and the lightest for a phone.'), findsOneWidget);
    expect(screenReadings(t), 0);
    expect((await SharedPreferences.getInstance()).getString('glass'), 'off');
    await press(t, find.text('Full'));
    expect(GlassSettings.levelOf(inside()), GlassLevel.full);
    expect((await SharedPreferences.getInstance()).getString('glass'), 'full');
    expect(find.text('Glass that bends the light. Needs a fast phone.'), findsOneWidget);
  });

  testWidgets('email updates are off until the person turns them on, and a refusal turns them back', (t) async {
    final demo = await open(t);
    expect(demo.account.value.emailUpdates, isFalse);
    await press(t, find.text('Email updates'));
    expect(demo.account.value.emailUpdates, isTrue);
    expect(t.widget<GlassToggleRow>(find.byType(GlassToggleRow)).value, isTrue);
    await press(t, find.text('Email updates'));
    expect(demo.account.value.emailUpdates, isFalse);
    expect(t.widget<GlassToggleRow>(find.byType(GlassToggleRow)).value, isFalse);
  });

  testWidgets('help, privacy and terms open their pages over the app', (t) async {
    final outside = watchOutside(t);
    await open(t);
    for (final label in ['Help', 'Privacy', 'Terms']) {
      await pressLabel(t, '$label, opens a web page');
    }
    expect(outside.opened, ['https://ovidsi.com/contact', 'https://ovidsi.com/privacy', 'https://ovidsi.com/terms']);
  });

  testWidgets('ad choices are offered only where the law asks for them', (t) async {
    await open(t);
    expect(find.text('Ad choices'), findsNothing);
    await t.pumpWidget(const SizedBox());
    final ads = _Ads();
    await open(t, overrides: [adsServiceProvider.overrideWithValue(ads)]);
    await press(t, find.text('Ad choices'));
    expect(ads.shown, 1);
  });

  testWidgets('refreshing asks the server and says when the account is up to date, or why not', (t) async {
    final demo = await open(t);
    await press(t, find.text('Refresh my account'));
    expect(find.text('Your account is up to date'), findsOneWidget);
    await endMessages(t);
    demo.failNext = AppFailure.offline;
    await press(t, find.text('Refresh my account'));
    expect(find.text(AppFailure.offline.message), findsOneWidget);
    expect(find.text('Your account is up to date'), findsNothing);
    await endMessages(t);
  });

  testWidgets('Pro is spoken of only on an account that has it', (t) async {
    final word = RegExp(r'\bPro\b');
    await open(t);
    expect(find.textContaining(word), findsNothing);
    expect(find.bySemanticsLabel(word), findsNothing);
    await openDelete(t);
    expect(find.textContaining(word), findsNothing);
    await t.pumpWidget(const SizedBox());

    await open(t, pro: true);
    expect(find.text('OvidSi Pro is active'), findsOneWidget);
    expect(find.text('Every design is open to you, and your pages carry no OvidSi signature.'), findsOneWidget);
    await openDelete(t);
    expect(find.text('OvidSi Pro on this account'), findsOneWidget);
    await t.pumpWidget(const SizedBox());

    final demo = _Backend(_Auth(DemoAuth.person));
    demo.account.value = demo.account.value.copyWith(unlockedTemplateIds: ['kailash_divine_union', 'gone_design']);
    await openApp(t, at: AppRoutes.account, backend: demo);
    expect(find.text('A Pro design is yours'), findsOneWidget);
    expect(find.textContaining('Kailash Divine Union.'), findsOneWidget);
  });

  testWidgets('signing out asks first, and a yes leads to the door', (t) async {
    await open(t);
    await press(t, find.text('Sign out'));
    expect(find.text('Sign out?'), findsOneWidget);
    expect(find.text('Your pages stay live. Sign in again at any time to change them.'), findsOneWidget);
    await press(t, find.text('Stay'));
    expect(find.byType(AccountScreen), findsOneWidget);
    await press(t, find.text('Sign out'));
    await press(t, find.text('Sign out').last, wait: 1400);
    expect(find.byType(SignInScreen), findsOneWidget);
    expect(find.byType(AccountScreen), findsNothing);
  });

  group('what disappears with an account', () {
    test('in the person\'s own numbers', () {
      final pages = PageList.of(
        [
          for (final id in ['a', 'b', 'c'])
            Invitation(id: id, userId: 'u', templateId: 't', slug: id, details: Details(name1: id), isStored: true),
        ],
        [
          for (final id in ['a', 'b'])
            PublishedSite(
              slug: id,
              userId: 'u',
              liveUrl: 'https://$id.ovidsi.com',
              invitationId: id,
              templateId: 't',
              watermark: true,
              status: 'live',
              details: Details(name1: id),
            ),
        ],
      );
      expect(whatDisappears(email: 'a@example.com', pages: pages), [
        'Your 2 live pages go offline: a.ovidsi.com, b.ovidsi.com',
        'Your 3 invitations, with their details and photos',
        'Every reply of your guests',
        'The details you filled in once for all designs',
        'Your sign-in with a@example.com',
      ]);
    });

    test('without numbers when they are not known, and never less than everything', () {
      expect(whatDisappears(email: '', pro: true), [
        'Every live page goes offline',
        'Your invitations, with their details and photos',
        'Every reply of your guests',
        'The details you filled in once for all designs',
        'OvidSi Pro on this account',
        'Your sign-in',
      ]);
    });
  });

  testWidgets('deleting the account says exactly what goes, asks for the password, and signs out at once', (t) async {
    final demo = await open(t);
    await openDelete(t);
    for (final line in [
      'Your live page goes offline: ananya-rohan.ovidsi.com',
      'Your 2 invitations, with their details and photos',
      'Every reply of your guests',
      'The details you filled in once for all designs',
      'Your sign-in with ananya@example.com',
      'This cannot be undone, and the links of your pages are not given out again.',
    ]) {
      expect(find.text(line), findsOneWidget, reason: line);
    }
    await press(t, find.text('Delete everything'));
    expect(find.text('Please type your password.'), findsOneWidget);
    expect(demo._auth.asked, isEmpty);
    expect(demo.invitations.value, hasLength(2));

    await t.enterText(field('Your password'), DemoAuth.wrongPassword);
    await press(t, find.text('Delete everything'));
    expect(find.text('That is not your password.'), findsOneWidget);
    expect(demo.invitations.value, hasLength(2), reason: 'nothing is deleted without the right password');
    expect(find.byType(AccountScreen), findsOneWidget);

    await t.enterText(field('Your password'), 'mango-tree');
    await press(t, find.text('Delete everything'), wait: 1600);
    expect(demo._auth.asked.last, 'password mango-tree');
    expect(demo.invitations.value, isEmpty);
    expect(demo.sites.value, isEmpty);
    expect(demo.profiles.value, isEmpty);
    expect(find.byType(SignInScreen), findsOneWidget, reason: 'signed out at once');
    expect(find.text('Delete your account?'), findsNothing);
    expect(find.text('Your account is deleted'), findsOneWidget);
    await endMessages(t);
  });

  testWidgets('keeping the account is the first choice, and it keeps everything', (t) async {
    final demo = await open(t);
    await openDelete(t);
    final keep = t.getTopLeft(find.text('Keep my account')).dy;
    expect(keep, lessThan(t.getTopLeft(find.text('Delete everything')).dy));
    await press(t, find.text('Keep my account'));
    expect(find.text('Delete your account?'), findsNothing);
    expect(demo.invitations.value, hasLength(2));
    expect(demo._auth.asked, isEmpty);
    expect(find.byType(AccountScreen), findsOneWidget);
  });

  testWidgets('with Google, Google asks once more; closing its sheet deletes nothing', (t) async {
    final demo = await open(t, who: _withGoogle);
    await openDelete(t);
    expect(find.text('Your password'), findsNothing);
    expect(find.text('Google will ask you to sign in once more, so that nobody else can do this.'), findsOneWidget);
    demo._auth.closesSheet = true;
    await press(t, find.text('Delete everything'));
    expect(demo._auth.asked, ['sheet']);
    expect(demo.invitations.value, hasLength(2));
    expect(find.text('Delete your account?'), findsOneWidget, reason: 'still there, and nothing is blamed');
    demo._auth.closesSheet = false;
    await press(t, find.text('Delete everything'), wait: 1600);
    expect(demo.invitations.value, isEmpty);
    expect(find.byType(SignInScreen), findsOneWidget);
    await endMessages(t);
  });

  testWidgets('offline, or on a full day, nothing is deleted and that is said', (t) async {
    final demo = await open(t);
    await openDelete(t);
    await t.enterText(field('Your password'), 'mango-tree');
    demo._auth.fail = AppFailure.offline;
    await press(t, find.text('Delete everything'));
    expect(find.text('${AppFailure.offline.message} Nothing was deleted.'), findsOneWidget);
    expect(demo.invitations.value, hasLength(2));
    demo._auth.fail = null;
    demo.isFull = true;
    await press(t, find.text('Delete everything'));
    expect(
      find.text(
        'Sorry, OvidSi is full for today. Please try again after 2 pm, India time. '
        'Your account may be deleted in part. Please try again to finish.',
      ),
      findsOneWidget,
      reason: 'the server had begun, so nothing is promised',
    );
    expect(find.byType(AccountScreen), findsOneWidget);
    expect(t.widget<EditableText>(field('Your password')).controller.text, 'mango-tree');
  });

  testWidgets('while the account is being deleted the sheet stays, and back does not close it', (t) async {
    await open(t, pause: const Duration(milliseconds: 800));
    await openDelete(t);
    await t.enterText(field('Your password'), 'mango-tree');
    await press(t, find.text('Delete everything'), wait: 200);
    await t.binding.handlePopRoute();
    await settle(t, 200);
    expect(find.text('Delete your account?'), findsOneWidget);
    expect(t.widget<GlassButton>(find.widgetWithText(GlassButton, 'Keep my account')).onPressed, isNull);
    await settle(t, 2400);
    expect(find.byType(SignInScreen), findsOneWidget);
    await endMessages(t);
  });

  testWidgets('when the account cannot be read, the settings, help and the way out are still there', (t) async {
    final outside = watchOutside(t);
    await open(
      t,
      overrides: [
        accountProvider.overrideWith((ref) => Stream.error(AppFailure.dailyLimit)),
        ...failing(AppFailure.dailyLimit),
      ],
    );
    expect(find.text('A very busy day. This is what your phone has until tomorrow.'), findsOneWidget);
    expect(find.text('Ananya Sharma'), findsOneWidget, reason: 'the sign-in knows the name');
    expect(t.widget<GlassToggleRow>(find.byType(GlassToggleRow)).onChanged, isNull, reason: 'not known, so not shown');
    await press(t, find.text('Off'));
    expect(GlassSettings.levelOf(t.element(find.byType(AccountScreen))), GlassLevel.off);
    await pressLabel(t, 'Help, opens a web page');
    expect(outside.opened, hasLength(1));
    await press(t, find.text('Sign out'));
    await press(t, find.text('Sign out').last, wait: 1400);
    expect(find.byType(SignInScreen), findsOneWidget);
  });

  for (final MapEntry(key: name, value: window) in Window.all.entries) {
    for (final scale in [1.0, 2.0]) {
      testWidgets('everything can be reached at $name, text at $scale', (t) async {
        mail.confirmed = false;
        final demo = await open(t, window: window, textScale: scale, pro: true);
        await press(t, find.text('Email updates'));
        expect(demo.account.value.emailUpdates, isTrue);
        await openDelete(t);
        await t.enterText(field('Your password'), 'mango-tree');
        await setKeyboard(t, window.height > 500 ? 280 : 150);
        await press(t, find.text('Keep my account'));
        await setKeyboard(t, 0);
        expect(find.text('Delete your account?'), findsNothing);
        await press(t, find.text('Sign out'));
        expect(find.text('Sign out?'), findsOneWidget);
      });
    }
  }

  testWidgets('unfolding the phone keeps what is on the screen and sets it in two columns', (t) async {
    await open(t);
    final card = t.state(find.byType(EntranceStagger).first);
    setWindow(t, Window.tablet);
    await settle(t, 600);
    expect(t.state(find.byType(EntranceStagger).first), same(card));
    expect(
      t.getTopLeft(find.text('Glass effects')).dx,
      greaterThan(t.getTopRight(find.bySemanticsLabel('2 pages')).dx),
    );
  });

  testWidgets('Android closes the app while a name is being typed: the sheet and the name are there again', (t) async {
    final demo = await open(t);
    await pressLabel(t, 'Your name: Ananya Sharma. Change it');
    await t.enterText(field('Name'), 'Ananya Sharma Mehra');
    await settle(t, 300);
    await t.restartAndRestore();
    await settle(t, 900);
    expect(t.widget<EditableText>(field('Name')).controller.text, 'Ananya Sharma Mehra');
    await press(t, find.text('Save'));
    expect(demo.account.value.displayName, 'Ananya Sharma Mehra');
  });

  testWidgets('read aloud in order, every button with a name and large enough to press', (t) async {
    mail.confirmed = false;
    await open(t, pro: true);
    await expectLater(t, meetsGuideline(androidTapTargetGuideline));
    await expectLater(t, meetsGuideline(labeledTapTargetGuideline));
    final order = [for (final node in t.semantics.simulatedAccessibilityTraversal()) node.label];
    final wanted = [
      'Account',
      'Your name: Ananya Sharma. Change it',
      'ananya@example.com',
      'Your email is not confirmed yet. Send me the link',
      '2 pages',
      '1 live',
      'OvidSi Pro is active',
      'Glass effects',
    ];
    final at = [for (final w in wanted) order.indexWhere((label) => label.startsWith(w))];
    expect(at, isNot(contains(-1)), reason: '$order');
    expect(at, [...at]..sort(), reason: '$order');
    await t.drag(find.byType(Scrollable).first, const Offset(0, -900));
    await settle(t, 600);
    await expectLater(t, meetsGuideline(androidTapTargetGuideline));
    await expectLater(t, meetsGuideline(labeledTapTargetGuideline));
    await openDelete(t);
    await expectLater(t, meetsGuideline(androidTapTargetGuideline));
    await expectLater(t, meetsGuideline(labeledTapTargetGuideline));
  });

  testWidgets('with a keyboard alone: tab reaches the name, the glass, the switch and the way out', (t) async {
    await open(t, window: Window.tablet);
    final reached = <String>{};
    for (var i = 0; i < 24; i++) {
      await t.sendKeyEvent(LogicalKeyboardKey.tab);
      await t.pump();
      final at = FocusManager.instance.primaryFocus?.context;
      final label = at?.findAncestorWidgetOfExactType<GlassPressable>()?.semanticLabel;
      if (label != null) reached.add(label);
      if (at?.findAncestorWidgetOfExactType<GlassToggleRow>() != null) reached.add('the switch');
      if (at?.findAncestorWidgetOfExactType<GlassSegmented<GlassLevel>>() != null) reached.add('the glass');
    }
    expect(
      reached,
      containsAll([
        'Your name: Ananya Sharma. Change it',
        'the glass',
        'the switch',
        'Help, opens a web page',
        'Refresh my account',
        'Sign out',
        'Delete account',
      ]),
    );
  });

  testWidgets('the account page reads nothing from the screen: only the tab bar does', (t) async {
    await open(t, glass: GlassLevel.balanced);
    expect(screenReadings(t), 1);
    await openDelete(t);
    expect(screenReadings(t), 2);
  });

  testWidgets('no picture of a design is loaded for the account page, and the light is the warm one of the app', (
    t,
  ) async {
    await open(t);
    expect(t.widget<ArtPage>(find.byType(ArtPage).last).template, isNull);
  });
}
