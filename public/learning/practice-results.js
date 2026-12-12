(() => {
  'use strict';
  const LQ=window.LQ;
  LQ.mountPracticeResults=async ({root,user,ui,api,navigate,params}) => {
    const {el,card,button,table}=ui,grade=ui.grade(user);
    const track=grade>10&&['ict','cs'].includes(params.track)?params.track:undefined;
    const [{lessons,tracks},data]=await Promise.all([api('getLessons',{grade,track}),
      api('getPracticeResults',{grade,track,lessonId:params.lessonId||undefined})]);
    const scope={tab:'practice',track,lessonId:params.lessonId};
    const selector=ui.select('lessonId',[['','Tất cả bài học'],...lessons.map(l=>[l.id,'Bài '+l.number+' · '+l.title])],params.lessonId||'');
    selector.onchange=()=>navigate('results',{...scope,lessonId:selector.value||undefined});
    const edition=ui.select('report-track',[['','Tất cả định hướng'],...tracks.map(t=>[t.id,t.title])],track??'');
    edition.onchange=()=>navigate('results',{tab:'practice',track:edition.value||undefined});
    const practiceLink=(a,extra={})=>navigate('practice',{attemptId:a?.id,resultsTrack:track,resultsLesson:params.lessonId,...extra});
    const history=table(['Bài tập','Thời điểm','Trạng thái','Điểm / 10','Chi tiết'],data.attempts.map(a=>[a.title,
      ui.date(a.finishedAt||a.startedAt),a.status==='active'?'Đang làm':'Đã nộp',ui.score(a.score),
      button(a.status==='active'?'Tiếp tục':'Xem lại',()=>practiceLink(a))]),'Chưa có lượt luyện trong phạm vi này.');
    const recent=new Map(data.latest.map(a=>[Number(a.lessonId),a]));
    const needsReview=new Map(data.reviewSuggestions.map(s=>[s.lessonId,s.wrong]));
    const visible=params.lessonId?lessons.filter(l=>String(l.id)===params.lessonId):lessons;
    const lessonRows=visible.map(l=>{
      const row=recent.get(l.id),wrong=needsReview.get(l.id),weak=row&&row.score<6.5;
      const lessonTrack=l.track==='cs'?'cs':track;
      return el('li',{class:'report-study-row'},
        el('div',{class:'report-study-heading'},el('div',{},el('small',{class:'hint'},'Bài '+l.number+(l.track==='cs'?' · Khoa học máy tính':l.track==='ict'?' · Tin học ứng dụng':'')),
          el('h3',{},l.title)),el('strong',{'data-review':String(Boolean(weak))},row?ui.score(row.score)+' / 10':'Chưa luyện')),
        row&&el('progress',{max:10,value:row.score,'aria-label':'Điểm luyện gần nhất của '+l.title}),
        el('div',{class:'row push'},el('span',{class:'hint'},row?
          (wrong?wrong+' câu hoặc ý cần ôn · ':'')+ui.date(row.finishedAt):(l.read?'Đã học bài':'Chưa đánh dấu đã học')),
          el('div',{class:'row'},row&&button('Xem kết quả',()=>practiceLink(row)),
            weak&&button('Ôn tập lại',()=>navigate('lessons',{lessonId:l.id,track:lessonTrack})),
            !row&&button('Bắt đầu luyện tập',()=>practiceLink(null,{lessonId:l.id,track:lessonTrack})))));
    });
    const topicCards=data.topicResults.length?[card('Luyện tập theo chủ đề',data.topicResults.map(a=>el('details',{class:'report-disclosure'},
        el('summary',{},a.title+' · '+ui.score(a.score)+' / 10'),
        LQ.assessment?.statBars(a.assessment,'levels',{layout:'stacked'}),button('Xem bài',()=>practiceLink(a)))))]:[];
    root.classList.add('report-workspace');
    root.replaceChildren(card('Kết quả tự luyện tập',el('div',{class:'assessment-fields'},tracks.length>1&&ui.field('Định hướng',edition),
      ui.field('Lọc theo bài học',selector))),
      el('div',{class:'assessment-metrics'},ui.metric('Bài đã luyện tập',data.summary.lessons+'/'+data.summary.totalLessons),
        ui.metric('Điểm TB lượt gần nhất theo bài',ui.score(data.summary.latestAverage))),
      card('Tiến độ theo bài học',data.reviewSuggestions.length>0&&el('div',{class:'report-review-strip'},
        el('strong',{},'Ưu tiên ôn tập'),data.reviewSuggestions.slice(0,3).map(s=>
          button(s.title+' · '+s.wrong+' câu hoặc ý',()=>navigate('lessons',{lessonId:s.lessonId})))),
        el('ul',{class:'report-study-list'},lessonRows.slice(0,8)),
        lessonRows.length>8&&el('details',{class:'report-disclosure'},el('summary',{},'Xem thêm '+(lessonRows.length-8)+' bài'),
          el('ul',{class:'report-study-list'},lessonRows.slice(8)))),
      el('details',{class:'card report-disclosure'},el('summary',{},'Phân tích năng lực tổng hợp'),
        el('p',{class:'hint'},'Tính từ lượt đã nộp gần nhất của mỗi bài học trong phạm vi đã chọn.'),
        data.summary.lessons?LQ.assessment?.chartGroup(data.assessment):ui.empty('Chưa có bài luyện theo bài học đã nộp.')),
      ...topicCards,
      el('details',{class:'card report-disclosure',open:params.history==='1'},
        el('summary',{},el('h2',{},'Lịch sử bài tập')),history));
  };
})();
