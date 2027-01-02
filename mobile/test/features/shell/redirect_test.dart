import 'package:flutter_test/flutter_test.dart';
import 'package:ovidsi/app/router.dart';
import 'package:ovidsi/app/routes.dart';

void main() {
  const out = AuthGate(signedIn: false);
  const inside = AuthGate(signedIn: true);
  String? go(AuthGate gate, String at) => redirectFor(gate, Uri.parse(at));

  test('signed out, every address leads to the door and remembers itself', () {
    expect(go(out, AppRoutes.signIn), isNull);
    expect(go(out, AppRoutes.designs), '/sign-in');
    final door = go(out, '/pages/demo-wedding?section=venue')!;
    expect(Uri.parse(door).path, '/sign-in');
    expect(go(inside, door), '/pages/demo-wedding?section=venue');
  });

  test('after a sign-out the next person starts at the designs', () {
    expect(go(const AuthGate(signedIn: false, keepPlace: false), '/pages/demo-wedding'), '/sign-in');
  });

  test('signed in, the door leads inside', () {
    expect(go(inside, '/sign-in'), AppRoutes.designs);
    expect(go(inside, '/'), AppRoutes.designs);
    expect(go(inside, AppRoutes.account), isNull);
    expect(go(const AuthGate(signedIn: true, newAccount: true), '/sign-in'), AppRoutes.confirmEmail);
  });

  test('the page about confirming an address is only for an address that is ours to confirm', () {
    expect(go(inside, AppRoutes.confirmEmail), AppRoutes.designs, reason: 'Google has confirmed it');
    expect(go(const AuthGate(signedIn: true, hasPassword: true), AppRoutes.confirmEmail), isNull);
    expect(go(const AuthGate(signedIn: true, newAccount: true), AppRoutes.confirmEmail), isNull);
    expect(go(out, AppRoutes.confirmEmail), AppRoutes.signIn, reason: 'and nothing is remembered');
  });

  test('a prepared link cannot lead out of the app', () {
    for (final from in ['https://example.com/x', '//example.com/x', 'designs', '/sign-in?from=/sign-in', '']) {
      expect(go(inside, Uri(path: '/sign-in', queryParameters: {'from': from}).toString()), AppRoutes.designs);
    }
  });

  test('addresses keep odd characters', () {
    expect(Uri.parse(AppRoutes.studio('a b/c')).pathSegments, ['pages', 'a b/c']);
    expect(Uri.parse(AppRoutes.design('x', occasionId: 'birthday')).queryParameters, {'occasion': 'birthday'});
  });
}
