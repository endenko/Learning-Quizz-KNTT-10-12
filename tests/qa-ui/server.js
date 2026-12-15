'use strict';
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { randomUUID } = require('node:crypto');
const {
  GROUPS,
  SCENARIOS,
  getScenario,
  defaultInputValuesFor,
  defaultExpectedValuesFor,
  mergeInputValues,
  mergeExpectedValues,
  presetToExpectedValues,
  getDynamicHostPresets,
  dbSnapshot,
  publicScenario,
  runScenarioById,
  runGroupById,
  runAllScenarios,
} = require('./scenarios');

const PORT = Number(process.env.QA_PORT || 3099);
const HOST = process.env.QA_HOST || '127.0.0.1';
const INDEX_PATH = path.join(__dirname, 'index.html');

function sendJson(res, status, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'Content-Length': Buffer.byteLength(body),
  });
  res.end(body);
}

async function readJsonBody(req) {
  const chunks = [];
  let total = 0;
  for await (const chunk of req) {
    total += chunk.length;
    if (total > 1024 * 1024) {
      throw Object.assign(new Error('Dữ liệu gửi lên quá lớn.'), { status: 413 });
    }
    chunks.push(chunk);
  }
  const raw = Buffer.concat(chunks).toString('utf8').trim();
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      throw new Error();
    }
    return parsed;
  } catch {
    throw Object.assign(new Error('JSON không hợp lệ.'), { status: 400 });
  }
}

function diffGroup(fields, scope, prevValues, nextValues) {
  const changes = [];
  const prefix = scope === 'expected' ? '[Kỳ vọng]' : '[Đầu vào]';
  for (const f of fields || []) {
    const oldVal = String(prevValues[f.key] ?? '');
    const newVal = String(nextValues[f.key] ?? '');
    if (oldVal !== newVal) {
      changes.push({
        scope,
        fieldKey: f.key,
        fieldLabel: `${prefix} ${f.label}`,
        rawLabel: f.label,
        oldValue: oldVal,
        newValue: newVal,
      });
    }
  }
  return changes;
}

function diffScenario(scenario, prevEntry, nextEntry) {
  return [
    ...diffGroup(scenario.inputFields, 'input', prevEntry.inputValues, nextEntry.inputValues),
    ...diffGroup(scenario.expectedFields, 'expected', prevEntry.expectedValues, nextEntry.expectedValues),
  ];
}

function defaultEntryFor(scenario) {
  return {
    inputValues: defaultInputValuesFor(scenario),
    expectedValues: defaultExpectedValuesFor(scenario),
  };
}

function sanitizePresetValues(scenario, rawValues = {}) {
  const clean = {};
  for (const f of scenario.expectedFields || []) {
    if (f.key === 'expectedHttpStatus') continue;
    if (rawValues && Object.hasOwn(rawValues, f.key) && rawValues[f.key] !== undefined) {
      clean[f.key] = f.type === 'number' ? Number(rawValues[f.key]) : String(rawValues[f.key]);
    } else {
      clean[f.key] = f.defaultValue;
    }
  }
  return clean;
}

function summarizePreset(presetObj) {
  const parts = [`HTTP ${presetObj.httpStatus}`];
  for (const [k, v] of Object.entries(presetObj.values || {})) {
    parts.push(`${k}=${v}`);
  }
  return parts.join(', ');
}

