import 'dart:async';

import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/core.dart' hide TemplateFonts;
import '../../data/data.dart';
import '../../shared/shared.dart';
import '../auth/email_confirmation.dart';
import '../pages/page_list.dart';
import 'account_sheets.dart';

/// Whether the law asks for a way to change the choices about ads. Asked once each time the tab is opened.
final _adChoicesProvider = FutureProvider.autoDispose<bool>(
  (ref) => ref.watch(adsServiceProvider).privacyOptionsRequired(),
  retry: noRetry,
);

/// Third tab: the person, the few settings of the app, and the way out.
///
/// The settings, help, signing out and deleting the account are always there, also when the account itself cannot
/// be read: offline, or on a day when the server is full.
class AccountScreen extends ConsumerStatefulWidget {
  const AccountScreen({super.key});

  @override
  ConsumerState<AccountScreen> createState() => _AccountScreenState();
}

class _AccountScreenState extends ConsumerState<AccountScreen> with RestorationMixin, WidgetsBindingObserver {
  late final _rename = RestorableRouteFuture<String?>(
    navigatorFinder: (context) => Navigator.of(context, rootNavigator: true),
    onPresent: (navigator, name) => navigator.restorablePush(renameRoute, arguments: name),
    onComplete: _renamed,
  );

  // Kept when a phone is unfolded and the page becomes two columns.
  final _person = GlobalKey(debugLabel: 'person');
  final _settings = GlobalKey(debugLabel: 'settings');

  /// Whether the email address is confirmed. null until the server has said.
  bool? _confirmed;
  bool _sending = false, _maySend = true;
  Timer? _wait;

  /// What the switch was set to, until the account says the same.
  bool? _emailUpdates;
  bool _refreshing = false, _leaving = false;

  @override
  String get restorationId => 'account';

