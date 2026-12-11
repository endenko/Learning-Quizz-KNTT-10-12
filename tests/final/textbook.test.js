'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {app}=require('./support.cjs');

test('Textbook proxy checks the session, student grade and exact lesson page range',async t=>{
  const {base,login}=await app(t);
  const restore=Object.fromEntries(['TEXTBOOK_STORAGE_ENABLED','SUPABASE_URL','SUPABASE_KEY','DB_SECRET'].map(k=>[k,process.env[k]]));
  t.after(()=>Object.entries(restore).forEach(([k,v])=>{if(v===undefined)delete process.env[k];else process.env[k]=v;}));
  Object.assign(process.env,{TEXTBOOK_STORAGE_ENABLED:'1',SUPABASE_URL:'https://storage.example.invalid',SUPABASE_KEY:'test',DB_SECRET:'test'});
  const live=globalThis.fetch,seen=[];
  t.mock.method(globalThis,'fetch',(url,opts)=>{
    if(!String(url).startsWith('https://storage.example.invalid')) return live(url,opts);
    seen.push(String(url));
    return Promise.resolve(new Response(Buffer.from('RIFF0000WEBP'),{headers:{'Content-Type':'image/webp'}}));
  });
  const cookie=await login('hs01');
  const url=base+'/api/textbook?grade=12&lessonId=1&track=ict&page=';
  assert.equal((await live(url+'5')).status,401);
  assert.equal((await live(url+'4',{headers:{cookie}})).status,404);
  const wrongGrade=url.replace('grade=12','grade=11');
  assert.equal((await live(wrongGrade+'5',{headers:{cookie}})).status,403);
  const image=await live(url+'5',{headers:{cookie}});
  assert.equal(image.status,200);
  assert.equal(image.headers.get('content-type'),'image/webp');
  assert.equal(await image.text(),'RIFF0000WEBP');
  assert.equal(seen.length,1);
  assert.match(seen[0],/book=12-ict&page=5$/);
});
