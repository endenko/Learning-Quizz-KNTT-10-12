(() => {
  'use strict';
  window.LQ.registerPage('admin','assignments',async ({root,api,ui}) => {
    root.classList.add('management-page');
    async function draw() {
      const [{classes},{teachers}]=await Promise.all([api('listClasses'),api('listTeachers')]);
      const rows=classes.filter(c => !c.disabled).map(c => {
        const choices=[['','Chưa phân công'],...teachers.map(t => [t.id,t.name])];
        if (c.ownerId && !teachers.some(t => t.id===c.ownerId)) choices.push([c.ownerId,c.ownerId+' (đã khóa)']);
        const selector=ui.select('ownerId',choices,c.ownerId||'');selector.setAttribute('aria-label','Giáo viên lớp '+c.name);
        const viewers=[0,1].map(index=>{
          const member=c.reportViewerIds?.[index]||'';
          const options=[['','Chưa phân công'],...teachers.map(t=>[t.id,t.name])];
          if (member&&!teachers.some(t=>t.id===member)) options.push([member,member+' (đã khóa)']);
          const input=ui.select('reportViewer'+index,options,member);
          input.setAttribute('aria-label','Giáo viên xem báo cáo '+(index+1)+' lớp '+c.name);
          return input;
        });
        return [c.name,selector,...viewers,ui.button('Lưu phân công',async () => {
          await api('classOwner',{classId:c.id,ownerId:selector.value||null,
            reportViewerIds:viewers.map(input=>input.value).filter(Boolean),version:c.version});
          ui.toast('Đã lưu phân công lớp '+c.name+'.');await draw();
        },'primary')];
      });
      root.replaceChildren(ui.panel('assignments','Giáo viên phụ trách lớp',ui.table(['Lớp','Giáo viên phụ trách','Xem báo cáo 1','Xem báo cáo 2','Thao tác'],rows,'Hãy tạo lớp trước khi phân công.')));
    }
    await draw();
  });
})();
