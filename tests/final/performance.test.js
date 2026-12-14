'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {fixtures,localDatabase,password}=require('../demo-fixtures.cjs');
const {requireClass,listScopedClasses}=require('../../lib/core/permissions');
const {createDispatcher}=require('../../lib/core/http');
const auth=require('../../lib/core/auth');
const learning=require('../../lib/learning/practice');
const {getLessons}=require('../../lib/learning/catalog');
const fs=require('node:fs'),vm=require('node:vm');
function setup() {
  const seed=fixtures(),calls=[],adapter=localDatabase(seed);
  const db=async (...args)=>{calls.push(args);return adapter(...args);};
  const context=(id,data={})=>({db,user:seed.users.find(u=>u.id===id),data,now:Date.now()});
  return {seed,db,calls,context};
}
test('Phân quyền lớp: đọc một bản ghi, không mở quyền lớp khác hoặc lớp lưu trữ',async()=>{
  const {context,calls,seed}=setup();
  assert.equal((await requireClass(context('gv-demo'),'c12')).id,'c12');
  assert.deepEqual(calls,[['get','classes','c12']]);
  await assert.rejects(requireClass(context('gv-demo'),'c11'),{status:403});
  await assert.rejects(requireClass(context('hs01'),'c10'),{status:403});
  await assert.rejects(requireClass(context('hs01'),{}),{status:403});
  assert.deepEqual((await listScopedClasses(context('gv-demo'))).map(c=>c.id),['c12','c10']);
  seed.classes[0].disabled=true;
  const db=localDatabase(seed);
  await assert.rejects(requireClass({...context('qtv-demo'),db},'c12'),{status:403});
});
test('Trang chủ HS: kết quả tương đương API cũ, chỉ đọc phạm vi lớp một lần',async()=>{
  const {context,calls}=setup();
  const ctx=context('hs01',{grade:12,track:'ict'});
  const [catalog,results]=await Promise.all([getLessons(ctx),learning.getPracticeResults(ctx)]);
  const before=calls.length;calls.length=0;
  const home=await learning.getStudentHome(ctx);
  assert.deepEqual(home.catalog,catalog);
  assert.deepEqual(home.results.summary,results.summary);
  assert.deepEqual(home.results.reviewSuggestions,results.reviewSuggestions);
  assert.deepEqual(home.results.attempts,results.attempts.filter(a=>a.status==='submitted').slice(0,6));
  assert.equal(calls.length,3);assert.equal(before,4);
  await assert.rejects(learning.getStudentHome(context('gv-demo',{grade:12})),{status:403});
  await assert.rejects(learning.getStudentHome(context('hs01',{grade:10})),{status:403});
});
test('Trang chủ GV: gộp truy vấn theo lớp, giữ cùng số liệu và giới hạn quyền',async()=>{
  const {context,calls}=setup();
  const ctx=context('gv-demo');
  const dashboard=await learning.getTeacherOverview(ctx);
  assert.equal(calls.length,4);
  assert.deepEqual(dashboard.classes.map(c=>c.id),['c10','c12']);
  assert.deepEqual(dashboard.rosters,await Promise.all(dashboard.classes.map(c=>learning.getClassLearningProgress({...ctx,data:{classId:c.id}}))));
  assert.ok(!dashboard.rosters.flatMap(r=>r.students).some(s=>s.id==='hs11'));
  await assert.rejects(learning.getTeacherOverview(context('hs01')),{status:403});
  await assert.rejects(learning.getTeacherOverview(context('qtv-demo')),{status:403});
  assert.equal((await learning.getTeacherOverview(context('gv-hai'))).classes.length,1);
});
test('Đăng nhập trả modules, Server-Timing đo RPC, vẫn xác thực và giới hạn API',async()=>{
  const {db,calls}=setup();
  const capabilities=()=>({assessmentActions:[],assessmentAssets:[]});
  const dispatch=createDispatcher({db,auth,actions:{},capabilities});
  async function request(action,data={},cookie='') {
    const headers={},response={setHeader:(k,v)=>{headers[k]=v;},end:v=>{response.payload=JSON.parse(v);}};
    await dispatch({method:'POST',headers:{'content-type':'application/json',cookie},body:{action,data},socket:{remoteAddress:'127.0.0.1'}},response);
    return {status:response.statusCode,body:response.payload,headers};
  }
  const r=await request('login',{username:'hs01',password});
  assert.equal(r.status,200);assert.deepEqual(r.body.modules,capabilities());assert.equal(r.body.user.password,undefined);
  assert.match(r.headers['Server-Timing'],/5 RPC calls \(sum\)/);
  const cookie=r.headers['Set-Cookie'].split(';')[0];calls.length=0;
  const me=await request('me',{},cookie);
  assert.equal(me.status,200);assert.match(me.headers['Server-Timing'],/3 RPC calls/);
  assert.deepEqual(calls.map(c=>c[1]),['sessions','users','rate']);
  assert.equal((await request('me')).status,401);
  assert.equal((await request('logout',{},cookie)).status,200);
  assert.equal((await request('me',{},cookie)).status,401);
  assert.equal((await request('login',{username:'hs01',password:'wrong'})).status,401);
});
test('Tài nguyên phân theo vai trò, tải song song trước khi hiện shell',async()=>{
  const code=fs.readFileSync(require.resolve('../../public/common/app.js'),'utf8');
  const assets=['charts.js','official-results.js','teacher-exams.js','teacher-rooms.js','teacher-monitor.js','teacher-reports.js','student-exams.js','student-attempt.js','assessment.css'];
  for (const [role,expected] of [['admin',[]],['teacher',['charts.js','teacher-exams.js','teacher-rooms.js','teacher-monitor.js','teacher-reports.js','assessment.css']],['student',['charts.js','official-results.js','student-exams.js','student-attempt.js','assessment.css']]]) {
    const nodes=[];let shell=0;
    const LQ={ui:{el:(tag,attrs)=>({tag,...attrs,remove(){}}),showError:(_,error)=>{throw error;}},api:async()=>({user:{role},modules:{assessmentAssets:assets}}),renderShell:async()=>{shell++;}};
    vm.runInNewContext(code,{window:{LQ,addEventListener(){}},document:{head:{append:node=>nodes.push(node)}}});
    await new Promise(resolve=>setImmediate(resolve));
    assert.deepEqual(nodes.map(n=>(n.src||n.href).split('/').at(-1)),expected);
    assert.ok(nodes.filter(n=>n.tag==='script').every(n=>n.async===false));
    if (nodes.length) assert.equal(shell,0);
    nodes.forEach(n=>n.onload());await new Promise(resolve=>setImmediate(resolve));assert.equal(shell,1);
  }
});
test('Lịch thi HS đọc bài làm một lần, không công bố điểm trước hạn',async()=>{
  const {getExamSummary,getMyOfficialResults}=require('../../lib/assessment/reports');
  const seed=fixtures(),now=Date.now();
  const room=(id,status)=>({id,status,title:id,schemaVersion:2,classId:'c12',className:'12A1',ownerId:'gv-demo',
    examSnapshot:{grade:12},startsAt:now-60000,endsAt:now+60000,approvedUserIds:['hs01'],pendingUserIds:[],extensions:{},_version:1});
  seed.assignments=[room('published','published'),room('finished','finished'),room('scheduled','scheduled')];
  seed.attempts=['published','finished'].map(roomId=>({id:'a-'+roomId,roomId,mode:'official',schemaVersion:2,userId:'hs01',className:'12A1',status:'submitted',result:{score:9,units:[]},finishedAt:now}));
  const adapter=localDatabase(seed),calls=[],db=async(...args)=>{calls.push(args);return adapter(...args);};
  const ctx={db,now,user:seed.users.find(u=>u.id==='hs01'),data:{}};
  const summary=await getExamSummary(ctx);
  assert.equal(calls.filter(c=>c[0]==='list'&&c[1]==='attempts').length,1);
  assert.deepEqual(summary.recentResults.map(r=>r.roomId),['published']);
  assert.deepEqual(summary.rooms.map(r=>r.id),['scheduled']);
  const original=await getMyOfficialResults(ctx);
  assert.deepEqual(original.pending.map(r=>r.roomId),['finished']);
  assert.deepEqual(original.results.map(r=>r.roomId),['published']);
});
test('Hai API trang chủ mới được đăng ký và kiểm tra quyền qua HTTP thực',async t=>{
  const {app}=require('./support.cjs');
  const {login,call}=await app(t);
  const student=await login('hs01'),teacher=await login('gv-demo');
  const {catalog,results}=await call(student,'getStudentHome',{grade:12,track:'ict'});
  assert.equal(catalog.grade,12);assert.ok(Array.isArray(results.attempts));
  await call(teacher,'getStudentHome',{grade:12},403);
  await call(student,'getTeacherOverview',{},403);
  const {classes,rosters}=await call(teacher,'getTeacherOverview');
  assert.equal(classes.length,2);assert.equal(rosters.length,2);
});
