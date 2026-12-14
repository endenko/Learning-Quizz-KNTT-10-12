'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {lessonsFor}=require('../../lib/grade-course');
const {getPracticePool}=require('../../lib/learning/catalog');
const {termTemplates}=require('../../lib/assessment/term-templates');
const {validateExam}=require('../../lib/assessment/validator');
const {app,fixtures}=require('./support.cjs');
const {demoScenario}=require('../kntt-demo.cjs');

test('five SGK editions retain their own lesson numbers and page ranges',()=>{
  for (const [grade,track,count,first,last] of [
    [10,'core',34,'6–10','160–164'],[11,'ict',31,'5–9','148–150'],[11,'cs',31,'5–9','143–145'],
    [12,'ict',28,'5–8','151–155'],[12,'cs',30,'5–8','159–163']]) {
    const rows=lessonsFor(grade,track);
    assert.equal(rows.length,count);
    assert.equal(rows[0].pages,first);
    assert.equal(rows.at(-1).pages,last);
    assert.deepEqual(rows.map(l=>l.number),Array.from({length:count},(_,i)=>i+1));
  }
});

test('demo includes 25 students, nine teachers and separated practice and exam records',async t=>{
  const seed=demoScenario();
  assert.equal(seed.users.filter(u=>u.role==='student').length,25);
  assert.equal(seed.users.filter(u=>u.role==='teacher').length,9);
  assert.equal(seed.assignments.length,20);
  const {login,call}=await app(t,seed,{});
  const [student,blank,teacher]=await Promise.all(['hs01','hs25','gv-demo'].map(id=>login(id)));
  const practice=await call(student,'getPracticeResults',{grade:12});
  assert.ok(practice.summary.completed>=3);
  const official=(await call(student,'getMyOfficialResults')).results;
  assert.ok(official.some(row=>row.title.includes('Giữa kỳ'))&&official.some(row=>row.title.includes('Cuối kỳ')));
  assert.notDeepEqual(official[0].assessment,official[1].assessment);
  assert.ok(official.every(row=>!practice.attempts.some(a=>a.id===row.id)));
  assert.deepEqual((await call(blank,'getPracticeResults',{grade:12})).attempts,[]);
  const room=seed.assignments.find(row=>row.classId==='c12');
  const {report}=await call(teacher,'getExamReport',{roomId:room.id});
  assert.ok(report.questionAnalysis.some(q=>q.label==='a'&&q.total>0));
  const index=await call(teacher,'getClassExamReportIndex',{classId:'c12'});
  assert.ok(index.rooms.some(r=>r.id===room.id&&r.submitted>0&&Number.isFinite(r.average)));
  await call(student,'getClassExamReportIndex',{classId:'c12'},403);
  const scores=report.students.map(row=>row.score).filter(Number.isFinite);
  assert.equal(report.summary.highest,Math.max(...scores));
  assert.equal(report.summary.lowest,Math.min(...scores));
  assert.ok(report.students.some(row=>row.id==='hs01'&&row.status==='submitted'));
  assert.ok(report.students.some(row=>row.id==='hs25'&&row.status==='absent'));
  const marks=report.students.find(row=>row.id==='hs01').termMarks;
  for (const term of ['midterm','final']) assert.equal(marks[term].score,
    Number(official.find(r=>r.term===term).score.toLocaleString('en-US',{maximumFractionDigits:2})));
  assert.equal(marks.average.score,Number(((marks.midterm.score+marks.final.score)/2).toLocaleString('en-US',{maximumFractionDigits:2})));
  assert.equal(report.students.find(row=>row.id==='hs25').termMarks.average.label,'Thiếu điểm giữa kỳ và cuối kỳ');
  const midterm=await call(student,'getMyOfficialResults',{term:'midterm'});
  assert.equal(midterm.results.length,1);
  assert.equal(midterm.results[0].term,'midterm');
  assert.deepEqual(midterm.assessment,midterm.results[0].assessment);
  assert.equal(midterm.periods.length,1);
  const emptyYear=await call(student,'getMyOfficialResults',{schoolYear:'2099',period:'latest'});
  assert.deepEqual(emptyYear.results,[]);
  assert.deepEqual(emptyYear.periods,[]);
  assert.ok(emptyYear.years.includes(midterm.results[0].schoolYear));
});

