# Routing and editing in 3.0 beta 2

Extract the package and open ARCHON.html. Open Arcade and choose Detour lab from the project selector. The example adds two artificial full-height barriers to one floor. The kitchen basin is selected. Choose Edit route, then Compare costs. Each option rebuilds the coordination model. Check the warning count as well as the selected route. The project may already have unresolved issues.

## Editing

Choose X first or Z first for the horizontal leg order, starting from the distribution point even for drains. Click the sheet to add up to 32 waypoints. Select a numbered point, then click its new position. Snap to 50, 100 or 500 mm, or choose Free. Use + and − to zoom and scroll to pan. Measure returns straight plan distance, excluding vertical travel. The dashed orange line marks the original path. Automatic discards manual bends in the preview. Apply commits changes. Close cancels. Undo restores the preceding configuration during this session.

Compare costs replaces the preview with the best of three options, automatic and the two direct orders. It prioritizes a clear selected route, fewer project path warnings, fewer demand warnings, lower sample material cost and then fewer bends. It does not minimize installation cost. Inspect warnings before use. Flagged manual designs can be retained for review.

Lock route holds the exact branch geometry through recalculation. Locked paths are checked first. Obstacles can still flag a locked route. Unlock before moving its port or endpoint or removing the route. Use Save project to retain edits and locks. Save a separate copy before replacing floor drawings. Manual waypoints are associated with route IDs. Verify their assignments after changing room or device schedules.

## Limits

Direct paths and short offsets are tested first. Difficult paths can trigger bounded orthogonal A* search along expanded obstacle and service boundaries. Its score adds 0.18 m per turn as a preference. Search stops at 4,200 queue removals. It uses the service elevation or graded branch then checks 3D segments, terminal approach and risers. Drain grade depends on path length. This search can miss feasible routes. It does not guarantee an optimal network. Unresolved paths remain flagged. Walls require the solid setting to block routes. Same-service interferences, slab penetrations, structural approval, fitting envelopes and installation access require independent review. The editor applies to individual coordination branches. Vertical feeders are controlled through service ports.

Run npm test, then build the portable app and run python tests/editor.py with Playwright and CHROMIUM pointing to a Chromium executable.
