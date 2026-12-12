(() => {
  'use strict';
  const LQ=window.LQ;
  const template='/assessment/templates/exam-template.docx';
  async function mountTeacherExams(ctx) {
    const {ui,root,user,api,navigate,params}=ctx,{el,button,field,input,card,table}=ui;
    const [{exams},{templates}]=await Promise.all([api('listExams'),api('listTermTemplates')]);
    const tab=params.tab??'mine',titles={mine:'Đề của tôi',shared:'Được chia sẻ',draft:'Bản nháp'};
    const current=exams.filter(exam=>tab==='shared'?exam.ownerId!==user.id:
      exam.ownerId===user.id && (tab!=='draft' || exam.status==='draft'));
    const area=el('div',{class:'stack assessment-editor'});
    function preview(exam) {
      const questions=el('div',{class:'stack'},exam.questions.map((q,i)=>el('details',{},
        el('summary',{},'Câu '+(i+1)+' · '+ui.score(q.score)+' điểm'),el('p',{},q.question??q.scenario),
        el('ol',{type:q.type==='mcq'?'A':'a'},(q.options??q.statements).map((item,index)=>el('li',{},
          typeof item==='string'?(index===q.answer?'✓ ':'')+item:item.text+' ['+(item.answer?'Đ':'S')+']'))))));
      ui.modal(exam.title,questions);
    }
    async function share(exam) {
      const {teachers}=await api('listTeachers'),checks=[];
      const form=ui.form('Lưu chia sẻ',async()=>{
        await api('shareExam',{examId:exam.id,version:exam.version,teacherIds:checks.filter(x=>x.checked).map(x=>x.value)});
        ui.toast('Đã cập nhật quyền sử dụng đề.');navigate('exams',{tab});
      },teachers.filter(t=>t.id!==user.id).map(t=>{
        const checkbox=input('teachers',{type:'checkbox',value:t.id,checked:exam.sharedTeacherIds.includes(t.id)});
        checks.push(checkbox);return el('label',{class:'assessment-check'},checkbox,t.name);
      }));
      ui.modal('Chia sẻ đề',form);
    }
    function editor(exam={},imported=null) {
      const {container,questions}=LQ.questionEditor(exam.questions??imported?.questions??[],{official:true});
      const title=input('title',{required:true,maxlength:150,value:exam.title??imported?.title??''});
      const grade=ui.select('grade',[['','Chọn khối'],[10,'Khối 10'],[11,'Khối 11'],[12,'Khối 12']],exam.grade??'');
      grade.required=true;
      const term=ui.select('term',[['','Tự nhận theo tên đề'],['midterm','Giữa kỳ'],['final','Cuối kỳ']],exam.term??'');
      const semester=ui.select('semester',[['','Theo lịch thi'],['1','Học kỳ I'],['2','Học kỳ II']],exam.semester??'');
      const errors=imported?.errors?.length?card('Lỗi cần sửa',table(['Phần','Câu','Ý','Đoạn Word','Thông báo'],
        imported.errors.map(e=>[e.section,e.question,e.label,e.paragraph,e.message])),
        el('p',{class:'hint'},questions.length?'Các câu đọc được đã đưa vào trình soạn bên dưới để sửa và lưu.':
          'Hãy kiểm tra định dạng, tải mẫu Word hoặc chọn Soạn đề mới để nhập từng câu.')):null;
      const form=ui.form('Lưu đề',async data=>{
        const saved=await api('saveExam',{title:data.title,grade:Number(data.grade),term:data.term,semester:data.semester,kind:'official',
          examId:exam.id,version:exam.version,templateId:exam.templateId,questions});
        ui.toast(saved.exam.status==='published'?'Đã lưu phiên bản đề mới.':'Đã lưu bản nháp.');
        area.replaceChildren();await navigate('exams',{tab:saved.exam.status==='published'?'mine':'draft'});
      },el('div',{class:'assessment-fields'},field('Tên đề',title),field('Khối',grade),field('Kỳ kiểm tra',term),field('Học kỳ',semester)),
      container);
      area.replaceChildren(...(errors?[errors]:[]),card(exam.id?'Chỉnh sửa đề':'Đề mới',
        el('p',{class:'hint'},exam.status==='published'?'Lưu thay đổi sẽ tạo phiên bản đề mới. Các phòng giữ phiên bản đã chọn.':'Đề cần đủ hai phần, tổng 10 điểm và có nhãn năng lực để phát hành.'),
        form,button('Đóng trình sửa',()=>area.replaceChildren())));
      area.scrollIntoView({block:'nearest'});
    }
    const picker=input('word',{type:'file',accept:'.docx',required:true});
    const upload=ui.form('Đọc đề Word',async()=>{
      const file=picker.files?.[0];if (!file || !/\.docx$/i.test(file.name) || file.size>1048576) throw Error('Chọn tệp .docx tối đa 1 MiB.');
      const base64=await new Promise((resolve,reject)=>{
        const reader=new FileReader();reader.onerror=()=>reject(Error('Không đọc được tệp đã chọn.'));
        reader.onload=()=>resolve(String(reader.result).split(',')[1]);reader.readAsDataURL(file);
      });
      const imported=await api('importExamWord',{fileName:file.name,fileBase64:base64});
      editor({}, {...imported,title:file.name.replace(/\.docx$/i,'').slice(0,150)});
    },field('Đề Word (.docx)',picker));
    const rows=current.map(exam=>{
      const owned=exam.ownerId===user.id,allowed=owned && exam.status!=='archived';
      const open=async()=> (await api('getExam',{examId:exam.id})).exam;
      return [exam.title,exam.grade,({draft:'Bản nháp',published:'Đã phát hành',archived:'Đã lưu trữ'})[exam.status],
        'v'+exam.examVersion,el('div',{class:'row'},button('Xem đề',async()=>preview(await open())),
          allowed&&button('Sửa',async()=>editor(await open())),
          allowed&&exam.status==='draft'&&button('Phát hành',async()=>{
            await api('publishExam',{examId:exam.id,version:exam.version});ui.toast('Đã phát hành đề.');navigate('exams',{tab:'mine'});
          },'primary'),
          allowed&&exam.status==='published'&&button('Chia sẻ',()=>share(exam)),
          allowed&&button('Lưu trữ',async()=>{
            if (!ui.confirm('Lưu trữ đề này? Phòng chưa bắt đầu sẽ không mở được với đề đã lưu trữ.')) return;
            await api('archiveExam',{examId:exam.id,version:exam.version});navigate('exams',{tab});
          }))];
    });
    const termPicker=ui.select('term-template',templates.map(t=>[t.id,t.title+' · Bài '+t.from+'–'+t.to]));
    const useTemplate=ui.form('Mở đề mẫu',async()=>{
      const {template:chosen}=await api('getTermTemplate',{templateId:termPicker.value});
      editor({title:chosen.title,grade:chosen.grade,questions:chosen.questions,templateId:chosen.id,term:chosen.term,semester:chosen.semester});
    },field('Đề giữa kỳ và cuối kỳ',termPicker));
    root.classList.add('assessment-page');
    root.replaceChildren(card('Nhập đề',el('div',{class:'row push'},el('a',{href:template,download:'exam-template.docx',class:'btn'},'Tải mẫu Word'),
      button('Soạn đề mới',()=>editor())),
      el('p',{class:'hint'},'Chọn tệp .docx rồi bấm Đọc đề Word. Sau khi kiểm tra nội dung, chọn khối, lưu bản nháp và phát hành trong Kho đề.'),
      upload),
      card('Đề mẫu Kết nối tri thức',el('p',{class:'hint'},'40 câu trắc nghiệm, 5 câu đúng/sai. Ma trận 50% NB, 30% TH, 20% VD.'),useTemplate),area,
      card('Kho đề',el('div',{class:'tabs'},Object.entries(titles).map(([key,label])=>{
        const b=button(label,()=>navigate('exams',{tab:key}));b.setAttribute('aria-pressed',String(key===tab));return b;
      })),table(['Tên đề','Khối','Trạng thái','Phiên bản','Thao tác'],rows,'Chưa có đề trong mục này.')));
  }
  LQ.registerPage('teacher','exams',mountTeacherExams);
})();
