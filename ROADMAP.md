## 2.0 · Drawing-led coordination

See the [coordination guide](docs/coordination.md) for service sheets, manual placement, shared material accounting and updated defaults. Earlier examples and test results below describe previous releases.

# ARCHON 1.0 · Prototype release checklist

The competition prototype is packaged for offline Windows use. Evidence comes from synthetic examples and controlled tests. No competition submission or eligibility decision is included.

## Implemented and exercised

- Import raster, SVG, PDF and orthogonal ASCII DXF. Select PDF pages. Calibrate by sheet width, explicit width hint or a known span. Review room labels, openings and fixture positions.
- Build a furnished scene, change finishes with a reference image, preview a roof and walk through the single-floor model.
- Create a single-floor service proposal, inspect clashes, compare route alternatives, preserve locks, undo changes and reopen saved work.
- Plan repeated or distinct storeys. Review floor panels, control associations, conductor IDs, elevations, slopes, pressure scenarios and material allowances. Compare service core positions.
- Save separate model and plaza files. Export schedules and single-floor visualization files.

## Partial or experimental

- English OCR recognizes a limited vocabulary. Vector text and simple shape heuristics supplement it. Geometric confidence is qualitative. Stair geometry depends on a room label. No general symbol library, perspective correction, IFC or native DWG import.
- Appearance is procedural. Photos guide colors. They do not reconstruct exact elevations or photorealistic interiors. Roof and facade proposals are illustrations.
- Keyword control is local. Speech requires browser support and an installed local language pack. The optional movement control uses broad frame differences rather than joint tracking. Camera start and stop were exercised with simulated media. Physical microphone and gesture accuracy remain unverified.
- Route reviews exclude same-system clashes in plaza mode and require review of wall and slab crossings. Logical switch links do not replace a wiring diagram. No protective device design, simultaneous hydraulic solver, fire certification, verified local rates, or legal approval.
- Automatic route comparison is bounded. Real projects can have unresolved endpoints. A repeated floor can multiply the effect of a single recognition error. Recheck replacement floors, which must have aligned margins and scale.
- Hardware-dependent rendering, unsigned launcher, browser storage quotas and possible delays on large drawings remain. Use explicit file saves.

## Follow-up validation

Obtain authorized annotated residential and commercial drawings, measure symbol precision, verify simultaneous flows and protection design with qualified specialists, and test more Windows GPUs and language packs. Confirm competition disclosure terms independently before submission.

See [release checks](docs/checks.md) and [plaza calculations](docs/plaza.md).
