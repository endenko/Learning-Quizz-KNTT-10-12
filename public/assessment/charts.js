(() => {
  'use strict';
  const LQ=window.LQ,{el,score,table,empty}=LQ.ui;
  const keys=['NLa','NLb','NLc','NLd','NLe'], levels=['NB','TH','VD'];
  const status={scheduled:'Đã lên lịch',waiting:'Đang chờ',active:'Đang thi',finished:'Đã kết thúc',
    published:'Đã công bố',cancelled:'Đã hủy',submitted:'Đã nộp',absent:'Vắng',approved:'Đã duyệt',pending:'Chờ duyệt',none:'Chưa vào'};
  const levelNames={NB:'Nhận biết',TH:'Thông hiểu',VD:'Vận dụng'};
  const percent=row=>row?.total?score(row.percent)+'%':'—';
  const band=row=>!row?.total?'missing':row.percent>=80?'high':row.percent>=50?'mid':'low';
  const points=n=>Number.isFinite(n)?n.toLocaleString('vi-VN',{minimumFractionDigits:2,maximumFractionDigits:2}):'—';
  const termLabel=(term,semester)=>term?(term==='midterm'?'Giữa kỳ':'Cuối kỳ')+(semester?' '+(semester==='2'?'II':'I'):''):'Kiểm tra';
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
      note:row?.lowSample?'Ít dữ liệu':null
    })),layout);
    return root;
  }
  function renderRadar(root,assessment) {
    const data=assessment.competencies??{},present=keys.filter(key=>data[key]?.total);
    if (!present.length) {root.replaceChildren(empty('Chưa có dữ liệu năng lực.'));return;}
    const sparse=present.filter(key=>data[key].lowSample);
    if (present.length!==5||sparse.length) {
      root.replaceChildren(statBars(assessment,'competencies'),sparse.length&&el('p',{class:'assessment-sample'},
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
    polygon(keys.map(key=>data[key].percent/100),'#15758a','#4594ae45');
    g.font='10px "Be Vietnam Pro", sans-serif';g.textAlign='left';g.fillStyle='#43607a';
    for (const t of ticks) g.fillText(Math.round(t*100)+'%',cx+8,xy(0,t)[1]+3);
    g.font='bold 13px "Be Vietnam Pro", sans-serif';g.fillStyle='#173855';g.textAlign='center';
    keys.forEach((key,i)=>{
      const [x,y]=xy(i,1.29),[px,py]=xy(i,data[key].percent/100);
      g.fillText(key+' '+percent(data[key]),x,y+4);
      g.beginPath();g.arc(px,py,3,0,Math.PI*2);g.fill();
    });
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
  function heatCell(row) {
    return el('div',{class:'assessment-heat','data-band':band(row)},
      el('strong',{},percent(row)),row?.total&&el('small',{},row.correct+'/'+row.total),
      row?.lowSample&&el('small',{class:'heat-sample'},'Ít dữ liệu'),
      !row?.total&&el('span',{class:'assessment-sr-only'},'Chưa đánh giá'));
  }
  function renderMatrix(root,assessment) {
    root.classList.add('assessment-matrix');
    root.replaceChildren(table(['Năng lực','NB','TH','VD','Tổng'],
      keys.map(key=>[el('strong',{},key),...levels.map(level=>heatCell(assessment.matrix?.[key]?.[level])),heatCell(assessment.competencies?.[key])])),
      el('div',{class:'assessment-legend'},[['high','80–100%'],['mid','50–<80%'],['low','Dưới 50%'],['missing','Chưa đánh giá']].map(([b,text])=>
        el('span',{'data-band':b},text))),
      el('p',{class:'hint'},'NB · Nhận biết, TH · Thông hiểu, VD · Vận dụng. Màu hỗ trợ đọc tỷ lệ đúng.'));
  }
  const badge=key=>el('span',{class:'assessment-status','data-status':key},status[key]??key);
  function chartGroup(stats) {
    const radar=el('div'),matrix=el('div');
    renderRadar(radar,stats);renderMatrix(matrix,stats);
    return el('div',{class:'assessment-charts'},
      el('section',{class:'assessment-chart-pane'},el('h3',{},'Tỷ lệ đúng theo năng lực'),radar),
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
  LQ.assessment={badge,chartGroup,statBars,distributionChart,points,termLabel,localDate,parseDate,download,review};
})();
