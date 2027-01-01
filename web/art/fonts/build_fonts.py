"""Builds the OvidSi font files from the google/fonts sources.

    python3 build_fonts.py <source folder> [key ...]

With keys only those families are built again. The source folder holds the TTFs named in SOURCES plus their OFL texts as <family folder>.OFL.txt.
Anything missing is downloaded from github.com/google/fonts. Needs: pip install fonttools brotli

Writes web/assets/fonts/*.woff2 (Latin and Devanagari apart, so a page only loads what it shows),
mobile/assets/fonts/*.ttf (one static file per weight, both scripts), and LICENSES.md next to both.
The files are renamed inside ("OV ...") because several sources carry a Reserved Font Name.
"""
import json
import sys
import urllib.parse
import urllib.request
from pathlib import Path

from fontTools.subset import Options, Subsetter
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont

ROOT = Path(__file__).resolve().parents[3]
WEB, MOBILE = ROOT / "web/assets/fonts", ROOT / "mobile/assets/fonts"
GITHUB = "https://raw.githubusercontent.com/google/fonts/main/ofl"

# key: (internal and CSS family, original name, google/fonts folder, {weight: (file, fixed axes)})
SOURCES = {
    "playfair": ("OV Classic", "Playfair Display", "playfairdisplay", {w: ("PlayfairDisplay[wght].ttf", {}) for w in (500, 600)}),
    "cinzel": ("OV Roman", "Cinzel", "cinzel", {w: ("Cinzel[wght].ttf", {}) for w in (500, 600)}),
    "great_vibes": ("OV Vow", "Great Vibes", "greatvibes", {400: ("GreatVibes-Regular.ttf", None)}),
    "cormorant": ("OV Garden", "Cormorant Garamond", "cormorantgaramond", {w: ("CormorantGaramond[wght].ttf", {}) for w in (500, 600)}),
    "marcellus": ("OV Temple", "Marcellus", "marcellus", {400: ("Marcellus-Regular.ttf", None)}),
    "italiana": ("OV Atelier", "Italiana", "italiana", {400: ("Italiana-Regular.ttf", None)}),
    "pinyon": ("OV Letter", "Pinyon Script", "pinyonscript", {400: ("PinyonScript-Regular.ttf", None)}),
    "yeseva": ("OV Bloom", "Yeseva One", "yesevaone", {400: ("YesevaOne-Regular.ttf", None)}),
    "bodoni": ("OV Vogue", "Bodoni Moda", "bodonimoda", {w: ("BodoniModa[opsz,wght].ttf", {"opsz": 28}) for w in (500, 600)}),
    "limelight": ("OV Deco", "Limelight", "limelight", {400: ("Limelight-Regular.ttf", None)}),
    "fredoka": ("OV Play", "Fredoka", "fredoka", {w: ("Fredoka[wdth,wght].ttf", {"wdth": 100}) for w in (500, 600)}),
    "baloo": ("OV Gola", "Baloo 2", "baloo2", {w: ("Baloo2[wght].ttf", {}) for w in (500, 600)}),
    "rozha": ("OV Mahal", "Rozha One", "rozhaone", {400: ("RozhaOne-Regular.ttf", None)}),
    "tiro": ("OV Patra", "Tiro Devanagari Hindi", "tirodevanagarihindi", {400: ("TiroDevanagariHindi-Regular.ttf", None)}),
    "amita": ("OV Kalam", "Amita", "amita", {400: ("Amita-Regular.ttf", None), 700: ("Amita-Bold.ttf", None)}),
    "jakarta": ("OV Sans", "Plus Jakarta Sans", "plusjakartasans", {w: ("PlusJakartaSans[wght].ttf", {}) for w in (400, 500, 600, 700)}),
    "mukta": ("OV Hindi Sans", "Mukta", "mukta", {400: ("Mukta-Regular.ttf", None), 600: ("Mukta-SemiBold.ttf", None)}),
}

LATIN = [
    *range(0x20, 0x7F), *range(0xA0, 0x180), *range(0x218, 0x21C), 0x2C6, 0x2DA, 0x2DC,
    *range(0x1E62, 0x1E64), *range(0x2010, 0x2016), *range(0x2018, 0x201F), 0x2020, 0x2021, 0x2022, 0x2026,
    0x2032, 0x2033, 0x2039, 0x203A, 0x2044, 0x20AC, 0x20B9, 0x2122, 0x2212, 0xD7,
]
DEVANAGARI = [*range(0x900, 0x980), *range(0x1CD0, 0x1CFA), 0x200C, 0x200D, 0x25CC, *range(0xA830, 0xA83A), *range(0xA8E0, 0xA900)]


