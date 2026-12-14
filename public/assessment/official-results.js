(() => {
  'use strict';
  const LQ=window.LQ;

  function averageCard(el,points,periodLabel,terms,period) {
    const complete=terms.every(t=>Number.isFinite(t.score));
    const heading=el('h3',{},'Điểm trung bình hai kỳ');
    if (!period) return el('section',{class:'official-average', 'aria-label':'Điểm trung bình hai kỳ'},
      heading,el('p',{class:'hint'},'Chọn một học kỳ để tính điểm trung bình.'));
    const entries=el('dl',{class:'official-average-marks'},terms.map(t=>el('div',{},
      el('dt',{},t.label),el('dd',{},t.score!=null?points(t.score)+' / 10':t.row?'Chưa công bố':'Chưa có kết quả'))));
    // Average the two marks as displayed, using hundredths to keep the formula consistent.
    const marks=complete?terms.map(t=>Math.round(100*Number(t.score.toLocaleString('en-US',{
      maximumFractionDigits:2,useGrouping:false
    })))):[];
    const average=complete?(marks[0]+marks[1])/200:null;
    return el('section',{class:'official-average', 'aria-label':'Điểm trung bình hai kỳ'},
      heading,el('p',{class:'hint'},periodLabel(period)),entries,
      complete?el('div',{class:'official-average-result'},
        el('p',{class:'official-average-formula'},'('+points(marks[0]/100)+' + '+points(marks[1]/100)+') ÷ 2 = '+points(average)),
        el('strong',{},points(average),el('small',{},' / 10'))):
        el('p',{class:'hint official-average-formula'},'Có đủ hai điểm đã công bố mới tính được trung bình.'));
  }
  LQ.mountOfficialResults=async ({root,ui,api,navigate,params})=>{
    const {el,button,table,card}=ui,{chartGroup,review,points,termLabel,periodLabel,trendChart,badge}=LQ.assessment;
    const term=['midterm','final'].includes(params.term)?params.term:undefined;
    const schoolYear=/^\d{4}$/.test(params.schoolYear??'')?params.schoolYear:undefined;
    const state={tab:'official',term,schoolYear,period:params.period,from:params.from,to:params.to};
    const period=params.roomId||params.period==='all'?undefined:params.period||'latest';
    const from=params.from?Date.parse(params.from+'T00:00:00+07:00'):undefined;
    const to=params.to?Date.parse(params.to+'T00:00:00+07:00')+86400000:undefined;
    if (Number.isNaN(from) || Number.isNaN(to)) throw Error('Ngày lọc kết quả không hợp lệ.');
    const {results,pending,assessment,years,periods,selectedPeriod}=await api('getMyOfficialResults',{
      roomId:params.roomId,from,to,period,schoolYear:params.roomId?undefined:schoolYear,term:params.roomId?undefined:term
    });
    const selected=results.find(r=>r.id===params.attemptId);
    root.classList.add('assessment-page','assessment-report','report-workspace');
    if (selected) {
      root.replaceChildren(button('Về kết quả kiểm tra',()=>navigate('results',state)),
        el('section',{class:'assessment-report-banner'},
          el('div',{class:'stack'},el('h2',{},selected.title),el('p',{},selected.className+' · '+ui.date(selected.finishedAt))),
          el('strong',{class:'assessment-score'},points(selected.score)+' / 10')),
        card('Năng lực theo bài kiểm tra',chartGroup(selected.assessment,{foldMatrix:true})),
        card('Chi tiết bài làm',selected.units?review(selected.units):ui.empty('Giáo viên chưa mở xem đáp án.')));
      if (selected.reviewSuggestions.length) root.append(card('Gợi ý ôn tập',table(['Bài học','Số ý sai','Mở bài'],selected.reviewSuggestions.map(r=>[
        r.title,r.wrong,button('Xem bài',()=>navigate('lessons',{lessonId:r.lessonId}))
      ]))));
      return;
    }
    const tabs=el('div',{class:'tabs assessment-period-tabs'},[[undefined,'Tổng hợp'],['midterm','Giữa kỳ'],['final','Cuối kỳ']].map(([id,label])=>{
      const tab=button(label,()=>navigate('results',{...state,term:id}));
      tab.setAttribute('aria-pressed',String(id===term));return tab;
    }));
    const pick=ui.select('period',[['all','Tất cả học kỳ'],...periods.map(p=>[p,periodLabel(p)])],selectedPeriod??'all');
    if (!pick.value) pick.value='all';
    pick.onchange=()=>navigate('results',{...state,period:pick.value,roomId:undefined});
    const year=ui.select('school-year',[['','Tất cả năm học'],...years.map(y=>[y,y+'–'+(Number(y)+1)])],schoolYear??'');
    year.onchange=()=>navigate('results',{...state,schoolYear:year.value||undefined,period:undefined});
    const filtering=params.from||params.to;
    const filters=!params.roomId&&el('details',{class:'assessment-result-filter',open:!!filtering},
      el('summary',{},filtering?'Lọc theo ngày · Đang áp dụng':'Lọc theo ngày'),
      ui.form('Áp dụng',data=>navigate('results',{...state,period:undefined,from:data.from||undefined,to:data.to||undefined}),
        el('div',{class:'assessment-fields'},ui.field('Từ ngày (VN)',ui.input('from',{type:'date',value:params.from??''})),
          ui.field('Đến ngày (VN)',ui.input('to',{type:'date',value:params.to??''}))),
        filtering&&button('Xóa bộ lọc',()=>navigate('results',{tab:'official',term}))));
    const open=row=>navigate('results',{...state,roomId:row.roomId,attemptId:row.id});
    const records=[...results,...pending].sort((a,b)=>b.finishedAt-a.finishedAt);
    const listing=records.length?el('ul',{class:'workspace-list'},records.map(row=>{
      const published=Number.isFinite(row.score);
      return el('li',{class:'workspace-list-item assessment-result-row'},
        el('div',{},el('h3',{},row.title),el('p',{class:'hint'},row.className+' · '+ui.date(row.finishedAt)),
          published?badge('published'):el('span',{class:'assessment-status','data-status':'pending'},'Chưa công bố')),
        published&&el('div',{class:'assessment-result-actions'},el('strong',{class:'assessment-score'},points(row.score)+' / 10'),
          button('Xem bài',()=>open(row))));
    })):ui.empty('Kết quả do giáo viên công bố sẽ hiển thị tại đây.');
    const recent=term?[term]:['midterm','final'];
    const terms=['midterm','final'].map(type=>{
      const row=records.find(r=>r.term===type&&(!selectedPeriod||r.period===selectedPeriod));
      return {type,row,label:termLabel(type,row?.semester??selectedPeriod?.at(-1)),score:Number.isFinite(row?.score)?row.score:null};
    });
    const highlights=!params.roomId&&el('div',{class:'official-highlights'},terms.filter(t=>recent.includes(t.type)).map(t=>
      el('div',{class:'official-highlight'},el('span',{},t.label),
        t.score==null?el('span',{class:'assessment-status','data-status':t.row?'pending':null},t.row?'Chưa công bố':'Chưa có kết quả'):
          el('strong',{},points(t.score)+' / 10'),t.score!=null&&button('Xem chi tiết',()=>open(t.row)))));
    const trend=!params.roomId&&!term&&selectedPeriod&&terms.some(t=>t.score!=null)&&
      el('section',{class:'official-section official-trend'},el('h3',{},'Kết quả qua các kỳ kiểm tra'),trendChart(terms));
    const totals=!params.roomId&&!term&&periods.length>0&&el('div',{
      class:'official-score-summary'+(trend?' official-score-summary-with-trend':'')
    },trend,averageCard(el,points,periodLabel,terms,selectedPeriod));
    const overview=card(params.roomId?'Lịch sử kiểm tra':'Kết quả kiểm tra chính thức',
      !params.roomId&&el('div',{class:'assessment-fields'},ui.field('Năm học',year),ui.field('Học kỳ',pick)),!params.roomId&&tabs,
      filters,highlights,totals,
      el('section',{class:'official-section'},!params.roomId&&el('h3',{},'Lịch sử kiểm tra'),listing),
      !params.roomId&&results.length>0&&el('details',{class:'report-disclosure official-aggregate'},
        el('summary',{},selectedPeriod?'Phân tích kết quả học kỳ':'Phân tích kết quả tổng hợp'),
        el('p',{class:'hint'},'Số liệu từ '+results.length+' bài kiểm tra đã công bố'+(selectedPeriod?' · '+periodLabel(selectedPeriod):'')+'.'),
        chartGroup(assessment)));
    overview.classList.add('official-overview');
    root.replaceChildren(overview);
    if (params.roomId) root.prepend(button('Xem mọi kết quả',()=>navigate('results',{tab:'official'})));
  };
})();
