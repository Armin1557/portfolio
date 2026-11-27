let baseHead=window.portfolioAdmin.head;
const statusLine=document.querySelector('#status');
const projectForm=document.querySelector('#project-form');
const contactForm=document.querySelector('#contact-form');
let state={projects:[],contact:{}};
let editingId=null;
let db;
const urls=[];const blobURLs=new WeakMap();
let editorReady=false;document.querySelector('#publish').disabled=true;
for(const id of ['publish','preview'])document.querySelector('#publish-actions').append(document.getElementById(id));
document.querySelector('#publish').textContent='ذخیره و انتشار همهٔ تغییرات';
function status(message){statusLine.textContent=message;}
const dbReady=new Promise((resolve,reject)=>{const request=indexedDB.open('morteza-portfolio',1);request.onupgradeneeded=()=>request.result.createObjectStore('draft');request.onsuccess=()=>{db=request.result;resolve();};request.onerror=()=>reject(request.error);});
async function persist(){state.baseHead=baseHead;await dbReady;await new Promise((resolve,reject)=>{const tx=db.transaction('draft','readwrite');tx.objectStore('draft').put(state,'site');tx.oncomplete=()=>{document.querySelector('#saved-at').textContent='آخرین ذخیرهٔ پیش‌نویس: '+new Date().toLocaleTimeString('fa-IR',{hour:'2-digit',minute:'2-digit'});resolve();};tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error);});}
async function readState(){await dbReady;return new Promise((resolve,reject)=>{const request=db.transaction('draft').objectStore('draft').get('site');request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error);});}
function mediaUrl(value){if(value instanceof Blob){if(blobURLs.has(value))return blobURLs.get(value);const url=URL.createObjectURL(value);urls.push(url);blobURLs.set(value,url);return url;}return value||'';}
function makePublic(preview=false){return {contact:state.contact,projects:state.projects.map(p=>{
 const cover=preview?mediaUrl(p.coverBlob||p.cover):p.coverBlob?`assets/projects/${p.id}-cover.${extension(p.coverBlob)}`:p.cover;
 const media=preview?mediaUrl(p.mediaBlob||p.media):p.mediaBlob?`assets/projects/${p.id}-media.${extension(p.mediaBlob)}`:p.media;
 return {id:p.id,titleFa:p.titleFa,titleEn:p.titleEn,descriptionFa:p.descriptionFa,descriptionEn:p.descriptionEn,type:p.type,width:p.width,height:p.height,cover,media:media||(p.type==='image'?cover:'')};
})};}
async function coverDimensions(blob) {
 return new Promise((resolve,reject) => {
  const image = new Image();
  const url = URL.createObjectURL(blob);
  image.onload = () => { URL.revokeObjectURL(url); resolve({width:image.naturalWidth,height:image.naturalHeight}); };
  image.onerror = () => { URL.revokeObjectURL(url); reject(new Error('تصویر کاور قابل خواندن نیست.')); };
  image.src = url;
 });
}
function extension(blob){return {'image/jpeg':'jpg','image/png':'png','image/webp':'webp','video/mp4':'mp4','video/webm':'webm'}[blob.type]||'bin';}
function resetForm(){editingId=null;projectForm.reset();document.querySelector('#preview-image').hidden=true;document.querySelector('#cancel-edit').hidden=true;document.querySelector('#form-heading').textContent='افزودن نمونه‌کار';document.querySelector('#selected-media').hidden=true;}
function render(){
 for(const [id,count]of [['count-all',state.projects.length],['count-images',state.projects.filter(p=>p.type==='image').length],['count-videos',state.projects.filter(p=>p.type==='video').length]])document.getElementById(id).textContent=count.toLocaleString('fa-IR');
 document.querySelector('#drafts').replaceChildren();if(!state.projects.length){document.querySelector('#drafts').textContent='هنوز نمونه‌کاری اضافه نکردی.';return;}state.projects.forEach((p,index)=>{const query=document.querySelector('#project-search').value.trim().toLocaleLowerCase(),filter=document.querySelector('#project-filter').value;if((filter!=='all'&&p.type!==filter)||!((p.titleFa||'')+' '+(p.titleEn||'')).toLocaleLowerCase().includes(query))return;const row=document.createElement('div');row.className='draft';const image=document.createElement('img');image.src=mediaUrl(p.coverBlob||p.cover);image.alt='';const title=document.createElement('span');title.textContent=p.titleFa;const badge=document.createElement('small');badge.textContent=p.type==='video'?'ویدئو و موشن':'تصویر';row.append(image,title,badge);const actions=document.createElement('div');actions.className='draft-actions';row.append(actions);for(const [label,action] of [['ویرایش',()=>{resetForm();editingId=p.id;for(const key of ['titleFa','titleEn','descriptionFa','descriptionEn','type'])projectForm.elements[key].value=p[key];projectForm.elements.mediaUrl.value='';const cover=document.querySelector('#preview-image');cover.src=mediaUrl(p.coverBlob||p.cover);cover.hidden=false;document.querySelector('#cancel-edit').hidden=false;document.querySelector('#form-heading').textContent='ویرایش نمونه‌کار';projectForm.scrollIntoView({behavior:'smooth'});}],['بالاتر',async()=>{if(index===0)return;[state.projects[index-1],state.projects[index]]=[state.projects[index],state.projects[index-1]];await persist();render();}],['پایین‌تر',async()=>{if(index===state.projects.length-1)return;[state.projects[index+1],state.projects[index]]=[state.projects[index],state.projects[index+1]];await persist();render();}],['کپی',async()=>{state.projects.splice(index+1,0,{...p,id:crypto.randomUUID(),titleFa:p.titleFa+' (کپی)',titleEn:p.titleEn+' (copy)'});await persist();render();}],['حذف',async()=>{if(!confirm('این نمونه‌کار از پیش‌نویس حذف شود؟'))return;state.projects=state.projects.filter(item=>item.id!==p.id);await persist();render();if(editingId===p.id)resetForm();}]]){const button=document.createElement('button');button.type='button';button.textContent=label;if(label==='بالاتر')button.disabled=index===0;button.addEventListener('click',()=>Promise.resolve(action()).catch(()=>status('ذخیره انجام نشد. فضای مرورگر را بررسی کن.')));if(label==='پایین‌تر')button.disabled=index===state.projects.length-1;actions.append(button);}document.querySelector('#drafts').append(row);});if(!document.querySelector('#drafts').children.length)document.querySelector('#drafts').textContent='نمونه‌کاری با این جست‌وجو پیدا نشد.';}
