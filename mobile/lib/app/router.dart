import 'package:flutter/widgets.dart';
import 'package:go_router/go_router.dart';

import '../core/core.dart' show OvIcons;
import '../features/account/account_screen.dart';
import '../features/auth/confirm_email_screen.dart';
import '../features/auth/sign_in_screen.dart';
import '../features/gallery/design_screen.dart';
import '../features/gallery/gallery_screen.dart';
import '../features/pages/guests_screen.dart';
import '../features/pages/pages_screen.dart';
import '../features/preview/preview_screen.dart';
import '../features/publish/publish_screen.dart';
import '../features/shell/app_shell.dart';
import '../features/shell/tab_stage.dart';
import '../features/studio/details_screen.dart';
import '../features/studio/studio_screen.dart';
import '../shared/shared.dart';
import 'routes.dart';

/// What the router has to know about the person.
@immutable
class AuthGate {
  const AuthGate({required this.signedIn, this.newAccount = false, this.hasPassword = false, this.keepPlace = true});

  final bool signedIn;

  /// The account was made a moment ago with an email address, which is still to be confirmed.
  final bool newAccount;

  /// The person can sign in with an email address and a password. Only such an address is ours to confirm.
  final bool hasPassword;

  /// Signing in leads back to where the person wanted to go. Off once somebody has signed out here: the next person
  /// must not land in the last one's work.
  final bool keepPlace;
}

/// Where to go instead of [at], or null to go on.
String? redirectFor(AuthGate gate, Uri at) {
  final atDoor = at.path == AppRoutes.signIn;
  if (!gate.signedIn) {
    if (atDoor) return null;
    final wanted = gate.keepPlace && !const {'', '/', AppRoutes.designs, AppRoutes.confirmEmail}.contains(at.path);
    return Uri(path: AppRoutes.signIn, queryParameters: wanted ? {'from': '$at'} : null).toString();
  }
  if (atDoor) {
    final wanted = _ownAddress(at.queryParameters['from']) ?? AppRoutes.designs;
    return gate.newAccount ? AppRoutes.confirmEmail : wanted;
  }
  // The page about confirming an address is for those who have one to confirm.
  final nothingToConfirm = at.path == AppRoutes.confirmEmail && !gate.newAccount && !gate.hasPassword;
  return at.path == '/' || at.path.isEmpty || nothingToConfirm ? AppRoutes.designs : null;
}

/// Only an address inside the app.
String? _ownAddress(String? from) {
  final uri = from == null ? null : Uri.tryParse(from);
  if (uri == null || uri.hasScheme || uri.hasAuthority || !uri.path.startsWith('/')) return null;
  return uri.path == AppRoutes.signIn ? null : '$uri';
}

/// Create it once and keep it. [changes] tells it to look at [gate] again.
GoRouter buildRouter({required AuthGate Function() gate, required Listenable changes, String? initialLocation}) {
  final root = GlobalKey<NavigatorState>(debugLabel: 'root');

  GoRoute screen(
    String path,
    String name,
    Widget Function(GoRouterState state) build, {
    List<RouteBase> routes = const [],
  }) => GoRoute(
    path: path,
    name: name,
    parentNavigatorKey: root,
    builder: (context, state) => build(state),
    routes: routes,
  );

  StatefulShellBranch tab(String path, String name, Widget screen, [List<RouteBase> above = const []]) =>
      StatefulShellBranch(
        restorationScopeId: 'tab-$name',
        routes: [GoRoute(path: path, name: name, builder: (_, _) => screen, routes: above)],
      );

  return GoRouter(
    navigatorKey: root,
    restorationScopeId: 'app',
    initialLocation: initialLocation ?? AppRoutes.designs,
    refreshListenable: changes,
    redirect: (context, state) => redirectFor(gate(), state.uri),
    errorBuilder: (context, state) => const UnknownAddress(),
    routes: [
      screen(AppRoutes.signIn, RouteNames.signIn, (_) => const SignInScreen()),
      screen(AppRoutes.confirmEmail, RouteNames.confirmEmail, (_) => const ConfirmEmailScreen()),
      StatefulShellRoute(
        restorationScopeId: 'tabs',
        builder: (context, state, shell) => AppShell(shell: shell),
        navigatorContainerBuilder: (context, shell, tabs) => TabStage(index: shell.currentIndex, children: tabs),
        branches: [
          tab(AppRoutes.designs, RouteNames.designs, const GalleryScreen(), [
            // Before the designs, so that it is not taken for one.
            screen(
              'details/:occasionId',
              RouteNames.details,
              (s) => DetailsScreen(occasionId: s.pathParameters['occasionId']!),
            ),
            screen(
              ':templateId',
              RouteNames.design,
              (s) => DesignScreen(
                templateId: s.pathParameters['templateId']!,
                occasionId: s.uri.queryParameters['occasion'],
              ),
              routes: [
                screen(
                  'preview',
                  RouteNames.designPreview,
                  (s) => PreviewScreen.design(
                    templateId: s.pathParameters['templateId']!,
                    occasionId: s.uri.queryParameters['occasion'],
                  ),
                ),
              ],
            ),
          ]),
          tab(AppRoutes.pages, RouteNames.pages, const PagesScreen(), [
            screen(
              ':invitationId',
              RouteNames.studio,
              (s) => StudioScreen(
                invitationId: s.pathParameters['invitationId']!,
                section: s.uri.queryParameters['section'],
              ),
              routes: [
                screen(
                  'preview',
                  RouteNames.preview,
                  (s) => PreviewScreen.invitation(invitationId: s.pathParameters['invitationId']!),
                ),
                screen(
                  'publish',
                  RouteNames.publish,
                  (s) => PublishScreen(invitationId: s.pathParameters['invitationId']!),
                ),
                screen(
                  'guests',
                  RouteNames.guests,
                  (s) => GuestsScreen(invitationId: s.pathParameters['invitationId']!),
                ),
              ],
            ),
          ]),
          tab(AppRoutes.account, RouteNames.account, const AccountScreen()),
        ],
      ),
    ],
  );
}

/// For an address this version of the app does not know.
class UnknownAddress extends StatelessWidget {
  const UnknownAddress({super.key});

  @override
  Widget build(BuildContext context) => ArtPage(
    child: StateView(
      icon: OvIcons.search,
      title: 'Nothing here',
      message: 'This link leads nowhere in the app.',
      action: 'See the designs',
      onAction: context.showDesigns,
    ),
  );
}
