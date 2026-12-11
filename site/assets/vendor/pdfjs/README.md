# PDF.js (vendored)

Mozilla's PDF.js, `pdfjs-dist` 6.5.438, the **legacy** build (it also runs on older browsers, such as older iPads),
used by the Bozak archive's in-page viewer (`site/assets/js/bozak-viewer.js`). Apache-2.0, see `LICENSE`; the
decoders in `wasm/` and the fonts in `standard_fonts/` carry their own licences beside them.

- `pdf.min.mjs`, `pdf.worker.min.mjs`: from `legacy/build/`
- `wasm/`: the JPEG 2000 (openjpeg), JBIG2 and colour (qcms) decoders, with their plain-JavaScript fallbacks; some
  scanned brochures use JPEG 2000 or JBIG2 images. `quickjs` (scripts inside PDF forms) is left out on purpose.
- `iccs/`, `standard_fonts/`: colour profile and the fonts used for PDFs that do not embed their own.

To update: `npm pack pdfjs-dist@<version>` in a scratch folder, unpack, and copy the same files over these. The
content security policy for these files and the archive pages is in `site/_headers`.
