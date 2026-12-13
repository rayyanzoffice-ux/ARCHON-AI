# Reading labeled drawings

The offline build embeds Tesseract.js and English language data. Raster labels are read after wall removal. PDF text positions are preferred when present. Explicit sheet-width labels such as SHEET WIDTH 18 M and supported DXF unit headers provide hints. Confirm the width even when a hint is available. Widths of individual rooms are not a reliable substitute.

The review screen shows possible gaps, geometry-based column and light candidates, recognized text and manual points. A label gives an approximate location at its printed center. OCR scores describe characters only. Use the room menus and point selectors to correct, add or ignore items. Choosing Open leaves an unfilled gap in the model. Changing an opening does not re-segment the inferred rooms.

Plaza supplements detected points with assumed quantities for other device types. Set unwanted counts to zero. The Endpoints sheet distinguishes Drawing, Proposed and Manual placements. Cold and hot supplies use small offsets around the fixture. Confirm every run including those taken from drawings.

# Drawing import and review

Use a cropped, upright residential floor plan on a light sheet. Dark, filled orthogonal wall strokes work best. Keep useful room and fixture labels. Remove distracting title blocks and furniture if they interfere. Keep straight walls at least 6.5% of the shorter side of the sheet and their thickness around 0.3–7% of that side. File size is limited to 20 MiB. The normalized preview is stored as PNG, up to 1,400 pixels along the longer side. Keep the source file separately.

## Calibration

The provisional 12 m spans the **entire drawing width**, including margins. For a known distance L in metres between points separated by S pixels, set full width to L × image width in pixels / S. In Study-12m.png the outside wall **centrelines** are 960 pixels apart on a 1,041 pixel sheet. Use 12 × 1,041 / 960 = **13.0125 m**. The drawing has 13-pixel strokes, about 163 mm at this scale. Check every detected wall and fit doors or glazing manually. Assign each rectangular room a use. Unrecognized zones initially have a utility label. Design all services suggests room uses from geometry. Review structure separately. Inferred wall strokes are initially permeable to route planning.

## Supported inputs

- PNG, JPG, JPEG and self-contained SVG via the browser image decoder.
- PDF page selection via bundled PDF.js. Use simple vector drawings or scans. Passwords, unusual codecs, non-embedded fonts and forms are outside the tested class. Rendering runs locally in-process, so a complex document may pause the workspace.
- ASCII DXF ENTITIES containing orthogonal LINE and straight LWPOLYLINE edges. Other entities and diagonals are ignored, and curved polylines are rejected. Use a file containing only the intended wall centreline layer. Up to 10,000 segments are rasterized with Y flipped and fit to their coordinate extents. DXF width means the horizontal span of those extents. Initial wall thickness is an editable 150 mm assumption at provisional scale. No drawing units, blocks, elevations, line weights or layer semantics are read.
- No IFC, perspective correction or general symbol recognition. Use trusted drawings only.

## How it works

A grayscale histogram selects an Otsu threshold capped for dark ink. Orthogonal scans group adjacent runs by endpoint proximity and reject short or implausibly thick strokes. Each surviving strip yields a centreline with square end-cap allowance and a measured thickness. Flood fill on the reconstructed wall mask finds enclosed regions. Rectangular candidates require at least 96% of their bounding rectangle and 0.8% of the drawing area. Other bounded shapes are checked for a partial zone. An irregular common area may be skipped, and an opening may merge rooms or connect them to the exterior. A typographic rule or furnishing can become a false wall. Thin paired outlines can become duplicate walls. A blank sheet returns zero candidates for manual tracing. Geometry estimates do not have calibrated probabilities.

## Verification

The browser test in tests/import.py builds the importer independently with esbuild. Install its nested dependency with npm ci --omit=optional --ignore-scripts inside app/reader, install esbuild in the project and provide Python Playwright, Pillow and ReportLab. Run python tests/import.py with Playwright Chromium installed or CHROMIUM set to its executable path.

The offline run in evidence/import.json covers 11 inputs. Study-12m yielded 12 wall runs and four rectangular room candidates. The irregular common area produced a fifth, partial zone. The first wall length and thickness after scaling were within 1 mm of the fixture values. Five other clean or mildly blurred two-room inputs yielded five runs and two rooms each. A white sheet returned no candidates and four invalid or unsupported inputs were rejected. These controlled checks measure fixture behaviour, not general architectural accuracy.

PDF.js 5.4.624 is bundled from pdfjs-dist under Apache-2.0. See pdfjs-LICENSE.txt. The nested production dependency audit returned no known advisories during testing.
