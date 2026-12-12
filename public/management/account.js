(() => {
  'use strict';
  window.LQ.registerPage('all','account',async ({root,user,api,ui})=>{
    const {el,card,field,input,form}=ui;
    const initials=(user.name||user.username||'U').trim().split(/\s+/).slice(-2).map(x=>x[0]).join('').toUpperCase();
    const role={student:'Học sinh',teacher:'Giáo viên',admin:'Quản trị viên'}[user.role]||user.role;
    const change=form('Đổi mật khẩu',async data=>{
      if(data.password!==data.repeat)throw Error('Hai lần nhập mật khẩu mới chưa khớp.');
      await api('changePassword',{oldPassword:data.oldPassword,password:data.password});
      ui.toast('Đã đổi mật khẩu. Hãy đăng nhập lại.');window.LQ.renderLogin();
    },field('Mật khẩu hiện tại',input('oldPassword',{type:'password',required:true,autocomplete:'current-password'})),
      field('Mật khẩu mới',input('password',{type:'password',minlength:10,maxlength:128,required:true,autocomplete:'new-password'})),
      field('Nhập lại mật khẩu mới',input('repeat',{type:'password',required:true,autocomplete:'new-password'})));
    root.classList.add('management-page','account-page');
    root.replaceChildren(
      el('section',{class:'account-hero'},el('div',{class:'account-avatar'},initials),
        el('div',{},el('span',{class:'eyebrow'},'TÀI KHOẢN LEARNING QUIZZ'),
          el('h2',{},user.name||user.username),el('p',{},role+(user.className?' · '+user.className:''))),
        el('span',{class:'account-status'},user.locked?'Tạm khóa':'Đang hoạt động')),
      card('Giao diện',window.LQ.theme.picker()),
      el('div',{class:'account-grid'},
        card('Thông tin cá nhân',
          el('dl',{class:'account-details'},
            el('div',{},el('dt',{},'Họ và tên'),el('dd',{},user.name||'Chưa cập nhật')),
            el('div',{},el('dt',{},'Tên đăng nhập'),el('dd',{},user.username)),
            el('div',{},el('dt',{},'Vai trò'),el('dd',{},role)),
            el('div',{},el('dt',{},'Lớp học'),el('dd',{},user.className||'Không áp dụng')),
            el('div',{},el('dt',{},'Mã tài khoản'),el('dd',{},user.id))),
          el('p',{class:'hint'},'Thông tin hồ sơ do nhà trường quản lí. Liên hệ quản trị viên nếu cần điều chỉnh họ tên hoặc lớp.')),
        card('Bảo mật tài khoản',el('p',{},'Đổi mật khẩu định kì và không chia sẻ thông tin đăng nhập với người khác.'),
          el('ul',{},el('li',{},'Mật khẩu mới cần ít nhất 10 ký tự.'),el('li',{},'Sau khi đổi mật khẩu, phiên hiện tại sẽ kết thúc.'),el('li',{},'Không dùng chung mật khẩu với email hoặc mạng xã hội.')),
          change)),
      card('Trợ giúp và sử dụng',el('p',{},'Learning Quizz hỗ trợ học tập Tin học theo bộ sách Kết nối tri thức lớp 10, 11 và 12.'),
        el('p',{class:'hint'},'Nếu phát hiện thông tin tài khoản sai, hãy liên hệ giáo viên hoặc quản trị viên của hệ thống.')));
  });
})();