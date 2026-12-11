'use strict';
const {timestamp}=require('../core/repository');

const TERMS=['midterm','final'];
function classification({title='',term,semester,templateId}) {
  const template=/^(?:10|11|12)-(?:core|cs|ict)-([12])-(midterm|final)$/.exec(templateId??'');
  const indicator=title.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
  const hint=/\b(giua\s+(?:hoc\s+)?k[yi]|cuoi\s+(?:hoc\s+)?k[yi]|gk|ck)(?:\s*(?:hk\s*)?(ii|i|[12]))?\b/.exec(indicator);
  return {
    term:TERMS.includes(term)?term:template?.[2]??(hint?/^(giua|gk)/.test(hint[1])?'midterm':'final':null),
    semester:['1','2'].includes(semester)?semester:template?.[1]??null
  };
}
function examPeriod(room) {
  const {term,semester}=classification({...room.examSnapshot,title:room.title});
  const date=new Date(timestamp(room.startsAt)+7*3600000),month=date.getUTCMonth()+1,year=date.getUTCFullYear();
  if (!Number.isFinite(year)) return {term,semester,period:null};
  const schoolYear=room.academic?.schoolYear??String(month>=8?year:year-1);
  const half=room.academic?.semester??semester??(month>=8||month===1?'1':'2');
  return {term,schoolYear,semester:half,period:schoolYear+'-'+half};
}
module.exports={TERMS,classification,examPeriod};
