import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFile} from 'node:fs/promises';
const source=await readFile(new URL('../app.js',import.meta.url),'utf8');
const fn=source.slice(source.indexOf('function createImageLoader('),source.indexOf('const loadDisplayImage='));
function setup(){
 const requests=[],timers=new Map();let id=0;
 const load=vm.runInNewContext(fn+';createImageLoader',{
  setTimeout:fn=>{timers.set(++id,fn);return id;},clearTimeout:id=>timers.delete(id)
 })(()=>{const image={removeAttribute(){this.aborted=true;}};requests.push(image);return image;});
 return {load,requests,timers};
}
test('limits downloads, keeps previews on error and timeout, and only upgrades on success',()=>{
 const {load,requests,timers}=setup();const targets=Array.from({length:5},()=>({src:'embedded-preview',isConnected:true}));
 targets.forEach((target,i)=>load(target,'full-'+i));assert.equal(requests.length,2);
 requests[0].onerror();assert.equal(targets[0].src,'embedded-preview');assert.equal(requests.length,3);
 requests[1].onload();assert.equal(targets[1].src,'full-1');assert.equal(requests.length,4);
 [...timers.values()][0]();assert.equal(targets[2].src,'embedded-preview');assert.equal(requests[2].aborted,true);assert.equal(requests.length,5);
 targets[3].isConnected=false;requests[3].onload();assert.equal(targets[3].src,'embedded-preview');
 requests[4].onload();assert.equal(targets[4].src,'full-4');assert.equal(timers.size,0);
});
test('does not start queued downloads for galleries removed by a language change',()=>{
 const {load,requests}=setup();const targets=Array.from({length:3},()=>({src:'preview',isConnected:true}));
 targets.forEach(t=>load(t,'full'));targets[2].isConnected=false;requests[0].onload();assert.equal(requests.length,2);
});
