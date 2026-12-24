import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { REPO_ROOT_MARKER } from "../catalog/game-modules.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

/** Walk up from cwd / this package until map3d/package.json is found. */
export function findRepoRoot(start = process.cwd()): string {
  const fromEnv = process.env.GTA_PNAGAR_REPO?.trim();
  if (fromEnv && fs.existsSync(path.join(fromEnv, "map3d", "package.json"))) {
    return path.resolve(fromEnv);
  }
  let dir = path.resolve(start);
  for (let i = 0; i < 12; i++) {
    if (fs.existsSync(path.join(dir, REPO_ROOT_MARKER))) return dir;
    // agent-engine lives one level under repo
    if (fs.existsSync(path.join(dir, "map3d", "package.json"))) return dir;
    const parent = path.dirname(dir);
    if (parent === dir) break;
    dir = parent;
  }
  // Fallback: package is at <repo>/agent-engine
  const fromPkg = path.resolve(__dirname, "../..");
  if (fs.existsSync(path.join(fromPkg, REPO_ROOT_MARKER)) || fs.existsSync(path.join(fromPkg, "map3d", "package.json"))) {
    return fromPkg;
  }
  throw new Error("Could not locate repo root (expected map3d/package.json)");
}

export function resolveRepoPath(repoRoot: string, rel: string): string {
  const clean = rel.replace(/^[/\\]+/, "").replace(/\\/g, "/");
  if (clean.includes("..")) throw new Error(`Path escapes repo: ${rel}`);
  const full = path.resolve(repoRoot, clean);
  if (!full.startsWith(path.resolve(repoRoot))) throw new Error(`Path escapes repo: ${rel}`);
  return full;
}

export function readText(repoRoot: string, rel: string, maxChars = 120_000): string {
  const full = resolveRepoPath(repoRoot, rel);
  if (!fs.existsSync(full)) throw new Error(`Missing file: ${rel}`);
  const st = fs.statSync(full);
  if (st.isDirectory()) {
    return fs
      .readdirSync(full)
      .slice(0, 80)
      .join("\n");
  }
  const raw = fs.readFileSync(full, "utf8");
  if (raw.length <= maxChars) return raw;
  return raw.slice(0, maxChars) + `\n\n/* … truncated ${raw.length - maxChars} chars … */\n`;
}

export function writeText(repoRoot: string, rel: string, contents: string): void {
  const allowed =
    rel.startsWith("map3d/src/") ||
    rel.startsWith("map3d/scripts/") ||
    rel.startsWith("map3d/public/") ||
    rel.startsWith("agent-engine/") ||
    rel === "AGENTS.md" ||
    rel === "PROBLEMS_GAPS_ANALYSIS.md";
  if (!allowed) throw new Error(`Writes restricted; refused: ${rel}`);
  const full = resolveRepoPath(repoRoot, rel);
  fs.mkdirSync(path.dirname(full), { recursive: true });
  fs.writeFileSync(full, contents, "utf8");
}

export function listDir(repoRoot: string, rel: string): string[] {
  const full = resolveRepoPath(repoRoot, rel);
  if (!fs.existsSync(full)) return [];
  return fs.readdirSync(full).map((n) => path.join(rel, n).replace(/\\/g, "/"));
}
