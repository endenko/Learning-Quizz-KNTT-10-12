'use strict';
const Zip=require('adm-zip');
const {XMLBuilder}=require('fast-xml-parser');

function exportWord({title,questions}) {
  const rows=['ĐỀ KIỂM TRA · '+title];
  for (const type of ['mcq','tf']) {
    const tf=type==='tf';
    rows.push(tf?'PHẦN II. ĐÚNG/SAI':'PHẦN I. TRẮC NGHIỆM');
    questions.filter(q=>q.type===type).forEach((q,index)=>{
      const tags=tf?[q.score+'đ']:[q.level,q.competency??'chưa gắn',q.score+'đ'];
      rows.push('Câu '+(index+1)+'. ('+tags.join(' - ')+')',tf?q.scenario:q.question);
      if (tf) {
        q.statements.forEach(s=>{
          rows.push(s.label+') ('+s.level+' - '+(s.competency??'chưa gắn')+') '+s.text+' ['+(s.answer?'Đ':'S')+']');
          if (s.explanation) rows.push('Lời giải '+s.label+': '+s.explanation);
        });
      } else {
        q.options.forEach((o,i)=>rows.push('ABCD'[i]+'. '+o));
        rows.push('Đáp án: '+'ABCD'[q.answer]);
      }
      if (q.lesson) rows.push('Mã bài: '+q.lesson);
      if (q.topic) rows.push('Chủ đề: '+q.topic);
      if (q.explanation) rows.push('Lời giải: '+q.explanation);
    });
  }
  const builder=new XMLBuilder({ignoreAttributes:false});
  const xml=builder.build({'w:document':{'@_xmlns:w':'http://schemas.openxmlformats.org/wordprocessingml/2006/main','w:body':{
    'w:p':rows.map(line=>({'w:r':{'w:t':String(line).replace(/\s+/gu,' ').replace(/[\u0000-\u001F\uFFFE\uFFFF]/g,'').trim()}})),
    'w:sectPr':{'w:pgSz':{'@_w:w':11906,'@_w:h':16838}}
  }}});
  const zip=new Zip();
  zip.addFile('[Content_Types].xml',Buffer.from('<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>'));
  zip.addFile('_rels/.rels',Buffer.from('<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>'));
  zip.addFile('word/document.xml',Buffer.from(xml));
  return zip.toBuffer();
}
module.exports={exportWord};
