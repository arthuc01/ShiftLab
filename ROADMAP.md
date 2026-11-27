# Release gates
## 0.1
Validate raw and processed Bruker against TopSpin and nmrglue including byte order, scaling, quadrature, digital filter and axis. Add ZIP and compressed JCAMP. Implement canonical NEF model plus binary arrays and lossless archive, NEF parser and schema validation. Regression fixtures with redistribution permission.
## 0.2
Verify NMRshiftDB API/CORS and licensing, direct search/retrieval with provenance, automatic phase/baseline, multiplet classification and J fitting, additional vendor formats, report export.
## 0.3
Implement native 2D import and dimension-specific transforms, contour rendering, peak picking and projections. Add chemical structure editor, persistent atom/resonance links, standard NEF mappings where appropriate and NMReDATA roundtrip. Test on independently assigned COSY/HSQC/HMBC datasets. Do not mark stable until all acceptance gates pass.
## Architecture
Pure numerical modules, format adapters and a browser UI. Prototype uses native ES modules to avoid dependency/build overhead. Replace JSON arrays with typed binary storage and worker processing as data sizes grow. Preserve raw data and record processing provenance.
