#!/usr/bin/env python3
"""Imports the Bozak archive into the site.

Reads the archive folders (BOZAK_SOURCE, below), and for every PDF and picture it:
  - copies the PDF unchanged to site/bozak/files/<collection>/<slug>.pdf
  - saves a picture for the web (at most 3000 px on its long side) to site/bozak/files/<collection>/<slug>.jpg/.png
  - renders a cover thumbnail (600 px wide) to site/images/bozak/<collection>/<slug>.jpg
and writes the catalog, site-data/bozak.json, which the build turns into the /bozak pages.

Re-running it is safe: files already imported are kept (a cover is made only when there is none), and anything
edited by hand in site-data/bozak.json (a title, date, decade, topic or description) wins over what the script would
generate. New files in the source folders are added; the files of documents no longer there are deleted from the
site. Use --dry-run to print the catalog without writing anything, and --check-unused to list files the catalog no
longer uses.

Needs Python 3 with PyMuPDF (`pip install pymupdf`) and Pillow (`pip install pillow`).
Usage, from the repository root:  python scripts/import-bozak.py [--dry-run | --check-unused | --banner-only] [--source <folder>]
"""
import argparse
import hashlib
import html
import json
import re
import shutil
import subprocess
import sys
from pathlib import Path

import pymupdf
from PIL import Image, ImageDraw, ImageOps, ImageStat

REPO = Path(__file__).resolve().parent.parent
BOZAK_SOURCE = Path(r"C:/Users/MartinLabs/OneDrive/Documents/Bozak Speakers/Documents")
CATALOG = REPO / "site-data" / "bozak.json"
FILES = REPO / "site" / "bozak" / "files"
THUMBS = REPO / "site" / "images" / "bozak"
# Pictures added here rather than in the archive folders on the computer, laid out like them
# (site-data/bozak-additions/Technical Information/...). In a photo set they come first.
ADDITIONS = REPO / "site-data" / "bozak-additions"
MAX_SIDE = 3000
THUMB_WIDTH = 600

# The collections, in order. A file found in two (the same bytes) is kept in the first only. "only_top" reads
# a folder's own files without its subfolders; "skip" leaves subfolders out (they are collections of their own).
COLLECTIONS = [
    {"key": "brochures", "sources": [("Brochures", False)]},
    {"key": "price-lists", "sources": [("Library/Price Lists", False)]},
    {"key": "interviews", "sources": [("Library/Rudy info and interviews", False)]},
    {"key": "manuals", "sources": [("Technical Information/Operating Manuals and Schematics", False)]},
    {"key": "library", "sources": [("Technical Information", False), ("Library", True)],
     "skip": ["Technical Information/Operating Manuals and Schematics", "Technical Information/Driver Information"]},
]
DRIVER_SOURCE = "Technical Information/Driver Information"

# The Technical Library's topics, from the first folder under the source; files at the top are articles and papers.
TOPICS = {
    "Technical Information/Biamping": "Bi-amping",
    "Technical Information/Building Plans": "Building plans",
    "Technical Information/Crossover Networks Active or Passive": "Crossovers",
    "Technical Information/Patents": "Patents",
}
DEFAULT_TOPIC = "Articles & papers"

# Folders whose pictures are one photo set (a gallery) rather than separate entries; their PDFs stay separate.
GALLERY_FOLDERS = {
    "Technical Information/Crossover Networks Active or Passive/N103": "N-103 crossover photos",
    "Technical Information/Crossover Networks Active or Passive/N104": "N-104 crossover photos",
    "Technical Information/Crossover Networks Active or Passive/N105": "N-105 crossover photos and schematics",
    "Technical Information/Crossover Networks Active or Passive/N106": "N-106 crossover photos and schematics",
    "Technical Information/Crossover Networks Active or Passive/N107": "N-107 crossover photos",
    "Technical Information/Crossover Networks Active or Passive/Tobin": "Tobin crossover modification",
    "Technical Information/Crossover Networks Active or Passive/N10102": "N-10102 crossover photos",
    "Technical Information/Crossover Networks Active or Passive/N102": "N-102 crossover photos",
}
# Pictures that are pages of one document: a gallery named here, from files whose names start alike.
GALLERY_PREFIXES = [
    ("Technical Information/Building Plans", "Building the B-305", "Building the B-305"),
    ("Technical Information/Building Plans", "Building the B-310-310A", "Building the B-310 and B-310A"),
    ("Technical Information/Building Plans", "Building the Bozak E-300", "Building the Bozak E-300"),
    ("Technical Information/Crossover Networks Active or Passive/misc", "Symphony-p", "Symphony crossover network"),
    ("Technical Information", "mc7200perfcharts", "McIntosh MC7200 performance charts"),
]
# Files left out: duplicates under another name, and stray files.
EXCLUDE = {
    # crossover photos taken off the Crossovers page (2026-12-10)
    "Technical Information/Crossover Networks Active or Passive/N102/N-102T_800_2500.jpg",
    "Technical Information/Crossover Networks Active or Passive/N103/LargeCoil_Dimension1.jpg",
    "Technical Information/Crossover Networks Active or Passive/N103/LargeCoil_Dimension2.jpg",
    "Technical Information/Crossover Networks Active or Passive/N103/N-103T_400_2500hz.jpg",
    "Technical Information/Crossover Networks Active or Passive/N103/N103_6mH_Coil.jpg",
    "Technical Information/Crossover Networks Active or Passive/N104/N-104T.jpg",
    "Technical Information/Crossover Networks Active or Passive/N104/N-104T Photo.jpg",
    "Technical Information/Crossover Networks Active or Passive/N106/c0_1.jpg",
    "Technical Information/Crossover Networks Active or Passive/N106/DSCN0848.jpg",
    "Technical Information/Crossover Networks Active or Passive/N106/jumper+panel.jpg",
    "Technical Information/Crossover Networks Active or Passive/N106/N-106c.jpg",
    "Technical Information/Crossover Networks Active or Passive/N106/N-106C_Photo.JPG",
    "Technical Information/Crossover Networks Active or Passive/N107/Judy&#39;s N-107T&#39;s.jpg",
    "Technical Information/Bozak+E-4000+Assembly.pdf",            # the same document is in Building Plans
    "Technical Information/Crossover Networks Active or Passive/N103/TopView_N103.jpg",  # same picture as SidebySide
}

