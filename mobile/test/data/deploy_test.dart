import 'dart:async';

import 'package:fake_async/fake_async.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:ovidsi/data/data.dart';
import 'package:ovidsi/data/demo/demo_backend.dart';

import 'support.dart';

/// The demo person with a server that answers from a script.
class _Scripted implements Backend, UserBackend, DeployRepository {
  _Scripted(this._demo);

  final DemoBackend _demo;
  late final _user = _demo.forUser(DemoAuth.person);

  var needsAd = true;
  AppFailure? refuseIntent;

  /// Answers to deploy, in turn: a page, null for "waiting", or a failure.
  final answers = <Object?>[];
  final calls = <({bool watched, bool unavailable})>[];
  final rewarded = StreamController<bool>.broadcast();
  Future<void> Function() sync = () async {};
  int intents = 0;

  @override
  Future<DeployIntent> createIntent(String invitationId) async {
    intents++;
    if (refuseIntent case final failure?) throw failure;
    return DeployIntent(
      id: 'n$intents',
      needsAd: needsAd,
      watermark: needsAd,
      slug: 'ananya-rohan',
    );
  }

  @override
  Future<PublishedPage?> deploy(
    String intentId, {
    bool adWatched = false,
    bool adUnavailable = false,
  }) async {
    calls.add((watched: adWatched, unavailable: adUnavailable));
    final answer = answers.isEmpty ? page : answers.removeAt(0);
    if (answer is AppFailure) throw answer;
    return answer as PublishedPage?;
  }

  static const page = PublishedPage(
    slug: 'ananya-rohan',
    url: 'https://ananya-rohan.ovidsi.com',
    watermark: true,
  );

  @override
  Stream<bool> watchRewarded(String intentId) => rewarded.stream;

  @override
  AuthRepository get auth => _demo.auth;
  @override
  TemplateRepository get templates => _demo.templates;
  @override
  ConfigRepository get config => _demo.config;
  @override
  DemoAds get ads => _demo.ads;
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
  late final InvitationRepository invitations = _Synced(
    _user.invitations,
    () => sync(),
  );
  @override
  SiteRepository get sites => _user.sites;
  @override
  RsvpRepository get rsvps => _user.rsvps;
  @override
  PhotoRepository get photos => _user.photos;
  @override
  DeployRepository get deploys => this;
}

class _Synced implements InvitationRepository {
  _Synced(this._inner, this._sync);

  final InvitationRepository _inner;
  final Future<void> Function() _sync;

  @override
  Future<void> waitForSync() => _sync();
  @override
  String newId() => _inner.newId();
  @override
  Stream<List<Invitation>> watchAll({bool confirmed = false}) =>
      _inner.watchAll();
  @override
  Future<Invitation?> find(String id) => _inner.find(id);
  @override
  Future<void> save(Invitation invitation) => _inner.save(invitation);
  @override
  Future<void> delete(String id) => _inner.delete(id);
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  void scenario(
    String name,
    void Function(
      FakeAsync async,
      _Scripted server,
      DeployController controller,
      List<DeployState> states,
    )
    body, {
    AdOutcome ad = AdOutcome.earned,
  }) => test(name, () {
    fakeAsync((async) {
      final server = _Scripted(demoBackend(adOutcome: ad));
      final container = ProviderContainer(
        retry: noRetry,
        overrides: [backendProvider.overrideWithValue(server)],
      );
      container.listen(authUserProvider, (_, _) {});
      async.flushMicrotasks();
      final provider = deployProvider('demo-wedding');
      final states = <DeployState>[];
      container.listen(provider, (_, state) => states.add(state));
      body(async, server, container.read(provider.notifier), states);
      container.dispose();
      async.flushTimers();
    });
  });

  void run(FakeAsync async, Future<void> action) {
    unawaited(action);
    async.elapse(const Duration(milliseconds: 10));
  }

  List<Type> types(List<DeployState> states) => [
    for (final state in states) state.runtimeType,
  ];

  AppFailure failureOf(List<DeployState> states) =>
      (states.last as DeployFailed).failure;

  scenario('pro goes live without an ad', (async, server, controller, states) {
    server.needsAd = false;
    run(async, controller.start());
    expect(types(states), [DeployChecking, DeployPublishing, DeployLive]);
    expect(server.calls.single, (watched: false, unavailable: false));
  });

  scenario('free goes live after one ad', (async, server, controller, states) {
    run(async, controller.start());
    expect(types(states), [DeployChecking, DeployOffer]);
    expect(server.calls, isEmpty, reason: 'nothing without a yes');
    run(async, controller.watchAd());
    expect(types(states.skip(2).toList()), [
      DeployAd,
      DeployPublishing,
      DeployLive,
    ]);
    expect(server.calls.single, (watched: true, unavailable: false));
  });

  scenario('"not now" leaves everything as it was', (async, server, c, states) {
    run(async, c.start());
    c.cancel();
    run(async, c.watchAd());
    expect(states.last, isA<DeployIdle>());
    expect(server.calls, isEmpty);
  });

  scenario('an ad closed early can be watched again', ad: AdOutcome.dismissed, (
    async,
    server,
    controller,
    states,
  ) {
    run(async, controller.start());
    run(async, controller.watchAd());
    expect((states.last as DeployOffer).closedEarly, isTrue);
    expect(server.calls, isEmpty);
    server.ads.outcome = AdOutcome.earned;
    run(async, controller.watchAd());
    expect(states.last, isA<DeployLive>());
  });

