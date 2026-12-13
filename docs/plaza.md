# Multi-floor coordination

Open ARCHON.html and choose **Plaza · multi-floor** in Model to inspect Market Square. For a new building use **Import drawing** and set the width of the entire sheet including its margins. Select **Confirm & open plaza**. Both Plaza-Shops.png and Plaza-Offices.png use a 40 m width. Check the scale against a known dimension before using any quantity.

1. Check walls, zones and obstacles in Plan. Plaza from this plan starts a separate service design from geometry. Existing single-floor routes stay in the house workspace.
2. Set the storey count, height, service core position, roof drains, slope, clearance, conductors and sample PKR prices in Building & rates. The prototype accepts 1–30 levels with a 12,000 path limit.
3. Floors repeat by default. Under Level drawings replace individual floors using aligned drawings with the same margins and scale. Keep aspect ratios within 1.5%. Review inherited structural blocks.
4. Check Rooms & fixtures. Uses, areas and perimeters suggest quantities. Small utility zones may be assumed wet when an imported plan lacks a known wet room. Correct room types and fixture counts per level or across floors. Select a route and use Move endpoint to pin an exact location.
5. Filter by service and level to trace runs. Review flags before using the schedule. Save the plaza project as JSON to resume. Export Excel for conductors, endpoints, quantities and vertices, CSV for routes or PDF for a printable schedule.

## Reading the measurements

Each electrical endpoint has an assumed radial path back to a floor panel. Feeders connect to the core. Lights, switches, sockets, AC, detectors and appliance feeds are proposals. Individual conductor IDs share a path by default (line, neutral and protective earth). Data links are counted separately. The model does not infer concealed wiring, pair switches with luminaires, group circuits, size cables or calculate protective devices. Radial allowances can substantially overstate cable use.

Basins receive hot, cold and waste connections. WCs receive cold and waste connections. Drainage, ventilation, storm and indicative sprinkler paths are also included. Shared pipe and duct quantities merge collinear overlaps. Waste slopes use simplified geometry and may require raised connections. Prices include flagged paths and represent sample material allowances only.

Screening checks obstacles, solid wall bounds and different services. Ordinary penetrations, same-service conflicts, supports, access, fittings, capacity, hydraulics, fire protection and local code compliance need separate review. A clear report only means the limited geometric checks found no flags. Obtain professional verification before procurement or construction.

## Sample verification

Market Square uses four 40 × 28 m levels with 44 zones and 4,480 m² gross area. The default run produces 972 electrical, 96 cold water, 56 hot water, 144 waste, 152 ventilation, 104 data, 4 storm and 256 sprinkler paths. Excel includes 2,916 electrical conductor records plus 104 data records.

Run node tests/plaza.mjs for geometry and quantity tests. After building, run python tests/plaza.py with Playwright and Chromium installed for browser checks. The offline browser test covers edits, moving an endpoint, six levels, alternate floor plans, reload and exports. Windows Chrome was separately checked for plaza opening, electrical selection, floor filtering and drainage display.
