(() => {
  'use strict';
  const LQ=window.LQ;
  LQ.registerPage('student','home',async ({root,user,api,ui,navigate,params}) => {
    const {el,card,button}=ui,grade=ui.grade(user);
    const track=grade===10?'core':params.track==='cs'?'cs':'ict';
    const assessment=LQ.loadSummaryPanel({ui,user});
    const {catalog,results}=await api('getStudentHome',{grade,track}).catch(async error=>{
      if (error.status!==404) throw error;
      const [catalog,results]=await Promise.all([api('getLessons',{grade,track}),api('getPracticeResults',{grade,track})]);
      return {catalog,results};
    });
    const lessons=catalog.lessons,read=lessons.filter(l=>l.read),next=lessons.find(l=>!l.read)||lessons[0];
    const attempts=results.attempts.filter(a=>a.status==='submitted'),recent=attempts.slice(0,6);
    const recommendations=results.reviewSuggestions?.slice(0,3)||[];
    const percent=lessons.length?Math.round(read.length/lessons.length*100):0;
    const topicCounts=Object.entries(catalog.topics).map(([key,title])=>({key,title,lessons:lessons.filter(l=>l.topic===key),read:lessons.filter(l=>l.topic===key&&l.read).length}));
    root.classList.add('learning-page','student-dashboard');
    const edition=ui.select('track',catalog.tracks.map(t=>[t.id,t.title]),track);
    edition.onchange=()=>navigate('home',{track:edition.value});
    root.replaceChildren(...(grade>10?[ui.field('Định hướng học tập',edition)]:[]),
      el('section',{class:'student-hero'},el('div',{class:'student-hero-copy'},
        el('span',{class:'eyebrow'},'LEARNING QUIZZ · TIN HỌC '+grade),
        el('h2',{},'Chào '+(user.name||'bạn')+'! Sẵn sàng học tiếp nhé?'),
        el('p',{},next?'Bài tiếp theo: Bài '+next.number+' · '+next.title:'Bạn đã hoàn thành danh sách bài học hiện tại.'),
        el('div',{class:'row'},next?button('Tiếp tục học',()=>navigate('lessons',{lessonId:next.id,track}),'primary'):null,
          button('Luyện tập ngay',()=>navigate('practice',{track})))),
        el('div',{class:'hero-progress'},el('strong',{},percent+'%'),el('span',{},'Hoàn thành học liệu'),
          el('progress',{max:100,value:percent}))),
      el('div',{class:'cards dashboard-stats'},
        ui.metric('Bài đã học',read.length+' / '+lessons.length),
        ui.metric('Lượt luyện đã nộp',results.summary.completed),
        ui.metric('Điểm trung bình',results.summary.average==null?'—':ui.score(results.summary.average)+'/10'),
        ui.metric('Bài cần ôn',results.reviewSuggestions.length)),
      card('Tiến độ theo chủ đề',el('div',{class:'topic-progress-grid'},topicCounts.map(t=>
        el('div',{class:'topic-progress-card','data-topic':t.key},el('div',{class:'topic-progress-title'},
          el('span',{class:'topic-letter'},t.key),el('div',{},el('strong',{},t.key+'. '+t.title),el('small',{},t.read+'/'+t.lessons.length+' bài'))),
          el('progress',{max:Math.max(1,t.lessons.length),value:t.read}),
          el('button',{type:'button',class:'text-button',onclick:()=>navigate('lessons',{topic:t.key,track})},'Mở chủ đề →'))))),
      el('div',{class:'dashboard-columns'},
        card('Lịch sử luyện tập gần đây',recent.length?el('div',{class:'activity-list'},recent.map(a=>
          el('div',{class:'activity-row'},el('div',{},el('strong',{},a.title),el('small',{},ui.date(a.finishedAt))),
            el('span',{class:'score-chip'},ui.score(a.score)+'/10'),
            button('Xem lại',()=>navigate('practice',{attemptId:a.id}))))):ui.empty('Chưa có lượt luyện tập. Hãy bắt đầu từ một bài học.')),
        card('Gợi ý ôn tập',recommendations.length?recommendations.map(r=>
          el('div',{class:'recommend-row'},el('div',{},el('strong',{},r.title),el('p',{class:'hint'},'Có '+r.wrong+' ý/câu cần xem lại.')),
            button('Ôn ngay',()=>navigate('lessons',{lessonId:r.lessonId,track})))):ui.empty('Chưa có gợi ý ôn tập. Tiếp tục luyện để hệ thống nhận diện nội dung cần củng cố.'))),
      card('Lịch kiểm tra và thông báo',assessment));
  });
})();