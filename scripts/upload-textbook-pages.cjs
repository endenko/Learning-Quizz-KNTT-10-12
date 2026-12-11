'use strict';
const fs=require('node:fs/promises');
const path=require('node:path');
const {setTimeout:wait}=require('node:timers/promises');
const {lessonsFor,editionsFor}=require('../lib/grade-course');

const {SUPABASE_URL,SUPABASE_KEY,DB_SECRET}=process.env;
if (!SUPABASE_URL || !SUPABASE_KEY || !DB_SECRET || !process.argv[2])
  throw Error('Cần thư mục ảnh và cấu hình Supabase demo.');
const root=process.argv[2];
const headers={apikey:SUPABASE_KEY,'x-lq-db-secret':DB_SECRET};

function assets() {
  const pages=new Map();
  for (const grade of [10,11,12]) for (const track of editionsFor(grade)) {
    const book=grade+'-'+track;
    for (const lesson of lessonsFor(grade,track)) {
      const [first,last=first]=lesson.books.find(row=>row.track===track).pages.split('–').map(Number);
      for(let page=first;page<=last;page++) pages.set(book+'/'+page,{book,page});
    }
  }
  return [...pages.values()];
}
const url=row=>SUPABASE_URL+'/functions/v1/lq-textbook-pages?'+new URLSearchParams(row);
async function upload(row) {
  const bytes=await fs.readFile(path.join(root,row.book,row.page+'.webp'));
  let status;
  for (let i=0;i<4;i++) {
    try {
      const r=await fetch(url(row),{method:'PUT',body:bytes,headers:{...headers,'Content-Type':'image/webp'},signal:AbortSignal.timeout(18000)});
      if (r.ok) return;
      status=r.status;r.body?.cancel().catch(()=>{});
      if (status<500&&status!==429) break;
    } catch {status='network';}
    await wait(400*(i+1));
  }
  throw Error(row.book+'/'+row.page+' · tải lên không thành công ('+status+').');
}

async function main() {
  const rows=assets();
  if (process.argv.includes('--probe')) {
    const row=rows[0];
    await upload(row);
    const r=await fetch(url(row),{headers});
    if (!r.ok || r.headers.get('content-type')!=='image/webp') throw Error('Không đọc được ảnh vừa lưu ('+r.status+').');
    const bytes=Buffer.from(await r.arrayBuffer());
    const original=await fs.readFile(path.join(root,row.book,row.page+'.webp'));
    if (!bytes.equals(original)) throw Error('Ảnh trả về khác ảnh nguồn.');
    const privateRead=await fetch(url(row),{headers:{apikey:SUPABASE_KEY}});
    if (privateRead.status!==403) throw Error('Kho ảnh chưa được giới hạn đúng quyền.');
    console.log('Ảnh mẫu lưu và đọc chính xác. Yêu cầu thiếu quyền bị từ chối.');
    return;
  }
  let i=0,done=0;
  await Promise.all(Array.from({length:12},async()=>{
    while(i<rows.length){
      const row=rows[i++];
      await upload(row);
      if (++done%75===0||done===rows.length) console.log(done+'/'+rows.length);
    }
  }));
}
main().catch(error=>{console.error(error.message);process.exitCode=1;});
