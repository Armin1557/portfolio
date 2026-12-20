import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFile} from 'node:fs/promises';
import {parseHTML} from 'linkedom';
import {webcrypto} from 'node:crypto';
import {onRequest} from '../functions/api/admin/[[route]].js';
const locale=await readFile(new URL('../locale.js',import.meta.url),'utf8');
async function resolve({path='/',saved=null,staticLanguage,query=''}={}){
 const window={__staticLanguage:staticLanguage};let requests=0;
 vm.runInNewContext(locale,{window,location:new URL('https://forouzanwork.ir'+path+query),URLSearchParams,localStorage:{getItem:()=>saved},navigator:{language:'en-US'},fetch(){requests++;throw Error('Unexpected network');}});
 return{language:await window.__languageReady,requests};
}
test('canonical URL language ignores saved preference, query and browser language without network',async()=>{
 assert.deepEqual(await resolve({staticLanguage:'fa',saved:'en',query:'?lang=en'}),{language:'fa',requests:0});
 assert.deepEqual(await resolve({staticLanguage:'en',saved:'fa'}),{language:'en',requests:0});
 assert.deepEqual(await resolve({path:'/en.html'}),{language:'en',requests:0});
 assert.deepEqual(await resolve({saved:'fa',query:'?lang=fa'}),{language:'en',requests:0});
 assert.deepEqual(await resolve({path:'/fa.html',saved:'en'}),{language:'fa',requests:0});
 assert.deepEqual(await resolve({path:'/work.html'}),{language:'fa',requests:0});
});
test('retired admin API denies reads and writes without contacting other services',async()=>{
 for(const method of ['GET','POST','OPTIONS']){const r=onRequest({request:new Request('https://api.forouzanwork.ir/api/admin/login',{method})});assert.equal(r.status,404);assert.equal(r.headers.get('Cache-Control'),'no-store');}
});
const app=await readFile(new URL('../app.js',import.meta.url),'utf8');
const html=await readFile(new URL('../index.html',import.meta.url),'utf8');
const data=JSON.parse(await readFile(new URL('../content.json',import.meta.url),'utf8'));
async function page(storage,ready=Promise.resolve('fa'),browserLanguage='en-US'){
 const {window,document}=parseHTML(html);const observer=class{observe(){}unobserve(){}};
 window.__portfolioData=data;window.__languageReady=ready;window.matchMedia=()=>({matches:true});
 document.querySelector('#language').getBoundingClientRect=()=>({left:140,top:25,width:40,height:40,bottom:65});
 window.innerWidth=390;
 vm.runInNewContext(app,{window,document,navigator:{language:browserLanguage},location:new URL('https://forouzanwork.ir/'),URL,URLSearchParams,crypto:webcrypto,localStorage:{getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v)},history:{replaceState(){}},ResizeObserver:observer,IntersectionObserver:observer,requestAnimationFrame(){},setTimeout,clearTimeout,FormData,Blob});
 await new Promise(r=>setTimeout(r,0));return{window,document};
}
test('fresh reduced-motion visit has non-modal English suggestion, working first-click links and persistent dismissal',async()=>{
 const storage=new Map();const {document,window}=await page(storage);
 assert.equal(document.documentElement.lang,'fa');
 const hint=document.querySelector('#language-tour');assert.ok(hint);
 assert.equal(hint.getAttribute('aria-modal'),null);assert.equal(hint.hasAttribute('tabindex'),false);
 assert.equal(document.body.classList.contains('language-tour-open'),false);
 assert.equal(hint.lang,'en');assert.match(hint.textContent,/Prefer English/);
 const target=document.querySelector('#language');target.setAttribute('data-locale-link','');target.setAttribute('href','/');
 const click=new window.Event('click',{cancelable:true});target.dispatchEvent(click);
 assert.equal(click.defaultPrevented,false);assert.equal(storage.get('mf-language'),'en');
 assert.equal(document.documentElement.lang,'fa');
 let scrolled=false;document.querySelector('#collaborate').scrollIntoView=()=>{scrolled=true;};const cta=document.querySelector('a[href="#collaborate"]');const action=new window.Event('click',{cancelable:true});cta.dispatchEvent(action);assert.equal(scrolled,true);
 hint.querySelector('button').click();assert.equal(document.querySelector('#language-tour'),null);
 assert.equal((await page(storage)).document.querySelector('#language-tour'),null);
});
test('stored explicit choice informs only suggestion; Escape closes and Tab is not intercepted',async()=>{
 const storage=new Map([['mf-language','fa']]);const {document,window}=await page(storage,Promise.resolve('en'));
 assert.equal(document.documentElement.lang,'fa');const hint=document.querySelector('#language-tour');assert.equal(hint.lang,'fa');
 const tab=new window.Event('keydown',{cancelable:true});tab.key='Tab';hint.dispatchEvent(tab);assert.equal(tab.defaultPrevented,false);
 const escape=new window.Event('keydown',{cancelable:true});escape.key='Escape';hint.dispatchEvent(escape);assert.equal(document.querySelector('#language-tour'),null);
});
