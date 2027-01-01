import 'dart:async';
import 'dart:convert';
import 'dart:typed_data';

import 'package:http/http.dart' as http;

import '../failure.dart';
import '../models/deploy_intent.dart';

typedef IdTokenSource = Future<String?> Function({bool refresh});
typedef AppCheckSource = Future<String?> Function();

/// The Worker (contract section 8). Throws only [AppFailure]. Nothing is
/// repeated by itself, except once with a fresh sign-in token after a 401,
/// which the server answers before it does anything.
class ApiClient {
  ApiClient({
    required this.base,
    required this._client,
    required this._idToken,
    this._appCheckToken,
    this.timeout = const Duration(seconds: 15),
    this.slowTimeout = const Duration(seconds: 45),
  });

  /// For example https://ovidsi.com, without a path.
  final Uri base;
  final Duration timeout;

  /// For publishing, uploads and account deletion.
  final Duration slowTimeout;

  final http.Client _client;
  final IdTokenSource _idToken;
  final AppCheckSource? _appCheckToken;

  /// Designs added in the admin panel. The same answer for everybody, so nobody
  /// has to be signed in.
  Future<Map<String, Object?>> catalog() async =>
      (await _send('GET', '/v1/catalog', asPerson: false)).body;

  Future<SlugStatus> checkSlug(String slug, {String? invitationId}) async {
    final answer = await _send(
      'GET',
      '/v1/slug/${Uri.encodeComponent(slug)}',
      query: {'invitationId': ?invitationId},
    );
    return SlugStatus(
      slug: answer.text('slug', slug),
      available: answer.body['available'] == true,
      mine: answer.body['mine'] == true,
      reason: answer.text('reason'),
      suggestions: [
        for (final s in answer.body['suggestions'] as List? ?? const [])
          if (s is String) s,
      ],
    );
  }

  Future<DeployIntent> createIntent(String invitationId) async {
    final answer = await _send(
      'POST',
      '/v1/deploy/intent',
      json: {'invitationId': invitationId},
    );
    final id = answer.text('intentId');
    if (id.isEmpty) throw AppFailure.unknown;
    return DeployIntent(
      id: id,
      needsAd: answer.body['needsAd'] != false,
      watermark: answer.body['watermark'] != false,
      slug: answer.text('slug'),
    );
  }

  /// null while the server still waits for the ad to be confirmed.
  Future<PublishedPage?> deploy(
    String intentId, {
    bool adWatched = false,
    bool adUnavailable = false,
  }) async {
    final answer = await _send(
      'POST',
      '/v1/deploy',
      json: {
        'intentId': intentId,
        if (adWatched) 'adWatched': true,
        if (adUnavailable) 'adUnavailable': true,
      },
      limit: slowTimeout,
    );
    if (answer.status == 202) return null;
    final url = answer.text('url');
    if (url.isEmpty) throw AppFailure.unknown;
    return PublishedPage(
      slug: answer.text('slug'),
      url: url,
      watermark: answer.body['watermark'] != false,
    );
  }

  Future<void> undeploy(String slug) async =>
      _send('POST', '/v1/undeploy', json: {'slug': slug});

  Future<String> uploadPhoto(Uint8List jpeg) async {
    final answer = await _send(
      'POST',
      '/v1/photos',
      bytes: jpeg,
      limit: slowTimeout,
    );
    final id = answer.text('id');
    if (id.isEmpty) throw AppFailure.unknown;
    return id;
  }

  Future<void> deletePhoto(String id) async =>
      _send('DELETE', '/v1/photos/${Uri.encodeComponent(id)}');

  /// A large account goes in steps: the server answers "not finished" until
  /// nothing is left, and the same request takes the next step.
  Future<void> deleteAccount() async {
    const notFinished = 'not_finished';
    for (var step = 0; step < 40; step++) {
      final answer = await _send(
        'POST',
        '/v1/account/delete',
        limit: slowTimeout,
        accept: notFinished,
      );
      if (answer.code != notFinished) return;
    }
    throw AppFailure.busy;
  }

  /// Anyone who knows the id may open it.
  Uri photoUrl(String id) => _url('/v1/photos/${Uri.encodeComponent(id)}');

  /// A picture uploaded in the admin panel.
  Uri assetUrl(String id) => _url('/v1/assets/${Uri.encodeComponent(id)}');

  void close() => _client.close();

  Uri _url(String path, [Map<String, String> query = const {}]) =>
      base.replace(path: path, queryParameters: query.isEmpty ? null : query);

  Future<_Answer> _send(
    String method,
    String path, {
    Map<String, String> query = const {},
    Map<String, Object>? json,
    Uint8List? bytes,
    Duration? limit,
    bool asPerson = true,
    String? accept,
  }) async {
    Future<_Answer> attempt({bool refresh = false}) async {
      final request = http.Request(method, _url(path, query))
        ..headers['accept'] = 'application/json';
      if (asPerson) {
        final token = await _idToken(refresh: refresh);
        if (token == null) throw AppFailure.signedOut;
        request.headers['authorization'] = 'Bearer $token';
        final appCheck = await _appCheckToken?.call();
        if (appCheck != null) request.headers['x-firebase-appcheck'] = appCheck;
      }
      if (json != null) {
        request
          ..headers['content-type'] = 'application/json'
          ..body = jsonEncode(json);
      } else if (bytes != null) {
        request
          ..headers['content-type'] = 'image/jpeg'
          ..bodyBytes = bytes;
      }
      return _Answer.read(
        await http.Response.fromStream(await _client.send(request)),
      );
    }

    try {
      return await () async {
        var answer = await attempt();
        if (answer.status == 401 && answer.code == 'sign_in_required') {
          answer = await attempt(refresh: true);
        }
        return accept != null && answer.code == accept
            ? answer
            : answer.checked();
      }().timeout(limit ?? timeout);
    } catch (error) {
      throw AppFailure.from(error);
    }
  }
}

class _Answer {
  _Answer(this.status, this.body);

  factory _Answer.read(http.Response response) {
    Object? body;
    try {
      body = jsonDecode(utf8.decode(response.bodyBytes));
    } on FormatException {
      // A proxy or an outage page; the status says enough.
    }
    return _Answer(
      response.statusCode,
      body is Map ? body.cast<String, Object?>() : const {},
    );
  }

  final int status;
  final Map<String, Object?> body;

  Map<String, Object?> get _error => switch (body['error']) {
    final Map<Object?, Object?> error => error.cast<String, Object?>(),
    _ => const {},
  };

  String get code => _error['code'] is String ? _error['code']! as String : '';

  String text(String key, [String fallback = '']) =>
      body[key] is String ? body[key]! as String : fallback;

  _Answer checked() {
    if (status >= 200 && status < 300) return this;
    final fields = _error['fields'];
    throw AppFailure.fromApi(
      status,
      code,
      _error['message'] is String ? _error['message']! as String : '',
      {
        if (fields is Map)
          for (final MapEntry(:key, :value) in fields.entries) '$key': '$value',
      },
    );
  }
}
