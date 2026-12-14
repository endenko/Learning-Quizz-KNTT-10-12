'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {randomBytes, randomUUID} = require('node:crypto');
const {password: hashPassword, hash} = require('../lib/db');
const {lessonsFor} = require('../lib/grade-course');
const {practiceQuestions} = require('../lib/kntt-bank');
const {findTemplate} = require('../lib/assessment/term-templates');
const {attemptIdFor} = require('../lib/assessment/rooms');
const {grade} = require('../lib/shared/grading');

const DAY = 86400000;
const GRADES = [10, 11, 12];
const PROFILES = [
  {key:'low', label:'Cần hỗ trợ', reads:2, attempts:2, target:3.3},
  {key:'mid', label:'Trung bình', reads:5, attempts:4, target:6.3},
  {key:'high', label:'Khá tốt', reads:9, attempts:7, target:9.1},
  {key:'extra', label:'Tiến độ đang tăng', reads:4, attempts:3, target:7.5}
];
const NAMES = [
  'Bảo An','Gia Bảo','Tuệ Chi','Minh Duy','Hải Đăng','Hà Giang','Minh Hòa','Quỳnh Hương','Uyên Khanh','Minh Khoa',
  'Ngọc Linh','Hoài Mai','Hải Nam','Hồng Nhung','Tuấn Phong','Khánh Quân','Thanh Sơn','Bảo Tâm','Minh Thư','Thanh Tú',
  'Diệu Vy','An Nhiên','Khánh Duy','Gia Hân','Hải Yến','Đức Huy','Bảo Khánh','Anh Thư','Minh Phúc','Hoàng Minh'
];

function account(prefix, number, role, name, className='') {
  const id=prefix+String(number).padStart(2,'0');
  const temporaryPassword=randomBytes(14).toString('base64url');
  return {temporaryPassword, doc:{id,username:id,role,name,className,locked:false,
    password:hashPassword(temporaryPassword),sessionVersion:randomUUID(),schemaVersion:2}};
}

function makeManifest() {
  const teachers=Array.from({length:10},(_,i)=>account('lqgv',i+1,'teacher','GV mẫu '+(i+1)));
  const admins=Array.from({length:5},(_,i)=>account('lqqtv',i+1,'admin','QTV mẫu '+(i+1)));
  const students=[], classes=[];
  for (const [g,khoi] of GRADES.entries()) for (let i=0;i<3;i++) {
    const id='lq-demo-'+khoi+'-'+(i+1), name=khoi+' Demo '+(i+1);
    const gradeStaff=teachers.slice(g*3,g*3+3).map(t=>t.doc.id);
    const ownerId=gradeStaff[i];
    const viewers=gradeStaff.filter(teacher=>teacher!==ownerId);
    if (khoi===10 && i===0) viewers[1]=teachers[9].doc.id;
    const roster=PROFILES.slice(0,i===2?4:3).map(profile=>{
      const n=students.length;
      const user=account('lqhs',n+1,'student','HS mẫu '+NAMES[n],name);
      students.push({...user,profile:profile.key,classId:id});
      return user.doc.id;
    });
    classes.push({id,name,khoi,track:khoi===10?'core':i===1?'cs':'ict',
      ownerId,reportViewerIds:viewers,roster});
  }
  return {createdAt:Date.now(),seed:randomBytes(12).toString('hex'),teachers,admins,students,classes};
}

function randomizer(key) {
  let value=Number.parseInt(hash(key).slice(0,8),16) || 1;
  return () => {
    value ^= value << 13;
    value ^= value >>> 17;
    value ^= value << 5;
    return (value>>>0)/4294967296;
  };
}

function scoredAttempt(questions, target, key) {
  const rand=randomizer(key);
  let best=null;
  for (let pass=0;pass<100;pass++) {
    const probability=Math.min(1,target/10+(rand()-.35)*.43);
    const choose=(answer,wrong)=>target===10 || rand()<probability ? answer : rand()<.12 ? null : wrong;
    const answers=Object.fromEntries(questions.map(q=>[
      q.id,q.type==='mcq'
        ? choose(q.answer,(q.answer+1+Math.floor(rand()*(q.options.length-1)))%q.options.length)
        : Object.fromEntries(q.statements.map(s=>[s.label,choose(s.answer,!s.answer)]))
    ]));
    const result=grade({questions,answers});
    if (!best || Math.abs(target-result.score)<Math.abs(target-best.result.score)) best={answers,result};
    if (Math.abs(target-result.score)<.03) break;
  }
  return {...best,questions,status:'submitted',schemaVersion:2,
    optionOrder:Object.fromEntries(questions.filter(q=>q.type==='mcq').map(q=>[q.id,q.options.map((_,i)=>i)]))};
}

