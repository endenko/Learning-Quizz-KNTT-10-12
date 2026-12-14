'use strict';
const {randomUUID} = require('node:crypto');
const {hash} = require('../db');
const engine = require('../engine');
const G = require('../grade-course');
const {requireRole,requireClass,listReportClasses} = require('../core/permissions');
const {fail,stringField} = require('../core/http');
const {repository,timestamp} = require('../core/repository');
const {gradeFor,getPracticePool,lessonFor,lessonsForAuthorizedGrade} = require('./catalog');
const {getClassExercise} = require('./materials');
const oldExams = new Map([...engine.exams,...G.gradeExams].map(e => [e.id,e]));
const {grade}=require('../shared/grading');
const {aggregate,latestPractice,suggestReview,unitCounts}=require('../shared/analytics');
const {toStudentQuestion,validAnswer}=require('../shared/question-schema');

function publicQuestions(doc) {
  return doc.questions.map(q => toStudentQuestion(q,doc.optionOrder[q.id]));
}
function activeDTO(doc,now) {
  return {attemptId:doc.id,title:doc.title,questions:publicQuestions(doc),answers:doc.answers,
    revision:doc._version,serverNow:now,lessonId:doc.lessonId,topic:doc.topic,track:doc.track,materialId:doc.materialId};
}
function detail(doc) {
  const units=doc.result.units??doc.review??[];
  return {result:doc.result,review:doc.review??units,title:doc.title,track:doc.track,
    assessment:aggregate(units),reviewSuggestions:suggestReview(units),counts:unitCounts(units)};
}
function gradeAttempt(doc) {
  const result=grade(doc);
  return {result,review:result.units};
}
function adaptLegacy(row) {
  if (row.roomId || row.assignmentId || (row.mode && row.mode !== 'practice')) return null;
  if (row.mode === 'practice' && row.schemaVersion === 2) return row;
  const exam = row.customExam || oldExams.get(row.examId);
  if (!exam || exam.ownerId || exam.custom || (!row.practice && !['lesson','topic'].includes(exam.kind))) return null;
  const questions = [...(exam.mcq || []),...(exam.tf || [])].map(q => ({...q,score:q.score ?? (q.type === 'tf' ? 1 : .25)}));
  const allLessons = [...new Set(questions.map(q => Number(q.lesson)))];
  const allTopics = [...new Set(questions.map(q => q.topic))];
  const lessonId = exam.kind!=='topic' && allLessons.length === 1 ? allLessons[0] : null;
  const answers = {}, optionOrder = {};
  for (const [i,step] of (row.steps || []).entries()) {
    const q = questions.find(x => x.id === step.id);
    if (!q) continue;
    const value = row.answers?.[i] ?? null;
    if (q.type === 'tf') {
      const part = q.statements[step.statement];
      if (part) (answers[q.id] ||= {})[part.label]=value;
    } else {answers[q.id]=value;optionOrder[q.id]=step.order || [0,1,2,3];}
  }
  for (const q of questions.filter(q => q.type === 'mcq')) optionOrder[q.id] ||= [0,1,2,3];
  const units = (row.result?.answers || []).map(u => ({...u,questionId:u.id,competency:u.competency || null,
    label:u.type === 'tf' ? questions.find(q => q.id === u.id)?.statements[u.statement]?.label : undefined}));
  return {...row,legacy:true,mode:'practice',grade:exam.grade || G.gradeOfLesson(questions[0]?.lesson || 1),
    title:exam.title,lessonId,topic:allTopics.length === 1 ? allTopics[0] : null,startedAt:timestamp(row.startedAt),
    finishedAt:timestamp(row.finishedAt),answers,questions,optionOrder,result:row.result && {...row.result,units},review:units};
}
async function startPractice(ctx) {
  requireRole(ctx.user,'student');
  const grade = await gradeFor(ctx);
  const {lessonId,topic,requestId,materialId} = ctx.data;
  const track=topic?(ctx.data.track||null):null;
  if ([lessonId,topic,materialId].filter(value=>value!=null).length!==1)
    fail(400,'Chọn một bài học, chủ đề hoặc bài tập của lớp.');
  if (topic != null && (typeof topic !== 'string' || !topic)) fail(400,'Chủ đề không hợp lệ.');
  const lesson = lessonId != null ? lessonFor(grade,lessonId) : null;
  if (requestId != null && (typeof requestId !== 'string' || !/^[\w-]{8,80}$/.test(requestId))) fail(400,'Mã lượt yêu cầu không hợp lệ.');
  const id = requestId ? 'practice-' + hash(ctx.user.id + '|' + requestId) : randomUUID();
  const repo = repository(ctx.db);
  function replay(prior) {
    if (prior.userId !== ctx.user.id || (prior.materialId??null)!==(materialId??null) ||
        (materialId==null && prior.lessonId !== (lesson?.id ?? null)) || prior.topic !== (topic || null) ||
        (prior.track||null)!==track || prior.grade !== grade || prior.className !== ctx.user.className || prior.status !== 'active')
      fail(409,'Yêu cầu này đã được xử lý. Hãy mở lịch sử luyện tập.');
    return activeDTO(prior,ctx.now);
  }
  const prior = requestId && await repo.get('attempts',id);
  if (prior) return replay(prior);
  const exercise = materialId!=null ? await getClassExercise(ctx,materialId) : null;
  const exerciseLesson = exercise && lessonFor(grade,exercise.lessonId);
  const pool = exercise?.questions ?? getPracticePool(grade,lesson?.id,topic,track);
  const questions = exercise ? pool : [...engine.shuffle(pool.filter(q => q.type === 'mcq')).slice(0,10),
    ...engine.shuffle(pool.filter(q => q.type === 'tf')).slice(0,2)];
  if (!questions.length) fail(404,'Chưa có câu luyện tập cho phạm vi này.');
  const optionOrder = Object.fromEntries(questions.filter(q => q.type === 'mcq').map(q => [q.id,engine.shuffle([0,1,2,3])]));
  const doc = {id,schemaVersion:2,mode:'practice',userId:ctx.user.id,className:ctx.user.className,grade,
    ...(exercise&&{materialId:exercise.id}),lessonId:exerciseLesson?.id ?? lesson?.id ?? null,topic:topic || null,track,
    title:exercise?.title ?? (lesson ? 'Bài ' + lesson.number + ' · ' + lesson.title : 'Chủ đề ' + topic),
    status:'active',questions,optionOrder,answers:{},startedAt:ctx.now};
  try {return activeDTO(await repo.scopedPut(ctx.user,'attempts',doc),ctx.now);}
  catch (error) {if (!requestId || !error.conflict) throw error;return replay(await repo.get('attempts',id));}
}
async function owned(ctx) {
  requireRole(ctx.user,'student');
  const repo = repository(ctx.db);
  const raw = await repo.get('attempts',stringId(ctx.data.attemptId));
  const doc = raw?.userId === ctx.user.id && adaptLegacy(raw);
  if (!doc || doc.status === 'closed') fail(404,'Không tìm thấy lượt luyện tập.');
  await gradeFor({...ctx,data:{grade:doc.grade}});
  if (doc.status === 'active' && doc.className !== ctx.user.className) fail(403,'Lượt luyện thuộc lớp trước đây.');
  if (!doc.legacy || doc.status !== 'active') return doc;
  const id = 'resume-' + hash(ctx.user.id + '|' + doc.id);
  const existing = await repo.get('attempts',id);
  if (existing) return existing;
  const migrated = {id,schemaVersion:2,mode:'practice',legacySource:doc.id,userId:doc.userId,className:doc.className,
    grade:doc.grade,title:doc.title,lessonId:doc.lessonId,topic:doc.topic,questions:doc.questions,optionOrder:doc.optionOrder,
    startedAt:doc.startedAt,status:'active',answers:doc.answers};
  try {return await repo.scopedPut(ctx.user,'attempts',migrated);}
  catch(error) {if (!error.conflict) throw error;return repo.get('attempts',id);}
}
function stringId(id) {if (typeof id !== 'string' || !id || id.length > 180) fail(400,'Mã lượt luyện không hợp lệ.');return id;}
async function getPracticeAttempt(ctx) {
  const doc = await owned(ctx);
  return doc.status === 'submitted' ? {attemptId:doc.id,lessonId:doc.lessonId,topic:doc.topic,materialId:doc.materialId,
    status:'submitted',...detail(doc)} : activeDTO(doc,ctx.now);
}
async function savePracticeAnswer(ctx) {
  const doc = await owned(ctx);
  if (doc.status !== 'active') fail(409,'Bài đã nộp.');
  if (ctx.data.revision != null && ctx.data.revision !== doc._version) fail(409,'Đáp án đã được cập nhật ở phiên khác.');
  const q = doc.questions.find(q => q.id === ctx.data.questionId);
  if (!q) fail(400,'Câu hỏi không thuộc lượt luyện này.');
  const value = ctx.data.value;
  if (!validAnswer(q,value)) fail(400,'Phương án không hợp lệ.');
  const answer = q.type === 'tf' ? {...doc.answers[q.id],...value} : value;
  const saved = await repository(ctx.db).scopedPut(ctx.user,'attempts',{...doc,answers:{...doc.answers,[q.id]:answer}});
  return {saved:true,revision:saved._version};
}
async function submitPractice(ctx) {
  const doc = await owned(ctx);
  if (doc.status === 'submitted') return detail(doc);
  if (ctx.data.revision != null && ctx.data.revision !== doc._version) fail(409,'Dữ liệu đã thay đổi. Hãy mở lại lượt luyện.');
  const graded = gradeAttempt(doc);
  try {await repository(ctx.db).scopedPut(ctx.user,'attempts',{...doc,...graded,status:'submitted',finishedAt:ctx.now});}
  catch(error) {
    if (!error.conflict) throw error;
    const current = await owned(ctx);
    if (current.status === 'submitted') return detail(current);
    throw error;
  }
  return detail({...doc,...graded});
}
function meta(a) {return {id:a.id,title:a.title,lessonId:a.lessonId ?? null,topic:a.topic ?? null,materialId:a.materialId,status:a.status,
  startedAt:a.startedAt,finishedAt:a.finishedAt || null,score:a.result?.score ?? null};}
