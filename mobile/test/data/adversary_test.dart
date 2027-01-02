import 'dart:async';

import 'package:fake_async/fake_async.dart';
import 'package:firebase_auth/firebase_auth.dart' show FirebaseAuth;
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
// Comes with google_sign_in. Only a test stands in for the phone's part of it.
// ignore: depend_on_referenced_packages
import 'package:google_sign_in_platform_interface/google_sign_in_platform_interface.dart';
// The plugin has no other seam for a test.
// ignore: implementation_imports
import 'package:google_mobile_ads/src/ump/user_messaging_channel.dart';
// ignore: implementation_imports
import 'package:google_mobile_ads/src/ump/user_messaging_codec.dart';
import 'package:image/image.dart' as img;
import 'package:ovidsi/data/ads/admob_ads.dart';
import 'package:ovidsi/data/controllers/autosaver.dart';
import 'package:ovidsi/data/data.dart';
import 'package:ovidsi/data/demo/demo_backend.dart';
import 'package:ovidsi/data/firebase/firebase_auth_repository.dart';
import 'package:ovidsi/data/models/starting_details.dart';
import 'package:ovidsi/data/models/stored_time.dart';
import 'package:ovidsi/data/photos/photo_compressor.dart';

import 'support.dart';

/// The data layer when things cross: two saves on the way at once, a server that refuses, a screen that is left in
/// the middle, and documents nobody of us wrote.

/// Invitations stored the way Firestore stores them: a new one is created, a stored one is updated, and updating
/// one that is not there fails. Each save waits until the test lets its answer through.
class _Strict implements InvitationRepository {
  _Strict(this._inner);

  final InvitationRepository _inner;
  final stored = <String, Invitation>{};
  final saves = <({Invitation invitation, Completer<AppFailure?> answer})>[];

  static const _gone = AppFailure(FailureKind.notFound, 'This was not found.');

  @override
  Future<void> save(Invitation invitation) async {
    final answer = Completer<AppFailure?>();
    saves.add((invitation: invitation, answer: answer));
    final refused = await answer.future;
    if (refused != null) throw refused;
    if (invitation.isStored && !stored.containsKey(invitation.id)) throw _gone;
    stored[invitation.id] = invitation;
  }

  @override
  Future<Invitation?> find(String id) async => stored[id];
  @override
  String newId() => _inner.newId();
  @override
  Stream<List<Invitation>> watchAll({bool confirmed = false}) =>
      Stream.value(stored.values.toList());
  @override
  Future<void> delete(String id) async => stored.remove(id);
  @override
  Future<void> waitForSync() async {}
}

class _Phone implements Backend, UserBackend {
  _Phone(this._demo);

  final DemoBackend _demo;
  late final _user = _demo.forUser(DemoAuth.person);

  @override
  late final _Strict invitations = _Strict(_user.invitations);
  @override
  AuthRepository get auth => _demo.auth;
  @override
  TemplateRepository get templates => _demo.templates;
  @override
  ConfigRepository get config => _demo.config;
  @override
  AdsService get ads => _demo.ads;
  @override
  PhotoPicker get photoPicker => _demo.photoPicker;
  @override
  PhoneStore get phone => _demo.phone;
  @override
  UserBackend forUser(AuthUser user) => this;
  @override
  String get uid => _user.uid;
  @override
  AccountRepository get account => _user.account;
  @override
  ProfileRepository get profiles => _user.profiles;
  @override
  SiteRepository get sites => _user.sites;
  @override
  RsvpRepository get rsvps => _user.rsvps;
  @override
  PhotoRepository get photos => _user.photos;
  @override
  DeployRepository get deploys => _user.deploys;
}

/// A phone without Google Play services, or with a broken copy of them.
class _NoGoogle extends GoogleSignInPlatform {
  @override
  Future<void> init(InitParameters params) =>
      throw PlatformException(code: 'channel-error', message: 'no answer');

  @override
  dynamic noSuchMethod(Invocation invocation) =>
      throw PlatformException(code: 'channel-error', message: 'no answer');
}

class _SignedIn extends Fake implements FirebaseAuth {
  bool signedOut = false;