# Entries taken out of the archive on purpose, by their source (a file, or a photo set's folder or name prefix).
REMOVED = {
    "Technical Information/1967 Damping Debate.pdf",
    "Technical Information/1975 Damping Damping Factor and Damn Nonsense Floyd Toole.pdf",
    "Technical Information/_Grouplbs_Bozak&McIntosh_System.pdf",
    "Technical Information/mc7200perfcharts",
    "Technical Information/Biamping/Bi-Amp Switching.jpg",
    "Technical Information/Biamping/Judy_Biamped_B410_B4000_Hookup.pdf",
    "Technical Information/Biamping/Bi-amp_B-4000.pdf",
    "Technical Information/Biamping/Bi Amp N106B.pdf",
    "Technical Information/Biamping/Convertible bi-singlewiring diagram.pdf",
    "Technical Information/Biamping/BozakSingle_BiampTerms&#39;78.jpg",
    "Technical Information/Building Plans/Grill Cloth Replacement.pdf",
    "Technical Information/Crossover Networks Active or Passive/misc/n_a.jpg",
    "Technical Information/Crossover Networks Active or Passive/misc/B-4000-circuit.gif",
    "Technical Information/Crossover Networks Active or Passive/misc/1970s_BozakMultipleTerminal.pdf",
    "Technical Information/Crossover Networks Active or Passive/N107/Convertible N107T.pdf",
    "Technical Information/Crossover Networks Active or Passive/misc/IMG_1104.png",
    # taken off the Crossovers page: its bi-amping pictures, the crossover design paper and the Symphony network
    "Technical Information/Crossover Networks Active or Passive/misc/BozakOriginalBiTerm.jpg",
    "Technical Information/Crossover Networks Active or Passive/misc/passive-biamp-configw.jpg",
    "Technical Information/Crossover Networks Active or Passive/misc/PassiveCrossoversMadeEasy.pdf",
    "Technical Information/Crossover Networks Active or Passive/misc/Symphony-p",
    "Technical Information/Crossover Networks Active or Passive/N104/N-104 & N-107 Crossover Refresh.pdf",
    # taken out of the Technical Library
    "Technical Information/Tweeter+goldwood-gt-322-more-info.pdf",
    "Technical Information/Biamping/BozakOriginalSingle_BiampTerms.jpg",
    "Technical Information/_23_1.jpg",
}

# The Crossovers page: the crossover documents and photos, by model, instead of in the Technical Library. Each model
# names its entries by their source (a file, or a photo set's folder or name prefix); an entry can be under several.
# Its documents (PDFs) keep a page of their own; its pictures and photo sets are shown on the Crossovers page.
_C = "Technical Information/Crossover Networks Active or Passive/"
CROSSOVERS = [
    {"key": "networks", "title": "Crossover networks", "models": [
        ("n-101", "N-101", [_C + "N101/N101.jpg"]),
        ("n-102", "N-102", [_C + "N102"]),
        ("n-103", "N-103", [_C + "N103"]),
        ("n-104", "N-104", ["Technical Information/N-104T+Symphony+Visual+Layout+for+POST.jpg", _C + "N104"]),
        ("n-105", "N-105", [_C + "N105"]),
        ("n-106", "N-106", [_C + "N106/N-106A Schematic.pdf", _C + "N106"]),
        ("n-107", "N-107", [_C + "N107"]),
        ("n-10102", "N-10102", [_C + "N10102/Bozak N-10102 Crossover.pdf", _C + "N10102"])]},
    {"key": "more", "title": "Modifications and more", "models": [
        ("tobin", "Tobin modification", [_C + "Tobin"]),
        ("e-4000-brightness", "E-4000 brightness control", [_C + "misc/Bozak+E-4000+BrightnessControl.jpg"])]},
]

