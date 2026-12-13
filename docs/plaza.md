## 2.0 · Drawing-led coordination

See the [coordination guide](coordination.md) for service sheets, manual placement, shared material accounting and updated defaults. Earlier examples and test results below describe previous releases.

# Multi-floor coordination

Open ARCHON.html and choose **Plaza · multi-floor** in Model to inspect Market Square. For a new building use **Import drawing** and set the width of the entire sheet including its margins. Select **Confirm & open plaza**. Both Plaza-Shops.png and Plaza-Offices.png use a 40 m width. Check the scale against a known dimension before using any quantity.

1. Check walls, zones and obstacles in Plan. Plaza from this plan starts a separate service design from geometry. Existing single-floor routes stay in the house workspace.
2. Set the storey count, height, service core position, roof drains, slope, clearance, conductors and sample PKR prices in Building & rates. The prototype accepts 1–30 levels with a 12,000 path limit.
3. Floors repeat by default. Under Level drawings replace individual floors using aligned drawings with the same margins and scale. Keep aspect ratios within 1.5%. Review inherited structural blocks.
4. Check Rooms & fixtures. Uses, areas and perimeters suggest quantities. Small utility zones may be assumed wet when an imported plan lacks a known wet room. Correct room types and fixture counts per level or across floors. Select a route and use Move endpoint to pin an exact location.
5. Filter by service and level to trace runs. Review flags before using the schedule. Save the plaza project as JSON to resume. Export Excel for conductors, endpoints, quantities and vertices, CSV for routes or PDF for a printable schedule.

## Reading the measurements

Each electrical endpoint has an assumed radial path back to a floor panel. Feeders connect to the core. Lights, switches, sockets, AC, detectors and appliance feeds are proposals. Individual conductor IDs share a path by default (line, neutral and protective earth). Data links are counted separately. The model does not infer concealed wiring, determine actual switching topology, select rated cables or calculate protective devices. Radial allowances can substantially overstate cable use.

Basins receive hot, cold and waste connections. WCs receive cold and waste connections. Drainage, ventilation, storm and indicative sprinkler paths are also included. Shared pipe and duct quantities merge collinear overlaps. Waste slopes use simplified geometry and may require raised connections. Prices include flagged paths and represent sample material allowances only.

Screening checks obstacles, solid wall bounds and different services. Ordinary penetrations, same-service conflicts, supports, access, fittings, capacity, hydraulics, fire protection and local code compliance need separate review. A clear report only means the limited geometric checks found no flags. Obtain professional verification before procurement or construction.

## Sample verification

Market Square uses four 40 × 28 m levels with 44 zones and 4,480 m² gross area. The default run produces 972 electrical, 96 cold water, 56 hot water, 144 waste, 152 ventilation, 104 data, 4 storm and 256 sprinkler paths. Excel includes 2,916 electrical conductor records plus 104 data records.

Run node tests/plaza.mjs for geometry and quantity tests. After building, run python tests/plaza.py with Playwright and Chromium installed for browser checks. The offline browser test covers edits, moving an endpoint, six levels, alternate floor plans, reload and exports. Windows Chrome was separately checked for plaza opening, electrical selection, floor filtering and drainage display.


## Engineering review in 0.4

Select Engineering review in Plaza. Edits recalculate all floors and persist in plaza JSON. Click a switch to highlight associated lights in purple. Branches group devices within each room by type and assumed load. AC and appliance outlets get dedicated branches. Lights are distributed across nearby switches with preference for those with fewer links. Switching is a logical relationship only. The geometric takeoff still uses separate radial paths. Review missing or unused switches and loads above the target.

Panel totals sum all assumed watts without diversity. Branch current uses P/V with unity power factor. The equivalent copper area uses twice the longest one-way branch distance times current times 0.0175 ohm mm²/m divided by the allowed voltage loss. It excludes thermal rating, protective devices, feeder loss and installation conditions.

Each water path is evaluated independently with one outlet flowing. Pressure in kPa equals inlet pressure minus 9.81 times rise in metres minus f(L/D)v²/2 for water at 1,000 kg/m³ and a fixed Darcy factor. No simultaneous demand or fitting losses. Gravity paths are checked segment by segment for fall. The flow-only diameter is the diameter of a circle of area Q/v. It does not account for partial filling, venting, stacks or combined flows. These numbers are scenario outputs only.

Compare core positions recalculates the current core and up to five central alternatives. It ranks them by flagged paths then material estimate including allowance. Apply changes explicitly and use Undo to revert. The search does not establish shaft availability. Wall openings are candidate gaps of 0.6–3.5 m between aligned strokes. Check against original drawings.

Excel includes Scenario, Panels, Branches, Controls, Pressure and Gravity. PDF and CSV remain route reports. Run node tests/study.mjs and python tests/study.py for additional checks. Set CHROMIUM to your browser executable for Python tests.