async function saveProject(event){event?.preventDefault();if(!projectForm.reportValidity())return false;try{const previous=state.projects.find(p=>p.id===editingId);const item=previous?{...previous}:{id:crypto.randomUUID()};const fields=new FormData(projectForm);for(const key of ['titleFa','titleEn','descriptionFa','descriptionEn','type'])item[key]=fields.get(key).trim();const cover=fields.get('coverFile');const media=fields.get('mediaFile');if(cover.size){if(!['image/jpeg','image/png','image/webp'].includes(cover.type))throw new Error('کاور باید JPG، PNG یا WEBP باشد.');if(cover.size>10*1024*1024)throw new Error('کاور باید زیر ۱۰ مگابایت باشد.');item.coverBlob=cover;Object.assign(item,await coverDimensions(cover));}if(!item.coverBlob&&!item.cover)throw new Error('یک تصویر کاور انتخاب کن.');if(item.type==='image'&&cover.size&&previous?.media===previous?.cover){item.media='';delete item.mediaBlob;}if(media.size){if(!['image/jpeg','image/png','image/webp','video/mp4','video/webm'].includes(media.type))throw new Error('فرمت رسانه پشتیبانی نمی‌شود.');if(media.size>24*1024*1024)throw new Error('فایل رسانه باید زیر ۲۴ مگابایت باشد.');if(item.type==='video'&&!media.type.startsWith('video/'))throw new Error('برای نوع ویدئو، فایل ویدئو انتخاب کن.');if(item.type==='image'&&!media.type.startsWith('image/'))throw new Error('برای نوع تصویر، فایل تصویر انتخاب کن.');item.mediaBlob=media;item.media='';}else if(fields.get('mediaUrl').trim()){const url=new URL(fields.get('mediaUrl').trim());if(!['https:','http:'].includes(url.protocol))throw new Error('لینک معتبر وارد کن.');item.media=url.href;delete item.mediaBlob;}
if(item.type==='video'&&!item.mediaBlob&&!item.media)throw new Error('فایل یا لینک مستقیم ویدئو را وارد کن.');if(previous)state.projects[state.projects.findIndex(p=>p.id===editingId)]=item;else state.projects.push(item);await persist();resetForm();render();status('پیش‌نویس ذخیره شد. برای نمایش عمومی دکمهٔ انتشار بالای صفحه را بزن.');return true;}catch(error){status(error.message||'ذخیره انجام نشد.');return false;}}
projectForm.addEventListener('submit',saveProject);
const publishProject=document.createElement('button');publishProject.type='button';publishProject.className='button primary';publishProject.textContent='ذخیرهٔ نمونه‌کار و انتشار';publishProject.addEventListener('click',async()=>{if(!publishing&&editorReady&&await saveProject())document.querySelector('#publish').click();});projectForm.append(publishProject);

