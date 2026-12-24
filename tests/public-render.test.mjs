import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFile} from 'node:fs/promises';
import {webcrypto} from 'node:crypto';
import {parseHTML} from 'linkedom';
const source=await readFile(new URL('../app.js',import.meta.url),'utf8');
const html=await readFile(new URL('../index.html',import.meta.url),'utf8');
const content=JSON.parse(await readFile(new URL('../content.json',import.meta.url),'utf8'));
function page(data){
 const {window}=parseHTML(html);const {document}=window;
 const location=new URL('https://forouzanwork.ir/');
 const observer=class{observe(){}unobserve(){}};
 const context={window,document,location,URL,URLSearchParams,crypto:webcrypto,
  localStorage:{getItem(){return null;}},history:{replaceState(){}},
  ResizeObserver:observer,IntersectionObserver:observer,Image:window.Image,
  requestAnimationFrame(){},setTimeout,clearTimeout,FormData,Blob,
  fetch(){throw new Error('Unexpected network request during initial render');}};
 window.__portfolioData=structuredClone(data);window.matchMedia=()=>({matches:true});
 vm.runInNewContext(source,context,{filename:'app.js'});
 return {document,window};
}
function assertContent(document){
 assert.equal(document.querySelectorAll('#projects article').length,Math.min(8,content.projects.filter(p=>p.type==='image').length));
 assert.equal(document.querySelectorAll('#video-projects video').length,Math.min(7,content.projects.filter(p=>p.type==='video').length));
 const links=[...document.querySelectorAll('#contact-links .social-card')].map(a=>a.getAttribute('href'));
 assert.deepEqual(links,['telegram','whatsapp','linkedin','instagram'].map(k=>content.contact[k]));
 assert.ok(document.querySelector('#collaboration-form').querySelector('button'));
}
test('the public page initially renders bounded galleries and all four social links',()=>{
 const {document}=page(content);assertContent(document);
});
test('embedded image previews and a language change keep the full page working',()=>{
 const data=structuredClone(content);data.projects.forEach(p=>{p.previewCover='data:image/webp;base64,UklGRg==';p.displayCover=p.cover;});
 const {document,window}=page(data);assertContent(document);
 assert.ok(!document.querySelector('#projects img').getAttribute('src').startsWith('data:'));
 document.querySelector('#language').dispatchEvent(new window.Event('click'));assertContent(document);
 assert.equal(document.documentElement.lang,'en');
});

test('more work keeps adjacent mobile squares together before a wide banner',()=>{
 const image=content.projects.find(p=>p.type==='image');
 const projects=Array.from({length:10},(_,i)=>({...image,id:'art-'+i,width:i===9?1800:1000,height:1000}));
 const {document}=page({...content,projects});
 document.querySelector('#more-projects button').click();
 const rows=[...document.querySelectorAll('#projects .mobile-art-row')];
 assert.deepEqual(rows.map(row=>row.children.length),[2,2,2,3,1]);
 assert.equal(rows.at(-1).firstElementChild.dataset.projectId,'art-9');
});

test('more work appends each batch without recreating playing videos and preserves counts across language changes',()=>{
 const data=structuredClone(content);
 const video=data.projects.find(p=>p.type==='video');
 data.projects.push({...video,id:'extra-video-1'},{...video,id:'extra-video-2'});
 const {document,window}=page(data);
 assert.equal(document.querySelectorAll('#video-projects video').length,7);
 const firstImage=document.querySelector('#projects img');
 const firstVideo=document.querySelector('#video-projects video');firstVideo.currentTime=7;
 assert.equal(firstVideo.getAttribute('controlslist'),'nodownload');
 assert.equal(firstImage.getAttribute('draggable'),'false');
 const moreImages=document.querySelector('#more-projects button');
 moreImages.click();
 assert.equal(document.querySelectorAll('#projects article').length,content.projects.filter(p=>p.type==='image').length);
 assert.equal(document.querySelector('#projects img'),firstImage);
 assert.equal(document.querySelector('#video-projects video'),firstVideo);
 document.querySelector('#more-videos button').click();
 assert.equal(document.querySelectorAll('#video-projects video').length,data.projects.filter(p=>p.type==='video').length);
 assert.equal(document.querySelector('#video-projects video'),firstVideo);
 assert.equal(firstVideo.currentTime,7);
 assert.equal(document.querySelector('#more-videos button').hidden,true);
 assert.equal(moreImages.hidden,true);
 document.querySelector('#language').dispatchEvent(new window.Event('click'));
 assert.equal(document.querySelectorAll('#projects article').length,content.projects.filter(p=>p.type==='image').length);
 assert.equal(document.querySelectorAll('#video-projects video').length,data.projects.filter(p=>p.type==='video').length);
 const event=new window.Event('contextmenu',{bubbles:true,cancelable:true});
 document.querySelector('#projects img').dispatchEvent(event);assert.equal(event.defaultPrevented,true);
});
