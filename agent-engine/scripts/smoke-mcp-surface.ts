/**
 * Smoke: MCP tool surface exports world_ + gd_ + game tools.
 */
import { TOOL_DEFINITIONS } from "../src/tools/handlers.ts";

const names = TOOL_DEFINITIONS.map((t) => t.name);
const need = [
  "world_guidelines",
  "world_validate",
  "world_add_tree",
  "world_add_flyover",
  "gd_list_scenes",
  "gd_guidelines",
  "list_game_modules",
  "list_cursor_skills",
  "suggest_workflow",
  "list_landmarks",
  "draft_mission",
  "geo_project",
  "get_live_bridges",
  "run_typecheck",
  "landmark_list",
  "visual_set_preset",
  "landmark_seed_dressing",
];
const missing = need.filter((n) => !names.includes(n as any));
console.log("tool_count", names.length);
console.log("world", names.filter((n) => n.startsWith("world_")).length);
console.log("gd", names.filter((n) => n.startsWith("gd_")).length);
if (missing.length) {
  console.error("MISSING", missing);
  process.exit(1);
}
console.log("OK cursor MCP surface");
