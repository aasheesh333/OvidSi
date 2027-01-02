import 'package:flutter/services.dart';
import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/core.dart' hide TemplateFonts;
import '../../data/data.dart';
import '../pages/page_list.dart';

/// The sheet in which a person changes their name. Opened so that Android can bring it back with what was typed.
/// Completes with the new name, or null when the sheet was closed.
@pragma('vm:entry-point')
Route<String> renameRoute(BuildContext context, Object? name) => GlassSheetRoute<String>(
  label: 'Your name',
  builder: (_) => _RenameSheet(name: name is String ? name : ''),
);

class _RenameSheet extends StatefulWidget {
  const _RenameSheet({required this.name});
  final String name;

  @override
  State<_RenameSheet> createState() => _RenameSheetState();
}

class _RenameSheetState extends State<_RenameSheet> with RestorationMixin {
  late final _name = RestorableTextEditingController(text: widget.name);

  @override
  String get restorationId => 'rename';

  @override
  void restoreState(RestorationBucket? oldBucket, bool initialRestore) => registerForRestoration(_name, 'name');

  @override
  void dispose() {
    _name.dispose();
    super.dispose();
  }

  void _save() => Navigator.pop(context, _name.value.text.trim());

  @override
  Widget build(BuildContext context) => Column(
    crossAxisAlignment: CrossAxisAlignment.stretch,
    children: [
      Padding(
        padding: const EdgeInsets.fromLTRB(6, 0, 6, 14),
        child: OvHeading('Your name', style: OvType.title.copyWith(fontSize: 24)),
      ),
      GlassField(
        label: 'Name',
        controller: _name.value,
        autofocus: true,
        maxLength: 60,
        helper: 'Only you see it. It is not the name on your invitations.',
        keyboardType: TextInputType.name,
        textCapitalization: TextCapitalization.words,
        textInputAction: TextInputAction.done,
        autofillHints: const [AutofillHints.name],
        onSubmitted: (_) => _save(),
      ),
      const SizedBox(height: 16),
      GlassButton(label: 'Save', onPressed: _save),
    ],
  );
}

/// What is gone with an account, in the person's own numbers where they are known.
List<String> whatDisappears({required String email, PageList? pages, bool pro = false}) {
  final live = pages?.live ?? const <PageEntry>[];
  final invitations = pages == null ? 0 : pages.live.where((page) => page.invitation != null).length + pages.drafts.length;
  final addresses = live.take(3).map((page) => page.address).join(', ');
  return [
    if (live.length == 1)
      'Your live page goes offline: $addresses'
    else if (live.length > 1)
      'Your ${live.length} live pages go offline: $addresses${live.length > 3 ? ' and ${live.length - 3} more' : ''}'
    else if (pages == null)
      'Every live page goes offline',
    switch (invitations) {
      0 when pages != null => 'Your drafts, if a phone still holds one',
      1 => 'Your invitation, with its details and photos',
      > 1 => 'Your $invitations invitations, with their details and photos',
      _ => 'Your invitations, with their details and photos',
    },
    'Every reply of your guests',
    'The details you filled in once for all designs',
    if (pro) 'OvidSi Pro on this account',
    email.isEmpty ? 'Your sign-in' : 'Your sign-in with $email',
  ];
}

/// Asks once more before an account is deleted, says exactly what goes with it, and makes sure that it is the
/// person themselves: with the password, or with Google or Apple. When it worked, the person is signed out at once.
Future<void> showDeleteAccount(
  BuildContext context, {
  required AuthUser person,
  required PageList? pages,
  required bool pro,
}) => showGlassSheet<void>(
  context,
  label: 'Delete your account',
  // Not by a slip of the finger, and not at all while it runs.
  dismissible: false,
  builder: (_) => _DeleteAccount(person: person, pages: pages, pro: pro),
);

class _DeleteAccount extends ConsumerStatefulWidget {
  const _DeleteAccount({required this.person, required this.pages, required this.pro});
  final AuthUser person;
  final PageList? pages;
  final bool pro;

  @override
  ConsumerState<_DeleteAccount> createState() => _DeleteAccountState();
}

class _DeleteAccountState extends ConsumerState<_DeleteAccount> {
  /// Never kept, like every password.
  final _password = TextEditingController();
  final _passwordFocus = FocusNode(debugLabel: 'password');
  bool _busy = false;
  String? _passwordError, _problem;

  @override
  void dispose() {
    _password.dispose();
    _passwordFocus.dispose();
    super.dispose();
  }

