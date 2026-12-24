import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
import {parseHTML} from 'linkedom';
import {webcrypto} from 'node:crypto';
const content=JSON.parse(await readFile(new URL('../content.json',import.meta.url),'utf8'));
const videoCount=content.projects.filter(p=>p.type==='video').length;
const imageCount=content.projects.filter(p=>p.type==='image').length;
async function built(name){return parseHTML(await readFile(new URL('../dist/'+name,import.meta.url),'utf8'));}
function start(window,name){
 const observer=class{observe(){}unobserve(){}};
 window.matchMedia=()=>({matches:true});
 for(const card of window.document.querySelectorAll('#projects article'))card.getBoundingClientRect=()=>({width:360});
 const ctx=vm.createContext({window,document:window.document,location:new URL('https://forouzanwork.ir/'+(name==='index.html'?'':name)),URL,URLSearchParams,crypto:webcrypto,localStorage:{getItem(){return null;}},history:{replaceState(){}},ResizeObserver:observer,IntersectionObserver:observer,requestAnimationFrame(){},setTimeout,clearTimeout,FormData,Blob,AbortController,fetch:async()=>({ok:true,text:async()=>'loc=IR\n'})});
 for(const script of window.document.querySelectorAll('script:not([type])'))vm.runInContext(script.textContent,ctx);
}

function assertCareerDates(document,name){
 const english=name==='index.html'||name==='work-en.html';
 const expected=english?[
  'Oct 2025 – Oct 2026','Jun 2025 – Oct 2025','Mar 2024 – Jun 2025',
  'Jun 2023 – Mar 2024','Mar 2021 – Jun 2023','Mar 2020 – Mar 2021'
 ]:[
  'آبان ۱۴۰۴ تا آبان ۱۴۰۵','تیر ۱۴۰۴ تا آبان ۱۴۰۴','فروردین ۱۴۰۳ تا تیر ۱۴۰۴',
  'تیر ۱۴۰۲ تا فروردین ۱۴۰۳','فروردین ۱۴۰۰ تا تیر ۱۴۰۲','فروردین ۱۳۹۹ تا فروردین ۱۴۰۰'
 ];
 const actual=[...document.querySelectorAll('.career-item')].map(item=>(item.querySelector('.career-range')||item.querySelector('.career-date')).textContent.trim());
 assert.deepEqual(actual,expected);
 if(english)assert.doesNotMatch(document.querySelector('#experience').textContent,/\bSH\b|Farvardin|Tir 14|Aban 14/);
}

