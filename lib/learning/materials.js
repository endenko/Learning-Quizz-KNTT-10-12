'use strict';
const {randomUUID} = require('node:crypto');
const {safeUrl,sanitizeHtml} = require('../sanitize');
const {gradeOf} = require('../grade-course');
const {stringField,fail} = require('../core/http');
const {repository} = require('../core/repository');
const {requireRole,requireClass,listScopedClasses} = require('../core/permissions');
const {lessonFor} = require('./catalog');
const {parseVideo} = require('../learn');
const {validateExam} = require('../assessment/validator');
const {normalizeQuestion} = require('../shared/question-schema');

const kinds = ['lesson','discussion','video','exercise'];

function classNames(doc) {return doc.classNames || [doc.className];}
function forClass(doc,c) {
  const targets=classNames(doc);
  return targets.includes(c.name) && (targets.length>1 || !doc.classId || doc.classId===c.id);
}
function present(doc,c,user,canEdit) {
  const legacy = !Object.hasOwn(doc,'body');
  const urls = (doc.links || (doc.url ? [{title:'Mở liên kết',url:doc.url}] : []))
    .map(l => ({title:l.title,url:safeUrl(l.url)})).filter(l => l.url);
  return {id:doc.id,lessonId:Number(doc.lessonId ?? doc.lesson),classId:c.id,className:c.name,
    title:doc.title,body:legacy ? sanitizeHtml(doc.html || '') : doc.body,bodyFormat:legacy ? 'html' : 'text',
    kind:doc.kind || 'lesson',video:doc.video ?? null,questionCount:doc.questions?.length ?? 0,
    ...(user.role === 'teacher' && canEdit && doc.questions && {questions:doc.questions}),
    url:urls[0]?.url || '',links:urls,ownerName:doc.ownerName || '',canEdit:user.role === 'teacher' && canEdit,version:doc._version};
}
async function listMaterials(ctx) {
  const all = await listScopedClasses(ctx);
  const classes = ctx.data.classId ? all.filter(c=>c.id===ctx.data.classId) : all;
  if (ctx.data.classId && !classes.length) fail(403,'Lớp nằm ngoài phạm vi được phân quyền hoặc đã lưu trữ.');
  const scope = new Set(all.map(c => c.name));
  const docs = classes.length ? await ctx.db('list','materials') : [];
  const materials = [];
  for (const doc of docs.filter(m => !m.deleted && m.kind!=='lesson-plan')) {
    const targets = classNames(doc);
    const editable = doc.ownerId === ctx.user.id && targets.every(name => scope.has(name));
    for (const c of classes) if (forClass(doc,c)) materials.push(present(doc,c,ctx.user,editable));
  }
  return {materials};
}
async function editable(ctx,id) {
  const doc = await ctx.db('get','materials',id);
  if (!doc || doc.deleted || doc.kind==='lesson-plan') fail(404,'Không tìm thấy học liệu.');
  const own = new Set((await listScopedClasses(ctx)).map(c => c.name));
  if (doc.ownerId !== ctx.user.id || !classNames(doc).every(n => own.has(n))) fail(403,'Bạn không có quyền sửa học liệu này.');
  return doc;
}
async function saveMaterial(ctx) {
  requireRole(ctx.user,'teacher');
  const d = ctx.data, c = await requireClass(ctx,d.classId);
  const lesson = lessonFor(gradeOf(c.name),d.lessonId);
  const old = d.id ? await editable(ctx,d.id) : null;
  const title = stringField(d.title,'Tiêu đề',150);
  const kind = d.kind ?? old?.kind ?? 'lesson';
  if (!kinds.includes(kind)) fail(400,'Chọn loại học liệu hợp lệ.');
  if (typeof d.body !== 'string' || d.body.length > 20000) fail(400,'Nội dung tối đa 20.000 ký tự.');
  const body = d.body.trim(), url = d.url ? safeUrl(d.url) : '';
  if (d.url && (!url || !/^https?:\/\//i.test(url))) fail(400,'Liên kết cần dùng http hoặc https.');
  const video = kind === 'video' ? parseVideo(url) : null;
  if (kind === 'video' && !video) fail(400,'Hãy nhập liên kết trực tiếp của một video YouTube hoặc Vimeo.');
  let questions = null;
  if (kind === 'exercise') {
    const input = d.questions ?? old?.questions;
    const check = validateExam(input);
    if (!check.valid) fail(400,check.errors[0].code,check.errors.map(error =>
      (error.question ? 'Câu '+error.question+(error.label?' ý '+error.label:'')+' · ' : '')+error.message).slice(0,4).join(' '));
    questions = input.map(q => normalizeQuestion({...q,lesson:lesson.id,topic:lesson.topic}));
  }
  if (!body && !url && !questions) fail(400,'Hãy nhập nội dung hoặc thêm liên kết.');
  const targets = old && classNames(old).length > 1 ? classNames(old) : [c.name];
  if (!targets.includes(c.name)) fail(400,'Chọn một lớp thuộc học liệu hiện tại.');
  const doc = {...old,id:old?.id || randomUUID(),schemaVersion:2,ownerId:ctx.user.id,ownerName:ctx.user.name,
    kind,title,body,url,video,questions,links:[...(url ? [{title:'Mở liên kết',url}] : []),...(old?.links || []).slice(1)],
    lessonId:lesson.id,lesson:lesson.id,classId:c.id,className:c.name,classNames:targets,
    updatedAt:ctx.now,createdAt:old?.createdAt || ctx.now};
  const saved = await repository(ctx.db).scopedPut(ctx.user,'materials',doc,d.version ?? old?._version ?? null);
  return {material:present(saved,c,ctx.user,true)};
}
async function deleteMaterial(ctx) {
  requireRole(ctx.user,'teacher');
  const doc = await editable(ctx,ctx.data.id);
  await repository(ctx.db).scopedPut(ctx.user,'materials',{...doc,deleted:true,updatedAt:ctx.now},ctx.data.version ?? doc._version);
  return {ok:true};
}
async function getClassExercise(ctx,id) {
  requireRole(ctx.user,'student');
  const doc = await repository(ctx.db).get('materials',stringField(id,'Mã bài tập'));
  if (!doc || doc.deleted || doc.kind !== 'exercise' || !doc.questions?.length ||
      !(await listScopedClasses(ctx)).some(c => forClass(doc,c)))
    fail(404,'Bài tập không còn được giao cho lớp của em.');
  return doc;
}
module.exports = {listMaterials,saveMaterial,deleteMaterial,getClassExercise};
