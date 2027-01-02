import 'package:flutter/widgets.dart';
import 'package:go_router/go_router.dart';

/// Every address inside the app. Screens never write one themselves: they use the methods of [OvNavigation].
///
/// Everything a screen needs to start again is in its address, as plain ids. That is what lets Android close the app
/// in the background and bring the person back to the same place.
abstract final class AppRoutes {
  static const signIn = '/sign-in';
  static const confirmEmail = '/confirm-email';

  // The three tabs.
  static const designs = '/designs';
  static const pages = '/pages';
  static const account = '/account';

  // Full screens above the tabs.
  static String design(String templateId, {String? occasionId}) =>
      _with('$designs/${_part(templateId)}', {'occasion': occasionId});
  static String designPreview(String templateId, {String? occasionId}) =>
      _with('$designs/${_part(templateId)}/preview', {'occasion': occasionId});
  static String details(String occasionId) => '$designs/details/${_part(occasionId)}';
  static String studio(String invitationId, {String? section}) =>
      _with('$pages/${_part(invitationId)}', {'section': section});
  static String preview(String invitationId) => '$pages/${_part(invitationId)}/preview';
  static String publish(String invitationId) => '$pages/${_part(invitationId)}/publish';
  static String guests(String invitationId) => '$pages/${_part(invitationId)}/guests';

  static String _part(String id) => Uri.encodeComponent(id);

  static String _with(String path, Map<String, String?> query) {
    final given = {for (final MapEntry(:key, :value) in query.entries) key: ?value};
    return given.isEmpty ? path : Uri(path: path, queryParameters: given).toString();
  }
}

/// Route names, for analytics and for `GoRouterState.name`.
abstract final class RouteNames {
  static const signIn = 'signIn';
  static const confirmEmail = 'confirmEmail';
  static const designs = 'designs';
  static const design = 'design';
  static const designPreview = 'designPreview';
  static const details = 'details';
  static const pages = 'pages';
  static const studio = 'studio';
  static const preview = 'preview';
  static const publish = 'publish';
  static const guests = 'guests';
  static const account = 'account';
}

/// Moves between screens. `open...` puts a screen on top, so back returns here; `show...` goes to a tab and closes
/// whatever is above it. A future completes with what the screen gave to `pop`. With `replace` the new screen takes
/// the place of the present one, and the future completes at once.
extension OvNavigation on BuildContext {
  Future<T?> openDesign<T>(String templateId, {String? occasionId, bool replace = false}) =>
      _open(AppRoutes.design(templateId, occasionId: occasionId), replace);

  /// The design as a page, with the person's own details, before anything is stored.
  Future<T?> openDesignPreview<T>(String templateId, {String? occasionId, bool replace = false}) =>
      _open(AppRoutes.designPreview(templateId, occasionId: occasionId), replace);

  /// The fill-once details of an occasion.
  Future<T?> openDetails<T>(String occasionId, {bool replace = false}) => _open(AppRoutes.details(occasionId), replace);

  /// [section] is the name of a form section to start at, for example 'when'.
  Future<T?> openStudio<T>(String invitationId, {String? section, bool replace = false}) =>
      _open(AppRoutes.studio(invitationId, section: section), replace);
  Future<T?> openPreview<T>(String invitationId, {bool replace = false}) =>
      _open(AppRoutes.preview(invitationId), replace);
  Future<T?> openPublish<T>(String invitationId, {bool replace = false}) =>
      _open(AppRoutes.publish(invitationId), replace);
  Future<T?> openGuests<T>(String invitationId, {bool replace = false}) =>
      _open(AppRoutes.guests(invitationId), replace);

  void showDesigns() => go(AppRoutes.designs);
  void showPages() => go(AppRoutes.pages);
  void showAccount() => go(AppRoutes.account);

  /// One step back. A screen that took the place of the one below it has nothing to go back to, and then leads to
  /// the tab it belongs to.
  void goBack<T>([T? result]) {
    if (canPop()) return pop(result);
    final tab = '/${GoRouter.of(this).state.uri.pathSegments.firstOrNull}';
    go(const {AppRoutes.pages, AppRoutes.account}.contains(tab) ? tab : AppRoutes.designs);
  }

  Future<T?> _open<T>(String address, bool replace) {
    if (!replace) return push<T>(address);
    pushReplacement(address);
    return Future.value();
  }
}
