(() => {
  'use strict';
  const LQ=window.LQ;
  LQ.mountOfficialResults=async ({root,ui,api,navigate,params})=>{
    const {el,button,table,card}=ui,{chartGroup,review,points,statBars,termLabel,badge}=LQ.assessment;
    const term=['midterm','final'].includes(params.term)?params.term:undefined;
    const state={tab:'official',term,period:params.period,from:params.from,to:params.to};
    const period=params.roomId||params.period==='all'?undefined:params.period||'latest';
    const from=params.from?Date.parse(params.from+'T00:00:00+07:00'):undefined;
    const to=params.to?Date.parse(params.to+'T00:00:00+07:00')+86400000:undefined;
    if (Number.isNaN(from) || Number.isNaN(to)) throw Error('Ngày lọc kết quả không hợp lệ.');
    const {results,assessment,periods,selectedPeriod}=await api('getMyOfficialResults',{
      roomId:params.roomId,from,to,period,term:params.roomId?undefined:term
    });
    const selected=results.find(r=>r.id===params.attemptId);
    root.classList.add('assessment-page','assessment-report');
    if (selected) {
      root.replaceChildren(button('Về kết quả kiểm tra',()=>navigate('results',state)),
        el('section',{class:'assessment-report-banner'},
          el('div',{class:'stack'},el('h2',{},selected.title),el('p',{},selected.className+' · '+ui.date(selected.finishedAt))),
          el('strong',{class:'assessment-score'},points(selected.score)+' / 10')),
        card('Năng lực theo bài kiểm tra',chartGroup(selected.assessment)),
        card('Chi tiết bài làm',selected.units?review(selected.units):ui.empty('Giáo viên chưa mở xem đáp án.')));
      if (selected.reviewSuggestions.length) root.append(card('Gợi ý ôn tập',table(['Bài học','Số ý sai','Mở bài'],selected.reviewSuggestions.map(r=>[
        r.title,r.wrong,button('Xem bài',()=>navigate('lessons',{lessonId:r.lessonId}))
      ]))));
      return;
    }
    function periodLabel(key) {
      const [year,half]=key.split('-');
      return 'Học kỳ '+(half==='2'?'II':'I')+' · '+year+'–'+(Number(year)+1);
    }
    const tabs=el('div',{class:'tabs assessment-period-tabs'},[[undefined,'Tổng hợp'],['midterm','Giữa kỳ'],['final','Cuối kỳ']].map(([id,label])=>{
      const tab=button(label,()=>navigate('results',{...state,term:id}));
      tab.setAttribute('aria-pressed',String(id===term));return tab;
    }));
    const pick=ui.select('period',[['all','Tất cả học kỳ'],...periods.map(p=>[p,periodLabel(p)])],selectedPeriod??'all');
    if (!pick.value) pick.value='all';
    pick.onchange=()=>navigate('results',{...state,period:pick.value,roomId:undefined});
    const filtering=params.from||params.to;
    const filters=!params.roomId&&el('details',{class:'assessment-result-filter',open:!!filtering},
      el('summary',{},filtering?'Lọc theo ngày · Đang áp dụng':'Lọc theo ngày'),
      ui.form('Áp dụng',data=>navigate('results',{...state,period:undefined,from:data.from||undefined,to:data.to||undefined}),
        el('div',{class:'assessment-fields'},ui.field('Từ ngày (VN)',ui.input('from',{type:'date',value:params.from??''})),
          ui.field('Đến ngày (VN)',ui.input('to',{type:'date',value:params.to??''}))),
        filtering&&button('Xóa bộ lọc',()=>navigate('results',{tab:'official',term}))));
    const listing=results.length?el('ul',{class:'workspace-list'},results.map(row=>el('li',{class:'workspace-list-item assessment-result-row'},
      el('div',{},el('h3',{},row.title),el('p',{class:'hint'},row.className+' · '+ui.date(row.finishedAt)),badge('published')),
      el('div',{class:'assessment-result-actions'},el('strong',{class:'assessment-score'},points(row.score)+'/10'),
        button('Xem bài',()=>navigate('results',{...state,roomId:row.roomId,attemptId:row.id})))))):
      ui.empty('Kết quả do giáo viên công bố sẽ hiển thị tại đây.');
    const recent=term?[term]:['midterm','final'];
    const highlights=results.length>0&&!params.roomId&&el('div',{class:'official-highlights'},recent.map(type=>{
        const row=results.find(r=>r.term===type);
        return el('div',{class:'official-highlight'},el('span',{},row?termLabel(type,row.semester):termLabel(type)),
          el('strong',{},row?points(row.score):'—'),row&&el('small',{},'Điểm bài gần nhất'));
      }));
    const overview=card(params.roomId?'Lịch sử kiểm tra':'Kết quả kiểm tra chính thức',
      !params.roomId&&el('div',{class:'official-controls'},tabs,ui.field('Học kỳ',pick)),filters,highlights,
      el('section',{class:'official-section'},!params.roomId&&el('h3',{},'Lịch sử kiểm tra'),listing),
      !params.roomId&&results.length>0&&el('section',{class:'official-section official-aggregate'},
        el('h3',{},selectedPeriod?'Kết quả trả lời tổng hợp trong học kỳ':'Kết quả trả lời tổng hợp'),
        el('p',{class:'hint'},'Số liệu từ '+results.length+' bài kiểm tra đã công bố'+(selectedPeriod?' · '+periodLabel(selectedPeriod):'')+'.'),
        statBars(assessment,'competencies',{layout:'stacked'})));
    overview.classList.add('official-overview');
    root.replaceChildren(overview);
    if (params.roomId) root.prepend(button('Xem mọi kết quả',()=>navigate('results',{tab:'official'})));
  };
})();
