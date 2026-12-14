(() => {
  'use strict';
  window.LQ.registerPage('admin','overview',async ({root,api,ui,navigate}) => {
    const {el,panel,button,dashboardMetric:stat,icon}=ui;
    const data=await api('adminOverview',{includeRoster:true});
    const roster=data.roster||[],missing=roster.filter(c=>!c.teacher).length;
    const actions=[
      ['users','Tài khoản học sinh','Nhập danh sách hoặc chuyển lớp','#users'],
      ['account','Tài khoản giáo viên','Tạo và quản lý tài khoản','#users?role=teacher'],
      ['classes','Quản lý lớp','Thêm lớp hoặc lưu trữ lớp cũ','#classes'],
      ['assignments','Phân công giáo viên','Giao lớp và cấp quyền xem báo cáo','#assignments']
    ];
    root.classList.add('management-page','admin-dashboard');
    root.replaceChildren(
      ui.welcome('Quản lý nhà trường',
        !roster.length?'Quản lý tài khoản, lớp học và phân công giảng dạy.':
        missing?missing+' lớp cần kiểm tra lại giáo viên phụ trách.':'Tất cả lớp đang hoạt động đều có giáo viên phụ trách.',
        button('Tạo hoặc nhập tài khoản',()=>navigate('users'),'primary'),
        button('Phân công',()=>navigate('assignments'))),
      el('div',{class:'cards dashboard-stats'},stat('classes','Giáo viên',data.teachers),
        stat('users','Học sinh',data.students),stat('lessons','Lớp đang hoạt động',data.classes)),
      el('div',{class:'dashboard-columns'},
        panel('classes','Sĩ số và giáo viên phụ trách',!data.roster?button('Xem danh sách lớp',()=>navigate('classes')):ui.table(['Lớp','Sĩ số','Giáo viên'],
          roster.map(c=>[el('a',{href:'#users?'+new URLSearchParams({classId:c.id})},c.name),c.size,
            c.teacher||el('a',{class:'badge warn',href:'#assignments'},'Cần phân công')]),'Chưa có lớp đang hoạt động.')),
        panel('overview','Truy cập nhanh',el('div',{class:'shortcut-list'},actions.map(([symbol,label,hint,href])=>
          el('a',{class:'review-link',href},icon(symbol),el('div',{},el('strong',{},label),el('small',{},hint)),icon('next',16)))))));
  });
})();
