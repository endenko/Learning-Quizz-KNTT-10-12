(() => {
  'use strict';
  const LQ=window.LQ,{el,button,icon,modal}=LQ.ui;
  LQ.brand=() => el('div',{class:'brand'},el('img',{src:'/lq-mark.webp',alt:''}),'Learning Quizz');
  LQ.renderShell=function(user) {
    LQ.theme.init(user);
    const frame=el('div',{class:'app-frame'});
    const role={admin:'Quản trị viên',teacher:'Giáo viên',student:'Học sinh'}[user.role];
    const main=el('main',{class:'main',id:'content'});
    const nav=el('nav',{class:'side-nav','aria-label':'Điều hướng chính'},
      Object.entries(LQ.routes[user.role]).map(([key,label])=>el('a',{href:'#'+key},icon(key),label)));
    const account=button('Tài khoản cá nhân',()=>LQ.navigate('account'));
    account.prepend(icon('account'));
    const exit=button('Đăng xuất',LQ.signOut);
    exit.prepend(icon('logout'));
    const sidebar=el('aside',{class:'sidebar',id:'side-menu'},LQ.brand(),nav,el('div',{class:'side-footer'},account,exit));
    const menu=el('button',{type:'button',class:'menu-toggle','aria-controls':'side-menu',
      'aria-label':'Menu','aria-expanded':'false'},icon('menu',23));
    const initials=user.name.trim().split(/\s+/).slice(-2).map(n=>n[0]).join('').toLocaleUpperCase('vi');
    const date=new Intl.DateTimeFormat('vi-VN',{timeZone:'Asia/Ho_Chi_Minh',weekday:'long',day:'numeric',month:'numeric',year:'numeric'});
    const tools=el('div',{class:'account-tools'},
      el('span',{class:'today'},icon('rooms',18),date.format(new Date())),
      el('button',{type:'button',class:'palette-open',title:'Đổi giao diện','aria-label':'Đổi giao diện',onclick:()=>{
        const dialog=modal('Giao diện',LQ.theme.picker());
        dialog.classList.add('palette-dialog');
        dialog.addEventListener('close',()=>{
          const inline=main.querySelector('.theme-settings');
          if (inline) inline.replaceWith(LQ.theme.picker());
        },{once:true});
      }},icon('palette',21)),
      el('button',{type:'button',class:'identity',title:'Tài khoản cá nhân','aria-label':'Hồ sơ của '+user.name,
        onclick:()=>LQ.navigate('account')},el('span',{class:'avatar','aria-hidden':'true'},initials),
        el('span',{class:'person'},el('strong',{},user.name),el('small',{},role+(user.className?' · '+user.className:'')))));
    const header=el('header',{class:'topbar'},menu,el('div',{class:'page-head'}),tools);
    function setMenu(open) {
      frame.classList.toggle('menu-open',open);
      main.inert=tools.inert=open;
      const label=open?'Đóng menu':'Menu';
      menu.setAttribute('aria-expanded',String(open));
      menu.setAttribute('aria-label',label);
      menu.replaceChildren(icon(open?'close':'menu',23));
      if (open) nav.querySelector('a')?.focus();
      else menu.focus();
    }
    menu.addEventListener('click',()=>setMenu(!frame.classList.contains('menu-open')));
    const backdrop=el('div',{class:'menu-backdrop','aria-hidden':'true',onclick:()=>setMenu(false)});
    nav.addEventListener('click',event=>{
      const active=event.target.closest('a');
      if (active?.hash===location.hash && frame.classList.contains('menu-open')) setMenu(false);
    });
    const desktop=matchMedia('(min-width:821px)');
    function resize() {
      if (desktop.matches && frame.classList.contains('menu-open')) setMenu(false);
    }
    desktop.addEventListener('change',resize);
    frame.addEventListener('keydown',event=>{
      if(event.key==='Escape'&&frame.classList.contains('menu-open')) {
        event.preventDefault();setMenu(false);
      }
    });
    frame.append(sidebar,header,main,backdrop);
    document.getElementById('app').replaceChildren(frame);
    LQ.disposeShell?.();
    LQ.disposeShell=()=>desktop.removeEventListener('change',resize);
    return LQ.router.start(user,main);
  };
})();