function datasetForClass(c, manifest) {
  const at=manifest.createdAt;
  const book=lessonsFor(c.khoi,c.track), teacher=manifest.teachers.find(t=>t.doc.id===c.ownerId).doc;
  const students=manifest.students.filter(s=>s.classId===c.id);
  const progress=[], practice=[], exams=[], rooms=[], official=[];
  const materials=book.slice(0,2).map((lesson,i)=>({
    id:c.id+'-tl-'+(i+1),schemaVersion:2,classId:c.id,className:c.name,classNames:[c.name],
    ownerId:teacher.id,ownerName:teacher.name,lesson:lesson.id,lessonId:lesson.id,
    title:'Phiếu ôn tập · '+lesson.title,body:'Nêu một ví dụ thực tế của nội dung bài học và giải thích cách áp dụng.',
    createdAt:at-35*DAY,links:[]
  }));
  const expected={};
  for (const [index,student] of students.entries()) {
    const user=student.doc.id, profile=PROFILES.find(p=>p.key===student.profile);
    const profileRand=randomizer(manifest.seed+':'+user);
    const reads=profile.reads+(profile.key==='high'?Math.floor(profileRand()*3):0);
    const covered=Array.from({length:reads},(_,k)=>book[(2+index+k*3+c.khoi)%book.length]);
    const scores=[];
    for (const [k,lesson] of covered.entries()) {
      const began=at-(reads-k+9)*DAY+(index+2)*1200000;
      progress.push({id:'lp:'+user+':'+lesson.id,userId:user,className:c.name,
        lesson:lesson.id,readPct:100,readAt:began-1800000,schemaVersion:2});
      if (k>=profile.attempts) continue;
      const pool=practiceQuestions(c.khoi,lesson.id);
      const questions=[...pool.filter(q=>q.type==='mcq').slice(0,10),...pool.filter(q=>q.type==='tf').slice(0,2)];
      assert.equal(questions.filter(q=>q.type==='mcq').length,10);
      assert.equal(questions.filter(q=>q.type==='tf').length,2);
      const target=profile.key==='high'&&k===0?10:Math.min(10,profile.target+(profileRand()-.5)*1.45);
      const attempt={id:c.id+'-'+user+'-luyen-'+k,mode:'practice',grade:c.khoi,className:c.name,userId:user,
        lessonId:lesson.id,topic:null,track:c.track,title:'Bài '+lesson.number+' · '+lesson.title,
        startedAt:began,finishedAt:began+480000,...scoredAttempt(questions,target,manifest.seed+':'+user+':'+k)};
      practice.push(attempt); scores.push(attempt.result.score);
    }
    const average=scores.reduce((sum,n)=>sum+n,0)/scores.length;
    const range=profile.key==='low'?[2,4.8]:profile.key==='mid'?[5,7.5]:profile.key==='high'?[8,10]:[6.3,8.5];
    assert.ok(average>=range[0] && average<=range[1], user+' '+average);
    expected[user]={profile:profile.key,reads,practiced:scores.length,average,official:[]};
  }
  for (const [index,term] of ['midterm','final'].entries()) {
    const template=findTemplate([c.khoi,c.track,'1',term].join('-'));
    assert.ok(template);
    const began=at-(index===0?24:5)*DAY, endsAt=began+45*60000;
    const prefix=c.id+(index===0?'-gk':'-ck');
    const id=prefix+'-room', examId=prefix+'-exam';
    const title=template.title+' · '+c.name;
    const examSnapshot={id:examId,title,grade:c.khoi,questions:template.questions,examVersion:1,semester:'1',term};
    const roster=students.filter(s=>index===0||s.profile!=='extra');
    exams.push({...examSnapshot,kind:'official',ownerId:c.ownerId,templateId:template.id,status:'published',
      sharedTeacherIds:c.reportViewerIds,createdAt:began-DAY,updatedAt:began-DAY,publishedAt:began-DAY,schemaVersion:2});
    rooms.push({id,examId,examSnapshot,examVersion:1,title,classId:c.id,className:c.name,ownerId:c.ownerId,
      status:'published',waitingAt:began-600000,startsAt:began,endsAt,durationMinutes:45,
      approvedUserIds:roster.map(s=>s.doc.id),pendingUserIds:[],extensions:{},answersVisible:index===0,
      createdAt:began-DAY,openedAt:began-600000,activatedAt:began,finishedAt:endsAt,publishedAt:endsAt+1800000,
      joinCodeHash:hash(manifest.seed+':join:'+id),shuffleQuestions:false,shuffleOptions:false,schemaVersion:2,
      events:[{actorId:c.ownerId,at:began,type:'startRoom'},
        {actorId:c.ownerId,at:endsAt,type:'finishRoom'},{actorId:c.ownerId,at:endsAt+1800000,type:'publishResults'}]});
    for (const [j,student] of roster.entries()) {
      const user=student.doc.id, profile=PROFILES.find(p=>p.key===student.profile);
      const target=profile.target+(index===0?.2:-.1)+(j%2?.25:0);
      const a={id:attemptIdFor(id,user),roomId:id,examId,examVersion:1,title,mode:'official',userId:user,
        classId:c.id,className:c.name,grade:c.khoi,startedAt:began,finishedAt:began+(32+j*2)*60000,
        deadlineAt:endsAt,violations:[],incidents:[],reason:'submit',
        ...scoredAttempt(template.questions,target,manifest.seed+':'+user+':'+term)};
      assert.equal(a.result.units.length,60);
      official.push(a);
      expected[user].official.push({roomId:id,attemptId:a.id,score:a.result.score,answersVisible:index===0});
    }
  }
  return {materials,progress,practice,exams,rooms,official,expected};
}