  @override
  Future<void> signOut() async => signedOut = true;
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  group('two saves that cross', () {
    test('both refused: typing the first value again is not called saved', () {
      fakeAsync((async) {
        final answers = <Completer<void>>[];
        final phases = <SavePhase>[];
        String? kept;
        final saver = Autosaver<String>(
          stored: 'server',
          keep: (value) async => kept = value,
          send: (_) {
            answers.add(Completer());
            return answers.last.future;
          },
          canSend: (_) => true,
          same: (a, b) => a == b,
          onStatus: (status) => phases.add(status.phase),
        )..add('A');
        unawaited(saver.flush());
        saver.add('B');
        unawaited(saver.flush());
        async.flushMicrotasks();
        expect(answers, hasLength(2));

        answers[0].completeError(AppFailure.dailyLimit);
        answers[1].completeError(AppFailure.dailyLimit);
        async.flushMicrotasks();
        expect(phases.last, SavePhase.failed);
        expect(kept, 'B');

        // The server still has 'server'. 'A' never arrived there.
        saver.add('A');
        async.elapse(const Duration(seconds: 2));
        expect(phases.last, isNot(SavePhase.saved));
        expect(kept, 'A', reason: 'what only this phone has stays on it');
        unawaited(saver.flush());
        async.flushMicrotasks();
        expect(answers, hasLength(3), reason: 'it is sent again');
      });
    });

    test(
      'the second arrives, the first is refused: what the server has is known',
      () {
        fakeAsync((async) {
          final answers = <Completer<void>>[];
          final phases = <SavePhase>[];
          final saver = Autosaver<String>(
            stored: 'server',
            keep: (_) async {},
            send: (_) {
              answers.add(Completer());
              return answers.last.future;
            },
            canSend: (_) => true,
            same: (a, b) => a == b,
            onStatus: (status) => phases.add(status.phase),
          )..add('A');
          unawaited(saver.flush());
          saver.add('B');
          unawaited(saver.flush());
          async.flushMicrotasks();
          answers[1].complete();
          answers[0].completeError(AppFailure.timeout);
          async.flushMicrotasks();
          expect(phases.last, SavePhase.saved);

          saver.add('B');
          async.elapse(const Duration(minutes: 1));
          expect(answers, hasLength(2), reason: 'the server has B already');
        });
      },
    );

    test('a new invitation whose first save is refused is still created by the next', () {
      fakeAsync((async) {
        final phone = _Phone(demoBackend(seeded: false));
        final container = containerFor(phone);
        container.listen(authUserProvider, (_, _) {});
        async.flushMicrotasks();

        late String id;
        unawaited(
          container
              .read(invitationActionsProvider)
              .createFrom(testCatalog.find('sacred_mandir_classic')!)
              .then((value) => id = value),
        );
        // In a test with its own clock the end of a stream is only noticed when a time limit runs out.
        async.elapse(const Duration(seconds: 7));
        final form = invitationEditorProvider(id);
        container.listen(form, (_, _) {});
        async.elapse(const Duration(seconds: 7));
        final editor = container.read(form.notifier);
        final saves = phone.invitations.saves;

        editor.change((d) => d.copyWith(name1: 'Meera', name2: 'Arjun'));
        unawaited(editor.saveNow());
        async.flushMicrotasks();
        editor.change((d) => d.copyWith(venueName: 'Lotus hall'));
        unawaited(editor.saveNow());
        async.flushMicrotasks();
        expect(saves, hasLength(2), reason: 'both are on their way');

        // The server refuses the first. The second then finds nothing to update, as in Firestore.
        saves[0].answer.complete(AppFailure.dailyLimit);
        saves[1].answer.complete(null);
        async.flushMicrotasks();
        expect(container.read(form).value!.save.phase, SavePhase.failed);
        expect(phone.invitations.stored, isEmpty);

        // The next day.
        unawaited(editor.saveNow());
        async.flushMicrotasks();
        expect(saves, hasLength(3));
        expect(
          saves[2].invitation.isStored,
          isFalse,
          reason: 'there is nothing to update: it must be created',
        );
        saves[2].answer.complete(null);
        async.flushMicrotasks();
        expect(phone.invitations.stored[id]!.details.venueName, 'Lotus hall');
        expect(container.read(form).value!.save.phase, SavePhase.saved);

        container.dispose();
        async.flushTimers();
      });
    });
  });

