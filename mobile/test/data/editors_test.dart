import 'package:flutter/widgets.dart' show AppLifecycleState;
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:ovidsi/data/data.dart';
import 'package:ovidsi/data/demo/demo_backend.dart';

import 'support.dart';

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  Future<(DemoBackend, ProviderContainer)> open({
    bool seeded = true,
    bool signedIn = true,
  }) async {
    final backend = demoBackend(seeded: seeded, signedIn: signedIn);
    final container = containerFor(backend);
    await settle(container);
    return (backend, container);
  }

  InvitationEditor edit(ProviderContainer container, String id) {
    container.listen(invitationEditorProvider(id), (_, _) {});
    return container.read(invitationEditorProvider(id).notifier);
  }

  test('a design opens with the fill-once details', () async {
    final (backend, container) = await open();
    final template = testCatalog.find('night')!;
    final id = await container
        .read(invitationActionsProvider)
        .createFrom(template);
    edit(container, id);
    final state = await container.read(invitationEditorProvider(id).future);
    expect(state.details.occasion, Occasion.sangeet);
    expect(state.details.displayNames, 'Ananya & Rohan');
    expect(state.invitation.slug, 'ananya-rohan');
    expect(backend.invitations.value, hasLength(2), reason: 'not stored yet');
  });

  test('the first change stores it and fills the profile', () async {
    final (backend, container) = await open(seeded: false);
    final id = await container
        .read(invitationActionsProvider)
        .createFrom(testCatalog.find('sacred_mandir_classic')!);
    final editor = edit(container, id);
    await container.read(invitationEditorProvider(id).future);

    editor.change((d) => d.copyWith(venueName: 'Surya Garden'));
    await editor.saveNow();
    expect(
      container.read(invitationEditorProvider(id)).value!.save.phase,
      SavePhase.incomplete,
    );
    expect(backend.invitations.value, isEmpty);

    editor.change((d) => d.copyWith(name1: 'Meera', name2: 'Arjun'));
    await editor.saveNow();
    await pumpEventQueue();
    final stored = backend.invitations.value.single;
    expect(stored.details.venueName, 'Surya Garden');
    expect(stored.slug, 'meera-arjun');
    expect(backend.profiles.value[Occasion.wedding]!.name1, 'Meera');
    expect(
      container.read(invitationEditorProvider(id)).value!.save.phase,
      SavePhase.saved,
    );
  });

  test('a draft survives leaving the form', () async {
    final (_, container) = await open(seeded: false);
    final id = await container
        .read(invitationActionsProvider)
        .createFrom(testCatalog.find('sacred_mandir_classic')!);
    final first = container.listen(invitationEditorProvider(id), (_, _) {});
    await container.read(invitationEditorProvider(id).future);
    container
        .read(invitationEditorProvider(id).notifier)
        .change((d) => d.copyWith(venueName: 'Lotus hall'));
    first.close();
    await pumpEventQueue();
    edit(container, id);
    final again = await container.read(invitationEditorProvider(id).future);
    expect(again.details.venueName, 'Lotus hall');
  });

  group('what was typed', () {
    /// The same person and phone after Android has ended the app.
    Future<ProviderContainer> restart(DemoBackend backend) async {
      final container = containerFor(backend);
      await settle(container);
      return container;
    }

    /// Long enough for the phone, too short for the server.
    Future<void> shortPause() =>
        Future<void>.delayed(const Duration(milliseconds: 1100));

    test('is there again after the app was ended', () async {
      final (backend, container) = await open();
      const id = 'demo-wedding';
      final before = backend.invitations.value;
      final editor = edit(container, id);
      await container.read(invitationEditorProvider(id).future);
      editor.change((d) => d.copyWith(venueName: 'Lotus hall'));
      await shortPause();
      expect(backend.invitations.value, before, reason: 'not sent yet');
      expect(
        container.read(invitationEditorProvider(id)).value!.save.label,
        'Saved on this phone',
      );
      expect(
        container.read(invitationProvider(id))!.details.venueName,
        'Lotus hall',
        reason: 'lists show it too',
      );

      // Ended without a word: nothing of the first run may help.
      final files = {...backend.phone.texts};
      container.dispose();
      await pumpEventQueue();
      backend.invitations.value = before;
      backend.phone.texts.addAll(files);

      final again = await restart(backend);
      expect(
        again.read(invitationProvider(id))!.details.venueName,
        'Lotus hall',
      );
      final form = edit(again, id);
      final state = await again.read(invitationEditorProvider(id).future);
      expect(state.details.venueName, 'Lotus hall');
      await form.saveNow();
      expect(
        backend.invitations.value
            .firstWhere((i) => i.id == id)
            .details
            .venueName,
        'Lotus hall',
      );
      expect(backend.phone.texts, isEmpty);
    });

    test('of a new invitation is in the list before it is stored', () async {
      final (backend, container) = await open(seeded: false);
      final id = await container
          .read(invitationActionsProvider)
          .createFrom(testCatalog.find('sacred_mandir_classic')!);
      final editor = edit(container, id);
      await container.read(invitationEditorProvider(id).future);
      expect(container.read(invitationsProvider).value, isEmpty);
      editor.change((d) => d.copyWith(venueName: 'Lotus hall'));
      await shortPause();
      final draft = container.read(invitationsProvider).value!.single;
      expect(draft.details.venueName, 'Lotus hall');
      expect(draft.isStored, isFalse);
      expect(backend.invitations.value, isEmpty);

      await container.read(invitationActionsProvider).delete(id);
      await pumpEventQueue();
      expect(container.read(invitationsProvider).value, isEmpty);
      editor.change((d) => d.copyWith(name1: 'Meera', name2: 'Arjun'));
      await editor.saveNow();
      await shortPause();
      expect(backend.invitations.value, isEmpty, reason: 'deleted is deleted');
      expect(backend.phone.texts, isEmpty);
    });

    test('is sent when the app goes to the background', () async {
      final (backend, container) = await open();
      const id = 'demo-birthday';
      final editor = edit(container, id);
      await container.read(invitationEditorProvider(id).future);
      editor.change((d) => d.copyWith(venueName: 'Lotus hall'));
      final binding = TestWidgetsFlutterBinding.instance;
      binding
        ..handleAppLifecycleStateChanged(AppLifecycleState.inactive)
        ..handleAppLifecycleStateChanged(AppLifecycleState.hidden);
      await pumpEventQueue();
      expect(
        backend.invitations.value
            .firstWhere((i) => i.id == id)
            .details
            .venueName,
        'Lotus hall',
      );
      binding
        ..handleAppLifecycleStateChanged(AppLifecycleState.inactive)
        ..handleAppLifecycleStateChanged(AppLifecycleState.resumed);
    });

    test('in a fill-once form is there again too', () async {
      final (backend, container) = await open();
      final form = profileEditorProvider(Occasion.wedding);
      final before = backend.profiles.value;
      container.listen(form, (_, _) {});
      await container.read(form.future);
      container
          .read(form.notifier)
          .change((d) => d.copyWith(venueName: 'Lotus hall'));
      await shortPause();
      expect(backend.profiles.value, before);
      final files = {...backend.phone.texts};
      container.dispose();
      await pumpEventQueue();
      backend.profiles.value = before;
      backend.phone.texts.addAll(files);

      final again = await restart(backend);
      again.listen(form, (_, _) {});
      expect((await again.read(form.future)).details.venueName, 'Lotus hall');
      await again.read(form.notifier).flush();
      final stored = backend.profiles.value[Occasion.wedding]!;
      expect(stored.venueName, 'Lotus hall');
      expect(stored.name1, 'Ananya', reason: 'the rest of the form stays');
    });

    test('is kept under the person who typed it', () async {
      final (backend, container) = await open();
      final editor = edit(container, 'demo-wedding');
      await container.read(invitationEditorProvider('demo-wedding').future);
      editor.change((d) => d.copyWith(venueName: 'Lotus hall'));
      await shortPause();
      expect(backend.phone.texts.keys.single, contains(DemoAuth.person.uid));
    });
  });

  test('looking and saving without a change writes nothing', () async {
    final (backend, container) = await open();
    final before = backend.invitations.value;
    final profiles = backend.profiles.value;
    final editor = edit(container, 'demo-wedding');
    await container.read(invitationEditorProvider('demo-wedding').future);
    editor.change((d) => d.copyWith(venueName: '${d.venueName}!'));
    editor.change(
      (d) => d.copyWith(venueName: d.venueName.replaceAll('!', ' ')),
    );
    await editor.saveNow();
    await pumpEventQueue();
    expect(identical(backend.invitations.value, before), isTrue);
    expect(identical(backend.profiles.value, profiles), isTrue);
  });

  test('when the day is full, it says where the invitation is', () async {
    final (backend, container) = await open();
    const id = 'demo-birthday';
    final editor = edit(container, id);
    container.listen(deployProvider(id), (_, _) {});
    await container.read(invitationEditorProvider(id).future);
    backend.isFull = true;
    editor.change((d) => d.copyWith(venueName: 'Lotus hall'));
    await editor.saveNow();
    expect(
      container.read(invitationEditorProvider(id)).value!.save.label,
      'Saved on this phone',
    );
    await expectLater(editor.addPhoto(), throwsA(AppFailure.dailyLimit));
    await container.read(deployProvider(id).notifier).start();
    expect(
      (container.read(deployProvider(id)) as DeployFailed).failure,
      AppFailure.dailyLimit,
    );
    expect(container.read(liveSiteProvider(id)), isNull);
  });

  test('the link follows the names until it is chosen', () async {
    final (_, container) = await open();
    final editor = edit(container, 'demo-birthday');
    await container.read(invitationEditorProvider('demo-birthday').future);
    Invitation now() => container
        .read(invitationEditorProvider('demo-birthday'))
        .value!
        .invitation;
    editor.change((d) => d.copyWith(name1: 'Anvi'));
    expect(now().slug, 'anvi-birthday');
    editor.setSlug('anvi-turns-one');
    editor.change((d) => d.copyWith(name1: 'Tara'));
    expect(now().slug, 'anvi-turns-one');
  });

  test('the link of a live page stays when a name changes', () async {
    final (_, container) = await open();
    final editor = edit(container, 'demo-wedding');
    await container.read(invitationEditorProvider('demo-wedding').future);
    editor.change((d) => d.copyWith(name1: 'Meera'));
    expect(
      container
          .read(invitationEditorProvider('demo-wedding'))
          .value!
          .invitation
          .slug,
      'ananya-rohan',
    );
  });

  test('an unlock arrives without losing what was typed', () async {
    final (backend, container) = await open();
    final editor = edit(container, 'demo-wedding');
    await container.read(invitationEditorProvider('demo-wedding').future);
    editor.change((d) => d.copyWith(venueName: 'New place'));
    backend.invitations.value = [
      for (final i in backend.invitations.value)
        i.copyWith(paid: true, paidSource: 'razorpay'),
    ];
    await pumpEventQueue();
    final state = container.read(invitationEditorProvider('demo-wedding'));
    expect(state.value!.invitation.paid, isTrue);
    expect(state.value!.details.venueName, 'New place');
  });

  test('photos are added, chosen as cover and cleaned up', () async {
    final (backend, container) = await open();
    final editor = edit(container, 'demo-birthday');
    await container.read(invitationEditorProvider('demo-birthday').future);
    Details now() => container
        .read(invitationEditorProvider('demo-birthday'))
        .value!
        .details;
    await editor.addPhoto();
    await editor.addPhoto();
    final [first, second] = now().photos;
    expect(now().cover, first);
    await editor.removePhoto(first);
    expect(now().photos, [second]);
    expect(now().cover, second);
    expect(backend.photos.keys, [second]);

    for (var i = 0; i < 5; i++) {
      await editor.addPhoto();
    }
    await expectLater(
      editor.addPhoto(),
      throwsA(
        isA<AppFailure>().having(
          (f) => f.kind,
          'kind',
          FailureKind.tooManyPhotos,
        ),
      ),
    );
  });

  test('a copy keeps the photos of both', () async {
    final (backend, container) = await open();
    final editor = edit(container, 'demo-birthday');
    await container.read(invitationEditorProvider('demo-birthday').future);
    await editor.addPhoto();
    await editor.saveNow();
    final actions = container.read(invitationActionsProvider);
    final copy = await actions.duplicate('demo-birthday');
    final stored = backend.invitations.value.firstWhere((i) => i.id == copy);
    expect(stored.slug, 'aarav-birthday-2');
    expect(stored.paid, isFalse);
    await actions.delete('demo-birthday');
    expect(backend.photos, hasLength(1));
    await actions.delete(copy);
    expect(backend.photos, isEmpty);
  });

  test('deleting an invitation takes its page down', () async {
    final (backend, container) = await open();
    await container.read(invitationActionsProvider).delete('demo-wedding');
    expect(backend.sites.value, isEmpty);
    expect(backend.invitations.value.single.id, 'demo-birthday');
    expect(backend.rsvps.value, isEmpty);
  });

  test('a profile saves itself', () async {
    final (backend, container) = await open();
    const provider = Occasion.housewarming;
    container.listen(profileEditorProvider(provider), (_, _) {});
    await container.read(profileEditorProvider(provider).future);
    final editor = container.read(profileEditorProvider(provider).notifier)
      ..change((d) => d.copyWith(name1: 'The Mehra family'));
    await editor.flush();
    expect(
      backend.profiles.value[Occasion.housewarming]!.name1,
      'The Mehra family',
    );
  });

  test('problems list the link and the details', () async {
    final (_, container) = await open(seeded: false);
    final id = await container
        .read(invitationActionsProvider)
        .createFrom(testCatalog.find('sacred_mandir_classic')!);
    edit(container, id);
    final state = await container.read(invitationEditorProvider(id).future);
    expect(state.problems().map((p) => p.field), [
      DetailField.slug,
      DetailField.name1,
      DetailField.name2,
      DetailField.date,
    ]);
  });

  test('nothing opens without a person', () async {
    final (_, container) = await open(signedIn: false);
    await expectLater(
      container
          .read(invitationActionsProvider)
          .createFrom(testCatalog.templates.first),
      throwsA(AppFailure.signedOut),
    );
    expect(container.read(invitationsProvider).value, isEmpty);
  });
}
