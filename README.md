# ShiftLab
Browser-native NMR processing and analysis workbench — **0.3.0-alpha prototype**.

## Run
Enable GitHub Pages from Settings → Pages → Deploy from a branch → main → / (root). Or clone and run `python -m http.server 8000`, then open http://localhost:8000. No build or external dependencies. Run `npm test` with Node 20+.

## Current capabilities
- Synthetic ethyl acetate FID; multiple spectra; zoom and normalized overlay.
- Bruker raw fid/acqus and processed 1r/procs from selected files or directories (experimental).
- Uncompressed ppm JCAMP-DX XY pairs or X++ data, CSV/XY.
- Complex FFT, exponential apodisation, zero fill, integer delay, manual phase, linear edge baseline, reference offset.
- Positive peak picking, adjacent line separations, signed numerical integration, manual atom labels and structure notes.
- Local JSON project roundtrip, CSV export, preliminary NEF metadata/extension export.
- Processed 2D rectangular JSON intensity map with positive/negative colours. Format: {"x":[10,9],"y":[100,110],"z":[[1,0],[0,-1]]}.
- NMRshiftDB external search and manual download/import. No automated API retrieval.

## Scientific limitations
This is an initial prototype spanning parts of the 0.1–0.3 roadmap, not a validated v0.3 release. No fractional group delay, vendor quadrature verification, compressed JCAMP, ZIP, JEOL/Varian, native 2D processing or contours, automatic phasing, multiplet fitting, chemical drawing, NMReDATA, NEF import or validated NEF interoperability yet. NEF export uses an extension for peak data and is not the canonical persistence layer; project JSON is. No clinical or quantitative use before validation. Synthetic tests do not establish vendor correctness. Files stay local; the reference link opens a third-party site.
See ROADMAP.md for acceptance gates.
