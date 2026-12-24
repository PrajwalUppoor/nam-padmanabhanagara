#!/usr/bin/env node
/**
 * Windows-safe MCP launcher for Cursor (cwd is often ignored by the host).
 * Always runs from agent-engine with absolute paths.
 */
import { spawn } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const agentRoot = path.resolve(__dirname, "..");
const tsxCli = path.join(agentRoot, "node_modules", "tsx", "dist", "cli.mjs");
const server = path.join(agentRoot, "src", "mcp", "server.ts");

const child = spawn(process.execPath, [tsxCli, server], {
  cwd: agentRoot,
  env: {
    ...process.env,
    GTA_PNAGAR_REPO: process.env.GTA_PNAGAR_REPO || path.resolve(agentRoot, ".."),
  },
  stdio: "inherit",
  windowsHide: true,
});

child.on("exit", (code, signal) => {
  if (signal) process.kill(process.pid, signal);
  process.exit(code ?? 1);
});
