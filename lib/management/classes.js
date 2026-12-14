'use strict';
const {randomUUID} = require('node:crypto');
const {fail,stringField} = require('../core/http');
const {repository} = require('../core/repository');
const {requireRole,requireClass,requireStudent,listScopedClasses,listReportClasses} = require('../core/permissions');

function classDTO(c) {return {id:c.id,name:c.name,ownerId:c.ownerId || null,disabled:!!c.disabled,version:c._version};}
async function listClasses(ctx) {
  const rows=await listScopedClasses(ctx,true);
  const classes=rows.map(c=>({...classDTO(c),...(ctx.user.role==='admin'&&{reportViewerIds:c.reportViewerIds??[]})}));
  return {classes:classes.sort((a,b)=>a.name.localeCompare(b.name,'vi',{numeric:true}))};
}
async function getReportClasses(ctx) {
  const rows=await listReportClasses(ctx);
  return {classes:rows.map(c=>({...classDTO(c),canManage:c.ownerId===ctx.user.id}))
    .sort((a,b)=>a.name.localeCompare(b.name,'vi',{numeric:true}))};
}
async function listTeachers(ctx) {
  requireRole(ctx.user,'admin','teacher');
  const users = await ctx.db('list','users');
  return {teachers:users.filter(u => u.role === 'teacher' && !u.locked).map(({id,name}) => ({id,name}))};
}
async function listClassStudents(ctx) {
  requireRole(ctx.user,'admin','teacher');
  const c = await requireClass(ctx,ctx.data.classId);
  const rows = await ctx.db('list_in','users','className',{values:[c.name]});
  return {students:rows.filter(u => u.role === 'student').map(({id,name,className}) => ({id,name,className}))};
}
async function saveClass(ctx) {
  requireRole(ctx.user,'admin');
  const {classId,version} = ctx.data;
  const name = stringField(ctx.data.name,'Tên lớp',50).replace(/\s+/g,' ');
  const repo = repository(ctx.db);
  const old = classId ? await requireClass(ctx,classId) : null;
  if (old && old.name !== name) fail(400,'Tên lớp gắn với lịch sử học tập. Hãy tạo lớp mới và chuyển học sinh.');
  if (!old && (await repo.list('classes')).some(c => c.name.toLocaleLowerCase('vi') === name.toLocaleLowerCase('vi')))
    fail(409,'Tên lớp đã tồn tại.');
  const doc = old || {id:randomUUID(),name,disabled:false,ownerId:null,schemaVersion:2};
  return {class:classDTO(await repo.scopedPut(ctx.user,'classes',doc,version ?? doc._version ?? null))};
}
async function archiveClass(ctx) {
  requireRole(ctx.user,'admin');
  const c = await requireClass(ctx,ctx.data.classId);
  await repository(ctx.db).scopedPut(ctx.user,'classes',{...c,disabled:true},ctx.data.version ?? c._version);
  return {ok:true};
}
async function assignTeacher(ctx) {
  requireRole(ctx.user,'admin');
  const c = await requireClass(ctx,ctx.data.classId);
  const id = ctx.data.ownerId;
  if (id !== null) {
    const teacher = typeof id === 'string' && await ctx.db('get','users',id);
    if (!teacher || teacher.role !== 'teacher' || teacher.locked) fail(400,'Hãy chọn giáo viên đang hoạt động.');
  }
  const selected=ctx.data.reportViewerIds;
  if (selected!==undefined && (!Array.isArray(selected) || selected.length>2 ||
      selected.some(viewer=>typeof viewer!=='string'||!viewer||viewer===id) || new Set(selected).size!==selected.length))
    fail(400,'Chọn tối đa hai giáo viên xem báo cáo, khác giáo viên phụ trách.');
  if (selected!==undefined) {
    const viewers=await Promise.all(selected.map(viewer=>ctx.db('get','users',viewer)));
    if (viewers.some(viewer=>viewer?.role!=='teacher'||viewer.locked))
      fail(400,'Giáo viên xem báo cáo phải có tài khoản đang hoạt động.');
  }
  const viewerIds=selected??c.reportViewerIds?.filter(viewer=>viewer!==id);
  const doc = await repository(ctx.db).scopedPut(ctx.user,'classes',
    {...c,ownerId:id,...(viewerIds&&{reportViewerIds:viewerIds})},ctx.data.version ?? c._version);
  return {class:{...classDTO(doc),reportViewerIds:doc.reportViewerIds??[]}};
}
async function moveStudent(ctx) {
  requireRole(ctx.user,'admin');
  const [c,s] = await Promise.all([requireClass(ctx,ctx.data.classId),requireStudent(ctx,ctx.data.userId)]);
  if (s.className !== c.name) await repository(ctx.db).scopedPut(ctx.user,'users',{...s,className:c.name,sessionVersion:randomUUID()});
  return {ok:true};
}
async function adminOverview(ctx) {
  requireRole(ctx.user,'admin');
  const [users,classes] = await Promise.all([ctx.db('list','users'),ctx.db('list','classes')]);
  const active=classes.filter(c=>!c.disabled);
  const teachers=users.filter(u=>u.role==='teacher'),students=users.filter(u=>u.role==='student');
  const summary={teachers:teachers.length,students:students.length,classes:active.length};
  if (ctx.data?.includeRoster===true) {
    const sizes=Map.groupBy(students,s=>s.className);
    const names=new Map(teachers.filter(t=>!t.locked).map(t=>[t.id,t.name]));
    summary.roster=active.map(c=>({id:c.id,name:c.name,size:sizes.get(c.name)?.length||0,
      teacher:names.get(c.ownerId)||null})).sort((a,b)=>a.name.localeCompare(b.name,'vi',{numeric:true}));
  }
  return summary;
}
module.exports = {listClasses,getReportClasses,listTeachers,listClassStudents,saveClass,archiveClass,assignTeacher,moveStudent,adminOverview};
