import 'package:flutter/widgets.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:ovidsi/core/core.dart' hide TemplateFonts;
import 'package:ovidsi/data/data.dart';
import 'package:ovidsi/shared/shared.dart';

import '../support.dart';

/// Pictures of the shared pieces, and every poster with names on it.
void main() {
  setUpAll(loadApp);

  const columns = 9;
  for (final (name, first, second, child) in [
    ('sample', '', '', ''),
    ('long', 'Venkatasubramanian', 'Maria Antonietta Fernandes', 'Aishwarya Lakshmi'),
    ('hindi', 'अनन्या', 'विश्वनाथन', 'आरव'),
    ('short', 'Jo', 'Ed', 'Bo'),
  ]) {
    testWidgets('every poster, $name names', (t) async {
      Details? details(TemplateSpec template) => name == 'sample'
          ? null
          : Details(
              hosts: template.hosts,
              name1: template.hosts == Hosts.couple ? first : child,
              name2: template.hosts == Hosts.couple ? second : '',
              language: name == 'hindi' ? InviteLanguage.hindi : InviteLanguage.english,
            );
      await openWidget(
        t,
        window: const Size(columns * 170, 6 * 244),
        GridView.count(
          crossAxisCount: columns,
          childAspectRatio: 170 / 244,
          padding: EdgeInsets.zero,
          children: [
            for (final template in appCatalog.templates)
              TemplatePoster(template: template, radius: 0, details: details(template)),
          ],
        ),
      );
      await shoot(t, 'shared/posters_$name');
    });
  }

  // The same four designs and names as `node web/tools/shot.mjs <id> --state open --size 390x560`, to lay side by side.
  testWidgets('posters at the size of the page, to compare with the finished page', (t) async {
    const ids = ['sacred_mandir_classic', 'chandni_mahal', 'emerald_noor_nikah', 'kailash_divine_union'];
    final people = {
      'sample': null,
      'long': Details(name1: 'Venkatasubramanian', name2: 'Maria Antonietta Fernandes'),
      'hindi': Details(name1: 'अनन्या', name2: 'विश्वनाथन', language: InviteLanguage.hindi),
    };
    for (final MapEntry(key: name, value: details) in people.entries) {
      await openWidget(
        t,
        window: const Size(390.0 * 4, 560),
        Row(
          children: [
            for (final id in ids)
              Expanded(
                child: TemplatePoster(
                  template: appCatalog.templates.firstWhere((template) => template.id == id),
                  radius: 0,
                  details: details,
                ),
              ),
          ],
        ),
      );
      await shoot(t, 'shared/compare_$name');
    }
  });

  for (final scale in [1.0, 2.0]) {
    testWidgets('cards, text at $scale', (t) async {
      final all = appCatalog.templates;
      final pro = all.firstWhere((template) => template.isPro);
      await openWidget(
        t,
        textScale: scale,
        ListView(
          padding: const EdgeInsets.fromLTRB(20, 30, 20, 40),
          children: [
            const ScreenTitle('Designs'),
            const SizedBox(height: 14),
            SizedBox(
              height: 336,
              child: ListView(
                scrollDirection: Axis.horizontal,
                clipBehavior: Clip.none,
                children: [
                  for (final template in [all[0], all[20]])
                    Padding(
                      padding: const EdgeInsets.only(right: 14),
                      child: SizedBox(
                        width: 266,
                        child: TemplateCard.hero(template: template, onPressed: () {}),
                      ),
                    ),
                ],
              ),
            ),
            SectionHeading('Weddings', count: 24, action: 'See all', onAction: () {}),
            GridView.count(
              crossAxisCount: 2,
              shrinkWrap: true,
              physics: const NeverScrollableScrollPhysics(),
              padding: EdgeInsets.zero,
              mainAxisSpacing: 14,
              crossAxisSpacing: 14,
              childAspectRatio: TemplateCard.aspect,
              children: [
                TemplateCard(template: all[5], onPressed: () {}),
                TemplateCard(template: pro, onPressed: () {}),
              ],
            ),
          ],
        ),
      );
      await shoot(t, 'shared/cards_${scale == 1 ? 'normal' : 'large'}');
    });
  }

  testWidgets('before the designs are known, and a design that is not unlocked', (t) async {
    await openWidget(
      t,
      SkeletonGroup(
        label: 'Loading the designs',
        child: ListView(
          padding: const EdgeInsets.fromLTRB(20, 60, 20, 40),
          children: [
            const SizedBox(
              height: 336,
              child: Align(
                alignment: Alignment.centerLeft,
                child: SizedBox(width: 266, child: TemplateCardSkeleton(hero: true)),
              ),
            ),
            const SizedBox(height: 24),
            GridView.count(
              crossAxisCount: 2,
              shrinkWrap: true,
              physics: const NeverScrollableScrollPhysics(),
              padding: EdgeInsets.zero,
              mainAxisSpacing: 14,
              crossAxisSpacing: 14,
              childAspectRatio: TemplateCard.aspect,
              children: const [TemplateCardSkeleton(), TemplateCardSkeleton()],
            ),
            const SizedBox(height: 24),
            const GlassCard(child: LockedNote()),
          ],
        ),
      ),
    );
    await shoot(t, 'shared/loading');
  });

  testWidgets('a choice of designs', (t) async {
    final all = appCatalog.templates;
    await openWidget(
      t,
      GridView.count(
        crossAxisCount: 2,
        padding: const EdgeInsets.all(20),
        mainAxisSpacing: 14,
        crossAxisSpacing: 14,
        childAspectRatio: TemplateCard.aspect,
        children: [
          for (final (i, template) in all.skip(10).take(4).indexed)
            TemplateCard(template: template, selected: i == 1, onPressed: () {}),
        ],
      ),
    );
    await shoot(t, 'shared/choice');
  });

  final states = <String, Widget>{
    'empty': StateView(
      icon: OvIcons.heart,
      title: 'Your first page starts here',
      message: 'Choose a design and your details are already in it.',
      action: 'See the designs',
      onAction: () {},
    ),
    'offline': StateView.failure(AppFailure.offline, onRetry: () {}, second: 'Go back', onSecond: () {}),
    'limit': StateView.failure(AppFailure.dailyLimit, onRetry: () {}),
  };
  for (final MapEntry(key: name, value: widget) in states.entries) {
    testWidgets('state: $name', (t) async {
      await openWidget(t, widget);
      await shoot(t, 'shared/state_$name');
    });
  }

  testWidgets('state at 320 with text at 200 %', (t) async {
    await openWidget(t, states['offline']!, window: Window.small, textScale: 2);
    await shoot(t, 'shared/state_small');
  });

  testWidgets('bars, save line and the question', (t) async {
    await openWidget(
      t,
      bars: const EdgeInsets.only(top: 28, bottom: 20),
      Column(
        children: [
          PageBar(
            title: 'Aarav turns three and everybody comes',
            onBack: () {},
            subtitle: const SaveIndicator(SaveStatus(SavePhase.savedOffline)),
            actions: [GlassIconButton(icon: OvIcons.eye, label: 'Preview', onPressed: () {})],
          ),
          for (final phase in SavePhase.values)
            Padding(
              padding: const EdgeInsets.all(6),
              child: SaveIndicator(SaveStatus(phase), onRetry: () {}),
            ),
          const Row(
            mainAxisAlignment: MainAxisAlignment.center,
            spacing: 12,
            children: [TierMark(isPro: false), TierMark(isPro: true)],
          ),
          Builder(
            builder: (context) => GlassButton.quiet(
              label: 'Ask',
              onPressed: () => askFirst(
                context,
                title: 'Delete this page?',
                message: 'The link stops working for your guests. This cannot be undone.',
                confirm: 'Delete page',
              ),
            ),
          ),
        ],
      ),
    );
    await shoot(t, 'shared/bars');
    await t.tap(find.text('Ask'));
    await settle(t);
    await shoot(t, 'shared/question');
  });
}
