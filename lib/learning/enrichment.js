'use strict';
const {deckFor}=require('../kntt-bank');
const abbreviations=[
  ['UTF-8','Unicode Transformation Format – 8-bit','Mã hóa mỗi giá trị Unicode hợp lệ bằng một đến bốn byte.'],
  ['ASCII','American Standard Code for Information Interchange','Bộ mã 7 bit gồm 128 giá trị.'],
  ['AI','Artificial Intelligence','Trí tuệ nhân tạo.'],['CPU','Central Processing Unit','Bộ xử lí trung tâm.'],
  ['RAM','Random Access Memory','Bộ nhớ truy cập ngẫu nhiên.'],['ROM','Read-Only Memory','Bộ nhớ chỉ đọc.'],
  ['CSS','Cascading Style Sheets','Ngôn ngữ mô tả cách trình bày trang web.'],['HTML','HyperText Markup Language','Ngôn ngữ đánh dấu siêu văn bản.'],
  ['SQL','Structured Query Language','Ngôn ngữ truy vấn có cấu trúc.'],['CSDL','Cơ sở dữ liệu','Tập hợp dữ liệu có tổ chức.'],
  ['DBMS','Database Management System','Hệ quản trị cơ sở dữ liệu.'],['LAN','Local Area Network','Mạng cục bộ.'],
  ['IP','Internet Protocol','Giao thức Internet.'],['DNS','Domain Name System','Hệ thống tên miền.'],
  ['HTTP','Hypertext Transfer Protocol','Giao thức truyền siêu văn bản.'],['URL','Uniform Resource Locator','Địa chỉ tài nguyên.'],
  ['USB','Universal Serial Bus','Chuẩn kết nối thiết bị.'],['ICT','Information and Communication Technology','Công nghệ thông tin và truyền thông.'],
  ['RGB','Red, Green, Blue','Mô hình màu đỏ, lục, lam.'],['IoT','Internet of Things','Internet vạn vật.']
];
function enrich(grade,lesson,theory){
  const examples=deckFor(grade,lesson.id).mc.filter(q=>q.level==='VD').map(q=>({question:q.question,solution:q.options[q.answer]}));
  if(lesson.id===1003)examples.unshift({question:'Tên “An” và tên “Án” có cùng số kí tự. Khi lưu ở UTF-8, chúng chiếm bao nhiêu byte nếu dùng kí tự Á dựng sẵn?',
    solution:'An chiếm 2 byte. Trong Án, Á (U+00C1) dùng 2 byte, n dùng 1 byte, tổng cộng 3 byte. Đếm kí tự và đếm byte cho hai kết quả khác nhau.'});
  const corpus=JSON.stringify([lesson.title,theory.sections,theory.terms,examples]);
  return {examples,abbreviations:abbreviations.filter(([key])=>new RegExp('\\b'+key+'\\b','i').test(corpus))};
}
module.exports={enrich};
