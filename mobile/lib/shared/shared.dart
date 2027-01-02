/// What several screens need, in one import. Screens also import `core/core.dart` and `data/data.dart`, and
/// `app/routes.dart` to move between screens.
///
/// - The ground of a screen: [ArtPage], with [PageBar] on full screens and [ScreenTitle] on tabs; [SectionHeading].
/// - A design: [TemplateCard] and [TemplateCard.hero], [TemplatePoster], [TierMark], [LockedNote],
///   [TemplateCardSkeleton], and the pictures and light of a design in [TemplateArtwork].
/// - What a screen shows when it has nothing else: [LoadingView], [StateView], [StateView.failure], [AsyncView], and
///   [StateNote] above content that could not be refreshed.
/// - Doing things: [SaveIndicator], [askFirst], [attempt], [shareInvitation], [copyLink], [openWeb].
/// - The rest: [BrandMark], [KeptImage] for pictures from the server, [StoredChoices] and [glassLevelProvider], and
///   [BrokenPart], which main() shows where a part of a screen failed to build.
library;

export 'actions.dart';
export 'art_page.dart';
export 'artwork.dart' show TemplateArtwork;
export 'brand_mark.dart';
export 'headings.dart';
export 'kept_image.dart';
export 'poster_names.dart' show PosterNames;
export 'save_indicator.dart';
export 'state_view.dart';
export 'stored_choices.dart';
export 'template_card.dart';
export 'template_poster.dart';
export 'tier_mark.dart';
