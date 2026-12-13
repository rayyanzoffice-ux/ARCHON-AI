## 2.0 · Drawing-led coordination

See the [coordination guide](coordination.md) for service sheets, manual placement, shared material accounting and updated defaults. Earlier examples and test results below describe previous releases.

# Prototype 1.0 verification

Offline browser tests ran with Chromium and software WebGL. The test plans are original examples. They are unsuitable for measuring accuracy on unseen drawings.

| Check | Observed result |
| --- | --- |
| npm test | Geometry, three conflict benchmarks, generation, plaza and engineering scenario checks passed. Two constrained conflicts deliberately remain in Coordination Lab. |
| tests/import.py | 11 cases including rejection of unsupported and corrupt inputs. Study-12m produced 12 wall strokes, one proposed gap and five zones. |
| tests/recognition.py | Both Arcade PNG and PDF yielded a width hint of 18 m, five labeled zones, two gap suggestions and ten markers including a column. The test verified all nine fixture locations against exported plan coordinates. |
| tests/inputs.py | PDF page choice, ignoring a marker, adding a socket, plaza generation and simulated camera start/stop passed. |
| tests/actions.py, tests/generation.py and tests/studio.py | Editing, recovery, batch resolution, pricing, locks, commands, reference finishes, navigation, multiple viewport sizes and PDF export exercised. |
| tests/plaza.py and tests/study.py | Market Square, single-floor replacement, six levels, JSON reload, core comparison, pressure warnings, controls and exports passed. |
| tests/reports.py | Reopened PDF, XLSX, CSV and GLB outputs for three examples. |

Arcade uses one repeated sheet across four levels. The prepared example has 340 paths, including 64 drawing-based paths and 276 proposals. The initial core had two flagged paths. The alternative at X 9 m and Z 6.6 m had zero flags under the implemented checks. The illustrative difference including allowance was PKR 14,333. This is a comparison of scenarios, not a verified saving.
