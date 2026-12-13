# ARCHON 3.0 beta 1

This build extends the desktop coordination prototype. Use the [stable build](https://github.com/rayyanzoffice-ux/ARCHON-AI/releases/tag/v2.0.0) for comparisons.

## Check a drawing

Import Arcade.pdf or a flat orthogonal plan. Blue strokes indicate wall candidates. Verify room labels and openings. A swing symbol needs a leaf and matching arc. Parallel gap strokes suggest glazing. Where geometry is ambiguous the edge-position guess is labelled for review. Long gaps, nonstandard symbols, rotated scans and text can cause errors. Room extents are rectangular approximations. Gap spans are between detected stroke endpoints, not clear widths.

Use a long known dimension in metres. Click Pick two points and then its endpoints. Sheet coordinates include margins. The width equals the known distance multiplied by the sheet width divided by the picked distance in the same coordinate system. A difference over 1% from detected width displays a warning and a restore button. This threshold is a UI reminder. A single calibration cannot correct perspective or unequal axis scales. Review dimensions before confirmation. Base calibration does not automatically register replacement levels.

## Compare loads

Choose Arcade, select a route and examine its inspector. Engineering review allows changes to scenario assumptions. Excel contains FullDemand and Segments. Drawing flags remain separate from demand warnings.

* For power the single-phase resistive approximation uses I = P/V and round-trip drop = 2 × 0.0175 × length × I / copper area. Sum the whole panel feeder drop and the branch drop assuming all branch load at its farthest point. The older area estimate is branch-only. No thermal, fault or protection calculation.
* Supply compares one flowing terminal with all modeled terminals flowing. Sum identical outlet rates on each shared straight interval. Speed equals flow in cubic metres per second divided by bore area. Subtract 9.81 kPa per metre rise and sum f × L/D × speed² / 2 kPa for water at 1000 kg/m³. Fixed friction factor, uniform bore, no fittings, balancing, pump curve or loop solution. Hot and cold loads are independent.
* Waste and storm report equivalent full-area speed from combined flows and horizontal fall target from grade times run. Check minimum local grade separately. This excludes partial-flow hydraulics, venting, stack capacity and fixture-unit rules.

These are screening scenarios. Confirm equipment, routes, loads, port positions, local requirements and design calculations with qualified professionals before use. Sample values are illustrative.

Methods for comparison: [Schneider Electrical Installation Guide](https://www.electrical-installation.org/enwiki/Calculation_of_voltage_drop_in_steady_load_conditions) and [EPA EPANET manual](https://nepis.epa.gov/Exe/ZyPURL.cgi?Dockey=P10113EM.txt). This prototype does not implement EPANET.

Run npm test and, after building, python tests/survey.py with CHROMIUM set to the browser executable and Python Playwright installed.
