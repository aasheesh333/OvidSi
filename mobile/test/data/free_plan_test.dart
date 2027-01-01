import 'dart:async';
import 'dart:convert';

import 'package:cloud_firestore/cloud_firestore.dart';
import 'package:fake_async/fake_async.dart';
import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:ovidsi/data/api/api_client.dart';
import 'package:ovidsi/data/data.dart';
import 'package:ovidsi/data/demo/demo_backend.dart';
import 'package:ovidsi/data/firebase/firebase_auth_repository.dart';
import 'package:ovidsi/data/firebase/firebase_backend.dart';
import 'package:ovidsi/data/firebase/firestore_reader.dart';
import 'package:ovidsi/data/firebase/firestore_repositories.dart';
import 'package:ovidsi/data/repositories/bundled_catalog.dart';
import 'package:ovidsi/data/repositories/phone_store.dart';

import 'fake_firestore.dart' hide Json;
import 'support.dart';

const _uid = 'demo-person';
const _mine = 'users/$_uid';

class _Auth extends Fake implements FirebaseAuthRepository {
  @override
  AuthUser? get current => DemoAuth.person;
  @override
  Stream<AuthUser?> watch() => Stream.value(DemoAuth.person);
}

class _Bundled extends Fake implements BundledCatalog {
  @override
  Future<Catalog> load() async => testCatalog;
}

/// The real repositories on a counting Firestore and a scripted Worker.
class _Phone implements Backend, UserBackend {
  _Phone(this.db, {PhoneStore? phone}) : phone = phone ?? MemoryPhoneStore();

  final FakeFirestore db;
  @override
  final PhoneStore phone;
  final calls = <String>[];
  Map<String, Object?> added = {'version': '1', 'templates': <Object>[]};

  late final _api = ApiClient(
    base: Uri.parse('https://ovidsi.example'),
    client: MockClient((request) async {
      calls.add('${request.method} ${request.url.path}');
      if (db.line == Line.offline) throw http.ClientException('no route');
      return http.Response(jsonEncode(added), 200);
    }),
    idToken: ({refresh = false}) async => 'token',
  );
  late final _reader = FirestoreReader.of(db, _uid);
  final _demo = demoBackend(seeded: false);

  @override
  final _Auth auth = _Auth();
  @override
  late final TemplateRepository templates = FirestoreTemplateRepository(
    db,
    _api,
    phone,
    _Bundled(),
  );
  @override
  late final ConfigRepository config = FirestoreConfigRepository(db);
  @override
  AdsService get ads => _demo.ads;
  @override
  PhotoPicker get photoPicker => _demo.photoPicker;
  @override
  UserBackend forUser(AuthUser user) => this;
  @override
  String get uid => _uid;
  @override
  late final AccountRepository account = FirestoreAccountRepository(
    db,
    _reader,
    DemoAuth.person,
    auth,
    _api,
    phone,
  );
  @override
  late final ProfileRepository profiles = FirestoreProfileRepository(
    db,
    _reader,
    _uid,
  );
  @override
  late final InvitationRepository invitations = FirestoreInvitationRepository(
    db,
    _reader,
    _uid,
  );
  @override
  late final SiteRepository sites = FirestoreSiteRepository(
    db,
    _reader,
    _uid,
    _api,
    'ovidsi.com',
  );
  @override
  late final RsvpRepository rsvps = FirestoreRsvpRepository(db, _reader, _uid);
  @override
  late final PhotoRepository photos = ApiPhotoRepository(_api);
  @override
  late final DeployRepository deploys = FirestoreDeployRepository(db, _api);
}

final _wedding = Details(
  name1: 'Ananya',
  name2: 'Rohan',
  family1: 'Sunita and Rajesh Sharma',
  venueName: 'Surya Garden',
  date: '2027-03-14',
);

