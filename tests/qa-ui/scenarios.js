'use strict';
const assert = require('node:assert/strict');
const { AsyncLocalStorage } = require('node:async_hooks');
const fs = require('node:fs');
const path = require('node:path');
const { performance } = require('node:perf_hooks');
const Zip = require('adm-zip');
const { app, password: DEMO_PASSWORD } = require('../final/support.cjs');
const { password: hashPassword } = require('../../lib/db');
const G = require('../../lib/grade-course');
const dbSnapshot = require('./db-snapshot');

const runContextStorage = new AsyncLocalStorage();
const TEMPLATE_DOCX_BUF = fs.readFileSync(
  path.resolve(__dirname, '../../public/assessment/templates/exam-template.docx')
);

const GROUPS = [
  { id: 'admin', name: 'Admin', description: 'Đủ 6 mục menu Admin: Đăng nhập, Tổng quan, Tài khoản GV/HS, Lớp học, Phân công & Cài đặt/Đăng xuất.' },
  { id: 'teacher', name: 'Giáo viên', description: 'Đủ 8 mục menu GV: Đăng nhập, Tổng quan, Lớp phụ trách, Học liệu, Đề thi, Word .docx, Chia sẻ, Phòng thi, Báo cáo & Đăng xuất.' },
  { id: 'student', name: 'Học sinh', description: 'Đủ 7 mục menu HS: Đăng nhập, Trang chủ, Học tập, Luyện tập bài học/chủ đề, Kiểm tra chính thức, Kết quả & Cài đặt/Đăng xuất.' },
];

const HTTP_STATUS_OPTIONS = [
  { value: '200', label: '200 — Thành công (OK)' },
  { value: '400', label: '400 — Lỗi đầu vào (Bad Request)' },
  { value: '401', label: '401 — Sai xác thực / Phiên hết hạn (Unauthorized)' },
  { value: '403', label: '403 — Bị chặn quyền (Forbidden)' },
  { value: '404', label: '404 — Không tìm thấy (Not Found)' },
  { value: '409', label: '409 — Xung đột / Trùng dữ liệu (Conflict)' },
  { value: '429', label: '429 — Quá giới hạn yêu cầu (Too Many Requests)' },
];

const YES_NO_OPTIONS = [
  { value: 'yes', label: 'Có' },
  { value: 'no', label: 'Không' },
];

function httpField(defaultValue = '200') {
  return {
    key: 'expectedHttpStatus',
    label: 'Mã trạng thái HTTP kỳ vọng',
    type: 'select',
    defaultValue: String(defaultValue),
    options: HTTP_STATUS_OPTIONS,
    checkOnHttpError: true,
  };
}

function preset(id, name, httpStatus, values) {
  return { id, name, isBuiltIn: true, httpStatus: String(httpStatus), values: { ...values } };
}

function freshSeed() {
  return dbSnapshot.cloneHostSeed();
}

