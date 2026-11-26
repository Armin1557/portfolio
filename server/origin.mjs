const BASE='https://armin1557.github.io/portfolio';
export async function githubOrigin(request){
 const url=new URL(request.url);
 if(!['GET','HEAD'].includes(request.method))return new Response('Method not allowed',{status:405});
 if(url.pathname.startsWith('/api/'))return new Response('Not found',{status:404});
 // Never forward visitor cookies, authorization, or a user-selected host to the origin.
 const upstream=new URL(BASE);upstream.pathname=BASE.slice(new URL(BASE).origin.length)+url.pathname;upstream.search=url.search;
 const headers=new Headers();if(url.pathname==='/'||/\.(html|js|css|json)$/.test(url.pathname))headers.set('Cache-Control','no-cache');for(const name of ['Range','If-None-Match','If-Modified-Since','Accept']){const value=request.headers.get(name);if(value)headers.set(name,value);}
 try{
  const response=await fetch(upstream,{method:request.method,headers,redirect:'manual'});
  const result=new Response(response.body,response);result.headers.delete('Set-Cookie');result.headers.set('X-Content-Type-Options','nosniff');result.headers.set('X-Frame-Options','DENY');result.headers.set('Referrer-Policy','strict-origin-when-cross-origin');result.headers.set('X-Portfolio-Origin','GitHub-Pages');
  const location=result.headers.get('Location');if(location){const target=new URL(location,upstream);if(target.origin===upstream.origin&&target.pathname.startsWith('/portfolio/')){target.pathname=target.pathname.slice('/portfolio'.length);result.headers.set('Location',url.origin+target.pathname+target.search);}else return new Response('Origin redirect refused',{status:502});}
  if(url.pathname==='/'||url.pathname.endsWith('.html'))result.headers.set('Cache-Control','no-cache');
  if(/\/(admin\.html|editor\.js|admin-auth\.js|deployment\.json|content\.json)$/.test(url.pathname))result.headers.set('Cache-Control','no-store');
  if(url.pathname==='/admin.html')result.headers.set('Content-Security-Policy',"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' blob: data: https:; media-src 'self' blob: https:; connect-src 'self'; base-uri 'self'; frame-ancestors 'none'; form-action 'self'");
  return result;
 }catch{return new Response('سایت موقتاً در دسترس نیست. کمی بعد دوباره تلاش کن.',{status:502,headers:{'Content-Type':'text/plain; charset=utf-8'}});}
}
