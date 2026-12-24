import fs from "node:fs";
import path from "node:path";
import { resolveRepoPath } from "../lib/repo.js";
import { BACKUP_DIR_REL, CRAFT_REL, LIMITS } from "./limits.js";
import { validateCraftDoc, type CraftDoc, type ValidationResult } from "./validate.js";

export type SafeWriteOpts = {
  dryRun?: boolean;
  /** Skip backup (tests only) */
  noBackup?: boolean;
  /** Drop invalid objects instead of refusing write */
  dropInvalid?: boolean;
};

export type SafeWriteResult = {
  ok: boolean;
  dryRun: boolean;
  path: string;
  backupPath?: string;
  validation: ValidationResult;
  error?: string;
};

function craftFull(repoRoot: string) {
  return resolveRepoPath(repoRoot, CRAFT_REL);
}

function backupDir(repoRoot: string) {
  return resolveRepoPath(repoRoot, BACKUP_DIR_REL);
}

export function readCraftRaw(repoRoot: string): CraftDoc {
  const full = craftFull(repoRoot);
  if (!fs.existsSync(full)) {
    return {
      version: 1,
      updatedAt: new Date().toISOString(),
      env: {},
      anim: {},
      objects: [],
    };
  }
  const raw = JSON.parse(fs.readFileSync(full, "utf8"));
  return raw;
}

/** Create timestamped backup; prune oldest beyond LIMITS.maxBackups */
export function backupCraft(repoRoot: string): string | undefined {
  const full = craftFull(repoRoot);
  if (!fs.existsSync(full)) return undefined;
  const dir = backupDir(repoRoot);
  fs.mkdirSync(dir, { recursive: true });
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  const dest = path.join(dir, `craft.${stamp}.json`);
  fs.copyFileSync(full, dest);

  const files = fs
    .readdirSync(dir)
    .filter((f) => f.startsWith("craft.") && f.endsWith(".json"))
    .map((f) => ({ f, t: fs.statSync(path.join(dir, f)).mtimeMs }))
    .sort((a, b) => b.t - a.t);
  for (const extra of files.slice(LIMITS.maxBackups)) {
    try {
      fs.unlinkSync(path.join(dir, extra.f));
    } catch {
      /* ignore */
    }
  }
  return path.relative(repoRoot, dest).replace(/\\/g, "/");
}

export function listBackups(repoRoot: string): string[] {
  const dir = backupDir(repoRoot);
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir)
    .filter((f) => f.startsWith("craft.") && f.endsWith(".json"))
    .map((f) => ({ f, t: fs.statSync(path.join(dir, f)).mtimeMs }))
    .sort((a, b) => b.t - a.t)
    .map((x) => `${BACKUP_DIR_REL}/${x.f}`);
}

export function restoreBackup(repoRoot: string, backupRel: string): SafeWriteResult {
  const clean = backupRel.replace(/\\/g, "/");
  if (!clean.startsWith(BACKUP_DIR_REL + "/") || clean.includes("..")) {
    return {
      ok: false,
      dryRun: false,
      path: CRAFT_REL,
      validation: { ok: false, errors: [], warnings: [] },
      error: `backup path must be under ${BACKUP_DIR_REL}`,
    };
  }
  const full = resolveRepoPath(repoRoot, clean);
  if (!fs.existsSync(full)) {
    return {
      ok: false,
      dryRun: false,
      path: CRAFT_REL,
      validation: { ok: false, errors: [], warnings: [] },
      error: `backup missing: ${clean}`,
    };
  }
  const raw = JSON.parse(fs.readFileSync(full, "utf8"));
  return writeCraftSafe(repoRoot, raw, { noBackup: false });
}

/** Atomic write of craft.json after validation + optional backup */
export function writeCraftSafe(
  repoRoot: string,
  doc: CraftDoc,
  opts: SafeWriteOpts = {}
): SafeWriteResult {
  const validation = validateCraftDoc(doc, { dropInvalid: opts.dropInvalid });
  if (!validation.ok || !validation.doc) {
    return {
      ok: false,
      dryRun: Boolean(opts.dryRun),
      path: CRAFT_REL,
      validation,
      error: "validation failed — craft.json not written",
    };
  }

  const next: CraftDoc = {
    ...validation.doc,
    version: 1,
    updatedAt: new Date().toISOString(),
  };

  if (opts.dryRun) {
    return {
      ok: true,
      dryRun: true,
      path: CRAFT_REL,
      validation: { ...validation, doc: next },
    };
  }

  let backupPath: string | undefined;
  if (!opts.noBackup) {
    backupPath = backupCraft(repoRoot);
  }

  const full = craftFull(repoRoot);
  fs.mkdirSync(path.dirname(full), { recursive: true });
  const tmp = `${full}.${process.pid}.${Date.now()}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(next, null, 2), "utf8");
  fs.renameSync(tmp, full);

  return {
    ok: true,
    dryRun: false,
    path: CRAFT_REL,
    backupPath,
    validation: { ...validation, doc: next },
  };
}

export function validateCraftFile(repoRoot: string): ValidationResult {
  try {
    const raw = readCraftRaw(repoRoot);
    return validateCraftDoc(raw);
  } catch (e: any) {
    return {
      ok: false,
      errors: [
        {
          level: "error",
          path: CRAFT_REL,
          message: e?.message || String(e),
          code: "io",
        },
      ],
      warnings: [],
    };
  }
}
