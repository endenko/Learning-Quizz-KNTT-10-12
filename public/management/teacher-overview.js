(() => {
  'use strict';
  const LQ=window.LQ;
  LQ.registerPage('teacher','overview',async ({root,api,ui,navigate,user})=>{
    const {el,card,button}=ui;
    const assessment=LQ.loadSummaryPanel({ui,user});
    const {classes,rosters}=await api('getTeacherOverview').catch(async error=>{
      if (error.status!==404) throw error;
      const {classes}=await api('listClasses');
      return {classes,rosters:await Promise.all(classes.map(c=>api('getClassLearningProgress',{classId:c.id})))};
    });
    const students=rosters.flatMap(r=>r.students),active=students.filter(s=>s.completed>0).length;
    const averages=students.map(s=>s.average).filter(Number.isFinite);
    const mean=averages.length?averages.reduce((a,b)=>a+b,0)/averages.length:null;
    const search=ui.input('student-search',{type:'search',placeholder:'Tên hoặc tài khoản'});
    const filter=ui.select('practice-status',[['all','Tất cả học sinh'],['submitted','Đã nộp bài'],['pending','Chưa nộp bài']],'all');
    const directory=el('div');
    function draw(){
      const rows=classes.flatMap((c,i)=>rosters[i].students.filter(s=>(filter.value==='all'||(s.completed>0)===(filter.value==='submitted'))&&(s.name+' '+s.id).toLocaleLowerCase('vi').includes(search.value.trim().toLocaleLowerCase('vi'))).map(s=>[
        el('a',{href:'#classes?'+new URLSearchParams({classId:c.id,userId:s.id})},s.name),c.name,s.completed,ui.score(s.average)]));
      directory.replaceChildren(ui.table(['Học sinh','Lớp','Lượt đã nộp','Điểm TB'],rows,'Chưa tìm thấy học sinh.'));
    }
    filter.onchange=draw;search.oninput=draw;draw();
    root.classList.add('management-page','teacher-dashboard');
    root.replaceChildren(
      el('section',{class:'teacher-hero'},el('div',{},el('span',{class:'eyebrow'},'TEACHER WORKSPACE'),
        el('h2',{},'Bảng điều khiển giảng dạy'),
        el('p',{},'Quản lí lớp học, theo dõi tiến độ và hỗ trợ học sinh theo dữ liệu học tập.')),
        el('div',{class:'row'},button('Mở ngân hàng đề',()=>navigate('exams'),'primary'),button('Xem phòng thi',()=>navigate('rooms')))),
      el('div',{class:'cards dashboard-stats'},ui.metric('Lớp theo dõi',classes.length),
        ui.metric('Tổng học sinh',students.length),ui.metric('Học sinh đã luyện',active),
        ui.metric('Điểm luyện trung bình',mean==null?'—':ui.score(mean)+'/10')),
      el('div',{class:'dashboard-columns'},
        card('Tình hình từng lớp',classes.length?classes.map((c,i)=>{
          const list=rosters[i].students,done=list.filter(s=>s.completed).length;
          return el('div',{class:'teacher-room-card'},el('div',{},el('h3',{},c.name),
            el('p',{class:'hint'},list.length+' học sinh · '+done+' đã luyện'+(c.canManage===false?' · Xem báo cáo':''))),
            el('progress',{max:Math.max(1,list.length),value:done}),
            button('Mở lớp',()=>navigate('classes',{classId:c.id})));
        }):ui.empty('Chưa có lớp được phân công.')),
        card('Lịch kiểm tra và điểm công bố',assessment)),
      card('Theo dõi học sinh',ui.field('Tìm học sinh',search),ui.field('Trạng thái luyện tập',filter),directory),
      card('Hoạt động cần chú ý',students.filter(s=>s.completed===0).length?
        el('p',{},students.filter(s=>s.completed===0).length+' học sinh chưa có lượt luyện tập. Mở lớp để xem chi tiết.'):
        ui.empty('Các học sinh đều đã có lượt luyện tập.')));
  });
  LQ.loadSummaryPanel=function({ui,user}) {
    const {el,button}=ui, panel=el('div',{class:'stack',role:'status'});
    async function load() {
      panel.setAttribute('aria-busy','true');
      panel.replaceChildren(el('p',{class:'loading'},'Đang tải lịch kiểm tra…'));
      try {panel.replaceChildren(await LQ.summaryContent({ui,user}));}
      catch(error) {panel.replaceChildren(ui.empty('Chưa tải được lịch kiểm tra.'),button('Thử lại',load));}
      finally {panel.removeAttribute('aria-busy');}
    }
    void load();return panel;
  };
  LQ.summaryContent=async function({ui,user}) {
    const {el,empty}=ui,data=await LQ.examSummary(),rooms=data?.rooms??[],recent=data?.recentResults??[];
    const status={scheduled:'Đã lên lịch',waiting:'Đang chờ',active:'Đang thi'};
    const teacher=user.role==='teacher',route=teacher?'rooms':'exams';
    const roomRows=rooms.slice(0,4).map(room=>el('li',{class:'workspace-list-item'},
      el('div',{},el('strong',{},room.title),el('p',{class:'hint'},ui.date(room.startsAt)+' · '+room.className)),
      LQ.assessment?.badge(room.status)??el('span',{class:'badge'},status[room.status]??room.status)));
    const scores=recent.length?el('section',{},el('h3',{},'Điểm đã công bố'),
      el('ul',{class:'workspace-list'},recent.slice(0,3).map(r=>el('li',{class:'workspace-list-item'},
        el('a',{href:'#results?tab=official&roomId='+encodeURIComponent(r.roomId)+'&attemptId='+encodeURIComponent(r.id)},r.title),
        el('strong',{class:'workspace-list-score'},ui.score(r.score)+'/10'))))):null;
    return el('div',{class:'stack'},roomRows.length?el('ul',{class:'workspace-list'},roomRows):empty('Chưa có lịch kiểm tra sắp tới.'),
      el('a',{class:'workspace-link',href:'#'+route},teacher?'Đến phòng kiểm tra':'Xem lịch của lớp'),scores);
  };
})();