  group('publishing', () {
    bool isLive(DemoBackend demo, String id) =>
        demo.sites.value.any((site) => site.invitationId == id && site.isLive);

    test('an ad that was watched is not lost when the screen is left', () {
      fakeAsync((async) {
        // Google confirms the ad to the server a little later.
        final demo = demoBackend()..rewardDelay = 1;
        final container = containerFor(demo);
        container.listen(authUserProvider, (_, _) {});
        async.flushMicrotasks();
        const id = 'demo-birthday';
        final publish = deployProvider(id);
        final screen = container.listen(publish, (_, _) {});

        unawaited(container.read(publish.notifier).start());
        async.elapse(const Duration(seconds: 1));
        expect(container.read(publish), isA<DeployOffer>());
        unawaited(container.read(publish.notifier).watchAd());
        async.elapse(const Duration(seconds: 1));
        expect(container.read(publish), isA<DeployConfirming>());

        screen.close();
        async.elapse(const Duration(minutes: 1));
        expect(isLive(demo, id), isTrue, reason: 'the person did their part');

        container.dispose();
        async.flushTimers();
      });
    });

    test('a publish that failed after its ad can go on when the screen is '
        'opened again', () {
      fakeAsync((async) {
        final demo = demoBackend();
        final container = containerFor(demo);
        container.listen(authUserProvider, (_, _) {});
        async.flushMicrotasks();
        const id = 'demo-birthday';
        final publish = deployProvider(id);
        final screen = container.listen(publish, (_, _) {});

        unawaited(container.read(publish.notifier).start());
        async.elapse(const Duration(seconds: 1));
        demo.ads.outcome = AdOutcome.earned;
        demo.failNext = AppFailure.offline;
        unawaited(container.read(publish.notifier).watchAd());
        async.elapse(const Duration(seconds: 1));
        expect(container.read(publish), isA<DeployFailed>());

        screen.close();
        async.elapse(const Duration(minutes: 5));
        container.listen(publish, (_, _) {});
        async.elapse(const Duration(seconds: 1));
        expect(container.read(publish), isA<DeployFailed>());
        demo.ads.outcome = AdOutcome.dismissed;
        unawaited(container.read(publish.notifier).retry());
        async.elapse(const Duration(seconds: 1));
        expect(isLive(demo, id), isTrue, reason: 'no second ad was needed');

        container.dispose();
        async.flushTimers();
      });
    });

    test('what one person earned does not wait for the next', () {
      fakeAsync((async) {
        final demo = demoBackend();
        final container = containerFor(demo);
        container.listen(authUserProvider, (_, _) {});
        async.flushMicrotasks();
        final publish = deployProvider('demo-birthday');
        final screen = container.listen(publish, (_, _) {});

        unawaited(container.read(publish.notifier).start());
        async.elapse(const Duration(seconds: 1));
        demo.failNext = AppFailure.offline;
        unawaited(container.read(publish.notifier).watchAd());
        async.elapse(const Duration(seconds: 1));
        expect(container.read(publish), isA<DeployFailed>());

        unawaited(demo.auth.signOut());
        async.elapse(const Duration(seconds: 1));
        expect(container.read(publish), isA<DeployIdle>());
        screen.close();
        async.elapse(const Duration(seconds: 1));
        expect(container.read(publish.exists), isFalse);

        container.dispose();
        async.flushTimers();
      });
    });

    test('"not now" and a finished publish let the screen go', () {
      fakeAsync((async) {
        final demo = demoBackend();
        final container = containerFor(demo);
        container.listen(authUserProvider, (_, _) {});
        async.flushMicrotasks();
        const id = 'demo-birthday';
        final publish = deployProvider(id);

        var screen = container.listen(publish, (_, _) {});
        unawaited(container.read(publish.notifier).start());
        async.elapse(const Duration(seconds: 1));
        container.read(publish.notifier).cancel();
        screen.close();
        async.elapse(const Duration(seconds: 1));
        expect(container.read(publish.exists), isFalse);

        screen = container.listen(publish, (_, _) {});
        unawaited(container.read(publish.notifier).start());
        async.elapse(const Duration(seconds: 1));
        unawaited(container.read(publish.notifier).watchAd());
        async.elapse(const Duration(seconds: 1));
        expect(container.read(publish), isA<DeployLive>());
        screen.close();
        async.elapse(const Duration(seconds: 1));
        expect(container.read(publish.exists), isFalse);

        container.dispose();
        async.flushTimers();
      });
    });
  });