# Titles and dates the file names do not give well. Keyed by the path under the source folder.
OVERRIDES = {
    "Brochures/1950-59/1949 First Bozak Published Brochure.jpg": {"title": "The first Bozak catalog"},
    "Brochures/1950-59/1955_Bozak B800_801 Speaker.jpg": {"title": "The Bozak B-800 and B-801"},
    "Brochures/1950-59/1958 BOZAK.pdf": {"title": "Bozak"},
    "Brochures/1950-59/1959 The Bozak 'spinet'.pdf": {"title": "The Bozak Spinet"},
    "Brochures/1960-1969/1961 Your Bozak B-4000 Symph No.1.pdf": {"title": "Your Bozak B-4000 Symphony No. 1"},
    "Brochures/1960-1969/1964 BozakLoudspeakers.pdf": {"title": "Bozak Loudspeakers"},
    "Brochures/1960-1969/1965 B305 Concerto Grosso Brochure.pdf": {"title": "B-305 Concerto Grosso"},
    "Brochures/1970-1979/1974_75 Fine Loudspeakers by Bozak.pdf": {"title": "Fine Loudspeakers by Bozak", "date": "1974-75"},
    "Brochures/1970-1979/1977 Best of all speakers; Now best of small speakers.pdf": {"title": "Best of All Speakers, Now Best of Small Speakers"},
    "Brochures/1970-1979/1978 902 Delay Intro.pdf": {"title": "Introducing the 902 Time Delay"},
    "Brochures/1970-1979/197X 902 Time Delay System.pdf": {"title": "902 Time Delay System"},
    "Brochures/1980-1989/1982or83_TheBozakConcertSeries.pdf": {"title": "The Bozak Concert Series", "year": 1982, "date": "1982 or 1983"},
    "Brochures/1992 Bozak Audio Labs.pdf": {"title": "Bozak Audio Labs"},
    "Brochures/Bozak919_929PlusMonitorC.pdf": {"title": "919 and 929 with the Monitor C", "year": 1975, "date": "1970s", "decade": "1970s"},
    "Library/Price Lists/1957 Salesman Pocket Price List.pdf": {"title": "Salesman's Pocket Price List"},
    "Library/Price Lists/1967 PriceList.pdf": {"title": "Price List (second edition)"},
    "Library/1962 Article Partners in Progress AUDIO Magazine.pdf": {"title": "Partners in Progress (Audio magazine)"},
    "Library/1965 April Bozak Dealer.pdf": {"title": "Bozak Dealer, April 1965"},
    "Library/1968 BozakRepairCharges.pdf": {"title": "Bozak Repair Charges"},
    "Library/Rudy info and interviews/1940 Designing a 27 Inch Loudspeaker by RT Bozak.pdf": {"title": "Designing a 27-Inch Loudspeaker, by R. T. Bozak"},
    "Library/Rudy info and interviews/1959 The Billboard Rudy Bozak Interview.pdf": {"title": "Rudy Bozak Interview (The Billboard)"},
    "Library/Rudy info and interviews/1982 April Rudy Bozak Memoriam.pdf": {"title": "Rudy Bozak, In Memoriam", "date": "April 1982"},
    "Library/Rudy info and interviews/1982 Audio Interview Rudy Bozak.pdf": {"title": "Rudy Bozak Interview (Audio magazine)"},
    # magazine pages found online (worldradiohistory.com), kept in site-data/bozak-additions
    "Library/Rudy info and interviews/1940 The Kettle Drum Baffle IRE Program (Electronics).pdf": {"title": "The Kettle Drum Baffle, by R. T. Bozak: IRE Rochester Fall Meeting program (Electronics)", "date": "October 1940"},
    "Library/Rudy info and interviews/1956 Seven Years of Bozak (Audio).pdf": {"title": "Seven Uncompromising Years Behind Bozak (Audio magazine)", "date": "October 1956"},
    "Library/Rudy info and interviews/1963 Whats New in Loudspeaker Design (HiFi Stereo Review).pdf": {"title": "New Directions in Loudspeaker Design, by Ken Gilmore (HiFi/Stereo Review)", "date": "April 1963"},
    "Library/Rudy info and interviews/1965 The Vatican Pavilion by RT Bozak (Audio).pdf": {"title": "The Vatican Pavilion, by R. T. Bozak (Audio magazine)", "date": "April 1965"},
    "Library/Rudy info and interviews/1967 Audio 20th Anniversary RT Bozak.pdf": {"title": "A 20th Anniversary Salute to Audio, and R. T. Bozak's Prognostications (Audio magazine)", "date": "May 1967"},
    "Library/Rudy info and interviews/1982 Bozak Reopens (Stereo Review).pdf": {"title": "Bozak Reopens After Rudy Bozak's Death (Stereo Review)", "date": "July 1982"},
    "Technical Information/Operating Manuals and Schematics/1975 B-301B_F Tempo II.pdf": {"title": "B-301B/F Tempo II"},
    "Technical Information/Operating Manuals and Schematics/1975 B-401_402 Rhapsody.pdf": {"title": "B-401/402 Rhapsody"},
    "Technical Information/Operating Manuals and Schematics/1979_CMA_10_2DL_Manual.pdf": {"title": "CMA-10-2DL Manual"},
    "Technical Information/Operating Manuals and Schematics/1979_Revised_CMA_10_2DL_919_ModuleSchematic.pdf": {"title": "CMA-10-2DL and 919 Module Schematic (revised)"},
    "Technical Information/Operating Manuals and Schematics/197X_900_902InstructionManual.pdf": {"title": "900 and 902 Instruction Manual"},
    "Technical Information/Operating Manuals and Schematics/1981 Bozak CMA- 2-150_929 Schematic.jpg": {"title": "CMA-2-150 and 929 Schematic"},
    "Technical Information/Operating Manuals and Schematics/Wiring Diagram - B-200 Array-1.jpg": {"title": "Wiring Diagram, B-200 Tweeter Array"},
    "Technical Information/1975 Damping Damping Factor and Damn Nonsense Floyd Toole.pdf": {"title": "Damping, Damping Factor and Damn Nonsense (Floyd Toole)"},
    "Technical Information/B4000_Review.jpg": {"title": "B-4000 Review"},
    "Technical Information/N-104T+Symphony+Visual+Layout+for+POST.jpg": {"title": "N-104T Symphony Layout"},
    "Technical Information/_Bozak_CM-109-23.pdf": {"title": "CM-109-23"},
    "Technical Information/_Bozak_CM-450.pdf": {"title": "CM-450"},
    "Technical Information/_Bozak_Dealer_May_1970.pdf": {"title": "Bozak Dealer, May 1970", "year": 1970},
    "Technical Information/_Bozak_On_Bass_Response.pdf": {"title": "Bozak on Bass Response"},
    "Technical Information/_Grouplbs_Bozak&McIntosh_System.pdf": {"title": "A Bozak and McIntosh System"},
    "Technical Information/Biamping/Bi Amp N106B.pdf": {"title": "Bi-amping the N-106B"},
    "Technical Information/Biamping/Bi-amp_B-4000.pdf": {"title": "Bi-amping the B-4000"},
    "Technical Information/Biamping/BozakSingle_BiampTerms&#39;78.jpg": {"title": "Single and Bi-amp Terminals, 1978", "year": 1978},
    "Technical Information/Biamping/Convertible bi-singlewiring diagram.pdf": {"title": "Convertible Bi-amp and Single Wiring Diagram"},
    "Technical Information/Biamping/Judy_Biamped_B410_B4000_Hookup.pdf": {"title": "Bi-amped B-410 and B-4000 Hookup"},
    "Technical Information/Building Plans/1970_B410 Building Plans.pdf": {"title": "B-410 Building Plans"},
    "Technical Information/Building Plans/1977_Resume of Basic Requirements.pdf": {"title": "Resume of Basic Requirements"},
    "Technical Information/Building Plans/B-400.jpg": {"title": "B-400 Cabinet"},
    "Technical Information/Building Plans/B-400B.jpg": {"title": "B-400B Cabinet"},
    "Technical Information/Building Plans/Bozak Build Your Own Modern B-4000A.pdf": {"title": "Build Your Own Modern B-4000A"},
    "Technical Information/Building Plans/Building the B310_310A.pdf": {"title": "Building the B-310 and B-310A (plan)"},
    "Technical Information/Building Plans/E-300.jpg": {"title": "E-300 Cabinet"},
    "Technical Information/Building Plans/E-300_plans.pdf": {"title": "E-300 Plans"},
    "Technical Information/Crossover Networks Active or Passive/N101/N101.jpg": {"title": "N-101 Crossover"},
    "Technical Information/Crossover Networks Active or Passive/N10102/Bozak N-10102 Crossover.pdf": {"title": "N-10102 Crossover"},
    "Technical Information/Crossover Networks Active or Passive/N104/N-104 & N-107 Crossover Refresh.pdf": {"title": "N-104 and N-107 Crossover Refresh"},
    "Technical Information/Crossover Networks Active or Passive/N106/N-106A Schematic.pdf": {"title": "N-106A Schematic"},
    "Technical Information/Crossover Networks Active or Passive/N107/Convertible N107T.pdf": {"title": "Convertible N-107T"},
    "Technical Information/Crossover Networks Active or Passive/misc/1970s_BozakMultipleTerminal.pdf": {"title": "Bozak Multiple Terminals"},
    "Technical Information/Crossover Networks Active or Passive/misc/B-4000-circuit.gif": {"title": "B-4000 Crossover Circuit"},
    "Technical Information/Crossover Networks Active or Passive/misc/Bozak+E-4000+BrightnessControl.jpg": {"title": "E-4000 Brightness Control"},
    "Technical Information/Crossover Networks Active or Passive/misc/BozakOriginalBiTerm.jpg": {"title": "Original Bi-amp Terminals"},
    "Technical Information/Crossover Networks Active or Passive/misc/IMG_1104.png": {"title": "Horizontal 2-Way Bi-amping with the N-107T"},
    "Technical Information/Crossover Networks Active or Passive/misc/PassiveCrossoversMadeEasy.pdf": {"title": "Passive Crossovers Made Easy"},
    "Technical Information/Crossover Networks Active or Passive/misc/n_a.jpg": {"title": "B-301A Tempo Crossover"},
    "Technical Information/Crossover Networks Active or Passive/misc/passive-biamp-configw.jpg": {"title": "Passive Bi-amp Configuration"},
    "Technical Information/Patents/BOZAK_2563452_LOUDSPEAKER_UNIT.pdf": {"title": "U.S. Patent 2,563,452: Loudspeaker Unit", "year": 1951},
    "Technical Information/Patents/BOZAK_3093207_METALLIC_DIAPHRAGM.pdf": {"title": "U.S. Patent 3,093,207: Metallic Diaphragm", "year": 1963},
    "Technical Information/Patents/BOZAK_3436494_COMPLIANT_ANNULUS.pdf": {"title": "U.S. Patent 3,436,494: Compliant Annulus", "year": 1969},
    "Technical Information/Patents/BOZAK_3837425_EDGE_DAMPED_DIAPHRAGM.pdf": {"title": "U.S. Patent 3,837,425: Edge-Damped Diaphragm", "year": 1974},
}

