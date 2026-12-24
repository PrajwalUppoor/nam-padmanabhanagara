# Implementation and acceptance status

The CLI and MCP `asset_pipeline` tool share the same queue, leases, reference records, validation and install gates. See README.md for commands and PROGRESS.md for generated counts. Use the actual queue for live status; this document does not mark queued work complete.

Implemented: snapshot-derived work inventory; worker claims and expiry; local reference scan; Supabase cache lookup; explicit source attachment; Blender build jobs; GLB geometry/grounding/material checks; content hashes; versioned runtime installation for buildings and other mapped features; evidence-backed review and completion gates; revision/uninstall paths.

Installed is not complete: Brahmins Cafe has a first-pass model and inferred placement, with signage/weathering and placement acceptance outstanding. The map-wide queue is not a finished reconstruction. Google browser origin access is blocked by a saved permission setting; cached panorama metadata is not imagery or a facade survey. Do not bypass that denial through alternate browser/API routes.

Character authoring is separately tracked in ../BLENDER_ASSET_BACKLOG.md and ../REMEDIATION_PROGRESS.md. Base human rig is integrated; bandi prototypes fail visual acceptance and are review-only. Automated loading/animation tests do not imply art approval.

Outstanding: verified image coverage and facade-to-footprint matching, per-asset observed dimensions and headings, authored PBR/LOD/collision assets, distinct NPC bodies and wardrobes, complete rider animation, visual acceptance, sustained target-device performance, and complete driving/mobile/mission scenarios. Agents should claim one asset, record evidence and uncertainty, build, validate, inspect in-game, then complete only when its acceptance criteria pass.
