(() => {
  'use strict';
  const LQ=window.LQ,{el,button}=LQ.ui;
  LQ.brand=() => el('div',{class:'brand'},el('img',{src:'/lq-mark.webp',alt:''}),'Learning Quizz');
  LQ.renderShell=function(user) {
    LQ.theme.init(user);
    const frame=el('div',{class:'app-frame'});
    const role={admin:'Quản trị viên',teacher:'Giáo viên',student:'Học sinh'}[user.role];
    function setMenu(open) {
      frame.classList.toggle('menu-open',open);
      menu.setAttribute('aria-expanded',String(open));
      menu.textContent=open?'Đóng menu':'Menu';
      if (open) sidebar.querySelector('a')?.focus();
      else menu.focus();
    }
    const menu=button('Menu',() => setMenu(!frame.classList.contains('menu-open')),'menu-toggle');
    menu.setAttribute('aria-expanded','false');menu.setAttribute('aria-controls','side-menu');
    const main=el('main',{class:'main',id:'content'});
    const nav=el('nav',{class:'side-nav','aria-label':'Điều hướng chính'},Object.entries(LQ.routes[user.role]).map(([key,label]) => el('a',{href:'#'+key},label)));
    const sidebar=el('aside',{class:'sidebar',id:'side-menu'},LQ.brand(),nav,el('div',{class:'side-footer'},button('Tài khoản cá nhân',() => LQ.navigate('account')),button('Đăng xuất',LQ.signOut)));
    const initials=user.name.trim().split(/\s+/).slice(-2).map(n => n[0]).join('');
    const header=el('header',{class:'topbar'},menu,el('span',{class:'role-text muted'},role),
      el('div',{class:'identity'},el('strong',{},user.name),el('span',{class:'avatar','aria-hidden':'true'},initials)));
    const backdrop=el('div',{class:'menu-backdrop','aria-hidden':'true',onclick:() => setMenu(false)});
    frame.addEventListener('keydown',event => {
      if (event.key==='Escape' && frame.classList.contains('menu-open')) {
        event.preventDefault();
        setMenu(false);
      }
    });
    frame.append(sidebar,header,main,backdrop);
    document.getElementById('app').replaceChildren(frame);
    return LQ.router.start(user,main);
  };
})();
