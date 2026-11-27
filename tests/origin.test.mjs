import test from 'node:test';
import assert from 'node:assert/strict';
import {githubOrigin} from '../server/origin.mjs';

test('cache public successes while keeping admin and live content uncached', async () => {
 const original=globalThis.fetch;
 try {
  for (const [path,ttl,browser] of [
   ['/',60,'no-cache'],
   ['/style.css?v='+'a'.repeat(40),86400,'immutable'],
   ['/assets/fonts/Ravi-Regular.5fb9386766.woff2',86400,'immutable'],
   ['/assets/portrait.webp',3600,'max-age=3600'],
   ['/admin.html',0,'no-store'],['/content.json',0,'no-store'],['/deployment.json',0,'no-store']
  ]) {
   globalThis.fetch=async(url,options)=>{
    assert.equal(options.headers.has('Cookie'),false);
    if(ttl){assert.equal(options.cf.cacheTtlByStatus['200'],ttl);assert.equal(options.cf.cacheTtlByStatus['201-599'],-1);}
    else {assert.equal(options.cf,undefined);assert.equal(options.cache,'no-store');}
    return new Response('ok');
   };
   const response=await githubOrigin(new Request('https://forouzanwork.ir'+path,{headers:{Cookie:'session=private'}}));
   assert.ok(response.headers.get('Cache-Control').includes(browser));
  }
 } finally {globalThis.fetch=original;}
});