test('teacher can save and publish a term template and two students submit and receive separate scores',async t=>{
  const {login,call}=await app(t,fixtures(),{});
  const [teacher,first,second]=await Promise.all(['gv-demo','hs01','hs02'].map(id=>login(id)));
  const templateId='12-cs-2-final';
  await call(first,'getTermTemplate',{templateId},403);
  const {template}=await call(teacher,'getTermTemplate',{templateId});
  const fields={templateId,grade:12,title:template.title,questions:template.questions};
  await call(teacher,'saveExam',{...fields,questions:fields.questions.slice(1)},400);
  const {exam}=await call(teacher,'saveExam',fields);
  await call(teacher,'publishExam',{examId:exam.id,version:exam.version});
  const now=Date.now(),{room,joinCode}=await call(teacher,'createExamRoom',{
    examId:exam.id,classId:'c12',waitingAt:now-5000,startsAt:now-1000,durationMinutes:60,shuffleOptions:true
  });
  const roomId=room.id;
  await call(teacher,'openWaiting',{roomId});
  await Promise.all([first,second].map(hs=>call(hs,'joinExamRoom',{code:joinCode})));
  await call(teacher,'approveStudent',{roomId,userId:'hs01'});
  await call(teacher,'approveStudent',{roomId,userId:'hs02'});
  await call(teacher,'startRoom',{roomId});
  const [a,b]=await Promise.all([first,second].map(hs=>call(hs,'startExam',{roomId})));
  assert.equal(a.questions.length,45);
  assert.doesNotMatch(JSON.stringify(a.questions),/"(?:answer|explanation)":/);
  let revision=a.revision;
  for (const q of template.questions) {
    const value=q.type==='mcq'?q.answer:Object.fromEntries(q.statements.map(s=>[s.label,s.answer]));
    ({revision}=await call(first,'saveAnswer',{attemptId:a.attemptId,questionId:q.id,value,revision}));
  }
  await call(first,'submitExam',{attemptId:a.attemptId});
  await call(second,'submitExam',{attemptId:b.attemptId});
  assert.deepEqual((await call(first,'getMyOfficialResults')).results,[]);
  const hidden=(await call(first,'getMyOfficialResults')).pending[0];
  assert.equal(hidden.roomId,roomId);
  assert.equal(hidden.score,undefined);
  assert.equal(hidden.units,undefined);
  await call(teacher,'finishRoom',{roomId,reason:'Kết thúc kiểm thử'});
  await call(teacher,'publishResults',{roomId});
  const [result1,result2]=await Promise.all([first,second].map(hs=>call(hs,'getMyOfficialResults',{roomId})));
  assert.equal(result1.results[0].score,10);
  assert.equal(result2.results[0].score,0);
  assert.notDeepEqual(result1.results[0].assessment,result2.results[0].assessment);
  assert.deepEqual((await call(first,'getPracticeResults',{grade:12})).attempts,[]);
});

test('every lesson has playable media and enough questions for 10 MCQ and two TF groups',()=>{
  const rows=[10,11,12].flatMap(g=>lessonsFor(g));
  assert.equal(rows.length,117);
  assert.equal(new Set(rows.map(l=>l.id)).size,117);
  for (const l of rows) {
    assert.ok(fs.statSync(`public${l.video}`).size>1000,l.title);
    const pool=getPracticePool(l.grade,l.id);
    assert.ok(pool.filter(q=>q.type==='mcq').length>=10,l.title);
    assert.ok(pool.filter(q=>q.type==='tf').length>=2,l.title);
    assert.ok(pool.every(q=>q.type==='mcq'?q.competency:q.statements.every(s=>s.competency)),l.title);
  }
});

test('all twenty templates use 40 MCQ and 5 TF groups with the requested matrix',()=>{
  const count=(rows)=>['NB','TH','VD'].map(level=>rows.filter(q=>q.level===level).length);
  assert.equal(termTemplates.length,20);
  for (const {grade,track,questions,title} of termTemplates) {
    const valid=validateExam(questions,{grade,official:true});
    assert.deepEqual(valid.errors,[],title);
    assert.equal(valid.totalScore,10);
    const mc=questions.filter(q=>q.type==='mcq'),tf=questions.filter(q=>q.type==='tf');
    assert.equal(mc.length,40);assert.equal(tf.length,5);
    assert.deepEqual(count(mc),[20,12,8]);
    assert.deepEqual(count(tf.flatMap(q=>q.statements)),[10,6,4]);
    assert.ok([...mc,...tf.flatMap(q=>q.statements)].every(q=>['NLa','NLb','NLc','NLd','NLe'].includes(q.competency)));
    for (const skill of ['NLa','NLb','NLc','NLd','NLe']) {
      assert.ok([...mc,...tf.flatMap(q=>q.statements)].filter(u=>u.competency===skill).length===12,title+' '+skill);
    }
    const scope=lessonsFor(grade,track).map(l=>l.id);
    assert.ok(questions.every(q=>scope.includes(q.lesson)),title);
    assert.equal(new Set(mc.map(q=>q.question)).size,mc.length,title);
    for (const q of mc) {
      assert.equal(new Set(q.options).size,4,q.id);
      assert.ok(Math.max(...q.options.map(x=>x.length))<=Math.min(...q.options.map(x=>x.length))*1.65+6,q.id);
    }
  }
});
