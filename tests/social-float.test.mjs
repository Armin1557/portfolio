import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
import {parseHTML} from 'linkedom';

const markup=await readFile(new URL('../index.html',import.meta.url),'utf8');
const code=await readFile(new URL('../assets/collaboration-v2.js',import.meta.url),'utf8');

for(const withStage of [true,false]){
 test('floating contact works without feedback carousel'+(withStage?'':' or process section'),()=>{
  const {window,document}=parseHTML(markup);
  assert.equal(document.querySelector('.deck'),null);
  if(!withStage)document.querySelector('#process').remove();
  const matchMedia=()=>({matches:true,addEventListener(){}});
  const IntersectionObserver=class{observe(){}};
  window.IntersectionObserver=IntersectionObserver;
  const ctx=vm.createContext({window,document,matchMedia,IntersectionObserver,setTimeout,clearTimeout,queueMicrotask});
  vm.runInContext(code,ctx);
  const root=document.querySelector('#contact-float');
  const button=root.querySelector('.bubble'),panel=root.querySelector('#mx-panel');
  assert.ok(root.classList.contains('ready'));
  assert.equal(button.getAttribute('aria-expanded'),'false');
  button.click();
  assert.equal(button.getAttribute('aria-expanded'),'true');
  assert.equal(panel.hasAttribute('inert'),false);
  assert.equal(root.querySelector('.mx-ig').getAttribute('href'),'https://www.instagram.com/morteza.forouzan/');
  button.click();
  assert.equal(button.getAttribute('aria-expanded'),'false');
  assert.equal(panel.hasAttribute('inert'),true);
 });
}
