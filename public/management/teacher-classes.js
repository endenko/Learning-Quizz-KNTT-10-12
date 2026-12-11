(() => {
  'use strict';
  window.LQ.registerPage('teacher','classes',async ({root,api,ui,navigate,params}) => {
    const {classes}=await api('listClasses');
    if (!classes.length) {root.replaceChildren(ui.empty('Bạn chưa được phân công lớp.'));return;}
    const selected=classes.find(c => c.id===params.classId)||classes[0];
    const selector=ui.select('classId',classes.map(c => [c.id,c.name]),selected.id);
    selector.onchange=() => navigate('classes',{classId:selector.value});
    const {students}=await api('getClassLearningProgress',{classId:selected.id});
    root.classList.add('management-page');
    const filter=ui.select('practice-status',[['all','Tất cả học sinh'],['submitted','Đã nộp bài luyện'],['pending','Chưa nộp bài luyện']],'all');
    const roster=ui.el('div');
    function fill() {
      const rows=students.filter(s=>filter.value==='all'||Boolean(s.completed)===(filter.value==='submitted'));
      roster.replaceChildren(ui.table(['Họ tên','Tên đăng nhập','Bài đã học','Bài đã luyện','Lượt đã nộp','Điểm luyện / 10','Năng lực'],
        rows.map(s=>[s.name,s.id,s.read,s.lessons,s.completed,ui.score(s.average),
          s.completed && window.LQ.assessment?ui.button('Xem năng lực',async()=>{
            const {assessment}=await api('getStudentLearningAssessment',{classId:selected.id,userId:s.id});
            const dialog=ui.modal('Năng lực thường xuyên · '+s.name,window.LQ.assessment.chartGroup(assessment));
            dialog.classList.add('assessment-detail-dialog');
          }):null]),'Không có học sinh ở trạng thái này.'));
    }
    filter.onchange=fill;fill();
    root.replaceChildren(ui.card('Tiến độ học của lớp',ui.field('Lớp phụ trách',selector),
      ui.field('Trạng thái luyện tập',filter),roster,
      ui.el('p',{class:'hint'},'Điểm luyện là trung bình của tất cả lượt đã nộp.'),
      ui.el('div',{class:'row'},ui.button('Học liệu của lớp',() => navigate('materials',{classId:selected.id})),
        ui.button('Báo cáo kiểm tra',() => navigate('reports',{classId:selected.id})))));
  });
})();
