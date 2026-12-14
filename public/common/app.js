(() => {
  'use strict';
  const LQ=window.LQ, ui=LQ.ui, {el}=ui;
  const installed=new Map();
  const commonAssets=new Set(['charts.js','assessment.css']);
  function loadAsset(name) {
    if (installed.has(name)) return installed.get(name);
    const pending=new Promise((resolve,reject)=>{
      const css=name.endsWith('.css'),path='/assessment/'+name;
      const node=css?el('link',{rel:'stylesheet',href:path}):el('script',{src:path});
      if (!css) node.async=false; // download concurrently, execute in insertion order
      node.onload=resolve;
      node.onerror=()=>{node.remove();reject(Error('Không tải được mô-đun '+name));};
      document.head.append(node);
    });
    installed.set(name,pending);
    pending.catch(()=>installed.delete(name));
    return pending;
  }
  async function loadAssessment(modules,role) {
    if (role==='admin') return;
    const names=(modules.assessmentAssets||[]).filter(name=>/^[a-z-]+\.(js|css)$/.test(name) &&
      (commonAssets.has(name) || name.startsWith(role+'-') || (role==='student' && name==='official-results.js')));
    await Promise.all(names.map(loadAsset));
  }
  async function boot(initial=null) {
    try {
      const {user,modules}=initial?.user && initial?.modules ? initial : await LQ.api('me');
      LQ.modules=modules || {};
      await loadAssessment(LQ.modules,user.role);await LQ.renderShell(user);
    } catch(error) {
      if (error.status===401) renderLogin();else ui.showError(document.getElementById('app'),error);
    }
  }
  function renderLogin() {
    LQ.disposeShell?.();LQ.router.stop();document.querySelectorAll('dialog[open]').forEach(d => d.close());
    LQ.theme.reset();
    document.title='Đăng nhập · Learning Quizz';
    const {icon}=ui;
    const username=ui.input('username',{id:'login-name',required:true,autocomplete:'username',
      placeholder:'Nhập tên đăng nhập',autocapitalize:'none',spellcheck:'false'});
    const password=ui.input('password',{id:'login-password',required:true,type:'password',
      autocomplete:'current-password',placeholder:'Nhập mật khẩu'});
    const toggle=el('button',{type:'button',class:'show-password','aria-label':'Hiện mật khẩu',
      'aria-controls':password.id,onclick:()=>{
        const visible=password.type==='password';
        password.type=visible?'text':'password';
        toggle.replaceChildren(icon(visible?'hidden':'eye'));
        toggle.setAttribute('aria-label',visible?'Ẩn mật khẩu':'Hiện mật khẩu');
      }},icon('eye'));
    function credential(title,control,symbol,extra) {
      return el('div',{class:'field'},el('label',{for:control.id},title),
        el('div',{class:'credential'},icon(symbol),control,extra));
    }
    const help=el('p',{class:'login-help',id:'login-help',hidden:true},
      'Liên hệ quản trị viên của trường để được cấp lại mật khẩu. Hãy cung cấp họ tên, lớp và tên đăng nhập.');
    const forgot=el('button',{type:'button',class:'forgot','aria-controls':help.id,'aria-expanded':'false',
      onclick:()=>{help.hidden=!help.hidden;forgot.setAttribute('aria-expanded',String(!help.hidden));}},'Quên mật khẩu?');
    const form=ui.form('Đăng nhập',async data=>{
      const initial=await LQ.api('login',data);
      await boot(initial);
    },credential('Tên đăng nhập',username,'account'),credential('Mật khẩu',password,'lock',toggle),forgot,help);
    form.querySelector('[type=submit]').append(icon('arrow'));
    const art=el('div',{class:'login-art'},LQ.brand(),
      el('div',{class:'study-scene'},el('h2',{},'Tin học lớp 10–12'),
        el('p',{},'Kết nối tri thức với cuộc sống'),
        el('img',{class:'hero',src:'/common/study.svg',alt:'',fetchpriority:'high'})));
    const right=el('section',{class:'login-form'},el('h1',{},'Đăng nhập'),
      el('p',{class:'muted'},'Sử dụng tài khoản do nhà trường cấp.'),form);
    document.getElementById('app').replaceChildren(el('main',{class:'login-wrap'},el('div',{class:'login-panel'},art,right)));
  }
  LQ.signOut=async () => {await LQ.api('logout');history.replaceState(null,'',location.pathname);renderLogin();};
  LQ.renderLogin=renderLogin;
  LQ.examSummary=async () => LQ.modules?.assessmentActions?.includes('getExamSummary')?LQ.api('getExamSummary'):null;
  window.addEventListener('lq-session-ended',renderLogin);
  boot();
})();
