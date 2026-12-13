# ARCHON | Competition and product decisions

Public information reviewed 13 December 2026, Pakistan time. Product capabilities below reflect published descriptions. No comparative performance test or customer survey was conducted.

## Eligibility and disclosure

The [AWS Student Builder Group at NUTECH listing](https://www.meetup.com/aws-sbg-at-national-university-of-technology/events/317758378/) advertises AWS Campus HackDay for 15 December 2026, 11 am–2 pm PKT in the NUTECH library. It identifies five tracks, individual entry or pairs, hands-on building and evaluation, and eligibility restricted to NUTECH students. The listing alone does not establish the IEEE affiliation or that this is precisely the event intended. [MLH lists a similarly named event](https://mlh.link/hack-day-islamabad-x-nutech) on the same campus and date with a different venue, timing and Gemini focus. Do not transfer its rules to the AWS event.

**Submission status remains unresolved.** Verify the exact track, allowed start time, permitted pre-existing artifacts, use of AI and third-party code, sponsor service requirements, judging weights, team registration, deadline, deliverable format, intellectual property terms and public repository policy with the organizers. This package was prepared in advance with AI coding assistance. Retain the package and timestamps privately as rehearsal material. If only on-site work is eligible, build a fresh permitted submission during the event and disclose any allowed reuse. Do not present this package as written on site. Do not use sponsor logos as evidence of endorsement.

## Market comparison and product choices

| Workflow and evidence | Implication for a small residential project |
|---|---|
| [Revit](https://help.autodesk.com/cloudhelp/2024/ENU/Revit-MEPEng/files/GUID-F60FC722-CBC5-409C-948B-6EEEDE2B2AF1.htm) generates alternative layouts. [Navisworks Manage](https://help.autodesk.com/cloudhelp/2027/ENU/Navisworks-Clash-Detective/files/GUID-B13377D4-8AFA-4E95-8435-C6DC4DF26AF4.htm) distinguishes hard and clearance tests. [Autodesk cloud coordination](https://help.autodesk.com/cloudhelp/ENU/BIM360D-Model-Coordination/files/clashes/Model_Coord_Supported_Files_Clash.html) depends on supported model formats. [Forma](https://www.autodesk.com/learn/ondemand/module/getting-started-with-autodesk-forma-for-conceptual-design) addresses site concepts. | Keep the initial input simple. Expose obstacle, affected service, gap and cost in one local review. A [user-reported duplicate clash](https://forums.autodesk.com/t5/navisworks-forum/duplicate-clashes/td-p/12448080) illustrates why counting individual intersections can overstate the number of repairs. |
| [Augmenta](https://www.augmenta.ai/electrical) targets electrical raceways. [DalusAI](https://dalusai.com/) presents coordinated Revit output. [Thermist](https://www.thermist.com/about) streamlines mechanical piping inside Revit. [Aginera](https://aginera.ai/solutions/ai-mep-design) describes plan-based drafting and explicitly leaves clearance checks to professionals. | Start without a Revit model. Demonstrate a spatial test on editable geometry, while leaving sizing and certification to engineers. Automated routing itself is established work. |
| [Planner 5D](https://support.planner5d.com/en/articles/18525576-about-upload-a-plan) documents input failures and possible review delays. [HomeByMe](https://home.by.me/en/tutorials/how-to-import-a-floor-plan/) supports tracing. [Sweet Home 3D users](https://www.sweethome3d.com/support/forum/viewtopic.php?t=15129) discuss scaling imported images. [Floorplanner](https://floorplanner.com/pricing/individuals) uses project credits for enhanced exports. | Keep manual correction and scale confirmation available. Bundle exports locally to eliminate a credit purchase at demo time. |

**Market hypothesis.** A residential designer preparing a first coordination meeting in Pakistan may value a portable drawing, a priced reroute and an auditable list of assumptions. Validate this with paired trials on unseen plans. Measure time to first checked alternative, manual corrections, missed obstructions and disagreement with an engineer's quantities. No demand, accuracy or return-on-investment claim follows from this review.

## Prior art and reuse decisions

- [CubiCasa5K](https://github.com/CubiCasa/CubiCasa5k) supplies a floor-plan dataset and multitask model. [FloorplanTransformation](https://github.com/art-programmer/FloorplanTransformation/blob/master/LICENSE) offers MIT-licensed code. Model weights and dataset permissions need separate checks. [RoomFormer](https://arxiv.org/abs/2211.15658) reconstructs layouts from point-cloud data, a different input class. A transparent geometry pass is easier to inspect offline on a CPU and requires manual review of ambiguous drawings.
- [IfcOpenShell and Bonsai](https://github.com/IfcOpenShell/IfcOpenShell/) provide IFC tooling and Blender authoring. The core library is LGPL. [FreeCAD](https://www.freecad.org/) offers desktop parametric modeling. [That Open web-ifc](https://github.com/ThatOpen/engine_web-ifc) offers MPL-2.0 browser parsing. [Speckle](https://speckle.systems/updates/saved-views/) illustrates saved model views. Future IFC work requires explicit unit, placement, opening and identity mapping, license review and round-trip fixtures. These references are separate from shipped dependencies.
- [Research on modified A* for MEP](https://ieeexplore.ieee.org/abstract/document/9798801) establishes path search as prior art. ARCHON's contribution is its integration of editable measured geometry, conflict-specific candidate review, explicit priorities and a local PKR comparison. No priority or patent claim is implied.
- The [Austrian Institute of Technology's AEC Hackathon Best Mashup project](https://publications.ait.ac.at/en/prizes/best-mashup-project/) linked sketches, 3D models and life-cycle assessment. For ARCHON, show material deltas and leave emissions unknown when the team has no defensible factor.

## Local workflow and optional AWS design

Only the local path is part of this delivery. The dotted path is a proposed design. No AWS resources, keys or paid calls are required.

```mermaid
flowchart TD
    A["Plan or saved project"] --> B["Review scale and geometry"]
    B --> C["Shared local model"]
    C --> D["3D view and clash tests"]
    D --> E["Rank feasible routes and estimate quantities"]
    E -->|Approved change| C
    C --> F["Local project and reports"]
    F -.-> G["Optional user-approved upload"]
    G -.-> H["Organizer-managed signing service"]
    H -.-> I["Private S3 object"]
```

A future storage adapter could accept project bytes and return a versioned object reference. Keep local download as the default. With explicit authorization and an organizer-funded account, request a short-lived [S3 presigned PUT](https://docs.aws.amazon.com/AmazonS3/latest/userguide/using-presigned-url.html) from an authenticated signing service such as Lambda. Upload directly to a unique private key, verify the checksum and test retrieval and expiry. Keep credentials and signed URLs out of logs and project files. Define a deletion schedule for private plans. A single round trip would be a small demonstrable AWS extension. Its eligibility depends on organizer rules. No cloud adapter was deployed or tested.

## Judges' questions

**Where is the intelligence?** Show the exact drawing features recognized, inspect missed items, identify the obstacle and compare candidates with the same endpoints. Explain the deterministic geometry and search. Do not imply a trained model or general language understanding.

**What if a judge changes the design?** Place a new obstruction across a visible route. Inspect the new intersection, compare feasible paths and recheck the accepted change. An empty candidate set means the search found no acceptable route. It cannot prove global impossibility.

**What if cost increases?** Report the increase. A cheap route through a solid beam is an invalid baseline for claiming financial savings. Separate the cost of resolving a clash from savings against a feasible alternative.

**Can a contractor build this?** This is a conceptual coordination study. A professional must verify dimensions, structural penetrations, loads, pressure, drainage and applicable requirements before use.

**Why local?** Local analysis keeps the demonstration usable without a network and avoids sending drawings off the device. A shared laptop still needs access controls and a deliberate project retention policy.
