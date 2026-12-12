(() => {
  'use strict';
  const LQ=window.LQ;
  const levels=['NB','TH','VD'], competencies=['NLa','NLb','NLc','NLd','NLe'];
  const make=(type,id)=>type==='mcq'
    ? {id,type,question:'',options:['','','',''],answer:null,level:'NB',competency:null,score:.25,topic:null,lesson:null}
    : {id,type,scenario:'',statements:[...'abcd'].map(label=>({label,text:'',answer:null,level:'NB',competency:null})),score:1,topic:null,lesson:null};
  LQ.questionEditor=function(initial,{official=false}={}) {
    const {el,button,field,input}=LQ.ui,ui=LQ.ui;
    const questions=structuredClone(initial);
    const list=el('div',{class:'stack'}),totals=el('p',{class:'hint',role:'status'});
    const jump=ui.select('question-jump',[]);
    jump.onchange=()=>{
      if (jump.value==='') return;
      const question=list.children[Number(jump.value)];
      if (question) {
        question.open=true;question.querySelector('summary').focus();
        question.scrollIntoView({block:'nearest'});
      }
      jump.value='';
    };
    const updateTotal=()=>{totals.textContent=questions.length+' câu · '+ui.score(questions.reduce((sum,q)=>sum+(q.score??0),0))+(official?' / 10 điểm':' điểm gốc');};
    function dynamic(control,action) {control.addEventListener('input',()=>action(control.value));return control;}
    const text=(label,value,callback)=>field(label,dynamic(el('textarea',{rows:2,required:true},value??''),callback));
    const short=(label,value,callback)=>field(label,dynamic(input('',{required:true,value:value??''}),callback));
    const choose=(name,label,rows,value,callback)=>field(label,dynamic(ui.select(name,rows,value),callback));
    function tags(q,key) {
      return el('div',{class:'assessment-fields'},
        choose(key+'level','Mức độ',[['','Chọn mức độ'],...levels.map(v=>[v,v])],q.level??'',v=>{q.level=v;}),
        choose(key+'nl','Năng lực',[['','Chọn năng lực'],...competencies.map(v=>[v,v])],q.competency??'',v=>{q.competency=v||null;}));
    }
    function draw() {
      updateTotal();
      if (official) {
        jump.disabled=!questions.length;
        jump.replaceChildren(el('option',{value:''},'Chọn câu'),...questions.map((q,i)=>el('option',{value:i},
          'Câu '+(i+1)+' · '+((q.question??q.scenario)||'Chưa nhập nội dung').slice(0,65))));
      }
      list.replaceChildren(...questions.map((q,i)=>{
        const key=q.id+'-'+i;
        const body=q.type==='mcq'
          ? [text('Nội dung',q.question,v=>{q.question=v;}),el('div',{class:'assessment-fields'},
            ...q.options.map((option,k)=>short('Phương án '+'ABCD'[k],option,v=>{q.options[k]=v;}))),
            choose(key+'answer','Đáp án đúng',[['','Chọn đáp án'],...[...'ABCD'].map((v,k)=>[k,v])],q.answer??'',v=>{q.answer=v===''?null:Number(v);}),tags(q,key)]
          : [text('Tình huống',q.scenario,v=>{q.scenario=v;}),q.statements.map(s=>el('fieldset',{class:'assessment-statement'},
            el('legend',{},'Ý '+s.label),text('Nhận định',s.text,v=>{s.text=v;}),
            choose(key+s.label,'Đáp án',[['','Chọn Đ/S'],[true,'Đúng'],[false,'Sai']],s.answer??'',v=>{s.answer=v===''?null:v==='true';}),tags(s,key+s.label)))];
        return el('details',{class:'assessment-item',open:i===questions.length-1},el('summary',{},'Câu '+(i+1)+' · '+(q.type==='mcq'?'Trắc nghiệm':'Đúng/sai')),
          el('div',{class:'stack'},body,el('div',{class:'assessment-fields'},
            field('Điểm',dynamic(input('',{type:'number',min:.01,max:10,step:'any',required:true,value:q.score??''}),v=>{q.score=v?Number(v):null;updateTotal();})),
            official&&field('Chủ đề (tùy chọn)',dynamic(input('',{value:q.topic??'',maxlength:10}),v=>{q.topic=v.trim()||null;})),
            official&&field('ID bài học (tùy chọn)',dynamic(input('',{value:q.lesson??'',type:'number',min:1}),v=>{q.lesson=v?Number(v):null;}))),
          field('Lời giải (tùy chọn)',dynamic(el('textarea',{rows:2,maxlength:3000},q.explanation??''),v=>{q.explanation=v;})),
          button('Xóa câu',()=>{questions.splice(i,1);draw();},'danger')));
      }));
    }
    const append=type=>{questions.push(make(type,crypto.randomUUID()));draw();};
    const actions=el('div',{class:'row'},button('Thêm câu trắc nghiệm',()=>append('mcq')),button('Thêm câu đúng/sai',()=>append('tf')));
    const container=el('div',{class:'stack'},totals,official&&field('Đi tới câu',jump),list,actions);
    container.addEventListener('invalid',event=>{const details=event.target.closest('details');if (details) details.open=true;},true);
    draw();
    return {container,questions};
  };
})();
