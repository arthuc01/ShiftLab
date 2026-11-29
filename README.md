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

## Alpha iteration 2
Project files now use SLN2: a UTF-8 STAR/NEF extension header plus little-endian float64 binary spectral blocks. Legacy JSON projects remain readable. This is a custom container, not standard NEF interchange. Metadata export contains archive-local byte offsets. Multiplet suggestions use spacing/intensity heuristics, and zero-order phase optimisation assumes positive absorptive peaks. Processing history is recorded on manual reprocessing. JCAMP multiline extraction corrected. Fractional Bruker delay remains unsupported and experimental raw imports are not reference-validated.

## Alpha iteration 3
Experimental processed Bruker 2rr import (int32 XDIM blocks), signed marching-squares contours, adjustable contour threshold, 2D local-extremum picking, sum projections, synthetic 2D example. Raw 2D ser processing and vendor validation remain outstanding. 2D peak coordinates persist in project archives but not standard NEF export. No 2D zoom yet.

## Workspace update
Drag integration mode, labelled region brackets, automatic smallest-positive ratios and user-calibrated reference ratios. Nonpositive areas excluded; overlapping regions rejected. Open/close comparison panes from the project navigator; click title to activate. Reference lookup resolves names via PubChem then uses NMRshiftDB's documented exportcmlbyinchi interface; CML peak lists are displayed as sticks, not experimental traces. Browser CORS and live response schema not verified; if retrieval fails, download CML and import manually. Pane previews are not independently editable and pane layout is not persisted. No automated experimental-status classification.

## Automatic 1D processing
Raw FIDs and the synthetic example automatically run zero filling, exponential apodisation, bounded zero/first-order phase search, robust local median baseline, difference-MAD noise estimation, peak picking and proposed integration regions. Auto process FID repeats this pipeline; existing analysis is replaced after confirmation. Reference remains unchanged. Bruker fractional delay is still approximated, and phase assumes positive absorptive peaks. Not validated on experimental datasets; negative/edited spectra may require manual processing. The robust baseline is not guaranteed suitable for broad resonances or quantitative NMR.

## NMRpredictor integration
Vendored topology-only prediction engine from arthuc01/NMRpredictor commit dc74e2b74b2e2156229532ca653c4dd31caf211a (Apache-2.0; UI bootstrap removed). Predict 1H/13C profiles and HSQC/COSY simulated matrices locally from SMILES and solvent. NOESY/CACTUS and molecular drawing not included. Assignment suggestions rank predicted groups by shift proximity only (0.65 ppm proton, 12 ppm carbon); for proton use integral regions when present, otherwise peak lines. User selects tentative assignments; no global matching, no calibrated probabilities, no integration/multiplicity scoring or 2D evidence yet. Atom numbers refer to predictor SMILES parser order. Predictions and tentative labels saved in project archives. No external data sent for prediction.

## Database URL correction
Legacy CML export now passes InChI as a query parameter rather than a double-encoded path segment, avoiding the encoded-slash path rejection. Direct download links are visible immediately after compound resolution. Live server acceptance and CORS remain unverified; newer REST API migration is outstanding.

Integral analysis suggests the simplest positive integer ratio fitting all measured areas within 5% relative deviation, with smallest count at most 6 and largest at most 24. Applying it calibrates the measured integrals rather than rounding or changing raw areas. The suggested ratio is relative, not an absolute proton count.

Optional cross-origin reference connection: see proxy/README.md. A dedicated downloaded-CML importer opens records as comparison panes without changing the active experimental spectrum. Proxy deployment and live CORS testing remain outstanding.

Open Files accepts .xml and .cml reference exports, respects declared XML encoding, retains molecule coordinates/bonds, metadata, reported peak heights and original peak rows. Exact assigned/unassigned duplicates are consolidated for display; conflicting assignments remain separate. Program-tagged records are labelled calculated. Each record is separately selectable; first record opens as comparison pane. Missing intensities use unit-height sticks only. Atom references may refer to implicit hydrogens not present in the molecule atom array; no inferred remapping is performed.

## Project workspace
Named project with notes, multiple spectra, removal, saved active spectrum and comparison panes, per-spectrum view state and metadata inspector. Opening a project replaces the workspace after confirmation; ordinary spectrum imports append. Original vendor/reference metadata remains separate from editable user annotations. CML structure diagram supports atom selection and highlights directly matching peak rows; implicit hydrogen references without explicit atom coordinates remain unmapped. Archive remains SLN2 with an optional workspace saveframe tag; old archives remain readable. Comparison panes remain previews, not fully independent editors.


## Structure evidence preview (v0.4 development branch)

Enter a proposed SMILES and solvent, then open **Structure evidence** in the main workspace. Integrate individual experimental proton resonance groups; curate carbon peak lists to one peak per resonance. Select the appropriate experimental 1D and optional HSQC/COSY records from the same sample. Confirm the experiment types and axes (F2 proton, F1 carbon or proton). Click Evaluate structure. The panel lists unique tentative matches, shift residuals, optional calibrated integration residuals, local alternatives and unmatched observed/predicted groups. Optional HSQC/COSY evidence is mapped against the observed 1D positions and checked against predicted connectivity. Export the evidence snapshot as JSON; no existing assignments are changed. Everything in the panel is calculated locally.

This is not de novo elucidation, joint multidimensional optimisation, an experimental reference comparison or a calibrated confidence score. One-to-one matching assumes resolved groups, proton region midpoints approximate shifts, prediction errors can be substantial, and unexpected cross-peaks are not necessarily chemically impossible. No HMBC or DEPT evidence scoring yet. Record selection and experimental provenance require user confirmation. Reference and simulated records are excluded. The report is a temporary snapshot, not persisted in SLN2; export before changing the workspace. Regression tests are supplied; experimental validation and browser integration testing are outstanding.

Next acceptance gates: browser smoke test, experimental ethyl acetate and aspirin 1D/2D datasets, deliberately incorrect isomer controls, manual peak curation and independently verified assignment comparison. Only then consider joint inference, HMBC, DEPT and ranking multiple structures.
