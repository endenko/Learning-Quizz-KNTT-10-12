(() => {
  'use strict';
  const LQ=window.LQ,{el,score,table,empty}=LQ.ui;
  const keys=['NLa','NLb','NLc','NLd','NLe'], levels=['NB','TH','VD'];
  const status={scheduled:'Đã lên lịch',waiting:'Đang chờ',active:'Đang thi',finished:'Đã kết thúc',
    published:'Đã công bố',cancelled:'Đã hủy',submitted:'Đã nộp',absent:'Vắng',approved:'Đã duyệt',pending:'Chờ duyệt',none:'Chưa vào'};
  const levelNames={NB:'Nhận biết',TH:'Thông hiểu',VD:'Vận dụng'};
  const competencyNames={NLa:'Sử dụng và quản lí CNTT-TT',NLb:'Ứng xử trong môi trường số',NLc:'Giải quyết vấn đề',
    NLd:'Học và tự học',NLe:'Hợp tác trong môi trường số'};
  const percent=row=>row?.total?score(row.percent)+'%':'—';
  const band=row=>!row?.total?'missing':row.percent>=80?'high':row.percent>=50?'mid':'low';
  const points=n=>Number.isFinite(n)?n.toLocaleString('vi-VN',{minimumFractionDigits:2,maximumFractionDigits:2}):'—';
  const termLabel=(term,semester)=>term?(term==='midterm'?'Giữa kỳ':'Cuối kỳ')+(semester?' '+(semester==='2'?'II':'I'):''):'Kiểm tra';
  const periodLabel=key=>{
    const [year,half]=String(key).split('-');
    return 'Học kỳ '+(half==='2'?'II':'I')+' · '+year+'–'+(Number(year)+1);
  };
  function renderBars(root,rows,layout) {
    const maximum=Math.max(1,...rows.map(row=>row.count));
    root.replaceChildren(el('div',{class:'assessment-bars','data-layout':layout},rows.map(row=>el('div',{class:'assessment-bar'},
      el('div',{class:'assessment-bar-label'},el('span',{},row.label),row.note&&el('small',{},row.note)),
      el('progress',{max:row.max??maximum,value:row.count??0,'aria-hidden':'true','data-band':row.band}),
      el('strong',{},row.value??row.count)))));
  }
  function statBars(stats,kind,{onlyMeasured=false,layout}={}) {
    const root=el('div'),labels=kind==='levels'?levels:keys;
    const rows=labels.map(key=>[key,stats?.[kind]?.[key]]).filter(([,row])=>!onlyMeasured||row?.total);
    if (!rows.length) return empty('Chưa có dữ liệu được gắn nhãn.');
    renderBars(root,rows.map(([key,row])=>({
      label:levelNames[key]??key,count:row?.percent??0,max:100,band:band(row),value:row?.total?row.correct+'/'+row.total+' · '+percent(row):'Chưa đánh giá',
      note:[competencyNames[key],row?.lowSample?'Ít dữ liệu':null].filter(Boolean).join(' · ')
    })),layout);
    return root;
  }
  function renderRadar(root,assessment) {
    const data=assessment.competencies??{},present=keys.filter(key=>data[key]?.total);
    if (!present.length) {root.replaceChildren(empty('Chưa có dữ liệu năng lực.'));return;}
    const sparse=present.filter(key=>data[key].lowSample);
    if (present.length!==5||sparse.length) {
      root.replaceChildren(statBars(assessment,'competencies'));
      if (sparse.length) root.append(el('p',{class:'assessment-sample'},
        'Ít dữ liệu ở '+sparse.map(key=>key+' ('+data[key].total+')').join(', ')+'. Mỗi năng lực này chỉ có 1–2 câu hoặc ý được đánh giá.'));
      return;
    }
    const canvas=el('canvas',{width:800,height:560,role:'img','aria-label':'Radar năng lực. '+keys.map(k=>k+' '+percent(data[k])).join(', ')});
    const g=canvas.getContext('2d'),cx=200,cy=135,r=93;
    g.scale(2,2);
    const xy=(i,t)=>[cx+r*t*Math.cos(-Math.PI/2+i*2*Math.PI/5),cy+r*t*Math.sin(-Math.PI/2+i*2*Math.PI/5)];
    function polygon(values,line,fill) {
      g.beginPath();values.forEach((v,i)=>g[i?'lineTo':'moveTo'](...xy(i,v)));g.closePath();
      if (fill) {g.fillStyle=fill;g.fill();} g.strokeStyle=line;g.stroke();
    }
    const ticks=[1,.8,.6,.4,.2];
    for (const t of ticks) polygon(keys.map(()=>t),'#c7d8e4',t===1?'#f2f7fa':null);
    keys.forEach((_,i)=>{
      const [x,y]=xy(i,1);g.beginPath();g.moveTo(cx,cy);g.lineTo(x,y);g.strokeStyle='#cad9e5';g.stroke();
    });
    g.lineWidth=2;
    const wash=g.createLinearGradient(0,40,0,235);
    wash.addColorStop(0,'rgba(23,99,188,.36)');wash.addColorStop(1,'rgba(16,153,152,.15)');
    polygon(keys.map(key=>data[key].percent/100),'#1763bc',wash);
    g.font='10px "Be Vietnam Pro", sans-serif';g.textAlign='left';g.fillStyle='#43607a';
    for (const t of ticks) g.fillText(Math.round(t*100)+'%',cx+8,xy(0,t)[1]+3);
    g.font='bold 13px "Be Vietnam Pro", sans-serif';g.fillStyle='#173855';g.textAlign='center';
    keys.forEach((key,i)=>{
      const [x,y]=xy(i,1.29),[px,py]=xy(i,data[key].percent/100);
      g.fillText(key+' '+percent(data[key]),x,y+4);
      g.beginPath();g.arc(px,py,3.5,0,Math.PI*2);g.fillStyle='#fff';g.fill();g.strokeStyle='#1763bc';g.stroke();g.fillStyle='#173855';
    });
    root.classList.add('radar-stage');
    root.replaceChildren(canvas);
  }
  function distributionChart(rows) {
    const maximum=Math.max(1,...rows.map(row=>row.count));
    return el('div',{class:'assessment-histogram',role:'list','aria-label':'Phân bố điểm theo số học sinh'},
      rows.map(row=>el('div',{class:'histogram-column',role:'listitem'},
        el('strong',{},row.count,el('span',{class:'assessment-sr-only'},' học sinh')),
        el('div',{class:'histogram-track','aria-hidden':'true'},
          el('span',{style:'--column-fill:'+100*row.count/maximum+'%'})),
        el('span',{class:'histogram-label'},row.label))));
  }
  function trendChart(rows) {
    const canvas=el('canvas',{width:760,height:360,role:'img','aria-label':
      'Điểm qua các kỳ. '+rows.map(r=>r.label+' '+(r.score==null?'chưa công bố':points(r.score)+' trên 10')).join(', ')});
    const g=canvas.getContext('2d'),ticks=[0,2.5,5,7.5,10];
    if (!g) return canvas;
    g.scale(2,2);g.font='11px "Be Vietnam Pro", sans-serif';
    const x=i=>105+180*i,y=score=>146-12.5*score;
    for(const value of ticks){
      g.beginPath();g.moveTo(36,y(value));g.lineTo(362,y(value));g.strokeStyle='#d7e3ef';g.stroke();
      g.fillStyle='#49637e';g.fillText(score(value),4,y(value)+4);
    }
    g.strokeStyle='#1763bc';g.lineWidth=2;
    if (rows.every(row=>row.score!=null)){
      g.beginPath();g.moveTo(x(0),y(rows[0].score));g.lineTo(x(1),y(rows[1].score));g.stroke();
    }
    g.textAlign='center';
    rows.forEach((row,i)=>{
      g.fillStyle='#324f70';g.fillText(row.label,x(i),169);
      if (row.score==null) return;
      g.fillStyle='#1763bc';g.beginPath();g.arc(x(i),y(row.score),4,0,2*Math.PI);g.fill();
    });
    return canvas;
  }
  function heatCell(row) {
    return el('div',{class:'assessment-heat','data-band':band(row)},
      el('strong',{},percent(row)),row?.total?el('small',{},row.correct+'/'+row.total):null,
      row?.lowSample&&el('small',{class:'heat-sample'},'Ít dữ liệu'),
      !row?.total&&el('span',{class:'assessment-sr-only'},'Chưa đánh giá'));
  }
  function renderMatrix(root,assessment) {
    root.classList.add('assessment-matrix');
    const weak=keys.flatMap(key=>levels.map(level=>({key,level,row:assessment.matrix?.[key]?.[level]})))
      .filter(({row})=>row?.total&&row.percent<80).sort((a,b)=>a.row.percent-b.row.percent||b.row.total-a.row.total).slice(0,3);
    root.replaceChildren(el('p',{class:'hint'},'Thành phần năng lực × mức độ nhận thức'),
      table(['Năng lực','NB','TH','VD','Tổng'],
      keys.map(key=>[el('strong',{},key),...levels.map(level=>heatCell(assessment.matrix?.[key]?.[level])),heatCell(assessment.competencies?.[key])])),
      el('div',{class:'assessment-legend'},[['high','80–100%'],['mid','50–<80%'],['low','Dưới 50%'],['missing','Chưa đánh giá']].map(([b,text])=>
        el('span',{'data-band':b},text))),
      el('p',{class:'hint'},'NB · Nhận biết, TH · Thông hiểu, VD · Vận dụng. Màu biểu thị khoảng tỷ lệ đúng.'),
      weak.length>0&&el('div',{class:'matrix-weak'},el('h4',{},'Những nhóm câu hỏi cần củng cố'),
        el('ul',{},weak.map(({key,level,row})=>el('li',{},el('span',{},key+' · '+levelNames[level]),
          el('strong',{},row.correct+'/'+row.total),row.lowSample&&el('small',{},'Ít dữ liệu'))))));
  }
  const badge=key=>el('span',{class:'assessment-status','data-status':key},status[key]??key);
  function competencyExplorer(stats) {
    const panel=el('div',{class:'competency-detail','aria-live':'polite'});
    const initial=keys.reduce((lowest,key)=>stats.competencies[key].percent<stats.competencies[lowest].percent?key:lowest,keys[0]);
    const choices=keys.map(key=>el('button',{type:'button',class:'competency-choice',onclick:()=>select(key)},key));
    function select(key) {
      choices.forEach((button,i)=>button.setAttribute('aria-pressed',String(keys[i]===key)));
      const skill=stats.competencies[key],cells=stats.matrix[key];
      panel.replaceChildren(el('div',{class:'competency-detail-title'},el('h4',{},competencyNames[key]),
        el('strong',{},skill.correct+'/'+skill.total+' ý đúng')),
        el('div',{class:'competency-levels'},levels.map(level=>{
          const cell=cells[level];
          return el('div',{},el('small',{},levelNames[level]),el('strong',{},cell.total?cell.correct+'/'+cell.total:'—'),
            el('progress',{value:cell.percent??0,max:100,'aria-label':levelNames[level]+' · '+percent(cell)}));
        })));
    }
    select(initial);
    return el('section',{class:'competency-explorer'},el('h4',{},'Khám phá từng năng lực'),
      el('div',{class:'competency-choices',role:'group','aria-label':'Chọn năng lực'},choices),panel);
  }
  function chartGroup(stats,{foldMatrix=false}={}) {
    const radar=el('div'),matrix=el('div');
    renderRadar(radar,stats);renderMatrix(matrix,stats);
    const plotted=Boolean(radar.querySelector('canvas'));
    const graph=el('section',{class:'assessment-chart-pane'+(plotted?' radar-panel':'')},el('h3',{},'Tỷ lệ đúng theo năng lực'),
      el('p',{class:'hint'},'Tỷ lệ dùng số câu hoặc ý đúng trong từng nhóm. Mỗi nhóm mô tả phần đã được đánh giá.'),
      radar,plotted&&el('div',{class:'radar-key'},statBars(stats,'competencies',{layout:'stacked'})),plotted&&competencyExplorer(stats));
    return el('div',{class:'assessment-charts'+(foldMatrix?' assessment-charts-folded':'')},graph,
      foldMatrix?el('details',{class:'report-disclosure'},el('summary',{},'Ma trận kết quả chi tiết'),matrix):
        el('section',{class:'assessment-chart-pane'},el('h3',{},'Ma trận kết quả theo năng lực'),matrix));
  }
  function localDate(value) {
    if (!value) return '';
    return new Date(value+7*3600000).toISOString().slice(0,16);
  }
  const parseDate=value=>Date.parse(value+'+07:00');
  function download({filename,base64}) {
    const bytes=Uint8Array.from(atob(base64),c=>c.charCodeAt(0));
    const url=URL.createObjectURL(new Blob([bytes],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}));
    const link=el('a',{href:url,download:filename});document.body.append(link);link.click();link.remove();
    setTimeout(()=>URL.revokeObjectURL(url),1000);
  }
  function review(units) {
    const answer=(u,value)=>value==null?'Bỏ trống':u.type==='tf'?(value?'Đúng':'Sai'):(u.options?.[value]??'—');
    return table(['Câu hỏi','Đã chọn','Đáp án','Kết quả'],units.map(u=>
      [u.question,answer(u,u.selected),answer(u,u.answer),u.correct?'Đúng':'Sai']));
  }
  LQ.charts={renderRadar,renderMatrix,renderBars};
  LQ.assessment={badge,chartGroup,statBars,distributionChart,trendChart,points,termLabel,periodLabel,
    levelNames,competencyNames,localDate,parseDate,download,review};
})();
