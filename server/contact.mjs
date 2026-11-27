const attempts=new Map();
const deliveries=new Map();
const allowedFields={name:120,email:254,phone:80,service:150,channel:2000,budget:200,quantity:80,reference:2000,timeline:200,brief:5000};
const labels={name:'نام',email:'ایمیل',phone:'تلفن',service:'نوع همکاری',channel:'حساب / کانال',budget:'بودجه',quantity:'تعداد آیتم',reference:'نمونهٔ مدنظر',timeline:'زمان‌بندی',brief:'شرح پروژه'};
function settings(env){
 const token=String(env.TELEGRAM_BOT_TOKEN||'').trim(),chat=String(env.TELEGRAM_CHAT_ID||'').trim();
 return {token,chat,tokenStatus:!token?'missing':/^\d+:[A-Za-z0-9_-]+$/.test(token)?'valid':'invalid',chatStatus:!chat?'missing':/^-?\d+$/.test(chat)?'valid':'invalid'};
}
function ready(env){const s=settings(env);return s.tokenStatus==='valid'&&s.chatStatus==='valid';}
function origins(request,env){return new Set([new URL(request.url).origin,'https://armin1557.github.io','https://forouzanwork.ir','https://www.forouzanwork.ir',...(env.CONTACT_ALLOWED_ORIGINS||'').split(',').map(x=>x.trim()).filter(Boolean)]);}
export async function handleContact(request,env){
 const origin=request.headers.get('Origin');const allowed=origins(request,env).has(origin);
 const headers={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Vary':'Origin',...(allowed?{'Access-Control-Allow-Origin':origin}: {})};
 const reply=(data,status=200)=>Response.json(data,{status,headers});
 if(request.method==='OPTIONS')return new Response(null,{status:allowed?204:403,headers:{...headers,'Access-Control-Allow-Methods':'GET, POST, OPTIONS','Access-Control-Allow-Headers':'Content-Type'}});
 if(request.method==='GET'){const s=settings(env);return reply({enabled:ready(env),configuration:{botToken:s.tokenStatus,chatId:s.chatStatus},version:'telegram-v2'});}
 if(request.method!=='POST')return reply({error:'روش درخواست مجاز نیست.'},405);
 if(!allowed)return reply({error:'مبدأ درخواست مجاز نیست.'},403);
 if(!ready(env))return reply({error:'ارسال خودکار هنوز فعال نشده است. از گزینهٔ ایمیل یا دانلود درخواست استفاده کن.'},503);
 if(!request.headers.get('Content-Type')?.startsWith('application/json'))return reply({error:'درخواست معتبر نیست.'},415);
 try{
  let size=0;const parts=[];const reader=request.body?.getReader();if(!reader)return reply({error:'فرم خالی است.'},400);
  while(true){const {value,done}=await reader.read();if(done)break;size+=value.length;if(size>65536){await reader.cancel();return reply({error:'متن درخواست بیش از حد طولانی است.'},413);}parts.push(value);}
  const bytes=new Uint8Array(size);let offset=0;for(const part of parts){bytes.set(part,offset);offset+=part.length;}
  let input;try{input=JSON.parse(new TextDecoder().decode(bytes));}catch{return reply({error:'فرم معتبر نیست.'},400);}
  if(!input||typeof input!=='object'||Array.isArray(input))return reply({error:'فرم معتبر نیست.'},400);
  if(input.website)return reply({error:'درخواست معتبر نیست.'},400);
  const data={};for(const [key,max] of Object.entries(allowedFields)){const value=input[key]??'';if(typeof value!=='string'||value.trim().length>max)return reply({error:'طول یکی از فیلدها بیش از حد مجاز است.'},400);data[key]=value.trim().replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g,'');}
  if(!data.name||!data.service||!data.brief||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email))return reply({error:'نام، ایمیل، نوع همکاری و شرح پروژه را کامل کن.'},400);
  const requestId=typeof input.requestId==='string'&&/^[a-f0-9-]{36}$/.test(input.requestId)?input.requestId:crypto.randomUUID();
  const fingerprint=JSON.stringify(data);
  for(const [key,item]of deliveries)if(item.until<Date.now())deliveries.delete(key);
  const saved=deliveries.get(requestId);
  if(saved){if(saved.fingerprint!==fingerprint)return reply({error:'اطلاعات درخواست تغییر کرده؛ دوباره ارسال کن.'},409);if(saved.result)return reply(saved.result);return reply({error:'ارسال قبلی هنوز در حال بررسی است. چند لحظه بعد دوباره بررسی کن.'},409);}
  const now=Date.now(),ip=request.headers.get('CF-Connecting-IP')||'unknown';
  for(const [key,value]of attempts)if(value.until<now)attempts.delete(key);
  const record=attempts.get(ip)||{count:0,until:now+3600000};if(record.count>=10)return reply({error:'تعداد درخواست‌ها زیاد است. کمی بعد دوباره تلاش کن.'},429);
  if(attempts.size>=2000&&!attempts.has(ip))return reply({error:'لطفاً کمی بعد دوباره تلاش کن.'},429);
  record.count++;attempts.set(ip,record);
  const reference=requestId;
  if(deliveries.size>=2000)return reply({error:'لطفاً کمی بعد تلاش کن.'},429);
  deliveries.set(requestId,{fingerprint,until:Date.now()+3600000});
  const text=['درخواست همکاری جدید',...Object.keys(allowedFields).map(k=>labels[k]+': '+(data[k]||'—')),'شناسه: '+reference].join('\n');
  const long=text.length>3900;
  const method=long?'sendDocument':'sendMessage';
  const makeOptions=()=>{
   if(!long)return {headers:{'Content-Type':'application/json'},body:JSON.stringify({chat_id:settings(env).chat,text,link_preview_options:{is_disabled:true}})};
   const body=new FormData();body.append('chat_id',settings(env).chat);body.append('caption','درخواست همکاری جدید — '+data.name+'\nشناسه: '+reference);body.append('document',new Blob(['\ufeff'+text],{type:'text/plain;charset=utf-8'}),'collaboration-request.txt');return {body};
  };
  let response,result;
  for(let attempt=0;attempt<3;attempt++){
   const controller=new AbortController();const timer=setTimeout(()=>controller.abort(),20000);
   try{response=await fetch('https://api.telegram.org/bot'+settings(env).token+'/'+method,{method:'POST',...makeOptions(),signal:controller.signal,redirect:'manual'});}catch(error){deliveries.delete(requestId);record.count--;throw error;}finally{clearTimeout(timer);}
   try{result=await response.json();}catch{deliveries.delete(requestId);record.count--;return reply({error:'پاسخ سرویس ارسال قابل بررسی نبود. پیش‌نویس را نگه دار و کمی بعد دوباره تلاش کن.'},502);}
   if(response.ok&&result.ok)break;
   const code=result.error_code||response.status;
   const delay=code===429?Number(result.parameters?.retry_after||0)*1000:250*(attempt+1);
   if(attempt<2&&(code>=500||(code===429&&delay>0&&delay<=3000))){await new Promise(resolve=>setTimeout(resolve,delay));continue;}
   deliveries.delete(requestId);record.count--;
   console.error('contact_delivery_failed',{status:response.status,telegramCode:code});
   return reply({error:code===401||code===403||code===400?'سرویس دریافت درخواست در دسترس نیست. متن فرم حفظ شده؛ از ایمیل یا دانلود درخواست استفاده کن.':'ارسال موقتاً انجام نشد؛ متن فرم حفظ شده است. کمی بعد دوباره تلاش کن.',code:'telegram_'+code},502);
  }
  const resultValue={ok:true,reference};deliveries.set(requestId,{fingerprint,result:resultValue,until:Date.now()+3600000});
  return reply(resultValue);
 }catch(error){console.error('contact_delivery_error',{name:error?.name||'Error'});return reply({error:'ارتباط سرور با تلگرام کامل نشد؛ کد پیگیری: '+(error?.name||'Error'),code:'telegram_transport_'+(error?.name||'Error')},502);}
}
