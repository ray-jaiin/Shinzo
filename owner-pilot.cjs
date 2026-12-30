// M13E. Private owner pilot. Local npm start remains unchanged.
'use strict';
const http = require('node:http');
const crypto = require('node:crypto');
const assert = require('node:assert/strict');
const testing = process.argv[2] === '--self-test';
function gate(env) {
  const host = env.RENDER_EXTERNAL_HOSTNAME || '';
  const password = env.AH_GATE_PASSWORD || '';
  const keys = Object.keys(env);
  const closed = env.AH_MODE === 'closed' && !keys.some(k=>k.startsWith('SUPABASE_'));
  const staging = env.AH_MODE === 'staging' && env.AH_HTTPS === 'enabled' &&
    env.AH_ORIGIN === 'https://'+host &&
    /^[^@\s]+@nsut\.ac\.in$/.test(env.AH_TEST_EMAIL || '') &&
    /^https:\/\/[a-z0-9]+\.supabase\.co$/.test(env.SUPABASE_URL || '') &&
    env.SUPABASE_PUBLISHABLE_KEY?.trim() && env.SUPABASE_SECRET_KEY?.trim() &&
    env.SUPABASE_PUBLISHABLE_KEY !== env.SUPABASE_SECRET_KEY;
  if (!/^[a-z0-9-]+\.onrender\.com$/.test(host) ||
      !/^[!-~]{32,128}$/.test(password) || (!closed && !staging) ||
      env.IS_PULL_REQUEST === 'true' ||
      keys.some(k=>/^NEXT_PUBLIC_(AH_|SUPABASE_)/i.test(k)))
    throw Error('Invalid private pilot configuration');
  const digest = s => crypto.createHash('sha256').update(s).digest();
  const expected = digest('Basic '+Buffer.from('owner:'+password).toString('base64'));
  return (headers,method="GET") => {
    if (headers.host !== host || headers['x-forwarded-proto'] !== 'https' ||
      (headers['x-forwarded-host'] ?? host) !== host) return 403;
    if (!['GET','HEAD'].includes(method) && (headers.origin !== 'https://'+host ||
        headers['sec-fetch-site']==='cross-site')) return 403;
    return crypto.timingSafeEqual(expected,digest(headers.authorization || '')) ? 200 : 401;
  };
}
async function main(){
  const password = crypto.randomBytes(32).toString('hex');
  const host = 'test.onrender.com';
  const env = testing ? {AH_MODE:'closed',RENDER_EXTERNAL_HOSTNAME:host,AH_GATE_PASSWORD:password} : process.env;
  if(testing) process.env.AH_MODE='closed';
  const check = gate(env);
  if(testing){
    for(const change of [{AH_MODE:'staging'},{AH_GATE_PASSWORD:''},{SUPABASE_SECRET_KEY:'test'},{IS_PULL_REQUEST:'true'}])
      assert.throws(()=>gate({...env,...change}));
  }
  process.env.NODE_ENV='production';
  const app = require('next')({dev:false});
  await app.prepare();
  gate(env);
  const handle = app.getRequestHandler();
  const server = http.createServer(async(req,res)=>{
    res.setHeader('Cache-Control','private, no-store');
    if(req.url==='/api/health' && ['GET','HEAD'].includes(req.method)){
      res.setHeader('Content-Type','application/json');
      return res.end(JSON.stringify({status:'ok',checkedAt:new Date().toISOString()}));
    }
    const code=check(req.headers,req.method);
    // Only the exact installation resources — never proxy untrusted paths or query strings.
    const install = code===401 && ["GET","HEAD"].includes(req.method) &&
      ["/manifest.webmanifest",...["icon-32","icon-180","icon-192","icon-512","maskable-192","maskable-512","email-black","email-white"].map(x=>"/shinzo/"+x+".png")].includes(req.url);
    if(install){
      const fs=require("node:fs/promises"), path=require("node:path");
      const json=req.url==="/manifest.webmanifest";
      const bytes=await fs.readFile(path.join(__dirname,json?".next/server/app/manifest.webmanifest.body":"public"+req.url)).catch(()=>null);
      res.setHeader("Content-Type",json?"application/manifest+json":"image/png");
      res.setHeader("X-Content-Type-Options","nosniff");
      res.writeHead(bytes?200:404);
      return res.end(bytes||"");
    }
    if(code!==200){
      if(code===401) res.setHeader('WWW-Authenticate','Basic realm="Private pilot"');
      if(req.url==='/api/auth' && req.method==='POST'){
        const reason=code===401?'P1':req.headers.host!==env.RENDER_EXTERNAL_HOSTNAME ||
          req.headers['x-forwarded-proto']!=='https' ||
          (req.headers['x-forwarded-host']??req.headers.host)!==req.headers.host?'P2':
          !req.headers.origin || req.headers.origin==='null'?'P3':'P4';
        res.writeHead(code,{'Content-Type':'application/json'});
        return res.end(JSON.stringify({error:'Private access check failed ('+reason+'). Reopen the sign-in page in Safari.'}));
      }
      res.writeHead(code);
      return res.end('Private pilot');
    }
    delete req.headers.authorization;
    for(let i=req.rawHeaders.length-2;i>=0;i-=2)
      if(req.rawHeaders[i].toLowerCase()==='authorization') req.rawHeaders.splice(i,2);
    const write = res.writeHead;
    res.writeHead=function(status){
      this.setHeader('Cache-Control','private, no-store');
      return write.apply(this,arguments);
    };
    try { await handle(req,res); } catch {res.destroy();}
  });
  server.on('upgrade',(_,socket)=>socket.destroy());
  await new Promise(resolve=>server.listen(testing?0:Number(process.env.PORT),testing?'127.0.0.1':'0.0.0.0',resolve));
  if(!testing) return console.log('Closed pilot ready');
  const request=(path,extra={})=>new Promise((resolve,reject)=>{
    http.get({hostname:'127.0.0.1',port:server.address().port,path,headers:{host,'x-forwarded-proto':'https',...extra}},res=>{
      res.resume(); resolve(res.statusCode);
    }).on('error',reject);
  });
  for(const path of ['/','/admin','/api/profile','/api/auth','/api/health?x','/campus.webp','/manifest.webmanifest?x','/_next/static/test','/shinzo/campus.webp','/shinzo/../api/auth'])
    assert.equal(await request(path),401);
  assert.equal(await request('/api/health'),200);
  for (const path of ['/manifest.webmanifest','/shinzo/icon-180.png','/shinzo/icon-512.png'])assert.equal(await request(path),200);
  assert.equal(await request('/',{authorization:'Basic invalid'}),401);
  assert.equal(await request('/',{host:'other.example'}),403);
  assert.equal(await request('/',{'x-forwarded-proto':'http'}),403);
  assert.equal(await request('/',{'x-forwarded-host':'other.example'}),403);
  const auth={authorization:'Basic '+Buffer.from('owner:'+password).toString('base64')};
  for(const path of ['/','/campus.webp']) assert.equal(await request(path,auth),200);
  const stage={...env,AH_MODE:'staging',AH_HTTPS:'enabled',AH_ORIGIN:'https://'+host,
    AH_TEST_EMAIL:'test@nsut.ac.in',SUPABASE_URL:'https://example.supabase.co',
    SUPABASE_PUBLISHABLE_KEY:'public-test',SUPABASE_SECRET_KEY:'private-test'};
  const verify=gate(stage);
  for(const change of [{AH_HTTPS:''},{AH_ORIGIN:'https://other.onrender.com'},
    {AH_TEST_EMAIL:'invalid'},{SUPABASE_SECRET_KEY:''},{SUPABASE_PUBLISHABLE_KEY:''},
    {SUPABASE_URL:'http://example.supabase.co'},{NEXT_PUBLIC_AH_GATE_PASSWORD:'invalid'},
    {IS_PULL_REQUEST:'true'}]) assert.throws(()=>gate({...stage,...change}));
  const headers={host,'x-forwarded-proto':'https',...auth};
  assert.equal(verify(headers,'POST'),403);
  assert.equal(verify({...headers,origin:'https://other.example'},'POST'),403);
  assert.equal(verify({...headers,origin:stage.AH_ORIGIN},'POST'),200);
  assert.equal(verify({...headers,authorization:''}),401);
  console.log('36 private pilot checks passed');
  process.exit(0);
}
main().catch(()=>{console.error('Pilot startup or test failed. Check closed configuration and build.');process.exit(1)});
