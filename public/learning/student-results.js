(() => {
  'use strict';
  const LQ=window.LQ;
  LQ.registerPage('student','results',async ctx => {
    const {ui,root,navigate,params}=ctx,official=params.tab==='official';
    const tabs=ui.el('nav',{class:'tabs assessment-results-tabs','aria-label':'Loại kết quả'});
    for (const [key,label,description] of [['practice','Tự luyện tập','Tiến độ học và các lượt luyện'],
      ['official','Kiểm tra chính thức','Kết quả do giáo viên công bố']]) {
      const b=ui.button(label,() => navigate('results',{tab:key}));
      b.append(ui.el('small',{},description));
      b.setAttribute('aria-label',label);
      b.setAttribute('aria-controls','student-results-panel');
      b.setAttribute('aria-pressed',String((key==='official')===official));tabs.append(b);
    }
    const status=ui.el('p',{class:'loading',role:'status'},official?'Đang tải kết quả kiểm tra chính thức…':'Đang tải kết quả tự luyện tập…');
    const body=ui.el('div',{id:'student-results-panel',class:'stack assessment-results-body','aria-busy':'true'});
    root.classList.add('learning-page');root.replaceChildren(tabs,status,body);
    try {
      const mount=official?LQ.mountOfficialResults:LQ.mountPracticeResults;
      if (typeof mount!=='function') throw Error('Chưa tải được phần hiển thị kết quả.');
      await mount({...ctx,root:body});
    } catch (error) {
      body.replaceChildren(ui.card('Chưa tải được kết quả',ui.el('p',{class:'error',role:'alert'},error.message),
        ui.button('Tải lại kết quả',()=>navigate('results',params))));
    } finally {
      status.remove();body.removeAttribute('aria-busy');
    }
  });
})();
