'use strict';
const {fail} = require('./http');

function requireRole(user,...roles) {
  if (!roles.flat().includes(user.role)) fail(403,'Bạn không có quyền thực hiện thao tác này.');
}
async function listScopedClasses({db,user},includeArchived = false) {
  const rows = user.role === 'teacher'
    ? await db('list_in','classes','ownerId',{values:[user.id]})
    : await db('list','classes');
  return rows.filter(c => (includeArchived && user.role === 'admin' || !c.disabled) &&
    (user.role === 'admin' || (user.role === 'teacher' ? c.ownerId === user.id : c.name === user.className)));
}
function canViewClassReport(user,c) {
  return user.role==='teacher' && (c.ownerId===user.id ||
    Array.isArray(c.reportViewerIds) && c.reportViewerIds.includes(user.id));
}
async function listReportClasses(ctx) {
  requireRole(ctx.user,'teacher');
  const rows=await ctx.db('list','classes');
  return rows.filter(c=>!c.disabled && canViewClassReport(ctx.user,c));
}
async function requireClass(ctx,id,{report=false}={}) {
  const c = typeof id === 'string' && id ? await ctx.db('get','classes',id) : null;
  const {user}=ctx;
  if (!c || c.id!==id || c.disabled || !(user.role==='admin' ||
      (user.role==='teacher' && (report ? canViewClassReport(user,c) : c.ownerId===user.id)) ||
      (user.role==='student' && c.name===user.className))) fail(403,'Lớp nằm ngoài phạm vi được phân quyền hoặc đã lưu trữ.');
  return c;
}
async function requireStudent(ctx,id) {
  const student = await ctx.db('get','users',id);
  if (!student || student.role !== 'student') fail(404,'Không tìm thấy học sinh.');
  if (ctx.user.role !== 'admin' && !(await listScopedClasses(ctx)).some(c => c.name === student.className))
    fail(403,'Học sinh thuộc lớp khác.');
  return student;
}
module.exports = {requireRole,listScopedClasses,listReportClasses,requireClass,requireStudent};
