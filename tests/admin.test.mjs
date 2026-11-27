import test from 'node:test';
import assert from 'node:assert/strict';
import {handleAdmin} from '../server/admin.mjs';
const origin='https://portfolio.example';
const env={ADMIN_PASSWORD:'test-only-password-long',SESSION_SECRET:'test-only-session-secret-at-least-32-characters',GITHUB_TOKEN:'test-only-token',GITHUB_REPOSITORY:'Armin1557/portfolio'};
const oldHead='a'.repeat(40),newHead='b'.repeat(40),treeSha='c'.repeat(40),blobSha='d'.repeat(40);
const original={projects:[{id:'fixture',type:'image',titleFa:'آزمایش',titleEn:'Test',width:619,height:1100,cover:'assets/projects/user-upload/A02.webp',media:'assets/projects/user-upload/این آدم واقعا....webp'}],contact:{email:'',phone:'',telegram:'',instagram:''}};
let cookie;
function request(path,body,options={}) { return new Request(origin+'/api/admin/'+path,{method:body===undefined?'GET':'POST',headers:{Origin:origin,'CF-Connecting-IP':crypto.randomUUID(),...(body instanceof FormData?{}:{'Content-Type':'application/json'}),...(cookie?{Cookie:cookie}:{}),...options.headers},...(body===undefined?{}:{body:body instanceof FormData?body:JSON.stringify(body)}),...options}); }
async function call(path,body,options) { return handleAdmin(request(path,body,options),env,path); }
test('fails closed until server secrets are configured',async()=>{assert.equal((await handleAdmin(request('session'),{},'session')).status,503);});
test('anonymous writes and reads require authentication',async()=>{for(const [path,body] of [['session'],['content'],['deployment'],['publish',{}],['media',new FormData()]]) assert.equal((await call(path,body)).status,401);});
test('rejects cross-origin login and wrong password',async()=>{assert.equal((await call('login',{password:env.ADMIN_PASSWORD},{headers:{Origin:'https://attacker.example'}})).status,403);assert.equal((await call('login',{password:'wrong'})).status,401);});
test('rate limits repeated login attempts',async()=>{for(let i=0;i<5;i++) assert.equal((await call('login',{password:'wrong'},{headers:{Origin:origin,'CF-Connecting-IP':'rate-test'}})).status,401);assert.equal((await call('login',{password:'wrong'},{headers:{Origin:origin,'CF-Connecting-IP':'rate-test'}})).status,429);});
test('sets signed HttpOnly secure session and accepts it',async()=>{const response=await call('login',{password:env.ADMIN_PASSWORD});assert.equal(response.status,200);const value=response.headers.get('set-cookie');assert.match(value,/Secure; HttpOnly; SameSite=Strict; Path=\//);cookie=value.split(';')[0];assert.equal((await call('session')).status,200);});
test('tampered session, wrong host, and rotated password invalidate access',async()=>{const saved=cookie;cookie=saved.slice(0,-3)+'aaa';assert.equal((await call('session')).status,401);cookie=saved;assert.equal((await handleAdmin(new Request('https://elsewhere.example/api/admin/session',{headers:{Cookie:cookie}}),env,'session')).status,401);assert.equal((await handleAdmin(request('session'),{...env,ADMIN_PASSWORD:'rotated-password-is-long'},'session')).status,401);});
test('server rejects invalid content and traversal before GitHub writes',async()=>{const malformed=structuredClone(original);malformed.projects[0].cover='../../.env';assert.equal((await call('publish',{baseHead:oldHead,content:malformed,assets:[]})).status,400);malformed.projects[0].cover='javascript:alert(1)';assert.equal((await call('publish',{baseHead:oldHead,content:malformed,assets:[]})).status,400);});
test('publishes uploaded video and content atomically; rejects stale and forged receipts',async()=>{
 const actualFetch=globalThis.fetch;let head=oldHead,uploadedBytes,committedTree;const changes=[];
 globalThis.fetch=async(url,options={})=>{
  const path=new URL(url).pathname.split('/portfolio/')[1];changes.push([options.method||'GET',path]);
  assert.equal(options.headers.Authorization,'Bearer '+env.GITHUB_TOKEN);assert.equal(options.redirect,'manual');
  let data;if(options.body instanceof ReadableStream){data=await new Response(options.body).json();}else if(options.body)data=JSON.parse(options.body);
  if(path==='git/blobs'){uploadedBytes=Buffer.from(data.content,'base64');return Response.json({sha:blobSha});}
  if(path==='git/ref/heads/main')return Response.json({object:{sha:head}});
  if(path==='git/commits/'+head)return Response.json({tree:{sha:treeSha}});
  if(path==='contents/content.json')return Response.json({content:Buffer.from(JSON.stringify(original)).toString('base64')});
  if(path==='git/trees/'+treeSha)return Response.json({truncated:false,tree:original.projects.flatMap(p=>[p.cover,p.media]).map(path=>({type:'blob',path}))});
  if(path==='git/trees'){committedTree=data;return Response.json({sha:treeSha});}
  if(path==='git/commits'){assert.deepEqual(data.parents,[oldHead]);return Response.json({sha:newHead});}
  if(path==='git/refs/heads/main'){assert.equal(data.force,false);head=data.sha;return Response.json({object:{sha:head}});}
  throw new Error('Unexpected GitHub path '+path);
 };
 try {
  assert.equal((await call('content')).status,200);
  const bytes=Uint8Array.from({length:150007},(_,i)=>i%256);bytes.set([0,0,0,24,102,116,121,112],0);
  const form=new FormData();form.append('path','assets/projects/video-test-media.mp4');form.append('file',new Blob([bytes],{type:'video/mp4'}),'video.mp4');
  const uploaded=await call('media',form);assert.equal(uploaded.status,200);assert.deepEqual(uploadedBytes,Buffer.from(bytes));const {proof}=await uploaded.json();
  const content=structuredClone(original);content.projects.push({id:'video-test',type:'video',titleFa:'ویدئو',titleEn:'Video',width:1920,height:1080,cover:original.projects[0].cover,media:'assets/projects/video-test-media.mp4'});
  assert.equal((await call('publish',{baseHead:oldHead,content,assets:['forged']})).status,400);
  assert.equal((await call('publish',{baseHead:oldHead,content,assets:[]})).status,400);
  const result=await call('publish',{baseHead:oldHead,content,assets:[proof]});assert.equal(result.status,200);assert.equal((await result.json()).head,newHead);
  assert.equal(committedTree.tree.find(f=>f.path==='assets/projects/video-test-media.mp4').sha,blobSha);
  assert.equal(JSON.parse(committedTree.tree.find(f=>f.path==='content.json').content).projects.length,original.projects.length+1);
  assert.equal(changes.filter(([method,path])=>method==='PATCH'&&path==='git/refs/heads/main').length,1);
  assert.equal((await call('publish',{baseHead:oldHead,content,assets:[proof]})).status,409);
 } finally { globalThis.fetch=actualFetch; }
});
test('rejects oversized uploads, mismatched formats and traversal',async()=>{
 for(const [path,type,bytes] of [['../../evil.js','image/png',new Uint8Array(10)],['assets/projects/test-media.mp4','video/mp4',new Uint8Array(24)],['assets/projects/test-cover.webp','image/svg+xml',new Uint8Array(10)]]){
  const form=new FormData();form.append('path',path);form.append('file',new Blob([bytes],{type}),'file');assert.equal((await call('media',form)).status,400);
 }
 assert.equal((await call('media',new FormData(),{headers:{Origin:origin,Cookie:cookie,'content-length':String(26*1024*1024)}})).status,413);
});
test('logout clears the secure cookie',async()=>{const response=await call('logout',{});assert.match(response.headers.get('set-cookie'),/Max-Age=0/);});

test('deployment checks the fixed public site without forwarding admin credentials',async()=>{
 const actualFetch=globalThis.fetch;
 const login=await call('login',{password:env.ADMIN_PASSWORD});cookie=login.headers.get('set-cookie').split(';')[0];
 try{
  globalThis.fetch=async(url,options)=>{assert.equal(new URL(url).origin,'https://forouzanwork.ir');assert.equal(new URL(url).pathname,'/deployment.json');assert.deepEqual(options.headers,{Accept:'application/json'});assert.equal(options.redirect,'error');return Response.json({commit:newHead});};
  const response=await call('deployment');assert.equal(response.status,200);assert.equal((await response.json()).commit,newHead);
  globalThis.fetch=async()=>Response.json({commit:'invalid'});assert.equal((await call('deployment')).status,502);
 }finally{globalThis.fetch=actualFetch;}
});