# The Drivers page: one entry per driver version, with the folders under DRIVER_SOURCE its photos come from (in
# order), or none for a version known only from the literature. Each version's text is written on the admin's Bozak
# Archive tab, by its key. The torn-cone repair photos (Woofers/Woofer Tear) and the B-450 (Midranges/B450) are left out.
DRIVERS = [
    {"key": "early", "title": "Early drivers", "versions": [("early-drivers", "Early production drivers", ["Early Drivers"])]},
    {"key": "tweeters", "title": "Tweeters", "versions": [
        ("b-200x", "B-200X", ["Tweeters/B200X"]), ("b-200y", "B-200Y", ["Tweeters/B200Y"]),
        ("b-200yc", "B-200Yc", ["Tweeters/B200Yc"]), ("b-200zc", "B-200Zc", ["Tweeters/B200Zc"])]},
    {"key": "midranges", "title": "Midranges", "versions": [
        ("b-209", "B-209", ["Midranges/B209"]), ("b-209a", "B-209A", []), ("b-209b", "B-209B", ["Midranges/B209B"]),
        ("b-209bc", "B-209Bc", []), ("b-209c", "B-209C", ["Midranges/B209C"]), ("b-800", "B-800", ["Midranges/B800A"]),
        ("mid-dome", "Midrange dome", ["Midranges/Mid Dome"])]},
    {"key": "woofers", "title": "Woofers", "versions": [
        ("b-199a", "B-199 / B-199A", ["Woofers/B199A Old", "Woofers/B199a Newer"]),
        ("b-199a-ceramic", "B-199A ceramic", ["Woofers/B199A Ceramic"]), ("b-199bc", "B-199Bc", ["Woofers/B199Bc"])]},
]