function quote(text) {return "'"+text.replaceAll("'","''")+"'";}
function stage(name,rows) {
  return 'create temp table '+name+' (id text primary key, data jsonb) on commit drop;\n'+
    'insert into '+name+' select value->>\'id\',value from jsonb_array_elements('+quote(JSON.stringify(rows))+'::jsonb);\n';
}
function insertRows(stageName,collection,doc='s.data') {
  return 'insert into ict12_demo_private.documents(collection,id,data) select '+quote(collection)+',s.id,'+doc+
    ' from '+stageName+' s where not exists(select 1 from ict12_demo_private.documents d where d.collection='+
    quote(collection)+' and d.id=s.id);\n';
}

function classSql(c,data,manifest) {
  const {id,name,ownerId,reportViewerIds}=c;
  const classDoc={id,name,ownerId,reportViewerIds,disabled:false,createdAt:manifest.createdAt,schemaVersion:2};
  const roster=manifest.students.filter(s=>s.classId===c.id).map(s=>s.doc);
  const stages=[['lq_class',[classDoc],'classes'],['lq_students',roster,'users'],
    ['lq_materials',data.materials,'materials'],['lq_progress',data.progress,'progress'],
    ['lq_practice',data.practice,'attempts'],['lq_exams',data.exams,'exams']];
  const roomStates=stage('lq_rooms',data.rooms)+stage('lq_official',data.official);
  return 'begin;\n'+stages.map(([table,rows,collection])=>stage(table,rows)+insertRows(table,collection)).join('')+
    roomStates+
    "create temp table lq_time on commit drop as select (extract(epoch from clock_timestamp())*1000)::bigint+14400000 as deadline;\n"+
    insertRows('lq_rooms','assignments',
      "(s.data - array['publishedAt','finishedAt']) || jsonb_build_object('status','active','endsAt',(select deadline from lq_time))")+
    insertRows('lq_official','attempts',
      "(s.data - array['result','finishedAt']) || jsonb_build_object('status','active','deadlineAt',(select deadline from lq_time),'answers','{}'::jsonb)")+
    "update ict12_demo_private.documents d set data=s.data,version=d.version+1,updated_at=now() from lq_official s\n"+
    "where d.collection='attempts' and d.id=s.id and d.data->>'status'='active';\n"+
    "update ict12_demo_private.documents d set data=s.data,version=d.version+1,updated_at=now() from lq_rooms s\n"+
    "where d.collection='assignments' and d.id=s.id and d.data->>'status'='active';\n"+
    'set constraints all immediate;\ncommit;\n';
}

function main() {
  const directory=process.argv[2];
  assert.ok(directory,'Pass the private output directory.');
  fs.mkdirSync(directory,{recursive:true,mode:0o700});
  const manifestPath=path.join(directory,'manifest.json');
  const manifest=fs.existsSync(manifestPath)?JSON.parse(fs.readFileSync(manifestPath,'utf8')):makeManifest();
  if (!fs.existsSync(manifestPath))
    fs.writeFileSync(manifestPath,JSON.stringify(manifest,null,2),{mode:0o600,flag:'wx'});
  const staff=[...manifest.teachers,...manifest.admins].map(s=>s.doc);
  fs.writeFileSync(path.join(directory,'00-staff.sql'),'begin;\n'+stage('lq_staff',staff)+insertRows('lq_staff','users')+'commit;\n');
  const report={};
  for (const c of manifest.classes) {
    const data=datasetForClass(c,manifest);
    Object.assign(report,data.expected);
    fs.writeFileSync(path.join(directory,c.id+'.sql'),classSql(c,data,manifest));
  }
  fs.writeFileSync(path.join(directory,'expected.json'),JSON.stringify(report,null,2));
  console.log(JSON.stringify({students:manifest.students.length,teachers:manifest.teachers.length,
    admins:manifest.admins.length,classes:manifest.classes.length},null,2));
}

if (require.main===module) main();
module.exports={makeManifest,datasetForClass};
