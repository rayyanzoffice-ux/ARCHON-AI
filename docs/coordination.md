# Drawing-led coordination in 2.0

New coordination projects use one sheet and start from marked devices. A drawing with no devices gives an empty schedule. Room names alone do not authorize service counts. Estimates are opt-in. Explicit room counts and roof drain counts remain active in both modes. Imported fixture labels are approximate. Cold and hot connection centers are offset by up to 0.13 m from the marked fixture. Review them before measuring. Changing floor count repeats the base drawing unless another sheet is supplied.

## Trace a connection

Start with Arcade and choose a cold-water terminal. Inspect its path and elevations, original position basis, assigned port and reason. A square marks the service interface. A filled junction dot represents a branch at a modeled node. A crossing in plan does not prove connectivity. The route may extend vertically outside the selected storey. Isolate route hides other paths. Export the current concept sheet as SVG or inspect the model in 3D.

Use Set service port for coordinates in sheet metres, or choose Move port and click the drawing. Each service has one vertical core location across all levels. A selected port overrides the common core for that service. The port is a boundary of the model. It does not establish a tank, pump, transformer or external sewer connection. Port changes recalculate the other services and preview quantity and flag differences. The choices are bounded geometric alternatives and can retain unresolved conflicts.

## Quantities and connectivity

The network groups collinear runs of the same service in XYZ and splits at their endpoints. A directed traversal starts at each port, following supply flow and reversing the traversal for gravity systems. Electrical and data connections must also meet the floor feeder. A geometrically linked path can still have clearance or demand warnings. Floor connections, electrical controls, and service assumptions need independent review.

In Excel, Segments lists physical intervals, endpoint coordinates, node degrees, usage counts and a representative route. Ports lists origin assumptions. Endpoints lists the source, destination, location basis, route reason and allocated length. If two routes share a metre of pipe they each receive 0.5 m of material. Individual conductors and data cables are counted separately. Sample PKR allocations are model snapshots. Recalculate in the app after changing rates. The snapshot includes flagged work and omits fittings and labour.

## Checks and limitations

Arcade represents four repetitions of an original five-zone example. It has 64 drawing-based runs and eight distribution connections. Each office light is missing a switch. Adding one in R2 on Level 1 links that light and leaves three other floors unresolved. Market Square remains the 1,784-path estimated stress test. Earlier release reports describe different defaults.

The implementation is limited to conceptual coordination. The physical line graph does not infer installation details, solve simultaneous hydraulic demand, verify protection devices or check all penetrations. The residential sketch and coordination proposal use the same floor geometry but have separate routing logic. Coordination settings for the current drawing can be saved with its model after closing the coordinator. Check the model again after geometry edits. Standalone projects and built-in demos should be saved inside Coordination.
