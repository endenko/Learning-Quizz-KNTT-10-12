(() => {
  'use strict';
  const LQ=window.LQ;
  async function mountTeacherReports({root,ui,api,navigate,params}) {
    const {el,button,field,table,card}=ui,{badge,chartGroup,review,download}=LQ.assessment;
    const {rooms}=await api('listExamRooms'),chosen=rooms.find(r=>r.id===params.roomId)??rooms[0];
    root.classList.add('assessment-page');
    if (!chosen) {root.replaceChildren(ui.empty('Chưa có phòng thi để xem báo cáo.'));return;}
    const selector=ui.select('roomId',rooms.map(r=>[r.id,r.title+' · '+r.className+' · '+ui.date(r.startsAt)]),chosen.id);
    selector.onchange=()=>navigate('reports',{roomId:selector.value});
    const {report}=await api('getExamReport',{roomId:chosen.id}),{room,students,summary}=report,roomId=room.id;
    const refresh=()=>navigate('reports',{roomId});
    const roster=el('div');
    const filtered=ui.select('submitted',[['all','Tất cả học sinh'],['done','Đã nộp'],['open','Chưa nộp']],'all');
    function showStudents() {
      const list=students.filter(s=>filtered.value==='all'||(s.status==='submitted')===(filtered.value==='done'));
      roster.replaceChildren(table(['Học sinh','Trạng thái','Nộp lúc (VN)','Bài làm'],list.map(row=>[
        row.name,row.status==='absent'?el('span',{class:'assessment-status'},'Chưa làm'):badge(row.status),ui.date(row.finishedAt),
        row.attemptId&&button('Xem bài',async()=>{
          const {attempt}=await api('getAttemptDetail',{attemptId:row.attemptId});
          const dialog=ui.modal(row.name+' · '+ui.score(attempt.score)+' / 10',el('div',{class:'stack'},
            el('p',{class:'hint'},attempt.title),el('h3',{},'Năng lực của học sinh'),chartGroup(attempt.assessment),
            el('h3',{},'Chi tiết bài làm'),review(attempt.units)));
          dialog.classList.add('assessment-detail-dialog');
        })
      ]),'Không có học sinh ở trạng thái này.'));
    }
    filtered.onchange=showStudents;
    showStudents();
    root.replaceChildren(field('Chọn phòng',selector),card(null,
      el('div',{class:'row push'},el('h2',{},room.title+' · '+room.className),badge(room.status)),
      el('div',{class:'row'},button('Theo dõi phòng',()=>navigate('monitor',{roomId})),button('Xuất Excel',async()=>{
        download(await api('exportExamReport',{roomId}));
      }),room.status==='finished'&&button('Công bố điểm',async()=>{
        if (!ui.confirm('Công bố điểm của phòng cho học sinh?')) return;
        await api('publishResults',{roomId});await refresh();
      },'primary'),room.status==='published'&&button(room.answersVisible?'Ẩn đáp án':'Mở xem đáp án',async()=>{
        await api('setAnswerVisibility',{roomId,visible:!room.answersVisible});await refresh();
      }))),
      el('div',{class:'cards overview-metrics'},ui.metric('Học sinh',summary.roster),ui.metric('Đã nộp',summary.submitted),
        ui.metric('Chưa nộp',summary.roster-summary.submitted)),
      card('Danh sách làm bài',field('Lọc trạng thái',filtered),roster));
  }
  LQ.registerPage('teacher','reports',mountTeacherReports);
})();
