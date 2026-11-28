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
 assert.equal(document.querySelectorAll('#projects article').length,content.projects.filter(p=>p.type==='image').length);
 assert.equal(document.querySelectorAll('#video-projects video').length,content.projects.filter(p=>p.type==='video').length);
 const links=[...document.querySelectorAll('#contact-links .social-card')].map(a=>a.getAttribute('href'));
 assert.deepEqual(links,['telegram','whatsapp','linkedin','instagram'].map(k=>content.contact[k]));
 assert.ok(document.querySelector('#collaboration-form').querySelector('button'));
}
test('the entire public script builds every project and all four social links',()=>{
 const {document}=page(content);assertContent(document);
});
test('embedded image previews and a language change keep the full page working',()=>{
 const data=structuredClone(content);data.projects.forEach(p=>{p.previewCover='data:image/webp;base64,UklGRg==';p.displayCover=p.cover;});
 const {document,window}=page(data);assertContent(document);
 assert.match(document.querySelector('#projects img').getAttribute('src'),/^data:image\/webp;base64,/);
 document.querySelector('#language').dispatchEvent(new window.Event('click'));assertContent(document);
 assert.equal(document.documentElement.lang,'en');
});
