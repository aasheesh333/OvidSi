import 'dart:async';

import 'package:flutter/services.dart';
import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/core.dart' hide TemplateFonts;
import '../../data/data.dart';
import '../../shared/shared.dart';
import 'auth_scene.dart';
import 'email_confirmation.dart';

enum SignInStep { welcome, signIn, create, reset, resetSent }

/// The way in. One card with one clear action; email stays a step behind it. All steps share one screen, so an
/// address typed for signing in is still there for creating an account or for a new password.
///
/// The screen never leaves by itself: the router moves on as soon as the person is signed in.
class SignInScreen extends ConsumerStatefulWidget {
  const SignInScreen({super.key});

  @override
  ConsumerState<SignInScreen> createState() => _SignInScreenState();
}

class _SignInScreenState extends ConsumerState<SignInScreen> with RestorationMixin {
  final _step = RestorableEnum(SignInStep.welcome, values: SignInStep.values);
  final _email = RestorableTextEditingController();

  /// Never stored, not even by Android when it closes the app in the background.
  final _password = TextEditingController();
  final _emailFocus = FocusNode(debugLabel: 'email');
  final _passwordFocus = FocusNode(debugLabel: 'password');

  /// What is running: a way of signing in, or the form.
  Object? _busy;
  String? _emailError, _passwordError, _problem;
  bool _showPassword = false;
  bool _mayResend = false;
  Timer? _resend;

  @override
  String get restorationId => 'sign-in';

  @override
  void restoreState(RestorationBucket? oldBucket, bool initialRestore) {
    registerForRestoration(_step, 'step');
    registerForRestoration(_email, 'email');
    // Android closed the app a while ago, so the wait before a second message is over.
    if (_step.value == SignInStep.resetSent) _mayResend = true;
  }

  @override
  void dispose() {
    _resend?.cancel();
    _step.dispose();
    _email.dispose();
    _password.dispose();
    _emailFocus.dispose();
    _passwordFocus.dispose();
    super.dispose();
  }

  void _go(SignInStep step) {
    setState(() {
      _step.value = step;
      _emailError = _passwordError = _problem = null;
    });
    if (step == SignInStep.welcome || step == SignInStep.resetSent) {
      FocusManager.instance.primaryFocus?.unfocus();
    } else {
      final next = _email.value.text.isEmpty || step == SignInStep.reset ? _emailFocus : _passwordFocus;
      WidgetsBinding.instance.addPostFrameCallback((_) {
        if (mounted) next.requestFocus();
      });
    }
  }

  void _back() => _go(_step.value == SignInStep.signIn ? SignInStep.welcome : SignInStep.signIn);

  Future<void> _run(Object what, Future<void> Function() action) async {
    if (_busy != null) return;
    setState(() {
      _busy = what;
      _problem = null;
    });
    try {
      await action();
    } on Object catch (error) {
      if (mounted) _explain(AppFailure.from(error));
    } finally {
      if (mounted) setState(() => _busy = null);
    }
  }

  /// Puts the message where it can be acted on: under the field, or above the button.
  void _explain(AppFailure failure) {
    Haptics.warning();
    final form = _step.value != SignInStep.welcome;
    setState(() {
      switch (failure.kind) {
        case FailureKind.invalidEmail || FailureKind.emailInUse || FailureKind.otherSignInMethod when form:
          _emailError = failure.message;
        case FailureKind.wrongPassword || FailureKind.weakPassword when form:
          _passwordError = failure.message;
        default:
          // The address stays in the field, but nothing is kept on the phone here, least of all a password.
          _problem = failure.message.replaceFirst(' What you typed is safe on this phone.', '');
      }
    });
    if (_passwordError != null) _passwordFocus.requestFocus();
  }

  // null from Google or Apple means that the person closed the sheet, which needs no comment.
  void _signInWith(SignInMethod method) => _run(method, () async {
    final auth = ref.read(authRepositoryProvider);
    await (method == SignInMethod.apple ? auth.signInWithApple() : auth.signInWithGoogle());
  });

