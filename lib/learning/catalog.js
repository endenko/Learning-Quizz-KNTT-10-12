'use strict';
const G = require('../grade-course');
const {fail} = require('../core/http');
const {requireRole,listScopedClasses} = require('../core/permissions');
const {repository} = require('../core/repository');
const {practiceQuestions}=require('../kntt-bank');
const theory = new Map();
for (const grade of [10,11,12]) {
  const rows = G.theoryFor(grade).lessons;
  theory.set(grade,new Map(rows.map(l => [l.id,l])));
}
function lessonFor(grade,id) {
  const row = G.lessonsFor(grade).find(l => l.id === Number(id));
  if (!row) fail(404,'Bài học không thuộc khối đã chọn.');
  return {...row,grade,number:G.numberOf(row.id)};
}
async function gradeFor(ctx) {
  const own = G.gradeOf(ctx.user.className);
  const grade = Number(ctx.data.grade ?? own);
  if (![10,11,12].includes(grade)) fail(400,'Khối phải là 10, 11 hoặc 12.');
  if (ctx.user.role !== 'admin') {
    const classes = await listScopedClasses(ctx);
    if (!classes.some(c => G.gradeOf(c.name) === grade)) fail(403,'Bạn không có lớp đang hoạt động ở khối này.');
  }
  return grade;
}
async function getLessons(ctx) {
  return lessonsForAuthorizedGrade(ctx,await gradeFor(ctx));
}
async function lessonsForAuthorizedGrade(ctx,grade) {
  const track=ctx.data.track;
  if (track && !G.editionsFor(grade).includes(track)) fail(400,'Định hướng không thuộc khối này.');
  const reads = ctx.user.role === 'student' ? await ctx.db('list','progress',ctx.user.id) : [];
  const studied = new Set(reads.filter(p => p.readAt || p.completedAt).map(p => Number(p.lessonId ?? p.lesson)));
  return {grade,track,tracks:G.editionsFor(grade).map(id=>({id,title:G.tracks[id]})),topics:G.topicsFor(grade,track),
    lessons:G.lessonsFor(grade,track).map(l => ({
      id:l.id,number:l.number,title:l.title,topic:l.topic,track:l.track,pages:l.pages,read:studied.has(l.id)}))};
}
async function getLesson(ctx) {
  const grade = await gradeFor(ctx), lesson = lessonFor(grade,ctx.data.lessonId);
  const {goals,sections,remember,terms,example,acronyms,video:videoResource,videoSearch} = theory.get(grade).get(lesson.id);
  const [{materials},classLesson]=await Promise.all([require('./materials').listMaterials(ctx),
    require('./lesson-plan').classLesson(ctx,lesson.id)]);
  const {id,number,title,topic,track,books,pages,video}=lesson;
  return {lesson:{id,number,title,topic,grade,track,books,pages,video},textbookImages:process.env.TEXTBOOK_STORAGE_ENABLED==='1',
    theory:{goals,sections,remember,terms,example,acronyms,video:videoResource,videoSearch,...require('./enrichment').enrich(grade,lesson,{sections,terms})},
    classLesson,materials:materials.filter(m => m.lessonId === lesson.id)};
}
async function markLessonRead(ctx) {
  requireRole(ctx.user,'student');
  const grade = await gradeFor(ctx), lesson = lessonFor(grade,ctx.data.lessonId);
  const id = 'lp:' + ctx.user.id + ':' + lesson.id;
  const repo = repository(ctx.db), current = await repo.get('progress',id);
  if (!current?.readAt) {
    try {
      await repo.scopedPut(ctx.user,'progress',{...current,id,userId:ctx.user.id,className:ctx.user.className,
        lesson:lesson.id,readPct:100,readAt:ctx.now,schemaVersion:2});
    } catch (error) {if (!error.conflict || !(await repo.get('progress',id))?.readAt) throw error;}
  }
  return {ok:true};
}
function getPracticePool(grade,lessonId,topic,track) {
  if (track && !G.editionsFor(grade).includes(track)) fail(400,'Định hướng không thuộc khối này.');
  if (lessonId != null) {
    const lesson=lessonFor(grade,lessonId);
    return practiceQuestions(grade,lesson.id);
  }
  if (topic && !Object.hasOwn(G.topicsFor(grade,track),topic)) fail(400,'Chủ đề không thuộc khối này.');
  return G.lessonsFor(grade,track).filter(l=>!topic || l.topic===topic).flatMap(l=>practiceQuestions(grade,l.id));
}
module.exports = {gradeFor,lessonFor,getLessons,lessonsForAuthorizedGrade,getLesson,markLessonRead,getPracticePool};
