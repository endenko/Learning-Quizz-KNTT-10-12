'use strict';
const {hash}=require('../db');
const {gradeOf}=require('../grade-course');
const {parseVideo}=require('../learn');
const {safeUrl}=require('../sanitize');
const {fail}=require('../core/http');
const {repository}=require('../core/repository');
const {listScopedClasses,requireClass,requireRole}=require('../core/permissions');
const {lessonFor}=require('./catalog');

const kind='lesson-plan';
const idFor=(c,id)=>'lesson-plan:'+hash(JSON.stringify([c.id,c.ownerId,id]));
function present(row) {
  if (row?.kind!==kind || !row.enabled || row.deleted) return null;
  const {title,goals,body,video,videoUrl,ownerName,updatedAt}=row;
  return {title,goals,body,video,videoUrl,ownerName,updatedAt};
}
async function classLesson(ctx,id) {
  if (ctx.user.role!=='student') return null;
  const [c]=await listScopedClasses(ctx);
  return c?.ownerId ? present(await ctx.db('get','materials',idFor(c,id))) : null;
}
async function editingScope(ctx) {
  requireRole(ctx.user,'teacher');
  const c=await requireClass(ctx,ctx.data.classId);
  return {c,lesson:lessonFor(gradeOf(c.name),ctx.data.lessonId)};
}
async function getLessonPlan(ctx) {
  const {c,lesson}=await editingScope(ctx);
  const row=await ctx.db('get','materials',idFor(c,lesson.id));
  return {plan:present(row),version:row?._version??null};
}
function content(value,label,maxLength) {
  if (typeof value!=='string' || value.length>maxLength) fail(400,label+' tối đa '+maxLength+' ký tự.');
  return value.trim();
}
async function saveLessonPlan(ctx) {
  const {c,lesson}=await editingScope(ctx);
  const repo=repository(ctx.db),id=idFor(c,lesson.id);
  const old=await repo.get('materials',id);
  if ((ctx.data.version??null)!==(old?._version??null)) fail(409,'Bài giảng đã thay đổi. Hãy tải lại trước khi chỉnh sửa.');
  if (ctx.data.reset===true) {
    if (!old || !old.enabled) return {plan:null,version:old?._version??null};
    const row=await repo.scopedPut(ctx.user,'materials',{...old,enabled:false,updatedAt:ctx.now});
    return {plan:null,version:row._version};
  }
  const {data}=ctx;
  const title=content(data.title??'','Tiêu đề',150);
  const goals=content(data.goals??'','Mục tiêu',3000);
  const body=content(data.body??'','Bài giảng',20000);
  const link=content(data.videoUrl??'','Liên kết video',500);
  const videoUrl=/^https?:\/\//i.test(link)?safeUrl(link):null;
  const video=videoUrl&&parseVideo(videoUrl);
  if (link&&!video) fail(400,'Dùng liên kết trực tiếp của video YouTube hoặc Vimeo.');
  if (!title&&!goals&&!body&&!video) fail(400,'Hãy nhập nội dung hoặc chọn video cho bài giảng.');
  const row=await repo.scopedPut(ctx.user,'materials',{
    id,kind,schemaVersion:2,enabled:true,classId:c.id,className:c.name,classNames:[c.name],lessonId:lesson.id,
    ownerId:ctx.user.id,ownerName:ctx.user.name,title,goals,body,video,videoUrl:videoUrl||'',
    createdAt:old?.createdAt??ctx.now,updatedAt:ctx.now
  },old?._version??null);
  return {plan:present(row),version:row._version};
}
module.exports={classLesson,getLessonPlan,saveLessonPlan};