  Future<void> _delete() async {
    if (_busy) return;
    final asksPassword = widget.person.hasPassword;
    if (asksPassword && _password.text.isEmpty) {
      Haptics.warning();
      setState(() => _passwordError = 'Please type your password.');
      _passwordFocus.requestFocus();
      return;
    }
    setState(() {
      _busy = true;
      _passwordError = _problem = null;
    });
    var begun = false;
    try {
      final user = ref.read(userBackendProvider) ?? (throw AppFailure.signedOut);
      final itIsThem = await ref
          .read(authRepositoryProvider)
          .reauthenticate(password: asksPassword ? _password.text : null);
      // The sheet of Google or Apple was closed, which says "not now".
      if (!itIsThem) return;
      begun = true;
      await user.account.delete();
      if (mounted) {
        GlassToast.show(context, 'Your account is deleted', kind: GlassToastKind.success);
        Navigator.of(context).pop();
      }
    } on Object catch (error) {
      if (!mounted) return;
      final failure = AppFailure.from(error);
      Haptics.warning();
      setState(() {
        if (failure.kind == FailureKind.wrongPassword && asksPassword) {
          _passwordError = 'That is not your password.';
        } else {
          _problem =
              '${actionFailureWords(failure)} '
              '${begun ? 'Your account may be deleted in part. Please try again to finish.' : 'Nothing was deleted.'}';
        }
      });
      if (_passwordError != null) _passwordFocus.requestFocus();
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final person = widget.person;
    final other = person.methods.contains(SignInMethod.apple) && !person.methods.contains(SignInMethod.google)
        ? 'Apple'
        : 'Google';
    return PopScope(
      canPop: !_busy,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          const Center(child: OvIcon(OvIcons.userRoundX, size: 34, weight: 1.5, color: OvColors.danger)),
          const SizedBox(height: 10),
          OvHeading('Delete your account?', align: TextAlign.center, style: OvType.title.copyWith(fontSize: 26)),
          const SizedBox(height: 8),
          Text('This removes for good:', textAlign: TextAlign.center, style: OvType.body),
          const SizedBox(height: 10),
          GlassSurface(
            tone: GlassTone.well,
            shape: const GlassShape(24),
            padding: const EdgeInsets.fromLTRB(16, 12, 16, 12),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                for (final line in whatDisappears(email: person.email, pages: widget.pages, pro: widget.pro))
                  Padding(
                    padding: const EdgeInsets.symmetric(vertical: 4),
                    child: Row(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        const Padding(
                          padding: EdgeInsets.only(top: 3, right: 10),
                          child: OvIcon(OvIcons.x, size: 15, weight: 2.4, color: OvColors.danger),
                        ),
                        Expanded(
                          child: Text(line, style: OvType.body.copyWith(fontSize: 14.5, height: 1.4)),
                        ),
                      ],
                    ),
                  ),
              ],
            ),
          ),
          const SizedBox(height: 10),
          Text(
            'This cannot be undone, and the links of your pages are not given out again.',
            textAlign: TextAlign.center,
            style: OvType.caption,
          ),
          const SizedBox(height: 14),
          if (person.hasPassword)
            GlassField(
              label: 'Your password',
              controller: _password,
              focusNode: _passwordFocus,
              helper: 'So that nobody else can do this',
              error: _passwordError,
              enabled: !_busy,
              obscureText: true,
              textCapitalization: TextCapitalization.none,
              textInputAction: TextInputAction.done,
              autocorrect: false,
              autofillHints: const [AutofillHints.password],
              onChanged: (_) => _passwordError == null ? null : setState(() => _passwordError = null),
              onSubmitted: (_) => _delete(),
            )
          else
            Text(
              '$other will ask you to sign in once more, so that nobody else can do this.',
              textAlign: TextAlign.center,
              style: OvType.caption,
            ),
          if (_problem case final problem?)
            Padding(
              padding: const EdgeInsets.fromLTRB(6, 12, 6, 0),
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
                      child: Text(problem, style: OvType.body.copyWith(fontSize: 14, color: OvColors.danger)),
                    ),
                  ],
                ),
              ),
            ),
          const SizedBox(height: 18),
          GlassButton(label: 'Keep my account', onPressed: _busy ? null : () => Navigator.of(context).pop()),
          const SizedBox(height: 10),
          GlassButton(
            label: 'Delete everything',
            kind: GlassButtonKind.secondary,
            color: OvColors.danger,
            height: 54,
            busy: _busy,
            onPressed: _delete,
          ),
        ],
      ),
    );
  }
}