for(const [name,images,videos] of [['index.html',8,7],['fa.html',8,7],['work.html',imageCount,videoCount],['work-en.html',imageCount,videoCount]]){
 test(name+' displays work and contacts even when all scripts are unavailable',async()=>{
  const {document}=await built(name);
  assertCareerDates(document,name);
  assert.equal(document.querySelectorAll('#projects article').length,images);
  assert.match(document.querySelector('#projects img').getAttribute('sizes'),/360px$/);
  assert.equal(document.querySelectorAll('#video-projects video').length,videos);
  assert.equal(document.querySelectorAll('#video-projects .video-start').length,videos);
  const cards=[...document.querySelectorAll('#video-projects article')];
  assert.equal(cards[0].dataset.wide,'true');
  for(const video of document.querySelectorAll('#video-projects video')){
   assert.equal(video.hasAttribute('controls'),false);
   assert.equal(video.getAttribute('preload'),'none');
  }
  assert.equal(document.querySelectorAll('#contact-links a').length,4);
  const personal=document.querySelector('#contact-links .social-instagram');
  assert.equal(personal.getAttribute('href'),'https://www.instagram.com/morteza.forouzan/');
  assert.equal(personal.querySelector('.social-handle').textContent,'@morteza.forouzan');
  assert.equal(document.querySelector('#contact-float .mx-ig').getAttribute('href'),personal.getAttribute('href'));
  assert.match(document.querySelector('#studio .studio-instagram').textContent,/@shadow\.cre/);
  assert.equal(document.querySelectorAll('noscript').length,0);
  // Gallery headings lead directly to artwork; project anchors remain available.
  assert.equal(document.querySelectorAll('.work-context').length,0);
  assert.equal(document.querySelector('#projects').previousElementSibling.className,'section-head');
  assert.equal(document.querySelector('#video-projects').previousElementSibling.className,'section-head');
  assert.deepEqual([...document.querySelectorAll('#about p a')].map(a=>a.getAttribute('href')),['#video-work','#work']);
  assert.doesNotMatch(document.querySelector('#about p').textContent,/شدو استودیو|ایفل|آرکا|اینستاگرام|Shadow Studio|Eyfel|Arka|Instagram/i);
  assert.ok(!document.querySelector('#about p').textContent.includes('<a'));
  for(const card of document.querySelectorAll('.project-card')){
   assert.equal(card.id,'project-'+card.dataset.projectId);
   if(name.includes('en'))assert.doesNotMatch(card.getAttribute('aria-label'),/[؀-ۿ]/);
  }

  assert.equal(document.querySelectorAll('#service-list article').length,6);
  assert.equal(document.querySelectorAll('#service-list .service-icon svg').length,6);
  assert.equal(document.querySelector('#collaboration-form button[type=submit]').disabled,true);
  const studio=document.querySelector('#studio img');
  assert.ok(studio.src.startsWith('data:image/png;base64,'));
  assert.ok(Buffer.from(studio.src.split(',')[1],'base64').length<20000);
  assert.deepEqual(Buffer.from(studio.src.split(',')[1],'base64'),await readFile(new URL('../assets/brand/shadow-studio.png',import.meta.url)));
  assert.equal(studio.getAttribute('width'),'250');
  assert.equal(studio.getAttribute('height'),'250');
  assert.equal(studio.getAttribute('decoding'),'async');
  if(name==='index.html'||name==='fa.html'){
   const en=name==='index.html';
   assert.equal(document.documentElement.lang,en?'en':'fa');
   assert.equal(document.querySelector('link[rel=canonical]').getAttribute('href'),'https://forouzanwork.ir'+(en?'/':'/fa.html'));
   assert.deepEqual(Object.fromEntries([...document.querySelectorAll('link[hreflang]')].map(link=>[link.getAttribute('hreflang'),link.getAttribute('href')])),{fa:'https://forouzanwork.ir/fa.html','fa-IR':'https://forouzanwork.ir/fa.html',en:'https://forouzanwork.ir/','x-default':'https://forouzanwork.ir/'});
   assert.equal(document.querySelector('#language').getAttribute('href'),en?'/fa.html':'/');
   assert.equal(document.querySelector('#more-projects a').getAttribute('href'),(en?'work-en.html':'work.html')+'#work');
   assert.equal(document.querySelector('link[rel=icon]').getAttribute('href'),'/assets/brand/icon-192.png');
   if(en)assert.match(document.querySelector('.intro').textContent,/Morteza Forouzan/);
   const graph=JSON.parse(document.querySelector('script[type="application/ld+json"]').textContent)['@graph'];
   const profile=graph.find(e=>e['@type']==='ProfilePage');
   assert.equal(profile.url,document.querySelector('link[rel=canonical]').getAttribute('href'));
   assert.equal(profile.inLanguage,en?'en':'fa');
   const person=profile.mainEntity;
   const studio=graph.find(e=>e['@type']==='Organization');
   assert.equal(person.memberOf['@id'],studio['@id']);
   assert.deepEqual(person.sameAs,[
    'https://t.me/forouzan100',
    'https://wa.me/forouzan100',
    'https://www.linkedin.com/in/morteza-forozan-723902269',
    'https://www.instagram.com/morteza.forouzan/'
   ]);
   assert.deepEqual(studio.sameAs,['https://instagram.com/shadow.cre']);
   assert.ok(!person.sameAs.includes(studio.sameAs[0]));
   assert.equal(document.querySelector('#studio .studio-instagram').getAttribute('href'),'https://www.instagram.com/shadow.cre/');

   assert.equal(studio.name,'Shadow Studio');
   assert.equal(studio.alternateName,'شدو استودیو');
   assert.equal(studio.url,'https://forouzanwork.ir/#studio');

  }else assert.equal(document.querySelector('meta[name=robots]').getAttribute('content'),'noindex,follow');
 });
 test(name+' enhances existing images and videos without replacing their requests',async()=>{
  const {window,document}=await built(name);
  const original=[...document.querySelectorAll('#projects img,#video-projects video')];
  const contacts=[...document.querySelectorAll('#contact-links a')];
  start(window,name);
  assertCareerDates(document,name);
  assert.equal(document.querySelectorAll('#service-list .service-icon svg').length,6);
  assert.equal(document.querySelector('#collaboration-form button[type=submit]').disabled,false);
  for(const node of original)assert.equal(node.isConnected,true);
  for(const image of document.querySelectorAll('#projects img'))assert.equal(image.loading,'eager');
  for(const image of document.querySelectorAll('#projects img'))assert.equal(image.sizes,'360px');
  assert.equal(document.querySelectorAll('#contact-links a').length,4);
  for(const node of contacts)assert.equal(node.isConnected,true);
  assert.equal(document.querySelectorAll('#projects article').length,images);
  assert.equal(document.querySelectorAll('#video-projects video').length,videos);
  assert.deepEqual([...document.querySelectorAll('#about p a')].map(a=>a.getAttribute('href')),['#video-work','#work']);
  assert.doesNotMatch(document.querySelector('#about p').textContent,/شدو استودیو|ایفل|آرکا|اینستاگرام|Shadow Studio|Eyfel|Arka|Instagram/i);
  if(name==='index.html'||name==='fa.html'){
   document.querySelector('#more-videos button').click();
   assert.equal(document.querySelectorAll('#video-projects video').length,videoCount);
   assert.equal(document.querySelectorAll('#video-projects [data-wide=true]').length,1);
   document.querySelector('#more-projects button').click();
   assert.equal(document.querySelectorAll('#projects article').length,imageCount);
   for(const node of original)assert.equal(node.isConnected,true);
  }
  document.querySelector('#language').click();
  assert.equal(document.querySelectorAll('#contact-links a').length,4);
 });
}
