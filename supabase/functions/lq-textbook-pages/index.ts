const origin = Deno.env.get('SUPABASE_URL')!;
const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const anonKey = Deno.env.get('SUPABASE_ANON_KEY')!;
const bucket = 'lq-textbook-pages';
const books = new Set(['10-core','11-cs','11-ict','12-cs','12-ict']);
const response = (status: number) => new Response(null,{status});
const headers = (key: string) => ({
  apikey:key, Authorization:'Bearer '+key
});

Deno.serve(async req => {
  const url = new URL(req.url);
  const book = url.searchParams.get('book') ?? '';
  const page = url.searchParams.get('page') ?? '';
  if (!books.has(book) || !/^[1-9]\d{0,2}$/.test(page)) return response(400);
  if (!['GET','PUT'].includes(req.method)) return response(405);
  const secret = req.headers.get('x-lq-db-secret');
  if (!secret || secret.length > 256) return response(403);
  const grant = await fetch(origin+'/rest/v1/rpc/ict12_demo_access',{
    method:'POST',headers:{...headers(anonKey),'Content-Type':'application/json'},
    body:JSON.stringify({p_secret:secret,p_action:'get',p_collection:'users',p_id:'__lq_textbook_probe__',p_data:{},p_version:null})
  });
  if (!grant.ok) return response(403);
  const storage = origin+'/storage/v1';
  const object = storage+'/object/'+bucket+'/'+book+'/'+page+'.webp';
  if (req.method === 'PUT') {
    if (req.headers.get('content-type') !== 'image/webp') return response(415);
    const bytes = new Uint8Array(await req.arrayBuffer());
    if (bytes.length > 450000 || bytes.length < 12 ||
        String.fromCharCode(...bytes.slice(0,4)) !== 'RIFF' || String.fromCharCode(...bytes.slice(8,12)) !== 'WEBP')
      return response(400);
    const write = () => fetch(object,{method:'POST',headers:{...headers(serviceKey),
      'Content-Type':'image/webp','x-upsert':'true'},body:bytes});
    let saved = await write();
    if (!saved.ok) {
      const lookup = await fetch(storage+'/bucket/'+bucket,{headers:headers(serviceKey)});
      if (!lookup.ok) {
        await fetch(storage+'/bucket',{method:'POST',headers:{...headers(serviceKey),'Content-Type':'application/json'},
          body:JSON.stringify({id:bucket,name:bucket,public:false,allowed_mime_types:['image/webp'],file_size_limit:450000})});
        saved = await write();
      }
    }
    return response(saved.ok?201:502);
  }
  const asset = await fetch(storage+'/object/authenticated/'+bucket+'/'+book+'/'+page+'.webp',{headers:headers(serviceKey)});
  if (!asset.ok) return response(asset.status===404?404:502);
  return new Response(asset.body,{headers:{'Content-Type':'image/webp','Cache-Control':'private, no-store'}});
});