  group('documents nobody of us wrote', () {
    // Whatever a key may hold after a bug, another app or a hand in the console.
    final hostile = <Object?>[
      null,
      0,
      -1,
      7.5,
      double.nan,
      double.infinity,
      double.negativeInfinity,
      9007199254740993,
      true,
      false,
      '',
      '   ',
      'x' * 5000,
      '\u0000\u202Eevil\uFEFF',
      '\uD83D',
      '👨‍👩‍👧‍👦' * 40,
      'शादी का निमंत्रण',
      '2027-02-30',
      '0000-00-00',
      '24:00',
      '7 pm',
      'javascript:alert(1)',
      'https://user:secret@example.com/film',
      '../../etc/passwd',
      <Object?>[],
      <Object?>[null, 1, 'a', <Object?>[], <String, Object?>{}],
      <String, Object?>{},
      <Object?, Object?>{1: 2, null: null},
      <String, Object?>{'title': 5, 'date': <Object?>[], 'time': true},
      DateTime(2027),
    ];
    const keys = [
      'schema', 'occasion', 'hosts', 'name1', 'name2', 'hostSide', 'age', //
      'headline', 'family1', 'blessing', 'welcome', 'story', 'date', 'time',
      'tz', 'venueName', 'venueQuery', 'dressCode', 'nearby', 'film',
      'hashtag', 'contactName', 'contactPhone', 'photos', 'cover', 'language',
      'reveal', 'modules', 'events', 'extra', 'userId', 'templateId', 'slug',
      'paid', 'paidSource', 'createdAt', 'updatedAt', 'details', 'liveUrl',
      'invitationId', 'watermark', 'status', 'deployedAt', 'views',
      'guestName', 'attending', 'guestCount', 'message', 'displayName',
      'email', 'proActive', 'unlockedTemplateIds', 'emailUpdates',
      'glassAndroid', 'softWebViewHardware', 'brideName', 'groomName',
      'weddingDateLabel', 'weddingDateMillis', 'openingStyle', 'nearbyPlaces',
      'wardrobeGuide', 'showCountdown', 'id', 'name', 'subtitle', 'occasions',
      'style', 'tier', 'order', 'palette', 'fonts', 'art', 'nameBox', 'card',
      'ambient', 'defaults', 'sample', 'needs', 'extraFields', 'hides',
      'kind', 'layout', 'specVersion',
    ];

    void readAll(Map<String, Object?> document) {
      final details = Details.fromFirestore(document);
      expect(
        Details.fromFirestore(details.toFirestore()),
        details,
        reason: 'what is written back reads the same',
      );
      expect(details.normalized(), details);
      validateDetails(details, now: DateTime(2027));
      FieldPlan.forDetails(details);
      suggestSlug(details);
      details.displayNames;
      final invitation = Invitation.fromFirestore('one', document);
      invitation.toFirestore();
      final site = PublishedSite.fromFirestore(
        'a-slug',
        document,
        siteDomain: 'ovidsi.com',
      );
      site.isBehind(invitation);
      UserAccount.fromFirestore('uid', document);
      RsvpSummary.of([Rsvp.fromFirestore('r', document)]);
      AppConfig.fromFirestore(document);
      final template = TemplateSpec.fromMap(document);
      Catalog(templates: [template]).merge([template]).find(template.id);
      fillTemplate(template, details);
    }

    test('every key with every kind of value is read without a failure', () {
      for (final key in keys) {
        for (final value in hostile) {
          try {
            readAll({key: value});
            readAll({
              'schema': 2,
              'name1': 'Ananya',
              'brideName': 'Ananya',
              key: value,
            });
          } on Object catch (error, stack) {
            fail(
              '$key: ${'$value'.runes.take(40).length} chars of '
              '${value.runtimeType}: $error\n$stack',
            );
          }
        }
      }
    });

    test('lists and maps inside are as hostile as the values', () {
      for (final value in hostile) {
        try {
          readAll({
            'name1': 'Ananya',
            'photos': [value, value],
            'events': [
              value,
              {'title': value, 'date': value, 'time': value, 'venue': value},
            ],
            'modules': {'countdown': value, 'rsvp': value},
            'unlockedTemplateIds': [value],
            'softWebViewHardware': [value],
            'occasions': [value],
            'palette': {'ink': value, 'wash': value},
            'fonts': {'display': value, 'scale': value, 'upper': value},
            'nameBox': {'x': value, 'y': value, 'w': value, 'depth': value},
            'art': {
              'layers': [
                value,
                {'src': value, 'depth': value, 'anim': value},
              ],
            },
            'defaults': {
              'blessing': value,
              'events': [
                value,
                {'title': value, 'dayOffset': value, 'time': value},
              ],
            },
          });
        } on Object catch (error, stack) {
          fail('${value.runtimeType} $value: $error\n$stack');
        }
      }
    });
  });

