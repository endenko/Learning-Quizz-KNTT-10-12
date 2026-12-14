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
    async function download(exam) {
      const {filename,base64}=await api('exportExamWord',{examId:exam.id});
      const bytes=Uint8Array.from(atob(base64),c=>c.charCodeAt(0));
      const url=URL.createObjectURL(new Blob([bytes],{type:'application/vnd.openxmlformats-officedocument.wordprocessingml.document'}));
      const link=el('a',{href:url,download:filename});document.body.append(link);link.click();link.remove();
      setTimeout(()=>URL.revokeObjectURL(url),1000);
    }
    function preview(exam) {
      const mcq=exam.questions.filter(q=>q.type==='mcq'),tf=exam.questions.filter(q=>q.type==='tf');
      const actions=el('div',{class:'row'},exam.id&&button('Tải đề Word',()=>download(exam),'primary'),
        exam.id&&exam.ownerId===user.id&&exam.status!=='archived'&&button('Chỉnh câu và đáp án',()=>{
          dlg.close();editor(exam);
        }));
      const section=(title,items)=>items.length?el('section',{class:'stack'},el('h3',{},title),items.map((q,i)=>
        el('details',{class:'assessment-item',open:i===0},
          el('summary',{},'Câu '+(i+1)+' · '+(q.score==null?'Chưa có điểm':ui.score(q.score)+' điểm')),
          el('div',{class:'stack'},el('p',{},(q.question??q.scenario)||'Chưa có nội dung'),
            el('ol',{type:q.type==='mcq'?'A':'a'},q.type==='mcq'?(q.options??[]).map((option,index)=>
              el('li',{},option||'Chưa nhập phương án',index===q.answer&&el('strong',{class:'badge'},'Đáp án đúng'))):
              (q.statements??[]).map(part=>el('li',{},part.text||'Chưa nhập nhận định',' · ',
                part.answer==null?'Chưa có đáp án':part.answer?'Đúng':'Sai',part.explanation&&el('p',{class:'hint'},part.explanation)))),
            q.type==='mcq'&&el('p',{class:'hint'},q.answer==null?'Chưa chọn đáp án':([q.level,q.competency].filter(Boolean).join(' · '))),
            q.explanation&&el('p',{class:'hint'},q.explanation))))):null;
      const dlg=ui.modal(exam.title,el('div',{class:'stack'},actions,
        el('p',{class:'hint'},mcq.length+' câu trắc nghiệm · '+tf.length+' câu đúng/sai · '+
          ui.score(exam.questions.reduce((sum,q)=>sum+(q.score??0),0))+' điểm'),
        section('Phần I · Trắc nghiệm',mcq),section('Phần II · Đúng/sai',tf)));
      dlg.classList.add('exam-word-preview');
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
        el('p',{class:'hint'},exam.status==='published'?'Lưu thay đổi sẽ tạo phiên bản đề mới. Các phòng giữ phiên bản đã chọn.':
          'Mở từng câu để sửa nội dung, đáp án, thang điểm và nhãn đánh giá. Đề cần đủ hai phần và tổng 10 điểm để phát hành.'),
        el('div',{class:'row'},button('Xem trước đề',()=>preview({title:title.value||'Xem trước đề',questions}))),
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
    const guide=el('details',{class:'report-disclosure word-import-guide'},el('summary',{},'Cách soạn Word để hệ thống đọc đúng'),
      el('ol',{},
        el('li',{},'Tải mẫu và lưu dưới dạng .docx, tối đa 1 MiB. Gõ nhãn câu và phương án thành văn bản ở đầu dòng.'),
        el('li',{},'Giữ hai tiêu đề phần. Mỗi phương án hoặc nhận định nằm trên một dòng riêng. Tệp nhập dùng văn bản thuần, không dùng ảnh, bảng hay danh sách đánh số tự động.'),
        el('li',{},'Nhập mức NB, TH hoặc VD, năng lực NLa đến NLe và điểm. Câu trắc nghiệm dùng dòng “Đáp án: B” hoặc tô đỏ đúng một phương án. Mỗi ý đúng/sai kết thúc bằng [Đ] hoặc [S].'),
        el('li',{},'Bấm Đọc đề Word, xem lỗi theo câu, mở Xem trước đề để kiểm đáp án, sửa trực tiếp và lưu bản nháp. Chỉ phát hành sau khi đề đủ 10 điểm.')),
      el('div',{class:'assessment-fields'},
        el('pre',{},'PHẦN I. TRẮC NGHIỆM\nCâu 1. (NB - NLa - 1đ)\nThiết bị nào dùng để nhập văn bản?\nA. Màn hình\nB. Bàn phím\nC. Máy in\nD. Loa\nĐáp án: B'),
        el('pre',{},'PHẦN II. ĐÚNG/SAI\nCâu 1. (1đ)\nMột nhóm chuẩn bị lưu bài lên máy.\na) (NB - NLa) Có thể đặt tên cho tệp. [Đ]\nb) (TH - NLc) Đổi tên làm mất nội dung. [S]\nc) (NB - NLa) Tệp có thể nằm trong thư mục. [Đ]\nd) (TH - NLe) Có thể góp ý cho tệp chia sẻ. [Đ]')));
    root.replaceChildren(el('div',{class:'exam-sources'},ui.panel('materials','Nhập đề',el('div',{class:'row'},el('a',{href:template,download:'exam-template.docx',class:'btn'},'Tải mẫu Word'),
      button('Soạn đề mới',()=>editor())),
      guide,upload),
      ui.panel('lessons','Đề mẫu Kết nối tri thức',el('p',{class:'hint'},'40 câu trắc nghiệm, 5 câu đúng/sai. Ma trận 50% NB, 30% TH, 20% VD.'),useTemplate)),area,
      ui.panel('exams','Kho đề',el('div',{class:'tabs'},Object.entries(titles).map(([key,label])=>{
        const b=button(label,()=>navigate('exams',{tab:key}));b.setAttribute('aria-pressed',String(key===tab));return b;
      })),table(['Tên đề','Khối','Trạng thái','Phiên bản','Thao tác'],rows,'Chưa có đề trong mục này.')));
  }
  LQ.registerPage('teacher','exams',mountTeacherExams);
})();
