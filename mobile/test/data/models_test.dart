import 'package:flutter/foundation.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:ovidsi/data/data.dart';
import 'package:ovidsi/data/models/starting_details.dart';
import 'package:ovidsi/data/models/stored_time.dart';
import 'package:cloud_firestore/cloud_firestore.dart' show Timestamp;

import 'support.dart';

void main() {
  group('details', () {
    test('copyWith changes one thing and can clear the entrance', () {
      final details = Details(name1: 'Ananya', reveal: Reveal.lotus);
      expect(details.copyWith(name1: 'Meera').reveal, Reveal.lotus);
      expect(details.copyWith(reveal: () => null).reveal, isNull);
      expect(details.copyWith(), details);
      expect(details.copyWith().hashCode, details.hashCode);
      expect(details.copyWith(events: const [EventItem()]), isNot(details));
    });

    test('names follow the host side', () {
      final details = Details(name1: 'Ananya', name2: 'Rohan');
      expect(details.displayNames, 'Ananya & Rohan');
      expect(
        details.copyWith(hostSide: HostSide.second).displayNames,
        'Rohan & Ananya',
      );
      expect(details.copyWith(hosts: Hosts.single).displayNames, 'Ananya');
    });

    test('every field can be read and written by its key', () {
      var details = Details();
      for (final field in DetailField.values) {
        switch (field.kind) {
          case FieldKind.toggle:
            expect(details.isOn(field), isTrue);
            expect(details.withToggle(field, false).isOn(field), isFalse);
          case FieldKind.text || FieldKind.multiline || FieldKind.url:
            details = details.withText(field, 'value of ${field.name}');
            expect(details.text(field), 'value of ${field.name}');
          default:
            break;
        }
      }
      expect(details.withText(DetailField.age, '7').age, 7);
      expect(details.withText(DetailField.age, 'x').age, 0);
      expect(
        details.withText(DetailField.hostSide, 'second').hostSide,
        HostSide.second,
      );
      expect(details.withText(DetailField.reveal, '').reveal, isNull);
    });
  });

  group('validation', () {
    Iterable<DetailField> blocking(Details details) => validateDetails(
      details,
      now: DateTime(2027),
    ).where((p) => p.blocks).map((p) => p.field);

    test('an empty wedding needs both names and a date', () {
      expect(blocking(Details()), [
        DetailField.name1,
        DetailField.name2,
        DetailField.date,
      ]);
    });

    test('messages name the field in the words of the form', () {
      final problems = validateDetails(
        Details(occasion: Occasion.housewarming),
      );
      expect(problems.first.message, 'Fill in "Family name".');
    });

    test('a passed date is advice only', () {
      final problems = validateDetails(
        Details(name1: 'A', name2: 'B', date: '2026-12-31'),
        now: DateTime(2027, 1, 1, 12),
      );
      expect(problems.single.field, DetailField.date);
      expect(problems.single.blocks, isFalse);
    });

    test('bad values are found where they are', () {
      final problems = validateDetails(
        Details(
          name1: 'A' * 61,
          name2: 'B',
          date: '2027-02-14',
          time: '6 pm',
          film: 'http://example.com',
          contactPhone: '12',
          events: const [
            EventItem(title: 'Haldi', time: '10:30'),
            EventItem(venue: 'Lawn', date: 'soon'),
          ],
        ),
        now: DateTime(2027),
      );
      expect(problems.map((p) => p.field), [
        DetailField.name1,
        DetailField.time,
        DetailField.film,
        DetailField.contactPhone,
        DetailField.events,
        DetailField.events,
      ]);
      expect(problems.last.eventIndex, 1);
      expect(problems.last.eventField, EventField.date);
    });
  });

  group('invitation', () {
    final old = Invitation.fromFirestore('i1', {
      'userId': 'u1',
      'templateId': 'ayodhya_mandir_classic',
      'templateTier': 'free',
      'paid': true,
      'slug': 'ananya-rohan',
      'brideName': 'Ananya',
      'groomName': 'Rohan',
      'weddingDateLabel': '18 December 2026',
      'updatedAt': Timestamp.fromMillisecondsSinceEpoch(1000),
    });

    test('reads a document of the old app', () {
      expect(old.isLegacy, isTrue);
      expect(old.isStored, isTrue);
      expect(old.paid, isTrue);
      expect(old.details.displayNames, 'Ananya & Rohan');
      expect(old.details.date, '2026-12-18');
      expect(old.updatedAt, DateTime.fromMillisecondsSinceEpoch(1000));
    });

    test('never writes what only the server may write', () {
      final map = old.toFirestore();
      expect(map.keys, isNot(contains('paid')));
      expect(map.keys, isNot(contains('paidSource')));
      expect(map.keys, isNot(contains('brideName')));
      expect(map['schema'], 2);
      expect(map['slug'], 'ananya-rohan');
    });
  });

  group('site', () {
    test('reads old and new documents', () {
      final old = PublishedSite.fromFirestore('ananya-rohan', {
        'userId': 'u1',
        'watermarkEnabled': false,
        'brideName': 'Ananya',
        'groomName': 'Rohan',
      }, siteDomain: 'ovidsi.com');
      expect(old.isLive, isTrue);
      expect(old.watermark, isFalse);
      expect(old.liveUrl, 'https://ananya-rohan.ovidsi.com');
      expect(old.details.name2, 'Rohan');

      final down = PublishedSite.fromFirestore('x-y', {
        'status': 'down',
        'details': {'schema': 2, 'name1': 'Nisha', 'occasion': 'party'},
        'views': 3.0,
      }, siteDomain: 'ovidsi.com');
      expect(down.isLive, isFalse);
      expect(down.watermark, isTrue);
      expect(down.details.occasion, Occasion.party);
      expect(down.views, 3);
    });

    test('knows when the page is behind', () {
      final details = Details(name1: 'Ananya', name2: 'Rohan');
      final invitation = Invitation(
        id: 'i',
        userId: 'u',
        templateId: 't',
        slug: 's-s',
        details: details,
      );
      final site = PublishedSite(
        slug: 's-s',
        userId: 'u',
        liveUrl: '',
        invitationId: 'i',
        templateId: 't',
        watermark: true,
        status: 'live',
        details: details,
      );
      expect(site.isBehind(invitation), isFalse);
      expect(
        site.isBehind(
          invitation.copyWith(details: details.copyWith(time: '18:00')),
        ),
        isTrue,
      );
    });
  });

  test('replies are added up', () {
    Rsvp reply(bool coming, int people) =>
        Rsvp(id: '', guestName: '', attending: coming, guestCount: people);
    final summary = RsvpSummary.of([
      reply(true, 2),
      reply(true, 3),
      reply(false, 4),
    ]);
    expect(
      (summary.replies, summary.attending, summary.declined, summary.people),
      (3, 2, 1, 5),
    );
  });

  test('config falls back to the careful values', () {
    expect(AppConfig.fromFirestore(null), const AppConfig());
    final config = AppConfig.fromFirestore({
      'glassAndroid': 'full',
      'softWebViewHardware': ['MT6855', 4],
    });
    expect(config.glassAndroid, AndroidGlass.full);
    expect(config.needsSoftWebView('mt6855'), isTrue);
    expect(config.needsSoftWebView('sm8550'), isFalse);
  });

  test('times are read from every source', () {
    final moment = DateTime.fromMillisecondsSinceEpoch(5000);
    expect(storedTime(Timestamp.fromDate(moment)), moment);
    expect(storedTime(5000), moment);
    expect(storedTime(null), isNull);
  });

  group('slug', () {
    test('is made from the names', () {
      expect(
        suggestSlug(Details(name1: 'Ananya Devi', name2: 'Rohan')),
        'ananya-rohan',
      );
      expect(
        suggestSlug(
          Details(name1: 'Ananya', name2: 'Rohan', hostSide: HostSide.second),
        ),
        'rohan-ananya',
      );
      expect(
        suggestSlug(
          Details(occasion: Occasion.housewarming, name1: 'The Mehra family'),
        ),
        'mehra-housewarming',
      );
      expect(suggestSlug(Details(name1: 'अनन्या', name2: 'रोहन')), '');
    });

    test('is checked before the server is asked', () {
      expect(slugProblem(''), isNotNull);
      expect(slugProblem('ab'), isNotNull);
      expect(slugProblem('-abc'), isNotNull);
      expect(slugProblem('Abc'), isNotNull);
      expect(slugProblem('a' * 49), isNotNull);
      expect(slugProblem('ananya-rohan'), isNull);
      expect(sanitizeSlug('  Ananya & Rohan! '), 'ananya-rohan');
      expect(sanitizeSlug('a' * 47 + '--b').length, lessThanOrEqualTo(48));
    });
  });

  group('catalog', () {
    test('merges live designs by order and replaces the same id', () {
      final merged = testCatalog.merge([
        TemplateSpec.fromMap(templateJson('new_one', order: 15)),
        TemplateSpec.fromMap(templateJson('velvet', order: 5)),
      ]);
      expect(merged.templates.map((t) => t.id), [
        'velvet',
        'sacred_mandir_classic',
        'new_one',
        'pehla_tara',
        'night',
      ]);
      expect(merged.find('velvet')!.isPro, isFalse);
      expect(merged.find('velvet')!.posterAsset, isNull);
      expect(merged.find('royal_indian_pro')!.id, 'velvet');
      expect(merged.find('nope'), isNull);
      expect(merged.forGroup(OccasionGroup.birthday).single.id, 'pehla_tara');
    });
  });

  group('entitlement', () {
    final free = testCatalog.find('sacred_mandir_classic')!;
    final pro = testCatalog.find('velvet')!;
    bool open(
      TemplateSpec template, {
      UserAccount? account,
      bool paid = false,
    }) => isUnlocked(
      template: template,
      catalog: testCatalog,
      account: account,
      invitation: Invitation(
        id: 'i',
        userId: 'u',
        templateId: template.id,
        slug: '',
        details: Details(),
        paid: paid,
      ),
    );

    test('free designs are open to everyone', () => expect(open(free), isTrue));
    test('a pro design is locked', () {
      expect(open(pro), isFalse);
      expect(open(pro, account: const UserAccount(uid: 'u')), isFalse);
    });
    test('pro account, paid invitation and single unlock open it', () {
      expect(
        open(pro, account: const UserAccount(uid: 'u', proActive: true)),
        isTrue,
      );
      expect(open(pro, paid: true), isTrue);
      for (final id in ['velvet', 'royal_indian_pro', 'x_royal_imperial']) {
        expect(
          open(
            pro,
            account: UserAccount(uid: 'u', unlockedTemplateIds: [id]),
          ),
          isTrue,
          reason: id,
        );
      }
    });
    test('a free design keeps its ad unless there is Pro', () {
      bool has(UserAccount account) =>
          hasPro(template: free, catalog: testCatalog, account: account);
      expect(has(const UserAccount(uid: 'u')), isFalse);
      expect(has(const UserAccount(uid: 'u', proActive: true)), isTrue);
    });
    test('locked designs are hidden on iOS only', () {
      expect(showLockedTemplates(TargetPlatform.iOS), isFalse);
      expect(showLockedTemplates(TargetPlatform.android), isTrue);
    });
  });

  group('starting details', () {
    final wedding = Details(
      name1: 'Ananya',
      name2: 'Rohan',
      family1: 'The Sharmas',
      date: '2027-12-18',
      welcome: 'Come',
      language: InviteLanguage.hindi,
    );

    test('the own profile comes first', () {
      expect(
        startingProfile(Occasion.wedding, {Occasion.wedding: wedding}),
        wedding,
      );
    });
    test('a function of the same wedding takes names, not dates', () {
      final sangeet = startingProfile(Occasion.sangeet, {
        Occasion.wedding: wedding,
      });
      expect(sangeet.displayNames, 'Ananya & Rohan');
      expect(sangeet.family1, 'The Sharmas');
      expect(sangeet.language, InviteLanguage.hindi);
      expect(sangeet.occasion, Occasion.sangeet);
      expect(sangeet.date, '');
      expect(sangeet.welcome, '');
    });
    test('a birthday does not take the names of a wedding', () {
      expect(
        startingProfile(Occasion.birthday, {Occasion.wedding: wedding}).name1,
        '',
      );
    });
    test('a design fills only what is empty', () {
      final template = testCatalog.find('sacred_mandir_classic')!;
      final filled = fillTemplate(template, wedding.copyWith(blessing: 'Mine'));
      expect(filled.blessing, 'Mine');
      expect(filled.events.map((e) => e.date), ['2027-12-17', '2027-12-18']);
      expect(fillTemplate(template, wedding).blessing, 'With joy');
    });
  });
}
