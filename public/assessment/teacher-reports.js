(() => {
  'use strict';
  const LQ=window.LQ;
  async function mountTeacherReports({root,ui,api,navigate,params}) {
    const {el,button,field,table,card}=ui;
    const {badge,chartGroup,review,download,statBars,distributionChart,points,termLabel,periodLabel,levelNames,competencyNames}=LQ.assessment;
    root.classList.add('assessment-page','assessment-report','report-workspace');
    const go=values=>navigate('reports',values);
    const listState={classId:params.classId,period:params.period};
    const detail=(room,options={})=>go({...listState,classId:room.classId,roomId:room.id,...options});

    if (params.attemptId) {
      const {attempt}=await api('getAttemptDetail',{attemptId:params.attemptId});
      const {room,student,counts,assessment,units}=attempt;
      const duration=Number.isFinite(attempt.finishedAt-attempt.startedAt)&&attempt.startedAt>0&&attempt.finishedAt>=attempt.startedAt
        ?Math.round((attempt.finishedAt-attempt.startedAt)/60000):null;
      root.replaceChildren(button('Quay lại bảng điểm '+room.className,()=>detail(room,{tab:'scores',submitted:params.submitted})),
        el('section',{class:'assessment-report-banner'},el('div',{class:'stack'},el('h2',{},student.name),
          el('p',{},student.username+' · Lớp '+room.className),el('p',{},room.title)),el('strong',{class:'assessment-score'},points(attempt.score)+' / 10')),
        el('div',{class:'assessment-metrics'},ui.metric('Trả lời đúng',counts.total?counts.correct+'/'+counts.total:'—'),
          ui.metric('Thời gian làm',duration==null?'—':duration===0?'Dưới 1 phút':duration+' phút'),ui.metric('Trạng thái','Đã nộp')),
        card('Kết quả theo mức độ nhận thức',statBars(assessment,'levels',{layout:'stacked'})),
        card('Kết quả theo thành phần năng lực',chartGroup(assessment,{foldMatrix:true})),
        card('Bài học cần củng cố',attempt.reviewSuggestions.length?table(['Bài học','Sai hoặc bỏ trống'],
          attempt.reviewSuggestions.map(s=>[s.title,s.wrong])):ui.empty('Chưa có câu cần ôn được gắn với bài học.')),
        el('details',{class:'card report-disclosure'},el('summary',{},'Xem chi tiết bài làm'),review(units)));
      return;
    }

    if (!params.roomId) {
      const {classes}=await api('getReportClasses');
      const selected=classes.find(c=>c.id===params.classId)??classes[0];
      if (!selected) {root.replaceChildren(ui.empty('Chưa có lớp được phân công.'));return;}
      const index=await api('getClassExamReportIndex',{classId:selected.id});
      const periods=[...new Set(index.rooms.map(room=>room.period).filter(Boolean))].sort().reverse();
      const current=params.period==='all'?'all':periods.includes(params.period)?params.period:periods[0]??'all';
      const visible=index.rooms.filter(room=>current==='all'||room.period===current);
      const classFilter=ui.select('report-class',classes.map(c=>[c.id,c.name+(c.canManage?'':' · Xem báo cáo')]),selected.id);
      const periodFilter=ui.select('report-period',[['all','Tất cả học kỳ'],...periods.map(p=>[p,periodLabel(p)])],current);
      classFilter.onchange=()=>go({classId:classFilter.value,period:current});
      periodFilter.onchange=()=>go({classId:selected.id,period:periodFilter.value});
      root.replaceChildren(ui.panel('classes','Tổng quan lớp '+index.className,
        el('div',{class:'assessment-fields'},field('Lớp phụ trách',classFilter),field('Học kỳ',periodFilter))),
        el('div',{class:'assessment-metrics'},ui.metric('Học sinh',index.studentCount),ui.metric('Kỳ kiểm tra',visible.length),
          ui.metric('Đã công bố',visible.filter(r=>r.status==='published').length)),
        ui.panel('exams','Danh sách kỳ kiểm tra',visible.length?el('ul',{class:'workspace-list report-entries'},visible.map(room=>
          el('li',{class:'workspace-list-item report-entry'},el('div',{},el('h3',{},room.title),
            el('p',{class:'hint'},room.submitted+'/'+room.roster+' học sinh đã nộp · '+ui.date(room.startsAt)),badge(room.status)),
            el('div',{class:'report-entry-action'},el('span',{},'Điểm trung bình'),el('strong',{},points(room.average)),
              button('Xem báo cáo chi tiết',()=>go({classId:selected.id,period:current,roomId:room.id}),'primary'))))):
          ui.empty('Chưa có kỳ kiểm tra trong học kỳ này.')));
      return;
    }

    const {report}=await api('getExamReport',{roomId:params.roomId});
    const {room,canManage,students,summary,assessment,coverage,distribution,questionAnalysis}=report,roomId=room.id;
    const tabs=[['overview','Tổng quan'],['scores','Bảng điểm'],['analysis','Phân tích đề']];
    const tab=tabs.some(([id])=>id===params.tab)?params.tab:'overview';
    const switchTab=(id,extra={})=>detail(room,{tab:id,submitted:params.submitted,...extra});
    const refresh=()=>LQ.router.render();
    const header=el('section',{class:'assessment-report-banner'},el('div',{class:'stack'},el('h2',{},room.title),
      el('p',{},room.className+' · Tin học '+room.grade+' · '+room.durationMinutes+' phút · '+termLabel(room.term,room.semester)),badge(room.status)));
    const toolbar=el('div',{class:'row assessment-toolbar'},canManage&&button('Theo dõi phòng',()=>navigate('monitor',{roomId})),
      button('Xuất Excel',async()=>download(await api('exportExamReport',{roomId}))),
      canManage&&room.status==='finished'&&button('Công bố điểm',async()=>{
        if (!ui.confirm('Công bố điểm của phòng cho học sinh?')) return;
        await api('publishResults',{roomId});await refresh();
      },'primary'),canManage&&room.status==='published'&&button(room.answersVisible?'Ẩn đáp án':'Mở xem đáp án',async()=>{
        await api('setAnswerVisibility',{roomId,visible:!room.answersVisible});await refresh();
      }));
    root.replaceChildren(button('Quay lại danh sách báo cáo',()=>go({...listState,classId:room.classId})),header,
      el('div',{class:'tabs report-tabs','aria-label':'Phần báo cáo'},tabs.map(([id,label])=>{
        const node=button(label,()=>switchTab(id));node.setAttribute('aria-pressed',String(tab===id));return node;
      })),toolbar);

    if (tab==='scores') {
      const status=['done','open','support'].includes(params.submitted)?params.submitted:'all';
      const filtered=ui.select('submitted',[['all','Tất cả học sinh'],['done','Đã nộp'],['open','Chưa nộp'],
        ['support','Cần hỗ trợ · Dưới 6,5 điểm']],status);
      filtered.onchange=()=>switchTab('scores',{submitted:filtered.value});
      const list=students.filter(s=>status==='all'||(status==='support'
        ?Number.isFinite(s.score)&&s.score<6.5:(s.status==='submitted')===(status==='done')));
      const markCell=({score,label})=>score==null?el('span',{class:'assessment-term-missing'},label):
        el('strong',{class:'assessment-table-score'},points(score));
      root.append(ui.panel('results','Bảng điểm lớp '+room.className,
        el('p',{class:'hint'},room.period?periodLabel(room.period)+' · Trung bình cộng tính từ hai điểm đã công bố.':
          'Trung bình cộng tính từ hai điểm đã công bố trong cùng học kỳ.'),field('Lọc trạng thái',filtered),
        table(['Học sinh','Điểm / 10','Giữa kỳ / 10','Cuối kỳ / 10','Trung bình cộng / 10','Trạng thái','Nộp lúc (VN)','Báo cáo'],list.map(row=>[
          el('div',{class:'assessment-name'},el('strong',{},row.name),row.username!==row.name&&el('small',{},row.username)),
          el('strong',{class:'assessment-table-score'},points(row.score)),
          markCell(row.termMarks.midterm),markCell(row.termMarks.final),markCell(row.termMarks.average),
          row.status==='absent'?'Chưa làm':badge(row.status),ui.date(row.finishedAt),
          row.attemptId&&button('Xem bài',()=>switchTab('scores',{attemptId:row.attemptId}))
        ]),'Không có học sinh ở trạng thái này.')));
      return;
    }
    if (tab==='analysis') {
      const level=ui.select('analysis-level',[['','Tất cả mức độ'],...Object.entries(levelNames)]);
      const skill=ui.select('analysis-skill',[['','Tất cả năng lực'],...Object.entries(competencyNames).map(([code,name])=>[code,code+' · '+name])]);
      const questions=el('div');
      function draw() {
        const rows=questionAnalysis.filter(q=>(!level.value||level.value===q.level)&&(!skill.value||skill.value===q.competency));
        questions.replaceChildren(table(['Câu hỏi hoặc nhận định','Năng lực','Mức độ','Đúng','Sai','Bỏ trống'],rows.map(q=>
          [q.question,q.competency,levelNames[q.level]??q.level,q.correct+'/'+q.total,q.wrong,q.blank]),
        'Chưa có dữ liệu câu hỏi trong phạm vi này.'));
      }
      level.onchange=draw;skill.onchange=draw;draw();
      const depth=el('div');
      LQ.charts.renderBars(depth,Object.entries(coverage).map(([label,row])=>({label,count:row.total,
        value:row.total||'Chưa đánh giá',note:row.lowSample?'Ít dữ liệu':null})));
      root.append(card('Câu hỏi và nhận định cần xem lại',el('p',{class:'hint'},'Xếp theo số lượt sai hoặc bỏ trống.'),
        el('div',{class:'assessment-fields'},field('Mức độ',level),field('Năng lực',skill)),questions),
        card('Ma trận và năng lực toàn lớp',chartGroup(assessment),el('details',{class:'assessment-topic'},
          el('summary',{},'Số câu và ý trong đề theo năng lực'),depth)));
      return;
    }
    const weakest=Object.entries(assessment.levels).filter(([,v])=>v.total).sort((a,b)=>a[1].percent-b[1].percent);
    const needsReview=weakest.length>0&&weakest[0][1].percent<100;
    root.append(el('div',{class:'assessment-metrics'},ui.metric('Điểm trung bình',points(summary.average)),ui.metric('Điểm cao nhất',points(summary.highest)),
      ui.metric('Điểm thấp nhất',points(summary.lowest)),ui.metric('Đã dự thi',summary.participated+'/'+summary.roster)),
      el('div',{class:'assessment-report-grid'},
        ui.panel('results','Phân bố điểm',summary.submitted?distributionChart(distribution):ui.empty('Chưa có bài đã nộp.')),
        card('Kết quả theo mức độ nhận thức',statBars(assessment,'levels',{layout:'stacked'}))),
      card('Nội dung cần củng cố',needsReview?el('p',{},levelNames[weakest[0][0]]+' có tỷ lệ đúng thấp nhất trong các mức đã đánh giá ('+
        ui.score(weakest[0][1].percent)+'%).'):ui.empty(weakest.length?'Lớp trả lời đúng toàn bộ các mức đã đánh giá.':'Chưa có dữ liệu theo mức độ.'),
        needsReview&&button('Xem câu hỏi cần củng cố',()=>switchTab('analysis'))));
  }
  LQ.registerPage('teacher','reports',mountTeacherReports);
})();
