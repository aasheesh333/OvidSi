import 'package:flutter/foundation.dart';

import 'detail_field.dart';
import 'details.dart';
import 'occasion_copy.dart';
import 'vocabulary.dart';

enum PlanSection {
  link('link'),
  people('heart'),
  when('calendar-heart'),
  guests('shirt'),
  photos('image'),
  events('party-popper'),
  extras('wand-sparkles');

  const PlanSection(this.icon);

  /// A Lucide icon name.
  final String icon;
}

@immutable
class FieldChoice {
  const FieldChoice(this.value, this.label, [this.icon]);

  /// Goes to [DetailsByField.withText].
  final String value;
  final String label;
  final String? icon;
}

@immutable
class FieldSpec {
  const FieldSpec(
    this.field, {
    required this.label,
    this.hint = '',
    this.help = '',
    this.required = false,
    this.suggested = '',
    this.choices = const [],
  });

  final DetailField field;
  final String label;

  /// An example, shown while the field is empty.
  final String hint;

  /// One line under the field or the switch.
  final String help;

  /// Needed before the page can go live.
  final bool required;

  /// Where a picker starts. Never stored unless the person accepts it.
  final String suggested;
  final List<FieldChoice> choices;

  FieldKind get kind => field.kind;
  int get maxLength => field.maxLength;
}

@immutable
class SectionSpec {
  const SectionSpec(
    this.section, {
    required this.title,
    required this.fields,
    this.help = '',
  });

  final PlanSection section;
  final String title;
  final String help;
  final List<FieldSpec> fields;
}

/// Which questions an occasion asks, in order, and in which words.
@immutable
class FieldPlan {
  const FieldPlan._({
    required this.occasion,
    required this.hosts,
    required this.sections,
    required this.eventSuggestions,
    required this.addEventLabel,
    required this.defaultModules,
  });