  static final _address = RegExp(r'^[^\s@]+@[^\s@]+\.[^\s@]{2,}$');

  bool _check({required bool password}) {
    final email = _email.value.text.trim();
    setState(() {
      _emailError = email.isEmpty
          ? 'Please type your email address.'
          : (_address.hasMatch(email) ? null : 'This email address is not complete.');
      _passwordError = !password
          ? null
          : _password.text.isEmpty
          ? 'Please type your password.'
          : (_step.value == SignInStep.create && _password.text.length < 8 ? 'Use at least 8 characters.' : null);
    });
    if (_emailError != null) {
      _emailFocus.requestFocus();
    } else if (_passwordError != null) {
      _passwordFocus.requestFocus();
    }
    final fine = _emailError == null && _passwordError == null;
    if (!fine) Haptics.warning();
    return fine;
  }

  void _submit() {
    final step = _step.value;
    if (!_check(password: step != SignInStep.reset)) return;
    final email = _email.value.text.trim();
    final auth = ref.read(authRepositoryProvider);
    switch (step) {
      case SignInStep.signIn:
        _run('form', () => auth.signInWithPassword(email: email, password: _password.text));
      case SignInStep.create:
        final isNew = ref.read(newAccountProvider.notifier);
        _run('form', () async {
          // Said first, because the router moves on the moment the account exists.
          isNew.set(true);
          try {
            await auth.createAccount(email: email, password: _password.text);
          } on Object {
            isNew.set(false);
            rethrow;
          }
        });
      case SignInStep.reset:
        _run('form', () async {
          await auth.sendPasswordReset(email);
          if (mounted) _resetSent();
        });
      case SignInStep.welcome || SignInStep.resetSent:
        break;
    }
  }

  void _resetSent() {
    _go(SignInStep.resetSent);
    _mayResend = false;
    _resend?.cancel();
    // Only so many of these go out in a day for everybody together.
    _resend = Timer(const Duration(seconds: 60), () {
      if (mounted) setState(() => _mayResend = true);
    });
  }

  @override
  Widget build(BuildContext context) {
    final step = _step.value;
    return PopScope(
      canPop: step == SignInStep.welcome,
      onPopInvokedWithResult: (popped, _) {
        if (!popped && _busy == null) _back();
      },
      child: AuthScene(
        label: 'Sign in',
        showBrand: step == SignInStep.welcome || step == SignInStep.resetSent,
        // Around all steps: the phone offers to keep the password once the person is in, not when a step closes.
        child: AutofillGroup(
          child: AuthStepSwitcher(
            child: switch (step) {
              SignInStep.welcome => _welcome(),
              SignInStep.resetSent => _sent(),
              _ => _form(step),
            },
          ),
        ),
      ),
    );
  }

