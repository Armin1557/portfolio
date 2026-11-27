(() => {
 if(['armin1557.github.io','forouzanwork.ir','www.forouzanwork.ir'].includes(location.hostname)){location.replace('https://api.forouzanwork.ir/admin');return;}
 const login=document.querySelector('#login-panel'),form=document.querySelector('#login-form');
 const message=document.querySelector('#login-status'),workspace=document.querySelector('#admin-workspace');
 let loaded=false;
 async function api(path,options={}) {
  let response;
  try { response=await fetch('api/admin/'+path,{credentials:'same-origin',cache:'no-store',...options}); }
  catch { throw new Error('ارتباط با سایت برقرار نشد. اتصال اینترنت را بررسی کن.'); }
  if(!response.headers.get('content-type')?.includes('application/json')) throw new Error('این آدرس فقط نسخهٔ نمایشی سایت را میزبانی می‌کند. ورود مدیریت باید از نسخهٔ Cloudflare انجام شود.');
  const data=await response.json();
  if(!response.ok) { const error=new Error(data.error||'عملیات انجام نشد.'); error.status=response.status; throw error; }
  return data;
 }
 async function enter() {
  const session=await api('session');
  if(!session.publishingConfigured) throw new Error('ورود برقرار است، ولی اتصال انتشار به GitHub هنوز در تنظیمات میزبان کامل نشده است.');
  const published=await api('content');
  window.portfolioAdmin={...published,api};
  workspace.hidden=false;login.hidden=true;form.reset();
  if(!loaded) { const script=document.createElement('script');script.src='editor.js?v='+encodeURIComponent(published.head);document.body.append(script);loaded=true; }
 }
 form.addEventListener('submit',async event=>{
  event.preventDefault(); const button=form.querySelector('button');button.disabled=true;message.textContent='در حال ورود…';
  try { await api('login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({password:form.elements.password.value})}); form.reset();await enter(); }
  catch(error) { message.textContent=error.message; }
  finally { button.disabled=false; }
 });
 document.querySelector('#logout').addEventListener('click',async()=>{
  try { await api('logout',{method:'POST'});location.reload(); } catch(error) { document.querySelector('#status').textContent=error.message; }
 });
 enter().catch(error=>{message.textContent=error.status===401?'رمز مدیریت را وارد کن.':error.message;});
})();
