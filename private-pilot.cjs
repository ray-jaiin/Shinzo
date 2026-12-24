// M13D. Closed Render rehearsal only. Local npm start remains unchanged.
'use strict';
const http = require('node:http');
const crypto = require('node:crypto');
const assert = require('node:assert/strict');
const testing = process.argv[2] === '--self-test';
function gate(env) {
  const host = env.RENDER_EXTERNAL_HOSTNAME || '';
  const password = env.AH_GATE_PASSWORD || '';
  if (!/^[a-z0-9-]+\.onrender\.com$/.test(host) ||
      !/^[!-~]{32,128}$/.test(password) || env.AH_MODE !== 'closed' ||
      env.IS_PULL_REQUEST === 'true' || Object.keys(env).some(k=>k.startsWith('SUPABASE_')))
    throw Error('Closed pilot configuration required');
  const digest = s => crypto.createHash('sha256').update(s).digest();
  const expected = digest('Basic '+Buffer.from('owner:'+password).toString('base64'));
  return headers => {
    if (headers.host !== host || headers['x-forwarded-proto'] !== 'https' ||
      (headers['x-forwarded-host'] ?? host) !== host) return 403;
    return crypto.timingSafeEqual(expected,digest(headers.authorization || '')) ? 200 : 401;
  };
}
async function main(){
  const password = crypto.randomBytes(32).toString('hex');
  const host = 'test.onrender.com';
  const env = testing ? {AH_MODE:'closed',RENDER_EXTERNAL_HOSTNAME:host,AH_GATE_PASSWORD:password} : process.env;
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
    const code=check(req.headers);
    if(code!==200){
      if(code===401) res.setHeader('WWW-Authenticate','Basic realm="Private pilot"');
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
  for(const path of ['/','/admin','/api/profile','/api/auth','/api/health?x','/campus.webp','/manifest.webmanifest','/_next/static/test'])
    assert.equal(await request(path),401);
  assert.equal(await request('/api/health'),200);
  assert.equal(await request('/',{authorization:'Basic invalid'}),401);
  assert.equal(await request('/',{host:'other.example'}),403);
  assert.equal(await request('/',{'x-forwarded-proto':'http'}),403);
  assert.equal(await request('/',{'x-forwarded-host':'other.example'}),403);
  const auth={authorization:'Basic '+Buffer.from('owner:'+password).toString('base64')};
  for(const path of ['/','/campus.webp']) assert.equal(await request(path,auth),200);
  console.log('19 private pilot checks passed');
  process.exit(0);
}
main().catch(()=>{console.error('Pilot startup or test failed. Check closed configuration and build.');process.exit(1)});