function createQaServer() {
  // Pure in-memory RAM storage — never writes to disk or modifies project source files.
  const customState = new Map(); // scenarioId -> { inputValues, expectedValues }
  const customPresetsByScenario = new Map(); // scenarioId -> Array<Preset> (user-created presets)
  const builtInOverridesByScenario = new Map(); // scenarioId -> Map<presetId, Preset> (RAM edits to built-in presets)
  const selectedPresetByScenario = new Map(); // scenarioId -> presetId
  const history = []; // newest first

  function recordHistory({ scenarioId, scenarioTitle, action, changes }) {
    const entry = {
      id: randomUUID(),
      timestamp: new Date().toISOString(),
      scenarioId,
      scenarioTitle,
      action,
      changes: changes || [],
    };
    history.unshift(entry);
    if (history.length > 500) history.length = 500;
    return entry;
  }

  function getPresetsFor(scenario) {
    const builtInEdits = builtInOverridesByScenario.get(scenario.id);
    const builtIns = getDynamicHostPresets(scenario).map((p) => {
      const edited = builtInEdits ? builtInEdits.get(p.id) : null;
      return edited ? { ...edited, values: { ...edited.values } } : { ...p, values: { ...p.values } };
    });
    const customs = (customPresetsByScenario.get(scenario.id) || []).map((p) => ({
      ...p,
      values: { ...p.values },
    }));
    return [...builtIns, ...customs];
  }

  function getSelectedPresetId(scenario) {
    const all = getPresetsFor(scenario);
    const saved = selectedPresetByScenario.get(scenario.id);
    if (saved && all.some((p) => p.id === saved)) return saved;
    return all[0]?.id || 'preset-1';
  }

  function getRunOptionsFor(scenario) {
    if (!scenario) return {};
    const all = getPresetsFor(scenario);
    const selectedId = getSelectedPresetId(scenario);
    const activePreset = all.find((p) => p.id === selectedId) || null;
    const customPresets = customPresetsByScenario.get(scenario.id) || [];
    return { activePreset, customPresets };
  }

  function modifiedScenarioIds() {
    const ids = new Set();
    for (const id of customState.keys()) ids.add(id);
    for (const [id, list] of customPresetsByScenario.entries()) if (list.length) ids.add(id);
    for (const [id, map] of builtInOverridesByScenario.entries()) if (map.size) ids.add(id);
    return ids;
  }

  function buildCatalog() {
    const scenarios = SCENARIOS.map((s) =>
      publicScenario(s, {
        customEntry: customState.get(s.id) || null,
        presets: getPresetsFor(s),
        selectedPresetId: getSelectedPresetId(s),
      })
    );
    const groups = GROUPS.map((g) => ({
      ...g,
      count: SCENARIOS.filter((s) => s.groupId === g.id).length,
    }));
    return {
      total: scenarios.length,
      modifiedCount: modifiedScenarioIds().size,
      dbSource: dbSnapshot.getSnapshotMeta(),
      groups,
      scenarios,
    };
  }

  function buildModifiedScenarios() {
    const list = [];
    for (const id of modifiedScenarioIds()) {
      const s = getScenario(id);
      if (!s) continue;
      const defaults = defaultEntryFor(s);
      const entry = customState.get(id) || defaults;
      const changes = diffScenario(s, defaults, entry);
      const customPresets = customPresetsByScenario.get(id) || [];
      for (const cp of customPresets) {
        changes.push({
          scope: 'expected',
          fieldKey: cp.id,
          fieldLabel: `[Mẫu kỳ vọng] ${cp.name}`,
          oldValue: '(chưa có)',
          newValue: summarizePreset(cp),
        });
      }
      list.push({
        id: s.id,
        groupId: s.groupId,
        title: s.title,
        currentInputValues: entry.inputValues,
        currentExpectedValues: entry.expectedValues,
        customPresetCount: customPresets.length,
        changes,
      });
    }
    return list;
  }

  function syncExpectedValues(scenario, expectedValues) {
    const defaults = defaultEntryFor(scenario);
    const prev = customState.get(scenario.id) || defaults;
    const next = {
      inputValues: prev.inputValues,
      expectedValues: mergeExpectedValues(scenario, expectedValues),
    };
    const diffFromDef = diffScenario(scenario, defaults, next);
    if (diffFromDef.length > 0) customState.set(scenario.id, next);
    else customState.delete(scenario.id);
    return next;
  }

  return http.createServer(async (req, res) => {
    try {
      const url = new URL(req.url, `http://${HOST}:${PORT}`);
      const pathname = url.pathname;

      if (req.method === 'GET' && (pathname === '/' || pathname === '/index.html')) {
        const html = await fs.promises.readFile(INDEX_PATH);
        res.writeHead(200, {
          'Content-Type': 'text/html; charset=utf-8',
          'Cache-Control': 'no-store',
          'Content-Length': html.length,
        });
        return res.end(html);
      }

      if (req.method === 'GET' && pathname === '/api/scenarios') {
        return sendJson(res, 200, buildCatalog());
      }

      if (req.method === 'POST' && pathname === '/api/sync-db') {
        const synced = await dbSnapshot.syncFromHost();
        return sendJson(res, 200, {
          ok: true,
          dbSource: synced.meta,
          catalog: buildCatalog(),
        });
      }

      if (req.method === 'GET' && pathname === '/api/history') {
        return sendJson(res, 200, {
          modifiedCount: modifiedScenarioIds().size,
          modifiedScenarios: buildModifiedScenarios(),
          history,
        });
      }

      // POST /api/presets — Add a new Expected Preset in RAM
      if (req.method === 'POST' && pathname === '/api/presets') {
        const body = await readJsonBody(req);
        const scenarioId = typeof body.scenarioId === 'string' ? body.scenarioId.trim() : '';
        const s = getScenario(scenarioId);
        if (!s) return sendJson(res, 404, { error: `Không tìm thấy kịch bản: ${scenarioId || '(trống)'}` });

        const name = typeof body.name === 'string' ? body.name.trim() : '';
        if (!name || name.length > 100) {
          return sendJson(res, 400, { error: 'Vui lòng nhập tên mẫu kỳ vọng (1–100 ký tự).' });
        }

        const httpStatus = String(body.httpStatus ?? '200');
        const values = sanitizePresetValues(s, body.values || {});
        const newPreset = {
          id: 'custom-' + randomUUID().slice(0, 8),
          name,
          isBuiltIn: false,
          httpStatus,
          values,
        };

        const list = customPresetsByScenario.get(scenarioId) || [];
        list.push(newPreset);
        customPresetsByScenario.set(scenarioId, list);
        selectedPresetByScenario.set(scenarioId, newPreset.id);

        const expectedValues = presetToExpectedValues(s, newPreset);
        syncExpectedValues(s, expectedValues);

        recordHistory({
          scenarioId,
          scenarioTitle: s.title,
          action: 'add_preset',
          changes: [
            {
              scope: 'expected',
              fieldKey: newPreset.id,
              fieldLabel: `[Kỳ vọng] Thêm mẫu "${newPreset.name}"`,
              oldValue: '(chưa có)',
              newValue: summarizePreset(newPreset),
            },
          ],
        });

        return sendJson(res, 200, {
          ok: true,
          scenarioId,
          preset: newPreset,
          expectedPresets: getPresetsFor(s),
          selectedPresetId: newPreset.id,
          currentExpectedValues: expectedValues,
          modifiedCount: modifiedScenarioIds().size,
          history,
        });
      }

      // PUT /api/presets/:scenarioId/:presetId — Update an Expected Preset in RAM
      const presetMatch = /^\/api\/presets\/([^/]+)\/([^/]+)$/.exec(pathname);
      if (presetMatch && req.method === 'PUT') {
        const scenarioId = decodeURIComponent(presetMatch[1]).trim();
        const presetId = decodeURIComponent(presetMatch[2]).trim();
        const s = getScenario(scenarioId);
        if (!s) return sendJson(res, 404, { error: `Không tìm thấy kịch bản: ${scenarioId}` });

        const all = getPresetsFor(s);
        const existing = all.find((p) => p.id === presetId);
        if (!existing) return sendJson(res, 404, { error: `Không tìm thấy mẫu kỳ vọng: ${presetId}` });

        const body = await readJsonBody(req);
        const nextName = typeof body.name === 'string' && body.name.trim() ? body.name.trim().slice(0, 100) : existing.name;
        const nextHttp = body.httpStatus !== undefined ? String(body.httpStatus) : existing.httpStatus;
        const nextValues = body.values ? sanitizePresetValues(s, body.values) : { ...existing.values };

        const updated = {
          ...existing,
          name: nextName,
          httpStatus: nextHttp,
          values: nextValues,
        };

        if (existing.isBuiltIn) {
          let map = builtInOverridesByScenario.get(scenarioId);
          if (!map) {
            map = new Map();
            builtInOverridesByScenario.set(scenarioId, map);
          }
          map.set(presetId, updated);
        } else {
          const list = customPresetsByScenario.get(scenarioId) || [];
          const idx = list.findIndex((p) => p.id === presetId);
          if (idx !== -1) list[idx] = updated;
          customPresetsByScenario.set(scenarioId, list);
        }

        selectedPresetByScenario.set(scenarioId, presetId);
        const expectedValues = presetToExpectedValues(s, updated);
        syncExpectedValues(s, expectedValues);

        recordHistory({
          scenarioId,
          scenarioTitle: s.title,
          action: 'update_preset',
          changes: [
            {
              scope: 'expected',
              fieldKey: presetId,
              fieldLabel: `[Kỳ vọng] Cập nhật mẫu "${updated.name}"`,
              oldValue: summarizePreset(existing),
              newValue: summarizePreset(updated),
            },
          ],
        });

        return sendJson(res, 200, {
          ok: true,
          scenarioId,
          preset: updated,
          expectedPresets: getPresetsFor(s),
          selectedPresetId: presetId,
          currentExpectedValues: expectedValues,
          modifiedCount: modifiedScenarioIds().size,
          history,
        });
      }

      // DELETE /api/presets/:scenarioId/:presetId — Delete a user-created preset in RAM
      if (presetMatch && req.method === 'DELETE') {
        const scenarioId = decodeURIComponent(presetMatch[1]).trim();
        const presetId = decodeURIComponent(presetMatch[2]).trim();
        const s = getScenario(scenarioId);
        if (!s) return sendJson(res, 404, { error: `Không tìm thấy kịch bản: ${scenarioId}` });

        const all = getPresetsFor(s);
        const existing = all.find((p) => p.id === presetId);
        if (!existing) return sendJson(res, 404, { error: `Không tìm thấy mẫu kỳ vọng: ${presetId}` });
        if (existing.isBuiltIn) {
          return sendJson(res, 400, { error: 'Mẫu mặc định gốc không thể xóa.' });
        }

        const list = (customPresetsByScenario.get(scenarioId) || []).filter((p) => p.id !== presetId);
        if (list.length) customPresetsByScenario.set(scenarioId, list);
        else customPresetsByScenario.delete(scenarioId);

        const defaultPreset = getPresetsFor(s)[0];
        selectedPresetByScenario.set(scenarioId, defaultPreset.id);
        const defaultExpectedValues = presetToExpectedValues(s, defaultPreset);
        syncExpectedValues(s, defaultExpectedValues);

        recordHistory({
          scenarioId,
          scenarioTitle: s.title,
          action: 'delete_preset',
          changes: [
            {
              scope: 'expected',
              fieldKey: presetId,
              fieldLabel: `[Kỳ vọng] Xóa mẫu "${existing.name}"`,
              oldValue: summarizePreset(existing),
              newValue: '(đã xóa · về mẫu mặc định)',
            },
          ],
        });

        return sendJson(res, 200, {
          ok: true,
          scenarioId,
          deletedId: presetId,
          expectedPresets: getPresetsFor(s),
          selectedPresetId: defaultPreset.id,
          currentExpectedValues: defaultExpectedValues,
          modifiedCount: modifiedScenarioIds().size,
          history,
        });
      }

      if (req.method === 'POST' && pathname === '/api/reset') {
        const body = await readJsonBody(req);

        if (body.all === true) {
          const ids = modifiedScenarioIds();
          const allChanges = [];
          for (const id of ids) {
            const s = getScenario(id);
            if (!s) continue;
            const defaults = defaultEntryFor(s);
            const prev = customState.get(id) || defaults;
            for (const c of diffScenario(s, prev, defaults)) {
              allChanges.push({ ...c, fieldLabel: `${s.id} · ${c.fieldLabel}` });
            }
            const customs = customPresetsByScenario.get(id) || [];
            if (customs.length) {
              allChanges.push({
                scope: 'expected',
                fieldLabel: `${s.id} · [Mẫu kỳ vọng tự tạo]`,
                oldValue: `${customs.length} mẫu tự tạo`,
                newValue: '0 mẫu (về mặc định)',
              });
            }
          }
          const count = ids.size;
          customState.clear();
          customPresetsByScenario.clear();
          builtInOverridesByScenario.clear();
          selectedPresetByScenario.clear();

          recordHistory({
            scenarioId: 'ALL',
            scenarioTitle: `Khôi phục toàn bộ (${count} kịch bản đang điều chỉnh)`,
            action: 'reset_all',
            changes: allChanges,
          });
          return sendJson(res, 200, {
            ok: true,
            resetCount: count,
            modifiedCount: 0,
            modifiedScenarios: [],
            history,
            catalog: buildCatalog(),
          });
        }

        const scenarioId = typeof body.scenarioId === 'string' ? body.scenarioId.trim() : '';
        const s = getScenario(scenarioId);
        if (!s) {
          return sendJson(res, 404, { error: `Không tìm thấy kịch bản: ${scenarioId || '(trống)'}` });
        }
        const defaults = defaultEntryFor(s);
        const prev = customState.get(scenarioId) || defaults;
        const changes = diffScenario(s, prev, defaults);
        const removedPresets = customPresetsByScenario.get(scenarioId) || [];
        if (removedPresets.length) {
          changes.push({
            scope: 'expected',
            fieldLabel: '[Kỳ vọng] Xóa mẫu tự tạo khi khôi phục',
            oldValue: removedPresets.map((p) => p.name).join(', '),
            newValue: '(mặc định gốc)',
          });
        }

        customState.delete(scenarioId);
        customPresetsByScenario.delete(scenarioId);
        builtInOverridesByScenario.delete(scenarioId);
        selectedPresetByScenario.delete(scenarioId);

        if (changes.length > 0) {
          recordHistory({
            scenarioId,
            scenarioTitle: s.title,
            action: 'reset',
            changes,
          });
        }
        return sendJson(res, 200, {
          ok: true,
          scenarioId,
          defaultInputValues: defaults.inputValues,
          defaultExpectedValues: defaults.expectedValues,
          expectedPresets: getPresetsFor(s),
          selectedPresetId: getSelectedPresetId(s),
          modifiedCount: modifiedScenarioIds().size,
          modifiedScenarios: buildModifiedScenarios(),
          history,
          catalog: buildCatalog(),
        });
      }

      if (req.method === 'POST' && pathname === '/api/run') {
        const body = await readJsonBody(req);
        const concurrency = Math.max(1, Math.min(8, Number(body.concurrency) || 5));

        // Luôn đồng bộ Read-Only bản chụp mới nhất từ hệ thống gốc vào RAM trước khi chạy thử
        await dbSnapshot.syncFromHost();
        const dbSource = dbSnapshot.getSnapshotMeta();

        if (body.scenarioId) {
          const id = String(body.scenarioId);
          const s = getScenario(id);
          if (!s) {
            return sendJson(res, 404, { error: `Không tìm thấy kịch bản: ${id}` });
          }

          if (typeof body.selectedPresetId === 'string' && body.selectedPresetId.trim()) {
            const allP = getPresetsFor(s);
            if (allP.some((p) => p.id === body.selectedPresetId.trim())) {
              selectedPresetByScenario.set(id, body.selectedPresetId.trim());
            }
          }

          const defaults = defaultEntryFor(s);
          const prev = customState.get(id) || defaults;
          const next = {
            inputValues: body.inputValues ? mergeInputValues(s, body.inputValues) : prev.inputValues,
            expectedValues: body.expectedValues ? mergeExpectedValues(s, body.expectedValues) : prev.expectedValues,
          };

          const changesFromPrev = diffScenario(s, prev, next);
          const changesFromDefault = diffScenario(s, defaults, next);

          if (changesFromDefault.length > 0) {
            customState.set(id, next);
          } else {
            customState.delete(id);
          }

          if (changesFromPrev.length > 0) {
            recordHistory({
              scenarioId: id,
              scenarioTitle: s.title,
              action: changesFromDefault.length > 0 ? 'edit' : 'reset',
              changes: changesFromPrev,
            });
          }

          const result = await runScenarioById(id, next.inputValues, next.expectedValues, getRunOptionsFor(s));
          return sendJson(res, 200, {
            mode: 'single',
            total: 1,
            passed: result.status === 'pass' ? 1 : 0,
            failed: result.status === 'fail' ? 1 : 0,
            durationMs: result.durationMs,
            results: [result],
            selectedPresetId: getSelectedPresetId(s),
            modifiedCount: modifiedScenarioIds().size,
            dbSource,
            history,
          });
        }

        const resolveRunOptions = (sid) => getRunOptionsFor(getScenario(sid));

        if (body.groupId) {
          const summary = await runGroupById(String(body.groupId), customState, concurrency, resolveRunOptions);
          return sendJson(res, 200, { ...summary, modifiedCount: modifiedScenarioIds().size, dbSource });
        }

        if (body.all === true) {
          const summary = await runAllScenarios(customState, concurrency, resolveRunOptions);
          return sendJson(res, 200, { ...summary, modifiedCount: modifiedScenarioIds().size, dbSource });
        }

        return sendJson(res, 400, { error: 'Vui lòng truyền scenarioId, groupId hoặc all: true.' });
      }

      return sendJson(res, 404, { error: 'Không tìm thấy đường dẫn yêu cầu.' });
    } catch (err) {
      const status = err && Number.isInteger(err.status) ? err.status : 500;
      return sendJson(res, status, { error: err && err.message ? err.message : 'Lỗi máy chủ QA Runner.' });
    }
  });
}

function start(port = PORT, host = HOST) {
  dbSnapshot.syncFromHost().catch(() => {});
  const server = createQaServer();
  server.listen(port, host, () => {
    const addr = server.address();
    const meta = dbSnapshot.getSnapshotMeta();
    console.log(`QA Test Runner (${SCENARIOS.length} kịch bản · ${meta.sourceLabel}) đang chạy tại http://${host}:${addr.port}`);
  });
  return server;
}

if (require.main === module) {
  start();
}

module.exports = { createQaServer, start, PORT };
