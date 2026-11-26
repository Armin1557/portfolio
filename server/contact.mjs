const attempts=new Map();
const allowedFields={name:120,email:254,phone:80,service:150,channel:300,budget:150,quantity:80,reference:300,timeline:150,brief:1800};
const labels={name:'نام',email:'ایمیل',phone:'تلفن',service:'نوع همکاری',channel:'حساب / کانال',budget:'بودجه',quantity:'تعداد آیتم',reference:'نمونهٔ مدنظر',timeline:'زمان‌بندی',brief:'شرح پروژه'};
function settings(env){
 const token=String(env.TELEGRAM_BOT_TOKEN||'').trim(),chat=String(env.TELEGRAM_CHAT_ID||'').trim();
 return {token,chat,tokenStatus:!token?'missing':/^\d+:[A-Za-z0-9_-]+$/.test(token)?'valid':'invalid',chatStatus:!chat?'missing':/^-?\d+$/.test(chat)?'valid':'invalid'};
}
function ready(env){const s=settings(env);return s.tokenStatus==='valid'&&s.chatStatus==='valid';}
function origins(request,env){return new Set([new URL(request.url).origin,'https://armin1557.github.io',...(env.CONTACT_ALLOWED_ORIGINS||'').split(',').map(x=>x.trim()).filter(Boolean)]);}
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
  while(true){const {value,done}=await reader.read();if(done)break;size+=value.length;if(size>16384){await reader.cancel();return reply({error:'متن درخواست بیش از حد طولانی است.'},413);}parts.push(value);}
  const bytes=new Uint8Array(size);let offset=0;for(const part of parts){bytes.set(part,offset);offset+=part.length;}
  let input;try{input=JSON.parse(new TextDecoder().decode(bytes));}catch{return reply({error:'فرم معتبر نیست.'},400);}
  if(!input||typeof input!=='object'||Array.isArray(input))return reply({error:'فرم معتبر نیست.'},400);
  if(input.website)return reply({error:'درخواست معتبر نیست.'},400);
  const data={};for(const [key,max] of Object.entries(allowedFields)){const value=input[key]??'';if(typeof value!=='string'||value.trim().length>max)return reply({error:'طول یکی از فیلدها بیش از حد مجاز است.'},400);data[key]=value.trim().replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g,'');}
  if(!data.name||!data.service||!data.brief||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email))return reply({error:'نام، ایمیل، نوع همکاری و شرح پروژه را کامل کن.'},400);
  const now=Date.now(),ip=request.headers.get('CF-Connecting-IP')||'unknown';
  for(const [key,value]of attempts)if(value.until<now)attempts.delete(key);
  const record=attempts.get(ip)||{count:0,until:now+3600000};if(record.count>=5)return reply({error:'تعداد درخواست‌ها زیاد است. کمی بعد دوباره تلاش کن.'},429);
  if(attempts.size>=2000&&!attempts.has(ip))return reply({error:'لطفاً کمی بعد دوباره تلاش کن.'},429);
  record.count++;attempts.set(ip,record);
  const reference=crypto.randomUUID();
  const text=['درخواست همکاری جدید',...Object.keys(allowedFields).map(k=>labels[k]+': '+(data[k]||'—')),'شناسه: '+reference].join('\n');
  const controller=new AbortController();const timer=setTimeout(()=>controller.abort(),15000);
  let response;try{response=await fetch('https://api.telegram.org/bot'+settings(env).token+'/sendMessage',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({chat_id:settings(env).chat,text,link_preview_options:{is_disabled:true}}),signal:controller.signal,redirect:'manual'});}finally{clearTimeout(timer);}
  const raw=await response.text();let result;try{result=JSON.parse(raw);}catch{return reply({error:'پاسخ غیرمنتظره از سرویس تلگرام؛ کد HTTP '+response.status,code:'telegram_response_'+response.status},502);}
  if(!response.ok||!result.ok){
   const code=result.error_code||response.status;
   console.error('contact_delivery_failed',{status:response.status,telegramCode:code});
   const reason=code===401?'توکن ثبت‌شده در میزبان توسط تلگرام پذیرفته نشد.':code===403?'ربات اجازهٔ ارسال به چت مقصد را ندارد؛ مسدودبودن ربات را بررسی کن.':code===400?'تلگرام مقصد یا مشخصات پیام را نپذیرفت؛ شناسهٔ چت و Start ربات را بررسی کن.':code===429?'محدودیت موقت تلگرام؛ کمی بعد تلاش کن.':'ارسال به تلگرام تأیید نشد.';
   return reply({error:reason,code:'telegram_'+code},502);
  }
  return reply({ok:true,reference});
 }catch(error){console.error('contact_delivery_error',{name:error?.name||'Error'});return reply({error:'ارتباط سرور با تلگرام کامل نشد؛ کد پیگیری: '+(error?.name||'Error'),code:'telegram_transport_'+(error?.name||'Error')},502);}
}
