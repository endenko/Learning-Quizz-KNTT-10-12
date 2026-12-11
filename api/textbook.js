'use strict';
const {db}=require('../lib/db');
const {authenticate}=require('../lib/core/auth');
const {gradeFor,lessonFor}=require('../lib/learning/catalog');
const {requireRole}=require('../lib/core/permissions');

module.exports=async function textbook(req,res,adapter=db) {
  if (req.method!=='GET') {res.writeHead(405);return res.end();}
  if (process.env.TEXTBOOK_STORAGE_ENABLED!=='1') {res.writeHead(404);return res.end();}
  try {
    const data=Object.fromEntries(new URL(req.url,'http://localhost').searchParams);
    const {user}=await authenticate(req,adapter,Date.now());
    requireRole(user,'student','teacher','admin');
    const grade=await gradeFor({user,db:adapter,data});
    const lesson=lessonFor(grade,data.lessonId),book=lesson.books.find(b=>b.track===data.track);
    const page=Number(data.page);
    const [first,last]=book?.pages.split('–').map(Number)??[];
    if (!book || !Number.isInteger(page) || page<first || page>(last??first)) {
      res.writeHead(404);return res.end();
    }
    const query=new URLSearchParams({book:grade+'-'+book.track,page});
    const upstream=await fetch(process.env.SUPABASE_URL+'/functions/v1/lq-textbook-pages?'+query,{
      headers:{apikey:process.env.SUPABASE_KEY,'x-lq-db-secret':process.env.DB_SECRET},signal:AbortSignal.timeout(12000)
    });
    if (!upstream.ok || upstream.headers.get('content-type')!=='image/webp') {
      res.writeHead(upstream.status===404?404:502);return res.end();
    }
    const bytes=Buffer.from(await upstream.arrayBuffer());
    if (bytes.length>450000) {res.writeHead(502);return res.end();}
    res.writeHead(200,{'Content-Type':'image/webp','Content-Length':bytes.length,'X-Content-Type-Options':'nosniff',
      'Cache-Control':'private, no-store'});
    res.end(bytes);
  } catch(error) {
    res.writeHead(error.status??502);res.end();
  }
};
