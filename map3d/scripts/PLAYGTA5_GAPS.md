# Feature gaps against the playgta5 reference

16 October 2026. Reference evidence: `E:/playgta5/ENGINE_INVESTIGATION.md` and `README.md`. These describe a native-engine WebAssembly client snapshot, not a reusable React source tree. Static evidence does not establish which gameplay scenarios work in that snapshot; reference runtime parity remains unverified.

| Area | Current Padmanabhanagar implementation | Missing / incomplete |
|---|---|---|
| World | OSM footprints, roads, local places, generic façades | Reference-matched buildings, continuous terrain, complete interiors, calibrated street dressing |
| Street View | 187 cached metadata records and external panorama links | Image capture/selection, façade alignment, reconstructed geometry, verified place coverage |
| Character | Static player GLB with bob/stretch | Skeletal locomotion, turn blending, climbing, cover, swimming, entering animations |
| Pedestrians | Activity anchors, procedural limbs, reused player mesh | Authored varied people, independent animation, navmesh/crossing logic, schedules beyond local anchors |
| Vehicles | Scalar handling, proxy collision, model streaming | Suspension/wheel simulation, per-model orientation, damage, riders/drivers, realistic enter/exit |
| Traffic | Shared-vertex endpoint continuation, continuous bend offsets and proximity braking | Full junction routing/priority, signals, turn lanes, lane changes, parking, recovery; bike traffic excluded pending riders |
| Phone | Initial contacts/objectives/reference gallery/GPS | Interactive world map, waypoint selection, calls/messages, camera capture, persistence |
| Missions | Starter objectives/rewards | Campaign graph, cinematic scripting, branching outcomes and full mission replay coverage |
| Combat/police | Punch/wanted/chase foundations | Weapons inventory, aiming/cover, richer pursuit/search, animation and audio feedback |
| Graphics | R3F materials, lighting and streaming budgets | Authored PBR kit, calibrated exposure, consistent LOD, character skin/cloth, visual regression baselines |
| Audio | Ambient/radio/vehicle foundation | Spatial dialogue, animation-synced footsteps, material-dependent impacts and engine sound curves |
| Save | Local slots and restore UI | Migration and complete gameplay-state round trips across all added systems |
| Performance | Culling, nearby loading, FPS controls | Measured target-device budgets, prolonged-session memory/streaming tests |

Acceptance means observable equivalent behavior for a defined scenario, not matching filenames or listing a feature. Do not mark these complete based on the existence of the reference archive. Prioritize local identity, reliable controls and coherent street life before breadth.