function xmlEscape(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function buildDocx(paragraphs) {
  const zip = new Zip(TEMPLATE_DOCX_BUF);
  const body = paragraphs
    .map((p) => {
      const item = typeof p === 'string' ? { text: p, red: false } : p;
      const rPr = item.red ? '<w:rPr><w:color w:val="FF0000"/></w:rPr>' : '';
      return `<w:p><w:r>${rPr}<w:t>${xmlEscape(item.text)}</w:t></w:r></w:p>`;
    })
    .join('');
  zip.updateFile(
    'word/document.xml',
    Buffer.from(
      `<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${body}</w:body></w:document>`
    )
  );
  return zip.toBuffer();
}

function lessonScope(grade = 12) {
  const preferredId = { 10: 1026, 11: 1114, 12: 7 }[grade];
  const lessons = G.lessonsFor(grade);
  const found = (preferredId && lessons.find((l) => l.id === preferredId)) || lessons[0];
  return found ? { lesson: found.id, topic: found.topic } : {};
}

function makeMixedQuestions(grade = 12, mcqTotalScore = 6) {
  const scope = [10, 11, 12].includes(grade) ? lessonScope(grade) : {};
  const halfMcq = Number(mcqTotalScore) / 2;
  return [
    {
      id: 'i-1',
      type: 'mcq',
      question: 'Phần tử HTML nào chứa nội dung hiển thị chính trong trang web?',
      options: ['head', 'body', 'title', 'meta'],
      answer: 1,
      level: 'NB',
      competency: 'NLa',
      score: halfMcq,
      explanation: 'Thẻ body chứa nội dung hiển thị chính.',
      ...scope,
    },
    {
      id: 'i-2',
      type: 'mcq',
      question: 'Thuộc tính nào quy định địa chỉ đích của siêu liên kết <a>?',
      options: ['href', 'src', 'link', 'target'],
      answer: 0,
      level: 'TH',
      competency: 'NLb',
      score: halfMcq,
      explanation: 'Thuộc tính href chỉ định đường dẫn liên kết.',
      ...scope,
    },
    {
      id: 'ii-1',
      type: 'tf',
      scenario: 'Xét các nhận định về cấu trúc trang web HTML:',
      statements: [
        { label: 'a', text: 'Thẻ html bao bọc toàn bộ tài liệu HTML.', answer: true, level: 'NB', competency: 'NLa', explanation: 'Đúng chuẩn HTML5.' },
        { label: 'b', text: 'Nội dung thẻ title luôn hiện ở giữa thân trang.', answer: false, level: 'TH', competency: 'NLb', explanation: 'title hiển thị trên thanh tab trình duyệt.' },
        { label: 'c', text: 'Thẻ h1 biểu thị tiêu đề cấp một.', answer: true, level: 'TH', competency: 'NLc', explanation: 'h1 là tiêu đề cấp cao nhất.' },
        { label: 'd', text: 'Thẻ đóng của đoạn văn p viết là <p/>.', answer: false, level: 'VD', competency: 'NLd', explanation: 'Thẻ đóng đúng là </p>.' },
      ],
      score: 4,
      ...scope,
    },
  ];
}

function apiError(message, httpStatus) {
  return Object.assign(new Error(message), { httpStatus });
}

function deriveClassName(classId, fallbackGrade = 12) {
  const raw = String(classId || '').trim();
  if (/^(10|11|12)[A-Za-z]\d+$/i.test(raw)) return raw.toUpperCase();
  const m = /(10|11|12)/.exec(raw);
  const g = m ? m[1] : String([10, 11, 12].includes(Number(fallbackGrade)) ? fallbackGrade : 12);
  const suffix = raw.replace(/[^a-zA-Z0-9]/g, '').slice(-2).toUpperCase() || '9';
  return `${g}A${suffix}`;
}

function upsertVirtualUser(seed, { username, password, role = 'student', name = '', className = '', locked = false }) {
  const id = String(username || '').trim().toLowerCase();
  if (!id || id === 'none') return null;
  const safeRole = ['admin', 'teacher', 'student'].includes(role) ? role : 'student';
  const safeClass = safeRole === 'student' ? (className || '12A1') : '';
  const pwHash = hashPassword(String(password || DEMO_PASSWORD));
  const existingIdx = seed.users.findIndex((u) => u.id === id || u.username === id);
  const userDoc = {
    id,
    username: id,
    role: safeRole,
    name: String(name || id).trim(),
    className: safeClass,
    locked: Boolean(locked),
    password: pwHash,
    sessionVersion: 'virtual-' + id,
    _version: 1,
  };
  if (existingIdx >= 0) {
    seed.users[existingIdx] = { ...seed.users[existingIdx], ...userDoc };
  } else {
    seed.users.push(userDoc);
  }
  return userDoc;
}

function ensureVirtualClass(seed, { classId, className, ownerId = 'gv-demo', grade = 12 }) {
  const cleanId = String(classId || '').trim();
  const cleanName = String(className || '').trim() || deriveClassName(cleanId, grade);
  const byId = cleanId ? seed.classes.find((c) => c.id === cleanId) : null;
  const byName = seed.classes.find((c) => c.name.toLowerCase() === cleanName.toLowerCase());
  if (byId) {
    if (ownerId && byId.ownerId !== ownerId) byId.ownerId = ownerId;
    return byId;
  }
  if (byName) {
    if (ownerId && byName.ownerId !== ownerId) byName.ownerId = ownerId;
    return byName;
  }
  const id = cleanId || ('c-virtual-' + cleanName.toLowerCase());
  const doc = { id, name: cleanName, ownerId: ownerId || 'gv-demo', disabled: false, _version: 1 };
  seed.classes.push(doc);
  return doc;
}

function shouldAutoSeedExpected(ctx) {
  if (!ctx || !ctx.scenario) return false;
  const isCustomPreset = Boolean(ctx.activePreset && !ctx.activePreset.isBuiltIn);
  const hasModifiedExpected = Boolean(ctx.hasModifiedExpectedValues);
  return isCustomPreset || hasModifiedExpected;
}

function seedVirtualPresets(seed, ctx) {
  if (!shouldAutoSeedExpected(ctx)) return;
  const isCustomPreset = Boolean(ctx.activePreset && !ctx.activePreset.isBuiltIn);
  const sourceLabel = isCustomPreset ? ctx.activePreset.name : 'kỳ vọng đã điều chỉnh';
  const vals = ctx.expectedValues || {};
  const pHttp = String(vals.expectedHttpStatus ?? '200');
  const sid = ctx.scenario?.id || '';
  const logs = ctx.seedLogs;

  // Khi HTTP kỳ vọng là 409 (trùng dữ liệu) trên kịch bản tạo mới (ADM-03, ADM-06),
  // tự động tạo sẵn tài khoản hoặc lớp trùng tên trong seed nếu chưa có để backend trả về đúng 409.
  if (pHttp === '409') {
    if (sid === 'ADM-03') {
      const uname = String(vals.expectedUsername || ctx.inputValues?.username || '').trim().toLowerCase();
      if (uname && uname !== 'none' && !seed.users.some((u) => u.id === uname)) {
        const dupRole = vals.expectedRole === 'student' ? 'student' : 'teacher';
        upsertVirtualUser(seed, {
          username: uname,
          password: DEMO_PASSWORD,
          role: dupRole,
          name: vals.expectedName || sourceLabel,
          className: dupRole === 'student' ? '12A1' : '',
        });
        logs.push(`Tạo sẵn tài khoản trùng "${uname}" (role=${dupRole}) để kiểm chứng HTTP 409`);
      }
    } else if (sid === 'ADM-06') {
      const cname = String(vals.expectedClassName || ctx.inputValues?.className || '').trim();
      if (cname && !seed.classes.some((c) => c.name.toLowerCase() === cname.toLowerCase())) {
        ensureVirtualClass(seed, { className: cname, ownerId: 'gv-demo', grade: vals.expectedGrade || 12 });
        logs.push(`Tạo sẵn lớp trùng "${cname}" để kiểm chứng HTTP 409`);
      }
    }
    return;
  }

  // Các mã lỗi khác (400, 401, 403, 404, 429): không tạo thực thể mới để backend từ chối đúng mã lỗi.
  if (pHttp !== '200') return;

  // Nhóm Đăng nhập (ADM-01, TCH-01, STD-01)
  if (sid === 'ADM-01' || sid === 'TCH-01' || sid === 'STD-01') {
    const uname = String(vals.expectedUsername || '').trim().toLowerCase();
    const pwd = String(vals.expectedPassword || DEMO_PASSWORD);
    const defaultRole = sid === 'ADM-01' ? 'admin' : sid === 'TCH-01' ? 'teacher' : 'student';
    const existing = seed.users.find((u) => u.id === uname);
    if (uname && (!existing || pwd !== DEMO_PASSWORD || isCustomPreset)) {
      const created = upsertVirtualUser(seed, {
        username: uname,
        password: pwd,
        role: existing ? existing.role : defaultRole,
        name: existing ? existing.name : (isCustomPreset ? ctx.activePreset.name : uname),
        className: existing ? existing.className : (defaultRole === 'student' ? '12A1' : ''),
      });
      if (created) {
        logs.push(`Khởi tạo tài khoản ảo "${created.username}" (role=${created.role}${created.className ? `, class=${created.className}` : ''})`);
      }
    }
    return;
  }

  if (sid === 'ADM-02') {
    const uname = String(vals.expectedActorUsername || '').trim().toLowerCase();
    if (uname && !seed.users.some((u) => u.id === uname)) {
      const created = upsertVirtualUser(seed, { username: uname, password: DEMO_PASSWORD, role: 'admin', name: sourceLabel });
      if (created) logs.push(`Khởi tạo tài khoản Admin ảo "${created.username}"`);
    } else if (isCustomPreset) {
      logs.push(`Áp dụng cấu hình mẫu ảo "${sourceLabel}" (actor=${uname || 'qtv-demo'})`);
    }
    return;
  }

  if (sid === 'ADM-03') {
    if (isCustomPreset) {
      const uname = String(vals.expectedUsername || '').trim().toLowerCase();
      const roleLabel = vals.expectedRole === 'student' ? 'HS' : 'GV';
      logs.push(`Sẵn sàng sandbox cho tạo mới ${roleLabel} ảo "${uname || sourceLabel}" (${vals.expectedName || sourceLabel})`);
    }
    return;
  }

  if (sid === 'ADM-04') {
    const cid = String(vals.expectedClassId || '').trim();
    if (cid && !seed.classes.some((c) => c.id === cid)) {
      const cls = ensureVirtualClass(seed, { classId: cid, ownerId: 'gv-demo' });
      logs.push(`Khởi tạo lớp ảo "${cls.name}" (id=${cls.id}) để nhập CSV`);
    } else if (isCustomPreset) {
      logs.push(`Áp dụng cấu hình nhập CSV mẫu ảo "${sourceLabel}" (classId=${cid || 'c12'})`);
    }
    return;
  }

  if (sid === 'ADM-05') {
    const uid = String(vals.expectedUserId || '').trim().toLowerCase();
    if (uid && !seed.users.some((u) => u.id === uid)) {
      const created = upsertVirtualUser(seed, { username: uid, password: DEMO_PASSWORD, role: 'student', name: isCustomPreset ? ctx.activePreset.name : uid, className: '12A1' });
      if (created) logs.push(`Khởi tạo tài khoản HS ảo "${created.username}" (lớp 12A1) để kiểm thử khóa/mở khóa`);
    } else if (isCustomPreset) {
      logs.push(`Áp dụng cấu hình mẫu ảo "${sourceLabel}" cho tài khoản "${uid || 'hs01'}"`);
    }
    return;
  }

  if (sid === 'STD-08') {
    if (isCustomPreset) {
      logs.push(`Áp dụng cấu hình mẫu ảo "${sourceLabel}" trong sandbox tạm`);
    }
    return;
  }

  // Nhóm Lớp học / Phân công
  if (sid === 'ADM-06') {
    const ownerId = String(vals.expectedOwnerId || '').trim().toLowerCase();
    if (ownerId && !seed.users.some((u) => u.id === ownerId)) {
      upsertVirtualUser(seed, { username: ownerId, password: DEMO_PASSWORD, role: 'teacher', name: `GV ${ownerId}` });
      logs.push(`Khởi tạo GV phụ trách ảo "${ownerId}" cho lớp "${vals.expectedClassName || ''}"`);
    } else if (isCustomPreset) {
      logs.push(`Sẵn sàng sandbox tạo lớp ảo "${vals.expectedClassName || sourceLabel}" (GV=${ownerId || 'gv-demo'})`);
    }
    return;
  }

  if (sid === 'ADM-07') {
    const uid = String(vals.expectedUserId || '').trim().toLowerCase();
    if (uid && !seed.users.some((u) => u.id === uid)) {
      upsertVirtualUser(seed, { username: uid, password: DEMO_PASSWORD, role: 'student', name: isCustomPreset ? ctx.activePreset.name : uid, className: '12A1' });
      logs.push(`Khởi tạo HS ảo "${uid}" (lớp 12A1)`);
    }
    const targetId = String(ctx.inputValues?.targetClassId || '').trim();
    const targetName = String(vals.expectedTargetClassName || '').trim();
    if ((targetId && !seed.classes.some((c) => c.id === targetId)) || (targetName && !seed.classes.some((c) => c.name.toLowerCase() === targetName.toLowerCase()))) {
      const cls = ensureVirtualClass(seed, { classId: targetId, className: targetName, ownerId: 'gv-demo' });
      logs.push(`Khởi tạo lớp đích ảo "${cls.name}" (id=${cls.id})`);
    }
    if (!logs.length && isCustomPreset) logs.push(`Áp dụng cấu hình chuyển lớp mẫu ảo "${sourceLabel}"`);
    return;
  }

  if (sid === 'TCH-02') {
    const tid = String(vals.expectedTeacherId || '').trim().toLowerCase();
    if (tid && !seed.users.some((u) => u.id === tid)) {
      upsertVirtualUser(seed, { username: tid, password: DEMO_PASSWORD, role: 'teacher', name: isCustomPreset ? ctx.activePreset.name : tid });
      logs.push(`Khởi tạo GV ảo "${tid}"`);
    }
    const cid = String(vals.expectedClassId || '').trim();
    if (cid && !seed.classes.some((c) => c.id === cid)) {
      const cls = ensureVirtualClass(seed, { classId: cid, ownerId: tid || 'gv-demo' });
      logs.push(`Khởi tạo lớp phụ trách ảo "${cls.name}" (id=${cls.id}, owner=${cls.ownerId})`);
    }
    if (!logs.length && isCustomPreset) logs.push(`Áp dụng cấu hình mẫu ảo "${sourceLabel}"`);
    return;
  }

  if (sid === 'TCH-03') {
    const cid = String(vals.expectedClassId || '').trim();
    let cls = seed.classes.find((c) => c.id === cid);
    if (cid && !cls) {
      cls = ensureVirtualClass(seed, { classId: cid, ownerId: 'gv-demo' });
      logs.push(`Khởi tạo lớp ảo "${cls.name}" (id=${cls.id})`);
    }
    const sidUser = String(vals.expectedStudentId || '').trim().toLowerCase();
    if (sidUser && !seed.users.some((u) => u.id === sidUser)) {
      upsertVirtualUser(seed, { username: sidUser, password: DEMO_PASSWORD, role: 'student', name: isCustomPreset ? ctx.activePreset.name : sidUser, className: cls ? cls.name : '12A1' });
      logs.push(`Khởi tạo HS ảo "${sidUser}" (lớp ${cls ? cls.name : '12A1'})`);
    }
    if (!logs.length && isCustomPreset) logs.push(`Áp dụng cấu hình tiến độ mẫu ảo "${sourceLabel}"`);
    return;
  }

  // Nhóm Học liệu / Bài học / Đề thi / Phòng thi (phần seed user/class trước khi boot)
  if (sid === 'TCH-04') {
    const cid = String(vals.expectedClassId || '').trim();
    if (cid && !seed.classes.some((c) => c.id === cid)) {
      const cls = ensureVirtualClass(seed, { classId: cid, ownerId: 'gv-demo' });
      logs.push(`Khởi tạo lớp ảo "${cls.name}" (id=${cls.id}) để gắn học liệu "${vals.expectedTitle || sourceLabel}"`);
    }
  } else if (sid === 'TCH-07') {
    const tid = String(vals.expectedTargetTeacherId || '').trim().toLowerCase();
    if (tid && !seed.users.some((u) => u.id === tid)) {
      upsertVirtualUser(seed, { username: tid, password: DEMO_PASSWORD, role: 'teacher', name: `GV ${tid}` });
      logs.push(`Khởi tạo GV nhận chia sẻ ảo "${tid}"`);
    }
  } else if (sid === 'STD-02') {
    const uid = String(vals.expectedStudentId || '').trim().toLowerCase();
    const grade = Number(vals.expectedCatalogGrade) || 12;
    const className = grade === 10 ? '10A1' : grade === 11 ? '11A1' : '12A1';
    if (uid && !seed.users.some((u) => u.id === uid)) {
      upsertVirtualUser(seed, { username: uid, password: DEMO_PASSWORD, role: 'student', name: isCustomPreset ? ctx.activePreset.name : uid, className });
      logs.push(`Khởi tạo HS ảo "${uid}" (lớp ${className}, khối ${grade})`);
    }
  }
}

async function seedVirtualEntitiesViaApi(env, ctx) {
  if (!shouldAutoSeedExpected(ctx)) return;
  const isCustomPreset = Boolean(ctx.activePreset && !ctx.activePreset.isBuiltIn);
  const sourceLabel = isCustomPreset ? ctx.activePreset.name : 'kỳ vọng đã điều chỉnh';
  const vals = ctx.expectedValues || {};
  if (String(vals.expectedHttpStatus ?? '200') !== '200') return;
  const sid = ctx.scenario?.id || '';
  const logs = ctx.seedLogs;

  const isExamOrRoomScenario = ['TCH-05', 'TCH-06', 'TCH-07', 'TCH-08', 'STD-05', 'STD-06', 'STD-07'].includes(sid);
  const isMaterialOrLessonScenario = ['TCH-04', 'STD-02', 'STD-03', 'STD-04'].includes(sid);

  if (isExamOrRoomScenario && (isCustomPreset || (sid === 'TCH-05' && vals.expectedTitle))) {
    try {
      const gvCookie = await env.login('gv-demo', DEMO_PASSWORD);
      const grade = [10, 11, 12].includes(Number(vals.expectedGrade)) ? Number(vals.expectedGrade) : 12;
      const title = String(vals.expectedTitle || `Đề ảo ${sourceLabel}`).trim();
      const saved = await apiCall(env, gvCookie, 'saveExam', {
        title: `[Sandbox] ${title}`,
        grade,
        questions: makeMixedQuestions(grade, 6),
      }, 'seedVirtualExam');
      await apiCall(env, gvCookie, 'publishExam', { examId: saved.exam.id }, 'publishVirtualExam');
      logs.push(`Khởi tạo sẵn đề thi ảo "${saved.exam.title}" (id=${saved.exam.id}, khối ${grade}) qua API`);
    } catch (err) {
      logs.push(`Ghi nhận cấu hình mẫu ảo "${sourceLabel}" trong sandbox (${err.message})`);
    }
  } else if (isMaterialOrLessonScenario && isCustomPreset && logs.length === 0) {
    try {
      const gvCookie = await env.login('gv-demo', DEMO_PASSWORD);
      const lessonId = Number(vals.expectedLessonId) || 1;
      const matTitle = String(vals.expectedTitle || `Học liệu ảo ${sourceLabel}`).trim();
      await apiCall(env, gvCookie, 'materialSave', {
        lesson: lessonId,
        classNames: ['12A1'],
        title: `[Sandbox] ${matTitle}`,
        html: `<p>Học liệu khởi tạo từ mẫu ảo ${sourceLabel}.</p>`,
        links: [],
      }, 'seedVirtualMaterial');
      logs.push(`Khởi tạo sẵn học liệu ảo "[Sandbox] ${matTitle}" (bài ${lessonId}, lớp 12A1) qua API`);
    } catch (err) {
      logs.push(`Áp dụng cấu hình bài học/học liệu mẫu ảo "${sourceLabel}"`);
    }
  }
}

async function withApp(fn, seedTransform = null) {
  const cleanups = [];
  const tShim = {
    after(cb) {
      cleanups.push(cb);
    },
  };
  const seed = freshSeed();
  const ctx = runContextStorage.getStore();
  if (ctx) {
    seedVirtualPresets(seed, ctx);
  }
  if (typeof seedTransform === 'function') {
    seedTransform(seed);
  }
  const env = await app(tShim, seed, {});
  try {
    if (ctx) {
      await seedVirtualEntitiesViaApi(env, ctx);
    }
    return await fn(env);
  } finally {
    for (const cb of cleanups.reverse()) {
      try {
        await cb();
      } catch {
        // ignore close errors
      }
    }
  }
}

async function apiCall(env, cookie, action, data = {}, label = action) {
  const res = await env.request(action, data, cookie);
  if (res.status !== 200) {
    const msg = res.body && res.body.error ? res.body.error : JSON.stringify(res.body);
    throw apiError(`${label} bị từ chối (HTTP ${res.status}): ${msg}`, res.status);
  }
  return res.body;
}

function formatFieldValue(field, val) {
  if (val === undefined || val === null || val === '') return '(Chưa thiết lập)';
  if (field.type === 'select' && Array.isArray(field.options)) {
    const found = field.options.find((o) => String(o.value) === String(val));
    if (found) return found.label;
  }
  return String(val);
}

function normalizeComparable(field, val) {
  if (val === undefined || val === null) return '';
  if (field.type === 'number') return String(Number(val));
  return String(val).trim();
}

async function evaluateScenario(scenario, expectedValues, executor) {
  const steps = [];
  const started = performance.now();
  const actual = { expectedHttpStatus: '200' };
  let runtimeError = null;
  let httpErrorOccurred = false;

  async function step(label, fn) {
    try {
      const detail = await fn();
      steps.push({
        label,
        passed: true,
        detail: detail === undefined ? 'Đạt' : typeof detail === 'string' ? detail : JSON.stringify(detail),
      });
      return detail;
    } catch (err) {
      const msg = err && err.message ? err.message : String(err);
      steps.push({ label, passed: false, detail: msg });
      throw err;
    }
  }

  try {
    await executor(step, actual);
  } catch (err) {
    runtimeError = err && err.message ? err.message : String(err);
    if (Number.isInteger(err?.httpStatus)) {
      actual.expectedHttpStatus = String(err.httpStatus);
      httpErrorOccurred = err.httpStatus !== 200;
    } else {
      actual.expectedHttpStatus = '500';
      httpErrorOccurred = true;
    }
  }

  const fieldChecks = [];
  const mismatches = [];
  const expHttp = String(expectedValues.expectedHttpStatus ?? '200');
  const actHttp = String(actual.expectedHttpStatus ?? '200');
  const expectedIsErrorHttp = expHttp !== '200';
  const httpMatchesError = expectedIsErrorHttp && actHttp === expHttp;
  const isLoginScenario = ['ADM-01', 'TCH-01', 'STD-01'].includes(scenario.id);

  for (const field of scenario.expectedFields || []) {
    const expVal = expectedValues[field.key];
    const hasActual = Object.hasOwn(actual, field.key) && actual[field.key] !== undefined;

    if (httpErrorOccurred && !field.checkOnHttpError) {
      if (httpMatchesError) {
        fieldChecks.push({
          key: field.key,
          label: field.label,
          expected: formatFieldValue(field, expVal),
          actual: `(Chặn đúng kỳ vọng — HTTP ${actHttp})`,
          matched: true,
          skipped: true,
        });
        continue;
      }
      if (!hasActual || isLoginScenario) {
        const reasonLabel = isLoginScenario
          ? `(Không xác thực được — HTTP ${actHttp})`
          : `(Không thực thi được — HTTP ${actHttp})`;
        fieldChecks.push({
          key: field.key,
          label: field.label,
          expected: formatFieldValue(field, expVal),
          actual: reasonLabel,
          matched: true,
          skipped: true,
        });
        continue;
      }
    }

    const actVal = hasActual ? actual[field.key] : '';
    const matched = normalizeComparable(field, expVal) === normalizeComparable(field, actVal);

    fieldChecks.push({
      key: field.key,
      label: field.label,
      expected: formatFieldValue(field, expVal),
      actual: hasActual ? formatFieldValue(field, actVal) : '(Chưa có dữ liệu trả về)',
      matched,
      skipped: false,
    });

    if (!matched) {
      const labelPhrase = /kỳ vọng$/i.test(field.label) ? field.label : `${field.label} kỳ vọng`;
      mismatches.push(
        `${labelPhrase} là '${formatFieldValue(field, expVal)}' nhưng thực tế backend trả về '${hasActual ? formatFieldValue(field, actVal) : '(Chưa có dữ liệu trả về)'}'`
      );
    }
  }

  const allMatched = mismatches.length === 0;
  let verdict = '';
  let error = null;

  if (allMatched) {
    if (httpErrorOccurred) {
      const lastFail = [...steps].reverse().find((s) => !s.passed);
      if (lastFail) {
        lastFail.passed = true;
        lastFail.detail = `[Khớp kiểm thử âm] ${lastFail.detail}`;
      }
      verdict = `Khớp toàn bộ kỳ vọng kiểm thử âm (HTTP ${actHttp}): ${runtimeError}`;
    } else {
      verdict = `Khớp 100% kỳ vọng thực tế (${fieldChecks.filter((c) => !c.skipped).length} tiêu chí đối chiếu).`;
    }
    steps.push({ label: 'Đối chiếu từng trường Kỳ vọng vs Thực tế', passed: true, detail: verdict });
  } else {
    verdict = `Lệch kỳ vọng: ${mismatches.join(' | ')}`;
    if (runtimeError && !verdict.includes(runtimeError)) {
      verdict += ` (${runtimeError})`;
    }
    error = verdict;
    steps.push({ label: 'Đối chiếu từng trường Kỳ vọng vs Thực tế', passed: false, detail: verdict });
  }

  const ctx = runContextStorage.getStore();
  if (ctx && Array.isArray(ctx.seedLogs) && ctx.seedLogs.length > 0) {
    const isCustomPreset = Boolean(ctx.activePreset && !ctx.activePreset.isBuiltIn);
    const stepLabel = isCustomPreset
      ? `Bước 0 [Sandbox Seed]: Khởi tạo dữ liệu mẫu ảo "${ctx.activePreset.name}" trong bộ nhớ tạm`
      : 'Bước 0 [Sandbox Seed]: Tự động khởi tạo dữ liệu theo kỳ vọng đã điều chỉnh trong bộ nhớ tạm';
    steps.unshift({
      isSeedStep: true,
      label: stepLabel,
      passed: true,
      detail: ctx.seedLogs.join(' • '),
    });
  }

  return {
    status: allMatched ? 'pass' : 'fail',
    durationMs: Math.round(performance.now() - started),
    steps,
    error,
    comparison: {
      matched: allMatched,
      verdict,
      fieldChecks,
    },
  };
}

function defaultInputValuesFor(scenario) {
  const out = {};
  for (const f of scenario.inputFields || []) out[f.key] = f.defaultValue;
  if (scenario.id === 'ADM-02') {
    const c = dbSnapshot.getSnapshotMeta().counts;
    out.teacherCount = c.teachers;
    out.studentCount = c.students;
    out.classCount = c.activeClasses;
  }
  return out;
}

function defaultExpectedValuesFor(scenario) {
  const out = {};
  for (const f of scenario.expectedFields || []) out[f.key] = f.defaultValue;
  if (scenario.id === 'ADM-02') {
    const c = dbSnapshot.getSnapshotMeta().counts;
    out.expectedTeachers = c.teachers;
    out.expectedStudents = c.students;
    out.expectedClasses = c.activeClasses;
  }
  return out;
}

function getDynamicHostPresets(scenario) {
  const base = (scenario.expectedPresets || []).map((p) => {
    const clone = { ...p, values: { ...p.values } };
    if (scenario.id === 'ADM-02' && p.id === 'preset-1') {
      const c = dbSnapshot.getSnapshotMeta().counts;
      clone.name = `qtv-demo (Admin · ${c.teachers} GV, ${c.students} HS, ${c.activeClasses} lớp)`;
      clone.values.expectedTeachers = c.teachers;
      clone.values.expectedStudents = c.students;
      clone.values.expectedClasses = c.activeClasses;
    }
    return clone;
  });

  const host = dbSnapshot.getHostEntities();
  const extra = [];

  if (scenario.id === 'ADM-01' || scenario.id === 'TCH-01' || scenario.id === 'STD-01') {
    const targetRole = scenario.id === 'ADM-01' ? 'admin' : scenario.id === 'TCH-01' ? 'teacher' : 'student';
    const known = new Set(base.map((p) => String(p.values?.expectedUsername || '').toLowerCase()));
    for (const u of host.users.filter((x) => x.role === targetRole)) {
      if (known.has(u.id.toLowerCase())) continue;
      known.add(u.id.toLowerCase());
      extra.push({
        id: `host-u-${u.id}`,
        name: `[DB gốc] ${u.id} · ${u.name}`,
        isBuiltIn: true,
        isFromHostDb: true,
        httpStatus: '200',
        values: { expectedUsername: u.id, expectedPassword: DEMO_PASSWORD },
      });
    }
  } else if (scenario.id === 'ADM-03') {
    const known = new Set(base.map((p) => String(p.values?.expectedUsername || '').toLowerCase()));
    for (const u of host.users.filter((x) => x.role === 'teacher' || x.role === 'student')) {
      if (known.has(u.id.toLowerCase())) continue;
      known.add(u.id.toLowerCase());
      extra.push({
        id: `host-u-${u.id}`,
        name: `[DB gốc] ${u.id} · ${u.name} (Trùng 409)`,
        isBuiltIn: true,
        isFromHostDb: true,
        httpStatus: '409',
        values: { expectedUsername: u.id, expectedName: u.name, expectedPassword: 'MatKhauMoi@2026', expectedRole: u.role },
      });
    }
  } else if (scenario.id === 'ADM-06') {
    const known = new Set(base.map((p) => String(p.values?.expectedClassName || '').toLowerCase()));
    for (const c of host.classes) {
      if (known.has(c.name.toLowerCase())) continue;
      known.add(c.name.toLowerCase());
      extra.push({
        id: `host-c-${c.id}`,
        name: `[DB gốc] ${c.name} (${c.id} · Đã tồn tại 409)`,
        isBuiltIn: true,
        isFromHostDb: true,
        httpStatus: '409',
        values: { expectedClassName: c.name, expectedGrade: String(G.gradeOf(c.name) || 12), expectedOwnerId: c.ownerId || 'gv-demo' },
      });
    }
  } else if (scenario.id === 'TCH-02') {
    const known = new Set(base.map((p) => String(p.values?.expectedClassId || '').toLowerCase()));
    for (const c of host.classes) {
      if (known.has(c.id.toLowerCase())) continue;
      known.add(c.id.toLowerCase());
      const ownerClasses = host.classes.filter((x) => x.ownerId === c.ownerId).length;
      extra.push({
        id: `host-c-${c.id}`,
        name: `[DB gốc] ${c.name} (${c.id} · ${c.ownerId || 'chưa gán'} · ${ownerClasses} lớp)`,
        isBuiltIn: true,
        isFromHostDb: true,
        httpStatus: '200',
        values: { expectedTeacherId: c.ownerId || 'gv-demo', expectedClassCount: ownerClasses, expectedClassId: c.id },
      });
    }
  } else if (scenario.id === 'TCH-05') {
    const known = new Set(base.map((p) => String(p.values?.expectedTitle || '').toLowerCase()));
    for (const e of host.exams) {
      if (!e.title || known.has(e.title.toLowerCase())) continue;
      known.add(e.title.toLowerCase());
      extra.push({
        id: `host-e-${e.id}`,
        name: `[DB gốc] ${e.title} (Khối ${e.grade})`,
        isBuiltIn: true,
        isFromHostDb: true,
        httpStatus: '200',
        values: { expectedTitle: e.title, expectedGrade: e.grade, expectedTotalScore: 10 },
      });
    }
  }

  return [...base, ...extra];
}

function mergeFields(fields, values = {}) {
  const merged = {};
  for (const f of fields || []) {
    if (values && typeof values === 'object' && Object.hasOwn(values, f.key) && values[f.key] !== undefined) {
      merged[f.key] = f.type === 'number' ? Number(values[f.key]) : String(values[f.key]);
    } else {
      merged[f.key] = f.defaultValue;
    }
  }
  return merged;
}

function mergeInputValues(scenario, inputValues = {}) {
  return mergeFields(scenario.inputFields, inputValues);
}

function mergeExpectedValues(scenario, expectedValues = {}) {
  return mergeFields(scenario.expectedFields, expectedValues);
}

function presetToExpectedValues(scenario, presetObj) {
  if (!presetObj) return defaultExpectedValuesFor(scenario);
  return mergeExpectedValues(scenario, {
    ...(presetObj.values || {}),
    expectedHttpStatus: String(presetObj.httpStatus ?? '200'),
  });
}

const SCENARIOS = [
  // ==================== 1. NHÓM ADMIN (7 KỊCH BẢN — ĐỦ 6 MỤC MENU ADMIN) ====================
  {
    id: 'ADM-01',
    groupId: 'admin',
    menuTag: 'Đăng nhập & Phiên',
    presetLabel: 'Chọn tài khoản có sẵn',
    title: 'Đăng nhập Admin & kiểm tra phiên (login, me)',
    description: 'Đăng nhập hệ thống bằng tài khoản Admin qua POST /api (login) và xác thực phiên hiện hành (me).',
    roles: ['Admin'],
    inputFields: [
      { key: 'username', label: 'Tên đăng nhập', type: 'text', defaultValue: 'qtv-demo', hint: "Thử 'sai-user' để test 401 hoặc thêm tài khoản ảo ở cột phải" },
      { key: 'password', label: 'Mật khẩu', type: 'text', defaultValue: DEMO_PASSWORD, hint: "Đổi sang 'sai-mat-khau' để test 401" },
    ],
    expectedFields: [
      httpField('200'),
      { key: 'expectedUsername', label: 'Tên đăng nhập kỳ vọng', type: 'text', defaultValue: 'qtv-demo' },
      { key: 'expectedPassword', label: 'Mật khẩu kỳ vọng', type: 'text', defaultValue: DEMO_PASSWORD },
    ],
    expectedPresets: [
      preset('preset-1', 'qtv-demo (Quản trị viên)', '200', { expectedUsername: 'qtv-demo', expectedPassword: DEMO_PASSWORD }),
      preset('preset-2', 'Sai mật khẩu (bị chặn 401)', '401', { expectedUsername: 'qtv-demo', expectedPassword: 'sai-mat-khau' }),
    ],
    async run(inputValues, expectedValues) {
      const v = mergeInputValues(this, inputValues);
      const exp = mergeExpectedValues(this, expectedValues);
      return evaluateScenario(this, exp, (step, actual) =>
        withApp(async (env) => {
          let cookie = '';
          await step(`Gọi login(username="${v.username}")`, async () => {
            const res = await env.request('login', { username: v.username, password: v.password });
            actual.expectedHttpStatus = String(res.status);
            if (res.status !== 200) {
              throw apiError(`Đăng nhập thất bại: ${res.body?.error || 'Sai thông tin'}`, res.status);
            }
            assert.ok(res.cookie && res.cookie.startsWith('ict12='), 'Không nhận được cookie phiên');
            actual.expectedUsername = res.body.user.id;
            actual.expectedPassword = v.password;
            cookie = res.cookie;
            return `HTTP 200 • user=${res.body.user.id} (${res.body.user.name})`;
          });
          await step('Gọi me xác thực lại phiên đang mở', async () => {
            const me = await apiCall(env, cookie, 'me', {}, 'me');
            assert.equal(me.user.id, v.username.trim().toLowerCase());
            return `me hợp lệ (${me.user.name})`;
          });
        })
      );
    },
  },
  {
    id: 'ADM-02',
    groupId: 'admin',
    menuTag: 'Tổng quan',
    presetLabel: 'Chọn tài khoản có sẵn',
    title: 'Xem số liệu tổng quan hệ thống (adminOverview)',
    description: 'Kiểm tra bảng thống kê tổng số Giáo viên, Học sinh và Lớp đang hoạt động; cho phép điều chỉnh trực tiếp số lượng trên bản sao DB RAM.',
    roles: ['Admin'],
    inputFields: [
      { key: 'actorUsername', label: 'Tài khoản gọi API', type: 'text', defaultValue: 'qtv-demo', hint: "Đổi 'gv-demo' hoặc 'hs01' để test chặn 403" },
      { key: 'teacherCount', label: 'Số giáo viên trong hệ thống', type: 'number', defaultValue: 2, hint: 'Chỉnh thành 5 để sandbox tự điều chỉnh bản sao DB RAM đủ 5 GV' },
      { key: 'studentCount', label: 'Số học sinh trong hệ thống', type: 'number', defaultValue: 4, hint: 'Chỉnh thành số khác để sandbox tự điều chỉnh số HS' },
      { key: 'classCount', label: 'Số lớp hoạt động', type: 'number', defaultValue: 3, hint: 'Chỉnh thành số khác để sandbox tự điều chỉnh số lớp' },
    ],
    expectedFields: [
      httpField('200'),
      { key: 'expectedActorUsername', label: 'Tài khoản gọi API kỳ vọng', type: 'text', defaultValue: 'qtv-demo' },
      { key: 'expectedTeachers', label: 'Số giáo viên kỳ vọng', type: 'number', defaultValue: 2 },
      { key: 'expectedStudents', label: 'Số học sinh kỳ vọng', type: 'number', defaultValue: 4 },
      { key: 'expectedClasses', label: 'Số lớp hoạt động kỳ vọng', type: 'number', defaultValue: 3 },
    ],
    expectedPresets: [
      preset('preset-1', 'qtv-demo (Admin · 2 GV, 4 HS, 3 lớp)', '200', { expectedActorUsername: 'qtv-demo', expectedTeachers: 2, expectedStudents: 4, expectedClasses: 3 }),
      preset('preset-2', 'gv-demo (Giáo viên · bị chặn 403)', '403', { expectedActorUsername: 'gv-demo', expectedTeachers: 0, expectedStudents: 0, expectedClasses: 0 }),
      preset('preset-3', 'hs01 (Học sinh · bị chặn 403)', '403', { expectedActorUsername: 'hs01', expectedTeachers: 0, expectedStudents: 0, expectedClasses: 0 }),
    ],
    async run(inputValues, expectedValues) {
      const v = mergeInputValues(this, inputValues);
      const exp = mergeExpectedValues(this, expectedValues);
      return evaluateScenario(this, exp, (step, actual) => {
        const targetTeachers = Number(v.teacherCount);
        const targetStudents = Number(v.studentCount);
        const targetClasses = Number(v.classCount);
        if (targetTeachers < 0 || targetStudents < 0 || targetClasses < 0) {
          throw apiError('Số lượng GV / HS / Lớp không thể âm.', 400);
        }
        const actorId = String(v.actorUsername || '').trim().toLowerCase();
        let adjustedNote = '';
        return withApp(
          async (env) => {
            if (adjustedNote) {
              await step('Điều chỉnh số liệu trên bản sao DB RAM độc lập', async () => adjustedNote);
            }
            let cookie = '';
            await step(`Đăng nhập tài khoản "${v.actorUsername}"`, async () => {
              const r = await env.request('login', { username: v.actorUsername, password: DEMO_PASSWORD });
              if (r.status !== 200) throw apiError(`Đăng nhập thất bại: ${r.body?.error}`, r.status);
              cookie = r.cookie;
              actual.expectedActorUsername = r.body.user.id;
              return `Đăng nhập thành công (${r.body.user.role})`;
            });
            await step('Gọi adminOverview lấy thống kê hệ thống', async () => {
              const ov = await apiCall(env, cookie, 'adminOverview', {}, 'adminOverview');
              actual.expectedTeachers = ov.teachers;
              actual.expectedStudents = ov.students;
              actual.expectedClasses = ov.classes;
              return `GV=${ov.teachers}, HS=${ov.students}, Lớp=${ov.classes}`;
            });
          },
          (seed) => {
            const notes = [];
            const curTeachers = seed.users.filter((u) => u.role === 'teacher');
            if (curTeachers.length !== targetTeachers) {
              if (targetTeachers > curTeachers.length) {
                for (let i = curTeachers.length + 1; i <= targetTeachers; i++) {
                  upsertVirtualUser(seed, { username: `gv-sim-${i}`, password: DEMO_PASSWORD, role: 'teacher', name: `GV Mô phỏng ${i}` });
                }
              } else {
                const keep = curTeachers.sort((a, b) => (a.id === actorId ? -1 : b.id === actorId ? 1 : 0)).slice(0, targetTeachers);
                const keepIds = new Set(keep.map((u) => u.id));
                seed.users = seed.users.filter((u) => u.role !== 'teacher' || keepIds.has(u.id));
              }
              notes.push(`GV: ${curTeachers.length}→${targetTeachers}`);
            }

            const curStudents = seed.users.filter((u) => u.role === 'student');
            if (curStudents.length !== targetStudents) {
              if (targetStudents > curStudents.length) {
                for (let i = curStudents.length + 1; i <= targetStudents; i++) {
                  upsertVirtualUser(seed, { username: `hs-sim-${i}`, password: DEMO_PASSWORD, role: 'student', name: `HS Mô phỏng ${i}`, className: '12A1' });
                }
              } else {
                const keep = curStudents.sort((a, b) => (a.id === actorId ? -1 : b.id === actorId ? 1 : 0)).slice(0, targetStudents);
                const keepIds = new Set(keep.map((u) => u.id));
                seed.users = seed.users.filter((u) => u.role !== 'student' || keepIds.has(u.id));
              }
              notes.push(`HS: ${curStudents.length}→${targetStudents}`);
            }

            const curActiveClasses = seed.classes.filter((c) => !c.disabled);
            if (curActiveClasses.length !== targetClasses) {
              if (targetClasses > curActiveClasses.length) {
                const used = new Set(seed.classes.map((c) => c.name.toLowerCase()));
                let seq = 1;
                for (let i = curActiveClasses.length; i < targetClasses; i++) {
                  let cname = `12B${seq++}`;
                  while (used.has(cname.toLowerCase())) cname = `12B${seq++}`;
                  used.add(cname.toLowerCase());
                  ensureVirtualClass(seed, { classId: `c-sim-${i + 1}`, className: cname, ownerId: 'gv-demo' });
                }
              } else {
                const keepIds = new Set(curActiveClasses.slice(0, targetClasses).map((c) => c.id));
                seed.classes = seed.classes.filter((c) => c.disabled || keepIds.has(c.id));
              }
              notes.push(`Lớp: ${curActiveClasses.length}→${targetClasses}`);
            }
            if (notes.length) adjustedNote = `Bản sao RAM đã điều chỉnh: ${notes.join(' • ')}`;
          }
        );
      });
    },
  },
  {
    id: 'ADM-03',
    groupId: 'admin',
    menuTag: 'Tài khoản',
    presetLabel: 'Chọn tài khoản có sẵn',
    title: 'Tạo tài khoản mới (Giáo viên / Học sinh)',
    description: 'Admin tạo tài khoản mới cho Giáo viên hoặc Học sinh với đủ Username, Tên tài khoản, Mật khẩu, Role và đăng nhập thử xác minh.',
    roles: ['Admin', 'Giáo viên', 'Học sinh'],
    inputFields: [
      { key: 'username', label: 'Username', type: 'text', defaultValue: 'gv-moi-qa', hint: "Đổi 'gv-demo' hoặc 'hs01' (đã tồn tại) để test 409" },
      { key: 'name', label: 'Tên tài khoản', type: 'text', defaultValue: 'Nguyễn Văn Tin', hint: 'Để trống để test 400' },
      { key: 'password', label: 'Mật khẩu', type: 'text', defaultValue: 'MatKhauMoi@2026', hint: 'Nhập < 10 ký tự để test 400' },
      {
        key: 'role',
        label: 'Role',
        type: 'select',
        defaultValue: 'teacher',
        options: [
          { value: 'teacher', label: 'teacher — Giáo viên' },
          { value: 'student', label: 'student — Học sinh (mặc định lớp 12A1)' },
        ],
        hint: 'Nếu chọn Học sinh, hệ thống tự xếp vào lớp mặc định 12A1',
      },
    ],
    expectedFields: [
      httpField('200'),
      { key: 'expectedUsername', label: 'Username kỳ vọng', type: 'text', defaultValue: 'gv-moi-qa' },
      { key: 'expectedName', label: 'Tên tài khoản kỳ vọng', type: 'text', defaultValue: 'Nguyễn Văn Tin' },
      { key: 'expectedPassword', label: 'Mật khẩu kỳ vọng', type: 'text', defaultValue: 'MatKhauMoi@2026' },
      {
        key: 'expectedRole',
        label: 'Role kỳ vọng',
        type: 'select',
        defaultValue: 'teacher',
        options: [
          { value: 'teacher', label: 'teacher — Giáo viên' },
          { value: 'student', label: 'student — Học sinh' },
        ],
      },
    ],
    expectedPresets: [
      preset('preset-1', 'gv-moi-qa · Nguyễn Văn Tin (GV · Tạo mới 200)', '200', { expectedUsername: 'gv-moi-qa', expectedName: 'Nguyễn Văn Tin', expectedPassword: 'MatKhauMoi@2026', expectedRole: 'teacher' }),
      preset('preset-2', 'hs-moi-qa · Trần Minh Khôi (HS · Tạo mới 200)', '200', { expectedUsername: 'hs-moi-qa', expectedName: 'Trần Minh Khôi', expectedPassword: 'MatKhauMoi@2026', expectedRole: 'student' }),
      preset('preset-3', 'gv-demo · Nguyễn Minh Anh (Trùng 409)', '409', { expectedUsername: 'gv-demo', expectedName: 'Nguyễn Minh Anh', expectedPassword: 'MatKhauMoi@2026', expectedRole: 'teacher' }),
      preset('preset-4', 'hs01 · Lê An (Trùng tài khoản HS · 409)', '409', { expectedUsername: 'hs01', expectedName: 'Lê An', expectedPassword: 'MatKhauMoi@2026', expectedRole: 'student' }),
    ],
    async run(inputValues, expectedValues) {
      const v = mergeInputValues(this, inputValues);
      const exp = mergeExpectedValues(this, expectedValues);
      return evaluateScenario(this, exp, (step, actual) =>
        withApp(async (env) => {
          const admin = await env.login('qtv-demo');
          let createdUser;
          if (v.role === 'student') {
            let tempPass = '';
            await step(`Admin tạo tài khoản Học sinh "${v.username}" (${v.name}) vào lớp 12A1`, async () => {
              if (!v.username.trim() || !v.name.trim()) {
                throw apiError('Thiếu Username hoặc Tên tài khoản.', 400);
              }
              const imp = await apiCall(
                env,
                admin,
                'studentsImport',
                { classId: 'c12', rows: [{ name: v.name, username: v.username }] },
                'studentsImport'
              );
              if (!imp.created.length) {
                const msg = imp.errors?.[0]?.message || 'Trùng tài khoản';
                throw apiError(`Không tạo được HS: ${msg}`, /trùng|tồn tại/i.test(msg) ? 409 : 400);
              }
              createdUser = imp.created[0];
              tempPass = createdUser.temporaryPassword;
              return `Tạo thành công HS ${createdUser.id} (${createdUser.name}) lớp 12A1`;
            });
            await step(`Thiết lập mật khẩu "${v.password}" cho HS ${createdUser.id}`, async () => {
              const hsTmp = await env.login(createdUser.id, tempPass);
              await apiCall(env, hsTmp, 'changePassword', { oldPassword: tempPass, password: v.password }, 'changePassword');
              return 'Đặt mật khẩu cá nhân cho HS thành công';
            });
            await step(`Đăng nhập thử bằng Username="${createdUser.id}" + Mật khẩu mới`, async () => {
              const lr = await env.request('login', { username: createdUser.id, password: v.password });
              if (lr.status !== 200) throw apiError(`Đăng nhập HS mới thất bại: ${lr.body?.error}`, lr.status);
              actual.expectedUsername = lr.body.user.id;
              actual.expectedName = lr.body.user.name;
              actual.expectedPassword = v.password;
              actual.expectedRole = lr.body.user.role;
              return `HS ${lr.body.user.id} (${lr.body.user.name}) đăng nhập hoạt động thật`;
            });
          } else {
            await step(`Admin gọi teacherCreate(username="${v.username}", name="${v.name}")`, async () => {
              const res = await apiCall(
                env,
                admin,
                'teacherCreate',
                { username: v.username, name: v.name, password: v.password },
                'teacherCreate'
              );
              createdUser = res.user;
              assert.equal('password' in createdUser, false, 'Phản hồi không được lộ password');
              actual.expectedUsername = createdUser.id;
              actual.expectedName = createdUser.name;
              actual.expectedPassword = v.password;
              actual.expectedRole = createdUser.role;
              return `Tạo thành công ${createdUser.id} (${createdUser.name}) • role=${createdUser.role}`;
            });
            await step(`Đăng nhập thử bằng Username="${createdUser.id}" + Mật khẩu vừa tạo`, async () => {
              await env.login(createdUser.id, v.password);
              return `GV ${createdUser.id} đăng nhập bình thường bằng mật khẩu mới`;
            });
          }
        })
      );
    },
  },
  {
    id: 'ADM-04',
    groupId: 'admin',
    menuTag: 'Tài khoản',
    presetLabel: 'Chọn tài khoản có sẵn',
    title: 'Nhập danh sách Học sinh hàng loạt từ CSV (studentsPreview, studentsImport)',
    description: 'Xem trước CSV phát hiện dòng hợp lệ/trùng lặp, sau đó nhập thật các dòng hợp lệ vào lớp.',
    roles: ['Admin'],
    inputFields: [
      { key: 'classId', label: 'Mã lớp nhận HS', type: 'text', defaultValue: 'c12', hint: "Đổi 'c999' để test 403" },
      {
        key: 'csvText',
        label: 'Nội dung CSV danh sách HS',
        type: 'textarea',
        defaultValue: 'Họ tên,Tài khoản\nTrần Minh Anh,hs-qa-01',
        hint: "Thêm dòng trùng 'Trùng HS,hs01' để kiểm chứng báo lỗi trùng",
      },
      { key: 'duplicateRowCount', label: 'Số dòng trùng thêm vào CSV', type: 'number', defaultValue: 0, hint: 'Nhập 1 để tự chèn thêm 1 dòng trùng hs01 vào CSV' },
    ],
    expectedFields: [
      httpField('200'),
      { key: 'expectedClassId', label: 'Mã lớp nhận HS kỳ vọng', type: 'text', defaultValue: 'c12' },
      { key: 'expectedValidRows', label: 'Số dòng hợp lệ kỳ vọng', type: 'number', defaultValue: 1 },
      { key: 'expectedErrorRows', label: 'Số dòng báo lỗi trùng kỳ vọng', type: 'number', defaultValue: 0 },
    ],
    expectedPresets: [
      preset('preset-1', 'hs-qa-01 vào c12 (1 hợp lệ, 0 lỗi)', '200', { expectedClassId: 'c12', expectedValidRows: 1, expectedErrorRows: 0 }),
      preset('preset-2', 'Trùng hs01 có sẵn (1 hợp lệ, 1 lỗi)', '200', { expectedClassId: 'c12', expectedValidRows: 1, expectedErrorRows: 1 }),
      preset('preset-3', 'Lớp không tồn tại c999 (HTTP 403)', '403', { expectedClassId: 'c999', expectedValidRows: 0, expectedErrorRows: 0 }),
    ],
    async run(inputValues, expectedValues) {
      const v = mergeInputValues(this, inputValues);
      const exp = mergeExpectedValues(this, expectedValues);
      return evaluateScenario(this, exp, (step, actual) =>
        withApp(async (env) => {
          const admin = await env.login('qtv-demo');
          let csvPayload = String(v.csvText || '');
          const extraDup = Math.max(0, Number(v.duplicateRowCount) || 0);
          if (extraDup > 0) {
            const extraLines = Array.from({ length: extraDup }, (_, i) => `Trùng HS ${i + 1},hs01`).join('\n');
            csvPayload = `${csvPayload.trimEnd()}\n${extraLines}`;
          }
          let preview;
          await step(`Gọi studentsPreview cho lớp "${v.classId}"`, async () => {
            preview = await apiCall(env, admin, 'studentsPreview', { classId: v.classId, text: csvPayload }, 'studentsPreview');
            actual.expectedClassId = v.classId;
            actual.expectedValidRows = preview.rows.length;
            actual.expectedErrorRows = preview.errors.length;
            const errNote = preview.errors.length
              ? ` • Lỗi: ${preview.errors.map((e) => `Dòng ${e.row}: ${e.message}`).join('; ')}`
              : '';
            return `Hợp lệ=${preview.rows.length}, Lỗi=${preview.errors.length}${errNote}`;
          });
          if (preview.rows.length > 0) {
            await step('Nhập các dòng hợp lệ bằng studentsImport', async () => {
              const imp = await apiCall(env, admin, 'studentsImport', { classId: v.classId, rows: preview.rows }, 'studentsImport');
              return `Đã tạo ${imp.created.length} tài khoản HS (cấp mật khẩu tạm)`;
            });
          }
        })
      );
    },
  },
  {
    id: 'ADM-05',
    groupId: 'admin',
    menuTag: 'Tài khoản',
    presetLabel: 'Chọn tài khoản có sẵn',
    title: 'Khóa tài khoản & vô hiệu hóa phiên đăng nhập tức thì (studentLock)',
    description: 'Admin gọi studentLock trên tài khoản đang mở phiên và kiểm tra phiên cũ bị từ chối 401 ngay lập tức.',
    roles: ['Admin', 'Học sinh'],
    inputFields: [
      { key: 'userId', label: 'Mã tài khoản HS', type: 'text', defaultValue: 'hs01', hint: "Thử 'hs02', 'hs10' hoặc 'hs-ao' (404)" },
      {
        key: 'locked',
        label: 'Trạng thái khóa',
        type: 'select',
        defaultValue: 'true',
        options: [
          { value: 'true', label: 'true — Khóa tài khoản' },
          { value: 'false', label: 'false — Không khóa / Mở khóa' },
        ],
      },
      {
        key: 'openExistingSession',
        label: 'Mở phiên đang hoạt động trước khi khóa',
        type: 'select',
        defaultValue: 'yes',
        options: YES_NO_OPTIONS,
        hint: 'Chọn Có để kiểm tra phiên đang mở bị đá văng (401)',
      },
    ],
    expectedFields: [
      httpField('200'),
      { key: 'expectedUserId', label: 'Mã tài khoản HS kỳ vọng', type: 'text', defaultValue: 'hs01' },
      {
        key: 'expectedLocked',
        label: 'Trạng thái khóa kỳ vọng',
        type: 'select',
        defaultValue: 'true',
        options: [
          { value: 'true', label: 'true — Đã khóa' },
          { value: 'false', label: 'false — Đang mở' },
        ],
      },
      { key: 'expectedSessionRevoked', label: 'Phiên cũ bị đá văng (401)', type: 'select', defaultValue: 'yes', options: YES_NO_OPTIONS },
    ],
    expectedPresets: [
      preset('preset-1', 'hs01 (12A1) · Khóa & đá phiên 401', '200', { expectedUserId: 'hs01', expectedLocked: 'true', expectedSessionRevoked: 'yes' }),
      preset('preset-2', 'hs02 (12A1) · Khóa & đá phiên 401', '200', { expectedUserId: 'hs02', expectedLocked: 'true', expectedSessionRevoked: 'yes' }),
      preset('preset-3', 'hs01 · Không khóa (phiên vẫn sống)', '200', { expectedUserId: 'hs01', expectedLocked: 'false', expectedSessionRevoked: 'no' }),
      preset('preset-4', 'hs-ao · Không tồn tại (HTTP 404)', '404', { expectedUserId: 'hs-ao', expectedLocked: 'true', expectedSessionRevoked: 'no' }),
    ],
    async run(inputValues, expectedValues) {
      const v = mergeInputValues(this, inputValues);
      const exp = mergeExpectedValues(this, expectedValues);
      return evaluateScenario(this, exp, (step, actual) =>
        withApp(async (env) => {
          const admin = await env.login('qtv-demo');
          let hsCookie = '';
          if (v.openExistingSession === 'yes') {
            await step(`Mở phiên đăng nhập hiện hành cho "${v.userId}"`, async () => {
              const r = await env.request('login', { username: v.userId, password: DEMO_PASSWORD });
              if (r.status === 200) {
                hsCookie = r.cookie;
                return `Phiên ${v.userId} đang mở (HTTP 200)`;
              }
              return `Tài khoản "${v.userId}" chưa đăng nhập được (HTTP ${r.status})`;
            });
          }
          await step(`Admin gọi studentLock(userId="${v.userId}", locked=${v.locked})`, async () => {
            await apiCall(env, admin, 'studentLock', { userId: v.userId, locked: v.locked === 'true' }, 'studentLock');
            actual.expectedUserId = v.userId;
            actual.expectedLocked = v.locked;
            return `Cập nhật locked=${v.locked} cho ${v.userId} thành công`;
          });
          await step('Kiểm tra phiên cũ gọi lại me', async () => {
            const meRes = await env.request('me', {}, hsCookie);
            actual.expectedSessionRevoked = meRes.status === 401 ? 'yes' : 'no';
            return `Phiên cũ trả HTTP ${meRes.status} (đá phiên=${actual.expectedSessionRevoked})`;
          });
        })
      );
    },
  },
  {
    id: 'ADM-06',
    groupId: 'admin',
    menuTag: 'Lớp học & Phân công',
    presetLabel: 'Chọn lớp học có sẵn',
    title: 'Tạo lớp khối 10–12 & Phân công GV phụ trách (classSave, classOwner)',
    description: 'Tạo lớp mới, nhận diện tự động khối lớp (10/11/12) và phân công giáo viên phụ trách lớp.',
    roles: ['Admin'],
    inputFields: [
      { key: 'className', label: 'Tên lớp mới', type: 'text', defaultValue: '12A9', hint: "Đổi '10A9', '11A9' hoặc '12A1' (trùng 409)" },
      {
        key: 'grade',
        label: 'Khối lớp (10/11/12)',
        type: 'select',
        defaultValue: '12',
        options: [
          { value: '10', label: 'Khối 10' },
          { value: '11', label: 'Khối 11' },
          { value: '12', label: 'Khối 12' },
        ],
        hint: 'Backend tự nhận diện khối từ tiền tố tên lớp (10/11/12)',
      },
      { key: 'ownerId', label: 'Mã GV phụ trách', type: 'text', defaultValue: 'gv-demo', hint: "Đổi 'gv-hai' hoặc 'gv-ao' (400)" },
    ],
    expectedFields: [
      httpField('200'),
      { key: 'expectedClassName', label: 'Tên lớp kỳ vọng', type: 'text', defaultValue: '12A9' },
      {
        key: 'expectedGrade',
        label: 'Khối lớp tự động nhận diện',
        type: 'select',
        defaultValue: '12',
        options: [
          { value: '10', label: 'Khối 10' },
          { value: '11', label: 'Khối 11' },
          { value: '12', label: 'Khối 12' },
        ],
      },
      { key: 'expectedOwnerId', label: 'Mã GV phụ trách kỳ vọng', type: 'text', defaultValue: 'gv-demo' },
    ],
    expectedPresets: [
      preset('preset-1', '12A9 (Khối 12 · gv-demo · Tạo mới 200)', '200', { expectedClassName: '12A9', expectedGrade: '12', expectedOwnerId: 'gv-demo' }),
      preset('preset-2', '11A9 (Khối 11 · gv-hai · Tạo mới 200)', '200', { expectedClassName: '11A9', expectedGrade: '11', expectedOwnerId: 'gv-hai' }),
      preset('preset-3', '10A9 (Khối 10 · gv-demo · Tạo mới 200)', '200', { expectedClassName: '10A9', expectedGrade: '10', expectedOwnerId: 'gv-demo' }),
      preset('preset-4', '12A1 (c12 · Đã tồn tại · 409)', '409', { expectedClassName: '12A1', expectedGrade: '12', expectedOwnerId: 'gv-demo' }),
    ],
    async run(inputValues, expectedValues) {
      const v = mergeInputValues(this, inputValues);
      const exp = mergeExpectedValues(this, expectedValues);
      return evaluateScenario(this, exp, (step, actual) =>
        withApp(async (env) => {
          const admin = await env.login('qtv-demo');
          let cls;
          await step(`Tạo lớp "${v.className}" (classSave)`, async () => {
            const res = await apiCall(env, admin, 'classSave', { name: v.className }, 'classSave');
            cls = res.class;
            actual.expectedClassName = cls.name;
            actual.expectedGrade = G.gradeOf(cls.name) ? String(G.gradeOf(cls.name)) : '(Không xác định khối)';
            return `Tạo lớp ${cls.name} (khối ${actual.expectedGrade}, version=${cls.version})`;
          });
          await step(`Phân công GV "${v.ownerId}" (classOwner)`, async () => {
            const res = await apiCall(env, admin, 'classOwner', { classId: cls.id, ownerId: v.ownerId, version: cls.version }, 'classOwner');
            actual.expectedOwnerId = res.class.ownerId || '(Chưa phân công GV)';
            return `Gán thành công ownerId=${res.class.ownerId}`;
          });
        })
      );
    },
  },
  {
    id: 'ADM-07',
    groupId: 'admin',
    menuTag: 'Phân công & Cài đặt/Đăng xuất',
    presetLabel: 'Chọn lớp học có sẵn',
    title: 'Chuyển lớp HS bảo toàn lịch sử, đổi mật khẩu & đăng xuất (studentMove, changePassword, logout)',
    description: 'Chuyển lớp học sinh giữ nguyên lịch sử bài luyện cũ, Admin đổi mật khẩu cá nhân và đăng xuất hủy phiên.',
    roles: ['Admin', 'Học sinh'],
    inputFields: [
      { key: 'userId', label: 'Mã HS cần chuyển lớp', type: 'text', defaultValue: 'hs01', hint: "Đổi 'hs-ao' để test 404" },
      { key: 'targetClassId', label: 'Mã lớp đích', type: 'text', defaultValue: 'c10', hint: "Thử 'c11' (11A1) hoặc 'lop-ao' (403)" },
      { key: 'newAdminPassword', label: 'Mật khẩu mới của Admin', type: 'text', defaultValue: 'Admin-Moi-2026!', hint: 'Nhập < 10 ký tự để test 400' },
    ],
    expectedFields: [
      httpField('200'),
      { key: 'expectedUserId', label: 'Mã HS chuyển lớp kỳ vọng', type: 'text', defaultValue: 'hs01' },
      { key: 'expectedTargetClassName', label: 'Tên lớp đích kỳ vọng', type: 'text', defaultValue: '10A1' },
      { key: 'expectedHistoryPreserved', label: 'Bảo toàn lịch sử lớp cũ', type: 'select', defaultValue: 'yes', options: YES_NO_OPTIONS },
    ],
    expectedPresets: [
      preset('preset-1', '10A1 (c10) · Chuyển hs01 thành công (200)', '200', { expectedUserId: 'hs01', expectedTargetClassName: '10A1', expectedHistoryPreserved: 'yes' }),
      preset('preset-2', '11A1 (c11) · Chuyển hs01 thành công (200)', '200', { expectedUserId: 'hs01', expectedTargetClassName: '11A1', expectedHistoryPreserved: 'yes' }),
      preset('preset-3', 'Lớp đích không tồn tại (HTTP 403)', '403', { expectedUserId: 'hs01', expectedTargetClassName: 'lop-ao', expectedHistoryPreserved: 'yes' }),
    ],
    async run(inputValues, expectedValues) {
      const v = mergeInputValues(this, inputValues);
      const exp = mergeExpectedValues(this, expectedValues);
      return evaluateScenario(this, exp, (step, actual) =>
        withApp(async (env) => {
          const admin = await env.login('qtv-demo');
          let oldAttemptId = null;
          await step(`Tạo bài luyện lớp cũ và chuyển "${v.userId}" sang "${v.targetClassId}"`, async () => {
            const lr = await env.request('login', { username: v.userId, password: DEMO_PASSWORD });
            if (lr.status === 200) {
              const s = await apiCall(env, lr.cookie, 'startPractice', { grade: 12, lessonId: 1 });
              await apiCall(env, lr.cookie, 'submitPractice', { attemptId: s.attemptId });
              oldAttemptId = s.attemptId;
            }
            await apiCall(env, admin, 'studentMove', { userId: v.userId, classId: v.targetClassId }, 'studentMove');
            const freshHs = await env.login(v.userId, DEMO_PASSWORD);
            const me = await apiCall(env, freshHs, 'me');
            const attempts = await env.db('list', 'attempts', v.userId);
            actual.expectedUserId = me.user.id;
            actual.expectedTargetClassName = me.user.className;
            actual.expectedHistoryPreserved = !oldAttemptId || attempts.some((a) => a.id === oldAttemptId) ? 'yes' : 'no';
            return `Chuyển sang ${me.user.className} • bảo toàn lịch sử=${actual.expectedHistoryPreserved}`;
          });
          await step('Admin đổi mật khẩu (changePassword) & đăng xuất (logout)', async () => {
            await apiCall(env, admin, 'changePassword', { oldPassword: DEMO_PASSWORD, password: v.newAdminPassword }, 'changePassword');
            assert.equal((await env.request('me', {}, admin)).status, 401);
            const freshAdmin = await env.login('qtv-demo', v.newAdminPassword);
            await apiCall(env, freshAdmin, 'logout', {}, 'logout');
            assert.equal((await env.request('me', {}, freshAdmin)).status, 401);
            return 'Đổi MK & Đăng xuất thu hồi phiên hoàn tất';
          });
        })
      );
    },
  },

  // ==================== 2. NHÓM GIÁO VIÊN (8 KỊCH BẢN — ĐỦ 8 MỤC MENU GV) ====================
  {
    id: 'TCH-01',
    groupId: 'teacher',
    menuTag: 'Đăng nhập & Phiên',
    presetLabel: 'Chọn tài khoản có sẵn',
    title: 'Đăng nhập Giáo viên & kiểm tra phiên (login, me)',
    description: 'Đăng nhập hệ thống bằng tài khoản Giáo viên qua POST /api (login) và xác thực phiên hiện hành (me).',
    roles: ['Giáo viên'],
    inputFields: [
      { key: 'username', label: 'Tên đăng nhập', type: 'text', defaultValue: 'gv-demo', hint: "Thử 'gv-hai', 'sai-user' (401) hoặc thêm tài khoản ảo ở cột phải" },
      { key: 'password', label: 'Mật khẩu', type: 'text', defaultValue: DEMO_PASSWORD, hint: "Đổi sang 'sai-mat-khau' để test 401" },
    ],
    expectedFields: [
      httpField('200'),
      { key: 'expectedUsername', label: 'Tên đăng nhập kỳ vọng', type: 'text', defaultValue: 'gv-demo' },
      { key: 'expectedPassword', label: 'Mật khẩu kỳ vọng', type: 'text', defaultValue: DEMO_PASSWORD },
    ],
    expectedPresets: [
      preset('preset-1', 'gv-demo · Nguyễn Minh Anh (Giáo viên)', '200', { expectedUsername: 'gv-demo', expectedPassword: DEMO_PASSWORD }),
      preset('preset-2', 'gv-hai · Trần Hải (Giáo viên)', '200', { expectedUsername: 'gv-hai', expectedPassword: DEMO_PASSWORD }),
      preset('preset-3', 'Sai mật khẩu (bị chặn 401)', '401', { expectedUsername: 'gv-demo', expectedPassword: 'sai-mat-khau' }),
    ],
    async run(inputValues, expectedValues) {
      const v = mergeInputValues(this, inputValues);
      const exp = mergeExpectedValues(this, expectedValues);
      return evaluateScenario(this, exp, (step, actual) =>
        withApp(async (env) => {
          let cookie = '';
          await step(`Gọi login(username="${v.username}")`, async () => {
            const res = await env.request('login', { username: v.username, password: v.password });
            actual.expectedHttpStatus = String(res.status);
            if (res.status !== 200) {
              throw apiError(`Đăng nhập thất bại: ${res.body?.error || 'Sai thông tin'}`, res.status);
            }
            assert.ok(res.cookie && res.cookie.startsWith('ict12='), 'Không nhận được cookie phiên');
            actual.expectedUsername = res.body.user.id;
            actual.expectedPassword = v.password;
            cookie = res.cookie;
            return `HTTP 200 • user=${res.body.user.id} (${res.body.user.name})`;
          });
          await step('Gọi me xác thực lại phiên Giáo viên đang mở', async () => {
            const me = await apiCall(env, cookie, 'me', {}, 'me');
            assert.equal(me.user.id, v.username.trim().toLowerCase());
            return `me hợp lệ (${me.user.name})`;
          });
        })
      );
    },
  },
  {
    id: 'TCH-02',
    groupId: 'teacher',
    menuTag: 'Tổng quan & Lớp phụ trách',
    presetLabel: 'Chọn lớp học có sẵn',
    title: 'Tổng quan GV & Số lớp phụ trách (getTeacherOverview)',
    description: 'Điều chỉnh số lớp phụ trách trong sandbox, gọi getTeacherOverview và kiểm tra quyền truy cập sĩ số lớp được chọn.',
    roles: ['Giáo viên'],
    inputFields: [
      { key: 'teacherId', label: 'Tài khoản GV', type: 'text', defaultValue: 'gv-demo', hint: 'gv-demo mặc định phụ trách c10, c12 (2 lớp); gv-hai phụ trách c11 (1 lớp)' },
      { key: 'classCount', label: 'Số lớp phụ trách (điều chỉnh trong sandbox)', type: 'number', defaultValue: 2, hint: 'Chỉnh thành 3 hoặc 1 để sandbox tự gán thêm/bớt lớp phụ trách trước khi test' },
      { key: 'checkClassId', label: 'Mã lớp kiểm tra quyền xem', type: 'text', defaultValue: 'c12', hint: "Đổi 'c11' để test chặn 403" },
    ],
    expectedFields: [
      httpField('200'),
      { key: 'expectedTeacherId', label: 'Tài khoản GV kỳ vọng', type: 'text', defaultValue: 'gv-demo' },
      { key: 'expectedClassCount', label: 'Số lớp phụ trách kỳ vọng', type: 'number', defaultValue: 2 },
      { key: 'expectedClassId', label: 'Mã lớp kiểm tra kỳ vọng', type: 'text', defaultValue: 'c12' },
    ],
    expectedPresets: [
      preset('preset-1', '12A1 (c12 · gv-demo · 2 lớp)', '200', { expectedTeacherId: 'gv-demo', expectedClassCount: 2, expectedClassId: 'c12' }),
      preset('preset-2', '10A1 (c10 · gv-demo · 2 lớp)', '200', { expectedTeacherId: 'gv-demo', expectedClassCount: 2, expectedClassId: 'c10' }),
      preset('preset-3', '11A1 (c11 · gv-hai · 1 lớp)', '200', { expectedTeacherId: 'gv-hai', expectedClassCount: 1, expectedClassId: 'c11' }),
      preset('preset-4', '11A1 (c11 · gv-demo không phụ trách · 403)', '403', { expectedTeacherId: 'gv-demo', expectedClassCount: 2, expectedClassId: 'c11' }),
    ],
    async run(inputValues, expectedValues) {
      const v = mergeInputValues(this, inputValues);
      const exp = mergeExpectedValues(this, expectedValues);
      return evaluateScenario(this, exp, (step, actual) =>
        withApp(async (env) => {
          const targetCount = Number(v.classCount);
          if (!Number.isInteger(targetCount) || targetCount < 0) {
            throw apiError('Số lớp phụ trách phải là số nguyên không âm.', 400);
          }

          const allUsers = await env.db('list', 'users');
          const teacherDoc = allUsers.find((u) => u.id === v.teacherId.trim().toLowerCase());
          const allClasses = (await env.db('list', 'classes')).filter((c) => !c.disabled);
          const owned = allClasses.filter((c) => c.ownerId === (teacherDoc ? teacherDoc.id : v.teacherId));

          if (teacherDoc && teacherDoc.role === 'teacher' && owned.length !== targetCount) {
            await step(`Điều chỉnh sandbox: gán đúng ${targetCount} lớp phụ trách cho "${teacherDoc.id}" (hiện có ${owned.length})`, async () => {
              const admin = await env.login('qtv-demo');
              if (targetCount > owned.length) {
                const need = targetCount - owned.length;
                const existingNames = new Set(allClasses.map((c) => c.name.toLowerCase()));
                let createdNames = [];
                let seq = 9;
                for (let i = 0; i < need; i++) {
                  let cname = `12A${seq}`;
                  while (existingNames.has(cname.toLowerCase())) {
                    seq += 1;
                    cname = `12A${seq}`;
                  }
                  existingNames.add(cname.toLowerCase());
                  const saved = await apiCall(env, admin, 'classSave', { name: cname }, 'classSave');
                  await apiCall(env, admin, 'classOwner', { classId: saved.class.id, ownerId: teacherDoc.id, version: saved.class.version }, 'classOwner');
                  createdNames.push(cname);
                }
                return `Đã tạo & gán thêm ${need} lớp (${createdNames.join(', ')}) cho ${teacherDoc.id}`;
              }
              const removeCount = owned.length - targetCount;
              const fallbackTeacher = teacherDoc.id === 'gv-demo' ? 'gv-hai' : 'gv-demo';
              const sorted = [...owned].sort((a, b) => (a.id === v.checkClassId ? 1 : 0) - (b.id === v.checkClassId ? 1 : 0));
              const movedNames = [];
              for (let i = 0; i < removeCount; i++) {
                const cls = sorted[i];
                await apiCall(env, admin, 'classOwner', { classId: cls.id, ownerId: fallbackTeacher, version: cls._version }, 'classOwner');
                movedNames.push(cls.name);
              }
              return `Đã chuyển bớt ${removeCount} lớp (${movedNames.join(', ')}) sang ${fallbackTeacher}`;
            });
          }

          let gv = '';
          await step(`Đăng nhập GV "${v.teacherId}" và gọi getTeacherOverview`, async () => {
            const r = await env.request('login', { username: v.teacherId, password: DEMO_PASSWORD });
            if (r.status !== 200) throw apiError(`Đăng nhập thất bại: ${r.body?.error}`, r.status);
            gv = r.cookie;
            actual.expectedTeacherId = r.body.user.id;
            const ov = await apiCall(env, gv, 'getTeacherOverview', {}, 'getTeacherOverview');
            actual.expectedClassCount = ov.classes.length;
            return `${ov.classes.length} lớp: [${ov.classes.map((c) => c.id).join(', ')}]`;
          });
          await step(`Kiểm tra quyền xem sĩ số lớp "${v.checkClassId}" (listClassStudents)`, async () => {
            const res = await apiCall(env, gv, 'listClassStudents', { classId: v.checkClassId }, 'listClassStudents');
            actual.expectedClassId = v.checkClassId;
            return `Lớp ${v.checkClassId} hợp lệ (${res.students.length} HS)`;
          });
        })
      );
    },
  },
  {
    id: 'TCH-03',
    groupId: 'teacher',
    menuTag: 'Lớp phụ trách',
    presetLabel: 'Chọn lớp học có sẵn',
    title: 'Theo dõi tiến độ học tập & đánh giá từng HS (getClassLearningProgress, getStudentLearningAssessment)',
    description: 'HS đọc 1 bài và hoàn thành 1 lượt luyện; GV xem thống kê tiến độ lớp và hồ sơ năng lực của HS đó.',
    roles: ['Giáo viên', 'Học sinh'],
    inputFields: [
      { key: 'classId', label: 'Mã lớp phụ trách', type: 'text', defaultValue: 'c12', hint: "Đổi 'c11' để test 403" },
      { key: 'studentId', label: 'Mã học sinh cần đánh giá', type: 'text', defaultValue: 'hs01', hint: "Đổi 'hs02' (chưa luyện) hoặc 'hs10' (ngoài lớp 403)" },
      { key: 'readLessonsCount', label: 'Số bài HS đọc trong sandbox', type: 'number', defaultValue: 1, hint: 'Chỉnh 0, 1, 2... để sandbox cho HS đọc đúng số bài này trước khi GV kiểm tra' },
      { key: 'completedAttemptsCount', label: 'Số lượt luyện HS nộp trong sandbox', type: 'number', defaultValue: 1, hint: 'Chỉnh 0, 1, 2... để sandbox cho HS nộp đúng số lượt luyện này' },
    ],
    expectedFields: [
      httpField('200'),
      { key: 'expectedClassId', label: 'Mã lớp kỳ vọng', type: 'text', defaultValue: 'c12' },
      { key: 'expectedStudentId', label: 'Mã học sinh kỳ vọng', type: 'text', defaultValue: 'hs01' },
      { key: 'expectedReadLessons', label: 'Số bài đã đọc kỳ vọng', type: 'number', defaultValue: 1 },
      { key: 'expectedCompletedAttempts', label: 'Số lượt luyện hoàn thành kỳ vọng', type: 'number', defaultValue: 1 },
    ],
    expectedPresets: [
      preset('preset-1', '12A1 (c12) · hs01 đã đọc 1 bài & nộp 1 lượt', '200', { expectedClassId: 'c12', expectedStudentId: 'hs01', expectedReadLessons: 1, expectedCompletedAttempts: 1 }),
      preset('preset-2', '12A1 (c12) · hs02 chưa đọc & chưa luyện', '200', { expectedClassId: 'c12', expectedStudentId: 'hs02', expectedReadLessons: 0, expectedCompletedAttempts: 0 }),
      preset('preset-3', '10A1 (c10) · hs10 trong lớp 10A1 (0 bài)', '200', { expectedClassId: 'c10', expectedStudentId: 'hs10', expectedReadLessons: 0, expectedCompletedAttempts: 0 }),
      preset('preset-4', '11A1 (c11) · Lớp ngoài phụ trách (HTTP 403)', '403', { expectedClassId: 'c11', expectedStudentId: 'hs11', expectedReadLessons: 0, expectedCompletedAttempts: 0 }),
    ],
    async run(inputValues, expectedValues) {
      const v = mergeInputValues(this, inputValues);
      const exp = mergeExpectedValues(this, expectedValues);
      return evaluateScenario(this, exp, (step, actual) =>
        withApp(async (env) => {
          const gv = await env.login('gv-demo');
          const readCount = Math.max(0, Math.min(10, Number(v.readLessonsCount) || 0));
          const attemptCount = Math.max(0, Math.min(5, Number(v.completedAttemptsCount) || 0));
          if (readCount > 0 || attemptCount > 0) {
            await step(`HS "${v.studentId}" đọc ${readCount} bài & nộp ${attemptCount} lượt luyện trong sandbox`, async () => {
              const lr = await env.request('login', { username: v.studentId, password: DEMO_PASSWORD });
              if (lr.status !== 200) return `Bỏ qua mô phỏng (HS ${v.studentId} chưa đăng nhập được)`;
              const hsCookie = lr.cookie;
              const grade = G.gradeOf(lr.body.user.className) || 12;
              const lessons = G.lessonsFor(grade);
              for (let i = 0; i < Math.min(readCount, lessons.length); i++) {
                await apiCall(env, hsCookie, 'markLessonRead', { grade, lessonId: lessons[i].id });
              }
              for (let i = 0; i < attemptCount; i++) {
                const p = await apiCall(env, hsCookie, 'startPractice', { grade, lessonId: lessons[0].id });
                await apiCall(env, hsCookie, 'submitPractice', { attemptId: p.attemptId });
              }
              return `${v.studentId} đã đọc ${readCount} bài & nộp ${attemptCount} lượt luyện`;
            });
          }
          await step(`GV gọi getClassLearningProgress("${v.classId}") & getStudentLearningAssessment("${v.studentId}")`, async () => {
            await apiCall(env, gv, 'getClassLearningProgress', { classId: v.classId }, 'getClassLearningProgress');
            const assess = await apiCall(env, gv, 'getStudentLearningAssessment', { classId: v.classId, userId: v.studentId }, 'getStudentLearningAssessment');
            actual.expectedClassId = v.classId;
            actual.expectedStudentId = v.studentId;
            actual.expectedReadLessons = assess.completedLessons.length;
            actual.expectedCompletedAttempts = assess.history.length;
            return `Lớp ${v.classId} • ${v.studentId}: Đã đọc=${assess.completedLessons.length}, Lượt nộp=${assess.history.length}`;
          });
        })
      );
    },
  },
  {
    id: 'TCH-04',
    groupId: 'teacher',
    menuTag: 'Học liệu',
    presetLabel: 'Chọn bài học / học liệu có sẵn',
    title: 'Tạo, cập nhật & giao học liệu gắn bài học đúng phạm vi lớp (materialSave)',
    description: 'GV tạo học liệu cho bài học, cập nhật phiên bản mới và kiểm tra hiển thị với HS trong lớp.',
    roles: ['Giáo viên', 'Học sinh'],
    inputFields: [
      { key: 'classId', label: 'Mã lớp', type: 'text', defaultValue: 'c12', hint: "Đổi 'c11' để test 403" },
      { key: 'lessonId', label: 'Mã bài học', type: 'number', defaultValue: 1, hint: 'Lớp 12: bài 1 | Lớp 10: bài 1026 | Nhập 999 để test 404' },
      { key: 'title', label: 'Tiêu đề học liệu', type: 'text', defaultValue: 'Tài liệu ôn tập Bài 1', hint: 'Để trống để test 400' },
      { key: 'url', label: 'Liên kết đính kèm', type: 'text', defaultValue: 'https://example.edu.vn/bai1', hint: "Nhập 'javascript:alert(1)' để test 400" },
    ],
    expectedFields: [
      httpField('200'),
      { key: 'expectedClassId', label: 'Mã lớp kỳ vọng', type: 'text', defaultValue: 'c12' },
      { key: 'expectedLessonId', label: 'Mã bài học kỳ vọng', type: 'number', defaultValue: 1 },
      { key: 'expectedTitle', label: 'Tiêu đề học liệu kỳ vọng', type: 'text', defaultValue: 'Tài liệu ôn tập Bài 1' },
      { key: 'expectedUrl', label: 'Liên kết đính kèm kỳ vọng', type: 'text', defaultValue: 'https://example.edu.vn/bai1' },
    ],
    expectedPresets: [
      preset('preset-1', '12A1 · Bài 1 · Tài liệu ôn tập Bài 1 (200)', '200', { expectedClassId: 'c12', expectedLessonId: 1, expectedTitle: 'Tài liệu ôn tập Bài 1', expectedUrl: 'https://example.edu.vn/bai1' }),
      preset('preset-2', '10A1 · Bài 1026 · Hàm trong Python (200)', '200', { expectedClassId: 'c10', expectedLessonId: 1026, expectedTitle: 'Ví dụ hàm Python', expectedUrl: 'https://example.edu.vn/bai1' }),
      preset('preset-3', '11A1 (c11) · Lớp không phụ trách (403)', '403', { expectedClassId: 'c11', expectedLessonId: 1114, expectedTitle: 'Tài liệu ôn tập Bài 1', expectedUrl: 'https://example.edu.vn/bai1' }),
    ],
    async run(inputValues, expectedValues) {
      const v = mergeInputValues(this, inputValues);
      const exp = mergeExpectedValues(this, expectedValues);
      return evaluateScenario(this, exp, (step, actual) =>
        withApp(async (env) => {
          const gv = await env.login('gv-demo');
          let mat;
          await step(`Tạo và cập nhật học liệu lớp "${v.classId}", bài ${v.lessonId}`, async () => {
            const r1 = await apiCall(env, gv, 'materialSave', {
              classId: v.classId, lessonId: Number(v.lessonId), title: v.title, body: 'Bản 1', url: v.url,
            }, 'materialSave (tạo)');
            const r2 = await apiCall(env, gv, 'materialSave', {
              id: r1.material.id, version: r1.material.version, classId: v.classId,
              lessonId: Number(v.lessonId), title: v.title, body: 'Bản 2 cập nhật', url: v.url,
            }, 'materialSave (sửa)');
            mat = r2.material;
            actual.expectedClassId = mat.classId;
            actual.expectedLessonId = mat.lessonId;
            actual.expectedTitle = mat.title;
            actual.expectedUrl = mat.links?.[0]?.url || '(Không có liên kết)';
            return `Lưu thành công id=${mat.id}, version=${mat.version}, bài=${mat.lessonId}`;
          });
          await step(`Kiểm tra học liệu xuất hiện trong listMaterials(${v.classId})`, async () => {
            const list = await apiCall(env, gv, 'listMaterials', { classId: v.classId });
            assert.ok(list.materials.some((m) => m.id === mat.id));
            return `Đã hiển thị trong danh sách lớp ${v.classId}`;
          });
        })
      );
    },
  },
  {
    id: 'TCH-05',
    groupId: 'teacher',
    menuTag: 'Đề kiểm tra',
    presetLabel: 'Chọn đề thi / phòng thi có sẵn',
    title: 'Tạo đề hỗn hợp (MCQ + TF) & phát hành đề (saveExam, publishExam)',
    description: 'Soạn đề gồm 2 câu MCQ (tổng mcqScore) + 1 câu Đúng/Sai (4đ) và phát hành đề kiểm tra chính thức.',
    roles: ['Giáo viên'],
    inputFields: [
      { key: 'title', label: 'Tên đề kiểm tra', type: 'text', defaultValue: 'Đề kiểm tra 15 phút', hint: 'Để trống để test 400' },
      { key: 'grade', label: 'Khối lớp (10 / 11 / 12)', type: 'number', defaultValue: 12, hint: 'Nhập 9 để test 400' },
      { key: 'mcqScore', label: 'Tổng điểm phần MCQ (TF cố định 4đ)', type: 'number', defaultValue: 6, hint: 'Nhập -2 hoặc 5 (tổng ≠ 10đ) để test 400' },
    ],
    expectedFields: [
      httpField('200'),
      { key: 'expectedTitle', label: 'Tên đề kiểm tra kỳ vọng', type: 'text', defaultValue: 'Đề kiểm tra 15 phút' },
      { key: 'expectedGrade', label: 'Khối lớp kỳ vọng', type: 'number', defaultValue: 12 },
      { key: 'expectedTotalScore', label: 'Tổng điểm đề kỳ vọng', type: 'number', defaultValue: 10 },
    ],
    expectedPresets: [
      preset('preset-1', 'Đề 15 phút Khối 12 · 10đ (Phát hành 200)', '200', { expectedTitle: 'Đề kiểm tra 15 phút', expectedGrade: 12, expectedTotalScore: 10 }),
      preset('preset-2', 'Đề Giữa kỳ Khối 11 · 10đ (Phát hành 200)', '200', { expectedTitle: 'Đề kiểm tra Giữa kỳ 11', expectedGrade: 11, expectedTotalScore: 10 }),
      preset('preset-3', 'Đề sai tổng điểm / điểm âm (HTTP 400)', '400', { expectedTitle: 'Đề kiểm tra 15 phút', expectedGrade: 12, expectedTotalScore: 9 }),
    ],
    async run(inputValues, expectedValues) {
      const v = mergeInputValues(this, inputValues);
      const exp = mergeExpectedValues(this, expectedValues);
      return evaluateScenario(this, exp, (step, actual) =>
        withApp(async (env) => {
          const gv = await env.login('gv-demo');
          let exam;
          await step(`Gọi saveExam("${v.title}", khối ${v.grade}, MCQ=${v.mcqScore}đ + TF=4đ)`, async () => {
            const qs = makeMixedQuestions(Number(v.grade), Number(v.mcqScore));
            const res = await apiCall(env, gv, 'saveExam', { title: v.title, grade: Number(v.grade), kind: 'official', questions: qs }, 'saveExam');
            exam = res.exam;
            actual.expectedTitle = exam.title;
            actual.expectedGrade = exam.grade;
            actual.expectedTotalScore = exam.questions.reduce((s, q) => s + q.score, 0);
            return `Lưu nháp thành công (tổng ${actual.expectedTotalScore}đ)`;
          });
          await step('Gọi publishExam phát hành đề chính thức', async () => {
            const pub = await apiCall(env, gv, 'publishExam', { examId: exam.id, version: exam.version }, 'publishExam');
            assert.equal(pub.exam.status, 'published');
            return `Phát hành thành công (status=${pub.exam.status})`;
          });
        })
      );
    },
  },
  {
    id: 'TCH-06',
    groupId: 'teacher',
    menuTag: 'Đề kiểm tra',
    presetLabel: 'Chọn đề thi / phòng thi có sẵn',
    title: 'Xuất đề Word (.docx), nhập lại & bắt lỗi định dạng (exportExamWord, importExamWord)',
    description: 'Kiểm tra xuất file Word chuẩn (.docx) và phân tích lại bằng importExamWord cho cả case chuẩn lẫn case lỗi.',
    roles: ['Giáo viên'],
    inputFields: [
      {
        key: 'wordCase',
        label: 'Loại tệp Word đưa vào kiểm thử',
        type: 'select',
        defaultValue: 'valid',
        options: [
          { value: 'valid', label: 'File Word chuẩn xuất từ hệ thống' },
          { value: 'missing_answer', label: 'File thiếu đáp án đỏ (MISSING_ANSWER)' },
          { value: 'missing_competency', label: 'File thiếu nhãn năng lực (MISSING_COMPETENCY)' },
        ],
      },
      { key: 'extraInvalidQuestions', label: 'Số câu lỗi chèn thêm vào file Word', type: 'number', defaultValue: 0, hint: 'Nhập 0 với file chuẩn; nhập ≥ 1 để kiểm tra tăng số lỗi' },
    ],
    expectedFields: [
      httpField('200'),
      { key: 'expectedWordValid', label: 'Tệp Word hợp lệ kỳ vọng', type: 'select', defaultValue: 'yes', options: YES_NO_OPTIONS },
      { key: 'expectedErrorCount', label: 'Số lỗi định dạng kỳ vọng', type: 'number', defaultValue: 0 },
    ],
    expectedPresets: [
      preset('preset-1', 'Đề Word chuẩn hợp lệ (0 lỗi)', '200', { expectedWordValid: 'yes', expectedErrorCount: 0 }),
      preset('preset-2', 'Đề Word thiếu đáp án đỏ (1 lỗi)', '200', { expectedWordValid: 'no', expectedErrorCount: 1 }),
      preset('preset-3', 'Đề Word thiếu nhãn năng lực (2 lỗi)', '200', { expectedWordValid: 'no', expectedErrorCount: 2 }),
    ],
    async run(inputValues, expectedValues) {
      const v = mergeInputValues(this, inputValues);
      const exp = mergeExpectedValues(this, expectedValues);
      return evaluateScenario(this, exp, (step, actual) =>
        withApp(async (env) => {
          const gv = await env.login('gv-demo');
          let fileName = 'de-12.docx';
          let fileBase64 = '';
          await step(`Chuẩn bị tệp Word (${v.wordCase})`, async () => {
            const extraBad = Math.max(0, Math.min(5, Number(v.extraInvalidQuestions) || 0));
            const extraParagraphs = [];
            for (let i = 0; i < extraBad; i++) {
              extraParagraphs.push(
                `Câu ${i + 2}. (NB - NLa - 1đ)`,
                `Câu hỏi thiếu đáp án ${i + 1}?`,
                'A. Lựa chọn A', 'B. Lựa chọn B', 'C. Lựa chọn C', 'D. Lựa chọn D'
              );
            }
            if (v.wordCase === 'valid' && extraBad === 0) {
              const saved = await apiCall(env, gv, 'saveExam', {
                title: 'Đề Word 12', grade: 12, kind: 'official', questions: makeMixedQuestions(12, 6),
              });
              const expW = await apiCall(env, gv, 'exportExamWord', { examId: saved.exam.id }, 'exportExamWord');
              fileName = expW.filename;
              fileBase64 = expW.base64;
              return `Xuất file thật ${fileName}`;
            }
            if (v.wordCase === 'valid' && extraBad > 0) {
              fileName = 'them-cau-loi.docx';
              fileBase64 = buildDocx([
                'PHẦN I. TRẮC NGHIỆM', 'Câu 1. (NB - NLa - 6đ)', 'Thẻ tạo đoạn văn HTML?',
                { text: 'A. p', red: true }, 'B. h1', 'C. div', 'D. span',
                ...extraParagraphs,
                'PHẦN II. ĐÚNG/SAI', 'Câu 1. (4đ)', 'Nhận định:',
                'a) (NB - NLa) Ý a [Đ]', 'b) (TH - NLb) Ý b [S]', 'c) (TH - NLc) Ý c [Đ]', 'd) (VD - NLd) Ý d [S]',
              ]).toString('base64');
              return `Tạo file Word chèn thêm ${extraBad} câu thiếu đáp án`;
            }
            if (v.wordCase === 'missing_answer') {
              fileName = 'thieu-dap-an.docx';
              fileBase64 = buildDocx([
                'PHẦN I. TRẮC NGHIỆM', 'Câu 1. (NB - NLa - 6đ)', 'Thẻ tạo đoạn văn HTML?',
                'A. p', 'B. h1', 'C. div', 'D. span',
                ...extraParagraphs,
                'PHẦN II. ĐÚNG/SAI', 'Câu 1. (4đ)', 'Nhận định:',
                'a) (NB - NLa) Ý a [Đ]', 'b) (TH - NLb) Ý b [S]', 'c) (TH - NLc) Ý c [Đ]', 'd) (VD - NLd) Ý d [S]',
              ]).toString('base64');
              return 'Tạo file Word cố tình thiếu đáp án tô đỏ';
            }
            fileName = 'thieu-nang-luc.docx';
            fileBase64 = buildDocx([
              'PHẦN I. TRẮC NGHIỆM', 'Câu 1. (NB - XXX - 6đ)', 'Câu hỏi sai nhãn năng lực?',
              { text: 'A. Đúng', red: true }, 'B. Sai 1', 'C. Sai 2', 'D. Sai 3',
              ...extraParagraphs,
              'PHẦN II. ĐÚNG/SAI', 'Câu 1. (4đ)', 'Nhận định:',
              'a) (NB - XXX) Ý a thiếu NL [Đ]', 'b) (TH - NLb) Ý b [S]', 'c) (TH - NLc) Ý c [Đ]', 'd) (VD - NLd) Ý d [S]',
            ]).toString('base64');
            return 'Tạo file Word cố tình sai nhãn năng lực (XXX)';
          });
          await step(`Gọi importExamWord phân tích "${fileName}"`, async () => {
            const imp = await apiCall(env, gv, 'importExamWord', { fileName, fileBase64 }, 'importExamWord');
            actual.expectedWordValid = imp.valid ? 'yes' : 'no';
            actual.expectedErrorCount = imp.errors.length;
            return imp.valid
              ? `Hợp lệ (${imp.questions.length} câu, ${imp.totalScore}đ)`
              : `Không hợp lệ (${imp.errors.length} lỗi): ${imp.errors.map((e) => `Đoạn ${e.paragraph ?? '?'} [${e.code}]`).join(', ')}`;
          });
        })
      );
    },
  },
  {
    id: 'TCH-07',
    groupId: 'teacher',
    menuTag: 'Đề kiểm tra & Phòng kiểm tra',
    presetLabel: 'Chọn đề thi / phòng thi có sẵn',
    title: 'Chia sẻ đề, tạo phòng thi, mở chờ & duyệt thí sinh (shareExam, createExamRoom, openWaiting, approveStudent)',
    description: 'GV chia sẻ đề cho đồng nghiệp, tạo phòng thi, mở chờ, cho HS nhập mã và duyệt thí sinh vào phòng.',
    roles: ['Giáo viên', 'Học sinh'],
    inputFields: [
      { key: 'targetTeacherId', label: 'Đồng nghiệp nhận chia sẻ đề', type: 'text', defaultValue: 'gv-hai', hint: "Đổi 'gv-ao' để test 400" },
      { key: 'durationMinutes', label: 'Thời lượng phòng thi (phút)', type: 'number', defaultValue: 30, hint: 'Nhập <= 0 để test 400' },
      {
        key: 'approveStudent',
        label: 'Hành động duyệt thí sinh',
        type: 'select',
        defaultValue: 'approved',
        options: [
          { value: 'approved', label: 'approved — Duyệt thí sinh vào phòng' },
          { value: 'pending', label: 'pending — Để ở trạng thái chờ duyệt' },
        ],
      },
    ],
    expectedFields: [
      httpField('200'),
      { key: 'expectedTargetTeacherId', label: 'GV nhận chia sẻ kỳ vọng', type: 'text', defaultValue: 'gv-hai' },
      { key: 'expectedDurationMinutes', label: 'Thời lượng phòng kỳ vọng (phút)', type: 'number', defaultValue: 30 },
      {
        key: 'expectedStudentApproval',
        label: 'Trạng thái duyệt thí sinh kỳ vọng',
        type: 'select',
        defaultValue: 'approved',
        options: [
          { value: 'approved', label: 'approved (Đã duyệt)' },
          { value: 'pending', label: 'pending (Đang chờ)' },
        ],
      },
    ],
    expectedPresets: [
      preset('preset-1', 'Phòng 30 phút · Chia sẻ gv-hai & duyệt HS (200)', '200', { expectedTargetTeacherId: 'gv-hai', expectedDurationMinutes: 30, expectedStudentApproval: 'approved' }),
      preset('preset-2', 'Phòng 45 phút · Chia sẻ gv-hai & duyệt HS (200)', '200', { expectedTargetTeacherId: 'gv-hai', expectedDurationMinutes: 45, expectedStudentApproval: 'approved' }),
      preset('preset-3', 'GV nhận sai hoặc thời lượng ≤ 0 (HTTP 400)', '400', { expectedTargetTeacherId: 'gv-ao', expectedDurationMinutes: 0, expectedStudentApproval: 'pending' }),
    ],
    async run(inputValues, expectedValues) {
      const v = mergeInputValues(this, inputValues);
      const exp = mergeExpectedValues(this, expectedValues);
      return evaluateScenario(this, exp, (step, actual) =>
        withApp(async (env) => {
          const [gv, hs] = await Promise.all([env.login('gv-demo'), env.login('hs01')]);
          let exam;
          await step(`Phát hành và chia sẻ đề cho "${v.targetTeacherId}"`, async () => {
            const s = await apiCall(env, gv, 'saveExam', { title: 'Đề kiểm tra 12A1', grade: 12, kind: 'official', questions: makeMixedQuestions(12, 6) });
            const p = await apiCall(env, gv, 'publishExam', { examId: s.exam.id, version: s.exam.version });
            const sh = await apiCall(env, gv, 'shareExam', { examId: p.exam.id, teacherIds: [v.targetTeacherId] }, 'shareExam');
            exam = sh.exam;
            actual.expectedTargetTeacherId = exam.sharedTeacherIds[0] || '(Chưa chia sẻ)';
            return `Chia sẻ thành công tới ${actual.expectedTargetTeacherId}`;
          });
          await step(`Tạo phòng (${v.durationMinutes}p), mở chờ, HS nhập mã và GV duyệt`, async () => {
            const now = Date.now();
            const created = await apiCall(env, gv, 'createExamRoom', {
              examId: exam.id, classId: 'c12', waitingAt: now - 5000, startsAt: now - 1000, durationMinutes: Number(v.durationMinutes),
            }, 'createExamRoom');
            actual.expectedDurationMinutes = created.room.durationMinutes;
            await apiCall(env, gv, 'openWaiting', { roomId: created.room.id }, 'openWaiting');
            await apiCall(env, hs, 'joinExamRoom', { code: created.joinCode }, 'joinExamRoom');
            if (v.approveStudent === 'approved') {
              await apiCall(env, gv, 'approveStudent', { roomId: created.room.id, userId: 'hs01' }, 'approveStudent');
            }
            const mon = await apiCall(env, gv, 'getRoomMonitor', { roomId: created.room.id }, 'getRoomMonitor');
            actual.expectedStudentApproval = mon.students.find((s) => s.id === 'hs01')?.status || '(Chưa có trong phòng)';
            return `Phòng ${created.room.durationMinutes}p • hs01: ${actual.expectedStudentApproval}`;
          });
        })
      );
    },
  },
  {
    id: 'TCH-08',
    groupId: 'teacher',
    menuTag: 'Phòng kiểm tra, Báo cáo & Đăng xuất',
    presetLabel: 'Chọn đề thi / phòng thi có sẵn',
    title: 'Bù giờ, chuyển máy, công bố điểm, xuất Excel & đăng xuất',
    description: 'Thực hiện trọn luồng điều hành phòng thi: extendAttempt, transferSession, finishRoom, publishResults, exportExamReport và logout.',
    roles: ['Giáo viên', 'Học sinh'],
    inputFields: [
      { key: 'extendMinutes', label: 'Số phút bù giờ', type: 'number', defaultValue: 10, hint: 'Nhập <= 0 hoặc > 120 để test 400' },
      { key: 'transferReason', label: 'Lý do chuyển máy', type: 'text', defaultValue: 'Đổi sang máy dự phòng', hint: 'Để trống để test 400' },
      {
        key: 'publishAfterFinish',
        label: 'Trạng thái phòng sau kết thúc',
        type: 'select',
        defaultValue: 'published',
        options: [
          { value: 'published', label: 'published — Kết thúc & công bố điểm' },
          { value: 'finished', label: 'finished — Chỉ kết thúc, chưa công bố' },
        ],
      },
    ],
    expectedFields: [
      httpField('200'),
      { key: 'expectedExtendedMinutes', label: 'Số phút bù giờ kỳ vọng', type: 'number', defaultValue: 10 },
      {
        key: 'expectedRoomStatus',
        label: 'Trạng thái phòng sau công bố',
        type: 'select',
        defaultValue: 'published',
        options: [
          { value: 'published', label: 'published (Đã công bố)' },
          { value: 'finished', label: 'finished (Chưa công bố)' },
        ],
      },
      {
        key: 'expectedExportFormat',
        label: 'Định dạng file báo cáo xuất',
        type: 'select',
        defaultValue: 'xlsx',
        options: [
          { value: 'xlsx', label: 'XLSX hợp lệ (.xlsx)' },
          { value: 'invalid', label: 'Không hợp lệ' },
        ],
      },
    ],
    expectedPresets: [
      preset('preset-1', 'Bù 10 phút + Công bố + Xuất XLSX (200)', '200', { expectedExtendedMinutes: 10, expectedRoomStatus: 'published', expectedExportFormat: 'xlsx' }),
      preset('preset-2', 'Bù 15 phút + Công bố + Xuất XLSX (200)', '200', { expectedExtendedMinutes: 15, expectedRoomStatus: 'published', expectedExportFormat: 'xlsx' }),
      preset('preset-3', 'Số phút bù giờ ≤ 0 hoặc lý do trống (HTTP 400)', '400', { expectedExtendedMinutes: 0, expectedRoomStatus: 'finished', expectedExportFormat: 'invalid' }),
    ],
    async run(inputValues, expectedValues) {
      const v = mergeInputValues(this, inputValues);
      const exp = mergeExpectedValues(this, expectedValues);
      return evaluateScenario(this, exp, (step, actual) =>
        withApp(async (env) => {
          const [gv, hs] = await Promise.all([env.login('gv-demo'), env.login('hs01')]);
          let roomId, att;
          await step('Mở phòng thi và cho hs01 bắt đầu làm bài', async () => {
            const s = await apiCall(env, gv, 'saveExam', { title: 'Thi học kỳ 12A1', grade: 12, kind: 'official', questions: makeMixedQuestions(12, 6) });
            const p = await apiCall(env, gv, 'publishExam', { examId: s.exam.id, version: s.exam.version });
            const now = Date.now();
            const c = await apiCall(env, gv, 'createExamRoom', {
              examId: p.exam.id, classId: 'c12', waitingAt: now - 5000, startsAt: now - 1000, durationMinutes: 30,
            });
            roomId = c.room.id;
            await apiCall(env, gv, 'openWaiting', { roomId });
            await apiCall(env, hs, 'joinExamRoom', { code: c.joinCode });
            await apiCall(env, gv, 'approveStudent', { roomId, userId: 'hs01' });
            await apiCall(env, gv, 'startRoom', { roomId });
            att = await apiCall(env, hs, 'startExam', { roomId });
            return `HS đang thi trong phòng ${roomId}`;
          });
          await step(`Bù ${v.extendMinutes} phút và chuyển máy (lý do: "${v.transferReason}")`, async () => {
            const ext = await apiCall(env, gv, 'extendAttempt', { roomId, userId: 'hs01', minutes: Number(v.extendMinutes), reason: 'Hỗ trợ kỹ thuật' }, 'extendAttempt');
            actual.expectedExtendedMinutes = Math.round((ext.deadlineAt - att.deadlineAt) / 60000);
            await apiCall(env, gv, 'transferSession', { roomId, userId: 'hs01', reason: v.transferReason }, 'transferSession');
            const hsNew = await env.login('hs01');
            await apiCall(env, hsNew, 'resumeExam', { attemptId: att.attemptId });
            await apiCall(env, hsNew, 'submitExam', { attemptId: att.attemptId });
            return `Đã bù +${actual.expectedExtendedMinutes}p, chuyển máy và nộp bài thành công`;
          });
          await step('Kết thúc phòng, công bố điểm, xuất Excel (.xlsx) & đăng xuất GV', async () => {
            await apiCall(env, gv, 'finishRoom', { roomId, reason: 'Hết giờ' });
            if (v.publishAfterFinish === 'published') {
              await apiCall(env, gv, 'publishResults', { roomId });
            }
            const rep = await apiCall(env, gv, 'getExamReport', { roomId });
            actual.expectedRoomStatus = rep.report.room.status;
            const expX = await apiCall(env, gv, 'exportExamReport', { roomId });
            const buf = Buffer.from(expX.base64, 'base64');
            actual.expectedExportFormat = /\.xlsx$/i.test(expX.filename) && buf.subarray(0, 2).toString('utf8') === 'PK' ? 'xlsx' : 'invalid';
            await apiCall(env, gv, 'logout', {}, 'logout');
            assert.equal((await env.request('me', {}, gv)).status, 401);
            return `File ${expX.filename} (${buf.length} bytes), room=${actual.expectedRoomStatus}, đăng xuất OK`;
          });
        })
      );
    },
  },

  // ==================== 3. NHÓM HỌC SINH (8 KỊCH BẢN — ĐỦ 7 MỤC MENU HS) ====================
  {
    id: 'STD-01',
    groupId: 'student',
    menuTag: 'Đăng nhập & Phiên',
    presetLabel: 'Chọn tài khoản có sẵn',
    title: 'Đăng nhập Học sinh & kiểm tra phiên (login, me)',
    description: 'Đăng nhập hệ thống bằng tài khoản Học sinh qua POST /api (login) và xác thực phiên hiện hành (me).',
    roles: ['Học sinh'],
    inputFields: [
      { key: 'username', label: 'Tên đăng nhập', type: 'text', defaultValue: 'hs01', hint: "Thử 'hs02', 'hs10', 'sai-user' (401) hoặc thêm tài khoản ảo ở cột phải" },
      { key: 'password', label: 'Mật khẩu', type: 'text', defaultValue: DEMO_PASSWORD, hint: "Đổi sang 'sai-mat-khau' để test 401" },
    ],
    expectedFields: [
      httpField('200'),
      { key: 'expectedUsername', label: 'Tên đăng nhập kỳ vọng', type: 'text', defaultValue: 'hs01' },
      { key: 'expectedPassword', label: 'Mật khẩu kỳ vọng', type: 'text', defaultValue: DEMO_PASSWORD },
    ],
    expectedPresets: [
      preset('preset-1', 'hs01 · Lê An (12A1)', '200', { expectedUsername: 'hs01', expectedPassword: DEMO_PASSWORD }),
      preset('preset-2', 'hs02 · Ngô Bình (12A1)', '200', { expectedUsername: 'hs02', expectedPassword: DEMO_PASSWORD }),
      preset('preset-3', 'hs10 · Đỗ Linh (10A1)', '200', { expectedUsername: 'hs10', expectedPassword: DEMO_PASSWORD }),
      preset('preset-4', 'Sai mật khẩu (bị chặn 401)', '401', { expectedUsername: 'hs01', expectedPassword: 'sai-mat-khau' }),
    ],
    async run(inputValues, expectedValues) {
      const v = mergeInputValues(this, inputValues);
      const exp = mergeExpectedValues(this, expectedValues);
      return evaluateScenario(this, exp, (step, actual) =>
        withApp(async (env) => {
          let cookie = '';
          await step(`Gọi login(username="${v.username}")`, async () => {
            const res = await env.request('login', { username: v.username, password: v.password });
            actual.expectedHttpStatus = String(res.status);
            if (res.status !== 200) {
              throw apiError(`Đăng nhập thất bại: ${res.body?.error || 'Sai thông tin'}`, res.status);
            }
            assert.ok(res.cookie && res.cookie.startsWith('ict12='), 'Không nhận được cookie phiên');
            actual.expectedUsername = res.body.user.id;
            actual.expectedPassword = v.password;
            cookie = res.cookie;
            return `HTTP 200 • user=${res.body.user.id} (${res.body.user.name}, lớp ${res.body.user.className || 'chưa phân lớp'})`;
          });
          await step('Gọi me xác thực lại phiên Học sinh đang mở', async () => {
            const me = await apiCall(env, cookie, 'me', {}, 'me');
            assert.equal(me.user.id, v.username.trim().toLowerCase());
            return `me hợp lệ (${me.user.name})`;
          });
        })
      );
    },
  },
  {
    id: 'STD-02',
    groupId: 'student',
    menuTag: 'Trang chủ',
    presetLabel: 'Chọn bài học / học liệu có sẵn',
    title: 'Xem Trang chủ Học sinh (getStudentHome)',
    description: 'Tải API gộp Trang chủ HS: kiểm tra danh mục đúng khối lớp, số bài học và chặn truy cập chéo khối (403).',
    roles: ['Học sinh'],
    inputFields: [
      { key: 'studentId', label: 'Tài khoản Học sinh', type: 'text', defaultValue: 'hs01', hint: 'hs01: 12 (37 bài) | hs10: 10 (34 bài) | hs11: 11 (46 bài)' },
      { key: 'grade', label: 'Khối lớp truy cập', type: 'number', defaultValue: 12, hint: 'Đổi sang 10 hoặc 11 (chéo khối) để test chặn 403' },
      { key: 'checkLessonCount', label: 'Số bài học của khối cần đối chiếu', type: 'number', defaultValue: 37, hint: 'Khối 12: 37 | Khối 10: 34 | Khối 11: 46' },
    ],
    expectedFields: [
      httpField('200'),
      { key: 'expectedStudentId', label: 'Tài khoản HS kỳ vọng', type: 'text', defaultValue: 'hs01' },
      { key: 'expectedCatalogGrade', label: 'Khối danh mục trả về', type: 'number', defaultValue: 12 },
      { key: 'expectedLessonCount', label: 'Số bài học của khối kỳ vọng', type: 'number', defaultValue: 37 },
    ],
    expectedPresets: [
      preset('preset-1', 'Khối 12 · hs01 (37 bài · 200)', '200', { expectedStudentId: 'hs01', expectedCatalogGrade: 12, expectedLessonCount: 37 }),
      preset('preset-2', 'Khối 10 · hs10 (34 bài · 200)', '200', { expectedStudentId: 'hs10', expectedCatalogGrade: 10, expectedLessonCount: 34 }),
      preset('preset-3', 'Khối 11 · hs11 (46 bài · 200)', '200', { expectedStudentId: 'hs11', expectedCatalogGrade: 11, expectedLessonCount: 46 }),
      preset('preset-4', 'hs01 truy cập chéo khối 10 (HTTP 403)', '403', { expectedStudentId: 'hs01', expectedCatalogGrade: 10, expectedLessonCount: 0 }),
    ],
    async run(inputValues, expectedValues) {
      const v = mergeInputValues(this, inputValues);
      const exp = mergeExpectedValues(this, expectedValues);
      return evaluateScenario(this, exp, (step, actual) =>
        withApp(async (env) => {
          let hs = '';
          await step(`Đăng nhập HS "${v.studentId}"`, async () => {
            const r = await env.request('login', { username: v.studentId, password: DEMO_PASSWORD });
            if (r.status !== 200) throw apiError(`Đăng nhập thất bại: ${r.body?.error}`, r.status);
            hs = r.cookie;
            actual.expectedStudentId = r.body.user.id;
            return `${r.body.user.name} (${r.body.user.className})`;
          });
          await step(`Gọi getStudentHome(grade=${v.grade})`, async () => {
            const home = await apiCall(env, hs, 'getStudentHome', { grade: Number(v.grade) }, 'getStudentHome');
            actual.expectedCatalogGrade = home.catalog.grade;
            actual.expectedLessonCount = home.catalog.lessons.length;
            return `Khối ${home.catalog.grade} • ${home.catalog.lessons.length} bài học`;
          });
        })
      );
    },
  },
  {
    id: 'STD-03',
    groupId: 'student',
    menuTag: 'Học tập',
    presetLabel: 'Chọn bài học / học liệu có sẵn',
    title: 'Đọc bài học, xem học liệu & đánh dấu hoàn thành (getLesson, markLessonRead)',
    description: 'Mở chi tiết bài giảng theo khối, kiểm tra phần lý thuyết & học liệu lớp, đánh dấu hoàn thành bài học.',
    roles: ['Học sinh'],
    inputFields: [
      { key: 'grade', label: 'Khối lớp', type: 'number', defaultValue: 12, hint: 'Đổi sang 10 để test 403' },
      { key: 'lessonId', label: 'Mã bài học', type: 'number', defaultValue: 1, hint: 'Thử bài 2, bài 7 hoặc 999 (404)' },
      {
        key: 'markAsRead',
        label: 'Đánh dấu hoàn thành bài học',
        type: 'select',
        defaultValue: 'yes',
        options: YES_NO_OPTIONS,
        hint: 'Chọn Không để kiểm tra trạng thái chưa đánh dấu hoàn thành',
      },
    ],
    expectedFields: [
      httpField('200'),
      { key: 'expectedGrade', label: 'Khối lớp kỳ vọng', type: 'number', defaultValue: 12 },
      { key: 'expectedLessonId', label: 'Mã bài học kỳ vọng', type: 'number', defaultValue: 1 },
      { key: 'expectedMarkedRead', label: 'Đánh dấu hoàn thành (read=true)', type: 'select', defaultValue: 'yes', options: YES_NO_OPTIONS },
    ],
    expectedPresets: [
      preset('preset-1', 'Khối 12 · Bài 1 (Làm quen AI · 200)', '200', { expectedGrade: 12, expectedLessonId: 1, expectedMarkedRead: 'yes' }),
      preset('preset-2', 'Khối 12 · Bài 7 (HTML & cấu trúc web · 200)', '200', { expectedGrade: 12, expectedLessonId: 7, expectedMarkedRead: 'yes' }),
      preset('preset-3', 'Bài học không tồn tại 999 (HTTP 404)', '404', { expectedGrade: 12, expectedLessonId: 999, expectedMarkedRead: 'no' }),
    ],
    async run(inputValues, expectedValues) {
      const v = mergeInputValues(this, inputValues);
      const exp = mergeExpectedValues(this, expectedValues);
      return evaluateScenario(this, exp, (step, actual) =>
        withApp(async (env) => {
          const hs = await env.login('hs01');
          await step(`Mở chi tiết bài học (grade=${v.grade}, lessonId=${v.lessonId})`, async () => {
            const d = await apiCall(env, hs, 'getLesson', { grade: Number(v.grade), lessonId: Number(v.lessonId) }, 'getLesson');
            assert.ok(d.theory.sections.length > 0);
            actual.expectedGrade = d.lesson.grade;
            actual.expectedLessonId = d.lesson.id;
            return `Bài ${d.lesson.number}: ${d.lesson.title} (${d.theory.sections.length} mục lý thuyết)`;
          });
          await step('Kiểm tra trạng thái hoàn thành bài học (markLessonRead)', async () => {
            if (v.markAsRead === 'yes') {
              await apiCall(env, hs, 'markLessonRead', { grade: Number(v.grade), lessonId: Number(v.lessonId) }, 'markLessonRead');
            }
            const list = await apiCall(env, hs, 'getLessons', { grade: Number(v.grade) });
            const item = list.lessons.find((l) => l.id === Number(v.lessonId));
            actual.expectedMarkedRead = item?.read ? 'yes' : 'no';
            return `Trạng thái read=${item?.read}`;
          });
        })
      );
    },
  },
  {
    id: 'STD-04',
    groupId: 'student',
    menuTag: 'Luyện tập',
    presetLabel: 'Chọn bài học / học liệu có sẵn',
    title: 'Luyện tập tự do theo Bài học — MCQ, TF 4 ý, false vs null & chấm điểm',
    description: 'Bắt đầu luyện tập theo bài học (10 MCQ + 2 TF), lưu đáp án, phân biệt false/null và nộp bài chấm điểm tức thì.',
    roles: ['Học sinh'],
    inputFields: [
      { key: 'grade', label: 'Khối lớp', type: 'number', defaultValue: 12 },
      { key: 'lessonId', label: 'Mã bài học', type: 'number', defaultValue: 1, hint: 'Nhập 999 để test 404' },
      {
        key: 'answerMode',
        label: 'Chế độ trả lời bài luyện',
        type: 'select',
        defaultValue: 'correct',
        options: [
          { value: 'correct', label: 'Trả lời đúng toàn bộ (10 điểm)' },
          { value: 'blank', label: 'Bỏ trống toàn bộ null (0 điểm)' },
        ],
      },
    ],
    expectedFields: [
      httpField('200'),
      { key: 'expectedGrade', label: 'Khối lớp kỳ vọng', type: 'number', defaultValue: 12 },
      { key: 'expectedLessonId', label: 'Mã bài học kỳ vọng', type: 'number', defaultValue: 1 },
      { key: 'expectedScore', label: 'Điểm số kỳ vọng (/10)', type: 'number', defaultValue: 10 },
    ],
    expectedPresets: [
      preset('preset-1', 'Bài 1 · Trả lời đúng hết (10/10)', '200', { expectedGrade: 12, expectedLessonId: 1, expectedScore: 10 }),
      preset('preset-2', 'Bài 1 · Bỏ trống toàn bộ null (0/10)', '200', { expectedGrade: 12, expectedLessonId: 1, expectedScore: 0 }),
      preset('preset-3', 'Bài 7 · HTML đúng hết (10/10)', '200', { expectedGrade: 12, expectedLessonId: 7, expectedScore: 10 }),
    ],
    async run(inputValues, expectedValues) {
      const v = mergeInputValues(this, inputValues);
      const exp = mergeExpectedValues(this, expectedValues);
      return evaluateScenario(this, exp, (step, actual) =>
        withApp(async (env) => {
          const hs = await env.login('hs01');
          let started;
          await step(`Gọi startPractice(grade=${v.grade}, lessonId=${v.lessonId})`, async () => {
            started = await apiCall(env, hs, 'startPractice', { grade: Number(v.grade), lessonId: Number(v.lessonId) }, 'startPractice');
            assert.doesNotMatch(JSON.stringify(started.questions), /"(?:answer|explanation|correct)":/, 'Lộ đáp án trước khi nộp');
            actual.expectedGrade = Number(v.grade);
            actual.expectedLessonId = started.lessonId;
            return `Sinh ${started.questions.length} câu (ẩn đáp án trước khi nộp)`;
          });
          await step(`Lưu bài theo chế độ "${v.answerMode}" và nộp bài (submitPractice)`, async () => {
            if (v.answerMode === 'correct') {
              const raw = await env.db('get', 'attempts', started.attemptId);
              let rev = started.revision;
              for (const q of raw.questions) {
                const value = q.type === 'mcq' ? q.answer : Object.fromEntries(q.statements.map((s) => [s.label, s.answer]));
                rev = (await apiCall(env, hs, 'savePracticeAnswer', { attemptId: started.attemptId, questionId: q.id, value, revision: rev })).revision;
              }
            }
            const sub = await apiCall(env, hs, 'submitPractice', { attemptId: started.attemptId }, 'submitPractice');
            actual.expectedScore = Number(sub.result.score);
            return `Điểm thực tế = ${sub.result.score}/10`;
          });
        })
      );
    },
  },
  {
    id: 'STD-05',
    groupId: 'student',
    menuTag: 'Luyện tập',
    presetLabel: 'Chọn đề thi / phòng thi có sẵn',
    title: 'Luyện tập tổng hợp theo Chủ đề (startPractice theo topic) & chống lộ đáp án',
    description: 'Bắt đầu lượt luyện tập theo mã Chủ đề (A, B, F...), xác nhận không lộ đáp án và lưu vào topicResults.',
    roles: ['Học sinh'],
    inputFields: [
      { key: 'grade', label: 'Khối lớp', type: 'number', defaultValue: 12 },
      { key: 'topic', label: 'Mã Chủ đề (vd: A, B, F)', type: 'text', defaultValue: 'A', hint: "Đổi 'F' hoặc 'Z' (không tồn tại · 400)" },
    ],
    expectedFields: [
      httpField('200'),
      { key: 'expectedGrade', label: 'Khối lớp kỳ vọng', type: 'number', defaultValue: 12 },
      { key: 'expectedTopicCode', label: 'Mã chủ đề trả về kỳ vọng', type: 'text', defaultValue: 'A' },
    ],
    expectedPresets: [
      preset('preset-1', 'Chủ đề A · Khối 12 (HTTP 200)', '200', { expectedGrade: 12, expectedTopicCode: 'A' }),
      preset('preset-2', 'Chủ đề F · Khối 12 (HTTP 200)', '200', { expectedGrade: 12, expectedTopicCode: 'F' }),
      preset('preset-3', 'Chủ đề Z không tồn tại (HTTP 400)', '400', { expectedGrade: 12, expectedTopicCode: 'Z' }),
    ],
    async run(inputValues, expectedValues) {
      const v = mergeInputValues(this, inputValues);
      const exp = mergeExpectedValues(this, expectedValues);
      return evaluateScenario(this, exp, (step, actual) =>
        withApp(async (env) => {
          const hs = await env.login('hs01');
          let started;
          await step(`Gọi startPractice(grade=${v.grade}, topic="${v.topic}")`, async () => {
            started = await apiCall(env, hs, 'startPractice', { grade: Number(v.grade), topic: v.topic }, 'startPractice');
            assert.doesNotMatch(JSON.stringify(started.questions), /"(?:answer|explanation|correct)":/, 'Lộ đáp án trước khi nộp');
            actual.expectedGrade = Number(v.grade);
            actual.expectedTopicCode = started.topic || '(Không có mã chủ đề)';
            return `Chủ đề ${started.topic} • ${started.questions.length} câu`;
          });
          await step('Nộp bài luyện chủ đề và kiểm tra topicResults', async () => {
            await apiCall(env, hs, 'submitPractice', { attemptId: started.attemptId });
            const res = await apiCall(env, hs, 'getPracticeResults', { grade: Number(v.grade) });
            assert.ok(res.topicResults.some((t) => t.topic === v.topic));
            return `Đã lưu vào topicResults (Chủ đề ${v.topic})`;
          });
        })
      );
    },
  },
  {
    id: 'STD-06',
    groupId: 'student',
    menuTag: 'Kiểm tra',
    presetLabel: 'Chọn đề thi / phòng thi có sẵn',
    title: 'Xin vào phòng thi (joinExamRoom), kiểm tra pending/approved & làm bài thi chính thức',
    description: 'HS nhập mã phòng thi, kiểm tra trạng thái pending/approved, vào thi (startExam), lưu đáp án (saveAnswer) và nộp bài (submitExam).',
    roles: ['Học sinh', 'Giáo viên'],
    inputFields: [
      {
        key: 'codeMode',
        label: 'Mã phòng thi nhập vào',
        type: 'select',
        defaultValue: 'valid',
        options: [
          { value: 'valid', label: 'Mã phòng thật GV vừa mở' },
          { value: 'wrong_code', label: "Mã phòng sai 'SAI999' (HTTP 404)" },
        ],
      },
      {
        key: 'approveStudent',
        label: 'GV có duyệt thí sinh không?',
        type: 'select',
        defaultValue: 'yes',
        options: [
          { value: 'yes', label: 'Có duyệt (vào thi được)' },
          { value: 'no', label: 'Không duyệt (bị chặn HTTP 403)' },
        ],
      },
    ],
    expectedFields: [
      httpField('200'),
      {
        key: 'expectedJoinStatus',
        label: 'Trạng thái sau khi nhập mã',
        type: 'select',
        defaultValue: 'pending',
        options: [
          { value: 'pending', label: 'pending (Chờ duyệt)' },
          { value: 'approved', label: 'approved (Đã duyệt)' },
        ],
      },
      { key: 'expectedSubmitted', label: 'Nộp bài thi thành công', type: 'select', defaultValue: 'yes', options: YES_NO_OPTIONS },
    ],
    expectedPresets: [
      preset('preset-1', 'Phòng 12A1 · Mã đúng + Đã duyệt (200)', '200', { expectedJoinStatus: 'pending', expectedSubmitted: 'yes' }),
      preset('preset-2', 'Phòng 12A1 · Chưa duyệt bị chặn (403)', '403', { expectedJoinStatus: 'pending', expectedSubmitted: 'no' }),
      preset('preset-3', 'Phòng 12A1 · Mã phòng sai (404)', '404', { expectedJoinStatus: 'pending', expectedSubmitted: 'no' }),
    ],
    async run(inputValues, expectedValues) {
      const v = mergeInputValues(this, inputValues);
      const exp = mergeExpectedValues(this, expectedValues);
      return evaluateScenario(this, exp, (step, actual) =>
        withApp(async (env) => {
          const [gv, hs] = await Promise.all([env.login('gv-demo'), env.login('hs01')]);
          const s = await apiCall(env, gv, 'saveExam', { title: 'Thi chính thức 12A1', grade: 12, kind: 'official', questions: makeMixedQuestions(12, 6) });
          const p = await apiCall(env, gv, 'publishExam', { examId: s.exam.id, version: s.exam.version });
          const now = Date.now();
          const c = await apiCall(env, gv, 'createExamRoom', {
            examId: p.exam.id, classId: 'c12', waitingAt: now - 5000, startsAt: now - 1000, durationMinutes: 30,
          });
          await apiCall(env, gv, 'openWaiting', { roomId: c.room.id });

          const code = v.codeMode === 'valid' ? c.joinCode : 'SAI999';
          await step(`HS nhập mã phòng "${code}" (joinExamRoom)`, async () => {
            const j = await apiCall(env, hs, 'joinExamRoom', { code }, 'joinExamRoom');
            actual.expectedJoinStatus = j.approvalStatus;
            return `approvalStatus=${j.approvalStatus}`;
          });
          await step(`GV mở đề (duyệt=${v.approveStudent}) và HS vào làm bài + nộp bài`, async () => {
            if (v.approveStudent === 'yes') {
              await apiCall(env, gv, 'approveStudent', { roomId: c.room.id, userId: 'hs01' });
            }
            await apiCall(env, gv, 'startRoom', { roomId: c.room.id });
            const att = await apiCall(env, hs, 'startExam', { roomId: c.room.id }, 'startExam');
            await apiCall(env, hs, 'saveAnswer', { attemptId: att.attemptId, questionId: 'i-1', value: 1, revision: att.revision }, 'saveAnswer');
            const sub = await apiCall(env, hs, 'submitExam', { attemptId: att.attemptId }, 'submitExam');
            actual.expectedSubmitted = sub.submitted ? 'yes' : 'no';
            return `Nộp bài thành công (submitted=${sub.submitted})`;
          });
        })
      );
    },
  },
  {
    id: 'STD-07',
    groupId: 'student',
    menuTag: 'Kết quả',
    presetLabel: 'Chọn đề thi / phòng thi có sẵn',
    title: 'Tra cứu Kết quả Luyện tập & Kết quả Thi chính thức (getPracticeResults, getMyOfficialResults, getAttemptDetail)',
    description: 'Kiểm tra tách biệt kết quả luyện tập với thi chính thức, đồng thời đối chiếu điểm số và quyền xem đáp án/lời giải.',
    roles: ['Học sinh', 'Giáo viên'],
    inputFields: [
      {
        key: 'publishMode',
        label: 'Trạng thái công bố điểm phòng thi',
        type: 'select',
        defaultValue: 'published',
        options: [
          { value: 'published', label: 'GV đã công bố điểm' },
          { value: 'unpublished', label: 'GV chưa công bố điểm (404)' },
        ],
      },
      {
        key: 'showAnswers',
        label: 'GV có bật hiển thị đáp án/lời giải không?',
        type: 'select',
        defaultValue: 'yes',
        options: YES_NO_OPTIONS,
      },
    ],
    expectedFields: [
      httpField('200'),
      { key: 'expectedOfficialScore', label: 'Điểm thi chính thức kỳ vọng (/10)', type: 'number', defaultValue: 3 },
      { key: 'expectedShowSolutions', label: 'Hiển thị đáp án & lời giải chi tiết', type: 'select', defaultValue: 'yes', options: YES_NO_OPTIONS },
    ],
    expectedPresets: [
      preset('preset-1', 'Phòng đã công bố & mở đáp án (3đ · Có lời giải)', '200', { expectedOfficialScore: 3, expectedShowSolutions: 'yes' }),
      preset('preset-2', 'Phòng đã công bố & ẩn đáp án (3đ · Không lời giải)', '200', { expectedOfficialScore: 3, expectedShowSolutions: 'no' }),
      preset('preset-3', 'Phòng chưa công bố — HS bị chặn (HTTP 404)', '404', { expectedOfficialScore: 0, expectedShowSolutions: 'no' }),
    ],
    async run(inputValues, expectedValues) {
      const v = mergeInputValues(this, inputValues);
      const exp = mergeExpectedValues(this, expectedValues);
      return evaluateScenario(this, exp, (step, actual) =>
        withApp(async (env) => {
          const [gv, hs] = await Promise.all([env.login('gv-demo'), env.login('hs01')]);
          let roomId, attemptId;
          await step('HS hoàn thành 1 bài luyện tập và 1 bài thi chính thức (đúng câu 1 = 3đ)', async () => {
            const pr = await apiCall(env, hs, 'startPractice', { grade: 12, lessonId: 1 });
            await apiCall(env, hs, 'submitPractice', { attemptId: pr.attemptId });
            const s = await apiCall(env, gv, 'saveExam', { title: 'Đề chính thức', grade: 12, kind: 'official', questions: makeMixedQuestions(12, 6) });
            const p = await apiCall(env, gv, 'publishExam', { examId: s.exam.id, version: s.exam.version });
            const now = Date.now();
            const c = await apiCall(env, gv, 'createExamRoom', {
              examId: p.exam.id, classId: 'c12', waitingAt: now - 5000, startsAt: now - 1000, durationMinutes: 30,
            });
            roomId = c.room.id;
            await apiCall(env, gv, 'openWaiting', { roomId });
            await apiCall(env, hs, 'joinExamRoom', { code: c.joinCode });
            await apiCall(env, gv, 'approveStudent', { roomId, userId: 'hs01' });
            await apiCall(env, gv, 'startRoom', { roomId });
            const att = await apiCall(env, hs, 'startExam', { roomId });
            attemptId = att.attemptId;
            await apiCall(env, hs, 'saveAnswer', { attemptId, questionId: 'i-1', value: 1, revision: att.revision });
            await apiCall(env, hs, 'submitExam', { attemptId });
            await apiCall(env, gv, 'finishRoom', { roomId, reason: 'Xong' });
            if (v.publishMode === 'published') {
              await apiCall(env, gv, 'publishResults', { roomId });
              await apiCall(env, gv, 'setAnswerVisibility', { roomId, visible: v.showAnswers === 'yes' });
            }
            return `Hoàn tất bài thi (publishMode=${v.publishMode}, showAnswers=${v.showAnswers})`;
          });
          await step('HS kiểm tra getPracticeResults, getMyOfficialResults & getAttemptDetail', async () => {
            const prRes = await apiCall(env, hs, 'getPracticeResults', { grade: 12 });
            assert.equal(prRes.attempts.length, 1);
            await apiCall(env, hs, 'getMyOfficialResults', { roomId });
            const detail = await apiCall(env, hs, 'getAttemptDetail', { attemptId }, 'getAttemptDetail');
            actual.expectedOfficialScore = detail.attempt.score;
            actual.expectedShowSolutions = Array.isArray(detail.attempt.units) && detail.attempt.units.length > 0 ? 'yes' : 'no';
            return `Điểm=${detail.attempt.score}/10 • hiện lời giải=${actual.expectedShowSolutions}`;
          });
        })
      );
    },
  },
  {
    id: 'STD-08',
    groupId: 'student',
    menuTag: 'Cài đặt tài khoản & Đăng xuất',
    presetLabel: 'Chọn tài khoản có sẵn',
    title: 'Đổi mật khẩu cá nhân & đăng xuất hủy phiên (changePassword, logout)',
    description: 'Học sinh tự đổi mật khẩu cá nhân, đăng nhập lại bằng mật khẩu mới rồi đăng xuất.',
    roles: ['Học sinh'],
    inputFields: [
      { key: 'oldPassword', label: 'Mật khẩu hiện tại nhập vào', type: 'text', defaultValue: DEMO_PASSWORD, hint: 'Nhập sai để test 400' },
      { key: 'newPassword', label: 'Mật khẩu mới', type: 'text', defaultValue: 'HS01-MatKhauMoi-2026', hint: 'Nhập < 10 ký tự hoặc trùng cũ để test 400' },
    ],
    expectedFields: [
      httpField('200'),
      { key: 'expectedNewPassword', label: 'Mật khẩu mới đăng nhập được', type: 'text', defaultValue: 'HS01-MatKhauMoi-2026' },
      { key: 'expectedLoggedOut', label: 'Đăng xuất thành công', type: 'select', defaultValue: 'yes', options: YES_NO_OPTIONS },
    ],
    expectedPresets: [
      preset('preset-1', 'hs01 · Đổi mật khẩu & đăng xuất (200)', '200', { expectedNewPassword: 'HS01-MatKhauMoi-2026', expectedLoggedOut: 'yes' }),
      preset('preset-2', 'hs01 · Sai mật khẩu cũ / MK yếu (400)', '400', { expectedNewPassword: '123', expectedLoggedOut: 'no' }),
    ],
    async run(inputValues, expectedValues) {
      const v = mergeInputValues(this, inputValues);
      const exp = mergeExpectedValues(this, expectedValues);
      return evaluateScenario(this, exp, (step, actual) =>
        withApp(async (env) => {
          const hsOld = await env.login('hs01');
          await step('HS gọi changePassword đổi sang mật khẩu mới', async () => {
            await apiCall(env, hsOld, 'changePassword', { oldPassword: v.oldPassword, password: v.newPassword }, 'changePassword');
            assert.equal((await env.request('me', {}, hsOld)).status, 401);
            return 'Đổi MK thành công & thu hồi phiên cũ';
          });
          await step('Đăng nhập mật khẩu mới rồi gọi logout', async () => {
            const hsNew = await env.login('hs01', v.newPassword);
            actual.expectedNewPassword = v.newPassword;
            await apiCall(env, hsNew, 'logout', {}, 'logout');
            const after = await env.request('me', {}, hsNew);
            actual.expectedLoggedOut = after.status === 401 ? 'yes' : 'no';
            return `Đăng nhập MK mới OK & logout trả HTTP ${after.status}`;
          });
        })
      );
    },
  },

];

const BY_ID = new Map(SCENARIOS.map((s) => [s.id, s]));

function getScenario(id) {
  return BY_ID.get(id) || null;
}

function publicScenario(s, { customEntry = null, presets = null, selectedPresetId = null } = {}) {
  const defaultInputValues = defaultInputValuesFor(s);
  const defaultExpectedValues = defaultExpectedValuesFor(s);
  const currentInputValues = customEntry?.inputValues
    ? mergeInputValues(s, customEntry.inputValues)
    : defaultInputValues;
  const currentExpectedValues = customEntry?.expectedValues
    ? mergeExpectedValues(s, customEntry.expectedValues)
    : defaultExpectedValues;

  const builtInPresets = getDynamicHostPresets(s);
  const allPresets = presets || builtInPresets;
  const activePresetId = selectedPresetId || allPresets[0]?.id || 'preset-1';

  const isInputModified = (s.inputFields || []).some(
    (f) => String(currentInputValues[f.key] ?? '') !== String(defaultInputValues[f.key] ?? '')
  );
  const isExpectedModified = (s.expectedFields || []).some(
    (f) => String(currentExpectedValues[f.key] ?? '') !== String(defaultExpectedValues[f.key] ?? '')
  );
  const hasCustomPresets = allPresets.some((p) => !p.isBuiltIn);

  return {
    id: s.id,
    groupId: s.groupId,
    menuTag: s.menuTag,
    presetLabel: s.presetLabel || 'Chọn dữ liệu có sẵn',
    title: s.title,
    description: s.description,
    roles: s.roles,
    inputFields: s.inputFields,
    expectedFields: s.expectedFields,
    expectedPresets: allPresets,
    defaultPresetId: builtInPresets[0]?.id || 'preset-1',
    selectedPresetId: activePresetId,
    defaultInputValues,
    defaultExpectedValues,
    currentInputValues,
    currentExpectedValues,
    isInputModified,
    isExpectedModified,
    hasCustomPresets,
    isModified: isInputModified || isExpectedModified || hasCustomPresets,
  };
}

async function runPool(items, concurrency, worker) {
  const limit = Math.max(1, Math.min(concurrency, items.length || 1));
  const results = new Array(items.length);
  let cursor = 0;
  async function next() {
    while (cursor < items.length) {
      const idx = cursor++;
      results[idx] = await worker(items[idx], idx);
    }
  }
  await Promise.all(Array.from({ length: limit }, () => next()));
  return results;
}

async function runScenarioById(id, inputValues, expectedValues, options = {}) {
  const s = getScenario(id);
  if (!s) throw Object.assign(new Error(`Không tìm thấy kịch bản: ${id}`), { status: 404 });
  const mergedInput = mergeInputValues(s, inputValues);
  const mergedExpected = mergeExpectedValues(s, expectedValues);
  const defaultInputs = defaultInputValuesFor(s);
  const defaultExpecteds = defaultExpectedValuesFor(s);

  const isInputModified = (s.inputFields || []).some(
    (f) => String(mergedInput[f.key] ?? '') !== String(defaultInputs[f.key] ?? '')
  );
  const isExpectedModified = (s.expectedFields || []).some(
    (f) => String(mergedExpected[f.key] ?? '') !== String(defaultExpecteds[f.key] ?? '')
  );

  const runCtx = {
    scenario: s,
    inputValues: mergedInput,
    expectedValues: mergedExpected,
    hasModifiedExpectedValues: isExpectedModified,
    activePreset: options && options.activePreset ? options.activePreset : null,
    customPresets: options && Array.isArray(options.customPresets) ? options.customPresets : [],
    seedLogs: [],
  };

  const result = await runContextStorage.run(runCtx, () => s.run(mergedInput, mergedExpected));

  return {
    id: s.id,
    groupId: s.groupId,
    menuTag: s.menuTag,
    title: s.title,
    roles: s.roles,
    inputValues: mergedInput,
    expectedValues: mergedExpected,
    isInputModified,
    isExpectedModified,
    isModified: isInputModified || isExpectedModified,
    ...result,
  };
}

async function runGroupById(groupId, customStateMap = null, concurrency = 5, optionsResolver = null) {
  const items = SCENARIOS.filter((s) => s.groupId === groupId);
  if (!items.length) throw Object.assign(new Error(`Không tìm thấy nhóm: ${groupId}`), { status: 404 });
  const started = performance.now();
  const results = await runPool(items, concurrency, (s) => {
    const entry = customStateMap ? customStateMap.get(s.id) : null;
    const opts = typeof optionsResolver === 'function' ? optionsResolver(s.id) : {};
    return runScenarioById(s.id, entry?.inputValues, entry?.expectedValues, opts);
  });
  const passed = results.filter((r) => r.status === 'pass').length;
  return {
    mode: 'group',
    groupId,
    total: results.length,
    passed,
    failed: results.length - passed,
    durationMs: Math.round(performance.now() - started),
    results,
  };
}

async function runAllScenarios(customStateMap = null, concurrency = 5, optionsResolver = null) {
  const started = performance.now();
  const results = await runPool(SCENARIOS, concurrency, (s) => {
    const entry = customStateMap ? customStateMap.get(s.id) : null;
    const opts = typeof optionsResolver === 'function' ? optionsResolver(s.id) : {};
    return runScenarioById(s.id, entry?.inputValues, entry?.expectedValues, opts);
  });
  const passed = results.filter((r) => r.status === 'pass').length;
  return {
    mode: 'all',
    total: results.length,
    passed,
    failed: results.length - passed,
    durationMs: Math.round(performance.now() - started),
    results,
  };
}

module.exports = {
  GROUPS,
  SCENARIOS,
  DEMO_PASSWORD,
  HTTP_STATUS_OPTIONS,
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
};

if (require.main === module) {
  (async () => {
    const summary = await runAllScenarios(null, 5);
    console.log(`\n=== QA ${summary.total} SCENARIOS SUMMARY (${summary.passed}/${summary.total} PASS, ${summary.failed} FAIL, ${summary.durationMs}ms) ===`);
    for (const r of summary.results) {
      console.log(`  [${r.status.toUpperCase()}] ${r.id} [${r.menuTag}] (${r.durationMs}ms) — ${r.title}`);
      if (r.error) console.log(`         ERROR: ${r.error}`);
    }
    process.exit(summary.failed ? 1 : 0);
  })().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