  scenario(
    'without an ad the page still goes live',
    ad: AdOutcome.unavailable,
    (async, server, controller, states) {
      run(async, controller.start());
      run(async, controller.watchAd());
      expect(states.last, isA<DeployLive>());
      expect(server.calls.single, (watched: false, unavailable: true));
    },
  );

  scenario('the daily limit has its own words', ad: AdOutcome.unavailable, (
    async,
    server,
    controller,
    states,
  ) {
    server.answers.add(AppFailure.fromApi(429, 'ad_limit', ''));
    run(async, controller.start());
    run(async, controller.watchAd());
    expect(failureOf(states).kind, FailureKind.adLimit);
    expect(failureOf(states).canRetry, isFalse);
  });

  scenario('waits for the reward and asks again', (async, server, c, states) {
    server.answers.addAll([null, null]);
    run(async, c.start());
    run(async, c.watchAd());
    expect(states.last, isA<DeployConfirming>());
    async.elapse(DeployController.confirmWaits[0]);
    expect(server.calls, hasLength(2));
    async.elapse(DeployController.confirmWaits[1]);
    expect(states.last, isA<DeployLive>());
  });

  scenario('a confirmed ad ends the wait early', (async, server, c, states) {
    server.answers.addAll([null, null, null, null]);
    run(async, c.start());
    run(async, c.watchAd());
    async.elapse(const Duration(seconds: 13));
    expect(server.calls, hasLength(3));
    server.answers.clear();
    server.rewarded.add(true);
    async.elapse(const Duration(milliseconds: 1100));
    expect(states.last, isA<DeployLive>());
  });

  scenario('a reward that never comes ends in words', (async, server, c, s) {
    server.answers.addAll(List.filled(20, null));
    run(async, c.start());
    run(async, c.watchAd());
    async.elapse(const Duration(minutes: 2));
    expect(failureOf(s).kind, FailureKind.adUnconfirmed);
    expect(server.calls, hasLength(DeployController.confirmWaits.length + 1));
    server.answers.clear();
    run(async, c.retry());
    expect(s.last, isA<DeployLive>());
    expect(server.intents, 1, reason: 'no second ad');
  });

  scenario('a lost answer does not cost another ad', (async, server, c, s) {
    server.answers.add(AppFailure.timeout);
    run(async, c.start());
    run(async, c.watchAd());
    expect(failureOf(s).kind, FailureKind.timeout);
    run(async, c.retry());
    expect(s.last, isA<DeployLive>());
    expect(server.calls, [
      (watched: true, unavailable: false),
      (watched: true, unavailable: false),
    ]);
  });

  for (final (status, code, kind) in [
    (409, 'slug_taken', FailureKind.slugTaken),
    (403, 'pro_required', FailureKind.proRequired),
    (422, 'invalid_details', FailureKind.detailsInvalid),
  ]) {
    scenario('$code is found before any ad', (async, server, c, states) {
      server.refuseIntent = AppFailure.fromApi(status, code, '');
      run(async, c.start());
      expect(failureOf(states).kind, kind);
      server.refuseIntent = null;
      run(async, c.retry());
      expect(states.last, isA<DeployOffer>(), reason: 'starts again');
    });
  }

  scenario('an expired publish starts again', (async, server, c, states) {
    server.answers.add(AppFailure.fromApi(410, 'intent_expired', ''));
    run(async, c.start());
    run(async, c.watchAd());
    expect(failureOf(states).kind, FailureKind.expired);
    run(async, c.retry());
    expect(states.last, isA<DeployOffer>());
    expect(server.intents, 2);
  });

  for (final failure in [AppFailure.offline, AppFailure.dailyLimit]) {
    scenario('${failure.kind.name} is said before the server is asked', (
      async,
      server,
      c,
      states,
    ) {
      server.sync = () async => throw failure;
      run(async, c.start());
      expect(failureOf(states), failure);
      expect(server.intents, 0);
    });
  }

  scenario('the daily limit at the last step does not cost another ad', (
    async,
    server,
    c,
    states,
  ) {
    server.answers.add(AppFailure.fromApi(503, 'daily_limit', ''));
    run(async, c.start());
    run(async, c.watchAd());
    expect(failureOf(states), AppFailure.dailyLimit);
    run(async, c.retry());
    expect(states.last, isA<DeployLive>());
    expect(server.calls.last, (watched: true, unavailable: false));
    expect(server.intents, 1);
  });

  scenario('an answer after leaving is dropped', (async, server, c, states) {
    final sync = Completer<void>();
    server.sync = () => sync.future;
    run(async, c.start());
    c.cancel();
    sync.complete();
    async.elapse(const Duration(seconds: 1));
    expect(states.last, isA<DeployIdle>());
  });

  scenario('a second tap does nothing', (async, server, c, states) {
    unawaited(c.start());
    run(async, c.start());
    expect(server.intents, 1);
  });

  test('a new invitation is stored before it is published', () async {
    final backend = demoBackend(pro: true);
    final container = containerFor(backend);
    await settle(container);
    final id = await container
        .read(invitationActionsProvider)
        .createFrom(testCatalog.find('velvet')!);
    container
      ..listen(invitationEditorProvider(id), (_, _) {})
      ..listen(deployProvider(id), (_, _) {});
    await container.read(invitationEditorProvider(id).future);
    container.read(invitationEditorProvider(id).notifier).setSlug('our-day');
    await container.read(deployProvider(id).notifier).start();
    final live = container.read(deployProvider(id)) as DeployLive;
    expect(live.page.url, 'https://our-day.ovidsi.com');
    expect(live.page.watermark, isFalse);
    expect(backend.invitations.value.first.id, id);
    await pumpEventQueue();
    expect(container.read(liveSiteProvider(id))!.slug, 'our-day');
  });
}
