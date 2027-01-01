import 'package:flutter_test/flutter_test.dart';
import 'package:ovidsi/data/data.dart';

void main() {
  for (final occasion in Occasion.values) {
    for (final hosts in Hosts.values) {
      for (final child in {false, occasion == Occasion.birthday}) {
        final plan = FieldPlan.of(occasion, hosts: hosts, child: child);

        group('${occasion.id} ${hosts.id}${child ? ' child' : ''}', () {
          test('has all seven sections and no field twice', () {
            expect(plan.sections.map((s) => s.section), PlanSection.values);
            final fields = plan.fields.map((f) => f.field).toList();
            expect(fields.toSet().length, fields.length);
          });

          test('has words for everything it shows', () {
            for (final section in plan.sections) {
              expect(section.title, isNotEmpty);
              expect(section.fields, isNotEmpty);
            }
            for (final spec in plan.fields) {
              expect(spec.label, isNotEmpty, reason: spec.field.name);
              final typed = const {
                FieldKind.text,
                FieldKind.multiline,
                FieldKind.number,
                FieldKind.url,
                FieldKind.phone,
              }.contains(spec.kind);
              if (typed) {
                expect(spec.hint, isNotEmpty, reason: spec.field.name);
                expect(spec.hint.length, lessThanOrEqualTo(spec.maxLength));
              }
              for (final text in [spec.label, spec.hint, spec.help]) {
                expect(text, isNot(matches(RegExp('[!\u2014\u2013]'))));
              }
            }
            expect(plan.eventSuggestions, isNotEmpty);
          });

          test('asks for two names only from a couple', () {
            final couple = hosts == Hosts.couple;
            expect(plan.specOf(DetailField.name2) != null, couple);
            expect(plan.specOf(DetailField.hostSide) != null, couple);
            expect(plan.specOf(DetailField.name1)!.required, isTrue);
            expect(plan.specOf(DetailField.date)!.required, isTrue);
          });

          test('hides the switch of a part it does not ask for', () {
            for (final (field, toggle) in [
              (DetailField.story, DetailField.showStory),
              (DetailField.nearby, DetailField.showNearby),
            ]) {
              expect(
                plan.specOf(toggle) != null,
                plan.specOf(field) != null,
                reason: field.name,
              );
            }
          });

          test('a blank form keeps its occasion when stored', () {
            final blank = plan.blank;
            expect(blank.occasion, occasion);
            expect(blank.hosts, hosts);
            expect(Details.fromFirestore(blank.toFirestore()), blank);
          });

          test('suggested times are real', () {
            final suggested = plan.specOf(DetailField.time)!.suggested;
            expect(isTime(suggested), isTrue);
          });
        });
      }
    }
  }

  String label(FieldPlan plan, DetailField field) => plan.specOf(field)!.label;

  test('a wedding asks for both names and both families', () {
    final plan = FieldPlan.of(Occasion.wedding);
    expect(label(plan, DetailField.name1), "Bride's name");
    expect(label(plan, DetailField.name2), "Groom's name");
    expect(label(plan, DetailField.family1), "Bride's family");
    expect(label(plan, DetailField.family2), "Groom's family");
  });

  test("a first birthday asks for the child's name and age", () {
    final plan = FieldPlan.forDetails(
      Details(occasion: Occasion.birthday),
      style: TemplateStyle.kids,
    );
    expect(label(plan, DetailField.name1), "Child's name");
    expect(label(plan, DetailField.age), 'Turning');
    final grown = FieldPlan.forDetails(
      Details(occasion: Occasion.birthday, age: 50),
      style: TemplateStyle.kids,
    );
    expect(label(grown, DetailField.name1), 'Name');
  });

  test('a housewarming asks for the family name', () {
    final plan = FieldPlan.of(Occasion.housewarming);
    expect(label(plan, DetailField.name1), 'Family name');
    expect(plan.specOf(DetailField.age), isNull);
  });

  test('a baby shower never hints at boy or girl', () {
    final hinting = RegExp(
      r'\b(boys?|girls?|sons?|daughters?|princes?|princess|he|she|his|her|mother|father)\b',
      caseSensitive: false,
    );
    for (final hosts in Hosts.values) {
      final plan = FieldPlan.of(Occasion.babyShower, hosts: hosts);
      for (final section in plan.sections) {
        expect(section.title, isNot(matches(hinting)));
      }
      for (final spec in plan.fields) {
        for (final text in [spec.label, spec.hint, spec.help]) {
          expect(text, isNot(matches(hinting)));
        }
      }
      expect(plan.eventSuggestions.join(' '), isNot(matches(hinting)));
    }
  });
}
