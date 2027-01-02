import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../data/data.dart' show Details;
import '../../shared/shared.dart';

/// What a person can do with the link of a live page. Everything here leaves the app, so tests put a pretended one
/// in its place.
class PageActions {
  const PageActions();

  /// The share sheet of the phone, with every app that takes text.
  Future<void> share(BuildContext context, {required Details details, required Uri page}) =>
      shareInvitation(context, details: details, page: page);

  /// Straight to WhatsApp, where most invitations travel. Without the app, its web page opens in the browser.
  Future<void> whatsApp(BuildContext context, {required Details details, required Uri page}) =>
      openWeb(context, Uri.https('wa.me', '/', {'text': inviteText(details, page)}), inBrowser: true);

  Future<void> copy(BuildContext context, Uri page) => copyLink(context, page);

  /// In the browser, where a guest would see it.
  Future<void> open(BuildContext context, Uri page) => openWeb(context, page, inBrowser: true);
}

final pageActionsProvider = Provider<PageActions>((ref) => const PageActions());

/// A link as people say it: without `https://` and without a slash at the end.
String spokenLink(Uri page) {
  final path = page.path.replaceFirst(RegExp(r'/+$'), '');
  return '${page.host}${page.hasPort ? ':${page.port}' : ''}$path';
}
