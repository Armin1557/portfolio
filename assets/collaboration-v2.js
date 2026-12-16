(()=>{
 const stage=document.querySelector('#process .stage');
 if(!stage)return;
 const scenes=[...stage.querySelectorAll('.scene')],tabs=[...stage.querySelectorAll('.chapter')];
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 const dir=()=>document.documentElement.dir==='rtl'?-1:1;
 const wrap=(v,n)=>(v%n+n)%n;
 let at=0,active=false,timer=0;
 const period=7600;
 function choose(i){
   at=wrap(i,scenes.length);
   stage.dataset.at=at;
   stage.style.setProperty('--at',at);
   stage.style.setProperty('--angle',[-20,18,-8,26][at]+'deg');
   scenes.forEach((s,j)=>{
     s.classList.toggle('active',j===at);
     s.setAttribute('aria-hidden',j!==at);
     s.style.setProperty('--side',j<at?-1:1);
     tabs[j].setAttribute('aria-pressed',j===at);
   });
 }
 function sync(){
   clearTimeout(timer);
   const moving=active&&!document.hidden&&!reduced.matches;
   stage.classList.toggle('moving',moving);
   if(moving&&!tabs.some(tab=>tab.matches(':focus-visible'))){
     timer=setTimeout(()=>{choose(at+1);sync()},period);
   }
 }
 function manual(i){choose(i);sync()}
 stage.addEventListener('focusin',sync);
 stage.addEventListener('focusout',()=>queueMicrotask(sync));
 tabs.forEach((tab,i)=>tab.addEventListener('click',()=>manual(i)));
 stage.addEventListener('keydown',e=>{
   if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;
   e.preventDefault();
   manual(e.key==='Home'?0:e.key==='End'?tabs.length-1:at+dir()*(e.key==='ArrowRight'?1:-1));
   tabs[at].focus({preventScroll:true});
 });
 document.addEventListener('visibilitychange',sync);
 reduced.addEventListener?.('change',sync);
 choose(0);sync();
 if('IntersectionObserver' in window)new IntersectionObserver(([entry])=>{active=entry.isIntersecting&&entry.intersectionRatio>=.24;sync()},{threshold:[0,.24]}).observe(stage);
 else{active=true;sync()}
 const deck=document.querySelector('.deck'),voices=[...deck.querySelectorAll('.voice')],picks=[...document.querySelectorAll('.mx .pick')];
 let current=0,deckTimer=0,deckVisible=!('IntersectionObserver' in window),hovered=false,dragging=false;
 function deckSync(){
   clearTimeout(deckTimer);
   if(deckVisible&&!document.hidden&&!reduced.matches&&!hovered&&!dragging&&!deck.parentElement.contains(document.activeElement)&&!document.querySelector('.feedback-lightbox[open]')){
     deckTimer=setTimeout(()=>show(current+1,true),6000);
   }
 }
 function show(n,automatic=false){
   deck.setAttribute('aria-live',automatic?'off':'polite');
   current=wrap(n,voices.length);
   voices.forEach((v,i)=>{
     const half=Math.floor(voices.length/2);
     const pos=wrap(i-current+half,voices.length)-half;
     v.style.setProperty('--dx',dir()*pos);
     v.style.setProperty('--scale',pos===0?1:.91);
     v.style.setProperty('--alpha',pos===0?1:Math.abs(pos)===1?.59:0);
     v.style.setProperty('--z',3-Math.abs(pos));
     v.setAttribute('aria-hidden',pos!==0);
     v.tabIndex=pos===0?0:-1;
     picks[i].setAttribute('aria-current',pos===0);
   });
   deckSync();
 }
 const lightbox=document.querySelector('.feedback-lightbox');
 let opener=null;
 function openReview(card){
   if(!lightbox?.showModal)return;
   opener=card;
   const image=card.querySelector('.feedback-image'),full=lightbox.querySelector('.feedback-full');
   full.src=image.src;full.alt=image.alt;
   lightbox.showModal();deckSync();
 }
 lightbox?.querySelector('.feedback-close').addEventListener('click',()=>lightbox.close());
 lightbox?.addEventListener('close',()=>{opener?.focus({preventScroll:true});deckSync()});
 lightbox?.addEventListener('click',e=>{if(e.target===lightbox){const r=lightbox.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)lightbox.close()}});
 voices.forEach(card=>card.addEventListener('keydown',e=>{
   if((e.key==='Enter'||e.key===' ')&&voices.indexOf(card)===current){e.preventDefault();openReview(card)}
 }));
 deck.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse'){hovered=true;deckSync()}});
 deck.addEventListener('pointerleave',()=>{hovered=false;deckSync()});
 deck.parentElement.addEventListener('focusin',deckSync);
 deck.parentElement.addEventListener('focusout',()=>queueMicrotask(deckSync));
 document.addEventListener('visibilitychange',deckSync);
 reduced.addEventListener?.('change',deckSync);
 if('IntersectionObserver' in window)new IntersectionObserver(([entry])=>{deckVisible=entry.isIntersecting;deckSync()},{threshold:.25}).observe(deck);
 deck.setAttribute('aria-live','polite');
 picks.forEach((el,i)=>el.addEventListener('click',()=>show(i)));
 document.querySelector('.pager .prev').addEventListener('click',()=>show(current-1));
 document.querySelector('.pager .next').addEventListener('click',()=>show(current+1));
 document.querySelector('.mx .pager').addEventListener('keydown',e=>{
   if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
     e.preventDefault();show(current+dir()*(e.key==='ArrowLeft'?-1:1));picks[current].focus({preventScroll:true});
   }
 });
 window.addEventListener('resize',()=>show(current));show(0);
 function swipe(el,isDeck){
   let down=null;
   el.addEventListener('pointerdown',e=>{
     if(e.button!==0||!e.isPrimary||e.target.closest('button,a'))return;
     down={x:e.clientX,y:e.clientY,id:e.pointerId,card:e.target.closest('.voice'),image:!!e.target.closest('.feedback-image')};
     if(isDeck){dragging=true;deckSync()}
     el.setPointerCapture(e.pointerId);
   });
   el.addEventListener('pointermove',e=>{
     if(!down||down.id!==e.pointerId||!isDeck)return;
     const dist=e.clientX-down.x;
     if(Math.abs(dist)<5&&!el.classList.contains('dragging'))return;
     el.classList.add('dragging');
     el.style.setProperty('--drag',Math.max(-260,Math.min(260,dist))+'px');
   });
   function finish(e){
     if(!down||down.id!==e.pointerId)return;
     const {x,y,card,image}=down;down=null;
     if(isDeck){dragging=false;deckSync()}
     const dx=e.clientX-x,dy=e.clientY-y;
     el.classList.remove('dragging');el.style.removeProperty('--drag');
     if(e.type!=='pointerup')return;
     if(Math.abs(dx)>36&&Math.abs(dx)>Math.abs(dy)*1.25){
       const step=-Math.sign(dx)*dir();
       if(isDeck)show(current+step);else manual(at+step);
     }else if(card&&Math.abs(dx)<6&&Math.abs(dy)<6){
       if(voices.indexOf(card)===current&&image)openReview(card);
       else show(voices.indexOf(card));
     }
   }
   for(const event of ['pointerup','pointercancel','lostpointercapture'])el.addEventListener(event,finish);
 }
 swipe(stage,false);swipe(deck,true);
 const root=document.querySelector('.reach'),button=root.querySelector('.bubble'),panel=root.querySelector('#mx-panel');
 root.classList.add('ready');
 function open(state){button.setAttribute('aria-expanded',state);panel.toggleAttribute('inert',!state)}
 button.addEventListener('click',()=>open(panel.hasAttribute('inert')));
 document.addEventListener('click',e=>{if(!root.contains(e.target)||e.target.closest('#mx-panel a'))open(false)});
 document.addEventListener('focusin',e=>{if(!root.contains(e.target))open(false)});
 document.addEventListener('keydown',e=>{
   if(e.key==='Escape'&&!panel.hasAttribute('inert')){open(false);button.focus({preventScroll:true})}
 });
})();