  Widget _welcome() {
    final ways = ref.watch(authRepositoryProvider).available;
    return Column(
      key: const ValueKey('welcome'),
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        if (!AuthScene.hasRoomForBrand(context))
          Padding(
            padding: const EdgeInsets.only(bottom: 14),
            child: Row(
              children: [
                const BrandMark(height: 38),
                const SizedBox(width: 10),
                Flexible(child: Text('OvidSi', style: OvType.title.copyWith(fontSize: 22))),
              ],
            ),
          ),
        OvHeading('Invitations worth keeping', style: OvType.display.copyWith(fontSize: 27)),
        const SizedBox(height: 8),
        Text('Fill in your details once, see them in every design, and share one link.', style: OvType.body),
        const SizedBox(height: 22),
        if (ways.contains(SignInMethod.google))
          GlassButton(
            label: 'Continue with Google',
            icon: OvIcons.shieldCheck,
            height: 58,
            busy: _busy == SignInMethod.google,
            onPressed: () => _signInWith(SignInMethod.google),
          ),
        if (ways.contains(SignInMethod.apple))
          Padding(
            padding: const EdgeInsets.only(top: 10),
            child: GlassButton.secondary(
              label: 'Continue with Apple',
              busy: _busy == SignInMethod.apple,
              onPressed: () => _signInWith(SignInMethod.apple),
            ),
          ),
        const SizedBox(height: 10),
        GlassButton.secondary(
          label: 'Use email',
          icon: OvIcons.mail,
          onPressed: () => _busy == null ? _go(SignInStep.signIn) : null,
        ),
        _Problem(_problem),
        const SizedBox(height: 10),
        const _Terms(),
      ],
    );
  }

  Widget _form(SignInStep step) {
    final create = step == SignInStep.create, reset = step == SignInStep.reset;
    final busy = _busy != null;
    return Column(
      // One key for all forms: the fields, the focus and the keyboard stay when one turns into another.
      key: const ValueKey('form'),
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Row(
          children: [
            GlassIconButton(icon: OvIcons.chevronLeft, label: 'Back', size: 44, onPressed: busy ? null : _back),
            const SizedBox(width: 12),
            Expanded(
              child: OvHeading(switch (step) {
                SignInStep.create => 'Create your account',
                SignInStep.reset => 'New password',
                _ => 'Welcome back',
              }, style: OvType.title.copyWith(fontSize: 26)),
            ),
          ],
        ),
        const SizedBox(height: 16),
        if (reset)
          const Padding(
            padding: EdgeInsets.fromLTRB(6, 0, 6, 14),
            child: Text('We will email you a link to choose a new one.'),
          ),
        GlassField(
          label: 'Email',
          controller: _email.value,
          focusNode: _emailFocus,
          error: _emailError,
          enabled: !busy,
          keyboardType: TextInputType.emailAddress,
          textCapitalization: TextCapitalization.none,
          textInputAction: reset ? TextInputAction.done : TextInputAction.next,
          autocorrect: false,
          autofillHints: const [AutofillHints.username, AutofillHints.email],
          onChanged: (_) => _emailError == null ? null : setState(() => _emailError = null),
          onSubmitted: (_) => reset ? _submit() : _passwordFocus.requestFocus(),
        ),
        if (!reset)
          Padding(
            padding: const EdgeInsets.only(top: 10),
            child: Stack(
              children: [
                GlassField(
                  key: const ValueKey('password'),
                  label: 'Password',
                  controller: _password,
                  focusNode: _passwordFocus,
                  helper: create ? 'At least 8 characters' : null,
                  error: _passwordError,
                  enabled: !busy,
                  obscureText: !_showPassword,
                  keyboardType: _showPassword ? TextInputType.visiblePassword : null,
                  textCapitalization: TextCapitalization.none,
                  textInputAction: TextInputAction.done,
                  autocorrect: false,
                  autofillHints: [create ? AutofillHints.newPassword : AutofillHints.password],
                  onChanged: (_) => _passwordError == null ? null : setState(() => _passwordError = null),
                  onSubmitted: (_) => _submit(),
                  trailing: const SizedBox(width: 40),
                ),
                // Lies over the field, which keeps the height of the one above it.
                Positioned(
                  top: 4,
                  right: 6,
                  child: GlassPressable(
                    semanticLabel: _showPassword ? 'Hide password' : 'Show password',
                    shape: GlassShape.pill,
                    onPressed: () => setState(() => _showPassword = !_showPassword),
                    child: SizedBox.square(
                      dimension: 48,
                      child: Center(
                        child: OvIcon(_showPassword ? OvIcons.eyeOff : OvIcons.eye, size: 20, color: OvColors.inkMuted),
                      ),
                    ),
                  ),
                ),
              ],
            ),
          ),
        _Problem(_problem),
        const SizedBox(height: 16),
        GlassButton(
          label: switch (step) {
            SignInStep.create => 'Create account',
            SignInStep.reset => 'Send the link',
            _ => 'Sign in',
          },
          busy: busy,
          onPressed: _submit,
        ),
        const SizedBox(height: 4),
        if (!reset)
          OverflowBar(
            alignment: create ? MainAxisAlignment.center : MainAxisAlignment.spaceBetween,
            overflowAlignment: OverflowBarAlignment.center,
            children: [
              if (create)
                _quiet('I have an account', busy ? null : () => _go(SignInStep.signIn))
              else ...[
                _quiet('Create account', busy ? null : () => _go(SignInStep.create)),
                _quiet('Forgot password?', busy ? null : () => _go(SignInStep.reset)),
              ],
            ],
          )
        else
          const SizedBox(height: 8),
      ],
    );
  }

  Widget _quiet(String label, VoidCallback? onPressed) =>
      GlassButton.quiet(label: label, color: OvColors.goldStrong, onPressed: onPressed);

  Widget _sent() => Column(
    key: const ValueKey('sent'),
    crossAxisAlignment: CrossAxisAlignment.stretch,
    children: [
      const SizedBox(height: 4),
      const Center(child: OvIcon(OvIcons.mail, size: 34, weight: 1.5, color: OvColors.gold)),
      const SizedBox(height: 12),
      OvHeading('Check your email', align: TextAlign.center, style: OvType.title.copyWith(fontSize: 26)),
      const SizedBox(height: 8),
      // Whether the address has an account is nobody else's business.
      Text(
        'If ${_email.value.text.trim()} has an account, a link is on its way. It can take a few minutes, and may '
        'land in spam.',
        textAlign: TextAlign.center,
        style: OvType.body,
      ),
      _Problem(_problem),
      const SizedBox(height: 20),
      GlassButton(label: 'Back to sign in', onPressed: () => _go(SignInStep.signIn)),
      const SizedBox(height: 4),
      Center(
        child: GlassButton.quiet(
          label: 'Send it again',
          busy: _busy != null,
          onPressed: !_mayResend
              ? null
              : () => _run('form', () async {
                  await ref.read(authRepositoryProvider).sendPasswordReset(_email.value.text.trim());
                  if (!mounted) return;
                  _resetSent();
                  GlassToast.show(context, 'Sent again', kind: GlassToastKind.success);
                }),
        ),
      ),
    ],
  );
}

