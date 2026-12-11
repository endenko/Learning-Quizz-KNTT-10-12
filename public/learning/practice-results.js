(() => {
  'use strict';
  const LQ=window.LQ;
  LQ.mountPracticeResults=async ({root,user,ui,api,navigate,params}) => {
    const {el,card,button,table}=ui,grade=ui.grade(user);
    const [{lessons},data]=await Promise.all([api('getLessons',{grade}),api('getPracticeResults',{grade,lessonId:params.lessonId||undefined})]);
    const selector=ui.select('lessonId',[['','Tất cả bài và chủ đề'],...lessons.map(l=>[l.id,'Bài '+l.number+' · '+l.title])],params.lessonId||'');
    selector.onchange=()=>navigate('results',{tab:'practice',lessonId:selector.value||undefined});
    const history=table(['Bài tập','Thời điểm','Trạng thái','Điểm / 10','Chi tiết'],data.attempts.map(a=>[a.title,
      ui.date(a.finishedAt||a.startedAt),a.status==='active'?'Đang làm':'Đã nộp',ui.score(a.score),
      button(a.status==='active'?'Tiếp tục':'Xem lại',()=>navigate('practice',{attemptId:a.id}))]),'Chưa có lượt luyện trong phạm vi này.');
    const assessment=LQ.assessment?.chartGroup(data.assessment);
    root.replaceChildren(
      el('div',{class:'cards overview-metrics'},ui.metric('Lượt đã nộp',data.summary.completed),
        ui.metric('Bài đã luyện',data.summary.lessons),ui.metric('Điểm trung bình mỗi lượt',ui.score(data.summary.average))),
      card('Năng lực tổng hợp',el('p',{class:'hint'},'Tổng hợp tất cả lượt luyện đã nộp, gồm luyện lại và luyện theo chủ đề.'),
        data.summary.completed?assessment??ui.empty('Chưa thể hiển thị biểu đồ.'):ui.empty('Chưa có bài luyện đã nộp.')),
      card('Gợi ý ôn tập',data.reviewSuggestions.length?table(['Bài cần ôn','Số ý sai','Ôn tập'],data.reviewSuggestions.map(s=>[s.title,s.wrong,
        button('Xem bài',()=>navigate('lessons',{lessonId:s.lessonId}))])):ui.empty('Chưa có câu sai trong các lượt luyện đã nộp.')),
      card('Lịch sử bài tập',ui.field('Lọc lịch sử theo bài',selector),history));
  };
})();
