'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {db}=require('../../lib/db');

test('Supabase routes the demo to its own RPCs and rejects invalid prefixes',async t=>{
  const original=process.env.SUPABASE_RPC_PREFIX;
  t.after(()=>{
    if (original===undefined) delete process.env.SUPABASE_RPC_PREFIX;
    else process.env.SUPABASE_RPC_PREFIX=original;
  });
  const endpoints=[];
  t.mock.method(globalThis,'fetch',async url=>{
    endpoints.push(url.split('/').at(-1));
    return {ok:true,json:async()=>null};
  });
  delete process.env.SUPABASE_RPC_PREFIX;
  await db('get','users','demo');
  process.env.SUPABASE_RPC_PREFIX='ict12_demo';
  await db('get','users','demo');
  await db('p1_write','attempts','demo');
  process.env.SUPABASE_RPC_PREFIX='unknown';
  await assert.rejects(db('get','users','demo'),{status:503});
  assert.deepEqual(endpoints,['ict12_access','ict12_demo_relational_read','ict12_demo_p1_write']);
});
