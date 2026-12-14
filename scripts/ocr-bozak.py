"""
The text of the Bozak archive's PDFs, for search engines and for searching the archive: most of the documents are
scans with no text in them, so every page is read with OCR (the engine built into Windows 10 and 11, through
scripts/ocr-windows.ps1; nothing to download). A page that already carries text (a typeset PDF) keeps its own text.

The text goes to site-data/bozak-text/<collection>/<name>.txt, one file per PDF in site/bozak/files/, with a
"=== Page N ===" line before each page's text. site-data/bozak-text/index.json remembers which version of each PDF
was read (its SHA-1), so a run only reads new or changed PDFs, and drops the text of PDFs that left the archive.
The build (shared/bozak.mjs) shows the text under each document as "Text of this document".

scripts/import-bozak.py runs this at its end. Usage, from the repository root:
    python scripts/ocr-bozak.py [--all]       (--all reads every PDF again)
Requires PyMuPDF (pip install pymupdf) and Windows, for the OCR.
"""
import argparse
import hashlib
import json
import re
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

import pymupdf

REPO = Path(__file__).resolve().parent.parent
FILES = REPO / "site" / "bozak" / "files"
TEXT = REPO / "site-data" / "bozak-text"
INDEX = TEXT / "index.json"
HELPER = REPO / "scripts" / "ocr-windows.ps1"
DPI = 200            # enough for 1950s type; a page's longer side is kept under 4000 px (Windows allows 10000)
OWN_TEXT = 20        # a page with this many words of its own text is not read with OCR


def sha1(path):
    h = hashlib.sha1()
    with open(path, "rb") as f:
        for block in iter(lambda: f.read(1 << 20), b""):
            h.update(block)
    return h.hexdigest()


def clean(text):
    """OCR of photos and drawings leaves stray marks: keep the lines that read as words."""
    keep = []
    for line in text.splitlines():
        line = re.sub(r"\s+", " ", line).strip()
        letters = sum(ch.isalpha() for ch in line)
        if letters >= 3 and letters >= 0.5 * len(line.replace(" ", "")):
            keep.append(line)
    return "\n".join(keep)


def read_pdf(pdf, work):
    """Each page's text: its own, or OCR of the page drawn as a picture."""
    doc = pymupdf.open(pdf)
    texts = [None] * doc.page_count
    to_ocr = []
    for i, page in enumerate(doc):
        own = page.get_text()
        if len(own.split()) >= OWN_TEXT:
            texts[i] = clean(own)
            continue
        zoom = min(DPI / 72, 4000 / max(page.rect.width, page.rect.height))
        page.get_pixmap(matrix=pymupdf.Matrix(zoom, zoom), colorspace=pymupdf.csGRAY).save(work / ("p%04d.png" % (i + 1)))
        to_ocr.append(i)
    if to_ocr:
        subprocess.run(["powershell.exe", "-NoProfile", "-ExecutionPolicy", "Bypass", "-File", str(HELPER), "-Folder", str(work)],
                       check=True, capture_output=True)
        for i in to_ocr:
            out = work / ("p%04d.txt" % (i + 1))
            texts[i] = clean(out.read_text(encoding="utf-8")) if out.exists() else ""
    return texts


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--all", action="store_true", help="read every PDF again")
    args = parser.parse_args()
    if sys.platform != "win32" or not shutil.which("powershell.exe"):
        print("OCR skipped: it uses the OCR engine built into Windows. The text already in site-data/bozak-text stays.")
        return
    index = {} if args.all or not INDEX.exists() else json.loads(INDEX.read_text(encoding="utf-8"))
    pdfs = sorted(FILES.rglob("*.pdf"))
    seen, done = set(), 0
    for pdf in pdfs:
        rel = pdf.relative_to(FILES).as_posix()
        seen.add(rel)
        out = TEXT / Path(rel).with_suffix(".txt")
        digest = sha1(pdf)
        if index.get(rel) == digest and out.exists():
            continue
        with tempfile.TemporaryDirectory() as tmp:
            texts = read_pdf(pdf, Path(tmp))
        body = "\n\n".join("=== Page %d ===\n%s" % (n, t) for n, t in enumerate(texts, 1) if t.strip())
        out.parent.mkdir(parents=True, exist_ok=True)
        out.write_text(body + "\n" if body else "", encoding="utf-8", newline="\n")
        index[rel] = digest
        done += 1
        print("  read", rel, "-", len(body.split()), "words")
    for rel in [r for r in index if r not in seen]:
        (TEXT / Path(rel).with_suffix(".txt")).unlink(missing_ok=True)
        del index[rel]
        print("  dropped", rel)
    TEXT.mkdir(parents=True, exist_ok=True)
    INDEX.write_text(json.dumps(dict(sorted(index.items())), indent=2) + "\n", encoding="utf-8", newline="\n")
    print("Text of", len(pdfs), "PDFs in", TEXT.relative_to(REPO), "(" + str(done), "read now).")


if __name__ == "__main__":
    main()
