import 'dart:async';

import 'package:material_ui/material_ui.dart';

import '../core/core.dart';

/// Shows the whole kit over one artwork: `flutter run -t lib/dev/glass_gallery.dart`.
Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  await GlassShader.load();
  runApp(const GlassGalleryApp(artworks: _bundled));
}

@immutable
class GalleryArtwork {
  const GalleryArtwork({required this.name, required this.painting, required this.blur, required this.palette});
  final String name;
  final ImageProvider painting, blur;
  final AmbientPalette palette;
}

const _bundled = [
  GalleryArtwork(
    name: 'Emerald Noor Nikah',
    painting: AssetImage('assets/posters/emerald_noor_nikah.webp'),
    blur: AssetImage('assets/blur/emerald_noor_nikah.webp'),
    palette: AmbientPalette(
      wash: Color(0xFF78A574),
      deep: Color(0xFF0E2A18),
      accent: Color(0xFFD9A441),
      onDeep: OvColors.ink,
    ),
  ),
  GalleryArtwork(
    name: 'Sacred Mandir Classic',
    painting: AssetImage('assets/posters/sacred_mandir_classic.webp'),
    blur: AssetImage('assets/blur/sacred_mandir_classic.webp'),
    palette: AmbientPalette.standard,
  ),
];

class GlassGalleryApp extends StatefulWidget {
  const GlassGalleryApp({super.key, required this.artworks, this.page = 0, this.level});
  final List<GalleryArtwork> artworks;
  final int page;
  final GlassLevel? level;

  @override
  State<GlassGalleryApp> createState() => _GlassGalleryAppState();
}

class _GlassGalleryAppState extends State<GlassGalleryApp> {
  late GlassLevel? _level = widget.level;

  @override
  Widget build(BuildContext context) => GlassSettings(
    level: _level,
    child: MaterialApp(
      debugShowCheckedModeBanner: false,
      theme: buildOvTheme(),
      home: _Gallery(
        artworks: widget.artworks,
        page: widget.page,
        level: _level,
        onLevel: (level) => setState(() => _level = level),
      ),
    ),
  );
}

class _Gallery extends StatefulWidget {
  const _Gallery({required this.artworks, required this.page, required this.level, required this.onLevel});
  final List<GalleryArtwork> artworks;
  final int page;
  final GlassLevel? level;
  final ValueChanged<GlassLevel> onLevel;

  @override
  State<_Gallery> createState() => _GalleryState();
}

class _GalleryState extends State<_Gallery> {
  late int _page = widget.page;
  int _art = 0;

