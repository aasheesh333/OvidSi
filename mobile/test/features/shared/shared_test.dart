import 'dart:io';
import 'dart:math' as math;
import 'dart:ui' as ui;

import 'package:flutter/services.dart';
import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:ovidsi/core/core.dart' hide TemplateFonts;
import 'package:ovidsi/data/data.dart';
import 'package:ovidsi/shared/poster_names.dart';
import 'package:ovidsi/shared/shared.dart';

import '../support.dart';

void main() {
  setUpAll(loadApp);

  TemplateSpec design(String id) => appCatalog.templates.firstWhere((template) => template.id == id);

  group('names on posters', () {
    final wedding = Details(name1: 'Meera', name2: 'Kabir');
    final birthday = Details(occasion: Occasion.birthday, hosts: Hosts.single, name1: 'Ira');

    test('a couple stands on every wedding design, a child on the birthdays, and never the other way round', () {
      final profiles = {Occasion.wedding: wedding, Occasion.birthday: birthday};
      for (final template in appCatalog.templates) {
        final names = PosterNames.ofPerson(template, profiles);
        final own = names == const PosterNames('Meera', 'Kabir') || names == const PosterNames('Ira');
        if (own) expect(names.all, hasLength(template.hosts == Hosts.couple ? 2 : 1), reason: template.id);
        if (template.occasions.contains(Occasion.wedding)) {
          expect(names, const PosterNames('Meera', 'Kabir'), reason: template.id);
        }
        if (!own) expect(names, PosterNames.ofSample(template), reason: template.id);
      }
    });

    test('half a couple is no couple: the sample names stay until both are there', () {
      final template = design('sacred_mandir_classic');
      final half = {Occasion.wedding: wedding.copyWith(name2: ' ')};
      expect(PosterNames.ofPerson(template, half), PosterNames.ofSample(template));
    });

    test('the side chosen as first comes first', () {
      expect(
        PosterNames.ofDetails(wedding.copyWith(hostSide: HostSide.second)),
        const PosterNames('Kabir', 'Meera'),
      );
    });

    test('between two names stands what the finished page has there, in its language', () {
      expect(PosterNames.ofDetails(wedding)!.joiner, '&');
      expect(PosterNames.ofDetails(wedding.copyWith(language: InviteLanguage.hindi))!.joiner, 'और');
    });

    test('any name fits the place the design has for it', () {
      const names = [
        PosterNames('Ananya', 'Rohan'),
        PosterNames('Venkatasubramanian', 'Maria Antonietta Fernandes'),
        PosterNames('अनन्या', 'विश्वनाथन'),
        PosterNames('अनन्या', 'विश्वनाथन', 'और'),
        PosterNames('Jo', 'Ed'),
        PosterNames('Aarav'),
        PosterNames('The Chattopadhyay and Ramaswamy families'),
      ];
      for (final template in appCatalog.templates) {
        for (final name in names) {
          final lettering = PosterLettering(template, name);
          final box = template.nameBox;
          final room = Size(
            box.w / 100 * PosterLettering.hero.width,
            math.max(60, box.h / 100 * PosterLettering.hero.height),
          );
          expect(lettering.inkWidth, lessThanOrEqualTo(room.width + 1), reason: '${template.id}: ${name.all}');
          expect(lettering.height, lessThanOrEqualTo(room.height + 2), reason: '${template.id}: ${name.all}');
          expect(lettering.size, greaterThan(6), reason: '${template.id}: ${name.all}');
          lettering.dispose();
        }
      }
    });

    testWidgets('new names are on the poster at once', (t) async {
      final template = design('sacred_mandir_classic');
      final demo = await openWidget(t, TemplatePoster(template: template));
      Object painter() => t
          .widget<CustomPaint>(find.descendant(of: find.byType(TemplatePoster), matching: find.byType(CustomPaint)).last)
          .painter!;
      final before = painter();
      demo.profiles.value = {Occasion.wedding: wedding};
      await settle(t, 120);
      expect((painter() as CustomPainter).shouldRepaint(before as CustomPainter), isTrue);
    });
  });

  testWidgets('a card says its name and whether it is free, and is one button', (t) async {
    final handle = t.ensureSemantics();
    var opened = 0;
    final pro = appCatalog.templates.firstWhere((template) => template.isPro);
    await openWidget(
      t,
      Center(
        child: SizedBox(width: 180, height: 255, child: TemplateCard(template: pro, onPressed: () => opened++)),
      ),
    );
    final card = find.bySemanticsLabel('${pro.name}. OvidSi Pro');
    expect(card, findsOneWidget);
    expect(t.getSemantics(card), isSemantics(isButton: true, hasTapAction: true));
    await t.tap(find.byType(TemplateCard));
    await settle(t, 200);
    expect(opened, 1);
    handle.dispose();
  });

  testWidgets('a picture of a card is decoded no larger than it is shown', (t) async {
    await openWidget(
      t,
      Center(
        child: SizedBox(
          width: 170,
          height: 241,
          child: TemplatePoster(template: design('sacred_mandir_classic')),
        ),
      ),
    );
    final pictures = t.widgetList<Image>(find.byType(Image)).map((image) => image.image).whereType<ResizeImage>();
    expect(pictures.single.width, 390);
  });

  testWidgets('a state offers to try again only when that can help', (t) async {
    var tries = 0;
    await openWidget(t, StateView.failure(AppFailure.offline, onRetry: () => tries++));
    await t.tap(find.text('Try again'));
    await settle(t, 200);
    expect(tries, 1);
    await openWidget(t, StateView.failure(AppFailure.proRequired, onRetry: () {}));
    expect(find.text('Try again'), findsNothing);
  });

  testWidgets('loading, error and content follow each other; old content outlives an error', (t) async {
    Widget of(AsyncValue<String> value) => AsyncView<String>(
      value: value,
      loading: const Text('shimmer'),
      onRetry: () {},
      builder: (context, text) => Text(text),
    );
    await openWidget(t, of(const AsyncLoading()));
    expect(find.text('shimmer'), findsOneWidget);
    await openWidget(t, of(const AsyncError(AppFailure.timeout, StackTrace.empty)));
    await settle(t, 400);
    expect(find.text('This takes longer than usual'), findsOneWidget);
    await openWidget(t, of(const AsyncData('the pages')));
    await settle(t, 400);
    expect(find.text('the pages'), findsOneWidget);
  });

  testWidgets('the ring waits a moment before it shows, so that a quick answer does not flash', (t) async {
    final handle = t.ensureSemantics();
    await openWidget(t, const LoadingView(label: 'Opening your page'), wait: false);
    double shown() => t.widget<AnimatedOpacity>(find.byType(AnimatedOpacity)).opacity;
    await t.pump(const Duration(milliseconds: 200));
    expect(shown(), 0);
    expect(find.bySemanticsLabel('Opening your page'), findsOneWidget, reason: 'but it is said at once');
    await t.pump(const Duration(milliseconds: 200));
    expect(shown(), 1);
    handle.dispose();
  });

  testWidgets('a design that is not unlocked says the approved sentence and nothing about money', (t) async {
    await openWidget(t, const Center(child: Padding(padding: EdgeInsets.all(24), child: LockedNote())));
    expect(
      find.text('Available for OvidSi Pro accounts. Once active on your account, it unlocks here.'),
      findsOneWidget,
    );
  });

  test('no word about paying anywhere in the frame of the app', () {
    final banned = RegExp(
      r'\b(price|pricing|buy|purchase|upgrade|checkout|pay|payment|subscribe|subscription|our website|rupees|inr)\b|₹|\$\d',
      caseSensitive: false,
    );
    final folders = ['lib/app', 'lib/shared', 'lib/features/auth', 'lib/features/shell'];
    for (final folder in folders) {
      for (final file in Directory(folder).listSync(recursive: true).whereType<File>()) {
        // Only what can reach the screen or a screen reader: the text inside quotes.
        final shown = RegExp(r"'((?:[^'\\\n]|\\.)*)'").allMatches(file.readAsStringSync()).map((m) => m[1]!);
        for (final text in shown) {
          expect(banned.hasMatch(text), isFalse, reason: '${file.path}: $text');
        }
      }
    }
  });

  testWidgets('a failed save is a button, and nothing is called saved that is not', (t) async {
    var tries = 0;
    for (final phase in SavePhase.values) {
      await openWidget(t, Center(child: SaveIndicator(SaveStatus(phase), onRetry: () => tries++)), wait: false);
      await settle(t, 400);
      final said = find.textContaining(RegExp('^Saved'));
      expect(said, phase == SavePhase.saved || phase == SavePhase.savedOffline ? findsOneWidget : findsNothing);
    }
    await t.tap(find.text('Not saved. Try again'));
    expect(tries, 1);
  });

  testWidgets('a question is only answered with yes by pressing yes', (t) async {
    final answers = <bool>[];
    await openWidget(
      t,
      Center(
        child: Builder(
          builder: (context) => GlassButton(
            label: 'Ask',
            onPressed: () async => answers.add(
              await askFirst(context, title: 'Delete this page?', message: 'It is gone then.', confirm: 'Delete page'),
            ),
          ),
        ),
      ),
    );
    for (final answer in ['Keep it', 'Delete page', null]) {
      await t.tap(find.text('Ask'));
      await settle(t, 800);
      answer == null ? await pressBack(t) : await t.tap(find.text(answer));
      await settle(t, 800);
    }
    expect(answers, [false, true, false]);
  });

  testWidgets('attempt says what went wrong and what went well', (t) async {
    late BuildContext context;
    await openWidget(t, Builder(builder: (c) => Text('here', key: ValueKey(context = c))));
    expect(await attempt(context, () async => 7, done: 'Copied for you'), 7);
    await settle(t, 600);
    expect(find.text('Copied for you'), findsOneWidget);
    expect(await attempt<int>(context, () async => throw AppFailure.offline), isNull);
    await settle(t, 600);
    expect(find.text(AppFailure.offline.message), findsOneWidget);
    await settle(t, 8000);
  });

  test('the words that go out with a link', () {
    final details = Details(name1: 'Meera', name2: 'Kabir');
    expect(
      inviteText(details, Uri.parse('https://meera-kabir.ovidsi.com')),
      'You are invited by Meera & Kabir.\n'
      'https://meera-kabir.ovidsi.com\n'
      'Opens in your browser. Nothing to install.',
    );
  });

  testWidgets('a picture from the server is fetched once and then read from the phone', (t) async {
    final folder = Directory.systemTemp.createTempSync('ovidsi');
    addTearDown(() => folder.deleteSync(recursive: true));
    t.binding.defaultBinaryMessenger.setMockMethodCallHandler(
      const MethodChannel('plugins.flutter.io/path_provider'),
      (call) async => folder.path,
    );
    final bytes = File('assets/blur/sacred_mandir_classic.webp').readAsBytesSync();
    var fetched = 0, broken = true;
    final url = Uri.parse('https://cdn.example.com/a/art-1');

    Future<ui.Image?> show() async {
      PaintingBinding.instance.imageCache
        ..clear()
        ..clearLiveImages();
      ui.Image? seen;
      await t.runAsync(
        () => http.runWithClient(
          () async {
            final stream = KeptImage(url).resolve(ImageConfiguration.empty);
            stream.addListener(ImageStreamListener((info, _) => seen = info.image, onError: (_, _) {}));
            await Future<void>.delayed(const Duration(milliseconds: 250));
          },
          () => MockClient((_) async {
            fetched++;
            return broken ? http.Response('no', 503) : http.Response.bytes(bytes, 200);
          }),
        ),
      );
      return seen;
    }

    expect(await show(), isNull);
    broken = false;
    expect((await show())?.width, 48, reason: 'a failure is not remembered');
    expect((await show())?.width, 48);
    expect(fetched, 2);
    // A damaged file is replaced.
    final kept = folder.listSync(recursive: true).whereType<File>().single..writeAsBytesSync([1, 2, 3]);
    expect((await show())?.width, 48);
    expect(fetched, 3);
    expect(kept.lengthSync(), bytes.length);
  });

  test('a picture that comes with the data needs no fetching', () {
    expect(KeptImage.of(Uri.parse('data:image/png;base64,AAAA')), isA<MemoryImage>());
  });
}