contactForm.addEventListener('submit',async event=>{event.preventDefault();try{state.contact=Object.fromEntries(new FormData(contactForm));await persist();status('راه‌های ارتباطی ذخیره شد.');}catch{status('ذخیره انجام نشد.');}});
document.querySelector('#cancel-edit').addEventListener('click',resetForm);
projectForm.elements.coverFile.addEventListener('change',event=>{const file=event.target.files[0];const image=document.querySelector('#preview-image');image.hidden=!file;if(file)image.src=mediaUrl(file);});

async function fetchFile(path){const response=await fetch(path);if(!response.ok)throw new Error('فایل موردنیاز در دسترس نیست: '+path);return new Uint8Array(await response.arrayBuffer());}
const siteFiles=['index.html','style.css','app.js','admin.html','editor.js','admin-auth.js','assets/portrait.webp','assets/logo-light.png','assets/logo-dark.png','assets/shadow-symbol.png','assets/shadow-wordmark.png','assets/fonts/Ravi-Regular.ttf','assets/fonts/Ravi-Medium.ttf','assets/fonts/Ravi-SemiBold.ttf','assets/fonts/Ravi-Bold.ttf','assets/fonts/Ravi-ExtraBold.ttf','assets/tools/aftereffects.svg','assets/tools/chatgpt.svg','assets/tools/claude.svg','assets/tools/figma.svg','assets/tools/gemini.svg','assets/tools/higgsfield.png','assets/tools/illustrator.svg','assets/tools/nanobanana.svg','assets/tools/photoshop.svg','assets/tools/premierepro.svg','assets/social/instagram.svg','assets/social/linkedin.svg','assets/social/telegram.svg','assets/social/whatsapp.svg'];
document.querySelector('#preview').addEventListener('click',()=>{
 let popup;
 const handler=event=>{if(event.origin!==location.origin||event.source!==popup||event.data?.type!=='portfolio-preview-ready')return;popup.postMessage({type:'portfolio-preview',content:makePublic(true)},location.origin);window.removeEventListener('message',handler);};
 window.addEventListener('message',handler);
 popup=window.open(new URL('index.html?preview=1',location.href).href,'_blank');
 if(!popup){window.removeEventListener('message',handler);status('اجازهٔ باز شدن پنجرهٔ پیش‌نمایش را بده.');}
});
// Store-only ZIP writer. Keeps the export independent of external libraries.
function zip(files){const encoder=new TextEncoder();const chunks=[];const directory=[];let offset=0;let centralLength=0;const crcTable=Array.from({length:256},(_,n)=>{for(let i=0;i<8;i++)n=n&1?0xedb88320^(n>>>1):n>>>1;return n>>>0;});function checksum(bytes){let crc=0xffffffff;for(const byte of bytes)crc=crcTable[(crc^byte)&255]^(crc>>>8);return (crc^0xffffffff)>>>0;}function header(size){const bytes=new Uint8Array(size);return [bytes,new DataView(bytes.buffer)];}for(const [path,bytes]of files){const name=encoder.encode(path);const crc=checksum(bytes);const [local,v]=header(30);v.setUint32(0,0x04034b50,true);v.setUint16(4,20,true);v.setUint16(6,0x800,true);v.setUint32(14,crc,true);v.setUint32(18,bytes.length,true);v.setUint32(22,bytes.length,true);v.setUint16(26,name.length,true);chunks.push(local,name,bytes);const [central,c]=header(46);c.setUint32(0,0x02014b50,true);c.setUint16(4,20,true);c.setUint16(6,20,true);c.setUint16(8,0x800,true);c.setUint32(16,crc,true);c.setUint32(20,bytes.length,true);c.setUint32(24,bytes.length,true);c.setUint16(28,name.length,true);c.setUint32(42,offset,true);directory.push(central,name);centralLength+=46+name.length;offset+=30+name.length+bytes.length;}const [end,e]=header(22);e.setUint32(0,0x06054b50,true);e.setUint16(8,files.length,true);e.setUint16(10,files.length,true);e.setUint32(12,centralLength,true);e.setUint32(16,offset,true);return new Blob([...chunks,...directory,end],{type:'application/zip'});}
document.querySelector('#export').addEventListener('click',async event=>{const button=event.currentTarget;button.disabled=true;status('در حال آماده‌سازی خروجی…');try{const files=[];for(const path of siteFiles)files.push([path,await fetchFile(path)]);const encoder=new TextEncoder();files.push(['content.json',encoder.encode(JSON.stringify(makePublic(),null,2))],['.nojekyll',new Uint8Array()]);for(const p of state.projects){if(p.coverBlob)files.push([`assets/projects/${p.id}-cover.${extension(p.coverBlob)}`,new Uint8Array(await p.coverBlob.arrayBuffer())]);if(p.mediaBlob)files.push([`assets/projects/${p.id}-media.${extension(p.mediaBlob)}`,new Uint8Array(await p.mediaBlob.arrayBuffer())]);}for(const project of state.projects){for(const key of ['cover','media']){const path=project[key];if(!project[key+'Blob']&&typeof path==='string'&&/^assets\/projects\/(?:[\p{L}\p{N}_-]+\/)*[\p{L}\p{N}][\p{L}\p{N}_. -]*\.(jpg|png|webp|mp4|webm)$/u.test(path)&&!files.some(entry=>entry[0]===path)){files.push([path,await fetchFile(path)]);}}}if(state.font)files.push(['assets/fonts/Ravi.woff2',new Uint8Array(await state.font.arrayBuffer())]);else{const font=await fetch('assets/fonts/Ravi.woff2');if(font.ok)files.push(['assets/fonts/Ravi.woff2',new Uint8Array(await font.arrayBuffer())]);}if(state.font){const customFace="@font-face{font-family:Ravi;src:url('assets/fonts/Ravi.woff2') format('woff2');font-weight:100 900;font-display:swap}\n";const sheet=files.find(item=>item[0]==='style.css');sheet[1]=encoder.encode(new TextDecoder().decode(sheet[1])+customFace);}const htmlEntry=files.find(f=>f[0]==='index.html');if(htmlEntry){const draft=JSON.stringify(makePublic()).replaceAll('<',String.fromCharCode(92)+'u003c');htmlEntry[1]=encoder.encode(new TextDecoder().decode(htmlEntry[1]).replace(/window\.__portfolioData=.*?;<\/script>/s,()=> 'window.__portfolioData='+draft+';</script>'));}const blob=zip(files);const a=document.createElement('a');const url=URL.createObjectURL(blob);a.href=url;a.download='morteza-portfolio-publish.zip';a.click();setTimeout(()=>URL.revokeObjectURL(url),10000);status('خروجی آماده شد. فایل‌های داخل ZIP را در ریپوی انتشار جایگزین کن.');}catch(error){status('خروجی ساخته نشد. '+error.message);}finally{button.disabled=false;}});
document.querySelector('#import').addEventListener('change',async event=>{const file=event.target.files[0];if(!file)return;try{const data=JSON.parse(await file.text());if(!Array.isArray(data.projects)||!data.contact)throw new Error();for(const p of data.projects){if(typeof p.id!=='string'||!/^[a-zA-Z0-9_-]+$/.test(p.id)||typeof p.titleFa!=='string'||typeof p.titleEn!=='string'||!p.titleFa||!p.titleEn||!['video','image'].includes(p.type))throw new Error();}if(state.projects.length&&!confirm('پیش‌نویس فعلی با اطلاعات فایل جایگزین شود؟'))return;state=data;await persist();fillContacts();render();status('اطلاعات بارگذاری شد. فایل‌های رسانه باید کنار خروجی سایت باشند.');}catch{status('فایل اطلاعات معتبر نیست.');}});
function fillContacts(){for(const key of ['email','phone','telegram','whatsapp','whatsappHandle','linkedin','instagram'])contactForm.elements[key].value=state.contact[key]||'';}
(async()=>{try{const saved=await readState();const published=window.portfolioAdmin.content;if(saved&&saved.baseHead!==window.portfolioAdmin.head){const previous=saved;const tx=db.transaction('draft','readwrite');tx.objectStore('draft').put(previous,'recovered-'+Date.now());const restore=document.createElement('button');restore.type='button';restore.className='button secondary';restore.textContent='بازیابی پیش‌نویس قبلی';restore.onclick=()=>{if(!confirm('اطلاعات قدیمی برای بازبینی بازیابی شود؟ قبل از انتشار فهرست نمونه‌کارها و سوشال‌ها را بررسی کن.'))return;state=previous;baseHead=window.portfolioAdmin.head;fillContacts();render();status('پیش‌نویس قدیمی بازیابی شد؛ هنوز منتشر نشده است.');};document.querySelector('#publish-actions').append(restore);state=published;status('نسخهٔ تازهٔ سایت دریافت شد. پیش‌نویس قدیمی جداگانه در مرورگر نگهداری شد.');}else if(saved){state=saved;baseHead=saved.baseHead||baseHead;state.contact={...published.contact,...saved.contact};if(!state.projects.length&&!state.initializedV4&&published.projects.length)state.projects=published.projects;state.initializedV4=true;if(!state.initializedV5){for(const key of ['telegram','whatsapp','linkedin','instagram']){if(!state.contact[key]&&published.contact[key])state.contact[key]=published.contact[key];}state.initializedV5=true;}status(baseHead===window.portfolioAdmin.head?'پیش‌نویس همین مرورگر بازیابی شد. قبل از انتشار بازبینی کن.':'نسخهٔ GitHub تغییر کرده است. پیش‌نویس را پشتیبان بگیر و نسخهٔ تازه را دریافت کن.');}else state=published;fillContacts();render();editorReady=true;document.querySelector('#publish').disabled=false;}catch{status('ذخیرهٔ مرورگر در دسترس نیست. اجازهٔ ذخیره‌سازی را بررسی کن.');}})();

