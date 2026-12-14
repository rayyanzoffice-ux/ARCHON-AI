# ARCHON AI
**Design Smarter. Detect Earlier. Build Better.**

Offline residential and multi-floor service planning prototype. Download the portable ZIP from **Releases**, extract it and open portable/ARCHON.html (or ARCHON.html for a flat archive) in current Chrome or Edge with WebGL 2. The unsigned Windows x64 wrapper and batch launcher use the same file. No cloud account or server is required.

## Version 3.0 beta 2

[Route editing and obstacle checks](docs/routing.md). Open Arcade, choose Detour lab, then Edit route to compare the cost of a detour with two obstructed alternatives.

## Version 3.0 beta 1

[Drawing calibration and full-demand checks](docs/beta.md) · Test with Arcade.pdf. Verify a known span, then review feeder and branch drop, shared-pipe demand and horizontal fall. The stable 2.0 release remains available.

## Version 2.0 · Drawing-led coordination

Choose **Arcade · marked points** for the four-floor example. Click a terminal to see its source, destination, route reason, elevation profile and material share. Move a port or place a fixture to preview the impact. See [the coordination guide](docs/coordination.md).

![Service trace](evidence/trace.jpg)

Import a drawing and select **Confirm & coordinate marked points**. The full width of Arcade.png is 18 m. New plans start with one floor. Counts from room geometry are opt-in. The Market Square example uses estimated positions for stress testing. The residential sketch editor remains available separately.

## From a plan to five service networks

1. Select Import drawing. Use demo-projects/Study-12m.png or an upright high-contrast plan. Enter full sheet width including margins (13.0125 m on the sample). Choose **Residential estimates**.
2. Check suggested room uses, including any partial zones marked with an asterisk. Choose a source side. Generate the plan. In Systems, Coverage identifies skipped systems, failed connections and estimated endpoints. Use Simulation for scenario calculations.
3. In Model, use Reference image with a JPG, PNG or WebP. Adjust the six sampled finishes. The image supplies color cues only. The geometry comes from the plan. Exterior concept adds a temporary flat, terrace or gable roof and suggested openings. Export PNG for a still image. The conceptual preview does not change routing geometry.
4. Ctrl+S saves project JSON locally, including the drawing and a reduced copy of any style image. Avoid sharing private reference imagery. Open the project menu to restore a saved project.

See [the design method](docs/generation.md) and [limitations](ROADMAP.md). User drawings, project saves and private reference photos are excluded from this repository.

## Demonstration

Read [the three-minute script](docs/pitch.md). Practice in House 07, then invite a new obstacle. The starting layouts are deliberate test fixtures. Solutions are computed on demand. The independent drawing in demo-projects is for testing import. It does not contain the furnished example or any service information.

| Scenario | Issues | Total metres | Estimated PKR | Interpretation |
|---|---:|---:|---:|---|
| House 07 | 1 → 0 | 32.40 → 29.40 | 11,020 → 9,740 | P1 avoids S1 with a shorter path |
| 5 Marla Residence | 1 → 0 | 30.45 → 30.45 | 11,131 → 11,131 | A different path at unchanged cost |
| Coordination Lab | 6 → 2 | 59.85 → 46.86 | 24,706 → 20,478 | Locked duct and trapped endpoint remain |

These are illustrative comparisons against intentionally problematic baselines, using the benchmark's sequential correction order. They do not predict what a contractor will save. Full figures and CPU timings are in [bench.json](evidence/bench.json).

## Working with plans

