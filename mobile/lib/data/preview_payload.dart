import 'models/details.dart';
import 'models/template.dart';
import 'repositories/backend.dart';
import 'repositories/user_backend.dart';

/// What `OvidSiEngine.mount` in the bundled preview page takes. [template] comes
/// from `previewTemplateProvider`. Without [details] the page shows sample
/// people.
Map<String, Object?> previewPayload({
  required TemplateSpec template,
  required TemplateRepository templates,
  Details? details,
  UserBackend? user,
  bool watermark = true,
}) => {
  'template': template.json,
  'details': ?details?.toFirestore(),
  'watermark': watermark,
  if (details != null && user != null)
    'photos': {
      for (final id in {...details.photos, details.cover})
        if (id.isNotEmpty) id: '${user.photos.urlOf(id)}',
    },
  'assets': {
    for (final id in template.layers.map((layer) => layer.assetId).nonNulls)
      id: '${templates.assetUrl(id)}',
  },
};
