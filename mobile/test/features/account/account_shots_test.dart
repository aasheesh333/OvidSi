import 'package:flutter/widgets.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:ovidsi/app/routes.dart';
import 'package:ovidsi/core/core.dart';
import 'package:ovidsi/data/data.dart' hide TemplateFonts;
import 'package:ovidsi/features/auth/email_confirmation.dart';

import '../pages/picture.dart';
import '../support.dart';

void main() {
  setUpAll(loadApp);

  final confirmed = emailConfirmationProvider.overrideWithValue(DemoEmailConfirmation()..confirmed = true);

  for (final MapEntry(key: name, value: window) in Window.all.entries) {
    shot('account, $name', (t) async {
      await openApp(t, at: AppRoutes.account, window: window, overrides: [confirmed]);
      await shoot(t, 'account/account_$name');
    });
  }

  shot('account further down, to the way out', (t) async {
    await openApp(t, at: AppRoutes.account, overrides: [confirmed]);
    await t.drag(find.byType(Scrollable).first, const Offset(0, -900));
    await settle(t);
    await shoot(t, 'account/account_phone_down');
  });

  shot('an account with Pro, and an address that is not confirmed', (t) async {
    await openApp(t, at: AppRoutes.account, pro: true);
    await shoot(t, 'account/pro_unconfirmed');
    await t.drag(find.byType(Scrollable).first, const Offset(0, -420));
    await settle(t);
    await shoot(t, 'account/pro_down');
  });

  shot('account with text at 200 % on a small phone', (t) async {
    await openApp(t, at: AppRoutes.account, window: Window.small, textScale: 2, pro: true);
    await shoot(t, 'account/large_text');
    await t.drag(find.byType(Scrollable).first, const Offset(0, -700));
    await settle(t);
    await shoot(t, 'account/large_text_down');
    await t.drag(find.byType(Scrollable).first, const Offset(0, -900));
    await settle(t);
    await shoot(t, 'account/large_text_end');
  });

  shot('changing the name, with the keyboard open', (t) async {
    await openApp(t, at: AppRoutes.account, overrides: [confirmed]);
    await pressLabel(t, 'Your name: Ananya Sharma. Change it');
    await setKeyboard(t, 300);
    await shoot(t, 'account/rename');
  });

  shot('the questions before signing out and before deleting the account', (t) async {
    await openApp(t, at: AppRoutes.account, overrides: [confirmed], backend: busyAccount());
    await press(t, find.text('Sign out'));
    await shoot(t, 'account/ask_sign_out');
    await press(t, find.text('Stay'));
    await press(t, find.text('Delete account'));
    await shoot(t, 'account/delete');
    await press(t, find.text('Delete everything'));
    await shoot(t, 'account/delete_needs_password');
  });

  shot('deleting the account on a small phone with large text', (t) async {
    await openApp(t, at: AppRoutes.account, window: Window.small, textScale: 1.6, overrides: [confirmed]);
    await press(t, find.text('Delete account'));
    await shoot(t, 'account/delete_small');
  });

  shot('an account that cannot be read today, and one that is loading', (t) async {
    await openApp(
      t,
      at: AppRoutes.account,
      overrides: [
        confirmed,
        accountProvider.overrideWith((ref) => Stream.error(AppFailure.dailyLimit)),
        ...failing(AppFailure.dailyLimit),
      ],
    );
    await shoot(t, 'account/full_day');
    await t.pumpWidget(const SizedBox());
    await openApp(t, at: AppRoutes.account, overrides: [confirmed, ...stillLoading()]);
    await shoot(t, 'account/loading');
  });

  shot('high contrast, glass off, and the lens', (t) async {
    await openApp(t, at: AppRoutes.account, highContrast: true, overrides: [confirmed]);
    await shoot(t, 'account/high_contrast');
    await t.pumpWidget(const SizedBox());
    await openApp(t, at: AppRoutes.account, glass: GlassLevel.off, overrides: [confirmed]);
    await shoot(t, 'account/glass_off');
    await t.pumpWidget(const SizedBox());
    await openApp(t, at: AppRoutes.account, glass: GlassLevel.full, overrides: [confirmed]);
    await shoot(t, 'account/glass_full');
  });
}