/// An account with two invitations, one page, two profiles and [replies].
FakeFirestore _server({int templates = 0, int replies = 0}) {
  final db = FakeFirestore();
  final at = Timestamp.fromDate(db.now);
  db
    ..put(_mine, {'userId': _uid, 'proActive': false, 'createdAt': at})
    ..put('config/app', {'glassAndroid': 'full'})
    ..put('published_sites/ananya-rohan', {
      'userId': _uid,
      'invitationId': 'one',
      'templateId': 'sacred_mandir_classic',
      'status': 'live',
      'details': _wedding.toFirestore(),
      'deployedAt': at,
    })
    ..put('$_mine/profile/wedding', _wedding.toFirestore())
    ..put(
      '$_mine/profile/birthday',
      Details(occasion: Occasion.birthday, name1: 'Aarav').toFirestore(),
    );
  for (final id in ['one', 'two']) {
    db.put('$_mine/invitations/$id', {
      ..._wedding.toFirestore(),
      'userId': _uid,
      'templateId': 'sacred_mandir_classic',
      'slug': id == 'one' ? 'ananya-rohan' : 'our-day',
      'updatedAt': at,
    });
  }
  for (var i = 0; i < templates; i++) {
    db.put('templates/t$i', {...templateJson('t$i'), 'status': 'live'});
  }
  for (var i = 0; i < replies; i++) {
    _reply(db, i);
  }
  return db;
}