# Digits and signs that stand between Devanagari words, so a Hindi page needs no Latin file for them.
SIGNS = [*range(0x20, 0x41), 0xB7, 0x2013, 0x2014, 0x2018, 0x2019, 0x201C, 0x201D, 0x2026]


def fetch(folder, name, target):
    if not target.exists():
        url = f"{GITHUB}/{folder}/{urllib.parse.quote(name)}"
        target.write_bytes(urllib.request.urlopen(url, timeout=60).read())
    return target


def static(path, weight, axes):
    font = TTFont(path, recalcTimestamp=False)
    if axes is None:
        return font
    return instantiateVariableFont(font, {**axes, "wght": weight}, inplace=True)


def subset(font, codepoints):
    options = Options()
    options.layout_features += ["lnum", "pnum", "tnum"]
    options.hinting = False
    options.name_IDs = [0, 1, 2, 3, 4, 5, 6, 13, 14, 16, 17]
    options.notdef_outline = True
    cutter = Subsetter(options)
    cutter.populate(unicodes=codepoints)
    cutter.subset(font)
    return font


def rename(font, family, weight, credit):
    table, style = font["name"], {400: "Regular", 500: "Medium", 600: "SemiBold", 700: "Bold"}[weight]
    table.names = [n for n in table.names if n.nameID in (0, 13, 14)]
    postscript = f"{family.replace(' ', '')}-{style}"
    values = {1: family if weight == 400 else f"{family} {style}", 2: "Regular", 3: f"OvidSi;{postscript}", 4: f"{family} {style}",
              5: f"Version 1.0; subset of {credit}", 6: postscript, 16: family, 17: style}
    for name_id, value in values.items():
        table.setName(value, name_id, 3, 1, 0x409)
    font["OS/2"].usWeightClass = weight


def main(source, chosen):
    source.mkdir(parents=True, exist_ok=True)
    for folder, pattern in ((WEB, "*.woff2"), (MOBILE, "*.ttf")):
        folder.mkdir(parents=True, exist_ok=True)
        for old in folder.glob(pattern):
            if not chosen or old.name.split("-")[0] in chosen:
                old.unlink()
    sizes, licences = {}, []
    for key, (family, original, folder, weights) in SOURCES.items():
        text = fetch(folder, "OFL.txt", source / f"{folder}.OFL.txt").read_text("utf-8-sig").strip()
        licences.append((key, family, original, folder, text))
        for weight, (name, axes) in weights.items() if not chosen or key in chosen else ():
            path = fetch(folder, name, source / name)
            covered = set(TTFont(path).getBestCmap())
            jobs = [("latin", LATIN, "woff2")]
            if 0x915 in covered:
                jobs.append(("deva", DEVANAGARI + SIGNS, "woff2"))
            jobs.append(("all", LATIN + DEVANAGARI, "ttf"))
            for part, points, kind in jobs:
                font = subset(static(path, weight, axes), [p for p in points if p in covered])
                rename(font, family, weight, original)
                if kind == "woff2":
                    font.flavor = "woff2"
                    out = WEB / f"{key}-{weight}-{part}.woff2"
                else:
                    out = MOBILE / f"{key}-{weight}.ttf"
                font.save(out)
                sizes[out.name] = out.stat().st_size
    write_licences(licences)
    print(json.dumps(sizes, indent=1))


def write_licences(items):
    lines = ["# Fonts and their licences", "",
             "Every font here is under the SIL Open Font License 1.1. The files are subsets made by `web/art/fonts/build_fonts.py`",
             "and carry an OvidSi name inside, as the licence asks of changed versions of fonts with a Reserved Font Name.", "",
             "| Key | Name in our files | Original | Source |", "| --- | --- | --- | --- |"]
    lines += [f"| `{k}` | {fam} | {orig} | https://github.com/google/fonts/tree/main/ofl/{folder} |" for k, fam, orig, folder, _ in items]
    for _, _, original, _, text in items:
        lines += ["", f"## {original}", "", "```text", text, "```"]
    for folder in (WEB, MOBILE):
        (folder / "LICENSES.md").write_text("\n".join(lines) + "\n", "utf-8")


if __name__ == "__main__":
    main(Path(sys.argv[1]), set(sys.argv[2:]))