DECADE_FOLDERS = {"1950-59": "1950s", "1960-1969": "1960s", "1970-1979": "1970s", "1980-1989": "1980s"}


def kind_of(path):
    """'pdf', 'jpeg', 'png', 'gif', 'bmp' from the file's first bytes (some files have no extension), else None."""
    head = path.read_bytes()[:8]
    if head.startswith(b"%PDF-"):
        return "pdf"
    if head.startswith(b"\xff\xd8\xff"):
        return "jpeg"
    if head.startswith(b"\x89PNG"):
        return "png"
    if head[:4] in (b"GIF8",):
        return "gif"
    if head.startswith(b"BM"):
        return "bmp"
    return None


def decade_of(year):
    if year is None:
        return "undated"
    if year >= 1980:
        return "1980s"
    return str(year // 10 * 10) + "s"


def slugify(text):
    s = re.sub(r"[^a-z0-9]+", "-", text.lower()).strip("-")
    return s[:80].strip("-") or "item"


def clean_title(stem):
    """A readable title and the date from a file name: '1964 BozakLoudspeakers' -> ('Bozak Loudspeakers', 1964, '1964')."""
    name = html.unescape(stem).replace("+", " ").strip()
    year, label = None, ""
    m = re.match(r"^(\d{4})s(?=[\s_]|$)[\s_]*(.*)$", name) or re.match(r"^(\d{3})X(?=[\s_]|$)[\s_]*(.*)$", name)
    if m:
        decade = int(m.group(1)[:3] + "0")
        year, label, name = decade, str(decade) + "s", m.group(2)
    else:
        m = re.match(r"^(\d{4})[\s_]+(.*)$", name)
        if m:
            year, label, name = int(m.group(1)), m.group(1), m.group(2)
    name = name.lstrip("_ ").replace("_", " ")
    name = re.sub(r"(?<=[a-z])(?=[A-Z])", " ", name)   # BozakLoudspeakers -> Bozak Loudspeakers
    name = re.sub(r"\s+", " ", name).strip()
    return name or stem, year, label


def topic_of(rel):
    for folder, topic in TOPICS.items():
        if rel.startswith(folder + "/"):
            return topic
    return DEFAULT_TOPIC


def gallery_of(rel):
    """(gallery key, title) when this picture belongs to a photo set, else None."""
    folder, name = rel.rsplit("/", 1)
    if folder in GALLERY_FOLDERS:
        return folder, GALLERY_FOLDERS[folder]
    for f, prefix, title in GALLERY_PREFIXES:
        if folder == f and name.startswith(prefix):
            return folder + "/" + prefix, title
    return None


def walk(source, collection):
    """Every file of a collection, as (relative path, Path), in a stable order."""
    out = []
    for folder, only_top in collection["sources"]:
      for root in (source, ADDITIONS):
        base = root / folder
        files = base.glob("*") if only_top else base.rglob("*")
        for p in sorted(files, key=lambda x: str(x).lower()):
            if not p.is_file():
                continue
            rel = p.relative_to(root).as_posix()
            if any(rel.startswith(s + "/") for s in collection.get("skip", [])) or rel in EXCLUDE:
                continue
            out.append((rel, p))
    return out


def save_picture(src, kind, dest_base):
    """The picture for the web: JPEG (photos) or PNG (diagrams), at most MAX_SIDE px. Returns (path, w, h)."""
    im = ImageOps.exif_transpose(Image.open(src))
    if max(im.size) > MAX_SIDE:
        im.thumbnail((MAX_SIDE, MAX_SIDE), Image.LANCZOS)
    if kind in ("png", "gif", "bmp"):
        dest = dest_base.with_suffix(".png")
        im = im.convert("RGBA" if im.mode in ("RGBA", "LA", "P") and "transparency" in im.info else "RGB")
        im.save(dest, optimize=True)
    else:
        dest = dest_base.with_suffix(".jpg")
        im.convert("RGB").save(dest, quality=85, progressive=True, optimize=True)
    return dest, im.size[0], im.size[1]


def thumb_from_picture(src, dest):
    im = ImageOps.exif_transpose(Image.open(src)).convert("RGB")
    im.thumbnail((THUMB_WIDTH, THUMB_WIDTH * 2), Image.LANCZOS)
    im.save(dest, quality=78, progressive=True, optimize=True)


def thumb_from_pdf(doc, dest):
    page = doc[0]
    zoom = THUMB_WIDTH / page.rect.width
    pix = page.get_pixmap(matrix=pymupdf.Matrix(zoom, zoom), alpha=False)
    im = Image.frombytes("RGB", (pix.width, pix.height), pix.samples)
    im.save(dest, quality=78, progressive=True, optimize=True)
    if ImageStat.Stat(im.convert("L")).mean[0] < 12:
        # MuPDF cannot decode some JBIG2 scans and draws them black; the archive's own reader can (docs/BOZAK.md)
        print("  ! The cover came out black: " + site_rel(dest) + ". Make it in the browser instead (docs/BOZAK.md).")


def make_banner(items):
    """The archive home page's banner: brochure covers through the decades, spread out overlapping like on a table,
    on the site's dark green. A dark cover, a wide one or a page of plain text is left out."""
    from PIL import ImageFilter
    covers = []
    for item in sorted((i for i in items if i["collection"] == "brochures" and i.get("year")), key=lambda i: i["year"]):
        im = Image.open(REPO / "site" / item["thumb"]).convert("RGB")
        light = ImageStat.Stat(im.convert("L")).mean[0]
        if light < 60 or light > 215 or im.width > im.height * 1.05:
            continue
        covers.append((item["year"], im))
    if len(covers) > 7:                                    # seven, spread evenly over the years
        lo, hi = covers[0][0], covers[-1][0]
        picked = []
        for n in range(7):
            target = lo + (hi - lo) * n / 6
            best = min((c for c in covers if c not in picked), key=lambda c: abs(c[0] - target))
            picked.append(best)
        covers = sorted(picked, key=lambda c: c[0])
    covers = [im for _, im in covers]
    width, height, cover_h = 2400, 1000, 740
    covers = [c.resize((round(c.width * cover_h / c.height), cover_h), Image.LANCZOS) for c in covers]
    stride = (width - 160 - covers[-1].width) / max(1, len(covers) - 1) if len(covers) > 1 else 0
    canvas = Image.new("RGB", (width, height), (17, 23, 22))
    glow = Image.new("L", (width, height), 0)
    ImageDraw.Draw(glow).ellipse((width * 0.1, height * 0.05, width * 0.9, height * 0.95), fill=110)
    canvas.paste(Image.new("RGB", (width, height), (42, 56, 54)), mask=glow.filter(ImageFilter.GaussianBlur(160)))
    for n, c in enumerate(covers):                         # later covers lie on top of earlier ones
        angle = (-4, 3, -2, 4, -3, 2, -4)[n % 7]
        mask = Image.new("L", c.size, 255).rotate(angle, expand=True, resample=Image.BICUBIC)
        turned = c.rotate(angle, expand=True, resample=Image.BICUBIC)
        x = round(80 + n * stride) - (turned.width - c.width) // 2
        y = (height - turned.height) // 2 + (12 if n % 2 else -12)
        shadow = Image.new("L", (width, height), 0)
        shadow.paste(mask.point(lambda v: v * 0.75), (x + 14, y + 22))
        canvas.paste((0, 0, 0), mask=shadow.filter(ImageFilter.GaussianBlur(22)))
        canvas.paste(turned, (x, y), mask)
    canvas.save(THUMBS / "banner.jpg", quality=80, progressive=True, optimize=True)


def prune(items, drivers, dry_run=False):
    """Deletes the files of documents and photos that are no longer in the archive (removed from the source folders,
    excluded, or renamed), so the site does not keep serving them. Returns what it removed (or would remove)."""
    keep = {THUMBS / "banner.jpg"}
    for item in items:
        keep.add(REPO / "site" / item["thumb"])
        if item.get("file"):
            keep.add(REPO / "site" / item["file"])
        for p in item.get("pictures", []):
            keep.update({REPO / "site" / p["file"], REPO / "site" / p["thumb"]})
    for family in drivers:
        for version in family["versions"]:
            for p in version["pictures"]:
                keep.update({REPO / "site" / p["file"], REPO / "site" / p["thumb"]})
    keep = {k.resolve() for k in keep}
    gone = []
    for root in (FILES, THUMBS):
        if not root.exists():
            continue
        for path in sorted(root.rglob("*"), reverse=True):     # files before their folders
            if path.is_file() and path.resolve() not in keep:
                gone.append(site_rel(path))
                if not dry_run:
                    path.unlink()
            elif path.is_dir() and not dry_run and not any(path.iterdir()):
                path.rmdir()
    for rel in gone:
        print(("  would remove " if dry_run else "  removed ") + rel)
    return gone


def site_rel(path):
    return path.relative_to(REPO / "site").as_posix()


def main():
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--dry-run", action="store_true")
    parser.add_argument("--source", default=str(BOZAK_SOURCE))
    parser.add_argument("--banner-only", action="store_true", help="only remake the home page's banner from the catalog")
    parser.add_argument("--check-unused", action="store_true", help="list files in the site that the catalog no longer uses")
    args = parser.parse_args()
    if args.check_unused:
        data = json.loads(CATALOG.read_text(encoding="utf-8"))
        print(len(prune(data["items"], data["drivers"], dry_run=True)), "unused files")
        return
    if args.banner_only:
        make_banner(json.loads(CATALOG.read_text(encoding="utf-8"))["items"])
        print("Banner: " + str(THUMBS / "banner.jpg"))
        return
    source = Path(args.source)
    if not source.is_dir():
        sys.exit("Source folder not found: " + str(source))

    old = json.loads(CATALOG.read_text(encoding="utf-8")) if CATALOG.exists() else {"items": [], "drivers": []}
    kept = {item["source"]: item for item in old.get("items", [])}
    seen_hashes = set()
    items, galleries = [], {}

    for collection in COLLECTIONS:
        key = collection["key"]
        slugs = set()
        for rel, path in walk(source, collection):
            kind = kind_of(path)
            if not kind:
                continue
            digest = hashlib.sha256(path.read_bytes()).hexdigest()
            if digest in seen_hashes:
                continue
            seen_hashes.add(digest)
            title, year, label = clean_title(path.stem if path.suffix.lower() in (".pdf", ".jpg", ".jpeg", ".png", ".gif", ".bmp") else path.name)
            folder = rel.rsplit("/", 1)[0]
            decade = DECADE_FOLDERS.get(folder.rsplit("/", 1)[-1]) or decade_of(year)
            o = OVERRIDES.get(rel, {})
            title = o.get("title", title)
            if "year" in o and o["year"] != year:
                year, label = o["year"], str(o["year"])
                if folder.rsplit("/", 1)[-1] not in DECADE_FOLDERS:
                    decade = decade_of(year)
            label = o.get("date", label)
            decade = o.get("decade", decade)
            entry = {"collection": key, "title": title, "year": year, "date": label, "decade": decade,
                     "topic": topic_of(rel) if key == "library" else "", "description": "", "source": rel,
                     "_path": path, "_kind": kind}
            group = gallery_of(rel) if kind != "pdf" else None
            if group:
                gkey = key + ":" + group[0]
                if gkey not in galleries:
                    gallery = dict(entry, title=group[1], source=group[0], type="gallery", _members=[])
                    galleries[gkey] = gallery
                    items.append(gallery)
                galleries[gkey]["_members"].append((rel, path, kind))
                continue
            entry["type"] = "pdf" if kind == "pdf" else "image"
            items.append(entry)

    items = [item for item in items if item["source"] not in REMOVED]

    # hand edits in the catalog win; slugs are fixed once given
    for item in items:
        prev = kept.get(item["source"])
        if prev:
            for field in ("title", "year", "date", "decade", "topic", "description", "slug"):
                if field in prev:
                    item[field] = prev[field]

    # crossover entries go to the Crossovers page, under their models (in the order CROSSOVERS gives them)
    for item in items:
        models = [m[0] for family in CROSSOVERS for m in family["models"] if item["source"] in m[2]]
        if models:
            item.update(collection="crossovers", models=models, topic="")
        elif item["topic"] == "Crossovers":
            print("  ! Not on the Crossovers page (add it to CROSSOVERS): " + item["source"])
    order = {}
    for src in (src for family in CROSSOVERS for m in family["models"] for src in m[2]):
        order.setdefault(src, len(order))
    items.sort(key=lambda i: order.get(i["source"], -1) if i["collection"] == "crossovers" else -1)
    used = {}
    for item in items:
        taken = used.setdefault(item["collection"], set())
        if not item.get("slug"):
            # the year leads the address ("1955-speakers-by-bozak"), unless the title already names it
            lead = item["date"] if re.fullmatch(r"\d{4}s", item["date"] or "") else str(item["year"]) if item["year"] else ""
            base = slugify(((lead + " ") if lead and lead not in item["title"] else "") + item["title"])
            slug, n = base, 2
            while slug in taken:
                slug, n = base + "-" + str(n), n + 1
            item["slug"] = slug
        taken.add(item["slug"])

    if args.dry_run:
        for item in items:
            extra = " (" + str(len(item["_members"])) + " pictures)" if item["type"] == "gallery" else ""
            print(f'{item["collection"]:12} {item["decade"]:8} {item["date"]:13} {item["type"]:7} {item["slug"]:55} {item["title"]}{extra}  [{item["topic"]}]')
        print(len(items), "entries")
        return

    out_items = []
    for item in items:
        col = item["collection"]
        (FILES / col).mkdir(parents=True, exist_ok=True)
        (THUMBS / col).mkdir(parents=True, exist_ok=True)
        thumb = THUMBS / col / (item["slug"] + ".jpg")
        record = {k: v for k, v in item.items() if not k.startswith("_")}
        if item["type"] == "pdf":
            dest = FILES / col / (item["slug"] + ".pdf")
            if not dest.exists() or dest.read_bytes() != item["_path"].read_bytes():
                shutil.copyfile(item["_path"], dest)
            doc = pymupdf.open(dest)
            record.update(file=site_rel(dest), pages=doc.page_count, bytes=dest.stat().st_size,
                          width=round(doc[0].rect.width), height=round(doc[0].rect.height))
            if not thumb.exists():
                thumb_from_pdf(doc, thumb)
        elif item["type"] == "image":
            dest, w, h = save_picture(item["_path"], item["_kind"], FILES / col / item["slug"])
            record.update(file=site_rel(dest), bytes=dest.stat().st_size, width=w, height=h)
            if not thumb.exists():
                thumb_from_picture(dest, thumb)
        else:
            pictures = []
            (FILES / col / item["slug"]).mkdir(parents=True, exist_ok=True)
            (THUMBS / col / item["slug"]).mkdir(parents=True, exist_ok=True)
            # additions first, then by name ("Plan" before "Plan-2")
            members = sorted(item["_members"], key=lambda m: (ADDITIONS not in m[1].parents, Path(m[0]).stem.lower()))
            for n, (rel, path, kind) in enumerate(members, 1):
                dest, w, h = save_picture(path, kind, FILES / col / item["slug"] / str(n))
                small = THUMBS / col / item["slug"] / (str(n) + ".jpg")
                thumb_from_picture(dest, small)
                pictures.append({"file": site_rel(dest), "thumb": site_rel(small), "width": w, "height": h, "source": rel})
            record.update(pictures=pictures, bytes=sum((REPO / "site" / p["file"]).stat().st_size for p in pictures))
            thumb_from_picture(REPO / "site" / pictures[0]["file"], thumb)
        record["thumb"] = site_rel(thumb)
        out_items.append(record)

    # the Drivers page: each version's pictures
    drivers = []
    for family in DRIVERS:
        versions = []
        for vkey, vtitle, folders in family["versions"]:
            pictures = []
            dest_dir = FILES / "drivers" / vkey
            thumb_dir = THUMBS / "drivers" / vkey
            if folders:
                dest_dir.mkdir(parents=True, exist_ok=True)
                thumb_dir.mkdir(parents=True, exist_ok=True)
            n = 0
            # folder by folder, in the order given; within a folder by name
            found = [p for folder in folders
                     for p in sorted((q for q in (source / DRIVER_SOURCE / folder).glob("*") if q.is_file()), key=lambda x: x.name.lower())]
            for path in found:
                kind = kind_of(path)
                if not kind or kind == "pdf":
                    continue
                n += 1
                dest, w, h = save_picture(path, kind, dest_dir / str(n))
                small = thumb_dir / (str(n) + ".jpg")
                thumb_from_picture(dest, small)
                pictures.append({"file": site_rel(dest), "thumb": site_rel(small), "width": w, "height": h, "source": path.relative_to(source).as_posix()})
            versions.append({"key": vkey, "title": vtitle, "pictures": pictures})
        drivers.append({"key": family["key"], "title": family["title"], "versions": versions})
    # hand-edited version titles win
    old_titles = {v["key"]: v["title"] for f in old.get("drivers", []) for v in f.get("versions", [])}
    for family in drivers:
        for version in family["versions"]:
            version["title"] = old_titles.get(version["key"], version["title"])

    make_banner(out_items)
    prune(out_items, drivers)

    crossovers = [{"key": f["key"], "title": f["title"], "models": [{"key": k, "title": t} for k, t, _ in f["models"]]} for f in CROSSOVERS]
    CATALOG.write_text(json.dumps({"items": out_items, "drivers": drivers, "crossovers": crossovers}, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    total = sum(i["bytes"] for i in out_items)
    print("Imported", len(out_items), "entries,", round(total / 1048576, 1), "MB, and",
          sum(len(v["pictures"]) for f in drivers for v in f["versions"]), "driver pictures. Catalog:", CATALOG.relative_to(REPO))
    # the PDFs' text for their pages (OCR of new or changed PDFs only)
    subprocess.run([sys.executable, str(REPO / "scripts" / "ocr-bozak.py")], check=True)


if __name__ == "__main__":
    main()
