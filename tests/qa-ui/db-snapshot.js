'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { fixtures, password: DEMO_PASSWORD } = require('../demo-fixtures.cjs');

const PROJECT_ROOT = path.resolve(__dirname, '../..');
const COLLECTIONS = ['users', 'classes', 'materials', 'exams', 'assignments', 'attempts', 'progress'];

let currentSnapshot = null;
let currentMeta = null;

function parseEnvFile(filePath) {
  const out = {};
  if (!fs.existsSync(filePath)) return out;
  try {
    const raw = fs.readFileSync(filePath, 'utf8');
    for (const line of raw.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      const eq = trimmed.indexOf('=');
      if (eq <= 0) continue;
      const key = trimmed.slice(0, eq).trim();
      let val = trimmed.slice(eq + 1).trim();
      if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
        val = val.slice(1, -1);
      }
      out[key] = val;
    }
  } catch {
    // ignore unreadable .env
  }
  return out;
}

function getSupabaseConfig() {
  const fileEnv = parseEnvFile(path.join(PROJECT_ROOT, '.env'));
  const url = process.env.SUPABASE_URL || fileEnv.SUPABASE_URL || '';
  const key = process.env.SUPABASE_KEY || fileEnv.SUPABASE_KEY || '';
  const secret = process.env.DB_SECRET || fileEnv.DB_SECRET || '';
  const prefix = process.env.SUPABASE_RPC_PREFIX || fileEnv.SUPABASE_RPC_PREFIX || 'ict12';
  return { url: url.replace(/\/+$/, ''), key, secret, prefix };
}

function normalizeSnapshot(raw = {}) {
  const snap = {};
  for (const col of COLLECTIONS) {
    snap[col] = Array.isArray(raw[col]) ? structuredClone(raw[col]) : [];
  }
  return snap;
}

function computeCounts(snap) {
  const users = snap.users || [];
  const classes = snap.classes || [];
  return {
    users: users.length,
    admins: users.filter((u) => u.role === 'admin').length,
    teachers: users.filter((u) => u.role === 'teacher').length,
    students: users.filter((u) => u.role === 'student').length,
    classes: classes.length,
    activeClasses: classes.filter((c) => !c.disabled).length,
    materials: (snap.materials || []).length,
    exams: (snap.exams || []).length,
    rooms: (snap.assignments || []).length,
    attempts: (snap.attempts || []).length,
    progress: (snap.progress || []).length,
  };
}

// STRICTLY READ-ONLY: Only calls p_action='list' against Supabase RPC. Never writes.
async function readFromSupabase(cfg) {
  if (!cfg.url || !cfg.key || !cfg.secret) return null;
  if (!['ict12', 'ict12_demo'].includes(cfg.prefix)) {
    throw new Error(`SUPABASE_RPC_PREFIX không hợp lệ: ${cfg.prefix}`);
  }
  const endpoint = `${cfg.url}/rest/v1/rpc/${cfg.prefix}_access`;
  const result = {};
  await Promise.all(
    COLLECTIONS.map(async (col) => {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: {
          apikey: cfg.key,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          p_secret: cfg.secret,
          p_action: 'list',
          p_collection: col,
          p_id: '',
          p_data: {},
          p_version: null,
        }),
        signal: AbortSignal.timeout(8000),
      });
      if (!res.ok) {
        throw new Error(`Supabase HTTP ${res.status} khi đọc bảng ${col}`);
      }
      const data = await res.json();
      result[col] = Array.isArray(data) ? data : [];
    })
  );
  return normalizeSnapshot(result);
}

// STRICTLY READ-ONLY: Reads local persistent demo JSON file if present (created by mo-local.cmd / studio-demo.cjs).
function findLocalStateFile() {
  if (process.env.LQ_DEMO_STATE && fs.existsSync(process.env.LQ_DEMO_STATE)) {
    return process.env.LQ_DEMO_STATE;
  }
  const dir = path.join(PROJECT_ROOT, '.local-demo');
  if (!fs.existsSync(dir)) return null;
  try {
    const files = fs
      .readdirSync(dir)
      .filter((f) => /^state-\d+\.json$/i.test(f))
      .map((f) => {
        const full = path.join(dir, f);
        return { full, mtimeMs: fs.statSync(full).mtimeMs };
      })
      .sort((a, b) => b.mtimeMs - a.mtimeMs);
    return files[0]?.full || null;
  } catch {
    return null;
  }
}

async function readFromLocalStateFile() {
  const filePath = findLocalStateFile();
  if (!filePath) return null;
  const raw = await fs.promises.readFile(filePath, 'utf8');
  const parsed = JSON.parse(raw);
  return {
    filePath,
    relativePath: path.relative(PROJECT_ROOT, filePath).replace(/\\/g, '/'),
    snapshot: normalizeSnapshot(parsed),
  };
}

