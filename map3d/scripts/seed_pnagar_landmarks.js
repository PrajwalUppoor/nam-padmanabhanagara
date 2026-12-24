/**
 * Seed pleasant Padmanabhanagar dressing (trees + heal/repair zones) via agent tools.
 * Usage: node scripts/seed_pnagar_landmarks.js
 * Or: cd agent-engine && npm run agent -- tool landmark_seed_dressing "{}"
 */
import { spawn } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const agent = path.resolve(__dirname, "../../agent-engine");

const child = spawn(
  "npx",
  ["tsx", "src/cli.ts", "tool", "landmark_seed_dressing", "{}"],
  { cwd: agent, stdio: "inherit", shell: true }
);
child.on("exit", (code) => process.exit(code ?? 1));
