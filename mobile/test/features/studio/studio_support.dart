import 'dart:io';

import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:ovidsi/core/core.dart' hide TemplateFonts;
import 'package:ovidsi/data/data.dart' hide TemplateFonts;
import 'package:ovidsi/data/demo/demo_backend.dart';

import '../support.dart';

/// The invitations of the demo.
const weddingId = 'demo-wedding';
const birthdayId = 'demo-birthday';

ProviderContainer _scope(WidgetTester t) => ProviderScope.containerOf(t.element(find.byType(ArtworkBackdrop).first));

/// The invitation as the form has it at this moment, saved or not.
Invitation invitationNow(WidgetTester t, [String id = weddingId]) =>
    _scope(t).read(invitationEditorProvider(id)).value!.invitation;

Details detailsNow(WidgetTester t, [String id = weddingId]) => invitationNow(t, id).details;

/// The fill-once details as their form has them at this moment.
Details profileNow(WidgetTester t, Occasion occasion) => _scope(t).read(profileEditorProvider(occasion)).value!.details;

/// The invitation as the server of the demo has it.
Invitation stored(DemoBackend demo, [String id = weddingId]) =>
    demo.invitations.value.firstWhere((invitation) => invitation.id == id);

/// Brings a section of the form into view, by its title.
Future<void> showSection(WidgetTester t, String title) async {
  final slider = t.widget<DropletSlider>(find.byType(DropletSlider));
  final at = slider.sections.indexWhere((section) => section.label == title);
  expect(at, isNot(-1), reason: 'The form has no section called "$title": ${[for (final s in slider.sections) s.label]}');
  slider.onChanged(at);
  await settle(t, 1400);
}

List<String> sectionTitles(WidgetTester t) => [
  for (final section in t.widget<DropletSlider>(find.byType(DropletSlider)).sections) section.label,
];

Finder field(String label) => find.widgetWithText(GlassField, label);

Finder _input(String label) => find.descendant(of: field(label), matching: find.byType(EditableText));

/// What a field shows.
String shown(WidgetTester t, String label) => t.widget<EditableText>(_input(label)).controller.text;

Future<void> bringIntoView(WidgetTester t, Finder finder) async {
  await Scrollable.ensureVisible(t.element(finder.first), alignment: .4);
  await settle(t, 200);
}

/// Types into a field, as the keyboard would.
Future<void> type(WidgetTester t, String label, String text) async {
  await bringIntoView(t, field(label));
  await t.enterText(_input(label), text);
  await settle(t, 200);
}

Future<void> press(WidgetTester t, String label) async {
  final target = find.bySemanticsLabel(label);
  expect(target, findsWidgets, reason: 'Nothing on the screen is called "$label"');
  await bringIntoView(t, target.last);
  await t.tap(target.last, warnIfMissed: false);
  await settle(t, 900);
}

/// Real pictures for the photos of the demo, which are one grey dot each otherwise.
void givePhotos(DemoBackend demo, List<String> ids, {String invitationId = weddingId}) {
  const pictures = ['blush_peony', 'himalayan_mist_estate', 'udaipur_lakeside_resort', 'goa_palms_sunset_vows'];
  for (final (at, id) in ids.indexed) {
    demo.photos[id] = File('assets/posters/${pictures[at % pictures.length]}.webp').readAsBytesSync();
  }
  demo.invitations.value = [
    for (final invitation in demo.invitations.value)
      invitation.id == invitationId
          ? invitation.copyWith(details: invitation.details.copyWith(photos: ids, cover: ids.firstOrNull ?? ''))
          : invitation,
  ];
}
