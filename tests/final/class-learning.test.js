'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {app}=require('./support.cjs');

test('Giáo viên thấy tiến độ lớp mình, gồm điểm toàn bộ lượt nộp và học sinh chưa luyện',async t=>{
  const {call,login,db}=await app(t);
  const [teacher,outsider,student]=await Promise.all(['gv-demo','gv-hai','hs01'].map(id=>login(id)));
  await call(student,'markLessonRead',{grade:12,lessonId:1});
  for(let i=0;i<2;i++){
    const work=await call(student,'startPractice',{grade:12,lessonId:1});
    if(i===1) {
      const source=await db('get','attempts',work.attemptId);
      const q=source.questions[0];
      await call(student,'savePracticeAnswer',{attemptId:work.attemptId,revision:work.revision,questionId:q.id,value:q.answer});
    }
    await call(student,'submitPractice',{attemptId:work.attemptId});
  }
  const {students}=await call(teacher,'getClassLearningProgress',{classId:'c12'});
  const first=students.find(s=>s.id==='hs01'),empty=students.find(s=>s.id==='hs02');
  const {summary}=await call(student,'getPracticeResults',{grade:12});
  assert.deepEqual(first,{id:'hs01',name:'Lê An',read:1,completed:2,lessons:1,average:summary.average});
  assert.deepEqual(empty,{id:'hs02',name:'Ngô Bình',read:0,completed:0,lessons:0,average:null});
  const own=await call(teacher,'getStudentLearningAssessment',{classId:'c12',userId:'hs01'});
  assert.deepEqual(own.assessment,(await call(student,'getPracticeResults',{grade:12})).assessment);
  assert.equal(own.history.length,2);
  assert.ok(own.completedLessons.includes(1));
  assert.ok(own.totalLessons>0);
  assert.ok(own.history.every(row=>row.status==='submitted' && row.score!=null));
  assert.equal(own.units,undefined);
  await call(teacher,'getStudentLearningAssessment',{classId:'c12',userId:'hs10'},403);
  await call(outsider,'getStudentLearningAssessment',{classId:'c12',userId:'hs01'},403);
  await call(outsider,'getClassLearningProgress',{classId:'c12'},403);
  await call(student,'getClassLearningProgress',{classId:'c12'},403);
});
