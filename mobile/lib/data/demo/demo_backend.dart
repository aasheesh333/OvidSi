import 'dart:async';
import 'dart:convert';

import 'package:flutter/foundation.dart';

import '../failure.dart';
import '../models/app_config.dart';
import '../models/catalog.dart';
import '../models/dates.dart';
import '../models/details.dart';
import '../models/invitation.dart';
import '../models/published_site.dart';
import '../models/registry.dart';
import '../models/rsvp.dart';
import '../models/template.dart';
import '../models/user_account.dart';
import '../models/vocabulary.dart';
import '../repositories/auth_repository.dart';
import '../repositories/backend.dart';
import '../repositories/bundled_catalog.dart';
import '../repositories/phone_store.dart';
import '../repositories/user_backend.dart';
import 'demo_user.dart';
import 'live_value.dart';

/// Everything in memory, for `--dart-define=DEMO=true`, tests and screenshots.
/// People and places are fictional. Nothing leaves the phone.
class DemoBackend implements Backend {
  DemoBackend({
    bool signedIn = true,
    bool pro = false,
    bool seeded = true,
    AdOutcome adOutcome = AdOutcome.earned,
    Catalog? catalog,
    DateTime? now,
    this.pause = const Duration(milliseconds: 500),
  }) : now = now ?? DateTime.now(),
       auth = DemoAuth(signedIn: signedIn, pause: pause),
       templates = DemoTemplates(catalog),
       ads = DemoAds(adOutcome, pause) {
    account = LiveValue(
      UserAccount(
        uid: DemoAuth.person.uid,
        displayName: DemoAuth.person.displayName,
        email: DemoAuth.person.email,
        proActive: pro,
        createdAt: this.now,
      ),
    );
    if (seeded) _seed();
  }

  /// How long a pretend server takes. Use Duration.zero in tests.
  final Duration pause;
  final DateTime now;

  @override
  final DemoAuth auth;
  @override
  final DemoTemplates templates;
  @override
  final DemoAds ads;
  @override
  final ConfigRepository config = const _DemoConfig();
  @override
  final PhotoPicker photoPicker = const DemoPhotoPicker();
  @override
  final MemoryPhoneStore phone = MemoryPhoneStore();

  late final LiveValue<UserAccount> account;
  final profiles = LiveValue<Map<Occasion, Details>>(const {});
  final invitations = LiveValue<List<Invitation>>(const []);
  final sites = LiveValue<List<PublishedSite>>(const []);
  final rsvps = LiveValue<Map<String, List<Rsvp>>>(const {});
  final photos = <String, Uint8List>{};

  /// Links somebody else has.
  final takenSlugs = {'meera-arjun', 'aarav'};

  /// When set, the next server call fails with it once.
  AppFailure? failNext;

  /// The free allowance of the day is used up: the server refuses everything,
  /// and what is saved stays on this phone.
  bool isFull = false;

  /// How many times a publish answers "waiting for the reward".
  int rewardDelay = 0;

  int _number = 0;
  int get nextNumber => ++_number;

  @override
  UserBackend forUser(AuthUser user) => DemoUser(this, user.uid);

  Future<void> server() async {
    await Future<void>.delayed(pause);
    if (isFull) throw AppFailure.dailyLimit;
    final failure = failNext;
    failNext = null;
    if (failure != null) throw failure;
  }

  /// A write is on the phone at once. Its future ends when the server has it.
  Future<void> written() =>
      isFull ? Completer<void>().future : Future<void>.value();

  void _seed() {
    final day = dateText(now.add(const Duration(days: 72)));
    final wedding = Details(
      name1: 'Ananya',
      name2: 'Rohan',
      family1: 'Sunita and Rajesh Sharma',
      family2: 'Neelam and Vikram Mehra',
      blessing: 'With the blessings of our elders',
      welcome:
          'With joyful hearts we invite you to celebrate our wedding with us.',
      date: day,
      time: '18:00',
      venueName: 'Surya Garden, Jaipur',
      dressCode: 'Saffron, ivory and silk',
      nearby: 'Hawa Mahal, Amber Fort, Johari Bazaar',
      hashtag: '#AForeverThing',
      contactName: 'Kavita',
      events: [
        EventItem(
          title: 'Haldi',
          date: addDays(day, -1),
          time: '10:30',
          venue: 'Garden lawn',
          dress: 'Yellow',
        ),
        EventItem(
          title: 'Sangeet',
          date: addDays(day, -1),
          time: '19:30',
          venue: 'Crystal hall',
          dress: 'Something that shines',
        ),
        EventItem(
          title: 'Wedding ceremony',
          date: day,
          time: '18:00',
          venue: 'Lotus mandap',
          dress: 'Saffron, ivory and silk',
        ),
      ],
    );
    final birthday = Details(
      occasion: Occasion.birthday,
      hosts: Hosts.single,
      name1: 'Aarav',
      age: 1,
      family1: 'Priya and Nikhil Kapoor',
      welcome: 'There will be cake, games and far too many balloons.',
      date: dateText(now.add(const Duration(days: 24))),
      time: '16:00',
      venueName: 'Balloon House, Pune',
      modules: const Modules(nearby: false),
    );
    profiles.value = {Occasion.wedding: wedding, Occasion.birthday: birthday};
    invitations.value = [
      Invitation(
        id: 'demo-wedding',
        userId: DemoAuth.person.uid,
        templateId: 'sacred_mandir_classic',
        slug: 'ananya-rohan',
        details: wedding,
        createdAt: now.subtract(const Duration(days: 9)),
        updatedAt: now.subtract(const Duration(hours: 3)),
        isStored: true,
      ),
      Invitation(
        id: 'demo-birthday',
        userId: DemoAuth.person.uid,
        templateId: 'pehla_tara',
        slug: 'aarav-birthday',
        details: birthday,
        createdAt: now.subtract(const Duration(days: 2)),
        updatedAt: now.subtract(const Duration(days: 1)),
        isStored: true,
      ),
    ];
    sites.value = [
      PublishedSite(
        slug: 'ananya-rohan',
        userId: DemoAuth.person.uid,
        liveUrl: 'https://ananya-rohan.ovidsi.com',
        invitationId: 'demo-wedding',
        templateId: 'sacred_mandir_classic',
        watermark: true,
        status: 'live',
        details: wedding,
        deployedAt: now.subtract(const Duration(hours: 2)),
        views: 128,
      ),
    ];
    rsvps.value = {
      'demo-wedding': [
        for (final (index, (name, coming, people, message)) in const [
          ('Farah Siddiqui', true, 2, 'Counting the days. So happy for you.'),
          ('Karthik Raman', true, 4, 'We are all coming, grandmother too.'),
          ('Ishita and Dhruv', false, 1, 'We are travelling, but with love.'),
          ('Simran Gill', true, 1, ''),
        ].indexed)
          Rsvp(
            id: 'reply-$index',
            guestName: name,
            attending: coming,
            guestCount: people,
            message: message,
            createdAt: now.subtract(Duration(hours: 5 + index * 7)),
          ),
      ],
    };
  }
}

