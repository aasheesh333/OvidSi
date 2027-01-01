import 'package:flutter/foundation.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:ovidsi/data/data.dart';
import 'package:ovidsi/data/demo/demo_backend.dart';

import 'support.dart';

void main() {
  test('signing in and out moves every stream', () async {
    final backend = demoBackend(signedIn: false);
    final container = containerFor(backend);
    await settle(container);
    expect(container.read(authUserProvider).value, isNull);
    expect(container.read(accountProvider).value, isNull);

    await container
        .read(authRepositoryProvider)
        .signInWithPassword(email: 'a@example.com', password: 'long enough');
    await pumpEventQueue();
    expect(container.read(accountProvider).value!.displayName, 'Ananya Sharma');
    expect(container.read(invitationsProvider).value, hasLength(2));

    await container.read(authRepositoryProvider).signOut();
    await pumpEventQueue();
    expect(container.read(invitationsProvider).value, isEmpty);
  });

  test(
    'a wrong password is refused',
    () => expectLater(
      demoBackend(signedIn: false).auth.signInWithPassword(
        email: 'a@example.com',
        password: DemoAuth.wrongPassword,
      ),
      throwsA(isA<AppFailure>()),
    ),
  );

  test('links are checked like the server does', () async {
    final sites = demoBackend().forUser(DemoAuth.person).sites;
    final free = await sites.checkSlug('our-day');
    expect((free.available, free.mine), (true, false));
    final taken = await sites.checkSlug('meera-arjun');
    expect(taken.canUse, isFalse);
    expect(taken.suggestions, isNotEmpty);
    expect(slugMessage(taken), contains('taken'));
    final own = await sites.checkSlug(
      'ananya-rohan',
      invitationId: 'demo-wedding',
    );
    expect((own.available, own.mine), (true, true));
    final other = await sites.checkSlug(
      'ananya-rohan',
      invitationId: 'demo-birthday',
    );
    expect(other.reason, 'yours');
  });

  test('a link that cannot work fails without a question', () async {
    final container = containerFor(demoBackend());
    await settle(container);
    final provider = slugStatusProvider((slug: 'a', invitationId: null));
    container.listen(provider, (_, _) {});
    await expectLater(
      container.read(provider.future),
      throwsA(isA<AppFailure>()),
    );
  });

  test('the own live link needs no question', () async {
    final backend = demoBackend()..failNext = AppFailure.busy;
    final container = containerFor(backend);
    await settle(container);
    final provider = slugStatusProvider((
      slug: 'ananya-rohan',
      invitationId: 'demo-wedding',
    ));
    container.listen(provider, (_, _) {});
    final status = await container.read(provider.future);
    expect((status.canUse, status.mine), (true, true));
    expect(backend.failNext, isNotNull, reason: 'the server was not asked');
  });

  test('a link is asked about once typing stops, and only once', () async {
    final backend = demoBackend();
    final container = containerFor(backend);
    await settle(container);
    SlugQuery query(String slug) => (slug: slug, invitationId: null);
    // Passed on the way to the whole word.
    container.listen(slugStatusProvider(query('our')), (_, _) {}).close();
    final provider = slugStatusProvider(query('our-day'));
    final field = container.listen(provider, (_, _) {});
    expect((await container.read(provider.future)).available, isTrue);
    field.close();
    await pumpEventQueue();
    backend.failNext = AppFailure.busy;
    container.listen(provider, (_, _) {});
    expect((await container.read(provider.future)).available, isTrue);
    expect(backend.failNext, isNotNull, reason: 'the answer was kept');
  });

  test('the gallery hides locked designs on iOS', () async {
    Future<List<String>> ids({required bool pro}) async {
      final container = containerFor(demoBackend(pro: pro));
      await settle(container);
      return [
        for (final t in container.read(
          galleryProvider(const GalleryFilter(group: OccasionGroup.wedding)),
        ))
          t.id,
      ];
    }

    expect(await ids(pro: false), ['sacred_mandir_classic', 'velvet', 'night']);
    debugDefaultTargetPlatformOverride = TargetPlatform.iOS;
    addTearDown(() => debugDefaultTargetPlatformOverride = null);
    expect(await ids(pro: false), ['sacred_mandir_classic', 'night']);
    expect(await ids(pro: true), contains('velvet'));
  });

  test('unlocking follows the account and the invitation', () async {
    final backend = demoBackend();
    final container = containerFor(backend);
    await settle(container);
    bool open([String? invitationId]) => container.read(
      unlockedProvider((templateId: 'velvet', invitationId: invitationId)),
    );
    expect(open(), isFalse);
    backend.invitations.value = [
      backend.invitations.value.first.copyWith(paid: true),
    ];
    await pumpEventQueue();
    expect(open('demo-wedding'), isTrue);
    expect(open(), isFalse);
    backend.account.value = backend.account.value.copyWith(proActive: true);
    await pumpEventQueue();
    expect(open(), isTrue);
  });

  test('replies can be read and removed', () async {
    final rsvps = demoBackend().forUser(DemoAuth.person).rsvps;
    final before = await rsvps.watch('demo-wedding').first;
    expect(RsvpSummary.of(before).people, 7);
    await rsvps.delete('demo-wedding', before.first.id);
    expect(await rsvps.watch('demo-wedding').first, hasLength(3));
  });

  test('deleting the account leaves nothing', () async {
    final backend = demoBackend();
    await backend.forUser(DemoAuth.person).account.delete();
    expect(backend.auth.current, isNull);
    expect(backend.invitations.value, isEmpty);
    expect(backend.sites.value, isEmpty);
  });

  test('the preview gets details, photos and uploaded art', () async {
    final backend = demoBackend();
    final user = backend.forUser(DemoAuth.person);
    final photo = await user.photos.upload(Uint8List.fromList([1]));
    final payload = previewPayload(
      template: TemplateSpec.fromMap({
        ...templateJson('mine'),
        'art': {
          'layers': [
            {'src': 'db:art1', 'depth': 0.2, 'anim': 'none'},
          ],
        },
      }),
      templates: backend.templates,
      details: Details(name1: 'A', photos: [photo], cover: photo),
      user: user,
    );
    expect((payload['photos']! as Map).keys, [photo]);
    expect((payload['assets']! as Map)['art1'], endsWith('/v1/assets/art1'));
    expect((payload['details']! as Map)['name1'], 'A');
  });
}
