/* Local floating panel geometry. No browsing data or network access. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.XOmniPanelWindow=api;})(globalThis,function(){
  'use strict';
  const KEY='radarPanelLayout',GAP=8;
  const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
  function clean(raw){
    if(!raw||!['x','y','width','height'].every(k=>typeof raw[k]==='number'&&Number.isFinite(raw[k])))return null;
    if(raw.width<100||raw.height<100)return null;
    return Object.fromEntries(['x','y','width','height'].map(k=>[k,Math.round(clamp(raw[k],k==='width'||k==='height'?100:0,20000))]));
  }
  function bounds(view){const width=Math.max(1,view.width-2*GAP),height=Math.max(1,view.height-2*GAP);return {width,height,minWidth:Math.min(280,width),minHeight:Math.min(320,height)};}
  function fit(raw,view){const b=bounds(view),width=clamp(raw.width,b.minWidth,b.width),height=clamp(raw.height,b.minHeight,b.height);return {x:clamp(raw.x,GAP,Math.max(GAP,view.width-width-GAP)),y:clamp(raw.y,GAP,Math.max(GAP,view.height-height-GAP)),width,height};}
  function transform(start,mode,dx,dy,view){
    if(mode==='move')return fit({...start,x:start.x+dx,y:start.y+dy},view);
    const b=bounds(view),right=start.x+start.width,bottom=start.y+start.height;
    let {x,y,width,height}=start;
    if(mode.includes('e'))width=clamp(start.width+dx,b.minWidth,view.width-GAP-x);
    if(mode.includes('s'))height=clamp(start.height+dy,b.minHeight,view.height-GAP-y);
    if(mode.includes('w')){x=clamp(start.x+dx,GAP,right-b.minWidth);width=right-x;}
    if(mode.includes('n')){y=clamp(start.y+dy,GAP,bottom-b.minHeight);height=bottom-y;}
    return fit({x,y,width,height},view);
  }
  function create({host,panel,header,settings,saveExpanded,storage,onChange=()=>{},text}){
    const win=host.ownerDocument.defaultView,doc=host.ownerDocument;
    let layout=null,gesture=null,write=Promise.resolve(),revision=0;
    const viewport=()=>({width:win.innerWidth,height:win.innerHeight});
    const rect=()=>{const r=panel.getBoundingClientRect();return {x:r.left,y:r.top,width:r.width,height:r.height};};
    function paint(r){panel.dataset.customLayout='true';host.style.left=r.x+'px';host.style.top=r.y+'px';host.style.right='auto';host.style.bottom='auto';panel.style.width=r.width+'px';panel.style.height=r.height+'px';panel.style.maxHeight=r.height+'px';onChange();}
    function apply(){
      if(gesture)return;
      if(!layout){panel.dataset.customLayout='false';for(const p of ['left','top','right','bottom'])host.style.removeProperty(p);for(const p of ['width','height','max-height'])panel.style.removeProperty(p);return;}
      const desired=settings().expandedView?{...layout,width:Math.max(420,layout.width),height:viewport().height-2*GAP}:layout;
      paint(fit(desired,viewport()));
    }
    function persist(next){layout=next;revision++;if(storage){write=write.catch(()=>{}).then(()=>storage.local.set({[KEY]:next})).catch(()=>{});} }
    function cancel(){if(!gesture)return;const g=gesture;gesture=null;host.removeAttribute('data-manipulating');try{g.target.releasePointerCapture(g.id);}catch{}apply();if(!layout)onChange();}
    function finish(e){if(!gesture||e.pointerId!==gesture.id)return;const next=rect(),g=gesture;gesture=null;host.removeAttribute('data-manipulating');try{g.target.releasePointerCapture(g.id);}catch{}persist(next);if(settings().expandedView)void saveExpanded(false);apply();}
    function begin(e,mode,target){
      if(e.button!==0||!e.isPrimary||gesture)return;
      if(mode==='move'&&e.composedPath().some(n=>n!==header&&n.matches?.('button,a,input,select,textarea')))return;
      e.preventDefault();gesture={id:e.pointerId,target,mode,start:fit(rect(),viewport()),clientX:e.clientX,clientY:e.clientY};
      target.setPointerCapture(e.pointerId);host.dataset.manipulating=mode;target.focus({preventScroll:true});
    }
    function key(e,mode){
      if(e.target!==e.currentTarget||!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key))return;
      e.preventDefault();e.stopPropagation();const d=e.shiftKey?40:10,dx=e.key==='ArrowLeft'?-d:e.key==='ArrowRight'?d:0,dy=e.key==='ArrowUp'?-d:e.key==='ArrowDown'?d:0;
      const next=transform(fit(rect(),viewport()),mode,dx,dy,viewport());persist(next);if(settings().expandedView)void saveExpanded(false);apply();
    }
    header.tabIndex=0;header.addEventListener('pointerdown',e=>begin(e,'move',header));header.addEventListener('keydown',e=>key(e,'move'));
    header.addEventListener('dblclick',e=>{if(!e.composedPath().some(n=>n!==header&&n.matches?.('button,a,input,select,textarea')))reset();});
    const handles=[];
    for(const edge of ['n','e','s','w','ne','nw','se','sw']){const h=doc.createElement('div');h.className='panel-grip panel-grip-'+edge;h.dataset.edge=edge;h.tabIndex=edge==='se'?0:-1;h.setAttribute('role','button');h.addEventListener('pointerdown',e=>begin(e,edge,h));h.addEventListener('keydown',e=>key(e,edge));panel.append(h);handles.push(h);}
    host.shadowRoot.addEventListener('pointermove',e=>{if(!gesture||gesture.id!==e.pointerId)return;paint(transform(gesture.start,gesture.mode,e.clientX-gesture.clientX,e.clientY-gesture.clientY,viewport()));});
    host.shadowRoot.addEventListener('pointerup',finish);
    host.shadowRoot.addEventListener('pointercancel',cancel);
    host.shadowRoot.addEventListener('lostpointercapture',e=>{if(gesture?.id===e.pointerId)cancel();});
    host.shadowRoot.addEventListener('keydown',e=>{if(e.key==='Escape'&&gesture){e.preventDefault();e.stopImmediatePropagation();cancel();}},true);
    win.addEventListener('blur',cancel);win.addEventListener('resize',()=>{cancel();apply();});
    const startRevision=revision;
    storage?.local.get(KEY).then(r=>{if(revision===startRevision){layout=clean(r[KEY]);apply();}}).catch(()=>{});
    storage?.onChanged.addListener((changes,area)=>{if(area==='local'&&changes[KEY]&&!gesture){layout=clean(changes[KEY].newValue);apply();}});
    function reset(){cancel();persist(null);void saveExpanded(false);apply();onChange();}
    function update(){header.title=text('movePanel');header.setAttribute('aria-label',text('movePanel'));for(const h of handles){h.title=text('resizePanel');h.setAttribute('aria-label',text('resizePanel'));}apply();}
    update();return {update,reset};
  }
  return {clean,fit,transform,create,KEY};
});
