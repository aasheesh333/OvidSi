import 'models/details.dart';
import 'models/registry.dart';
import 'models/template.dart';
import 'models/vocabulary.dart';
import 'repositories/backend.dart';
import 'repositories/user_backend.dart';

/// What `OvidSiEngine.mount` in the bundled preview page takes: the design
/// itself, the categories it may need, and where its pictures are. So a design
/// made in the admin panel is shown like one that came with the app.
///
/// [template] comes from `previewTemplateProvider`. Without [details] the page
/// shows sample people, for [occasion] or else for the first occasion of the
/// design. Pictures are named by their address on the server; offline the page
/// shows those its web view has kept, and the colours of the design for the
/// others.
Map<String, Object?> previewPayload({
  required TemplateSpec template,
  required TemplateRepository templates,
  Details? details,
  Occasion? occasion,
  UserBackend? user,
  bool watermark = true,
  Registry? registry,
}) {
  final known = registry ?? Registry.current;
  final shown = details?.occasion ?? occasion;
  // Of the answers to the questions of designs, those of this one come first.
  final filled = details?.keepingExtra(
    template.extraFields.map((question) => question.key),
  );
  return {
    'template': template.json,
    'details': ?filled?.toFirestore(),
    if (details == null) 'occasion': ?occasion?.id,
    // Categories made in the admin panel, which the page cannot know itself.
    'categories': [
      for (final id in {?shown?.id, for (final o in template.occasions) o.id})
        ?known.added[id],
    ],
    'watermark': watermark,
  if (details != null && user != null)
    'photos': {
      for (final id in {...details.photos, details.cover})
        if (id.isNotEmpty) id: '${user.photos.urlOf(id)}',
    },
    'assets': {
      for (final id in template.assetIds) id: '${templates.assetUrl(id)}',
    },
  };
}
