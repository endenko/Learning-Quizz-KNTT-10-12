'use strict';

// Printed page numbers, followed by the first page of the appendix or glossary.
const pages={
  '10-core':[6,11,16,20,24,28,33,38,44,50,55,63,69,75,82,86,91,97,101,105,108,111,115,119,123,127,131,136,141,145,149,153,156,160,165],
  '11-ict':[5,10,15,21,27,32,36,39,43,49,53,58,64,69,73,77,81,86,91,95,100,105,109,113,116,122,128,133,137,143,148,151],
  '11-cs':[5,10,15,21,27,32,36,39,43,49,53,58,64,69,73,77,81,86,89,94,99,104,106,111,115,118,123,127,132,137,143,146],
  '12-ict':[5,9,14,21,26,34,39,46,52,57,62,67,71,76,83,89,96,102,106,110,113,118,126,134,139,144,147,151,156],
  '12-cs':[5,9,14,21,26,34,39,46,52,57,62,67,71,76,83,89,96,102,106,110,113,118,123,128,134,140,145,149,155,159,164]
};
const tracks={
  core:'Tin học',
  ict:'Tin học ứng dụng',
  cs:'Khoa học máy tính'
};
const editionsFor=grade=>grade===10?['core']:['ict','cs'];
function textbook(grade,track,number) {
  const index=pages[grade+'-'+track];
  const start=index[number-1],end=index[number]-1;
  return {track,title:'Tin học '+grade+' · Kết nối tri thức với cuộc sống'+(track==='core'?'':' · '+tracks[track]),
    pages:start===end?String(start):start+'–'+end,pdfPage:start+(grade===12?2:1)};
}
module.exports={textbook,editionsFor,tracks};
