'use strict';
const {fixtures}=require('./demo-fixtures.cjs');
const {lessonsFor,gradeOf}=require('../lib/grade-course');
const {practiceQuestions}=require('../lib/kntt-bank');
const {termTemplates}=require('../lib/assessment/term-templates');
const {attemptIdFor}=require('../lib/assessment/rooms');
const {grade}=require('../lib/shared/grading');

const DAY=86400000;
function makeAttempt(questions,seed,doc) {
  const chose=(q,i,correct,wrong)=>{
    const value=(seed*7+q*13+i*17)%100;
    if (value<8) return null;
    return value<45+(seed%9)*6?correct:wrong;
  };
  const answers=Object.fromEntries(questions.map((q,i)=>[q.id,q.type==='mcq'
    ?chose(i,0,q.answer,(q.answer+1+seed%3)%4)
    :Object.fromEntries(q.statements.map((s,k)=>[s.label,chose(i,k,s.answer,!s.answer)]))]));
  const optionOrder=Object.fromEntries(questions.filter(q=>q.type==='mcq').map(q=>[q.id,[0,1,2,3]]));
  const result=grade({questions,answers});
  return {schemaVersion:2,status:'submitted',questions,answers,optionOrder,result,_version:1,...doc};
}
function demoScenario(now=Date.now()) {
  const db=fixtures(),password=db.users[0].password;
  const account=(id,role,name,className='')=>({id,username:id,role,name,className,locked:false,password,sessionVersion:'demo-'+id,_version:1});
  const teacherNames=['Mai Hương','Thành Nam','Thu Hà','Hoàng Phúc','Diệu An','Hồng Vân','Tuấn Lâm'];
  teacherNames.forEach((name,i)=>db.users.push(account('gv0'+(i+3),'teacher','GV mẫu '+name)));
  db.users.push(account('qtv02','admin','Quản trị viên demo'));
  const extra=[
    ['12A2','gv03'],['12A3','gv04'],['11A2','gv05'],['11A3','gv06'],['10A2','gv07'],['10A3','gv08'],['10A4','gv09']
  ];
  db.classes.push(...extra.map(([name,ownerId])=>({id:'c'+name.toLowerCase(),name,ownerId,disabled:false,_version:1})));
  const names=['Khánh An','Gia Bảo','Tuệ Chi','Minh Duy','Hải Đăng','Hà Giang','Minh Hòa','Quỳnh Hương','Uyên Khanh','Minh Khoa',
    'Ngọc Linh','Hoài Mai','Hải Nam','Hồng Nhung','Tuấn Phong','Khánh Quân','Thanh Sơn','Bảo Tâm','Minh Thư','Thanh Tú','Diệu Vy'];
  const classKeys=['12A1','11A1','10A1',...extra.map(x=>x[0])];
  let nameIndex=0;
  for (let i=1;i<=25;i++) {
    const id='hs'+String(i).padStart(2,'0');
    if (db.users.some(u=>u.id===id)) continue;
    const className=i===25?'12A1':classKeys[nameIndex%classKeys.length];
    db.users.push(account(id,'student','HS mẫu '+names[nameIndex++],className));
  }
  db.attempts=[];db.progress=[];db.assignments=[];db.exams=[];
  for (const [i,c] of db.classes.entries()) {
    const g=gradeOf(c.name),track=g===10?'core':i%2?'cs':'ict',book=lessonsFor(g,track);
    const teacher=db.users.find(u=>u.id===c.ownerId);
    const roster=db.users.filter(u=>u.role==='student' && u.className===c.name && u.id!=='hs25');
    db.materials.push({id:'mock-material-'+c.id,schemaVersion:2,lessonId:book[0].id,lesson:book[0].id,classId:c.id,
      className:c.name,classNames:[c.name],ownerId:teacher.id,ownerName:teacher.name,title:'Bài tập củng cố · '+c.name,
      body:'Ghi hai điều em học được từ video, sau đó giải một tình huống trong phần luyện tập.',links:[],_version:1});
    for (const [j,u] of roster.entries()) {
      const seed=Number(u.id.slice(2)), count=seed%7+3;
      for (let k=0;k<count;k++) {
        const l=book[(k*3+j+(seed%2?0:book.length-8))%book.length], time=now-(count-k+1)*DAY;
        const pool=practiceQuestions(g,l.id);
        const qs=[...pool.filter(q=>q.type==='mcq').slice(0,10),...pool.filter(q=>q.type==='tf').slice(0,2)];
        db.progress.push({id:'lp:'+u.id+':'+l.id,userId:u.id,className:c.name,lesson:l.id,readAt:time-DAY/4,readPct:100,_version:1});
        db.attempts.push(makeAttempt(qs,seed+k,{id:'mock-'+u.id+'-'+k,mode:'practice',grade:g,className:c.name,
          userId:u.id,lessonId:l.id,topic:null,title:'Bài '+l.number+' · '+l.title,startedAt:time,finishedAt:time+480000}));
      }
    }
    for (const [j,term] of ['midterm','final'].entries()) {
      const sample=termTemplates.find(t=>t.grade===g && t.track===track && t.semester===String(1+i%2) && t.term===term);
      const exam={id:'mock-'+c.id+'-'+term,title:sample.title,grade:g,kind:'official',questions:sample.questions,examVersion:1,
        semester:sample.semester,term};
      const startsAt=now-(16-j*5+i)*DAY, endsAt=startsAt+3600000, id='room-'+exam.id;
      const submitted=roster.filter((student,k)=>k===0||(i+j+k)%3!==0);
      db.exams.push({...exam,ownerId:c.ownerId,status:'published',templateId:sample.id,sharedTeacherIds:[],
        updatedAt:startsAt,createdAt:startsAt,publishedAt:startsAt,schemaVersion:2,_version:1});
      db.assignments.push({id,examId:exam.id,examVersion:1,examSnapshot:exam,title:exam.title,classId:c.id,className:c.name,
        ownerId:c.ownerId,status:'published',waitingAt:startsAt-600000,startsAt,endsAt,durationMinutes:60,
        approvedUserIds:submitted.map(u=>u.id),pendingUserIds:[],extensions:{},events:[],answersVisible:j===0,
        publishedAt:endsAt,finishedAt:endsAt,schemaVersion:2,_version:1});
      submitted.forEach((u,k)=>db.attempts.push(makeAttempt(exam.questions,Number(u.id.slice(2))+j*2,{
        id:attemptIdFor(id,u.id),mode:'official',grade:g,classId:c.id,className:c.name,roomId:id,examId:exam.id,examVersion:1,
        title:exam.title,userId:u.id,startedAt:startsAt,finishedAt:startsAt+((k%12)+31)*60000,deadlineAt:endsAt,violations:[],incidents:[]
      })));
    }
  }
  return db;
}
module.exports={demoScenario};
