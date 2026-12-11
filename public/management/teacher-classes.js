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
    root.replaceChildren(ui.card('Tiến độ học của lớp',ui.field('Lớp phụ trách',selector),
      ui.table(['Họ tên','Tên đăng nhập','Bài đã học','Bài đã luyện','Lượt đã nộp','Điểm luyện / 10'],
        students.map(s => [s.name,s.id,s.read,s.lessons,s.completed,ui.score(s.average)]),'Lớp chưa có học sinh.'),
      ui.el('p',{class:'hint'},'Điểm luyện lấy lượt đã nộp gần nhất của từng bài.'),
      ui.el('div',{class:'row'},ui.button('Học liệu của lớp',() => navigate('materials',{classId:selected.id})),
        ui.button('Báo cáo kiểm tra',() => navigate('reports',{classId:selected.id})))));
  });
})();
