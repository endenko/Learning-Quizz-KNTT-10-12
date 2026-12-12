'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const Zip=require('adm-zip');
const {parseDocx}=require('../../lib/assessment/docx-parser');
const {exportWord}=require('../../lib/assessment/docx-export');
const template='public/assessment/templates/exam-template.docx';
test('Mẫu tải xuống đọc được; báo vị trí và nhiều lỗi khi sửa nhãn',()=>{
  const bytes=fs.readFileSync(template);
  const result=parseDocx(bytes);
  assert.equal(result.valid,true,JSON.stringify(result.errors));
  assert.equal(result.totalScore,10);
  assert.equal(result.questions[0].answer,1);
  const zip=new Zip(bytes);
  const xml=zip.readAsText('word/document.xml').replaceAll('FF0000','000000').replaceAll('NLc','');
  zip.updateFile('word/document.xml',Buffer.from(xml));
  const invalid=parseDocx(zip.toBuffer());
  assert.ok(invalid.errors.some(e=>e.code==='MISSING_ANSWER' && e.paragraph>0));
  assert.ok(invalid.errors.some(e=>e.code==='MISSING_COMPETENCY'));
  assert.equal(parseDocx(Buffer.from('zip')).errors[0].code,'INVALID_DOCX');
});
test('Xuất Word và nhập lại lời giải, phương án, đáp án và nhãn bài học',()=>{
  const source=parseDocx(fs.readFileSync(template)).questions;
  Object.assign(source[0],{question:'Biểu thức a < b & b > c',lesson:1,topic:'A',explanation:'So sánh < và >.'});
  source.find(q=>q.type==='tf').statements[0].explanation='Ví dụ cần giải thích.';
  const exported=exportWord({title:'Bản đề kiểm thử',questions:source});
  const restored=parseDocx(exported);
  assert.equal(restored.valid,true,JSON.stringify(restored.errors));
  assert.deepEqual(restored.questions,source);
});
test('Nhập Word với đầu đề, câu hỏi cùng dòng và khóa đáp án viết riêng',()=>{
  const zip=new Zip(fs.readFileSync(template));
  const xml=zip.readAsText('word/document.xml')
    .replace('PHẦN I. TRẮC NGHIỆM','PHẦN I. TRẮC NGHIỆM NHIỀU LỰA CHỌN')
    .replace('<w:body>','<w:body><w:p><w:r><w:t>ĐỀ KIỂM TRA TIN HỌC</w:t></w:r></w:p>')
    .replace(/(Câu 1\.[^<]+)<\/w:t><\/w:r><\/w:p><w:p><w:r><w:t>([^<]+)/,'$1 $2')
    .replace('FF0000','000000')
    .replace(/(<w:t[^>]*>B\.[^<]+<\/w:t><\/w:r><\/w:p>)/,
      '$1<w:p><w:r><w:t>Đáp án: B</w:t></w:r></w:p>');
  zip.updateFile('word/document.xml',Buffer.from(xml));
  const result=parseDocx(zip.toBuffer());
  assert.equal(result.valid,true,JSON.stringify(result.errors));
  assert.equal(result.questions.length,10);
  assert.equal(result.questions[0].answer,1);
  assert.equal(result.questions[0].question,'Nội dung câu hỏi trắc nghiệm số 1');
});
