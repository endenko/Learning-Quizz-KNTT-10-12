(() => {
  'use strict';
  const LQ=window.LQ;
  const kinds={lesson:'Bài giảng / tài liệu',discussion:'Câu hỏi thảo luận',video:'Video bài giảng',exercise:'Bài tập có chấm điểm'};
  LQ.materialKind=kind=>kinds[kind]||kinds.lesson;
  LQ.materialContent=function(m) {
    const {el}=LQ.ui, body=el('div',{class:'material-body'});
    if (m.bodyFormat==='html') body.innerHTML=m.body;else body.textContent=m.body;
    const video=m.video;
    const embed=video?.provider==='youtube'&&/^[\w-]{11}$/.test(video.id)?'https://www.youtube-nocookie.com/embed/'+video.id:
      video?.provider==='vimeo'&&/^\d{6,12}$/.test(video.id)?'https://player.vimeo.com/video/'+video.id+'?dnt=1':null;
    return el('div',{class:'stack'},m.body&&body,embed&&el('div',{class:'youtube-featured'},
      el('iframe',{src:embed,title:m.title,loading:'lazy',allowfullscreen:true,referrerpolicy:'strict-origin-when-cross-origin'})),
      (m.links||[]).map(l => el('a',{href:l.url,target:'_blank',rel:'noopener noreferrer'},video?'Mở video ở trang gốc':l.title||l.url)));
  };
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
    function editor(old) {
      let dialog;
      const lesson=select('lessonId',lessons.map(l => [l.id,'Bài '+l.number+' · '+l.title]),old?.lessonId ?? lessons[0]?.id);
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
    root.replaceChildren(card('Học liệu theo lớp',el('p',{class:'hint'},'Học sinh nhìn thấy học liệu trong đúng bài học. Bài tập có đáp án cũng xuất hiện trong mục Luyện tập.'),
      el('div',{class:'row'},field('Chọn lớp',filter),button('Đăng học liệu',() => editor(),'primary')),
      ui.table(['Tiêu đề','Loại','Bài học','Người đăng','Thao tác'],rows,'Lớp chưa có học liệu.')));
  });
})();