  group('the day of the celebration', () {
    List<String> advice(String date, DateTime now, {String? timeZone}) => [
      for (final problem in validateDetails(
        Details(
          name1: 'A',
          name2: 'B',
          date: date,
          timeZone: timeZone ?? defaultTimeZone,
        ),
        now: now,
      ))
        problem.message,
    ];

    test(
      'is over when it is over in India, whatever the clock of the phone says',
      () {
        // Half past one at night on the 18th in India.
        final lateEvening = DateTime.utc(2027, 12, 17, 20);
        expect(advice('2027-12-17', lateEvening), ['This date has passed.']);
        expect(advice('2027-12-18', lateEvening), isEmpty);
        // A quarter past five in the morning of the 17th in India.
        final night = DateTime.utc(2027, 12, 16, 23, 45);
        expect(advice('2027-12-16', night), ['This date has passed.']);
        expect(advice('2027-12-17', night), isEmpty);
      },
    );

    test('elsewhere follows the day of the phone', () {
      final evening = DateTime.utc(2027, 12, 17, 20);
      expect(
        advice('2027-12-17', evening, timeZone: 'America/New_York'),
        isEmpty,
      );
    });

    test('is never blocked, and the last and first days of a year and of February are days', () {
      for (final date in [
        '2027-12-31',
        '2028-01-01',
        '2028-02-29',
        '2027-02-28',
      ]) {
        expect(isDate(date), isTrue, reason: date);
        expect(
          validateDetails(Details(name1: 'A', name2: 'B', date: date))
              .where((p) => p.blocks),
          isEmpty,
        );
      }
      expect(isDate('2027-02-29'), isFalse);
      expect(addDays('2027-12-31', 1), '2028-01-01');
      expect(addDays('2028-03-01', -1), '2028-02-29');
      expect(daysUntil('2028-03-01', now: DateTime.utc(2028, 2, 28, 12)), 2);
    });

    test('a stored moment is read as the same instant in every zone', () {
      final instant = DateTime.utc(2027, 3, 14, 18, 45);
      expect(storedTime(instant.millisecondsSinceEpoch)!.toUtc(), instant);
      expect(storedTime('2027-03-14T18:45:00Z')!.toUtc(), instant);
      expect(storedTime('2027-03-15T00:15:00+05:30')!.toUtc(), instant);
      // The old app stored midnight in India as a number: that day, not the one before.
      expect(
        indianDay(DateTime.utc(2026, 12, 17, 18, 30).millisecondsSinceEpoch),
        '2026-12-18',
      );
    });
  });

