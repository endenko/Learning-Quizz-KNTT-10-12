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
  const skills=['NLa','NLb','NLc','NLd','NLe'];
  const project=projectItems(grade,track,semester,term,scope);
  const bank=across(scope.map(l=>deckFor(grade,l.id).mc.filter(q=>balanced(q.options))));
  const candidates=[...bank,...project.questions];
  const seen=new Set(),mcq=[];
  // Eight MCQs and four statements per competency. Split TH/VD quotas across the five groups.
  for(const [i,skill] of skills.entries()) {
    const quota=[4,i<2?3:2,i<2?1:2];
    for(const [j,level] of levels.entries()){
      const pool=candidates.filter(q=>q.competency===skill&&q.level===level);
      let count=0;
      for(const q of pool){
        if(seen.has(q.question)) continue;
        seen.add(q.question);mcq.push({...q,score:.125});
        if(++count===quota[j]) break;
      }
      if(count!==quota[j]) throw Error('Thiếu câu '+skill+' '+level);
    }
  }
  const tf=skills.map((skill,i)=>{
    for(const l of scope.slice().reverse()){
      const q=deckFor(grade,l.id).tf(semester+'-'+term+'-balanced-'+i,['NB','NB',i<3?'TH':'VD',i<3?'TH':'VD'],i%2);
      if(q.statements.every(s=>s.competency===skill)) return q;
    }
    return project.groups[i];
  });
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