void _reply(FakeFirestore db, int number) =>
    db.put('$_mine/invitations/one/rsvps/r$number', {
      'userId': _uid,
      'guestName': 'Guest $number',
      'attending': true,
      'guestCount': 2,
      'message': '',
      'createdAt': Timestamp.fromMillisecondsSinceEpoch(
        db.now.millisecondsSinceEpoch + number,
      ),
    });

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  void phone(
    String name,
    void Function(FakeAsync async, _Phone phone, ProviderContainer container)
    body, {
    int templates = 0,
    int replies = 0,
  }) => test(name, () {
    fakeAsync((async) {
      final it = _Phone(_server(templates: templates, replies: replies));
      final container = containerFor(it);
      container.listen(authUserProvider, (_, _) {});
      async.flushMicrotasks();
      it.db.reads = 0;
      body(async, it, container);
      container.dispose();
      async.flushTimers();
    });
  });

  /// What the home screen watches.
  List<ProviderSubscription<Object?>> openHome(ProviderContainer container) => [
    container.listen(catalogProvider, (_, _) {}),
    container.listen(configProvider, (_, _) {}),
    container.listen(accountProvider, (_, _) {}),
    container.listen(invitationsProvider, (_, _) {}),
    container.listen(sitesProvider, (_, _) {}),
  ];

  group('reads', () {
    for (final templates in [0, 200]) {
      phone(
        'starting the app with $templates templates on the server',
        templates: templates,
        (async, phone, container) {
          phone.added = {
            'version': '7',
            'templates': [templateJson('kitty_nights')],
          };
          openHome(container);
          async.elapse(const Duration(seconds: 1));
          // Account 1, settings 1, invitations 2, page 1.
          expect(phone.db.reads, 5);
          expect(phone.calls, ['GET /v1/catalog']);
          expect(container.read(invitationsProvider).value, hasLength(2));
          final catalog = container.read(catalogProvider).value!;
          expect(catalog.find('kitty_nights'), isNotNull);
          expect(catalog.find('velvet'), isNotNull);
        },
      );
    }

    phone('nothing stays open once the screens are gone', (
      async,
      phone,
      container,
    ) {
      final screens = openHome(container);
      async.elapse(const Duration(seconds: 1));
      expect(phone.db.open, 3);
      for (final screen in screens) {
        screen.close();
      }
      async.elapse(const Duration(seconds: 11));
      expect(phone.db.open, 0);

      // The list is still there, and coming back soon costs what has changed.
      phone.db
        ..reads = 0
        ..put('published_sites/ananya-rohan', {
          ...phone.db.server['published_sites/ananya-rohan']!,
          'views': 12,
        });
      expect(phone.db.reads, 0);
      expect(container.read(invitationsProvider).value, hasLength(2));
      phone.db.now = phone.db.now.add(const Duration(minutes: 20));
      openHome(container);
      async.elapse(const Duration(seconds: 1));
      expect(phone.db.reads, 1);
      expect(container.read(sitesProvider).value!.single.views, 12);
    });

    phone('switching tabs does not open everything again', (
      async,
      phone,
      container,
    ) {
      for (var i = 0; i < 5; i++) {
        final screens = openHome(container);
        async.elapse(const Duration(seconds: 3));
        for (final screen in screens) {
          screen.close();
        }
        async.elapse(const Duration(seconds: 3));
      }
      expect(phone.db.reads, 5);
      expect(phone.calls, hasLength(1));
    });

    phone('nothing stays open in the background', (async, phone, container) {
      openHome(container);
      async.elapse(const Duration(seconds: 1));
      final binding = TestWidgetsFlutterBinding.instance;
      for (final state in [
        AppLifecycleState.inactive,
        AppLifecycleState.hidden,
        AppLifecycleState.paused,
      ]) {
        binding.handleAppLifecycleStateChanged(state);
      }
      async.flushMicrotasks();
      expect(phone.db.open, 0);
      for (final state in [
        AppLifecycleState.hidden,
        AppLifecycleState.inactive,
        AppLifecycleState.resumed,
      ]) {
        binding.handleAppLifecycleStateChanged(state);
      }
      async.elapse(const Duration(seconds: 1));
      expect(phone.db.open, 3);
      expect(phone.db.reads, 5);
    });

    phone('each reply is read once', replies: 100, (async, phone, container) {
      final db = phone.db;
      List<Rsvp> open() {
        final screen = container.listen(rsvpsProvider('one'), (_, _) {});
        async.elapse(const Duration(seconds: 1));
        final list = screen.read().value!;
        screen.close();
        async.elapse(const Duration(seconds: 11));
        db.now = db.now.add(const Duration(hours: 5));
        return list;
      }

      expect(open(), hasLength(100));
      expect(db.reads, 100);

      db.reads = 0;
      expect(open(), hasLength(100));
      expect(db.reads, 2, reason: 'one empty answer and one count');

      db.reads = 0;
      for (var number = 100; number < 103; number++) {
        _reply(db, number);
      }
      final list = open();
      expect(list, hasLength(103));
      expect(list.first.guestName, 'Guest 102');
      expect(db.reads, 4);

      // A guest changed an answer: the Worker writes it again, with a new time.
      db.reads = 0;
      db.put('$_mine/invitations/one/rsvps/r4', {
        ...db.server['$_mine/invitations/one/rsvps/r4']!,
        'attending': false,
        'createdAt': Timestamp.fromDate(db.now),
      });
      expect(RsvpSummary.of(open()).declined, 1);
      expect(db.reads, 2);

      // Removed on the website: the count does not fit, so all are read.
      db
        ..reads = 0
        ..put('$_mine/invitations/one/rsvps/r7', null);
      expect(open(), hasLength(102));
      expect(db.reads, 104);
    });

    phone('a reply removed here is gone at once', replies: 3, (
      async,
      phone,
      container,
    ) {
      for (var visit = 0; visit < 2; visit++) {
        final screen = container.listen(rsvpsProvider('one'), (_, _) {});
        async.elapse(const Duration(seconds: 1));
        unawaited(phone.rsvps.delete('one', 'r$visit'));
        async.elapse(const Duration(seconds: 1));
        expect(screen.read().value, hasLength(2 - visit));
        screen.close();
        async.elapse(const Duration(seconds: 11));
      }
    });

    phone('a first sign-in creates the account with one read', (
      async,
      phone,
      container,
    ) {
      phone.db
        ..put(_mine, null)
        ..reads = 0
        ..writes = 0;
      container.listen(accountProvider, (_, _) {});
      async.elapse(const Duration(seconds: 1));
      expect(phone.db.server[_mine]!['displayName'], 'Ananya Sharma');
      expect(phone.db.writes, 1);
      expect(phone.db.reads, 2, reason: 'the question, and the new document');
      expect(container.read(accountProvider).value!.email, isNotEmpty);
    });
  });

  // The first invitation of an occasion, typed letter by letter in six minutes
  // with one break, then looked at and left.
  phone('filling in a whole invitation', (async, phone, container) {
    openHome(container);
    late String id;
    unawaited(
      container
          .read(invitationActionsProvider)
          .createFrom(testCatalog.find('night')!)
          .then((value) => id = value),
    );
    async.elapse(const Duration(seconds: 1));
    final editor = invitationEditorProvider(id);
    final screen = container.listen(editor, (_, _) {});
    async.elapse(const Duration(seconds: 1));
    phone.db
      ..reads = 0
      ..writes = 0;
    final form = container.read(editor.notifier);
    for (var field = 0; field < 31; field++) {
      for (var letter = 1; letter <= 18; letter++) {
        form.change(
          (d) => d.copyWith(venueName: 'Hall $field ${'a' * letter}'),
        );
        async.elapse(const Duration(milliseconds: 250));
      }
      async.elapse(Duration(seconds: field == 15 ? 60 : 5));
    }
    unawaited(form.saveNow());
    async.elapse(const Duration(seconds: 30));
    screen.close();
    async.elapse(const Duration(seconds: 30));
    expect(
      phone.db.server['$_mine/invitations/$id']!['venueName'],
      'Hall 30 ${'a' * 18}',
    );
    expect(phone.db.server, contains('$_mine/profile/sangeet'));
    expect(phone.db.writes, 3, reason: 'twice itself, once the profile');
    expect(phone.db.reads, lessThanOrEqualTo(4));
    expect(phone.calls, hasLength(1), reason: 'only the list of designs');
  });

  phone('a deleted account does not come back', (async, phone, container) {
    container.listen(accountProvider, (_, _) {});
    async.elapse(const Duration(seconds: 1));
    phone.db
      ..writes = 0
      ..put(_mine, null);
    async.elapse(const Duration(seconds: 5));
    expect(phone.db.server.containsKey(_mine), isFalse);
    expect(phone.db.writes, 0);
  });

  group('the list of designs', () {
    test('is kept for the next start and asked for again later', () async {
      final store = MemoryPhoneStore();
      final db = FakeFirestore();
      Future<List<int>> start(_Phone phone) => phone.templates
          .watch()
          .map((catalog) => catalog.templates.length)
          .toList();

      final first = _Phone(db, phone: store)
        ..added = {
          'version': '1',
          'templates': [templateJson('new_one'), 'nonsense'],
        };
      expect(await start(first), [4, 5]);
      final again = _Phone(db, phone: store);
      expect(await start(again), [5], reason: 'what the phone has is fresh');
      expect(again.calls, isEmpty);

      final json = jsonDecode(store.texts['catalog']!) as Map<String, Object?>;
      json['at'] = (json['at']! as int) - 3600 * 1000;
      store.texts['catalog'] = jsonEncode(json);
      final later = _Phone(db, phone: store)
        ..added = {'version': '2', 'templates': <Object>[]};
      expect(await start(later), [5, 4]);

      store.texts['catalog'] = '{"at": 1, "ans';
      db.line = Line.offline;
      expect(await start(_Phone(db, phone: store)), [4]);
      expect(db.reads, 0);
    });

    phone('a design with its own page is read in full for the preview', (
      async,
      phone,
      container,
    ) {
      final custom = {...templateJson('kitty_nights'), 'kind': 'custom'};
      phone
        ..added = {
          'version': '1',
          'templates': [custom],
        }
        ..db.put('templates/kitty_nights', {
          ...custom,
          'layout': {'html': '<p>{{name1}}</p>', 'css': ''},
          'status': 'live',
        });
      container
        ..listen(catalogProvider, (_, _) {})
        ..listen(previewTemplateProvider('kitty_nights'), (_, _) {})
        ..listen(previewTemplateProvider('velvet'), (_, _) {});
      async.elapse(const Duration(seconds: 1));
      final design = container.read(previewTemplateProvider('kitty_nights'));
      expect(design.value!.json['layout'], isNotNull);
      expect(
        container.read(previewTemplateProvider('velvet')).value,
        isNotNull,
      );
      expect(phone.db.reads, 1);
    });
  });

  group('the daily limit', () {
    for (final (line, kind) in [
      (Line.full, FailureKind.dailyLimit),
      (Line.offline, FailureKind.offline),
    ]) {
      phone('${line.name}: a new phone does not show an empty account', (
        async,
        phone,
        container,
      ) {
        phone.db.line = line;
        openHome(container);
        async.elapse(const Duration(seconds: 1));
        expect(container.read(invitationsProvider).isLoading, isTrue);
        async.elapse(const Duration(seconds: 20));
        for (final failed in [
          container.read(invitationsProvider).error,
          container.read(sitesProvider).error,
          container.read(accountProvider).error,
        ]) {
          expect((failed! as AppFailure).kind, kind);
        }
        expect(container.read(catalogProvider).value, isNotNull);

        phone.db.recover();
        async.elapse(const Duration(seconds: 1));
        expect(container.read(invitationsProvider).value, hasLength(2));
        expect(container.read(invitationsProvider).hasError, isFalse);
      });
    }

    phone('a phone that has the lists goes on showing them', (
      async,
      phone,
      container,
    ) {
      final screens = openHome(container);
      async.elapse(const Duration(seconds: 1));
      for (final screen in screens) {
        screen.close();
      }
      async.elapse(const Duration(seconds: 11));
      phone.db.line = Line.full;
      openHome(container);
      async.elapse(const Duration(seconds: 30));
      expect(container.read(invitationsProvider).value, hasLength(2));
      expect(container.read(invitationsProvider).hasError, isFalse);
    });

    phone('the filled-in form of an occasion is never replaced', (
      async,
      phone,
      container,
    ) {
      phone.db.line = Line.full;
      container.listen(catalogProvider, (_, _) {});
      // The form itself says why it does not open.
      final form = profileEditorProvider(Occasion.wedding);
      container.listen(form, (_, _) {});
      async.elapse(const Duration(seconds: 10));
      expect(
        (container.read(form).error! as AppFailure).kind,
        FailureKind.dailyLimit,
      );

      // A design still opens, and what is typed goes nowhere near the form.
      late String id;
      unawaited(
        container
            .read(invitationActionsProvider)
            .createFrom(testCatalog.find('sacred_mandir_classic')!)
            .then((value) => id = value),
      );
      async.elapse(const Duration(seconds: 7));
      final editor = invitationEditorProvider(id);
      final studio = container.listen(editor, (_, _) {});
      async.elapse(const Duration(seconds: 1));
      container
          .read(editor.notifier)
          .change((d) => d.copyWith(name1: 'Meera', name2: 'Arjun'));
      async.elapse(const Duration(seconds: 40));
      expect(
        container.read(editor).value!.save,
        const SaveStatus(SavePhase.savedOffline),
      );
      studio.close();
      async.elapse(const Duration(seconds: 11));

      phone.db.recover();
      async.elapse(const Duration(seconds: 1));
      expect(phone.db.server['$_mine/profile/wedding'], _wedding.toFirestore());
      expect(phone.db.server['$_mine/invitations/$id']!['name1'], 'Meera');
    });

    phone('publishing says so, and the invitation stays', (
      async,
      phone,
      container,
    ) {
      openHome(container);
      final editor = invitationEditorProvider('two');
      container
        ..listen(editor, (_, _) {})
        ..listen(deployProvider('two'), (_, _) {});
      async.elapse(const Duration(seconds: 1));
      phone
        ..db.line = Line.full
        ..calls.clear();
      container
          .read(editor.notifier)
          .change((d) => d.copyWith(venueName: 'Lotus hall'));
      unawaited(container.read(deployProvider('two').notifier).start());
      async.elapse(const Duration(seconds: 30));
      final failed = container.read(deployProvider('two')) as DeployFailed;
      expect(failed.failure, AppFailure.dailyLimit);
      expect(failed.failure.message, contains('safe on this phone'));
      expect(phone.calls, isEmpty, reason: 'nothing was asked to go live');
      expect(
        container.read(invitationProvider('two'))!.details.venueName,
        'Lotus hall',
      );
      expect(
        phone.db.server['$_mine/invitations/two']!['venueName'],
        'Surya Garden',
      );
    });
  });
}