- Choose the project name to open a demo, start blank, load JSON, set a comparison baseline or return to one. Keep independent versions by saving named copies via the browser. Autosave is a single browser-local slot. It can be overwritten on edits and project switches. Use Recover autosave before starting another project. Large embedded drawings may exceed browser quotas.
- [Import guidance](docs/recognition.md) describes PNG/JPEG, self-contained SVG, selectable PDF pages and the ASCII DXF subset. The dark-wall detector identifies candidates. Inspect every suggestion on the overlay. The supplied test sheet has 12 wall runs and five enclosed regions. Four rectangular regions and one partial zone in the irregular common area are extracted. Review suggested use and boundaries.
- Enter full sheet width or use Measure, click known endpoints and enter the known distance. Calibration rescales the plan horizontally and leaves heights and service radii intact. It is disabled for locked runs. Check gradients again after any scale change.
- In Plan, choose a tool then click twice. Wall, Door and Glass create separate segments. Divide an existing wall manually to make a gap first. Room and structure tools take opposite corners. Use Select to edit a shape, reclassify a rectangular zone, move a connection or change a radius. Turning a wall into a barrier blocks its full height. Drawings snap to a 10 cm grid. Escape resets the tool.
- A service tool connects two picked endpoints by a rectilinear initial run. Use Systems to inspect it. The text editor takes one X, Y, Z triple in metres per line. Add vertices for additional legs. First and last points are the source and destination. Drainage runs descend. Network graph counts explicit shared vertices and connected sets. See [engine notes](docs/engine.md).
- In Systems, click a run or issue. Compare alternate routes, change priorities, preview and apply. Resolve eligible checks several problem runs in order and asks before applying a batch. Manual changes trigger new issue and quantity calculations. Route replacement requires a separate action to avoid silently moving a service. Confirm each result including additional length or bends.
- In Model, use Walk with W/S and A/D for an eye-level camera. It can pass through walls. Orbit resets the view. Section shortens walls. In Review both views use the same camera. Quantities edits rates and optional emissions factors. Assistant supports a limited English command vocabulary, for example “optimize water”, “show clashes” and “cost difference”. It does not call a language model.
- See [export semantics](docs/exports.md) for PDF, XLSX, CSV, GLB, PNG and JSON. Keep JSON for editing. Save as archon-1 stores current p, baseline base, ranking weights, demo index and camera vectors. Each design stores dimensions, walls, rooms, obstruction boxes, route polylines, rate assumptions, optional raster and a change log. Derived quantities are recalculated on load. Undo and redo are held in memory for the session.

## Architecture and original contribution

```mermaid
flowchart TD
  A["Drawing"] --> B["Wall runs and rectangular zones"]
  B --> C["Calibrated project"]
  D["Manual edits and examples"] --> C
  C --> E["Plan and 3D scene"]
  C --> F["Service and clash checks"]
  F --> G["Feasible route candidates"]
  G --> H["Weighted comparison"]
  H --> I["Approved change"]
  I --> C
  F --> J["Quantities and reports"]
```

The original contribution is the integration of this correction loop, including branch preservation and change-sensitive route comparison, in a browser file. Three.js supplies rendering and GLB serialization. PDF.js rasterizes drawings. jsPDF and fflate support exports. See [license inventory](THIRD_PARTY_NOTICES.md), [competition, market, AWS diagram and judges’ questions](docs/research.md), [release status](ROADMAP.md) and SECURITY.md. This is AI-assisted work created before the event. Submission eligibility has not been established.

## Development

With Node 24 and npm on a connected build machine, run the following from this directory. The app itself runs offline.

```sh
npm ci
npm ci --prefix app/reader --omit=optional --ignore-scripts
npm run build
npm test
```

For the optional x64 launcher install Python and ziglang==0.13.0, then run packaging/Build_Windows.bat. The native shell uses only Windows APIs. Its only function is locating and opening the sibling HTML. No process manager or installer is required. To repair, re-extract the portable files. To remove, close the browser tab and delete the extracted folder. Separately remove browser storage and downloaded files if desired.

Browser regressions require Python, Playwright, Chromium, Pillow, ReportLab, PyMuPDF and openpyxl. Set CHROMIUM to your executable. Run python tests/import.py, python tests/reports.py, python tests/studio.py and python tests/actions.py and python tests/generation.py from this directory on Linux. Also run tests/recognition.py, tests/inputs.py, tests/plaza.py and tests/study.py. Run python tests/coord.py for sheet export, source edits and fixture changes. tests/record.py is a developer capture script using Playwright video and /tmp. Screenshots and logs are in evidence/. No sustained FPS target has been verified.

