/// Which links of a page may be followed from the preview. The page never leaves its web view; a link that is let
/// through opens outside the app, in the maps, phone or browser app of the person.
library;

/// What became of a link that was pressed in the page.
enum LinkKind {
  /// Directions to the venue, a function or a place nearby.
  map,

  /// A call to, or a chat with, the person guests can ask.
  phone,

  /// The film the hosts linked.
  film,

  /// Anything else, such as the calendar button: it works on the live page and stays shut here.
  none,
}

/// The kind of [url], as the engine writes its links (`web/engine/page/links.js`). [film] is the film link of the
/// invitation on the screen: only that one address is let through as a film.
LinkKind linkKind(String url, {String film = ''}) {
  final uri = Uri.tryParse(url);
  if (uri == null) return LinkKind.none;
  if (uri.isScheme('tel')) {
    return !uri.hasAuthority && RegExp(r'^\+?[0-9]{3,20}$').hasMatch(uri.path) ? LinkKind.phone : LinkKind.none;
  }
  if (!_isPlainHttps(uri)) return LinkKind.none;
  if (uri.host == 'www.google.com' && uri.path == '/maps/search/') return LinkKind.map;
  if (uri.host == 'wa.me' && RegExp(r'^/[0-9]{5,20}$').hasMatch(uri.path) && !uri.hasQuery) return LinkKind.phone;
  final wanted = Uri.tryParse(film.trim());
  if (wanted != null && _isPlainHttps(wanted) && _same(wanted, uri)) return LinkKind.film;
  return LinkKind.none;
}

bool _isPlainHttps(Uri uri) =>
    uri.isScheme('https') && uri.host.isNotEmpty && uri.userInfo.isEmpty && (!uri.hasPort || uri.port == 443);

/// A web view hands back an address in its own spelling: a bare host gets a slash, letters of the host turn small.
bool _same(Uri a, Uri b) =>
    a.host.toLowerCase() == b.host.toLowerCase() &&
    _path(a) == _path(b) &&
    a.query == b.query &&
    a.fragment == b.fragment;

String _path(Uri uri) {
  final path = uri.path.isEmpty ? '/' : uri.path;
  try {
    return Uri.decodeComponent(path);
  } on ArgumentError {
    return path;
  }
}
