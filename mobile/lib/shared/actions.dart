import 'package:flutter/services.dart';
import 'package:flutter/widgets.dart';
import 'package:share_plus/share_plus.dart';
import 'package:url_launcher/url_launcher.dart';

import '../core/core.dart';
import '../data/data.dart' show AppFailure, Details;

/// Asks before something that cannot be taken back. [confirm] says what will happen ("Delete page"), never just
/// "OK"; [keep] is the safe way out.
Future<bool> askFirst(
  BuildContext context, {
  required String title,
  required String message,
  required String confirm,
  String keep = 'Keep it',
  OvIconData icon = OvIcons.circleAlert,
}) async =>
    await showGlassDialog<bool>(
      context,
      title: title,
      message: message,
      icon: icon,
      actions: [
        GlassDialogAction(keep, value: false, kind: GlassButtonKind.primary),
        GlassDialogAction(confirm, value: true),
      ],
    ) ??
    false;

/// Runs an action of the data layer. When it fails, the reason is shown in words and the result is null; [done] is
/// shown when it worked.
Future<T?> attempt<T>(BuildContext context, Future<T> Function() action, {String? done}) async {
  try {
    final result = await action();
    if (done != null && context.mounted) GlassToast.show(context, done, kind: GlassToastKind.success);
    return result;
  } on Object catch (error) {
    if (context.mounted) {
      GlassToast.show(context, AppFailure.from(error).message, kind: GlassToastKind.problem);
    }
    return null;
  }
}

/// The words that go out with the link of a live page.
String inviteText(Details details, Uri page) {
  final names = details.displayNames;
  return [
    if (names.isEmpty) 'You are invited.' else 'You are invited by $names.',
    '$page',
    'Opens in your browser. Nothing to install.',
  ].join('\n');
}

/// Opens the system share sheet with the link of a live page.
Future<void> shareInvitation(BuildContext context, {required Details details, required Uri page}) async {
  final box = context.findRenderObject();
  final names = details.displayNames;
  await attempt(
    context,
    () => SharePlus.instance.share(
      ShareParams(
        text: inviteText(details, page),
        subject: names.isEmpty ? 'You are invited' : 'An invitation from $names',
        sharePositionOrigin: box is RenderBox && box.hasSize ? box.localToGlobal(Offset.zero) & box.size : null,
      ),
    ),
  );
}

Future<void> copyLink(BuildContext context, Uri page) =>
    attempt(context, () => Clipboard.setData(ClipboardData(text: '$page')), done: 'Link copied');

/// Opens a web page: our own pages (privacy, terms, help) over the app, a live invitation in the browser, where a
/// guest would see it.
Future<void> openWeb(BuildContext context, Uri page, {bool inBrowser = false}) async {
  var opened = false;
  try {
    opened = await launchUrl(page, mode: inBrowser ? LaunchMode.externalApplication : LaunchMode.inAppBrowserView);
  } on PlatformException {
    opened = false;
  }
  if (!opened && context.mounted) {
    GlassToast.show(context, 'No browser could open this page.', kind: GlassToastKind.problem);
  }
}
