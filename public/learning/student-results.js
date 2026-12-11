(() => {
  'use strict';
  const LQ=window.LQ;
  LQ.registerPage('student','results',async ctx => {
    const {ui,root,navigate,params}=ctx,official=params.tab==='official';
    const tabs=ui.el('div',{class:'tabs assessment-results-tabs'});
    for (const [key,label,description] of [['practice','Tự luyện tập','Tiến độ học và các lượt luyện'],
      ['official','Kiểm tra chính thức','Kết quả do giáo viên công bố']]) {
      const b=ui.button(label,() => navigate('results',{tab:key}));
      b.append(ui.el('small',{},description));
      b.setAttribute('aria-label',label);
      b.setAttribute('aria-pressed',String((key==='official')===official));tabs.append(b);
    }
    const body=ui.el('div',{class:'stack assessment-results-body'});root.classList.add('learning-page');root.replaceChildren(tabs,body);
    if (official) {
      if (typeof LQ.mountOfficialResults==='function') return LQ.mountOfficialResults({...ctx,root:body});
      body.append(ui.empty('Kết quả do giáo viên công bố sẽ hiển thị khi ghép mô-đun thi chính thức.'));
    } else return LQ.mountPracticeResults({...ctx,root:body});
  });
})();
