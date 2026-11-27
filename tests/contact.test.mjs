import test from 'node:test';
import assert from 'node:assert/strict';
import {handleContact} from '../server/contact.mjs';
import {githubOrigin} from '../server/origin.mjs';
const origin='https://portfolio-forouzan.pages.dev';
const env={TELEGRAM_BOT_TOKEN:'123:test_only_token',TELEGRAM_CHAT_ID:'123456'};
const form={name:'Test',email:'test@example.com',service:'Motion',brief:'<b>Literal plain text</b>',phone:'',channel:'',budget:'',quantity:'',reference:'',timeline:''};
const req=(body,source=origin)=>new Request(origin+'/api/contact',{method:'POST',headers:{Origin:source,'Content-Type':'application/json','CF-Connecting-IP':crypto.randomUUID()},body:JSON.stringify(body)});
test('missing configuration and invalid input never sends a message',async()=>{
 assert.equal((await handleContact(req(form),{})).status,503);
 assert.equal((await handleContact(req(form,'https://evil.example'),env)).status,403);
 assert.equal((await handleContact(req({...form,website:'spam'}),env)).status,400);
 assert.equal((await handleContact(req({...form,email:'wrong'}),env)).status,400);
 assert.equal((await handleContact(req({...form,brief:'a'.repeat(5001)}),env)).status,400);
});
test('Telegram delivery confirmation is required and uses a fixed recipient',async()=>{
 const old=globalThis.fetch;let calls=0;
 globalThis.fetch=async(url,options)=>{calls++;assert.equal(options.redirect,'manual');assert.equal(url,'https://api.telegram.org/bot123:test_only_token/sendMessage');const payload=JSON.parse(options.body);assert.equal(payload.chat_id,'123456');assert.match(payload.text,/<b>Literal plain text<\/b>/);assert.equal(payload.parse_mode,undefined);return Response.json({ok:calls===1},{status:calls===1?200:400});};
 try{const sent=await handleContact(req({...form,chat_id:'attacker'}),env);assert.equal(sent.status,200);assert.equal((await sent.json()).ok,true);assert.equal((await handleContact(req(form),env)).status,502);}finally{globalThis.fetch=old;}
});
test('GitHub Pages origin is allowed, other websites have no CORS permission',async()=>{
 const options=source=>new Request(origin+'/api/contact',{method:'OPTIONS',headers:{Origin:source}});
 const good=await handleContact(options('https://armin1557.github.io'),env);assert.equal(good.status,204);assert.equal(good.headers.get('Access-Control-Allow-Origin'),'https://armin1557.github.io');assert.equal((await handleContact(options('https://bad.example'),env)).status,403);
});
test('public assets come from fixed GitHub origin without cookies or authorization',async()=>{
 const old=globalThis.fetch;
 globalThis.fetch=async(url,options)=>{assert.equal(String(url),'https://armin1557.github.io/portfolio/assets/video.mp4?q=1');assert.equal(options.headers.get('Cookie'),null);assert.equal(options.headers.get('Authorization'),null);assert.equal(options.headers.get('Range'),'bytes=0-5');return new Response('video',{status:206,headers:{'Content-Range':'bytes 0-5/6'}});};
 try{const response=await githubOrigin(new Request(origin+'/assets/video.mp4?q=1',{headers:{Cookie:'private',Authorization:'private',Range:'bytes=0-5'}}));assert.equal(response.status,206);assert.equal(response.headers.get('X-Portfolio-Origin'),'GitHub-Pages');assert.equal((await githubOrigin(new Request(origin+'/api/missing'))).status,404);}finally{globalThis.fetch=old;}
});

test('configuration trims copied whitespace and reveals no credential values',async()=>{
 const response=await handleContact(new Request(origin+'/api/contact'),{TELEGRAM_BOT_TOKEN:'  '+env.TELEGRAM_BOT_TOKEN+'\n',TELEGRAM_CHAT_ID:' '+env.TELEGRAM_CHAT_ID+' '});
 const value=await response.json();assert.equal(value.enabled,true);assert.equal(value.configuration.botToken,'valid');assert.equal(value.version,'telegram-v2');assert.ok(!JSON.stringify(value).includes(env.TELEGRAM_BOT_TOKEN));
 const missing=await handleContact(new Request(origin+'/api/contact'),{});assert.equal((await missing.json()).configuration.chatId,'missing');
});

test('long valid briefs are delivered intact as a document',async()=>{
 const old=globalThis.fetch;const brief='ط'.repeat(5000);
 globalThis.fetch=async(url,options)=>{assert.ok(url.endsWith('/sendDocument'));assert.ok(options.body instanceof FormData);assert.ok((await options.body.get('document').text()).includes(brief));return Response.json({ok:true});};
 try{assert.equal((await handleContact(req({...form,brief}),env)).status,200);}finally{globalThis.fetch=old;}
});
test('duplicate reference is acknowledged without sending twice',async()=>{
 const old=globalThis.fetch;let calls=0;globalThis.fetch=async()=>{calls++;return Response.json({ok:true});};
 try{const body={...form,requestId:crypto.randomUUID()};const first=await handleContact(req(body),env),second=await handleContact(req(body),env);assert.equal(first.status,200);assert.equal(second.status,200);assert.equal(calls,1);assert.equal((await first.json()).reference,(await second.json()).reference);}finally{globalThis.fetch=old;}
});
test('temporary Telegram server failure is retried, explicit rejection is not',async()=>{
 const old=globalThis.fetch;let calls=0;globalThis.fetch=async()=>++calls===1?Response.json({ok:false,error_code:503},{status:503}):Response.json({ok:true});
 try{assert.equal((await handleContact(req(form),env)).status,200);assert.equal(calls,2);}finally{globalThis.fetch=old;}
});

test('custom GitHub domain can preflight the separate contact API',async()=>{
 for(const origin of ['https://forouzanwork.ir','https://www.forouzanwork.ir']){
  const response=await handleContact(new Request('https://api.forouzanwork.ir/api/contact',{method:'OPTIONS',headers:{Origin:origin}}),env);
  assert.equal(response.status,204);assert.equal(response.headers.get('Access-Control-Allow-Origin'),origin);
 }
 const response=await handleContact(new Request('https://api.forouzanwork.ir/api/contact',{method:'OPTIONS',headers:{Origin:'https://forouzanwork.ir.evil.example'}}),env);assert.equal(response.status,403);
});
