/**
 * Agent safety guidelines — returned by world_guidelines tool and mirrored in docs.
 */
export const WORLD_GUIDELINES = {
  title: "World Craft Safety Guidelines",
  nonNegotiables: [
    "Always call world_validate (or rely on auto-validation) before considering a change done.",
    "Prefer world_* helpers over editing craft.json or game source for environment content.",
    "Stay inside Padmanabhanagar GEO_BOUNDS (see map3d/src/game/geo.ts).",
    "Never set locked:true objects unless intentional; never clear_kind without checking locked demos.",
    "Do not write outside map3d/src|scripts|public and agent-engine via write_repo_file.",
    "Do not invent GLB paths that do not exist under map3d/public.",
    "Keep object counts under limits (see world_limits); prefer small incremental edits.",
    "After code edits (not craft-only), run_typecheck before finishing.",
    "Mission cash: never loop setCash; enter_vehicle must not use spawn proximity alone.",
    "Do not fork geo constants — import from game/geo.ts only.",
  ],
  workflow: [
    "1. world_guidelines / world_schemas",
    "2. world_get_state (see what exists)",
    "3. world_dry_run or world_upsert with dryRun:true for risky batches",
    "4. Apply via world_add_* / world_upsert_object / world_set_env",
    "5. world_validate — fix errors; warnings (dangling targetId) are OK if intentional",
    "6. Refresh or wait ~2.5s for craft.json poll in the running game",
  ],
  forbidden: [
    "Deleting craft.json entirely",
    "fogNear >= fogFar",
    "Placing objects far outside Bengaluru neighborhood bounds",
    "Mass clear_kind on production demos without force",
    "Raw JSON with duplicate ids",
    "textureUrl pointing to file:// or relative paths without leading /",
    "Shell commands outside the run_shell whitelist",
  ],
  recovery: [
    "world_list_backups → world_restore_backup { path }",
    "Backups live in map3d/public/world/.backups/ (last 20)",
  ],
  automation: [
    "Every mutating world_* tool validates + atomic-writes + auto-backup",
    "npm run validate:world — CI/local gate",
    "write_repo_file to craft.json is also validated",
    "Runtime map3d sanitizer drops corrupt objects instead of crashing",
  ],
} as const;
