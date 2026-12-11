'use strict';
const {LEVELS,COMPETENCIES}=require('./question-schema');
const {timestamp}=require('../core/repository');
const titles=new Map(require('../grade-course').allLessons.map(l=>[l.id,l.title]));
function summarize(rows) {
  const total=rows.length,correct=rows.filter(u=>u.correct).length;
  return {total,correct,percent:total?100*correct/total:null,lowSample:total>0 && total<3};
}
function groups(units,key,keys) {
  const entries=new Map(keys?.map(value=>[value,[]]));
  for (const unit of units) {
    const value=unit[key];
    if (value==null || keys && !entries.has(value)) continue;
    if (!entries.has(value)) entries.set(value,[]);
    entries.get(value).push(unit);
  }
  return Object.fromEntries([...entries].map(([value,rows])=>[value,summarize(rows)]));
}
function aggregate(units) {
  return {levels:groups(units,'level',LEVELS),competencies:groups(units,'competency',COMPETENCIES),
    matrix:Object.fromEntries(COMPETENCIES.map(key=>[key,groups(units.filter(u=>u.competency===key),'level',LEVELS)])),
    topics:groups(units,'topic'),lessons:groups(units,'lesson')};
}
function unitCounts(units) {
  return units.reduce((out,u)=>{
    out.total++;
    if (u.correct) out.correct++;
    else if (u.selected==null) out.blank++;
    else out.wrong++;
    return out;
  },{total:0,correct:0,wrong:0,blank:0});
}
function questionAnalysis(units) {
  const byUnit=Map.groupBy(units,u=>JSON.stringify([u.questionId,u.label??null]));
  return [...byUnit.values()].map(group=>{
    const {questionId,label,question,level,competency}=group[0];
    return {questionId,label,question,level,competency,...unitCounts(group)};
  }).sort((a,b)=>(b.wrong+b.blank)-(a.wrong+a.blank));
}
function latestPractice(attempts) {
  const recent=new Map();
  const time=a=>timestamp(a.finishedAt)||timestamp(a.startedAt);
  for (const row of attempts) {
    if (row.lessonId==null || row.status && row.status!=='submitted') continue;
    const key=String(row.lessonId),prior=recent.get(key);
    if (!prior || time(row)>time(prior) || time(row)===time(prior) && String(row.id)>String(prior.id)) recent.set(key,row);
  }
  return [...recent.values()];
}
function suggestReview(units) {
  const wrong=new Map();
  for (const u of units) if (!u.correct && u.lesson!=null) {
    const id=Number(u.lesson);
    wrong.set(id,(wrong.get(id)||0)+1);
  }
  return [...wrong].map(([lessonId,count])=>({lessonId,title:titles.get(lessonId)||'Ôn lại bài',wrong:count}))
    .sort((a,b)=>b.wrong-a.wrong);
}
module.exports={aggregate,latestPractice,suggestReview,unitCounts,questionAnalysis};