  @override
  void restoreState(RestorationBucket? oldBucket, bool initialRestore) => registerForRestoration(_rename, 'rename');

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    unawaited(_look());
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    _wait?.cancel();
    _rename.dispose();
    super.dispose();
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    // Back from the mail app, perhaps.
    if (state == AppLifecycleState.resumed && _confirmed != true) unawaited(_look());
  }

  UserBackend get _user => ref.read(userBackendProvider) ?? (throw AppFailure.signedOut);

  /// Only an address with a password is ours to confirm; Google and Apple have confirmed theirs.
  Future<void> _look() async {
    if (!(ref.read(authUserProvider).value?.hasPassword ?? false)) return;
    try {
      final confirmed = await ref.read(emailConfirmationProvider).isConfirmed();
      if (mounted) setState(() => _confirmed = confirmed);
    } on AppFailure {
      // Offline. Nothing is said about it until it is known.
    }
  }

  Future<void> _sendLink(String email) async {
    if (_sending || !_maySend) return;
    setState(() => _sending = true);
    try {
      await ref.read(emailConfirmationProvider).send();
      if (!mounted) return;
      GlassToast.show(context, 'A link is on its way to $email', kind: GlassToastKind.success);
      // Only so many of these go out in a day for everybody together.
      _maySend = false;
      _wait?.cancel();
      _wait = Timer(const Duration(seconds: 60), () {
        if (mounted) setState(() => _maySend = true);
      });
    } on Object catch (error) {
      if (mounted) _say(error);
    } finally {
      if (mounted) setState(() => _sending = false);
    }
  }

  void _say(Object error) => GlassToast.show(context, actionFailureWords(error), kind: GlassToastKind.problem);

  /// A change of the account is on this phone at once and on the server as soon as it can be reached. Only a
  /// refusal is worth a word.
  Future<void> _write(Future<void> Function(AccountRepository account) change) async {
    try {
      await change(_user.account).timeout(const Duration(seconds: 4), onTimeout: () {});
    } on Object catch (error) {
      if (mounted) _say(error);
    }
  }

  void _renamed(String? name) {
    if (name == null || name == _nameNow()) return;
    unawaited(_write((account) => account.rename(name)));
  }

  String _nameNow() {
    final stored = ref.read(accountProvider).value?.displayName ?? '';
    return stored.isNotEmpty ? stored : (ref.read(authUserProvider).value?.displayName ?? '');
  }

  Future<void> _setEmailUpdates(bool on) async {
    setState(() => _emailUpdates = on);
    await _write((account) => account.setEmailUpdates(on));
    if (mounted) setState(() => _emailUpdates = null);
  }

  Future<void> _refresh() async {
    if (_refreshing) return;
    setState(() => _refreshing = true);
    try {
      await _user.account.refresh();
      unawaited(_look());
      if (mounted) GlassToast.show(context, 'Your account is up to date', kind: GlassToastKind.success);
    } on Object catch (error) {
      if (mounted) _say(error);
    } finally {
      if (mounted) setState(() => _refreshing = false);
    }
  }

  Future<void> _signOut() async {
    final sure = await askFirst(
      context,
      title: 'Sign out?',
      message: 'Your pages stay live. Sign in again at any time to change them.',
      confirm: 'Sign out',
      keep: 'Stay',
      icon: OvIcons.logOut,
    );
    if (!sure || !mounted) return;
    setState(() => _leaving = true);
    try {
      await ref.read(authRepositoryProvider).signOut();
    } on Object catch (error) {
      if (mounted) _say(error);
    } finally {
      if (mounted) setState(() => _leaving = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final person = ref.watch(authUserProvider).value;
    // The router leads away the moment nobody is signed in.
    if (person == null) return const ArtPage(child: SizedBox.expand());
    final account = ref.watch(accountProvider);
    final pages = PagesView.of(ref.watch(invitationsProvider), ref.watch(sitesProvider));
    final catalog = ref.watch(catalogProvider).value;
    final stored = account.value;
    final name = (stored?.displayName ?? '').isNotEmpty ? stored!.displayName : person.displayName;
    final email = person.email.isNotEmpty ? person.email : (stored?.email ?? '');
    final pro = stored?.proActive ?? false;
    final unlocked = [
      if (!pro && catalog != null)
        for (final id in stored?.unlockedTemplateIds ?? const <String>[]) ?catalog.find(id)?.name,
    ];
    final level = ref.watch(glassLevelProvider) ?? GlassSettings.levelOf(context);
    final layout = OvLayout.of(context);
    final env = ref.watch(envProvider);
    final failure = account.hasError ? AppFailure.from(account.error!) : null;

    final first = EntranceStagger(
      key: _person,
      children: [
        if (failure != null)
          StateNote.failure(
            failure,
            onRetry: () {
              ref.invalidate(accountProvider);
              unawaited(_look());
            },
          ),
        _Profile(
          name: name,
          email: email,
          onRename: () => _rename.present(name),
          line: _line(person, email),
        ),
        _Figures(pages: pages),
        if (pro)
          const _Standing(
            title: 'OvidSi Pro is active',
            text: 'Every design is open to you, and your pages carry no OvidSi signature.',
          )
        else if (unlocked.isNotEmpty)
          _Standing(
            title: unlocked.length == 1 ? 'A Pro design is yours' : '${unlocked.length} Pro designs are yours',
            text: '${unlocked.join(', ')}. Pages in ${unlocked.length == 1 ? 'it' : 'them'} carry no OvidSi signature.',
          ),
      ],
    );
    final second = EntranceStagger(
      key: _settings,
      startIndex: 3,
      children: [
        GlassCard(
          radius: 36,
          padding: const EdgeInsets.fromLTRB(16, 18, 16, 16),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Padding(
                padding: const EdgeInsets.symmetric(horizontal: 4),
                child: Row(
                  children: [
                    const OvIcon(OvIcons.droplets, size: 20, weight: 1.9, color: OvColors.gold),
                    const SizedBox(width: 10),
                    Expanded(
                      child: Semantics(
                        header: true,
                        child: Text('Glass effects', style: OvType.cardTitle.copyWith(fontSize: 17)),
                      ),
                    ),
                  ],
                ),
              ),
              const SizedBox(height: 12),
              GlassSegmented<GlassLevel>(
                label: 'Glass effects',
                options: const {GlassLevel.full: 'Full', GlassLevel.balanced: 'Balanced', GlassLevel.off: 'Off'},
                value: level,
                onChanged: (level) => ref.read(glassLevelProvider.notifier).choose(level),
              ),
              Padding(
                padding: const EdgeInsets.fromLTRB(6, 8, 6, 0),
                child: Text(switch (level) {
                  GlassLevel.full => 'Glass that bends the light. Needs a fast phone.',
                  GlassLevel.balanced => 'Frosted glass. Smooth on most phones.',
                  GlassLevel.off => 'No glass. The easiest to read and the lightest for a phone.',
                }, style: OvType.caption),
              ),
              const SizedBox(height: 14),
              GlassToggleRow(
                title: 'Email updates',
                detail: 'News from OvidSi, now and then',
                value: _emailUpdates ?? stored?.emailUpdates ?? false,
                // Without the account it is not known what the switch stands at.
                onChanged: stored == null ? null : _setEmailUpdates,
              ),
            ],
          ),
        ),
        GlassCard(
          radius: 32,
          padding: const EdgeInsets.all(8),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              _RowButton(
                icon: OvIcons.circleHelp,
                label: 'Help',
                opensWeb: true,
                onPressed: () => openWeb(context, env.helpUri),
              ),
              _RowButton(
                icon: OvIcons.shieldCheck,
                label: 'Privacy',
                opensWeb: true,
                onPressed: () => openWeb(context, env.privacyUri),
              ),
              _RowButton(
                icon: OvIcons.fileText,
                label: 'Terms',
                opensWeb: true,
                onPressed: () => openWeb(context, env.termsUri),
              ),
              if (ref.watch(_adChoicesProvider).value ?? false)
                _RowButton(
                  icon: OvIcons.slidersHorizontal,
                  label: 'Ad choices',
                  onPressed: () async {
                    await ref.read(adsServiceProvider).showPrivacyOptions();
                    ref.invalidate(_adChoicesProvider);
                  },
                ),
              _RowButton(icon: OvIcons.refreshCw, label: 'Refresh my account', busy: _refreshing, onPressed: _refresh),
            ],
          ),
        ),
        Column(
          children: [
            GlassButton.quiet(
              label: 'Sign out',
              icon: OvIcons.logOut,
              color: OvColors.danger,
              busy: _leaving,
              onPressed: _signOut,
            ),
            GlassButton.quiet(
              label: 'Delete account',
              color: OvColors.inkMuted,
              onPressed: () => showDeleteAccount(context, person: person, pages: pages.list, pro: pro),
            ),
          ],
        ),
      ],
    );

    return ArtPage(
      label: 'Account',
      // Warmer than the ground of the other tabs, as the design has it.
      brightness: .64,
      child: ListView(
        restorationId: 'account-list',
        padding: EdgeInsets.only(bottom: ArtPage.bottomRoomOf(context)),
        children: [
          Align(
            alignment: Alignment.topCenter,
            child: ConstrainedBox(
              constraints: BoxConstraints(maxWidth: layout.twoPanes ? 1000 : 588),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  const ScreenTitle('Account'),
                  Padding(
                    padding: EdgeInsets.symmetric(horizontal: layout.gutter),
                    child: layout.twoPanes
                        ? Row(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Expanded(child: first),
                              const SizedBox(width: 24),
                              Expanded(child: second),
                            ],
                          )
                        : Column(
                            crossAxisAlignment: CrossAxisAlignment.stretch,
                            children: [first, const SizedBox(height: 14), second],
                          ),
                  ),
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }

  /// The line under the email address: how the person signs in, or whether the address is confirmed.
  Widget? _line(AuthUser person, String email) {
    if (!person.hasPassword) {
      final with_ = person.methods.contains(SignInMethod.google)
          ? 'Google'
          : (person.methods.contains(SignInMethod.apple) ? 'Apple' : null);
      return with_ == null ? null : _Fact(icon: OvIcons.shieldCheck, text: 'Signed in with $with_');
    }
    return switch (_confirmed) {
      null => null,
      true => const _Fact(icon: OvIcons.badgeCheck, text: 'Email confirmed'),
      // One press sends the link. After that the line says so, and waits a minute before it can send another.
      false => GlassPressable(
        semanticLabel: _maySend ? 'Your email is not confirmed yet. Send me the link' : 'The link is sent. Check your email',
        shape: const GlassShape(22),
        onPressed: _maySend && !_sending ? () => _sendLink(email) : null,
        child: GlassSurface(
          tone: GlassTone.well,
          shape: const GlassShape(22),
          padding: const EdgeInsets.fromLTRB(14, 8, 12, 8),
          child: ConstrainedBox(
            constraints: const BoxConstraints(minHeight: 28),
            child: Row(
              mainAxisSize: MainAxisSize.min,
              children: [
                if (_sending)
                  const GlassProgressRing(size: 16, label: 'Sending')
                else
                  OvIcon(_maySend ? OvIcons.mail : OvIcons.check, size: 16, weight: 2, color: OvColors.gold),
                const SizedBox(width: 8),
                Flexible(
                  child: Text(
                    _maySend ? 'Confirm your email' : 'Link sent. Check your email',
                    style: OvType.caption.copyWith(fontWeight: FontWeight.w600, color: OvColors.goldStrong),
                  ),
                ),
                if (_maySend) const OvIcon(OvIcons.chevronRight, size: 15, weight: 2, color: OvColors.goldStrong),
              ],
            ),
          ),
        ),
      ),
    };
  }
}

/// Who is signed in: the first letter in a drop of amber, the name, which can be changed, and the email address.
class _Profile extends StatelessWidget {
  const _Profile({required this.name, required this.email, required this.onRename, required this.line});
  final String name, email;
  final VoidCallback onRename;
  final Widget? line;

  @override
  Widget build(BuildContext context) {
    final from = name.trim().isNotEmpty ? name.trim() : email.trim();
    return GlassCard(
      radius: 42,
      padding: const EdgeInsets.fromLTRB(16, 28, 16, 18),
      child: Column(
        children: [
          ExcludeSemantics(
            child: GlassSurface(
              tone: GlassTone.amber,
              shape: GlassShape.pill,
              gloss: true,
              child: SizedBox.square(
                dimension: 104,
                child: Center(
                  child: from.isEmpty
                      ? const OvIcon(OvIcons.userRound, size: 44, color: Color(0xFF4A2208))
                      : Text(
                          from.characters.first.toUpperCase(),
                          textScaler: TextScaler.noScaling,
                          style: OvType.display.copyWith(fontSize: 46, height: 1.15, color: const Color(0xFF4A2208)),
                        ),
                ),
              ),
            ),
          ),
          const SizedBox(height: 8),
          GlassPressable(
            semanticLabel: name.isEmpty ? 'Add your name' : 'Your name: $name. Change it',
            shape: const GlassShape(20),
            onPressed: onRename,
            child: Padding(
              padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
              child: Row(
                mainAxisSize: MainAxisSize.min,
                children: [
                  Flexible(
                    child: Text(
                      name.isEmpty ? 'Add your name' : name,
                      textAlign: TextAlign.center,
                      style: OvType.cardTitle.copyWith(fontSize: 21, color: name.isEmpty ? OvColors.goldStrong : null),
                    ),
                  ),
                  const SizedBox(width: 8),
                  const OvIcon(OvIcons.pencil, size: 15, weight: 2, color: OvColors.inkMuted),
                ],
              ),
            ),
          ),
          if (email.isNotEmpty)
            Text(email, textAlign: TextAlign.center, style: OvType.body.copyWith(fontSize: 14.5, color: OvColors.inkMuted)),
          if (line != null) Padding(padding: const EdgeInsets.only(top: 8), child: line),
          const SizedBox(height: 8),
        ],
      ),
    );
  }
}

/// A small fact with its icon, such as 'Email confirmed'.
class _Fact extends StatelessWidget {
  const _Fact({required this.icon, required this.text});
  final OvIconData icon;
  final String text;

  @override
  Widget build(BuildContext context) => Row(
    mainAxisSize: MainAxisSize.min,
    children: [
      OvIcon(icon, size: 16, weight: 2, color: OvColors.gold),
      const SizedBox(width: 6),
      Flexible(
        child: Text(text, style: OvType.caption.copyWith(fontWeight: FontWeight.w600, color: OvColors.gold)),
      ),
    ],
  );
}

/// How many pages the person has and how many of them are live. A number that is not known is not shown as 0.
class _Figures extends StatelessWidget {
  const _Figures({required this.pages});
  final PagesView pages;

  @override
  Widget build(BuildContext context) {
    final list = pages.list;
    final all = list == null ? null : list.live.length + list.drafts.length;
    Widget tile(int? count, String one, String many) => Expanded(
      child: Semantics(
        container: true,
        label: count == null
            ? (pages.isLoading ? 'Loading your pages' : 'Your pages could not be loaded')
            : '$count ${count == 1 ? one : many}',
        child: ExcludeSemantics(
          child: GlassCard(
            radius: 34,
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                if (count == null && pages.isLoading)
                  const SkeletonGroup(child: Skeleton(width: 34, height: 36))
                else
                  Text(
                    count == null ? '–' : '$count',
                    textScaler: MediaQuery.textScalerOf(context).clamp(maxScaleFactor: 1.4),
                    style: OvType.figure,
                  ),
                const SizedBox(height: 6),
                // As wide as the card, so that two cards side by side are alike.
                SizedBox(
                  width: double.infinity,
                  child: Text(count == 1 ? one : many, style: OvType.body.copyWith(fontSize: 14.5)),
                ),
              ],
            ),
          ),
        ),
      ),
    );

    return IntrinsicHeight(
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [tile(all, 'page', 'pages'), const SizedBox(width: 12), tile(list?.live.length, 'live', 'live')],
      ),
    );
  }
}

