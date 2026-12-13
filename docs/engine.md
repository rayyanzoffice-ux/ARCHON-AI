# ARCHON coordination kernel

The same ES module, `app/engine.js`, evaluates imported projects, manual changes and the three examples. It uses no network service or learned model. It evaluates conceptual service paths. A qualified engineer must check structural penetrations, routing zones, sizing and local requirements.

## Coordinates and sources of truth

- Positions are [x, elevation, z] in metres. The allowed envelope is [0,w] × [0,h] × [0,d]. Blocks use a minimum corner and positive spans. The envelope contains the full radius of each run.
- A route is an ordered path of centreline vertices, starting at its source and ending at its receiving fixture or outlet. An explicit radius sweeps out a capsule for each segment. This approximates a duct with a circular section. Elevation is measured from the project datum. No surveyed absolute elevation is inferred.
- The model treats a block as a hard obstruction. A wall becomes a full-height oriented box only when marked solid. A passable wall means the author allows a conceptual penetration for review. It does not establish that a structural opening is possible. Furniture, trim, glazing details and decorative objects are outside this calculation.
- Each route is its own supplied run. The engine does not infer a real distribution board or water source from a room name. Missing endpoints, coincident endpoints and zero-length runs trigger a connectivity review. The topology function combines same-system vertices at seven decimal places, then counts components by depth-first traversal. A junction has degree at least three. Distinct sources can legitimately create multiple components. Unmarked geometric crossings do not create tees. For an intentional branch, give both paths an explicit shared vertex. The rerouter rejects a path that loses an existing interior branch vertex.
- On a drain, every segment must satisfy y(start) − y(end) ≥ configured slope × horizontal plan distance. A vertical fall is allowed. This is a geometric gradient check. It does not predict flow rate, blockage, pressure or the correct pipe size.

## Contact calculation

For each run, first exclude objects outside its bounding box expanded by radius and configured clearance. For a beam or column, the squared distance between the segment point at parameter t and the nearest point of the box is piecewise quadratic. The algorithm partitions [0,1] at all face crossings and evaluates the clipped quadratic minimizer in each interval. The witness lies on the centreline at a minimum. Multiple equally deep witnesses may exist. An oriented wall is tested in wall-local coordinates.

For two finite centrelines, minimize their squared separation over the two bounded segment parameters, clamping at the endpoints. Subtract the swept radii to obtain the surface gap. A nonpositive gap is a hard clash. A positive gap below the configured separation is a clearance issue. A numerical tolerance of 10⁻⁷ m accounts for roundoff. Equal-system coincident endpoints allow a joint unless runs double back along the same direction. The kernel checks non-adjacent self-overlap, as well as direct reversals. Sharp mitres, minimum bend radii and installation access are outside its scope.

The register keeps the worst contact per route and obstacle pair. Between two routes, the unlocked one takes priority for correction. The register numbers are local to that calculation. Component IDs survive recalculation. Independent contacts with the same object may produce only one marker. Validation reruns after each proposed change. Dense drawings can be slower because the broad phase still visits all candidate pairs.

## Candidate generation and selection

1. Freeze both endpoints, all other runs and all structures. Reject locked targets, out-of-bounds terminals, terminals trapped in other systems or obstacles, and insufficient available drainage fall.
2. Build a bounded set of coordinate planes using endpoints, their midpoint, original vertices, envelope limits, obstacle faces plus radius, clearance and a 25 mm search buffer, and offsets near the source. The buffer and offsets are search heuristics. The clearance slider sets the actual separation test.
3. Enumerate axis orderings and single-offset bypasses, including vertical movement. Remove repeated and straight-through vertices. For a drain, distribute available fall in proportion to cumulative horizontal distance. Reject invalid paths and paths identical to the current geometry.
4. If fewer than three candidates survive for a non-drain service, use A* on the Cartesian lattice. Neighbours differ by one coordinate step. The state retains incoming axis. Edge cost is travel distance plus a bend penalty of 0.35 m equivalent, or 0.02 on the second pass. Manhattan distance is the lower bound. Up to five searches triple previously used edge distances to encourage variety. These search costs only generate paths for subsequent evaluation.
5. Recheck each candidate against the complete obstacle set and mandatory constraints. All solution generation is local to the selected run. No alternative means the bounded search found no admissible path. It cannot establish general infeasibility. A locked target, a sealed destination, a tight bend, a shared junction or missing search planes can require manual review.
6. Rank validated paths using the four objectives below. Report up to three, preferring paths more than 0.08 m apart in the deviation metric. The routine returns alternatives even when the existing route is already shorter. Compare the current design before approving a change.

