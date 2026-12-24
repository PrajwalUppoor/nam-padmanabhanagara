import { callTool } from "../src/tools/handlers.js";

const r = await callTool("blender_make_street_stall", { variant: "chai", preview: false });
console.log(JSON.stringify(r, null, 2));
process.exit(r.ok ? 0 : 1);
