# Offline handoff

Use Save Project for editable data. The report files are handoff snapshots. Apply or discard a route preview before exporting. Confirm scale and all design assumptions before interpreting quantities. Quantities cover service runs and bends, excluding all other construction items. PKR rates are scenario inputs. Emissions require a supplied factor for each system.

## Reading the files

- The A4 PDF shows the viewport, a plan drawn directly from coordinates, open issue locations, baseline pairs no longer reported, materials and service comparisons. A removed pair can reflect deletion or changed classifications, so confirm the change in the project. English / Latin text is supported by the built-in PDF font.
- The workbook contains Summary, Comparison, Materials, Pipes, Cables, Issues, Rates, Environment and Coordinates. Materials has formulas for bend and run costs plus labour. Summary computes changes as current minus baseline. Comparison and Environment are snapshots. Edit assumptions in ARCHON and re-export to keep all sheets consistent. Display rounding is independent of stored numbers.
- CSV provides route-level materials and costs as UTF-8. Formula-like text is escaped. GLB exports the visible model in metres with Y up. Selection markers, enlarged route symbols, section state and visibility can affect appearance. Read diameters and true path coordinates from the workbook. GLB is for viewing, not fabrication or IFC exchange.

## Reproduction

Run `python tests/reports.py` from the source root after installing the application build dependencies plus Python Playwright, openpyxl and PyMuPDF. Set CHROMIUM to a working Chromium executable. KEEP_REPORTS=1 saves sample PDF and Excel files under evidence. The browser is taken offline, renders the project with the actual viewport, exports the four formats and reopens them. Case 0 applies the first ranked correction and checks that the issue count decreases. The other two cases preserve their initial routing. These tests target the export module directly. They do not automate native Excel, a Windows print driver or the application menu.