class DemoAuth implements AuthRepository {
  DemoAuth({required bool signedIn, required this.pause})
    : _user = LiveValue(signedIn ? person : null);

  static const person = AuthUser(
    uid: 'demo-person',
    email: 'ananya@example.com',
    displayName: 'Ananya Sharma',
    methods: {SignInMethod.password, SignInMethod.google},
  );

  /// Always refused, to show the error.
  static const wrongPassword = 'wrong-password';

  final Duration pause;
  final LiveValue<AuthUser?> _user;

  @override
  Stream<AuthUser?> watch() => _user.watch();

  @override
  AuthUser? get current => _user.value;

  @override
  Set<SignInMethod> get available => {
    SignInMethod.password,
    SignInMethod.google,
    if (defaultTargetPlatform == TargetPlatform.iOS) SignInMethod.apple,
  };

  Future<AuthUser> _enter() async {
    await Future<void>.delayed(pause);
    return _user.value = person;
  }

  Future<void> _check(String? password) async {
    if (password != wrongPassword) return;
    await Future<void>.delayed(pause);
    throw const AppFailure(
      FailureKind.wrongPassword,
      'The email or password is not right.',
    );
  }

  @override
  Future<AuthUser> createAccount({
    required String email,
    required String password,
    String displayName = '',
  }) => _enter();

  @override
  Future<AuthUser> signInWithPassword({
    required String email,
    required String password,
  }) async {
    await _check(password);
    return _enter();
  }

  @override
  Future<AuthUser?> signInWithGoogle() => _enter();

  @override
  Future<AuthUser?> signInWithApple() => _enter();

  @override
  Future<void> sendPasswordReset(String email) => Future.delayed(pause);

  @override
  Future<bool> reauthenticate({String? password}) async {
    await _check(password);
    return true;
  }

  @override
  Future<void> signOut() async => _user.value = null;
}

class DemoTemplates implements TemplateRepository {
  /// A given catalogue may hold designs and categories as the admin panel
  /// makes them: `bundled.merge(designs, categories: documents)`.
  DemoTemplates(this._catalog) {
    // The categories and fields of the form, as early as they can be had.
    if (_catalog case final catalog?) {
      Registry.current = catalog.registry;
    } else {
      unawaited(_bundled.load().then<void>((_) {}, onError: (Object _) {}));
    }
  }

  final Catalog? _catalog;
  final _bundled = BundledCatalog();

  /// Pictures of designs made in the admin panel, by their id. A `data:`
  /// address works without a server.
  final assets = <String, Uri>{};

  @override
  Stream<Catalog> watch() async* {
    yield _catalog ?? await _bundled.load();
  }

  /// A design in full. The catalogue of the demo leaves nothing out.
  @override
  Future<TemplateSpec?> find(String id) async =>
      (_catalog ?? await _bundled.load()).find(id);

  @override
  Uri assetUrl(String assetId) =>
      assets[assetId] ??
      Uri.parse('https://api.example.com/v1/assets/$assetId');
}

class DemoAds implements AdsService {
  DemoAds(this.outcome, this.pause);

  AdOutcome outcome;
  final Duration pause;

  @override
  Future<void> gatherConsent() async {}

  @override
  Future<bool> load(String intentId) async {
    await Future<void>.delayed(pause);
    return outcome != AdOutcome.unavailable;
  }

  @override
  Future<AdOutcome> show() async {
    await Future<void>.delayed(pause);
    return outcome;
  }

  @override
  Future<bool> privacyOptionsRequired() async => false;

  @override
  Future<void> showPrivacyOptions() async {}
}

class DemoPhotoPicker implements PhotoPicker {
  const DemoPhotoPicker();

  // One warm grey pixel; the demo shows that a photo was added.
  static final _pixel = base64Decode(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mM8VFdXDwAFXgInSSmQhAAAAABJRU5ErkJggg==',
  );

  @override
  Future<Uint8List?> pick() async => _pixel;
}

class _DemoConfig implements ConfigRepository {
  const _DemoConfig();

  @override
  Stream<AppConfig> watch() => Stream.value(const AppConfig());
}
