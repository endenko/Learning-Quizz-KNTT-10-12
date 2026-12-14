(() => {
  'use strict';
  const LQ=window.LQ;
  function rich(text) {
    return String(text || '').split(/(\*\*[^*]+\*\*)/).map(part => part.startsWith('**')?LQ.ui.el('strong',{},part.slice(2,-2)):part);
  }
  function block(b,ui) {
    const {el}=ui;
    switch (b.t) {
      case 'code': return el('pre',{},el('code',{},b.code));
      case 'table': return ui.table(b.head||[],(b.rows||[]).map(r => r.map(c => el('span',{},rich(c)))));
      case 'ul': return el('ul',{},b.items.map(s => el('li',{},rich(s))));
      case 'flow': return el('ol',{},b.steps.map(s => el('li',{},rich(s))));
      case 'stack': return el('ul',{},b.layers.map(s => el('li',{},rich(s))));
      default: return el('p',{class:b.t==='note'?'notice':''},rich(b.text));
    }
  }
  function textbookViewer(ui,lesson,book) {
    const {el}=ui,[first,last=first]=book.pages.split('–').map(Number);
    let page=first;
    const image=el('img',{class:'textbook-page-image',decoding:'async'});
    const message=el('p',{class:'hint',role:'status'});
    const original=el('a',{class:'btn',target:'_blank',rel:'noopener'},'Mở ảnh gốc');
    const picker=ui.select('printed-page',Array.from({length:last-first+1},(_,i)=>[first+i,'Trang '+(first+i)]),first);
    const previous=el('button',{type:'button',class:'btn',onclick:()=>show(page-1)},'Trang trước');
    const next=el('button',{type:'button',class:'btn',onclick:()=>show(page+1)},'Trang sau');
    function show(number) {
      page=number;picker.value=page;
      previous.disabled=page===first;next.disabled=page===last;
      image.hidden=false;message.textContent='Đang tải trang '+page+'…';
      const route='/api/textbook?'+new URLSearchParams({grade:lesson.grade,lessonId:lesson.id,track:book.track,page});
      image.alt=book.title+' · Trang '+page;image.src=route;
      original.href=route;
    }
    image.onload=()=>{message.textContent='Trang '+page+' đã tải.';};
    image.onerror=()=>{image.hidden=true;message.textContent='Chưa tải được trang '+page+'. Em có thể mở tệp PDF bên dưới.';};
    picker.onchange=()=>show(Number(picker.value));
    show(first);
    return el('div',{class:'textbook-viewer'},
      el('div',{class:'row textbook-toolbar'},previous,ui.field('Trang SGK',picker),next,original),message,image);
  }
  LQ.registerPage('student','lessons',async ({root,api,user,ui,navigate,params}) => {
    const {el,card,button}=ui,grade=ui.grade(user);
    const track=grade===10?'core':params.track==='cs'?'cs':'ict';
    const {lessons,topics,tracks}=await api('getLessons',{grade,track});
    root.classList.add('learning-page');
    if (!params.lessonId) {
      const statusOptions=new Map([['all','Tất cả trạng thái'],['read','Đã học'],['unread','Chưa học']]);
      const filter=ui.select('topic',[['','Tất cả chủ đề'],...Object.entries(topics).map(([id,title]) => [id,id+'. '+title])],
        Object.hasOwn(topics,params.topic)?params.topic:'');
      const status=ui.select('lesson-status',[...statusOptions],statusOptions.has(params.status)?params.status:'all');
      const edition=ui.select('edition',tracks.map(t=>[t.id,t.title]),track);
      const state=()=>({track,...(filter.value&&{topic:filter.value}),...(status.value!=='all'&&{status:status.value})});
      edition.onchange=()=>navigate('lessons',{...state(),track:edition.value});
      const list=el('div',{class:'lesson-list'}),total=el('p',{class:'lesson-filter-count',role:'status','aria-live':'polite'});
      const reset=button('Xóa bộ lọc',()=>{filter.value='';status.value='all';update();status.focus();});
      reset.classList.add('lesson-reset');
      function draw() {
        const scoped=lessons.filter(l=>!filter.value||l.topic===filter.value);
        const completed=scoped.filter(l=>l.read).length;
        for (const [i,count] of [scoped.length,completed,scoped.length-completed].entries()) {
          status.options[i].textContent=[...statusOptions.values()][i]+' ('+count+')';
        }
        const visible=scoped.filter(l=>status.value==='all'||Boolean(l.read)===(status.value==='read'));
        total.textContent='Hiển thị '+visible.length+' / '+scoped.length+' bài';
        reset.hidden=!filter.value&&status.value==='all';
        const empty={read:'Chưa có bài đã học trong phạm vi này.',unread:'Không còn bài chưa học trong phạm vi này.',all:'Chưa có bài trong phạm vi này.'};
        list.replaceChildren(...(visible.length?visible.map(l=>{
          const label=l.read?'Đã học':'Chưa học';
          return el('a',{
            class:'lesson-row','data-lesson-id':l.id,'aria-label':'Mở bài '+l.number+' · '+l.title+' · '+label,
            href:'#lessons?'+new URLSearchParams({...state(),lessonId:l.id})
          },el('span',{class:'lesson-number','aria-hidden':'true'},String(l.number).padStart(2,'0')),
            el('div',{class:'lesson-row-copy'},el('h3',{},l.title),el('span',{class:'topic-pill','data-topic':l.topic},l.topic+'. '+(topics[l.topic]||'')),el('small',{class:'muted'},
              el('span',{class:'lesson-compact-number'},'Bài '+l.number+' · '),'SGK trang '+l.pages)),
            el('span',{class:'lesson-state','data-read':String(Boolean(l.read))},label),
            el('span',{class:'lesson-chevron','aria-hidden':'true'}));
        }):[ui.empty(empty[status.value])]));
      }
      function update() {
        history.replaceState(history.state,'','#lessons?'+new URLSearchParams(state()));
        draw();
      }
      filter.onchange=update;status.onchange=update;
      const completed=lessons.filter(l=>l.read).length;
      const catalog=card(null,el('div',{class:'lesson-catalog-head'},el('div',{},
        el('h2',{},'Tin học '+grade),el('p',{},'Kết nối tri thức với cuộc sống')),
        el('div',{class:'lesson-progress'},el('strong',{},completed+' / '+lessons.length+' bài đã học'),
          el('progress',{max:Math.max(1,lessons.length),value:completed,'aria-label':'Tiến độ học của định hướng'}))),
        el('div',{class:'lesson-filters'},tracks.length>1?ui.field('Định hướng',edition):null,
          ui.field('Lọc theo chủ đề',filter),ui.field('Trạng thái học',status)),
        el('div',{class:'lesson-list-tools'},total,reset),list);
      catalog.classList.add('lesson-catalog');
      draw();root.replaceChildren(catalog);return;
    }
    const {lesson,theory,materials,textbookImages,classLesson}=await api('getLesson',{grade,lessonId:params.lessonId});
    const book=lesson.books.find(b=>b.track===track)||lesson.books[0], selectedTrack=book.track;
    const pdf=el('input',{type:'file',accept:'.pdf,application/pdf'}),open=el('a',{class:'btn',target:'_blank',rel:'noopener',hidden:true},'Mở PDF tại trang bài');
    let url;
    pdf.onchange=()=>{
      if (url) URL.revokeObjectURL(url);
      const file=pdf.files[0];open.hidden=!file;
      if (file) {url=URL.createObjectURL(file);open.href=url+'#page='+book.pdfPage;}
    };
    const catalogTrack=selectedTrack==='core'?track:selectedTrack;
    let read=lessons.find(l=>l.id===lesson.id)?.read;
    if (read===undefined) read=(await api('getLessons',{grade,track:catalogTrack})).lessons.find(l=>l.id===lesson.id)?.read;
    const classMaterials=card('Học liệu của lớp',materials.length?materials.map(m => el('details',{class:'report-disclosure'},
      el('summary',{},m.title),el('p',{class:'hint'},LQ.materialKind(m.kind)+(m.ownerName?' · '+m.ownerName:'')),
      LQ.materialContent(m),m.questionCount>0&&button('Làm bài tập',()=>navigate('practice',{materialId:m.id}),'primary'))):
      ui.empty('Giáo viên chưa đăng học liệu cho bài này.'));
    const lessonTitle=classLesson?.title||lesson.title;
    const goals=classLesson?.goals?classLesson.goals.split(/\r?\n/).filter(line=>line.trim()):theory.goals??[];
    const standardTheory=[...theory.sections.map(s=>card(s.title,...s.blocks.map(b=>block(b,ui)))),
      card('Ghi nhớ',el('ul',{},(theory.remember||[]).map(t=>el('li',{},rich(t)))))];
    const content=[el('div',{class:'row'},button('Danh sách bài',() => navigate('lessons',{
      track:catalogTrack,topic:params.topic,status:params.status
    }))),
      card('Bài '+lesson.number+' · '+lessonTitle,el('p',{class:'topic-pill','data-topic':lesson.topic},lesson.topic+'. '+(topics[lesson.topic]||lesson.topic)),
        el('h3',{},'Mục tiêu'),el('ul',{},goals.map(t=>el('li',{},rich(t))))),
      classLesson?.body&&card('Nội dung bài giảng của lớp',el('p',{class:'hint'},classLesson.ownerName),
        el('div',{class:'material-body'},rich(classLesson.body))),
      classLesson?.video&&card('Video bài học của lớp',LQ.classLessonVideo(classLesson,lessonTitle)),
      materials.length>0&&classMaterials,
      card('Sách giáo khoa',el('p',{},book.title+' · Trang '+book.pages),
        textbookImages&&textbookViewer(ui,lesson,book),
        el('details',{class:'report-disclosure',open:!textbookImages},el('summary',{},'Mở bằng tệp PDF trên máy'),
          ui.field('Chọn tệp SGK PDF trên máy',pdf),open)),
      !classLesson?.video&&card('Video ôn bài',el('p',{class:'muted'},'Video bài giảng theo chương trình Kết nối tri thức. Có thể chọn video đã tuyển chọn hoặc tìm thêm bài giảng phù hợp.'),
        theory.video?el('div',{class:'youtube-featured'},el('iframe',{src:'https://www.youtube-nocookie.com/embed/'+theory.video.id+'?playsinline=1',title:theory.video.title,referrerpolicy:'strict-origin-when-cross-origin',loading:'lazy',allow:'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share',allowfullscreen:true}),el('p',{},theory.video.title),el('small',{class:'muted'},theory.video.author||'YouTube')):null,
        theory.video&&el('a',{class:'btn',href:theory.video.url,target:'_blank',rel:'noopener'},'Mở bài giảng trên YouTube'),
        el('a',{class:'btn primary',href:theory.videoSearch,target:'_blank',rel:'noopener'},theory.video?'Xem video khác trên YouTube':'Tìm video bài '+lesson.number+' trên YouTube'),
        el('video',{class:'lesson-video',controls:true,playsinline:true,preload:'metadata',src:lesson.video,'aria-label':'Video bài '+lesson.number})),
      card('Ví dụ vận dụng',theory.example&&el('p',{},theory.example),theory.examples.map(x=>el('details',{class:'lesson-case'},el('summary',{},x.question),el('p',{},x.solution)))),
      (theory.abbreviations.length||theory.acronyms.length)?card('Từ viết tắt và thuật ngữ',ui.table(['Viết tắt','Tên đầy đủ','Ý nghĩa'],[...theory.abbreviations,...theory.acronyms.filter(a=>!theory.abbreviations.some(r=>r[0]===a.key)).map(a=>[a.key,...a.definition.split(' — ')])])):null,
      theory.terms?.length?card('Từ khóa cần nhớ',ui.table(['Thuật ngữ','Giải thích'],theory.terms.map(t=>[el('strong',{},t.term),t.def]))):null,
      classLesson?.body?el('details',{class:'card report-disclosure'},el('summary',{},'Xem lý thuyết và ghi nhớ mặc định'),el('div',{class:'stack'},standardTheory)):standardTheory,
      materials.length===0&&classMaterials,
      el('div',{class:'row'},read?el('span',{class:'badge'},'Đã học'):button('Đánh dấu đã học',async () => {
        await api('markLessonRead',{grade,lessonId:lesson.id});await LQ.router.render();
      }),button('Luyện tập bài này',() => navigate('practice',{lessonId:lesson.id,track:catalogTrack}),'primary'))];
    root.replaceChildren(...content.flat().filter(Boolean));
  });
})();
