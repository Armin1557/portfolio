import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFile} from 'node:fs/promises';
import {webcrypto} from 'node:crypto';
import {parseHTML} from 'linkedom';
const source=await readFile(new URL('../app.js',import.meta.url),'utf8');
const html=await readFile(new URL('../index.html',import.meta.url),'utf8');
const content=JSON.parse(await readFile(new URL('../content.json',import.meta.url),'utf8'));
function page({reducedMotion=true,data=content}={}){
 const {window,document}=parseHTML(html);
 let now=0,id=0;const timers=new Map();
 function later(fn,delay){const key=++id;timers.set(key,{at:now+delay,fn});return key;}
 function advance(ms){const end=now+ms;for(;;){const next=[...timers].sort((a,b)=>a[1].at-b[1].at)[0];if(!next||next[1].at>end)break;now=next[1].at;timers.delete(next[0]);next[1].fn();}now=end;}
 const observer=class{observe(){}unobserve(){}};
 window.__portfolioData=structuredClone(data);window.matchMedia=()=>({matches:reducedMotion});
 vm.runInNewContext(source,{window,document,location:new URL('https://forouzanwork.ir/'),URL,URLSearchParams,crypto:webcrypto,localStorage:{getItem(){return null;}},history:{replaceState(){}},ResizeObserver:observer,IntersectionObserver:observer,requestAnimationFrame(){},setTimeout:later,clearTimeout:key=>timers.delete(key),FormData,Blob});
 function media(video){
  video.paused=true;video.ended=false;video.currentTime=0;
  video.play=()=>{video.paused=false;video.ended=false;video.dispatchEvent(new window.Event('play'));};
  video.pause=()=>{video.paused=true;video.dispatchEvent(new window.Event('pause'));};
  return video;
 }
 const emit=(video,event)=>video.dispatchEvent(new window.Event(event));
 const notice=video=>document.getElementById(video.dataset.noticeId);
 return {window,document,advance,media,emit,notice};
}
test('playing another video pauses its predecessor, including videos added by load more',()=>{
 const data=structuredClone(content);
 const extra={...data.projects.find(p=>p.type==='video'),id:'extra-video'};
 data.projects.push(extra);
 const {document,media,advance,notice}=page({data});
 assert.equal(document.querySelectorAll('video').length,7);
 const first=media(document.querySelector('video'));first.play();
 document.querySelector('#more-videos button').click();
 assert.equal(document.querySelectorAll('video').length,data.projects.filter(p=>p.type==='video').length);
 assert.equal(first.paused,false);
 const last=media([...document.querySelectorAll('video')].at(-1));last.play();
 assert.equal(first.paused,true);assert.equal(last.paused,false);
 advance(8000);
 assert.equal(notice(first).hidden,true);assert.equal(notice(last).hidden,false);
});
test('failure to start shows a dismissible accessible hint after eight seconds',()=>{
 const {document,media,advance,notice,emit}=page();const video=media(document.querySelector('video'));
 assert.equal(notice(video).hidden,true);video.play();advance(7999);assert.equal(notice(video).hidden,true);
 // Repeated buffering events must not postpone the notification indefinitely.
 emit(video,'waiting');emit(video,'stalled');advance(1);
 const toast=notice(video);assert.equal(toast.hidden,false);assert.match(toast.textContent,/VPN/);
 assert.equal(document.getElementById('playback-notices').contains(toast),true);
 assert.equal(video.closest('article').contains(toast),false);
 assert.ok(toast.querySelector('.video-notice-icon svg'));
 assert.equal(toast.getAttribute('role'),'status');assert.equal(toast.getAttribute('aria-live'),'polite');
 toast.querySelector('button').click();assert.equal(toast.hidden,true);
 emit(video,'waiting');advance(8000);assert.equal(toast.hidden,true);
});
test('a video that stalls after making progress warns, recovers, and stays quiet when paused or ended',()=>{
 const {document,media,advance,notice,emit}=page();const video=media(document.querySelector('video'));video.play();
 video.currentTime=2;emit(video,'timeupdate');emit(video,'waiting');advance(8000);assert.equal(notice(video).hidden,false);
 video.currentTime=3;emit(video,'timeupdate');assert.equal(notice(video).hidden,true);
 for(let i=4;i<20;i++){advance(1000);video.currentTime=i;emit(video,'timeupdate');assert.equal(notice(video).hidden,true);}
 video.pause();advance(20000);assert.equal(notice(video).hidden,true);
 video.play();video.ended=true;emit(video,'ended');advance(20000);assert.equal(notice(video).hidden,true);
});
test('media errors warn immediately, resuming hides the hint, and language changes pause removed players',()=>{
 const {document,media,notice,emit,advance}=page();const video=media(document.querySelector('video'));video.play();
 emit(video,'error');assert.equal(notice(video).hidden,false);emit(video,'playing');assert.equal(notice(video).hidden,true);
 const oldNotice=notice(video);
 document.querySelector('#language').click();assert.equal(video.paused,true);assert.equal(oldNotice.isConnected,false);advance(20000);
 assert.equal(document.querySelectorAll('#playback-notices .video-notice').length,document.querySelectorAll('video').length);
 const english=media(document.querySelector('video'));english.play();emit(english,'error');
 assert.match(notice(english).textContent,/A pause in the story/);assert.match(notice(english).textContent,/VPN/);
});
test('poster play button reveals controls only on activation and restores the poster affordance after ending',()=>{
 const {document,media,emit}=page();const video=media(document.querySelector('video'));
 const start=video.closest('article').querySelector('.video-start');
 assert.equal(video.controls,false);assert.equal(video.hasAttribute('controls'),false);assert.equal(start.hidden,false);
 start.click();assert.equal(video.paused,false);assert.equal(video.controls,true);assert.equal(start.hidden,true);
 video.pause();assert.equal(video.controls,true);
 video.ended=true;emit(video,'ended');assert.equal(start.hidden,false);assert.equal(video.controls,false);
});
test('a rejected poster play attempt offers retry and a global hint without leaving controls visible',async()=>{
 const {document,media,notice}=page();const video=media(document.querySelector('video'));
 video.play=()=>Promise.reject(new Error('network unavailable'));
 video.closest('article').querySelector('.video-start').click();await Promise.resolve();
 assert.equal(video.controls,false);assert.equal(video.closest('article').querySelector('.video-start').hidden,false);
 assert.equal(notice(video).hidden,false);assert.match(notice(video).textContent,/VPN/);
});
test('animated notifications finish their exit and can reopen safely while leaving',()=>{
 const {document,media,notice,emit,advance}=page({reducedMotion:false});
 const video=media(document.querySelector('video'));video.play();advance(8000);
 const toast=notice(video);assert.equal(toast.hidden,false);assert.equal(toast.classList.contains('is-visible'),true);
 emit(video,'playing');assert.equal(toast.hidden,false);assert.equal(toast.classList.contains('is-leaving'),true);
 advance(179);assert.equal(toast.hidden,false);advance(1);assert.equal(toast.hidden,true);
 emit(video,'error');assert.equal(toast.hidden,false);emit(video,'playing');advance(100);
 emit(video,'error');advance(200);assert.equal(toast.hidden,false);assert.equal(toast.classList.contains('is-visible'),true);
 toast.querySelector('button').click();advance(180);assert.equal(toast.hidden,true);
});
