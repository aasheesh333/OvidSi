/// What an account may use (contract section 8). The server decides again when
/// a page is published; this only keeps the app honest about it.
library;

import 'package:flutter/foundation.dart';

import 'catalog.dart';
import 'invitation.dart';
import 'template.dart';
import 'user_account.dart';

/// Pro for this invitation: any design, no signature and no ad.
bool hasPro({
  required TemplateSpec template,
  required Catalog catalog,
  UserAccount? account,
  Invitation? invitation,
}) =>
    (invitation?.paid ?? false) ||
    (account?.proActive ?? false) ||
    (account?.unlockedTemplateIds.any(
          (id) => id == template.id || catalog.currentId(id) == template.id,
        ) ??
        false);

bool isUnlocked({
  required TemplateSpec template,
  required Catalog catalog,
  UserAccount? account,
  Invitation? invitation,
}) =>
    !template.isPro ||
    hasPro(
      template: template,
      catalog: catalog,
      account: account,
      invitation: invitation,
    );

/// On iOS designs the account cannot use are not listed at all.
bool showLockedTemplates([TargetPlatform? platform]) =>
    (platform ?? defaultTargetPlatform) != TargetPlatform.iOS;
