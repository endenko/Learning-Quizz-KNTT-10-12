'use strict';
const {repository,timestamp}=require('../core/repository');
const {requireRole,requireClass}=require('../core/permissions');
const {fail,stringField}=require('../core/http');
const {aggregate,suggestReview,unitCounts,questionAnalysis}=require('../shared/analytics');
const {workbook}=require('../xlsx');
const rooms=require('./rooms');
const attempts=require('./attempts');
const {TERMS,examPeriod}=require('./period');

function resultRow(a) {
  return {id:a.id,roomId:a.roomId,userId:a.userId,title:a.title,className:a.className,
    score:a.result.score,raw:a.result.raw,max:a.result.max,startedAt:a.startedAt,finishedAt:a.finishedAt};
}
function reviewUnits(attempt) {
  const questions=new Map((attempt.questions??[]).map((q,i)=>[q.id,{q,number:i+1}]));
  return (attempt.result.units??[]).map(unit=>{
    const source=questions.get(unit.questionId);
    if (!source) return unit;
    const {q,number}=source;
    const statement=q.type==='tf'?q.statements.find(part=>part.label===unit.label):null;
    return {...unit,number,...(statement&&{scenario:q.scenario,statement:statement.text})};
  });
}
function distribution(rows) {
  const slots=[{label:'Dưới 5',count:0},{label:'5–<6,5',count:0},{label:'6,5–<8',count:0},{label:'8–10',count:0}];
  for (const a of rows) {
    const score=a.result.score;
    slots[score<5?0:score<6.5?1:score<8?2:3].count++;
  }
  return slots;
}
const scored=rows=>rows.filter(a=>a.status==='submitted'&&Number.isFinite(a.result?.score));
const mean=rows=>rows.length?rows.reduce((sum,a)=>sum+a.result.score,0)/rows.length:null;
function visibleReportRoom(room,c,user) {
  return room.schemaVersion===2 && room.examSnapshot && room.classId===c.id && room.className===c.name &&
    (room.status==='published' || room.status!=='cancelled' && c.ownerId===user.id && room.ownerId===user.id);
}
function roundMark(score) {
  return Number(score.toLocaleString('en-US',{maximumFractionDigits:2,useGrouping:false}));
}
function periodMarkColumns(room,classRooms,classAttempts) {
  const {period}=examPeriod(room);
  const exams=new Map(classRooms.flatMap(r=>{
    const info=examPeriod(r);
    return period && info.period===period && TERMS.includes(info.term)?[[r.id,{term:info.term,published:r.status==='published'}]]:[];
  }));
  const arranged=new Set([...exams.values()].map(r=>r.term));
  const byStudent=Map.groupBy(classAttempts.filter(a=>a.schemaVersion===2 && a.mode==='official' && exams.has(a.roomId)),a=>a.userId);
  return userId=>{
    const rows=byStudent.get(userId)??[];
    function mark(term) {
      const attempts=rows.filter(a=>exams.get(a.roomId).term===term);
      const latest=attempts.filter(a=>a.status==='submitted')
        .sort((a,b)=>timestamp(b.finishedAt)-timestamp(a.finishedAt))[0];
      if (latest) {
        if (!exams.get(latest.roomId).published) return {score:null,label:'Chưa công bố'};
        return Number.isFinite(latest.result?.score)?{score:roundMark(latest.result.score)}:{score:null,label:'Chưa chấm'};
      }
      const label=attempts.some(a=>a.status==='active')?'Chưa nộp':arranged.has(term)?'Chưa làm':'Chưa có điểm';
      return {score:null,label};
    }
    const midterm=mark('midterm'),final=mark('final');
    const missing=[midterm.score==null?'giữa kỳ':null,final.score==null?'cuối kỳ':null].filter(Boolean);
    const average=missing.length?{score:null,label:'Thiếu điểm '+missing.join(' và ')}:
      {score:roundMark((Math.round(midterm.score*100)+Math.round(final.score*100))/200)};
    return {midterm,final,average};
  };
}
async function viewReportRoom(ctx,roomId=ctx.data.roomId) {
  const room=await rooms.get(ctx,roomId);
  const c=await requireClass(ctx,room.classId,{report:true});
  const canManage=c.ownerId===ctx.user.id && room.ownerId===ctx.user.id;
  if (room.className!==c.name || !canManage && room.status!=='published')
    fail(403,'Giáo viên được phân công xem báo cáo chỉ xem kết quả đã công bố.');
  return {room,canManage,c};
}
async function getClassExamReportIndex(ctx) {
  requireRole(ctx.user,'teacher');
  const c=await requireClass(ctx,ctx.data.classId,{report:true});
  const [index,roster,attemptRows]=await Promise.all([
    ctx.db('list_in','assignments','classId',{values:[c.id]}),ctx.db('list_in','users','className',{values:[c.name]}),
    ctx.db('list_in','attempts','classId',{values:[c.id]})
  ]);
  const classStudents=new Set(roster.filter(s=>s.role==='student').map(s=>s.id));
  const byRoom=Map.groupBy(attemptRows.filter(a=>a.schemaVersion===2&&a.mode==='official'),a=>a.roomId);
  return {classId:c.id,className:c.name,studentCount:classStudents.size,rooms:index
    .filter(r=>visibleReportRoom(r,c,ctx.user))
    .sort((a,b)=>b.startsAt-a.startsAt).map(r=>{
      const rows=byRoom.get(r.id)??[],submitted=scored(rows);
      const rosterCount=new Set([...classStudents,...rows.map(a=>a.userId)]).size;
      return {...rooms.roomDTO(r,ctx.user,ctx.now),submitted:submitted.length,
        roster:rosterCount,average:mean(submitted)};
    })};
}
async function getExamReport(ctx) {
  requireRole(ctx.user,'teacher');
  const permission=await viewReportRoom(ctx);
  const classFilter={values:[permission.room.classId]};
  const [allRooms,classAttempts,users]=await Promise.all([
    ctx.db('list_in','assignments','classId',classFilter),
    ctx.db('list_in','attempts','classId',classFilter),
    ctx.db('list_in','users','className',{values:[permission.room.className]})
  ]);
  const {room,attempts:rows}=permission.canManage
    ? await attempts.settleRoom(ctx,permission.room,classAttempts)
    : {room:permission.room,attempts:await attempts.attemptsFor(ctx,permission.room,classAttempts)};
  const termMarks=periodMarkColumns(room,
    [room,...allRooms.filter(r=>r.id!==room.id)].filter(r=>visibleReportRoom(r,permission.c,ctx.user)),
    [...rows,...classAttempts.filter(a=>a.roomId!==room.id)]);
  const roster=users.filter(s=>s.role==='student');
  const byId=new Map(roster.map(s=>[s.id,{name:s.name,username:s.username??s.id}]));
  for (const a of rows) if (!byId.has(a.userId)) {
    const former=await repository(ctx.db).get('users',a.userId);
    byId.set(a.userId,{name:former?.name??a.userId,username:former?.username??a.userId});
  }
  const submitted=scored(rows);
  const scores=submitted.map(a=>a.result.score),units=submitted.flatMap(a=>a.result.units??[]);
  const examUnits=(room.examSnapshot.questions??[]).flatMap(q=>q.type==='tf'?q.statements:[q]);
  const byStudent=new Map(rows.map(a=>[a.userId,a]));
  const students=[...byId].map(([id,identity])=>{
    const a=byStudent.get(id);
    return {id,...identity,attemptId:a?.status==='submitted'?a.id:null,status:a?.status??'absent',
      score:a?.result?.score??null,finishedAt:a?.finishedAt??null,violations:a?.violations?.length??0,termMarks:termMarks(id)};
  }).sort((a,b)=>a.name.localeCompare(b.name,'vi'));
  return {report:{room:rooms.roomDTO(room,ctx.user,ctx.now),canManage:permission.canManage,students,assessment:aggregate(units),
    coverage:aggregate(examUnits).competencies,distribution:distribution(submitted),questionAnalysis:questionAnalysis(units),
    summary:{roster:students.length,submitted:submitted.length,absent:students.filter(row=>row.status==='absent').length,
      participated:students.filter(row=>['active','submitted'].includes(row.status)).length,
      average:mean(submitted),
      highest:scores.length?Math.max(...scores):null,lowest:scores.length?Math.min(...scores):null}}};
}
async function getAttemptDetail(ctx) {
  requireRole(ctx.user,'teacher','student');
  const a=await repository(ctx.db).get('attempts',stringField(ctx.data.attemptId,'Mã bài làm',100));
  if (a?.schemaVersion!==2 || a.mode!=='official' || !a.result || a.status!=='submitted')
    fail(404,'Không tìm thấy bài đã nộp.');
  if (ctx.user.role==='teacher') {
    const {room}=await viewReportRoom(ctx,a.roomId);
    const student=await repository(ctx.db).get('users',a.userId);
    const units=a.result.units??[];
    return {attempt:{...resultRow(a),units:reviewUnits(a),assessment:aggregate(units),reviewSuggestions:suggestReview(units),
      status:a.status,student:{name:student?.name??a.userId,username:student?.username??a.userId},
      room:rooms.roomDTO(room,ctx.user,ctx.now),counts:unitCounts(units),
      violations:a.violations,incidents:a.incidents}};
  }
  const room=await rooms.get(ctx,a.roomId);
  if (a.userId!==ctx.user.id || room.status!=='published') fail(404,'Không tìm thấy kết quả đã công bố.');
  return {attempt:studentResult(a,room)};
}
function studentResult(a,room) {
  const units=a.result.units??[];
  return {...resultRow(a),...examPeriod(room),assessment:aggregate(units),reviewSuggestions:suggestReview(units),
    ...(room.answersVisible?{units:reviewUnits(a)}:{})};
}
async function exportExamReport(ctx) {
  const {report}=await getExamReport(ctx);
  const labels={submitted:'Đã nộp',active:'Đang thi',absent:'Vắng',cancelled:'Đã hủy'};
  const sheets=[{name:'Bảng điểm',rows:[['Học sinh','Lớp','Trạng thái','Điểm / 10','Giữa kỳ / 10','Cuối kỳ / 10','Trung bình cộng / 10','Cảnh báo','Nộp lúc (VN)'],
    ...report.students.map(row=>[row.name,report.room.className,labels[row.status]??row.status,
      row.score==null?'':roundMark(row.score),
      ...['midterm','final','average'].map(key=>row.termMarks[key].score??row.termMarks[key].label),row.violations,row.finishedAt?new Date(row.finishedAt).toLocaleString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh'}):''])]},
    {name:'Ma trận',rows:[['Năng lực','Mức độ','Đúng','Tổng','% đúng'],
      ...Object.entries(report.assessment.matrix).flatMap(([competency,levels])=>Object.entries(levels)
        .map(([level,cell])=>[competency,level,cell.correct,cell.total,cell.percent==null?'':Number(cell.percent.toFixed(2))]))]}];
  return {filename:'bang-diem-'+report.room.id+'.xlsx',base64:workbook(sheets).toString('base64')};
}
async function publishResults(ctx) {
  const {room,attempts:rows}=await attempts.settleRoom(ctx,await rooms.own(ctx));
  if (room.status==='published') return {ok:true};
  if (room.status!=='finished' || rows.some(a=>a.status==='active'))
    fail(409,'Chỉ công bố sau khi kết thúc phòng và mọi bài đã khóa.');
  await rooms.writeEvent(ctx,room,{status:'published',publishedAt:ctx.now},'publishResults');
  return {ok:true};
}
async function setAnswerVisibility(ctx) {
  const room=await rooms.own(ctx);
  if (room.status!=='published' || typeof ctx.data.visible!=='boolean')
    fail(409,'Cần công bố điểm trước khi đổi chế độ xem đáp án.');
  await rooms.writeEvent(ctx,room,{answersVisible:ctx.data.visible},'answerVisibility',{visible:ctx.data.visible});
  return {ok:true};
}
async function getMyOfficialResults(ctx,attemptRows,summaryOnly=false) {
  requireRole(ctx.user,'student');
  const repo=repository(ctx.db);
  const rows=(attemptRows??await repo.list('attempts',ctx.user.id)).filter(a=>a.mode==='official' && a.schemaVersion===2 &&
    a.status==='submitted' && a.result && (!ctx.data.roomId || a.roomId===ctx.data.roomId));
  const {from,to,term,period,schoolYear}=ctx.data;
  if (from!==undefined && !Number.isSafeInteger(from) || to!==undefined && !Number.isSafeInteger(to) ||
      from!==undefined && to!==undefined && from>=to) fail(400,'Khoảng thời gian kiểm tra không hợp lệ.');
  if (term!==undefined&&!TERMS.includes(term)||period!==undefined&&period!=='latest'&&
      (typeof period!=='string'||!/^\d{4}-[12]$/.test(period)))
    fail(400,'Kỳ kiểm tra hoặc học kỳ chưa hợp lệ.');
  if (schoolYear!==undefined&&(typeof schoolYear!=='string'||!/^\d{4}$/.test(schoolYear)))
    fail(400,'Năm học chưa hợp lệ.');
  const candidates=await Promise.all(rows.map(a=>repo.get('assignments',a.roomId)));
  const visible=rows.map((a,i)=>[a,candidates[i]]).filter(([,room])=>room&&room.status!=='cancelled' &&
    (from===undefined || timestamp(room.startsAt)>=from) && (to===undefined || timestamp(room.startsAt)<to))
    .sort(([a],[b])=>timestamp(b.finishedAt)-timestamp(a.finishedAt));
  const allPeriods=[...new Set(visible.map(([,room])=>examPeriod(room).period).filter(Boolean))].sort().reverse();
  const years=[...new Set(allPeriods.map(key=>key.slice(0,4)))];
  const periods=allPeriods.filter(key=>!schoolYear||key.startsWith(schoolYear+'-'));
  const selectedPeriod=period==='latest'?periods[0]:period;
  const selected=visible.filter(([,room])=>{
    const info=examPeriod(room);
    return (!schoolYear||info.schoolYear===schoolYear)&&(!selectedPeriod||info.period===selectedPeriod)&&(!term||info.term===term);
  });
  const published=selected.filter(([,room])=>room.status==='published');
  if (summaryOnly) return {results:published.slice(0,5).map(([a])=>resultRow(a))};
  const pending=selected.filter(([,room])=>room.status!=='published').map(([a,room])=>({
    id:a.id,roomId:room.id,title:room.title,finishedAt:a.finishedAt,className:room.className,...examPeriod(room)
  }));
  return {results:published.map(([a,room])=>studentResult(a,room)),pending,years,periods,selectedPeriod,
    assessment:aggregate(published.flatMap(([a])=>a.result.units??[]))};
}
async function getExamSummary(ctx) {
  if (ctx.user.role==='admin') return {rooms:[],recentResults:[]};
  const attemptRows=ctx.user.role==='student'?repository(ctx.db).list('attempts',ctx.user.id):undefined;
  const [roomData,official]=await Promise.all([rooms.listExamRooms(ctx,attemptRows),
    attemptRows?attemptRows.then(rows=>getMyOfficialResults({...ctx,data:{}},rows,true)):null]);
  const rows=roomData.rooms;
  const recentResults=official?official.results.slice(0,5)
    .map(({id,title,score,finishedAt,roomId})=>({id,title,score,finishedAt,roomId})):[];
  return {rooms:rows.filter(r=>['scheduled','waiting','active'].includes(r.status)).sort((a,b)=>a.startsAt-b.startsAt),recentResults};
}
module.exports={getExamSummary,getClassExamReportIndex,getExamReport,getAttemptDetail,exportExamReport,publishResults,setAnswerVisibility,getMyOfficialResults};
