import { callSplatTool } from "../src/tools/splatTools.js";

const r = await callSplatTool("splat_remote_handoff", {});
console.log(JSON.stringify(r, null, 2));
process.exit(r.ok ? 0 : 1);
