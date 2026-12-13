# Drawing and case notes

## Unseen-input exercise

Load Study-12m.png as a drawing. Enter **13.0125 m** when calibrating the entire untrimmed image width. It has 1,041 columns and 881 rows at 80 pixels per metre, including blank margins. The external wall centrelines are 12 m apart horizontally and 10 m vertically. Wall strokes span 13 pixels, about 0.163 m.

The drawing has twelve straight wall runs enclosing five regions. The two rooms on the right are bedrooms. A bathroom sits at the back, the courtyard occupies the interior rectangle, and the remaining open space is a common room. The continuous wall outlines are intentional to test room segmentation. A detector may split a run at an intersection. Review the detected topology, especially the inner boundary of the common room. Add openings and services manually. The PNG contains no evidence of door placement, heights, structure or connections. It tests recognition separately from the furnished cases.

The optional authoring script drawing.py regenerates the image using Python and Pillow. Neither is needed for normal use.

## Built-in cases

The three editable cases originate in app/demos.js. Their starting defects are intentional. Their paths are independent design inputs. No solved route or predicted saving is bundled.

| Case | Ground truth at reset | What to show |
|---|---|---|
| House 07 | 12 × 10 m courtyard house. Water P1 crosses beam S1 at (5, 2.46, 3.10) m in X, elevation, Z order. | Compare a correction to a wasteful rectangular detour. Then place an obstacle on the new route away from either end. |
| 5 Marla Residence | 25 × 45 ft = 1,125 square feet under a 225 square foot marla assumption. P1 crosses column S1. | Check if a valid detour costs more and explain why. Rates in PKR are illustrative assumptions only. |
| Coordination Lab | Six initial contacts across five services. The air route V1 is locked. Data N1 starts inside S5. | Check that locked geometry stays fixed and no legal path is offered from a trapped endpoint. Confirm the endpoint with a designer before relocating it. |

All cases are conceptual single-level studies. Room rectangles are furnishing zones, so their sum can exclude circulation. Walls initially permit conceptual crossings. These require penetration review. Positions along services represent assumed connection points, not detailed fixture or fitting installations.
