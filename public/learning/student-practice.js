(() => {
  'use strict';
  const LQ=window.LQ;
  const answerText=(u,v) => v==null?'Bỏ trống':u.type==='tf'?(v?'Đúng':'Sai'):u.options?.[v]??String(v);
  function reviewPage(data,ui,navigate,returnScope) {
    const {el,card,button}=ui;
    const {statBars,points}=LQ.assessment??{};
    const rows=data.review.map(u => el('details',{class:'review-item'},el('summary',{},el('span',{class:u.correct?'badge':'badge warn'},u.correct?'Đúng':u.selected==null?'Bỏ trống':'Sai'), ' ',u.question || u.questionId),
      el('p',{},'Bạn chọn: '+answerText(u,u.selected)),el('p',{},'Đáp án: '+answerText(u,u.answer)),u.explanation?el('p',{class:'hint'},u.explanation):null));
    const wrong=data.review.filter(u=>!u.correct),list=el('div',{class:'stack'},rows);
    const wrongOnly=ui.input('wrong-only',{type:'checkbox'});
    wrongOnly.onchange=()=>rows.forEach((row,i)=>{row.hidden=wrongOnly.checked&&data.review[i].correct;});
    const solutions=card('Đáp án và lời giải',el('label',{class:'assessment-check'},wrongOnly,'Chỉ hiện câu sai hoặc bỏ trống'),list);
    const lessonTopics=data.reviewSuggestions??[],levels=data.assessment?.levels??{};
    const weak=Object.entries(levels).filter(([,row])=>row.total&&row.correct<row.total).sort((a,b)=>a[1].percent-b[1].percent)[0];
    const hint=weak?{NB:'Ôn lại khái niệm',TH:'Củng cố cách giải thích',VD:'Thử thêm câu vận dụng'}[weak[0]]:null;
    const score=(points??ui.score)(data.result.score);
    return [el('section',{class:'card practice-result-head'},
      el('div',{class:'stack'},el('h2',{},'Đã nộp bài luyện'),el('p',{},data.title||'Kết quả luyện tập'),
        el('p',{class:'hint'},'Điểm gốc '+ui.score(data.result.raw)+' / '+ui.score(data.result.max))),
      el('div',{class:'practice-score-dial',style:'--score-fill:'+Math.max(0,Math.min(100,data.result.score*10))+'%'},
        el('div',{},el('strong',{},score),el('span',{},'/ 10 điểm')))),
      el('div',{class:'assessment-metrics practice-response-counts'},
        ui.metric('Đúng',data.counts.correct),ui.metric('Sai',data.counts.wrong),ui.metric('Bỏ trống',data.counts.blank)),
      statBars&&el('div',{class:'assessment-report-grid'},
        card('Mức độ nhận thức',statBars(data.assessment,'levels',{layout:'stacked'})),
        card('Năng lực được đánh giá trong bài',statBars(data.assessment,'competencies',{onlyMeasured:true,layout:'stacked'}))),
      card('Em cần ôn tập thêm',el('p',{},wrong.length?
        (hint?hint+' · ':'')+wrong.length+' câu hoặc ý sai hay bỏ trống.':'Em đã làm đúng tất cả câu và ý trong lượt này.'),
        lessonTopics.length>0&&el('ul',{class:'assessment-review-links'},lessonTopics.map(r=>el('li',{},
          button(r.title,()=>navigate('lessons',{lessonId:r.lessonId})),el('span',{},r.wrong+' câu hoặc ý cần ôn')))),
        el('div',{class:'row'},
          wrong.length>0&&button('Xem câu sai',()=>{
            wrongOnly.checked=true;wrongOnly.onchange();wrongOnly.focus();
          },'primary'),data.lessonId&&button('Ôn lại lý thuyết',()=>navigate('lessons',{lessonId:data.lessonId})),
          button('Luyện lại',()=>navigate('practice',{lessonId:data.materialId?undefined:data.lessonId||undefined,
            materialId:data.materialId,topic:data.topic||undefined,track:data.track||undefined,
            resultsTrack:returnScope.track,resultsLesson:returnScope.lessonId})),
          button('Xem lịch sử',()=>navigate('results',{...returnScope,history:'1'})))),
      solutions].filter(Boolean);
  }
  LQ.registerPage('student','practice',async ctx => {
    const {root,ui,api,navigate,user,params}=ctx, {el,card,button}=ui, grade=ui.grade(user);
    const returnScope={tab:'practice',track:params.resultsTrack,lessonId:params.resultsLesson};
    root.classList.add('learning-page');
    if (!params.attemptId) {
      if (params.materialId) {
        const {materials}=await api('listMaterials');
        const exercise=materials.find(m=>m.id===params.materialId&&m.kind==='exercise'&&m.questionCount>0);
        if (!exercise) {root.replaceChildren(ui.empty('Bài tập không còn được giao cho lớp của em.'),
          button('Về Luyện tập',()=>navigate('practice')));return;}
        const requestId=crypto.randomUUID();
        root.replaceChildren(button('Về Luyện tập',()=>navigate('practice')),
          card(exercise.title,el('p',{class:'hint'},exercise.questionCount+' câu · Bài tập giáo viên giao'),
            LQ.materialContent(exercise),button('Bắt đầu làm bài',async()=>{
              const data=await api('startPractice',{grade,materialId:exercise.id,requestId});
              navigate('practice',{attemptId:data.attemptId,resultsTrack:returnScope.track,resultsLesson:returnScope.lessonId});
            },'primary')));
        return;
      }
      const [catalog,results,assigned]=await Promise.all([api('getLessons',{grade}),api('getPracticeResults',{grade}),
        api('listMaterials').catch(error=>({error}))]);
      const exercises=(assigned.materials??[]).filter(m=>m.kind==='exercise'&&m.questionCount>0);
      const initialTrack=catalog.lessons.find(l=>String(l.id)===String(params.lessonId))?.track;
      const track=ui.select('edition',catalog.tracks.map(t=>[t.id,t.title]),params.track||
        (initialTrack==='cs'?'cs':grade===10?'core':'ict'));
      const editions=new Map();
      const mode=ui.select('mode',[['lesson','Theo bài học'],['topic','Theo chủ đề']],params.topic?'topic':'lesson');
      const target=ui.select('target',[]);
      async function fill() {
        const wanted=track.value;
        if (!editions.has(wanted)) editions.set(wanted,api('getLessons',{grade,track:wanted}).catch(error=>{
          editions.delete(wanted);throw error;
        }));
        const edition=await editions.get(wanted);
        if (wanted!==track.value) return;
        const topic=mode.value==='topic';
        const rows=topic?Object.entries(edition.topics).map(([k,v]) => [k,k+' · '+v]):edition.lessons.map(l => [l.id,'Bài '+l.number+' · '+l.title]);
        target.replaceChildren(...rows.map(([id,text]) => el('option',{value:id},text)));
        const initial=topic?params.topic:params.lessonId;if (initial && rows.some(r => String(r[0])===String(initial))) target.value=initial;
      }
      await fill();
      let requestId=crypto.randomUUID();target.onchange=() => {requestId=crypto.randomUUID();};
      async function change() {
        requestId=crypto.randomUUID();target.disabled=true;
        try {await fill();} catch (error) {ui.toast(error.message,'bad');}
        finally {target.disabled=false;}
      }
      mode.onchange=change;track.onchange=change;
      const form=ui.form('Bắt đầu luyện tập',async () => {
        if (target.disabled || !target.value) return;
        const scope=mode.value==='topic'?{topic:target.value}:{lessonId:Number(target.value)};
        const data=await api('startPractice',{grade,track:track.value,...scope,requestId});
        navigate('practice',{attemptId:data.attemptId,resultsTrack:returnScope.track,resultsLesson:returnScope.lessonId});
      },catalog.tracks.length>1?ui.field('Định hướng',track):null,ui.field('Phạm vi luyện',mode),ui.field('Bài học hoặc chủ đề',target));
      const active=results.attempts.filter(a => a.status==='active');
      form.classList.add('practice-selector');
      root.replaceChildren(ui.panel('practice','Chọn bài luyện',
        el('div',{class:'practice-format'},el('span',{},ui.icon('exams'),'10 câu trắc nghiệm'),
          el('span',{},ui.icon('check'),'2 câu đúng/sai, mỗi câu có 4 ý')),form));
      if (exercises.length) root.append(card('Bài tập giáo viên giao',
        ui.table(['Bài tập','Số câu','Mở'],exercises.map(m=>[m.title,m.questionCount,button('Mở bài',()=>navigate('practice',{materialId:m.id}))]))));
      if (assigned.error) root.append(card('Bài tập giáo viên giao',el('p',{class:'error'},assigned.error.message),
        button('Tải lại',()=>LQ.router.render())));
      if (active.length) root.append(ui.panel('history','Đang làm',ui.table(['Bài luyện','Mở'],active.map(a => [a.title,button('Tiếp tục',() => navigate('practice',{attemptId:a.id}))]))));
      return;
    }
    let doc=await api('getPracticeAttempt',{attemptId:params.attemptId});
    if (doc.status==='submitted') {root.replaceChildren(...reviewPage(doc,ui,navigate,returnScope));return;}
    let index=0, busy=false;
    function draw() {
      const q=doc.questions[index], chosen=doc.answers[q.id],status=el('small',{class:'hint',role:'status'});
      const form=el('fieldset',{class:'options'},el('legend',{},q.type==='mcq'?q.question:q.scenario));
      async function save(value) {
        if (busy) return;
        busy=true;form.disabled=true;status.textContent='Đang lưu…';
        try {
          const res=await api('savePracticeAnswer',{attemptId:doc.attemptId,questionId:q.id,value,revision:doc.revision});
          doc.revision=res.revision;doc.answers[q.id]=q.type==='tf'?{...doc.answers[q.id],...value}:value;status.textContent='Đã lưu.';
        } catch(error) {
          if (error.status===409) {await LQ.router.render();ui.toast('Dữ liệu đã thay đổi. Đã tải lại lượt luyện.','bad');}
          else {draw();ui.toast('Chưa lưu được lựa chọn. '+error.message,'bad');}
        } finally {busy=false;form.disabled=false;}
      }
      function option(label,name,checked,value) {
        const input=el('input',{type:'radio',name,checked});input.addEventListener('change',() => save(value));
        return el('label',{class:'option'},input,el('span',{},label));
      }
      if (q.type==='mcq') {
        q.options.forEach(o => form.append(option(o.text,q.id,chosen===o.value,o.value)));
      } else {
        q.statements.forEach(s => form.append(el('div',{class:'tf-part'},el('p',{},s.label+') '+s.text),
          el('div',{class:'row'},option('Đúng',q.id+s.label,chosen?.[s.label]===true,{[s.label]:true}),
            option('Sai',q.id+s.label,chosen?.[s.label]===false,{[s.label]:false})))));
      }
      const step=k => {if (!busy) {index=k;draw();}};
      const previous=button('Câu trước',() => step(index-1));previous.disabled=index===0;
      const next=button('Câu sau',() => step(index+1));next.disabled=index===doc.questions.length-1;
      const submit=button('Nộp bài luyện',async () => {
        if (busy) {ui.toast('Đang lưu đáp án. Hãy chờ xác nhận.');return;}
        if (!ui.confirm('Nộp bài luyện? Các câu bỏ trống được tính là sai.')) return;
        busy=true;form.disabled=true;
        try {
          const result=await api('submitPractice',{attemptId:doc.attemptId,revision:doc.revision});
          root.replaceChildren(...reviewPage({...result,lessonId:doc.lessonId,topic:doc.topic,track:doc.track,materialId:doc.materialId},ui,navigate,returnScope));
        } catch(error) {if(error.status===409) await LQ.router.render();throw error;}
        finally {busy=false;form.disabled=false;}
      },'primary');
      root.replaceChildren(card(doc.title,el('div',{class:'row push'},el('span',{class:'badge'},'Câu '+(index+1)+' / '+doc.questions.length),status),
        form,el('div',{class:'row push'},el('div',{class:'row'},previous,next),submit)));
    }
    draw();
  });
})();
