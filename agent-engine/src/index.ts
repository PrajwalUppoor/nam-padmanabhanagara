export { GAME_MODULES, getModule, modulesByTag } from "./catalog/game-modules.js";
export { CHANGE_RECIPES, getRecipe, findRecipes } from "./catalog/change-recipes.js";
export {
  callTool,
  TOOL_DEFINITIONS,
  openaiTools,
  anthropicTools,
} from "./tools/handlers.js";
export { WORLD_TOOL_DEFINITIONS, callWorldTool } from "./tools/worldTools.js";
export { GD_TOOL_DEFINITIONS, callGdTool } from "./tools/gdTools.js";
export { LANDMARK_TOOL_DEFINITIONS, callLandmarkTool } from "./tools/landmarkTools.js";
export { GAME_TOOL_DEFINITIONS, callGameTool } from "./tools/gameTools.js";
export { BLENDER_TOOL_DEFINITIONS, callBlenderTool } from "./tools/blenderTools.js";
export { SPLAT_TOOL_DEFINITIONS, callSplatTool } from "./tools/splatTools.js";
export { validateCraftDoc, validateObject } from "./world/validate.js";
export { validateCraftFile, writeCraftSafe, listBackups, restoreBackup } from "./world/safeWrite.js";
export { WORLD_GUIDELINES } from "./world/guidelines.js";
export { LIMITS, GEO_BOUNDS, CRAFT_REL } from "./world/limits.js";
export { AgentEngine } from "./engine/AgentEngine.js";
export type { LlmProvider, ChatMessage, ImproveOptions } from "./engine/AgentEngine.js";
export {
  createOpenAICompatibleProvider,
  createManualProvider,
  createCursorProvider,
} from "./providers/index.js";
export { findRepoRoot } from "./lib/repo.js";