  /// [child] asks for a child's name and age; use it for designs of the kids
  /// style and for a birthday up to twelve.
  factory FieldPlan.of(Occasion occasion, {Hosts? hosts, bool child = false}) {
    final shape = hosts ?? occasion.hosts;
    final copy = occasionCopy(occasion, shape, child: child);
    final couple = shape == Hosts.couple;
    final shows = copy.shows;

    FieldSpec? when(bool shown, FieldSpec spec) => shown ? spec : null;

    return FieldPlan._(
      occasion: occasion,
      hosts: shape,
      eventSuggestions: copy.eventSuggestions,
      addEventLabel: copy.addEventLabel,
      defaultModules: Modules(
        scratch: shows.contains(DetailField.showScratch),
        story: shows.contains(DetailField.story),
        nearby: shows.contains(DetailField.nearby),
      ),
      sections: [
        const SectionSpec(
          PlanSection.link,
          title: 'Your link',
          help: 'Guests open your page at this address.',
          fields: [
            FieldSpec(
              DetailField.slug,
              label: 'Page link',
              hint: 'ananya-rohan',
              required: true,
            ),
          ],
        ),
        SectionSpec(
          PlanSection.people,
          title: copy.peopleTitle,
          fields: [
            FieldSpec(
              DetailField.name1,
              label: copy.name1.label,
              hint: copy.name1.hint,
              required: true,
            ),
            ?when(
              couple,
              FieldSpec(
                DetailField.name2,
                label: copy.name2.label,
                hint: copy.name2.hint,
                required: true,
              ),
            ),
            ?when(
              couple,
              FieldSpec(
                DetailField.hostSide,
                label: copy.hostSideLabel,
                choices: [
                  for (final side in HostSide.values)
                    FieldChoice(side.id, copy.hostSides[side.index]),
                ],
              ),
            ),
            ?when(
              shows.contains(DetailField.age),
              FieldSpec(
                DetailField.age,
                label: copy.age.label,
                hint: copy.age.hint,
                help: 'Leave empty to keep it off the page.',
              ),
            ),
            FieldSpec(
              DetailField.headline,
              label: 'Line under the name',
              hint: defaultHeadline(occasion, age: copy.exampleAge),
              help: 'Leave empty to use our wording.',
            ),
            ?when(
              shows.contains(DetailField.family1),
              FieldSpec(
                DetailField.family1,
                label: copy.family1.label,
                hint: copy.family1.hint,
              ),
            ),
            ?when(
              couple && shows.contains(DetailField.family2),
              FieldSpec(
                DetailField.family2,
                label: copy.family2.label,
                hint: copy.family2.hint,
              ),
            ),
            FieldSpec(
              DetailField.blessing,
              label: 'Opening line',
              hint: copy.blessingHint,
            ),
            FieldSpec(
              DetailField.welcome,
              label: 'Welcome note',
              hint: copy.welcomeHint,
            ),
            ?when(
              shows.contains(DetailField.story),
              FieldSpec(
                DetailField.story,
                label: copy.story.label,
                hint: copy.story.hint,
              ),
            ),
          ],
        ),
        SectionSpec(
          PlanSection.when,
          title: 'Date, place and entrance',
          fields: [
            FieldSpec(DetailField.date, label: copy.dateLabel, required: true),
            FieldSpec(
              DetailField.time,
              label: 'Time',
              suggested: copy.suggestedTime,
            ),
            FieldSpec(
              DetailField.venueName,
              label: copy.venue.label,
              hint: copy.venue.hint,
            ),
            const FieldSpec(
              DetailField.venueQuery,
              label: 'Address for the map',
              hint: 'Street, area and city',
              help: 'Leave empty to search for the place by its name.',
            ),
            FieldSpec(
              DetailField.reveal,
              label: 'How the page opens',
              choices: [
                for (final reveal in Reveal.values)
                  FieldChoice(reveal.id, reveal.label, reveal.icon),
              ],
            ),
            FieldSpec(
              DetailField.language,
              label: 'Page language',
              choices: [
                for (final language in InviteLanguage.values)
                  FieldChoice(language.id, language.label),
              ],
            ),
          ],
        ),
        SectionSpec(
          PlanSection.guests,
          title: 'For your guests',
          fields: [
            FieldSpec(
              DetailField.dressCode,
              label: 'What to wear',
              hint: copy.dressHint,
            ),
            ?when(
              shows.contains(DetailField.nearby),
              FieldSpec(
                DetailField.nearby,
                label: copy.nearby.label,
                hint: copy.nearby.hint,
                help: 'Separate places with a comma.',
              ),
            ),
            FieldSpec(
              DetailField.film,
              label: copy.filmLabel,
              hint: 'https://',
            ),
            const FieldSpec(
              DetailField.contactName,
              label: 'Who guests can ask',
              hint: 'Kavita',
            ),
            const FieldSpec(
              DetailField.contactPhone,
              label: 'Their phone number',
              hint: '+91 98765 43210',
              help: 'Anyone with the link can see this number.',
            ),
            ?when(
              shows.contains(DetailField.hashtag),
              FieldSpec(
                DetailField.hashtag,
                label: 'Hashtag',
                hint: copy.hashtagHint,
              ),
            ),
          ],
        ),
        SectionSpec(
          PlanSection.photos,
          title: copy.photosTitle,
          help: 'Up to 6 photos. The cover photo is shown first.',
          fields: const [FieldSpec(DetailField.photos, label: 'Photos')],
        ),
        SectionSpec(
          PlanSection.events,
          title: copy.eventsTitle,
          help: 'Up to 12, each with its own time and place.',
          fields: [FieldSpec(DetailField.events, label: copy.eventsTitle)],
        ),
        SectionSpec(
          PlanSection.extras,
          title: 'Parts of the page',
          fields: [
            FieldSpec(
              DetailField.showCountdown,
              label: 'Countdown',
              help: 'Counts down to ${copy.theDay}.',
            ),
            const FieldSpec(
              DetailField.showScratch,
              label: 'Scratch to see the date',
              help: 'Guests rub the gold foil to find the date.',
            ),
            const FieldSpec(
              DetailField.showRsvp,
              label: 'Replies and wishes',
              help: 'Guests tell you if they are coming. Only you see it.',
            ),
            const FieldSpec(
              DetailField.showGallery,
              label: 'Photo gallery',
              help: 'Shown once you add photos.',
            ),
            ?when(
              shows.contains(DetailField.story),
              FieldSpec(
                DetailField.showStory,
                label: copy.story.label,
                help: 'Shown once you write it.',
              ),
            ),
            ?when(
              shows.contains(DetailField.nearby),
              FieldSpec(
                DetailField.showNearby,
                label: copy.nearby.label,
                help: 'Shown once you add a place.',
              ),
            ),
          ],
        ),
      ],
    );
  }

  /// The plan for what was filled in so far.
  factory FieldPlan.forDetails(Details details, {TemplateStyle? style}) =>
      FieldPlan.of(
        details.occasion,
        hosts: details.hosts,
        child:
            details.occasion == Occasion.birthday &&
            (details.age == 0
                ? style == TemplateStyle.kids
                : details.age <= 12),
      );

  final Occasion occasion;
  final Hosts hosts;
  final List<SectionSpec> sections;

  /// Names offered when a function is added.
  final List<String> eventSuggestions;
  final String addEventLabel;
  final Modules defaultModules;

  Iterable<FieldSpec> get fields => sections.expand((s) => s.fields);

  FieldSpec? specOf(DetailField field) {
    for (final spec in fields) {
      if (spec.field == field) return spec;
    }
    return null;
  }

  SectionSpec section(PlanSection section) =>
      sections.firstWhere((s) => s.section == section);

  /// Empty details of this occasion, ready to be filled in.
  Details get blank =>
      Details(occasion: occasion, hosts: hosts, modules: defaultModules);
}
