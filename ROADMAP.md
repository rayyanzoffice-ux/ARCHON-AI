# 0.3.0 update

[Plaza workflow and verification](docs/plaza.md) covers multi-floor routing and reporting. Remaining work includes reliable symbol recognition, engineered circuit grouping and hydraulics, verified pricing and photorealistic reconstruction. The checklist below records the previous release.

# Release checklist · 0.2.0

Current phase is portable prototype verification. The 38-section brief describes a larger product. This release covers a focused desktop workflow. No overall completion percentage is assigned.

| Area | Status and evidence | Remaining work |
|---|---|---|
| Research | Product comparison, competition uncertainty and AWS proposal in docs/research.md | Organizer confirmation, independent field interviews |
| Input | 11 importer cases including valid and invalid inputs, offline Chromium | Scans with skew, annotation removal, OCR, doors, fixtures, IFC and classifiers |
| 2D and 3D | Shared metre coordinates, editable geometry, furnishings by room preset, orbit, top, walk, short walls and X-ray. See evidence images | Image-based finishes and conceptual facades only. No exact photo reconstruction, arbitrary cutting plane, multiple levels or 3D model import. Room zones are separate records. Wall changes do not resize room zones. Furniture can cross openings |
| Manual editing | Two-click objects and initial routes, selected properties, coordinate lists, radius, barrier flag, service locks, measurement, undo and redo | No drag handles, group transforms, full split/merge, independent floor heights or snapping to every vertex |
| Coordination | Five run types, issue witnesses, shared-vertex graph, grade checks, bounded alternatives, batch and individual correction. 22 named checks, three measured benchmarks | Sources and fixtures are path endpoints. Generation supplies proposed points. Confirm positions. Heuristic service trees and simplified per-run pressure, electrical and air scenarios are implemented. No OCR, structural inference, hydraulic network solver, thermal analysis, Wi-Fi coverage or certification |
| What-if | Recalculation on edits, explicit review before changing routes, synchronized comparison, local rates, optional carbon factors | Single-threaded recalculation can pause on complex drawings. No global optimum, cutting optimizer, moving divider, automatic price feeds, CSV price import, verified city profiles or verified emission factors |
| Confidence | Source overlay, scale flag, candidate counts, review note, manual edit origins and configurable assumptions | No learned probabilities, per-entity verification dashboard or complete provenance database |
| Assistant | English command matching, geometry and cost lookup | No LLM, speech, gestures, Urdu or AWS connection |
| Files | Project JSON, local recovery slot, baseline, change log and export modules. 12 report checks plus browser journey | No multi-project database or persistent undo tree. Browser file storage rules vary. No IFC export |
| Packaging | Offline HTML, x64 PE launcher and batch file, source and tests. Linux Chromium offline run at four desktop sizes | Windows Chrome tested. Native launcher and sustained GPU performance unverified. No installer, signing, automatic repair or non-WebGL fallback. No separate stop script because no service runs |
| Presentation | Three-minute screen recording, deck, pitch and judges' questions. Examples include unresolved and unchanged-cost outcomes | Rehearse on the presentation laptop before use |

## Evidence boundaries

The test count describes individual groups, not a certification suite. Rendering was inspected on Linux Chromium with software WebGL. Engine benchmark medians exclude rendering. Only examples and controlled fixtures have been evaluated. Test the local hardware, obtain organizer approval and collect professionally reviewed annotated plans before expanding the supported input class.

The source is checkpointed in the release archive. No historical per-phase version series is supplied. A feature appearing in the UI alone is not proof of validation. See the test scripts and logs for exact steps.

