(() => {
  'use strict';
  // Shared line drawings use currentColor so controls stay legible in every palette.
  const lines={
    home:'M3 10 12 3l9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1Z',
    overview:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
    lessons:'M12 6C9 4 5 4 2 5v14q5-2 10 1 5-3 10-1V5q-5-1-10 1v14',
    practice:'M13 5H5q-2 0-2 2v12q0 2 2 2h12q2 0 2-2v-7M17 3a2.83 2.83 0 0 1 4 4L11 17l-4 1 1-4Z M15 5l4 4',
    exams:'M8 5H6a2 2 0 0 0-2 2v13q0 2 2 2h12q2 0 2-2V7q0-2-2-2h-2M9 2h6a1 1 0 0 1 1 1v3H8V3a1 1 0 0 1 1-1M8 14l3 3 5-6',
    results:'M3 20h18M5 16v-5m7 5V4m7 12V8',
    classes:'M2 8 12 3l10 5-10 5L2 8Zm4 3v6q6 4 12 0v-6M22 8v8',
    materials:'M2 7q0-2 2-2h5l3 3h8q2 0 2 2v8q0 2-2 2H4q-2 0-2-2ZM2 11h20',
    rooms:'M6 5H4Q2 5 2 7v11q0 2 2 2h16q2 0 2-2V7q0-2-2-2H6ZM2 10h20M7 3v4M17 3v4M7 15h1M12 15h1M17 15h1',
    reports:'M5 3h10l4 4v13q0 1-1 1H6q-1 0-1-1ZM14 3v5h5M9 16v-3m3 3v-6m3 6v-2',
    users:'M15 20v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M12.5 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0M16 4a4 4 0 0 1 0 7.5M18 14q4 1 4 6',
    assignments:'M12 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0M2 21v-1q0-5 6-5h1q5 0 5 6m0-11 3 3 5-6',
    account:'M16 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0M4 21v-1q0-6 8-6t8 6v1',
    logout:'M10 3H5Q3 3 3 5v14q0 2 2 2h5m-1-9h12m-5-5 5 5-5 5',
    lock:'M6 10h12q2 0 2 2v7q0 2-2 2H6q-2 0-2-2v-7q0-2 2-2ZM8 10V7a4 4 0 0 1 8 0v3m-4 4v3',
    eye:'M2 12q10-15 20 0-10 15-20 0ZM15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
    hidden:'M3 3l18 18M9 5q8-2 13 7l-3 4M6 7l-4 5q6 10 15 6M10 10q-2 5 4 4',
    arrow:'M4 12h16m-6-6 6 6-6 6',next:'M9 6l6 6-6 6',
    menu:'M3 6h18M3 12h18M3 18h18',close:'M6 6l12 12M6 18 18 6',
    palette:'M12 2C6 2 2 6 2 12s4 10 10 10c4 0 3-3 2-4-2-3 1-4 3-4 9 0 5-12-5-12ZM7 12h.4M10 7h.4M16 8h.4',
    review:'M20 4v6h-6m6-1a8.5 8.5 0 1 0 0 7',
    goal:'M21 12a9 9 0 1 1-9-9M16 12a4 4 0 1 1-4-4M12 12l8-8m-3-1v4h4',
    history:'M3 4v6h6M3 9a9 9 0 1 1 1 8M12 7v6l3 2',
    check:'M4 12l5 5L20 6',plus:'M12 4v16M4 12h16'
  };
  window.LQ.ui.icon=(name,size=20)=>{
    const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
    for (const [k,v] of Object.entries({viewBox:'0 0 24 24',class:'icon',width:size,height:size,
      fill:'none',stroke:'currentColor','stroke-width':1.8,'stroke-linecap':'round','stroke-linejoin':'round','aria-hidden':'true'})) svg.setAttribute(k,v);
    const path=document.createElementNS(svg.namespaceURI,'path');
    path.setAttribute('d',lines[name]||lines.overview);
    svg.append(path);
    return svg;
  };
})();
