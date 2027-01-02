import 'dart:async';

import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../app/routes.dart';
import '../../core/core.dart' hide TemplateFonts;
import '../../data/data.dart';
import 'auth_scene.dart';
import 'email_confirmation.dart';

/// Comes once, right after an account was made with an email address. Nothing in the app waits for the answer: the
/// person can go on at once. When they come back from the message, the screen sees it by itself and moves on.
class ConfirmEmailScreen extends ConsumerStatefulWidget {
  const ConfirmEmailScreen({super.key});

  @override
  ConsumerState<ConfirmEmailScreen> createState() => _ConfirmEmailScreenState();
}

enum _Mail { sending, sent, failed }

class _ConfirmEmailScreenState extends ConsumerState<ConfirmEmailScreen> with WidgetsBindingObserver {
  _Mail? _mail;
  bool _mayResend = false;
  Timer? _resend;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    if (ref.read(newAccountProvider)) {
      _mail = _Mail.sending;
      unawaited(_send());
    } else {
      // Android closed and restored the app, or a link led here: the message went out long ago, if it ever did, and
      // the address may be confirmed by now.
      _mayResend = true;
      unawaited(_look());
    }
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    _resend?.cancel();
    super.dispose();
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state == AppLifecycleState.resumed) unawaited(_look());
  }

  Future<void> _send() async {
    setState(() {
      _mail = _Mail.sending;
      _mayResend = false;
    });
    var sent = true;
    try {
      await ref.read(emailConfirmationProvider).send();
    } on AppFailure {
      sent = false;
    }
    if (!mounted) return;
    setState(() => _mail = sent ? _Mail.sent : _Mail.failed);
    _resend?.cancel();
    _resend = Timer(Duration(seconds: sent ? 60 : 5), () {
      if (mounted) setState(() => _mayResend = true);
    });
  }

  Future<void> _look() async {
    try {
      final confirmed = await ref.read(emailConfirmationProvider).isConfirmed();
      if (!confirmed || !mounted) return;
      GlassToast.show(context, 'Your email is confirmed', kind: GlassToastKind.success);
      _leave();
    } on AppFailure {
      // Offline. The screen stays as it is, and the next return looks again.
    }
  }

  void _leave() {
    ref.read(newAccountProvider.notifier).set(false);
    context.showDesigns();
  }

  @override
  Widget build(BuildContext context) {
    final email = ref.watch(authUserProvider.select((user) => user.value?.email)) ?? 'your address';
    return AuthScene(
      label: 'Confirm your email',
      showBrand: true,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          const Center(child: OvIcon(OvIcons.mail, size: 34, weight: 1.5, color: OvColors.gold)),
          const SizedBox(height: 12),
          OvHeading(
            _mail == null ? 'Confirm your email' : 'Your account is ready',
            align: TextAlign.center,
            style: OvType.title.copyWith(fontSize: 26),
          ),
          const SizedBox(height: 8),
          Semantics(
            liveRegion: true,
            child: Text(
              switch (_mail) {
                _Mail.failed => 'The message to $email could not be sent just now. You can go on and try again later.',
                // Nothing is called sent that this screen did not send.
                null => 'Confirm $email with the link in our message, so that you never lose your way back in.',
                _ => 'We sent a link to $email. Open it when you can, so that you never lose your way back in.',
              },
              textAlign: TextAlign.center,
              style: OvType.body,
            ),
          ),
          const SizedBox(height: 20),
          GlassButton(label: 'Go to the designs', height: 58, onPressed: _leave),
          const SizedBox(height: 4),
          Center(
            child: GlassButton.quiet(
              label: 'Send it again',
              busy: _mail == _Mail.sending,
              onPressed: _mayResend || _mail == _Mail.sending ? _send : null,
            ),
          ),
        ],
      ),
    );
  }
}