  @override
  Widget build(BuildContext context) {
    final art = widget.artworks[_art];
    return Scaffold(
      resizeToAvoidBottomInset: false,
      body: ArtworkBackdrop(
        image: art.blur,
        palette: art.palette,
        child: Stack(
          children: [
            Positioned.fill(
              child: switch (_page) {
                0 => _CardsPage(
                  key: const ValueKey('cards'),
                  artworks: widget.artworks,
                  current: _art,
                  onPick: (i) => setState(() => _art = i),
                ),
                1 => _StudioPage(key: const ValueKey('studio'), art: art),
                _ => _MorePage(key: const ValueKey('more'), level: widget.level, onLevel: widget.onLevel),
              },
            ),
            Positioned(
              left: 20,
              right: 20,
              bottom: 22,
              child: DropletTabBar(
                tabs: const [
                  DropletTab(icon: OvIcons.sparkles, label: 'Templates'),
                  DropletTab(icon: OvIcons.bookHeart, label: 'My Pages'),
                  DropletTab(icon: OvIcons.userRound, label: 'Account'),
                ],
                index: _page,
                onChanged: (i) => setState(() => _page = i),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _CardsPage extends StatefulWidget {
  const _CardsPage({super.key, required this.artworks, required this.current, required this.onPick});
  final List<GalleryArtwork> artworks;
  final int current;
  final ValueChanged<int> onPick;

  @override
  State<_CardsPage> createState() => _CardsPageState();
}

class _CardsPageState extends State<_CardsPage> {
  String _tier = 'all', _style = 'all';

  @override
  Widget build(BuildContext context) {
    final layout = OvLayout.of(context);
    final gutter = EdgeInsets.symmetric(horizontal: layout.gutter);
    return ListView(
      padding: EdgeInsets.only(top: layout.topInset + 30, bottom: 130),
      children: [
        Padding(
          padding: const EdgeInsets.symmetric(horizontal: 20),
          child: Row(
            children: [
              Expanded(child: Text('OvidSi', style: OvType.title.copyWith(fontSize: 22))),
              const GlassChip(label: '53 designs', icon: OvIcons.sparkles, color: OvColors.gold),
            ],
          ),
        ),
        Padding(padding: const EdgeInsets.fromLTRB(20, 18, 20, 18), child: const OvHeading.display('Invitations')),
        SizedBox(
          height: 360,
          child: ListView(
            scrollDirection: Axis.horizontal,
            padding: const EdgeInsets.fromLTRB(20, 0, 20, 24),
            clipBehavior: Clip.none,
            children: [
              for (final (i, art) in widget.artworks.indexed)
                Padding(
                  padding: const EdgeInsets.only(right: 14),
                  child: _Poster(art: art, selected: i == widget.current, onPressed: () => widget.onPick(i)),
                ),
            ],
          ),
        ),
        Padding(
          padding: gutter,
          child: GlassCard(
            radius: 32,
            padding: const EdgeInsets.fromLTRB(12, 12, 16, 12),
            onPressed: () => _openSheet(context, widget.artworks[widget.current]),
            semanticLabel: 'Fill once, see it on every design',
            child: Row(
              children: [
                const GlassSurface(
                  tone: GlassTone.clear,
                  shape: GlassShape.pill,
                  child: SizedBox.square(
                    dimension: 48,
                    child: Center(child: OvIcon(OvIcons.slidersHorizontal, size: 21, color: OvColors.gold)),
                  ),
                ),
                const SizedBox(width: 13),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text('Fill once, see it on every design', style: OvType.cardTitle),
                      Text('Ananya & Rohan, 18 December 2027', style: OvType.caption),
                    ],
                  ),
                ),
                const OvIcon(OvIcons.chevronRight, size: 20),
              ],
            ),
          ),
        ),
        const SizedBox(height: 20),
        Padding(
          padding: gutter,
          child: GlassSegmented(
            label: 'Show',
            tone: GlassTone.smoked,
            options: const {'all': 'All 53', 'free': 'Free 22', 'pro': 'Pro 31'},
            value: _tier,
            onChanged: (v) => setState(() => _tier = v),
          ),
        ),
        const SizedBox(height: 10),
        GlassChipRow(
          label: 'Style',
          options: const {
            'all': 'All',
            'temple': 'Sacred temple',
            'palace': 'Royal palace',
            'nikah': 'Nikah and walima',
            'floral': 'Classic floral',
          },
          value: _style,
          onChanged: (v) => setState(() => _style = v),
        ),
        const SizedBox(height: 14),
        Padding(
          padding: gutter,
          child: SkeletonGroup(
            child: GridView.count(
              shrinkWrap: true,
              padding: EdgeInsets.zero,
              physics: const NeverScrollableScrollPhysics(),
              crossAxisCount: layout.gridColumns,
              mainAxisSpacing: 12,
              crossAxisSpacing: 12,
              childAspectRatio: .72,
              children: List.filled(4, const Skeleton(shape: GlassShape(32))),
            ),
          ),
        ),
      ],
    );
  }
}

void _openSheet(BuildContext context, GalleryArtwork art) => showGlassSheet<void>(
  context,
  label: art.name,
  builder: (context) => Column(
    crossAxisAlignment: CrossAxisAlignment.stretch,
    children: [
      Row(
        children: [
          ClipRSuperellipse(
            borderRadius: BorderRadius.circular(26),
            child: Image(image: art.painting, width: 112, height: 150, fit: BoxFit.cover),
          ),
          const SizedBox(width: 16),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              spacing: 6,
              children: [
                OvHeading(art.name),
                const Text('Nikah and walima'),
                Row(
                  spacing: 6,
                  children: [
                    const OvIcon(OvIcons.check, size: 16, weight: 2.2, color: OvColors.goldStrong),
                    Text('Free', style: OvType.cardTitle.copyWith(fontSize: 13, color: OvColors.goldStrong)),
                  ],
                ),
              ],
            ),
          ),
        ],
      ),
      const SizedBox(height: 18),
      GlassButton(label: 'Preview with your details', icon: OvIcons.eye, onPressed: () => Navigator.pop(context)),
      const SizedBox(height: 10),
      GlassButton.secondary(label: 'Customize', icon: OvIcons.pencil, onPressed: () => Navigator.pop(context)),
    ],
  ),
);

class _Poster extends StatelessWidget {
  const _Poster({required this.art, required this.selected, required this.onPressed});
  final GalleryArtwork art;
  final bool selected;
  final VoidCallback onPressed;

  @override
  Widget build(BuildContext context) => GlassPressable(
    onPressed: onPressed,
    semanticLabel: art.name,
    selected: selected,
    shape: const GlassShape(40),
    child: SizedBox(
      width: 266,
      height: 336,
      child: GlassStill(
        image: art.blur,
        child: ClipRSuperellipse(
          borderRadius: BorderRadius.circular(40),
          child: Stack(
            fit: StackFit.expand,
            children: [
              Image(image: art.painting, fit: BoxFit.cover),
              Positioned(
                left: 10,
                right: 10,
                bottom: 10,
                child: GlassSurface(
                  shape: const GlassShape(30),
                  padding: const EdgeInsets.fromLTRB(18, 9, 9, 9),
                  child: Row(
                    children: [
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(art.name, maxLines: 2, overflow: TextOverflow.ellipsis, style: OvType.cardTitle),
                            Text(
                              'Nikah and walima',
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                              style: OvType.caption,
                            ),
                          ],
                        ),
                      ),
                      const GlassSurface(
                        tone: GlassTone.amber,
                        shape: GlassShape.pill,
                        child: SizedBox.square(
                          dimension: 50,
                          child: Center(child: OvIcon(OvIcons.arrowUpRight, weight: 2)),
                        ),
                      ),
                    ],
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
    ),
  );
}

class _StudioPage extends StatefulWidget {
  const _StudioPage({super.key, required this.art});
  final GalleryArtwork art;

  @override
  State<_StudioPage> createState() => _StudioPageState();
}

class _StudioPageState extends State<_StudioPage> {
  final _slug = TextEditingController(text: 'ananya-rohan');
  final _blessing = TextEditingController(text: 'With the blessings of our elders and family');
  int _section = 0;
  String _side = 'both';
  bool _countdown = true, _scratch = false;
  double? _progress;
  bool _done = false;
  Timer? _timer;

  void _publish() {
    setState(() => _progress = 0);
    _timer = Timer.periodic(const Duration(milliseconds: 260), (timer) {
      setState(() => _progress = (_progress! + .08).clamp(0, 1).toDouble());
      if (_progress == 1) {
        timer.cancel();
        setState(() => _done = true);
      }
    });
  }

  @override
  void dispose() {
    _timer?.cancel();
    _slug.dispose();
    _blessing.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final layout = OvLayout.of(context);
    return Stack(
      children: [
        Positioned(
          left: 0,
          right: 0,
          top: 0,
          height: 522,
          child: GlassStill(
            image: widget.art.painting,
            child: Stack(
              fit: StackFit.expand,
              children: [
                ShaderMask(
                  blendMode: BlendMode.dstIn,
                  shaderCallback: (area) => const LinearGradient(
                    begin: Alignment.topCenter,
                    end: Alignment.bottomCenter,
                    colors: [Color(0xFF000000), Color(0x00000000)],
                    stops: [.62, .84],
                  ).createShader(area),
                  child: Image(image: widget.art.painting, fit: BoxFit.cover),
                ),
                const Positioned(left: 30, top: 122, child: WaterDrop(size: 78)),
                const Positioned(right: 42, top: 190, child: WaterDrop(size: 58, phase: .3)),
                const Positioned(left: 66, top: 222, child: WaterDrop(size: 30, phase: .6)),
              ],
            ),
          ),
        ),
        Positioned(
          left: layout.gutter,
          right: layout.gutter,
          top: layout.topInset + 30,
          child: GlassGroup(
            child: Row(
              spacing: 10,
              children: [
                GlassIconButton(icon: OvIcons.chevronLeft, label: 'Back', floating: true, onPressed: () {}),
                Expanded(
                  child: GlassSurface(
                    floating: true,
                    live: true,
                    shape: GlassShape.pill,
                    padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 6),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text('Studio', style: OvType.cardTitle),
                        Text(widget.art.name, maxLines: 1, overflow: TextOverflow.ellipsis, style: OvType.caption),
                      ],
                    ),
                  ),
                ),
                GlassIconButton(
                  icon: OvIcons.save,
                  label: 'Save draft',
                  floating: true,
                  onPressed: () => GlassToast.show(context, 'Draft saved', kind: GlassToastKind.success),
                ),
              ],
            ),
          ),
        ),
        Positioned(
          left: 10,
          right: 10,
          top: 320,
          bottom: 100,
          child: GlassSurface(
            live: true,
            shape: const GlassShape(42),
            child: const GlassShape(42).clipChild(
              ListView(
                padding: const EdgeInsets.fromLTRB(12, 12, 12, 20),
                children: [
                  DropletSlider(
                    label: 'Sections',
                    sections: const [
                      DropletTab(icon: OvIcons.link, label: 'Live link'),
                      DropletTab(icon: OvIcons.heart, label: 'Names'),
                      DropletTab(icon: OvIcons.calendarHeart, label: 'Date and venue'),
                      DropletTab(icon: OvIcons.shirt, label: 'Guests'),
                      DropletTab(icon: OvIcons.image, label: 'Portrait'),
                      DropletTab(icon: OvIcons.partyPopper, label: 'Events'),
                      DropletTab(icon: OvIcons.wandSparkles, label: 'Extras'),
                    ],
                    index: _section,
                    onChanged: (i) => setState(() => _section = i),
                  ),
                  const SizedBox(height: 14),
                  EntranceStagger(
                    gap: 10,
                    children: [
                      Padding(
                        padding: const EdgeInsets.symmetric(horizontal: 4),
                        child: const OvHeading('Your live address'),
                      ),
                      GlassField(
                        label: 'Page address',
                        controller: _slug,
                        prefix: 'https://',
                        suffix: '.ovidsi.com',
                        autocorrect: false,
                      ),
                      GlassSegmented(
                        label: 'Order of names',
                        options: const {'both': 'Both families', 'first': 'First side', 'second': 'Second side'},
                        value: _side,
                        onChanged: (v) => setState(() => _side = v),
                      ),
                      GlassField(
                        label: 'Blessing',
                        controller: _blessing,
                        minLines: 2,
                        maxLines: 5,
                        maxLength: 80,
                        helper: 'Shown above the names',
                      ),
                      const GlassField(label: 'Dress code', error: 'Please keep this under 300 letters'),
                      GlassToggleRow(
                        title: 'Countdown',
                        detail: 'Ticks down to the day',
                        value: _countdown,
                        onChanged: (v) => setState(() => _countdown = v),
                      ),
                      GlassToggleRow(
                        title: 'Scratch to reveal the date',
                        detail: 'Guests scratch to see the date',
                        value: _scratch,
                        onChanged: (v) => setState(() => _scratch = v),
                      ),
                      LiquidFillButton(
                        label: 'Publish',
                        icon: OvIcons.send,
                        workingLabel: 'Publishing your page',
                        doneLabel: 'Your page is live',
                        progress: _progress,
                        done: _done,
                        onPressed: _publish,
                      ),
                    ],
                  ),
                ],
              ),
            ),
          ),
        ),
      ],
    );
  }
}

class _MorePage extends StatelessWidget {
  const _MorePage({super.key, required this.level, required this.onLevel});
  final GlassLevel? level;
  final ValueChanged<GlassLevel> onLevel;

  @override
  Widget build(BuildContext context) {
    final layout = OvLayout.of(context);
    return ListView(
      padding: EdgeInsets.fromLTRB(layout.contentGutter, layout.topInset + 40, layout.contentGutter, 130),
      children: [
        EntranceStagger(
          children: [
            const Padding(padding: EdgeInsets.symmetric(horizontal: 6), child: OvHeading.display('Account')),
            GlassCard(
              radius: 42,
              padding: const EdgeInsets.fromLTRB(20, 26, 20, 24),
              child: Column(
                spacing: 6,
                children: [
                  const SizedBox.square(dimension: 104, child: _Initial()),
                  const SizedBox(height: 4),
                  Text('Ananya Sharma', style: OvType.cardTitle.copyWith(fontSize: 21)),
                  const Text('ananya@example.com'),
                ],
              ),
            ),
            Row(
              spacing: 12,
              children: [
                for (final (n, l) in const [('2', 'Saved pages'), ('1', 'Live page')])
                  Expanded(
                    child: GlassCard(
                      radius: 34,
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        spacing: 6,
                        children: [
                          Text(n, style: OvType.figure),
                          Text(l),
                        ],
                      ),
                    ),
                  ),
              ],
            ),
            GlassCard(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                spacing: 12,
                children: [
                  Text('Glass effects', style: OvType.cardTitle),
                  GlassSegmented(
                    label: 'Glass effects',
                    options: const {GlassLevel.full: 'Full', GlassLevel.balanced: 'Balanced', GlassLevel.off: 'Off'},
                    value: level ?? GlassSettings.levelOf(context),
                    onChanged: onLevel,
                  ),
                  GlassButton.secondary(
                    label: 'Ask something',
                    icon: OvIcons.circleHelp,
                    onPressed: () => showGlassDialog<bool>(
                      context,
                      title: 'Take this page down?',
                      message: 'Guests who open the link will see that it is no longer available.',
                      icon: OvIcons.cloudOff,
                      actions: const [
                        GlassDialogAction('Take it down', value: true, kind: GlassButtonKind.primary),
                        GlassDialogAction('Keep it', value: false),
                      ],
                    ),
                  ),
                  const Row(
                    mainAxisAlignment: MainAxisAlignment.spaceEvenly,
                    children: [
                      GlassProgressRing(value: .68, size: 52, child: Text('68')),
                      GlassProgressRing(size: 44),
                      GlassChip(label: 'Live', dot: OvColors.live),
                    ],
                  ),
                ],
              ),
            ),
            Center(
              child: GlassButton.quiet(
                label: 'Sign out',
                icon: OvIcons.logOut,
                color: OvColors.danger,
                onPressed: () {},
              ),
            ),
          ],
        ),
      ],
    );
  }
}

class _Initial extends StatelessWidget {
  const _Initial();

  @override
  Widget build(BuildContext context) => GlassSurface(
    tone: GlassTone.amber,
    shape: GlassShape.pill,
    gloss: true,
    child: Center(
      child: Text('A', style: OvType.display.copyWith(fontSize: 46, color: const Color(0xFF4A2208))),
    ),
  );
}