function distinctAttempts(rows) {
  const resumed=new Set(rows.map(a=>a.legacySource).filter(Boolean));
  return rows.filter(a=>!resumed.has(a.id));
}
function completedAttempts(rows) {
  return rows.filter(a=>a.status==='submitted' && Number.isFinite(a.result?.score));
}
function practiceSummary(done) {
  return {completed:done.length,lessons:latestPractice(done).length,
    average:done.length?done.reduce((sum,a)=>sum+a.result.score,0)/done.length:null};
}
function practiceUnits(done) {
  return done.flatMap(a=>a.result.units??[]);
}
async function getClassLearningProgress(ctx) {
  requireRole(ctx.user,'teacher');
  const c=await requireClass(ctx,ctx.data.classId,{report:true});
  const filter={values:[c.name]};
  const rows=await Promise.all(['users','progress','attempts']
    .map(collection=>ctx.db('list_in',collection,'className',filter)));
  return classProgress(c,...rows);
}
function classProgress(c,roster,progress,attempts) {
  const grade=G.gradeOf(c.name);
  const lessonIds=new Set(G.lessonsFor(grade).map(l=>l.id));
  const attemptsByStudent=Map.groupBy(attempts.map(adaptLegacy).filter(row=>row?.grade===grade),row=>row.userId);
  const progressByStudent=Map.groupBy(progress.filter(row=>(row.readAt || row.completedAt) &&
    lessonIds.has(Number(row.lessonId ?? row.lesson))),row=>row.userId);
  return {students:roster.filter(s=>s.role==='student').map(({id,name})=>{
    const done=completedAttempts(distinctAttempts(attemptsByStudent.get(id)??[]));
    const read=new Set((progressByStudent.get(id)??[]).map(row=>Number(row.lessonId ?? row.lesson))).size;
    return {id,name,read,...practiceSummary(done)};
  })};
}
// One scoped class query and three batched reads, rather than one API per class.
async function getTeacherOverview(ctx) {
  requireRole(ctx.user,'teacher');
  const classes=(await listReportClasses(ctx)).map(c=>({id:c.id,name:c.name,ownerId:c.ownerId||null,
    disabled:!!c.disabled,version:c._version,canManage:c.ownerId===ctx.user.id}))
    .sort((a,b)=>a.name.localeCompare(b.name,'vi',{numeric:true}));
  if (!classes.length) return {classes,rosters:[]};
  const rows=await Promise.all(['users','progress','attempts'].map(collection=>
    ctx.db('list_in',collection,'className',{values:classes.map(c=>c.name)})));
  const groups=rows.map(list=>Map.groupBy(list,row=>row.className));
  return {classes,rosters:classes.map(c=>classProgress(c,...groups.map(g=>g.get(c.name)??[])))};
}
async function getStudentLearningAssessment(ctx) {
  requireRole(ctx.user,'teacher');
  const c=await requireClass(ctx,ctx.data.classId,{report:true});
  const id=stringField(ctx.data.userId,'Mã học sinh');
  const repo=repository(ctx.db),student=await repo.get('users',id);
  if (student?.role!=='student' || student.className!==c.name) fail(403,'Học sinh không thuộc lớp được phân công.');
  const grade=G.gradeOf(c.name);
  const [raw,progress]=await Promise.all([repo.list('attempts',id),repo.list('progress',id)]);
  const rows=raw.map(adaptLegacy).filter(row=>row?.grade===grade && row.className===c.name);
  const done=completedAttempts(distinctAttempts(rows));
  const units=practiceUnits(latestPractice(done));
  const completedLessons=progress.filter(p=>(p.readAt||p.completedAt)&&G.lessonsFor(grade).some(l=>l.id===Number(p.lessonId??p.lesson)))
    .map(p=>Number(p.lessonId??p.lesson));
  return {summary:practiceSummary(done),assessment:aggregate(units),reviewSuggestions:suggestReview(units),
    history:rows.filter(row=>row.status==='submitted').sort((a,b)=>timestamp(b.finishedAt)-timestamp(a.finishedAt)).map(meta),
    completedLessons,totalLessons:G.lessonsFor(grade).length};
}
async function getPracticeResults(ctx) {
  requireRole(ctx.user,'student');
  return practiceResultsForAuthorizedGrade(ctx,await gradeFor(ctx));
}
async function practiceResultsForAuthorizedGrade(ctx,grade,homeOnly=false) {
  const {track,lessonId}=ctx.data;
  if (track!=null && !G.editionsFor(grade).includes(track)) fail(400,'Định hướng không hợp lệ.');
  const allowed=new Set(G.lessonsFor(grade,track).map(l=>l.id));
  if (lessonId!=null && !allowed.has(Number(lessonId))) fail(404,'Bài học không thuộc phạm vi đã chọn.');
  const raw=(await repository(ctx.db).list('attempts',ctx.user.id)).map(adaptLegacy).filter(Boolean);
  const rows=distinctAttempts(raw).filter(a=>a.grade===grade && ['active','submitted'].includes(a.status) &&
    (a.status!=='active' || a.className===ctx.user.className) &&
    (lessonId==null
      ? !track || (a.lessonId!=null?allowed.has(Number(a.lessonId)):!a.track||a.track===track)
      : Number(a.lessonId)===Number(lessonId)))
    .sort((a,b)=>(timestamp(b.finishedAt)||timestamp(b.startedAt))-(timestamp(a.finishedAt)||timestamp(a.startedAt)));
  const done=completedAttempts(rows),recent=latestPractice(done),units=practiceUnits(recent);
  const latestAverage=recent.length?recent.reduce((sum,row)=>sum+row.result.score,0)/recent.length:null;
  const summary={...practiceSummary(done),latestAverage,totalLessons:lessonId!=null?1:allowed.size};
  const reviewSuggestions=suggestReview(units);
  if (homeOnly) return {attempts:rows.filter(a=>a.status==='submitted').slice(0,6).map(meta),summary,reviewSuggestions};
  const byTopic=new Map();
  for (const a of done) {
    if (a.lessonId!=null || !a.topic) continue;
    const key=JSON.stringify([a.track??null,a.topic]);
    if (!byTopic.has(key)) byTopic.set(key,a);
  }
  return {attempts:rows.map(meta),latest:recent.map(meta),summary,assessment:aggregate(units),
    topicResults:[...byTopic.values()].map(a=>({...meta(a),assessment:aggregate(practiceUnits([a]))})),reviewSuggestions};
}
async function getStudentHome(ctx) {
  requireRole(ctx.user,'student');
  const grade=await gradeFor(ctx);
  const [catalog,results]=await Promise.all([lessonsForAuthorizedGrade(ctx,grade),practiceResultsForAuthorizedGrade(ctx,grade,true)]);
  return {catalog,results};
}
module.exports={getStudentHome,getTeacherOverview,startPractice,getPracticeAttempt,savePracticeAnswer,submitPractice,getPracticeResults,
  getClassLearningProgress,getStudentLearningAssessment};