For path P, use L = sum of Euclidean segment lengths and B = number of intermediate turns after removing redundant points. Let C = L × (material rate + labour rate) + B × fitting price. The change metric D averages two directed values. For each segment midpoint of P take its distance to the nearest segment of the original path, average these distances, then repeat with the paths exchanged. D is a geometric preference proxy, not a demolition estimate.

For each objective j in (L, C, B, D), use the range across *all* generated feasible alternatives. Set zⱼ = (xⱼ − minⱼ) / (maxⱼ − minⱼ). Exclude missing and constant objectives. Score = Σ(wⱼ zⱼ) / Σwⱼ over active positive weights. Smaller scores rank first. With no active weights scores tie at zero. Ties favour Pareto efficiency, fewer bends, then shorter length. A candidate is Pareto efficient among those evaluated if none is at least as good on every measured objective and strictly better on one. The ranking is a bounded heuristic. It offers no guarantee of a global optimum. Scores are relative to a particular search and should not be compared between projects.

## Estimating assumptions

The demonstrations use illustrative PKR per metre rates of 300 water, 200 electrical, 400 drain, 500 air and 150 data, plus 100 per metre labour and 80 per turn. The shared demo clearance is 0.08 m and slope is 0.01. These are unverified scenario inputs. They convey neither current market quotations nor legal requirements. Fitting expenditure is included in materials. Shared lengths are not deducted across separate paths. No allowances for procurement waste, valves, supports, pipe diameters, bundles, tax, labour complexity or architectural construction are included.

A missing material rate yields an unavailable cost. Optional carbon intensity is expressed in kg CO₂e per metre for a system. Multiply by installed length. An absent factor leaves the total unavailable. Neither fittings nor electricity use are included. Record the factor's material, geography, reference year and source separately before using it. No default emissions factors are supplied.

## Reproducible evaluation

From the repository directory run `node tests/engine.mjs` using Node 24. It replaces `evidence/bench.json` with machine details, named checks, medians and unrounded results. The checks include a seeded comparison against 100 independent interval minimizations, an A* maze, an impassable partition, a dynamic obstacle, an already short route, corner contacts, exact clearance, slopes, branch topology and missing prices.

The benchmark starts from authored routes, applies equal-priority first choices to each conflicting run in input order, validates every alternative and recomputes totals. The median of 11 trials includes validation, excluding rendering and the initial baseline summary. Per-run clearance means no registered conflict with that run and does not attest to real-world connectivity. Results vary with project edits and priorities.

| Example | Clash pairs | Clear runs | Length m | Bends | Materials PKR | Total PKR |
|---|---:|---:|---:|---:|---:|---:|
| House 07 | 1 → 0 | 1 → 2 | 32.40 → 29.40 | 4 → 3 | 7,780 → 6,800 | 11,020 → 9,740 |
| 5 Marla Residence | 1 → 0 | 2 → 3 | 30.45 → 30.45 | 3 → 3 | 8,086 → 8,086 | 11,131 → 11,131 |
| Coordination Lab | 6 → 2 | 0 → 3 | 59.85 → 46.86 | 7 → 6 | 18,721 → 15,792 | 24,706 → 20,478 |

The 5 Marla case shows that avoiding an obstruction can leave cost unchanged. The lab retains a trapped data source and a locked ventilation run. The cost delta in that case compares two unresolved layouts. No result predicts construction savings. The examples deliberately contain conflicts and do not constitute a representative building sample.

## Contribution

ARCHON combines oriented collision witnesses, a bounded three-dimensional candidate search, gradient regrading, branch preservation, diversity filtering and a normalized change-sensitive comparison in one browser-side workflow. A judge can edit geometry and test the result without a server. The implemented integration and code are original to this project. A*, depth-first traversal, Euclidean distance, Pareto dominance and weighted normalization are established techniques.
