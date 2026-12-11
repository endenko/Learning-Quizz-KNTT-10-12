(() => {
  'use strict';
  const LQ=window.LQ;
  async function mountTeacherReports({root,ui,api,navigate,params}) {
    const {el,button,field,table,card}=ui,{badge,chartGroup,review,download,statBars,points,termLabel}=LQ.assessment;
    const {rooms}=await api('listExamRooms'),chosen=rooms.find(r=>r.id===params.roomId)??rooms.find(r=>r.classId===params.classId)??rooms[0];
    root.classList.add('assessment-page','assessment-report');
    if (!chosen) {root.replaceChildren(ui.empty('Chưa có phòng thi để xem báo cáo.'));return;}
    const classes=[...new Set(rooms.map(r=>r.className))].sort((a,b)=>a.localeCompare(b,'vi',{numeric:true}));
    const classFilter=ui.select('report-class',classes.map(name=>[name,name]),chosen.className);
    classFilter.onchange=()=>navigate('reports',{roomId:rooms.find(r=>r.className===classFilter.value).id});
    const selector=ui.select('roomId',rooms.filter(r=>r.className===chosen.className)
      .map(r=>[r.id,r.title+' · '+ui.date(r.startsAt)]),chosen.id);
    selector.onchange=()=>navigate('reports',{roomId:selector.value});
    const {report}=await api('getExamReport',{roomId:chosen.id}),{room,students,summary,assessment,coverage,distribution}=report,roomId=room.id;
    const refresh=()=>navigate('reports',{roomId});
    const roster=el('div');
    const filtered=ui.select('submitted',[['all','Tất cả học sinh'],['done','Đã nộp'],['open','Chưa nộp']],'all');
    function showStudents() {
      const list=students.filter(s=>filtered.value==='all'||(s.status==='submitted')===(filtered.value==='done'));
      roster.replaceChildren(table(['Học sinh','Điểm / 10','Trạng thái','Nộp lúc (VN)','Bài làm'],list.map(row=>[
        el('div',{class:'assessment-name'},el('strong',{},row.name),row.username!==row.name&&el('small',{},row.username)),
        el('strong',{class:'assessment-table-score'},points(row.score)),
        row.status==='absent'?el('span',{class:'assessment-status'},'Chưa làm'):badge(row.status),ui.date(row.finishedAt),
        row.attemptId&&button('Xem bài',async()=>{
          const {attempt}=await api('getAttemptDetail',{attemptId:row.attemptId});
          const dialog=ui.modal(row.name+' · '+ui.score(attempt.score)+' / 10',el('div',{class:'stack'},
            el('p',{class:'hint'},attempt.title),chartGroup(attempt.assessment),
            el('h3',{},'Nội dung cần củng cố'),
            attempt.reviewSuggestions.length?table(['Bài học','Số ý sai hoặc bỏ trống'],attempt.reviewSuggestions.map(s=>[
              s.title,s.wrong
            ])):ui.empty('Chưa có gợi ý ôn tập theo bài học.'),
            el('h3',{},'Chi tiết bài làm'),review(attempt.units)));
          dialog.classList.add('assessment-detail-dialog');
        })
      ]),'Không có học sinh ở trạng thái này.'));
    }
    filtered.onchange=showStudents;
    showStudents();
    const histogram=el('div');
    LQ.charts.renderBars(histogram,distribution.map(s=>({...s,value:s.count+' HS'})));
    const depth=el('div'),covered=Object.entries(coverage),small=covered.filter(([,row])=>row.lowSample);
    LQ.charts.renderBars(depth,covered.map(([label,row])=>({label,count:row.total,value:row.total||'Chưa đánh giá',
      note:row.lowSample?'Ít dữ liệu':null})));
    root.replaceChildren(el('div',{class:'assessment-report-banner'},
      el('div',{class:'stack'},el('h2',{},room.title),el('p',{},room.className+' · '+termLabel(room.term,room.semester)),badge(room.status)),
      el('div',{class:'assessment-fields'},field('Lớp học',classFilter),field('Chọn phòng',selector))),
      el('div',{class:'row assessment-toolbar'},button('Theo dõi phòng',()=>navigate('monitor',{roomId})),button('Xuất Excel',async()=>{
        download(await api('exportExamReport',{roomId}));
      }),room.status==='finished'&&button('Công bố điểm',async()=>{
        if (!ui.confirm('Công bố điểm của phòng cho học sinh?')) return;
        await api('publishResults',{roomId});await refresh();
      },'primary'),room.status==='published'&&button(room.answersVisible?'Ẩn đáp án':'Mở xem đáp án',async()=>{
        await api('setAnswerVisibility',{roomId,visible:!room.answersVisible});await refresh();
      })),
      el('div',{class:'assessment-metrics'},ui.metric('Học sinh dự thi',summary.participated+'/'+summary.roster),
        ui.metric('Đã nộp bài',summary.submitted+'/'+summary.roster),ui.metric('Điểm trung bình',points(summary.average)),
        ui.metric('Điểm cao nhất',points(summary.highest)),ui.metric('Điểm thấp nhất',points(summary.lowest))),
      card('Bảng điểm lớp '+room.className,field('Lọc trạng thái',filtered),roster),
      el('div',{class:'assessment-report-grid'},card('Phân bố điểm',summary.submitted?histogram:ui.empty('Chưa có bài nộp để tính phân bố điểm.')),
        card('Kết quả theo mức độ nhận thức',statBars(assessment,'levels'))),
      card('Đánh giá toàn lớp',el('p',{class:'hint'},'Tính trên toàn bộ câu và ý trong các bài đã nộp.'),chartGroup(assessment),
        el('details',{class:'assessment-topic'},el('summary',{},'Độ phủ năng lực của đề'),depth,
          small.length>0&&el('p',{class:'assessment-sample'},small.map(([label])=>label).join(', ')+' chỉ có 1–2 câu hoặc ý trong đề.'))));
  }
  LQ.registerPage('teacher','reports',mountTeacherReports);
})();
