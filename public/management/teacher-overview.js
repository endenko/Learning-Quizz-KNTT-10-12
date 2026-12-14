(() => {
  'use strict';
  const LQ=window.LQ;
  LQ.registerPage('teacher','overview',async ({root,api,ui,navigate,user})=>{
    const {el,panel,button,dashboardMetric:stat,icon}=ui;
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
    const pending=students.length-active;
    const directoryPanel=panel('users','Theo dõi học sinh',
      el('div',{class:'row'},ui.field('Tìm học sinh',search),ui.field('Trạng thái luyện tập',filter)),
      el('p',{class:'hint'},'Điểm TB của từng học sinh được tính từ tất cả lượt luyện tập đã nộp.'),directory);
    const hints=pending?pending+' học sinh chưa nộp bài luyện tập.':
      students.length?'Tất cả học sinh đã nộp ít nhất một bài luyện tập.':'Chưa có học sinh trong danh sách theo dõi.';
    const showPending=button('Xem học sinh chưa nộp',()=>{
      search.value='';filter.value='pending';draw();
      directoryPanel.scrollIntoView({block:'start'});
      filter.focus({preventScroll:true});
    });
    root.replaceChildren(
      ui.welcome('Lớp học của bạn',hints,
        button('Mở ngân hàng đề',()=>navigate('exams'),'primary'),button('Xem phòng thi',()=>navigate('rooms')),pending?showPending:null),
      el('div',{class:'cards dashboard-stats'},
        stat('classes','Lớp theo dõi',classes.length),stat('users','Tổng học sinh',students.length),
        stat('practice','Học sinh đã luyện',active),stat('results','Điểm luyện TB',mean==null?'—':ui.score(mean),mean==null?'':' / 10')),
      el('div',{class:'dashboard-columns'},
        panel('classes','Tình hình từng lớp',classes.length?classes.map((c,i)=>{
          const list=rosters[i].students,done=list.filter(s=>s.completed).length;
          return el('div',{class:'teacher-room-card'},
            el('div',{},el('h3',{},c.name),el('p',{class:'hint'},done+'/'+list.length+' học sinh đã luyện'+(c.canManage===false?' · Chỉ xem báo cáo':''))),
            el('progress',{max:Math.max(1,list.length),value:done,'aria-label':'Tiến độ lớp '+c.name}),
            el('a',{class:'inline-link',href:'#classes?'+new URLSearchParams({classId:c.id})},'Mở lớp',icon('next',16)));
        }):ui.empty('Chưa có lớp được phân công.')),
        panel('rooms','Lịch kiểm tra',assessment)),
      directoryPanel);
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