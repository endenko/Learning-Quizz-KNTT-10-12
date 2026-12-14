(() => {
  'use strict';
  window.LQ.registerPage('teacher','classes',async ({root,api,ui,navigate,params}) => {
    const {classes}=await api('getReportClasses');
    if (!classes.length) {root.replaceChildren(ui.empty('Bạn chưa được phân công lớp.'));return;}
    const selected=classes.find(c=>c.id===params.classId)||classes[0];
    const selector=ui.select('classId',classes.map(c=>[c.id,c.name+(c.canManage?'':' · Xem báo cáo')]),selected.id);
    selector.onchange=()=>navigate('classes',{classId:selector.value});
    const {students}=await api('getClassLearningProgress',{classId:selected.id});
    root.classList.add('management-page','teacher-class-page');
    const filter=ui.select('practice-status',[['all','Tất cả học sinh'],['submitted','Đã nộp bài luyện'],['pending','Chưa nộp bài luyện']],'all');
    const search=ui.input('student-search',{placeholder:'Tìm theo tên hoặc tên đăng nhập...'});
    const roster=ui.el('div');
    function openCompetency(student,assessment) {
      const dialog=ui.modal('Phân tích năng lực · '+student.name,window.LQ.assessment.chartGroup(assessment));
      dialog.classList.add('assessment-detail-dialog','assessment-fullscreen-dialog');
    }
    async function profile(student) {
      const data=await api('getStudentLearningAssessment',{classId:selected.id,userId:student.id});
      const done=data.history||[];
      const kpis=ui.el('div',{class:'profile-kpis'},
        ui.metric('Bài đã học',data.completedLessons.length+' / '+data.totalLessons),
        ui.metric('Lượt đã nộp',data.summary.completed),
        ui.metric('Điểm trung bình',data.summary.average==null?'—':ui.score(data.summary.average)+'/10'));
      const history=ui.table(['Bài luyện','Thời điểm','Điểm','Trạng thái'],done.map(a=>[
        a.title,ui.date(a.finishedAt),ui.score(a.score)+'/10','Đã nộp'
      ]),'Học sinh chưa có lịch sử luyện tập.');
      const header=ui.el('div',{class:'student-profile-head'},ui.el('div',{},
        ui.el('span',{class:'eyebrow'},'HỒ SƠ HỌC SINH'),
        ui.el('h2',{},student.name),ui.el('p',{},student.id+' · '+selected.name)),
        ui.button('Xem ma trận năng lực',()=>openCompetency(student,data.assessment),'primary'));
      root.replaceChildren(ui.button('Quay lại danh sách lớp',()=>navigate('classes',{classId:selected.id})),ui.el('div',{class:'student-profile'},header,kpis,
        ui.card('Lịch sử học tập',history),
        ui.card('Nội dung cần củng cố',data.reviewSuggestions?.length?data.reviewSuggestions.map(r=>ui.el('p',{},r.title+' · '+r.wrong+' câu sai')):ui.empty('Chưa có dữ liệu cần củng cố.'))));
    }
    if(params.userId){const student=students.find(s=>s.id===params.userId);if(!student)throw Error('Học sinh không thuộc lớp đã chọn.');await profile(student);return;}
    function fill() {
      const term=search.value.trim().toLocaleLowerCase('vi');
      const rows=students.filter(s=>(filter.value==='all'||Boolean(s.completed)===(filter.value==='submitted'))&&
        (!term||s.name.toLocaleLowerCase('vi').includes(term)||s.id.toLowerCase().includes(term)));
      roster.replaceChildren(ui.table(['Họ tên','Tên đăng nhập','Bài đã học','Bài đã luyện','Lượt đã nộp','Điểm TB các lượt / 10','Năng lực'],
        rows.map(s=>[ui.el('a',{class:'student-name-link',href:'#classes?'+new URLSearchParams({classId:selected.id,userId:s.id})},s.name),s.id,s.read,s.lessons,s.completed,ui.score(s.average),
          s.completed?ui.button('Xem năng lực',async()=>{
            const {assessment}=await api('getStudentLearningAssessment',{classId:selected.id,userId:s.id});
            openCompetency(s,assessment);
          }):null]),'Không có học sinh phù hợp.'));
    }
    filter.onchange=fill;search.oninput=fill;fill();
    root.replaceChildren(
      ui.el('section',{class:'teacher-class-banner'},ui.el('div',{},ui.el('h2',{},'Theo dõi tiến độ lớp '+selected.name),
        ui.el('p',{},'Xem hồ sơ từng học sinh, năng lực theo nhóm và lịch sử luyện tập.')),
        ui.field('Lớp phụ trách',selector)),
      ui.panel('users','Danh sách học sinh',
        ui.el('div',{class:'row'},ui.field('Tìm học sinh',search),ui.field('Trạng thái luyện tập',filter)),roster,
        ui.el('p',{class:'hint'},'Điểm trung bình tính trên mọi lượt luyện đã nộp. Chọn tên học sinh để xem hồ sơ và lịch sử.'),
        ui.el('div',{class:'row'},selected.canManage&&ui.button('Học liệu của lớp',()=>navigate('materials',{classId:selected.id})),
          ui.button('Báo cáo kiểm tra',()=>navigate('reports',{classId:selected.id})))));
  });
})();