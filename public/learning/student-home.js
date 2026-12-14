(() => {
  'use strict';
  const LQ=window.LQ;
  LQ.registerPage('student','home',async ({root,user,api,ui,navigate,params}) => {
    const {el,button,panel,icon,dashboardMetric:stat}=ui,grade=ui.grade(user);
    const track=grade===10?'core':params.track==='cs'?'cs':'ict';
    const assessment=LQ.loadSummaryPanel({ui,user});
    const {catalog,results}=await api('getStudentHome',{grade,track}).catch(async error=>{
      if (error.status!==404) throw error;
      const [catalog,results]=await Promise.all([api('getLessons',{grade,track}),api('getPracticeResults',{grade,track})]);
      return {catalog,results};
    });
    const lessons=catalog.lessons,read=lessons.filter(l=>l.read),next=lessons.find(l=>!l.read);
    const recent=results.attempts.filter(a=>a.status==='submitted').slice(0,5);
    const recommendations=results.reviewSuggestions.slice(0,3);
    const percent=lessons.length?Math.round(read.length/lessons.length*100):0;
    const topics=Object.entries(catalog.topics).map(([key,title])=>{
      const items=lessons.filter(l=>l.topic===key);
      return {key,title,count:items.length,done:items.filter(l=>l.read).length};
    }).filter(t=>t.count);
    root.classList.add('learning-page','student-dashboard');
    const edition=ui.select('track',catalog.tracks.map(t=>[t.id,t.title]),track);
    edition.onchange=()=>navigate('home',{track:edition.value});
    const description=next?'Bài '+next.number+' · '+next.title:
      lessons.length?'Bạn đã học hết '+lessons.length+' bài. Cùng ôn lại những phần cần củng cố nhé!':'Chưa có bài học cho định hướng này.';
    const progress=panel('lessons','Tiến độ theo chủ đề',
      el('div',{class:'progress-summary'},el('strong',{},'Tin học '+grade),
        el('span',{},read.length+'/'+lessons.length+' bài'),el('strong',{},percent+'%'),
        el('progress',{value:percent,max:100,'aria-label':'Tiến độ toàn bộ bài học'})),
      el('div',{class:'topic-progress-grid'},topics.map(({key,title,count,done})=>
        el('a',{href:'#lessons?'+new URLSearchParams({topic:key,track}),class:'topic-progress-card','data-topic':key},
          el('span',{class:'topic-letter'},key),el('strong',{},title),el('small',{},done+'/'+count+' bài'),
          el('progress',{max:count,value:done,'aria-label':title}),icon('next',16)))));
    if (grade>10) progress.querySelector('.progress-summary').before(ui.field('Định hướng học tập',edition));
    const review=panel('review','Gợi ý ôn tập',recommendations.length?recommendations.map(r=>
      el('a',{class:'review-link',href:'#lessons?'+new URLSearchParams({lessonId:r.lessonId,track})},
        el('div',{},el('strong',{},r.title),el('small',{},r.wrong+' câu hoặc ý cần xem lại')),icon('next',17))):
      ui.empty('Khi có câu trả lời sai, bài cần ôn sẽ hiện tại đây.'));
    const average=results.summary.latestAverage;
    const mean=stat('results','Điểm TB theo bài',average==null?'—':ui.score(average),average==null?'':' / 10');
    mean.title='Mỗi bài chỉ tính lần luyện tập đã nộp gần nhất.';
    mean.setAttribute('aria-description',mean.title);
    root.replaceChildren(
      ui.welcome('Chào '+(user.name||'bạn')+'!',description,
        next?button(read.length?'Tiếp tục học':'Bắt đầu học',()=>navigate('lessons',{lessonId:next.id,track}),'primary'):
          button('Xem bài học',()=>navigate('lessons',{track}),'primary'),
        button('Luyện tập ngay',()=>navigate('practice',{track}))),
      el('div',{class:'cards dashboard-stats'},
        stat('lessons','Bài đã học',read.length,' / '+lessons.length),
        stat('practice','Lượt luyện đã nộp',results.summary.completed),
        mean,
        stat('review','Bài cần ôn',results.reviewSuggestions.length)),
      el('div',{class:'dashboard-columns'},
        el('div',{class:'stack'},progress,
          panel('history','Lịch sử luyện tập gần đây',recent.length?el('div',{class:'activity-list'},recent.map(a=>
            el('div',{class:'activity-row'},el('div',{},el('strong',{},a.title),el('small',{},ui.date(a.finishedAt))),
              el('span',{class:'score-chip','data-low':String(a.score<5)},ui.score(a.score)+'/10'),
              button('Xem lại',()=>navigate('practice',{attemptId:a.id,resultsTrack:track}))))):ui.empty('Bạn chưa nộp bài luyện tập nào.'))),
        el('div',{class:'stack'},review,panel('rooms','Lịch kiểm tra và thông báo',assessment))));
  });
})();