  group('consent for ads', () {
    final channel = MethodChannel(
      'test/consent',
      StandardMethodCodec(UserMessagingCodec()),
    );
    late int questions;
    late bool reachable;
    late bool agreed;

    setUp(() {
      questions = 0;
      UserMessagingChannel.instance = UserMessagingChannel(channel);
      // The ads themselves: there are none in a test.
      TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger
          .setMockMessageHandler(
            'plugins.flutter.io/google_mobile_ads',
            (_) async =>
                const StandardMethodCodec().encodeSuccessEnvelope(null),
          );
      TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger
          .setMockMethodCallHandler(channel, (call) async {
            switch (call.method) {
              case 'ConsentInformation#requestConsentInfoUpdate':
                questions++;
                if (!reachable) {
                  throw PlatformException(code: '2', message: 'no network');
                }
                return null;
              case 'ConsentInformation#canRequestAds':
                return reachable && agreed;
              default:
                return null;
            }
          });
    });

    test(
      'a question that got no answer is asked again with the next ad',
      () async {
        final ads = AdMobAds('ca-app-pub-3940256099942544/5224354917');
        reachable = false;
        agreed = true;
        // The app was started without a connection.
        await ads.gatherConsent();
        expect(await ads.load('n1'), isFalse);
        final before = questions;

        reachable = true;
        await ads.load('n2');
        expect(questions, before + 1, reason: 'not refused for good');
      },
    );

    test('a person who said no is not asked with every ad', () async {
      final ads = AdMobAds('ca-app-pub-3940256099942544/5224354917');
      reachable = true;
      agreed = false;
      await ads.gatherConsent();
      expect(await ads.load('n1'), isFalse);
      expect(await ads.load('n2'), isFalse);
      expect(questions, 1);
    });
  });

  test(
    'signing out works when Google cannot be reached on this phone',
    () async {
      GoogleSignInPlatform.instance = _NoGoogle();
      final firebase = _SignedIn();
      final auth = FirebaseAuthRepository(
        auth: firebase,
        googleWebClientId: 'web',
        googleIosClientId: 'ios',
      );
      await auth.signOut();
      expect(firebase.signedOut, isTrue);
      // And it can be tried again, for example after a second sign-in.
      firebase.signedOut = false;
      await auth.signOut();
      expect(firebase.signedOut, isTrue);
    },
  );

  group('settings', () {
    Env withApi(String apiBase, {String siteDomain = 'ovidsi.com'}) => Env(
      firebaseProjectId: 'p',
      firebaseSenderId: '1',
      firebaseAndroidApiKey: 'k',
      firebaseAndroidAppId: 'a',
      firestoreDatabaseId: '(default)',
      googleWebClientId: 'w',
      apiBase: apiBase,
      siteDomain: siteDomain,
      isRelease: true,
    );

    test('the server is an https address with a host', () {
      for (final good in ['https://ovidsi.com', 'https://ovidsi.com/']) {
        expect(withApi(good).problems(TargetPlatform.android), isEmpty);
      }
      for (final bad in [
        '',
        'https://',
        'https:///v1',
        'ovidsi.com',
        'http://ovidsi.com',
        ' https://ovidsi.com',
        'https://user:secret@ovidsi.com',
      ]) {
        expect(withApi(bad).problems(TargetPlatform.android), [
          'API_BASE',
        ], reason: '"$bad"');
      }
    });

    // Contract, section 8: these names belong to other services. A sign-in
    // token must never be sent there.
    test('the server is never one of the names that are passed through', () {
      for (final other in ['api', 'beta', 'cdn']) {
        expect(
          withApi('https://$other.ovidsi.com').problems(TargetPlatform.android),
          ['API_BASE'],
          reason: other,
        );
      }
      expect(
        withApi(
          'https://api.example.com',
          siteDomain: 'example.org',
        ).problems(TargetPlatform.android),
        isEmpty,
      );
    });

    test('demo data never reaches a release, whatever else is set', () {
      const release = Env(
        firebaseProjectId: 'p',
        apiBase: 'https://ovidsi.com',
        demoRequested: true,
        isRelease: true,
      );
      expect(release.demo, isFalse);
      expect(release.problems(TargetPlatform.android), ['DEMO']);
      expect(release.problems(TargetPlatform.iOS), ['DEMO']);
    });
  });

  test('a picture file without a picture in it is refused in words', () async {
    final png = img.encodePng(img.Image(width: 64, height: 48));
    for (final bytes in [
      // Only the header, which says how large the picture would be.
      png.sublist(0, 8 + 25),
      // The header and the end, with nothing between them.
      Uint8List.fromList([...png.take(8 + 25), ...png.skip(png.length - 12)]),
      png.sublist(0, png.length ~/ 2),
      // A damaged name of the header: read as a picture of no size at all.
      Uint8List.fromList(png)..[12] = 143,
    ]) {
      await expectLater(
        preparePhoto(bytes),
        throwsA(
          isA<AppFailure>().having(
            (f) => f.kind,
            'kind',
            FailureKind.photoUnreadable,
          ),
        ),
      );
    }
  });
}