let publishing=false;
let deploymentTimer;
document.querySelector('#reload-published').addEventListener('click',async()=>{
 if(publishing||!confirm('پیش‌نویس فعلی با آخرین نسخهٔ ثبت‌شده جایگزین شود؟ برای نگهداری پیش‌نویس، ابتدا پشتیبان بگیر.'))return;
 try{const latest=await window.portfolioAdmin.api('content');state=latest.content;baseHead=latest.head;await persist();resetForm();fillContacts();render();status('آخرین نسخهٔ ثبت‌شده دریافت شد.');}catch(error){status(error.message);}
});
function waitForDeployment(commit){
 clearTimeout(deploymentTimer);const started=Date.now();
 const check=async()=>{
  try{const response=await fetch('deployment.json?t='+Date.now(),{cache:'no-store'});if(response.ok){const data=await response.json();if(data.commit===commit){status('انتشار انجام شد. نمونه‌کارها در نسخهٔ عمومی سایت آماده‌اند.');return;}}}catch{}
  if(Date.now()-started>240000){status('تغییرات در GitHub ثبت شده، ولی آماده‌شدن نسخهٔ عمومی هنوز تأیید نشده است. وضعیت استقرار میزبان را بررسی کن.');return;}
  deploymentTimer=setTimeout(check,10000);
 };check();
}
document.querySelector('#publish').addEventListener('click',async()=>{
 if(publishing||!editorReady)return;publishing=true;clearTimeout(contactSaveTimer);
 const draftFields=new FormData(projectForm);
 const hasProjectDraft=editingId||[...draftFields.entries()].some(([key,v])=>key!=='type'&&(typeof v==='string'?v.trim():v.size));
 if(hasProjectDraft&&!await saveProject()){publishing=false;return;}
 if(!contactForm.reportValidity()){publishing=false;return;}
 const contactValues=Object.fromEntries(new FormData(contactForm));
 publishing=true;clearTimeout(deploymentTimer);
 const controls=[...document.querySelectorAll('#admin-workspace button,#admin-workspace input,#admin-workspace select,#admin-workspace textarea')];
 const disabled=controls.map(x=>x.disabled);controls.forEach(x=>x.disabled=true);
 try{

  const current=await window.portfolioAdmin.api('content');if(current.head!==baseHead)throw new Error('نسخهٔ GitHub تغییر کرده است. ابتدا پشتیبان بگیر و نسخهٔ تازه را دریافت کن.');
  state.contact=contactValues;
  const snapshot=makePublic(),assets=[];
  let total=state.projects.reduce((sum,p)=>sum+Number(!!p.coverBlob)+Number(!!p.mediaBlob),0),count=0;
  for(const project of state.projects){for(const kind of ['cover','media']){const file=project[kind+'Blob'];if(!file)continue;status('در حال بارگذاری فایل '+(++count)+' از '+total+'…');const form=new FormData();form.append('path',snapshot.projects.find(p=>p.id===project.id)[kind]);form.append('file',file);const uploaded=await window.portfolioAdmin.api('media',{method:'POST',body:form});assets.push(uploaded.proof);}}
  status('در حال ثبت تغییرات و شروع انتشار…');
  const result=await window.portfolioAdmin.api('publish',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({content:snapshot,baseHead,assets})});
  baseHead=result.head;state={...snapshot,baseHead,initializedV4:true,initializedV5:true};
  try{await persist();}catch{status('تغییرات در GitHub ثبت شد. ذخیرهٔ محلی پیش‌نویس انجام نشد.');}
  render();status(result.message);waitForDeployment(result.head);
 }catch(error){status(error.message||'انتشار انجام نشد. پیش‌نویس حفظ شده است.');}
 finally{controls.forEach((x,i)=>x.disabled=disabled[i]);publishing=false;}
});

for(const event of ['input','change'])document.querySelector('#project-search').addEventListener(event,render);
document.querySelector('#project-filter').addEventListener('change',render);
for(const name of ['coverFile','mediaFile'])projectForm.elements[name].addEventListener('change',()=>{
 const files=[projectForm.elements.coverFile.files[0],projectForm.elements.mediaFile.files[0]].filter(Boolean);const line=document.querySelector('#selected-media');line.hidden=!files.length;line.textContent=files.map(f=>f.name+' — '+(f.size/1024/1024).toFixed(1)+' MB').join(' | ');
});
let contactSaveTimer;
contactForm.addEventListener('input',()=>{if(!editorReady||publishing)return;clearTimeout(contactSaveTimer);contactSaveTimer=setTimeout(async()=>{state.contact=Object.fromEntries(new FormData(contactForm));try{await persist();}catch{status('ذخیرهٔ پیش‌نویس ممکن نشد.');}},600);});
