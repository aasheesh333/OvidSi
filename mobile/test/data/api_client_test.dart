import 'dart:async';
import 'dart:convert';

import 'package:fake_async/fake_async.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:ovidsi/data/api/api_client.dart';
import 'package:ovidsi/data/data.dart';

void main() {
  final requests = <http.Request>[];
  setUp(requests.clear);

  http.Response answer(int status, Object body) =>
      http.Response.bytes(utf8.encode(jsonEncode(body)), status);

  http.Response error(int status, String code, [String message = '']) =>
      answer(status, {
        'error': {'code': code, 'message': message},
      });

  ApiClient api(
    FutureOr<http.Response> Function(http.Request request) respond, {
    String? token = 'token',
    String? appCheck = 'check',
  }) => ApiClient(
    base: Uri.parse('https://api.example.com'),
    client: MockClient((request) async {
      requests.add(request);
      return respond(request);
    }),
    idToken: ({refresh = false}) async => refresh ? 'fresh' : token,
    appCheckToken: () async => appCheck,
  );

  Matcher failsWith(FailureKind kind) =>
      throwsA(isA<AppFailure>().having((f) => f.kind, 'kind', kind));

  test('sends who is asking', () async {
    final client = api((_) => answer(200, {'slug': 'a-b', 'available': true}));
    final status = await client.checkSlug('a-b', invitationId: 'i1');
    final request = requests.single;
    expect(
      '${request.url}',
      'https://api.example.com/v1/slug/a-b?invitationId=i1',
    );
    expect(request.headers['authorization'], 'Bearer token');
    expect(request.headers['x-firebase-appcheck'], 'check');
    expect(status.canUse, isTrue);
  });

  test('works without an App Check token', () async {
    await api((_) => answer(200, {}), appCheck: null).undeploy('a-b');
    expect(requests.single.headers, isNot(contains('x-firebase-appcheck')));
    expect(requests.single.body, '{"slug":"a-b"}');
  });

  test('reads the intent', () async {
    final intent = await api(
      (_) => answer(200, {
        'intentId': 'n1',
        'needsAd': false,
        'watermark': false,
        'slug': 'a-b',
      }),
    ).createIntent('i1');
    expect((intent.id, intent.needsAd, intent.watermark), ('n1', false, false));
  });

  test('publishes, or keeps waiting for the ad', () async {
    final waiting = await api(
      (_) => answer(202, {'status': 'waiting_for_reward'}),
    ).deploy('n1', adWatched: true);
    expect(waiting, isNull);
    expect(jsonDecode(requests.single.body), {
      'intentId': 'n1',
      'adWatched': true,
    });
    final page = await api(
      (_) => answer(200, {
        'slug': 'a-b',
        'url': 'https://a-b.ovidsi.com',
        'watermark': true,
      }),
    ).deploy('n1', adUnavailable: true);
    expect(page!.url, 'https://a-b.ovidsi.com');
    expect(jsonDecode(requests.last.body), {
      'intentId': 'n1',
      'adUnavailable': true,
    });
  });

  test('uploads a photo as it is', () async {
    final id = await api((_) => answer(200, {'id': 'p1'}))
        .uploadPhoto(Uint8List.fromList([1, 2, 3]));
    expect(id, 'p1');
    expect(requests.single.headers['content-type'], 'image/jpeg');
    expect(requests.single.bodyBytes, [1, 2, 3]);
  });

  test('the list of designs needs no sign-in', () async {
    final body = await api(
      (_) => answer(200, {'version': '1', 'templates': <Object>[]}),
      token: null,
    ).catalog();
    expect(body['version'], '1');
    final request = requests.single;
    expect('${request.url}', 'https://api.example.com/v1/catalog');
    expect(request.headers, isNot(contains('authorization')));
  });

  test('a large account is deleted in steps', () async {
    await api(
      (_) => requests.length < 3
          ? error(503, 'not_finished')
          : answer(200, {'deleted': true}),
    ).deleteAccount();
    expect(requests, hasLength(3));

    requests.clear();
    await expectLater(
      api((_) => error(503, 'daily_limit')).deleteAccount(),
      failsWith(FailureKind.dailyLimit),
    );
    expect(requests, hasLength(1));
  });

  test('an old sign-in token is refreshed once', () async {
    final client = api(
      (request) => request.headers['authorization'] == 'Bearer fresh'
          ? answer(200, {})
          : error(401, 'sign_in_required'),
    );
    await client.undeploy('a-b');
    expect(requests, hasLength(2));

    requests.clear();
    final refused = api((_) => error(401, 'sign_in_required'));
    await expectLater(
      refused.undeploy('a-b'),
      failsWith(FailureKind.signedOut),
    );
    expect(requests, hasLength(2));
  });

  test('nothing is sent when nobody is signed in', () async {
    await expectLater(
      api((_) => answer(200, {}), token: null).undeploy('a-b'),
      failsWith(FailureKind.signedOut),
    );
    expect(requests, isEmpty);
  });

  const answers = {
    (409, 'slug_taken'): FailureKind.slugTaken,
    (422, 'invalid_slug'): FailureKind.slugInvalid,
    (422, 'invalid_details'): FailureKind.detailsInvalid,
    (403, 'pro_required'): FailureKind.proRequired,
    (422, 'template_not_found'): FailureKind.designGone,
    (429, 'ad_limit'): FailureKind.adLimit,
    (429, 'slow_down'): FailureKind.rateLimited,
    (429, ''): FailureKind.dailyLimit,
    (503, 'daily_limit'): FailureKind.dailyLimit,
    (409, 'too_many_photos'): FailureKind.tooManyPhotos,
    (409, 'too_many_pages'): FailureKind.tooManyPages,
    (409, 'try_again'): FailureKind.busy,
    (410, 'intent_expired'): FailureKind.expired,
    (401, 'recent_sign_in_required'): FailureKind.needsRecentSignIn,
    (401, 'app_check_failed'): FailureKind.updateApp,
    (413, 'too_large'): FailureKind.photoTooLarge,
    (415, 'not_an_image'): FailureKind.photoUnreadable,
    (404, 'page_not_found'): FailureKind.notFound,
    (503, 'unavailable'): FailureKind.busy,
    (400, 'bad_request'): FailureKind.unknown,
  };
  for (final MapEntry(key: (status, code), value: kind) in answers.entries) {
    test('$status $code', () async {
      await expectLater(
        api((_) => error(status, code)).createIntent('i1'),
        failsWith(kind),
      );
      expect(requests, hasLength(1), reason: 'never repeated');
      expect(AppFailure.fromApi(status, code, '').message, isNotEmpty);
    });
  }

  test('field messages come through', () async {
    final client = api(
      (_) => answer(422, {
        'error': {
          'code': 'invalid_details',
          'message': 'Choose the date.',
          'fields': {'date': 'Choose the date.'},
        },
      }),
    );
    try {
      await client.createIntent('i1');
      fail('should be refused');
    } on AppFailure catch (failure) {
      expect(failure.message, 'Choose the date.');
      expect(failure.fields, {'date': 'Choose the date.'});
    }
  });

  test(
    'an outage page is not taken for an answer',
    () => expectLater(
      api((_) => http.Response('<html>502</html>', 502)).undeploy('a-b'),
      failsWith(FailureKind.busy),
    ),
  );

  test(
    'no connection',
    () => expectLater(
      api((_) => throw http.ClientException('no route')).undeploy('a-b'),
      failsWith(FailureKind.offline),
    ),
  );

  test('a slow server gets a time limit', () {
    fakeAsync((async) {
      AppFailure? failure;
      api((_) => Completer<http.Response>().future)
          .undeploy('a-b')
          .catchError((Object e) => failure = e as AppFailure);
      async.elapse(const Duration(seconds: 14));
      expect(failure, isNull);
      async.elapse(const Duration(seconds: 2));
      expect(failure!.kind, FailureKind.timeout);
    });
  });

  test('the iOS app does not mention Pro', () {
    debugDefaultTargetPlatformOverride = TargetPlatform.iOS;
    final message = AppFailure.proRequired.message;
    debugDefaultTargetPlatformOverride = null;
    expect(message, isNot(contains('Pro')));
  });
}