/// What went wrong, in the card, read out at once.
class _Problem extends StatelessWidget {
  const _Problem(this.message);
  final String? message;

  @override
  Widget build(BuildContext context) => message == null
      ? const SizedBox.shrink()
      : Padding(
          padding: const EdgeInsets.fromLTRB(6, 14, 6, 0),
          child: Semantics(
            liveRegion: true,
            child: Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Padding(
                  padding: EdgeInsets.only(top: 1, right: 8),
                  child: OvIcon(OvIcons.circleAlert, size: 18, color: OvColors.danger),
                ),
                Expanded(
                  child: Text(message!, style: OvType.body.copyWith(fontSize: 14, color: OvColors.danger)),
                ),
              ],
            ),
          ),
        );
}

class _Terms extends ConsumerWidget {
  const _Terms();

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final env = ref.watch(envProvider);
    final small = OvType.caption.copyWith(fontSize: 12.5);
    Widget link(String label, Uri page) => GlassPressable(
      semanticLabel: '$label, opens a web page',
      shape: const GlassShape(14),
      onPressed: () => openWeb(context, page),
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 6),
        child: Text(
          label,
          style: small.copyWith(
            color: OvColors.goldStrong,
            fontWeight: FontWeight.w600,
            decoration: TextDecoration.underline,
            decorationColor: OvColors.goldStrong.withValues(alpha: .5),
          ),
        ),
      ),
    );
    return Column(
      children: [
        Text('By continuing you agree to our', textAlign: TextAlign.center, style: small),
        // The targets are taller than the words, so the lines may overlap a little.
        Transform.translate(
          offset: const Offset(0, -8),
          child: Wrap(
            alignment: WrapAlignment.center,
            crossAxisAlignment: WrapCrossAlignment.center,
            children: [
              link('Terms', env.termsUri),
              ExcludeSemantics(child: Text('and', style: small)),
              link('Privacy policy', env.privacyUri),
            ],
          ),
        ),
      ],
    );
  }
}
