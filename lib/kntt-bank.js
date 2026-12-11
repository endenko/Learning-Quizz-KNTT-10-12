'use strict';
const G=require('./grade-course');
const exercises=require('./kntt-exercises.json');
const legacyMC=require('./mcq-v3.json'),legacyTF=require('./tf-v3.json');
const {normalizeQuestion}=require('./shared/question-schema');

const decks=new Map();
const clean=text=>String(text).replace(/\*\*/g,'');
const length=text=>Array.from(text.trim()).length;
function balanced(options) {
  const sizes=options.map(length);
  return new Set(options.map(x=>x.trim().toLowerCase())).size===4 && Math.max(...sizes)<=Math.min(...sizes)*1.65+6;
}
function alternatives(value,candidates) {
  const pool=[...new Set(candidates.filter(other=>other.toLowerCase()!==value.toLowerCase()))];
  return pool.sort((a,b)=>Math.abs(length(a)-length(value))-Math.abs(length(b)-length(value))).slice(0,3);
}
const reviewedTasks={
  'kn-1009-vd1':'NLb','kn-1010-vd1':'NLd','kn-1011-vd1':'NLb',
  'kn-1106-vd1':'NLe','kn-1107-vd1':'NLd','kn-1108-vd1':'NLe','kn-1109-vd1':'NLb',
  'v3-l2-m13':'NLc','v3-l2-m18':'NLb','v3-l5-m18':'NLe','v3-l6-m15':'NLb','v3-l6-m19':'NLb','v3-l24-m13':'NLe'
};
function skill(l,{id,application=false}={}) {
  if (id&&Object.hasOwn(reviewedTasks,id)) return reviewedTasks[id];
  if (l.topic==='C') return 'NLb';
  const problemSolving=l.track==='cs'||l.grade===10&&l.topic==='E'||
    l.grade===11&&['D','F'].includes(l.topic)||l.grade===12&&l.topic==='D';
  return application&&problemSolving?'NLc':'NLa';
}
function rotate(options,answerIndex) {
  const [answer,...wrong]=options, ordered=wrong.slice();
  ordered.splice(answerIndex,0,answer);
  return ordered;
}
function sentence(term,definition) {return term+' — '+definition.replace(/^\p{Lu}/u,c=>c.toLocaleLowerCase('vi'));}
function makeBanks(grade) {
  const lessons=G.lessonsFor(grade), rows=G.theoryFor(grade).lessons;
  const facts=new Map(rows.map(r=>[r.id,r.terms.map(({term,def})=>({term:clean(term),def:clean(def)}))]));
  const common=rows.flatMap(r=>facts.get(r.id));
  const byLesson=new Map();
  for (const l of lessons) {
    const row=rows.find(r=>r.id===l.id), ref=facts.get(l.id), local=ref.slice(0,3);
    const nearby=lessons.filter(r=>r.id!==l.id && r.topic===l.topic && (r.track===l.track||r.track==='core'))
      .flatMap(r=>facts.get(r.id));
    const all=[...nearby,...common];
    const base={lesson:l.id,topic:l.topic};
    const id='kn-'+l.id+'-';
    const make=(code,level,question,options,explanation,competency=skill(l))=>{
      const answer=(l.number+code.length+code.charCodeAt(code.length-1))%4;
      return {id:id+code,type:'mcq',...base,level,question,options:rotate(options,answer),answer,explanation,competency};
    };
    const generated=local.flatMap((f,i)=>{
      const other=local[(i+1)%3];
      const termOptions=[f.term,...alternatives(f.term,all.map(x=>x.term))];
      const defOptions=[f.def,...alternatives(f.def,all.map(x=>x.def))];
      return [
        make('n'+i,'NB','Bài '+l.number+' · Khái niệm nào phù hợp với mô tả sau? '+f.def,termOptions,f.term+': '+f.def),
        make('t'+i,'TH','Khi áp dụng “'+f.term+'” trong bài '+l.number+', lựa chọn nào phù hợp?',defOptions,f.def),
        make('p'+i,'NB','Trong bảng ghi chú bài '+l.number+', mục “'+other.term+'” đã có. Em cần thêm mục nào cho nội dung sau? '+f.def,
          [f.term,...alternatives(f.term,all.map(x=>x.term).filter(term=>term!==other.term))],f.term+': '+f.def)
      ];
    });
    const exercise=row.exercise ?? exercises[grade]?.[l.number-1]?.split('|');
    if (exercise) {
      const [prompt,...options]=exercise;
      generated.push(make('vd1','VD',prompt,options,'Phương án phù hợp: '+options[0]+'.',skill(l,{id:id+'vd1',application:true})));
    }
    const legacy=(grade===12?[...legacyMC,...legacyTF]:G.gradeExams.filter(e=>e.grade===grade && e.kind==='lesson').flatMap(e=>e.mcq))
      .filter(q=>q.lesson===l.id);
    const original=legacy.filter(q=>q.type==='mcq' && balanced(q.options) && (grade===12||q.level==='VD'))
      .map(q=>normalizeQuestion({...q,competency:q.competency||skill(l,{id:q.id,application:q.level==='VD'})}));
    const duplicates=new Set();
    const mc=[...generated,...original].filter(q=>{
      const key=q.question.toLowerCase().trim();
      if (duplicates.has(key)) return false;
      duplicates.add(key);return true;
    });
    const draft=exercise?generated.at(-1):original.find(q=>q.level==='VD')||original.find(q=>q.level==='TH')||generated[1];
    function tf(suffix,levelSet,variant) {
      const wrongOptions=draft.options.filter((_,i)=>i!==draft.answer);
      const scenario='Ôn bài '+l.number+' · '+l.title+'. '+draft.question;
      let application=0;
      return {
        id:id+'tf-'+suffix,type:'tf',...base,score:1,scenario,
        statements:levelSet.map((level,i)=>{
          const label='abcd'[i];
          if (level==='VD') {
            const answer=(application+variant)%2===0;
            application++;
            const option=answer?draft.options[draft.answer]:wrongOptions[variant%wrongOptions.length];
            return {label,level,answer,competency:draft.competency,text:'Trong tình huống trên, phương án “'+option+'” đáp ứng yêu cầu.',
              explanation:draft.explanation};
          }
          const f=local[(i+variant)%3],other=local[(i+variant+1)%3],answer=(i+variant)%2===0;
          const text=level==='NB'?sentence(f.term,(answer?f:other).def)
            :'Mô tả “'+f.def.replace(/[.!?]$/,'')+'” có thể được ghi dưới mục “'+(answer?f:other).term+'”.';
          return {label,level,answer,competency:skill(l),text,explanation:f.term+': '+f.def};
        })
      };
    }
    const workbookTF=legacy.filter(q=>q.type==='tf').map(q=>({...q,statements:q.statements.map(p=>({
      ...p,competency:p.competency||skill(l,{application:p.level==='VD'})
    }))}));
    const practiceTF=[...workbookTF,tf('1',['NB','TH','VD','TH'],0),tf('2',['TH','VD','NB','VD'],1)];
    byLesson.set(l.id,{mc,tf,practiceTF});
  }
  return byLesson;
}
function deckFor(grade,lessonId) {
  if (!decks.has(grade)) decks.set(grade,makeBanks(grade));
  return decks.get(grade).get(lessonId);
}
function practiceQuestions(grade,lessonId) {
  const {mc,practiceTF}=deckFor(grade,lessonId);
  const priority=mc.filter(q=>balanced(q.options));
  return [...(priority.length>=10?priority:mc),...practiceTF].map(normalizeQuestion);
}
module.exports={deckFor,balanced,practiceQuestions};
