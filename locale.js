// Resolve only the country code from the existing API edge; no location permission.
(() => {
 const valid=value=>value==='fa'||value==='en';
 const query=new URLSearchParams(location.search).get('lang');
 if(valid(window.__staticLanguage)){
  // Canonical URLs always render their own language. Retain old ?lang= bookmarks.
  const language=valid(query)?query:window.__staticLanguage;
  window.__initialLanguage=language;
  window.__languageReady=Promise.resolve(language);
  return;
 }
 let saved=null;try{saved=localStorage.getItem('mf-language');}catch{}
 const explicit=valid(query)?query:valid(saved)?saved:null;
 window.__initialLanguage=explicit||'fa';
 if(explicit){window.__languageReady=Promise.resolve(explicit);return;}
 window.__languageReady=(async()=>{
  const controller=new AbortController();const timeout=setTimeout(()=>controller.abort(),4500);
  try{
   const response=await fetch('https://api.forouzanwork.ir/cdn-cgi/trace',{credentials:'omit',cache:'no-store',signal:controller.signal});
   if(!response.ok)throw new Error('Country unavailable');
   const country=(await response.text()).match(/^loc=([A-Z]{2})$/m)?.[1];
   if(!country||country==='XX')throw new Error('Unknown country');
   return country==='IR'?'fa':'en';
  }catch{
   // Keep the site usable if the network cannot reach the country endpoint.
   return typeof navigator!=='undefined'&&/^fa(?:-|$)/i.test(navigator.language||'')?'fa':'en';
  }finally{clearTimeout(timeout);}
 })();
})();
