import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFile} from 'node:fs/promises';
const source=await readFile(new URL('../editor.js',import.meta.url),'utf8');
const fn=source.slice(source.indexOf('function makePublic('),source.indexOf('async function coverDimensions'));
test('a cover-only image publishes a real media path, including a new upload',()=>{
 const state={contact:{telegram:'https://t.me/forouzan100'},projects:[
  {id:'new-image',type:'image',coverBlob:new Blob(['image'],{type:'image/webp'})},
  {id:'saved-image',type:'image',cover:'assets/projects/user-upload/A02.webp'},
  {id:'video',type:'video',cover:'assets/projects/video-cover.webp',media:'assets/projects/video-media.mp4'}
 ]};
 const result=vm.runInNewContext(fn+';makePublic()', {state,extension:()=> 'webp',mediaUrl:x=>x});
 assert.equal(result.projects[0].media,'assets/projects/new-image-cover.webp');
 assert.equal(result.projects[1].media,result.projects[1].cover);
 assert.equal(result.projects[2].media,'assets/projects/video-media.mp4');
 assert.equal(result.contact.telegram,state.contact.telegram);
});
