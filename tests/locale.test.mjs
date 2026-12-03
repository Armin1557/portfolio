import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFile} from 'node:fs/promises';
import {parseHTML} from 'linkedom';
import {webcrypto} from 'node:crypto';
import {onRequest} from '../functions/api/admin/[[route]].js';
const locale=await readFile(new URL('../locale.js',import.meta.url),'utf8');
async function resolve({country='IR',query='',saved=null,offline=false}={}){
 const window={};let requests=0;
 vm.runInNewContext(locale,{window,location:new URL('https://forouzanwork.ir/'+query),URLSearchParams,localStorage:{getItem:()=>saved},AbortController,setTimeout,clearTimeout,navigator:{language:'en-US'},fetch:async(url,options)=>{requests++;assert.equal(url,'https://api.forouzanwork.ir/cdn-cgi/trace');assert.equal(options.credentials,'omit');assert.equal(options.cache,'no-store');if(offline)throw Error('offline');return{ok:true,text:async()=>`loc=${country}\n`};}});
 return{language:await window.__languageReady,requests};
}
test('country from the server selects Persian for Iran and English abroad',async()=>{
 assert.equal((await resolve()).language,'fa');assert.equal((await resolve({country:'DE'})).language,'en');
});
test('explicit and saved language bypass geo; unavailable lookup has a usable fallback',async()=>{
 assert.deepEqual(await resolve({query:'?lang=fa',saved:'en'}),{language:'fa',requests:0});
 assert.deepEqual(await resolve({saved:'en'}),{language:'en',requests:0});
 assert.equal((await resolve({offline:true})).language,'en');
});
test('retired admin API denies reads and writes without contacting other services',async()=>{
 for(const method of ['GET','POST','OPTIONS']){const r=onRequest({request:new Request('https://api.forouzanwork.ir/api/admin/login',{method})});assert.equal(r.status,404);assert.equal(r.headers.get('Cache-Control'),'no-store');}
});
const app=await readFile(new URL('../app.js',import.meta.url),'utf8');
const html=await readFile(new URL('../index.html',import.meta.url),'utf8');
const data=JSON.parse(await readFile(new URL('../content.json',import.meta.url),'utf8'));
async function page(storage,ready=Promise.resolve('en')){
 const {window,document}=parseHTML(html);const observer=class{observe(){}unobserve(){}};
 window.__portfolioData=data;window.__languageReady=ready;window.matchMedia=()=>({matches:true});
 document.querySelector('#language').getBoundingClientRect=()=>({left:140,top:25,width:40,height:40,bottom:65});
 window.innerWidth=390;
 vm.runInNewContext(app,{window,document,location:new URL('https://forouzanwork.ir/'),URL,URLSearchParams,crypto:webcrypto,localStorage:{getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v)},history:{replaceState(){}},ResizeObserver:observer,IntersectionObserver:observer,requestAnimationFrame(){},setTimeout,clearTimeout,FormData,Blob});
 await new Promise(r=>setTimeout(r,0));return{window,document};
}
test('first-visit guide highlights language, dismisses on click, and stays dismissed on revisit',async()=>{
 const storage=new Map();const {document}=await page(storage);
 assert.equal(document.documentElement.lang,'en');
 const tour=document.querySelector('#language-tour');assert.ok(tour);assert.equal(tour.getAttribute('role'),'dialog');
 assert.equal(tour.querySelector('.language-tour-hole').style.left,'134px');
 tour.click();assert.equal(document.querySelector('#language-tour'),null);assert.equal(storage.get('mf-language-tour-v1'),'1');
 assert.equal((await page(storage)).document.querySelector('#language-tour'),null);
 document.querySelector('#language').click();assert.equal(storage.get('mf-language'),'fa');
});
test('a manual language choice wins over a late country response and Escape skips the guide',async()=>{
 let finish;const ready=new Promise(r=>{finish=r;});const storage=new Map();const {document,window}=await page(storage,ready);
 document.querySelector('#language').click();assert.equal(document.documentElement.lang,'en');
 finish('fa');await new Promise(r=>setTimeout(r,0));assert.equal(document.documentElement.lang,'en');
 const event=new window.Event('keydown');event.key='Escape';document.querySelector('#language-tour').dispatchEvent(event);
 assert.equal(document.querySelector('#language-tour'),null);
});
