'use strict';
const G=require('../grade-course');
const {deckFor,balanced}=require('../kntt-bank');
const {requireRole}=require('../core/permissions');
const {fail}=require('../core/http');
const {projectItems}=require('./project-items');
const levels=['NB','TH','VD'];
const plan={mcq:[20,12,8],tf:[10,6,4]};

function countsMatch(rows,expected) {
  return levels.every((level,i)=>rows.filter(q=>q.level===level).length===expected[i]);
}
function matchesTermMatrix(questions) {
  if (!Array.isArray(questions) || questions.length!==45) return false;
  const mc=questions.filter(q=>q?.type==='mcq'), tf=questions.filter(q=>q?.type==='tf');
  return mc.length===40 && tf.length===5 && countsMatch(mc,plan.mcq) &&
    tf.every(q=>q.statements?.length===4) && countsMatch(tf.flatMap(q=>q.statements),plan.tf);
}

function across(lists) {
  const rows=[];
  for (let i=0;lists.some(list=>list.length>i);i++) {
    for (const list of lists) if (list[i]) rows.push(list[i]);
  }
  return rows;
}
function build(grade,track,semester,term) {
  const book=G.lessonsFor(grade,track);
  const section=book.filter(l=>l.semester===semester);
  const scope=term==='midterm'?section.slice(0,Math.ceil(section.length/2)):section;
  const plans=levels.map((level,i)=>[level,plan.mcq[i]]);
  const seen=new Set();
  const mcq=plans.flatMap(([level,count])=>{
    const candidates=across(scope.map(l=>deckFor(grade,l.id).mc
      .filter(q=>q.level===level && balanced(q.options))));
    const selection=[];
    for (const q of candidates) {
      if (selection.length===count) break;
      if (seen.has(q.question)) continue;
      seen.add(q.question);selection.push({...q,score:.125});
    }
    if (selection.length!==count) throw Error('Thiếu câu '+level+' trong đề '+grade+' '+track+' '+semester+' '+term);
    return selection;
  });
  const available=scope.filter(l=>deckFor(grade,l.id).mc.some(q=>q.level==='VD'));
  const tf=Array.from({length:5},(_,i)=>{
    const l=available[Math.floor(i*available.length/5)];
    return deckFor(grade,l.id).tf(semester+'-'+term+'-'+i,['NB','NB',...Array(2).fill(i<3?'TH':'VD')],i%2);
  });
  // Replace only surplus items at the same cognitive level, after counting individual T/F statements.
  const units=[...mcq,...tf.flatMap(q=>q.statements)];
  const counts=Object.fromEntries(['NLa','NLb','NLc','NLd','NLe'].map(k=>[k,units.filter(u=>u.competency===k).length]));
  for (const item of projectItems(grade,track,semester,term,scope.at(-1))) {
    if (counts[item.competency]>=3) continue;
    const index=mcq.findIndex(q=>q.level===item.level&&counts[q.competency]>3);
    if (index<0) throw Error('Không đủ câu thay thế ở mức '+item.level);
    counts[mcq[index].competency]--;
    mcq[index]=item;
    counts[item.competency]++;
  }
  const title=(term==='midterm'?'Giữa kỳ':'Cuối kỳ')+' '+semester+' · Tin học '+grade+' · '+(track==='core'?'Kết nối tri thức':G.tracks[track]);
  return {id:[grade,track,semester,term].join('-'),grade,track,semester,term,title,
    from:scope[0].number,to:scope.at(-1).number,questions:[...mcq,...tf]};
}
const specs=[10,11,12].flatMap(g=>G.editionsFor(g).flatMap(t=>['1','2'].flatMap(s=>['midterm','final'].map(k=>[g,t,s,k]))));
let cache;
function templates() {return cache??=specs.map(args=>build(...args));}
function findTemplate(id) {return templates().find(template=>template.id===id);}
async function listTermTemplates(ctx) {
  requireRole(ctx.user,'teacher');
  return {templates:templates().map(({questions,...summary})=>summary)};
}
async function getTermTemplate(ctx) {
  requireRole(ctx.user,'teacher');
  const template=findTemplate(ctx.data.templateId);
  if (!template) fail(404,'Không tìm thấy đề mẫu.');
  return {template};
}
module.exports={listTermTemplates,getTermTemplate,findTemplate,matchesTermMatrix,get termTemplates(){return templates();}};
