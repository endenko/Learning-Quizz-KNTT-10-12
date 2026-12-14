(() => {
  'use strict';
  const LQ=window.LQ;
  const kinds={lesson:'Bài giảng / tài liệu',discussion:'Câu hỏi thảo luận',video:'Video bài giảng',exercise:'Bài tập có chấm điểm'};
  LQ.materialKind=kind=>kinds[kind]||kinds.lesson;
  LQ.materialContent=function(m) {
    const {el}=LQ.ui, body=el('div',{class:'material-body'});
    if (m.bodyFormat==='html') body.innerHTML=m.body;else body.textContent=m.body;
    const video=m.video;
    const embed=video?.provider==='youtube'&&/^[\w-]{11}$/.test(video.id)?'https://www.youtube-nocookie.com/embed/'+video.id+'?playsinline=1':
      video?.provider==='vimeo'&&/^\d{6,12}$/.test(video.id)?'https://player.vimeo.com/video/'+video.id+'?dnt=1':null;
    return el('div',{class:'stack'},m.body&&body,embed&&el('div',{class:'youtube-featured'},
      el('iframe',{src:embed,title:m.title,loading:'lazy',allowfullscreen:true,allow:'encrypted-media; picture-in-picture',
        referrerpolicy:'strict-origin-when-cross-origin'})),
      (m.links||[]).map(l => el('a',{href:l.url,target:'_blank',rel:'noopener noreferrer'},video?'Mở video ở trang gốc':l.title||l.url)));
  };
  LQ.classLessonVideo=(plan,title)=>LQ.materialContent({title,video:plan.video,links:[{url:plan.videoUrl}]});
  LQ.registerPage('teacher','materials',async ({root,api,ui,navigate,params}) => {
    const {el,card,field,select,input,button,form}=ui;
    const {classes}=await api('listClasses');
    if (!classes.length) {root.replaceChildren(ui.empty('Bạn chưa được phân công lớp để đăng học liệu.'));return;}
    const c=classes.find(c => c.id===params.classId)||classes[0];
    const grade=ui.grade({className:c.name});
    const [{lessons},{materials}]=await Promise.all([api('getLessons',{grade}),api('listMaterials',{classId:c.id})]);
    const filter=select('classId',classes.map(c => [c.id,c.name]),c.id);
    filter.onchange=() => navigate('materials',{classId:filter.value});
    const redraw=() => navigate('materials',{classId:c.id});
    const lessonOptions=lessons.map(l=>[l.id,'Bài '+l.number+' · '+l.title+
      ({cs:' · Khoa học máy tính',ict:' · Tin học ứng dụng'}[l.track]??'')]);
    const lessonPicker=select('classLesson',lessonOptions);
    async function editLesson() {
      const lesson=lessons.find(l=>String(l.id)===lessonPicker.value);
      if (!lesson) return;
      const keys={classId:c.id,lessonId:lesson.id};
      const {plan,version}=await api('getLessonPlan',keys);
      const base={...keys,version};
      const lessonTitle=input('title',{value:plan?.title??'',placeholder:lesson.title,maxlength:150});
      const goals=el('textarea',{name:'goals',rows:3,maxlength:3000,placeholder:'Mỗi mục tiêu trên một dòng'},plan?.goals??'');
      const body=el('textarea',{name:'body',rows:9,maxlength:20000,placeholder:'Viết lý thuyết, ví dụ, hướng dẫn thực hành…'},plan?.body??'');
      const video=input('videoUrl',{type:'url',value:plan?.videoUrl??'',maxlength:500,placeholder:'https://www.youtube.com/watch?v=…'});
      const save=form('Lưu bài giảng cho lớp',async data=>{
        await api('saveLessonPlan',{...base,...data});
        dialog.close();ui.toast('Đã cập nhật bài học cho lớp '+c.name+'.');
      },el('p',{class:'hint'},'Phần bỏ trống sẽ dùng nội dung mặc định của bài. Sau khi lưu, học sinh trong lớp thấy bản cập nhật khi mở bài học.'),
      field('Tiêu đề bài giảng',lessonTitle),field('Mục tiêu của lớp',goals),field('Nội dung bài giảng',body),
      field('Video bài học (YouTube hoặc Vimeo)',video));
      const restore=plan&&button('Khôi phục nội dung mặc định',async()=>{
        if (!ui.confirm('Khôi phục bài giảng mặc định cho lớp '+c.name+'?')) return;
        await api('saveLessonPlan',{...base,reset:true});
        dialog.close();ui.toast('Đã khôi phục nội dung mặc định cho lớp '+c.name+'.');
      });
      const dialog=ui.modal('Chỉnh bài học · '+c.name,el('div',{class:'stack'},el('p',{},'Bài '+lesson.number+' · '+lesson.title),save,restore));
      dialog.classList.add('material-editor');
    }
    function editor(old) {
      let dialog;
      const lesson=select('lessonId',lessonOptions,old?.lessonId ?? lessons[0]?.id);
      const kind=select('kind',Object.entries(kinds),old?.kind??'lesson');
      const body=el('textarea',{name:'body',maxlength:20000});
      body.value=old?.bodyFormat==='html'?new DOMParser().parseFromString(old.body,'text/html').body.textContent:old?.body||'';
      const url=input('url',{type:'url',value:old?.url||'',maxlength:500,placeholder:'https://'});
      const linkLabel=field('Liên kết (tùy chọn)',url);
      const questionBox=el('fieldset',{class:'material-questions'},el('legend',{},'Soạn câu hỏi và đáp án'),
        el('p',{class:'hint'},'Đáp án và lời giải chỉ hiện cho học sinh sau khi nộp bài.'));
      const questionEditor=LQ.questionEditor(old?.questions??[]);
      questionBox.append(questionEditor.container);
      const refreshKind=()=>{
        questionBox.hidden=kind.value!=='exercise';questionBox.disabled=questionBox.hidden;
        url.required=kind.value==='video';
        linkLabel.firstElementChild.textContent=url.required?'Link video YouTube hoặc Vimeo':'Liên kết (tùy chọn)';
      };
      kind.onchange=refreshKind;refreshKind();
      const edit=form(old?'Lưu thay đổi':'Đăng học liệu',async data => {
        await api('materialSave',{classId:c.id,lessonId:Number(data.lessonId),id:old?.id,version:old?.version,
          title:data.title,kind:data.kind,body:data.body,url:data.url,
          ...(data.kind==='exercise'&&{questions:questionEditor.questions})});
        dialog.close();ui.toast('Đã lưu học liệu.');await redraw();
      },el('div',{class:'assessment-fields'},field('Bài học',lesson),field('Loại học liệu',kind)),
        field('Tiêu đề',input('title',{value:old?.title||'',required:true,maxlength:150})),
        field('Nội dung',body),linkLabel,questionBox);
      dialog=ui.modal(old?'Sửa học liệu':'Đăng học liệu cho lớp '+c.name,edit);
      dialog.classList.add('material-editor');
    }
    const byId=new Map(lessons.map(l => [l.id,l]));
    const rows=materials.map(m => {
      const actions=el('div',{class:'row'},button('Xem',() => ui.modal(m.title,el('div',{class:'stack'},
        LQ.materialContent(m),m.questionCount>0&&el('p',{},m.questionCount+' câu hỏi có chấm điểm.')))));
      if (m.canEdit) actions.append(button('Sửa',() => editor(m)),button('Xóa',async () => {
        if (ui.confirm('Xóa học liệu “'+m.title+'”?')) {await api('materialDelete',{id:m.id,version:m.version});await redraw();}
      },'danger'));
      return [m.title,LQ.materialKind(m.kind),'Bài '+(byId.get(m.lessonId)?.number||m.lessonId),m.ownerName,actions];
    });
    root.classList.add('learning-page');
    root.replaceChildren(ui.panel('lessons','Bài học của lớp',el('p',{class:'hint'},'Chỉnh mục tiêu, nội dung giảng dạy và video học sinh thấy khi mở bài.'),
      el('div',{class:'assessment-fields'},field('Chọn lớp',filter),field('Chọn bài học cần chỉnh',lessonPicker)),
      el('div',{class:'row'},button('Chỉnh nội dung và video',editLesson,'primary'))),
      ui.panel('materials','Học liệu theo lớp',el('p',{class:'hint'},'Bổ sung tài liệu, câu hỏi thảo luận hoặc bài tập chấm điểm cho từng bài.'),
      el('div',{class:'row'},button('Đăng học liệu',() => editor(),'primary')),
      ui.table(['Tiêu đề','Loại','Bài học','Người đăng','Thao tác'],rows,'Lớp chưa có học liệu.')));
  });
})();