function initSyncFallback() {
  const localFile = findLocalStateFile();
  if (localFile) {
    try {
      const parsed = JSON.parse(fs.readFileSync(localFile, 'utf8'));
      const snap = normalizeSnapshot(parsed);
      currentSnapshot = snap;
      currentMeta = {
        sourceType: 'local_file',
        sourceLabel: `DB Local gốc (${path.relative(PROJECT_ROOT, localFile).replace(/\\/g, '/')})`,
        readOnly: true,
        syncedAt: new Date().toISOString(),
        counts: computeCounts(snap),
        fallbackReason: null,
      };
      return;
    } catch {
      // fallback to fixtures
    }
  }
  const snap = normalizeSnapshot(fixtures());
  currentSnapshot = snap;
  currentMeta = {
    sourceType: 'fixtures',
    sourceLabel: 'Dữ liệu chuẩn hệ thống (fixtures · Read-Only)',
    readOnly: true,
    syncedAt: new Date().toISOString(),
    counts: computeCounts(snap),
    fallbackReason: null,
  };
}

// Synchronously initialize so require('./db-snapshot') is immediately ready
initSyncFallback();

async function syncFromHost() {
  const cfg = getSupabaseConfig();
  let fallbackReason = null;

  // 1. Try Supabase / Postgres via read-only 'list' RPC
  if (cfg.url && cfg.key && cfg.secret) {
    try {
      const snap = await readFromSupabase(cfg);
      if (snap && snap.users.length > 0) {
        currentSnapshot = snap;
        currentMeta = {
          sourceType: 'supabase',
          sourceLabel: `Supabase DB gốc (${cfg.prefix} · Read-Only)`,
          readOnly: true,
          syncedAt: new Date().toISOString(),
          counts: computeCounts(snap),
          fallbackReason: null,
        };
        return { meta: getSnapshotMeta(), changed: true };
      }
      fallbackReason = 'Supabase trống hoặc chưa có bảng users';
    } catch (err) {
      fallbackReason = err && err.message ? err.message : 'Không kết nối được Supabase';
    }
  }

  // 2. Try local persistent demo state file (.local-demo/state-*.json)
  try {
    const local = await readFromLocalStateFile();
    if (local && local.snapshot.users.length > 0) {
      currentSnapshot = local.snapshot;
      currentMeta = {
        sourceType: 'local_file',
        sourceLabel: `DB Local gốc (${local.relativePath} · Read-Only)`,
        readOnly: true,
        syncedAt: new Date().toISOString(),
        counts: computeCounts(local.snapshot),
        fallbackReason,
      };
      return { meta: getSnapshotMeta(), changed: true };
    }
  } catch (err) {
    fallbackReason = fallbackReason || (err && err.message ? err.message : 'Lỗi đọc file local state');
  }

  // 3. Fallback to fixtures()
  const snap = normalizeSnapshot(fixtures());
  currentSnapshot = snap;
  currentMeta = {
    sourceType: 'fixtures',
    sourceLabel: 'Dữ liệu chuẩn hệ thống (fixtures · Read-Only)',
    readOnly: true,
    syncedAt: new Date().toISOString(),
    counts: computeCounts(snap),
    fallbackReason,
  };
  return { meta: getSnapshotMeta(), changed: true };
}

function cloneHostSeed() {
  if (!currentSnapshot) initSyncFallback();
  return structuredClone(currentSnapshot);
}

function getSnapshotMeta() {
  if (!currentMeta) initSyncFallback();
  return structuredClone(currentMeta);
}

function getHostEntities() {
  if (!currentSnapshot) initSyncFallback();
  return {
    users: (currentSnapshot.users || []).map((u) => ({
      id: u.id,
      username: u.username || u.id,
      name: u.name || u.id,
      role: u.role,
      className: u.className || '',
      locked: Boolean(u.locked),
    })),
    classes: (currentSnapshot.classes || [])
      .filter((c) => !c.disabled)
      .map((c) => ({
        id: c.id,
        name: c.name,
        ownerId: c.ownerId || '',
      })),
    materials: (currentSnapshot.materials || [])
      .filter((m) => !m.deleted)
      .map((m) => ({
        id: m.id,
        lesson: m.lesson,
        classNames: m.classNames || [],
        title: m.title || '',
        url: m.links?.[0]?.url || '',
      })),
    exams: (currentSnapshot.exams || []).map((e) => ({
      id: e.id,
      title: e.title || '',
      grade: e.grade || 12,
      ownerId: e.ownerId || '',
      status: e.status || 'draft',
    })),
    rooms: (currentSnapshot.assignments || []).map((r) => ({
      id: r.id,
      examId: r.examId || '',
      classId: r.classId || '',
      status: r.status || '',
    })),
  };
}

module.exports = {
  COLLECTIONS,
  DEMO_PASSWORD,
  syncFromHost,
  cloneHostSeed,
  getSnapshotMeta,
  getHostEntities,
};