/// What the account has that others do not. Only shown when it has it: the app never speaks about getting it.
class _Standing extends StatelessWidget {
  const _Standing({required this.title, required this.text});
  final String title, text;

  @override
  Widget build(BuildContext context) => GlassCard(
    radius: 36,
    padding: const EdgeInsets.fromLTRB(20, 18, 20, 18),
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Row(
          children: [
            const OvIcon(OvIcons.crown, size: 21, weight: 1.9, color: OvColors.goldStrong),
            const SizedBox(width: 10),
            Expanded(
              child: Semantics(
                header: true,
                child: Text(title, style: OvType.cardTitle.copyWith(fontSize: 17)),
              ),
            ),
          ],
        ),
        const SizedBox(height: 6),
        Text(text, style: OvType.body.copyWith(fontSize: 14.5)),
      ],
    ),
  );
}

/// One line of the list at the end: an icon, a word, and where it leads.
class _RowButton extends StatelessWidget {
  const _RowButton({
    required this.icon,
    required this.label,
    required this.onPressed,
    this.opensWeb = false,
    this.busy = false,
  });

  final OvIconData icon;
  final String label;
  final VoidCallback onPressed;
  final bool opensWeb, busy;

  @override
  Widget build(BuildContext context) => GlassPressable(
    semanticLabel: opensWeb ? '$label, opens a web page' : label,
    shape: const GlassShape(24),
    onPressed: busy ? null : onPressed,
    child: Padding(
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
      child: ConstrainedBox(
        constraints: const BoxConstraints(minHeight: 36),
        child: Row(
          children: [
            SizedBox.square(
              dimension: 22,
              child: busy
                  ? const GlassProgressRing(size: 20, label: 'Working')
                  : OvIcon(icon, size: 20, weight: 1.8, color: OvColors.gold),
            ),
            const SizedBox(width: 14),
            Expanded(child: Text(label, style: OvType.button.copyWith(fontSize: 15.5))),
            OvIcon(
              opensWeb ? OvIcons.arrowUpRight : OvIcons.chevronRight,
              size: 17,
              weight: 1.9,
              color: OvColors.inkMuted.withValues(alpha: .7),
            ),
          ],
        ),
      ),
    ),
  );
}
