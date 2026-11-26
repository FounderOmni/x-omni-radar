(async () => {
  'use strict';
  const C = globalThis.XSignalCore;
  const I = globalThis.XSignalI18n;
  const B=globalThis.XSignalBrand,F=globalThis.XSignalDiscovery;
  if (!C || document.getElementById('x-signal-radar-root')) return;
  const CHANNEL = 'x-signal-radar:v1';
  const demo = /\/demo\/index.html$/.test(location.pathname) && (['localhost', '127.0.0.1'].includes(location.hostname) || location.protocol === 'chrome-extension:');
  const privateRoute = () => /^\/(compose|messages|i\/chat|i\/grok|settings|i\/flow|login|logout|account\/access)(\/|$)/.test(location.pathname);
  let settings = {...C.DEFAULTS}, store = new C.RadarStore(), pageIds = new Set(), visibleIds = new Set();
  let host, shadow, panel, list, workspaceList, detail, stats, status, dock, observer, intersection, updateTimer, connector, linkPath, linkDot, linkHint, route = location.pathname + location.search;
  let spotlightUI,identityClient,panelWindow,updateIndicator;
  let readIds=new Set(),updateInfo=null;
  let workspaceState=F.workspace(),workspaceUI,presetsUI,metricHistory={},watchTimer=null;
  const sentObservations=new Map();
  let paused = false, dismissed = false, selectedId = null, busy = false, lastSignature = '';
  let renderedLanguage = null,initialSettingsLoaded=false,initialWorkspaceLoaded=demo,initialPresetRestored=false;
  let view = 'posts', linkedId = null, linkFrame = 0;
  const articles = new Map(), articlePositions = new Map();
  let locateAttempt=0,locateCancel=()=>{};
  let lastDetailSignature='';
  const t = (key, params) => I.t(settings.language, key, params);
  const number = value => C.formatNumber(value, I.resolve(settings.language));
  const windowText=key=>globalThis.XOmniReleaseCopy.text(I.resolve(settings.language),key);
  function copyNode(tag,cls,key){const n=el(tag,cls);n.dataset.releaseUi=key;n.textContent=windowText(key);return n;}
  function copyAttr(node,attr,key){node.setAttribute('data-release-'+attr,key);node.setAttribute(attr,windowText(key));}
  async function loadReadMarks(){if(demo||privateRoute())return;try{const r=await chrome.runtime.sendMessage({type:'reading:get'});if(Array.isArray(r?.ids)){const next=new Set(r.ids);if(JSON.stringify([...next].sort())!==JSON.stringify([...readIds].sort())){readIds=next;render(true);}}}catch{}}
  async function markPostRead(id,read=true){
    try{if(demo){if(read)readIds.add(id);else readIds.delete(id);}else{const r=await chrome.runtime.sendMessage({type:'reading:mark',id,read});if(!Array.isArray(r?.ids))return;readIds=new Set(r.ids);}render(true);}catch{}
  }
  async function clearReadMarks(){try{if(demo)readIds.clear();else{const r=await chrome.runtime.sendMessage({type:'reading:clear'});if(!Array.isArray(r?.ids))return;readIds=new Set(r.ids);}render(true);}catch{}}
  function renderUpdateIndicator(){if(!updateIndicator)return;updateIndicator.hidden=!updateInfo?.pendingVersion&&!updateInfo?.updated;const key=updateInfo?.pendingVersion?'updateReadyPanel':'updatedPanel',version=updateInfo?.pendingVersion||updateInfo?.version||'';updateIndicator.textContent=globalThis.XOmniReleaseCopy.text(I.resolve(settings.language),key,{version});updateIndicator.title=windowText('openUpdateDetails');updateIndicator.setAttribute('aria-label',updateIndicator.title);}
  async function loadUpdateState(){if(demo||privateRoute())return;try{updateInfo=await chrome.runtime.sendMessage({type:'updates:state'});renderUpdateIndicator();}catch{}}
  function restoreInitialPreset(){if(initialSettingsLoaded&&initialWorkspaceLoaded&&!initialPresetRestored){initialPresetRestored=true;const p=[...workspaceState.presets,...F.starterPresets()].find(p=>p.id===settings.activePresetId);if(p)view=p.view;}}
  function restoreMetrics(){for(const p of store.posts.values())if(metricHistory[p.id])p.samples=F.samples([...(metricHistory[p.id].points||[]),...(p.samples||[])]);}
  async function workspaceAction(message){
    if(message.type==='workspace:save'&&store.get(message.post?.id))message={...message,post:store.get(message.post.id)};
    let result;
    if(demo){const s=workspaceState,now=Date.now();
      if(message.type==='workspace:import'){const importResult=F.mergeBackup(s,message.backup);result={state:s,importResult};}
      else if(message.type==='workspace:preset')F.savePreset(s,message.preset);
      else if(message.type==='workspace:remove-preset'){const p=s.presets.find(x=>x.id===message.id);if(p){s.presets=s.presets.filter(x=>x!==p);s.presetTrash=[p,...s.presetTrash].slice(0,5);}}
      else if(message.type==='workspace:restore-preset'){const p=s.presetTrash.find(x=>x.id===message.id);if(p)F.savePreset(s,p);}
      else if(message.type==='workspace:save')F.saveItem(s,message.post,now);
      else if(message.type==='workspace:update'){const item=s.saved.find(x=>x.post.id===message.id);if(item){item.note=message.note.slice(0,1000);item.tags=F.tags(message.tags);}}
      else if(message.type==='workspace:remove'){const item=s.saved.find(x=>x.post.id===message.id);if(item){s.saved=s.saved.filter(x=>x!==item);s.trash.unshift({...item,deletedAt:now});}}
      else if(message.type==='workspace:restore'){const item=s.trash.find(x=>x.post.id===message.id);if(item){s.saved.unshift(item);s.trash=s.trash.filter(x=>x!==item);}}
      else if(message.type==='workspace:rule'){s.rules=[message.rule,...s.rules.filter(r=>r.id!==message.rule.id)];F.batchAlerts(s,[...store.posts.values()]);}
      else if(message.type==='workspace:remove-rule')s.rules=s.rules.filter(r=>r.id!==message.id);
      else if(message.type==='workspace:read-alerts')for(const a of s.alerts)a.read=true;
      else if(message.type==='workspace:clear-alerts')s.alerts=[];
      result??={state:s};
    }else result=await chrome.runtime.sendMessage(message);
    if(result?.error?.startsWith('preset-')||result?.error==='invalid-preset')throw Error(({ 'preset-limit':'最多保存 20 个预设','preset-name':'已有同名预设，请换一个名称','invalid-preset':'请输入有效的预设名称'})[result.error]||'操作失败，请重试');
    if(!result||result.error)throw Error(result?.error==='saved-limit'?'收藏库已满，请先移除部分收藏':result?.error==='rule-limit'?'关注规则已达上限':result?.error==='invalid-backup'?'这不是有效的 X-Omni Radar 收藏备份':'操作失败，请重试');
    workspaceState=F.workspace(result.state);workspaceUI?.reset();render(true);return result;
  }
  function workspaceFailure(error){
    if(!status)return;
    status.textContent=t(error?.message||'操作失败，请重试');
    status.setAttribute('role','alert');
  }
  function observeLoaded(){
    if(demo||watchTimer||dismissed||!settings.enabled||paused||privateRoute())return;
    watchTimer=setTimeout(async()=>{watchTimer=null;if(dismissed||!settings.enabled||paused||privateRoute())return;const batch=[];for(const id of pageIds){const p=store.get(id);if(!p)continue;const sig=JSON.stringify([p.metrics,p.samples?.at(-1),p.text,p.language,p.media]);if(sentObservations.get(id)===sig)continue;batch.push({...p,text:p.text.slice(0,4000)});sentObservations.set(id,sig);if(batch.length>=100)break;}
      if(!batch.length)return;
      try{const result=await chrome.runtime.sendMessage({type:'workspace:observe',posts:batch});if(result?.metricHistory){Object.assign(metricHistory,result.metricHistory);restoreMetrics();}if(result?.state)workspaceState=F.workspace(result.state);render();}catch{for(const p of batch)sentObservations.delete(p.id);}
      if(batch.length===100)observeLoaded();
    },500);
  }
  const metricValue = v => settings.sort === 'observed' ? v.observed : v.average;
  const metricTier = v => C.velocityTier(metricValue(v));
  function translatedAttr(node, attr, key) {node.setAttribute('data-i18n-' + attr, key); node.setAttribute(attr, t(key));}
  const el = (tag, cls, text) => {
    const node = document.createElement(tag); if (cls) node.className = cls; if (text != null) {node.textContent = I.has(text) ? t(text) : text; if (I.has(text)) node.dataset.i18n = text;} return node;
  };
  function button(text, cls, onClick, label, raw = false) {
    const b = el('button', cls, raw ? null : text); if (raw) b.textContent = text; b.type = 'button'; if (label) translatedAttr(b, 'aria-label', label); b.addEventListener('click', onClick); return b;
  }
  function setIcon(node,name){
    if(node.dataset.iconSvg===name)return;node.dataset.iconSvg=name;node.replaceChildren(globalThis.XSignalIcons.create(document,name));
  }
  function iconHint(node){
    const show=()=>{let tip=shadow.querySelector('.icon-tooltip');if(!tip){tip=el('div','icon-tooltip');tip.setAttribute('role','tooltip');tip.id='xs-icon-hint';shadow.append(tip);}tip.textContent=node.title||node.getAttribute('aria-label');const r=node.getBoundingClientRect();tip.style.left=Math.max(8,Math.min(innerWidth-250,r.left-90))+'px';tip.style.top=Math.max(8,r.top-42)+'px';tip.hidden=false;node.setAttribute('aria-describedby',tip.id);};
    const hide=()=>{const tip=shadow.querySelector('.icon-tooltip');if(tip)tip.hidden=true;node.removeAttribute('aria-describedby');};
    node.addEventListener('mouseenter',show);node.addEventListener('focus',show);node.addEventListener('mouseleave',hide);node.addEventListener('blur',hide);
  }
  async function save(patch) {
    const tip=shadow?.querySelector('.icon-tooltip');if(tip)tip.hidden=true;
    settings = C.sanitizeSettings({...settings, ...patch});
    try {if (globalThis.chrome?.storage) await chrome.storage.local.set({settings});} catch {}
    window.postMessage({channel: CHANNEL, type: 'control', enabled: settings.enabled && !dismissed && !privateRoute()}, location.origin);
    if (!settings.enabled) clearData();
    render(true); scan();
  }
  function removeDecorations() {
    linkedId=null;
    for(const node of document.querySelectorAll('[data-xsr-badge]'))node.remove();
    for(const node of document.querySelectorAll('[data-xsr-linked]'))node.removeAttribute('data-xsr-linked');
    updateLink();
  }
  function collapsePanel() {removeDecorations();save({panelOpen:false}).then(()=>dock.focus());}
  function dismissPanel() {
    dismissed=true;selectedId=null;detail.hidden=true;removeDecorations();
    window.postMessage({channel:CHANNEL,type:'control',enabled:false},location.origin);
    render(true);
  }
  function clearData() {
    if(!demo)chrome.runtime.sendMessage({type:'workspace:clear-metrics',ids:[...pageIds]}).catch(()=>{});
    store.clear(); pageIds.clear(); visibleIds.clear(); articles.clear(); articlePositions.clear(); locateAttempt++;locateCancel(); selectedId = null; lastSignature = ''; linkedId = null; updateLink();
    sentObservations.clear();metricHistory={};
    window.postMessage({channel: CHANNEL, type: 'clear'}, location.origin);
    for (const article of document.querySelectorAll('article[data-testid="tweet"]')) article.querySelector('[data-xsr-badge]')?.remove();
    detail?.replaceChildren(); if (detail) detail.hidden = true;
  }
  window.addEventListener('message', event => {
    if (event.source !== window || event.origin !== location.origin || event.data?.channel !== CHANNEL || event.data.type !== 'posts' || !settings.enabled || dismissed || privateRoute()) return;
    const incoming = event.data.posts;
    if (!Array.isArray(incoming) || incoming.length > 500) return;
    for (const raw of incoming) {try {store.upsert(raw);} catch {}}
    restoreMetrics();
    schedule();
  });
  const storage = globalThis.chrome?.storage;
  globalThis.chrome?.runtime?.onMessage?.addListener((message,sender,respond) => {
    if(sender.id===chrome.runtime.id&&message.type==='reading:changed'&&Array.isArray(message.ids)&&message.ids.length<=2000){if(!privateRoute()){readIds=new Set(message.ids.filter(id=>typeof id==='string'&&/^\d{1,25}$/.test(id)));render(true);}respond({synced:true});return false;}
    if(sender.id===chrome.runtime.id&&message.type==='ui:show') {
      if(privateRoute()){respond({shown:false});return;}
      dismissed=false;save({enabled:true,panelOpen:true}).then(()=>respond({shown:true}));return true;
    }
  });
  if (storage) {
    if(!demo)void loadReadMarks();
    if(!demo)chrome.runtime.sendMessage({type:'workspace:get'}).then(result=>{if(result?.state)workspaceState=F.workspace(result.state);initialWorkspaceLoaded=true;restoreInitialPreset();metricHistory=result?.metricHistory||{};restoreMetrics();render(true);}).catch(()=>{});
    storage.local.get('settings').then(result => {
      settings = C.sanitizeSettings(result.settings);initialSettingsLoaded=true;restoreInitialPreset();
      window.postMessage({channel: CHANNEL, type: 'control', enabled: settings.enabled && !dismissed && !privateRoute()}, location.origin);
      if (!settings.enabled) clearData();
      render(true); scan();
    }).catch(() => {});
    storage.onChanged.addListener((changes, area) => {
      if(area==='session'&&changes.radarReadPosts){readIds=new Set(Object.keys(changes.radarReadPosts.newValue||{}).filter(id=>/^\d{1,25}$/.test(id)));render(true);}
      if(area==='local'&&changes.radarUpdateState)void loadUpdateState();
      if(area==='local'&&changes.radarWorkspace&&!demo){const previous=JSON.stringify(workspaceState.rules);workspaceState=F.workspace(changes.radarWorkspace.newValue);if(previous!==JSON.stringify(workspaceState.rules)){sentObservations.clear();observeLoaded();}workspaceUI?.reset();render();}
      if (area === 'local' && changes.settings) {
        const before=C.sanitizeSettings(changes.settings.oldValue);
        if(changes.settings.newValue?.panelOpen&&!before.panelOpen || changes.settings.newValue?.enabled&&!before.enabled)dismissed=false;
        settings = C.sanitizeSettings(changes.settings.newValue);
        window.postMessage({channel: CHANNEL, type: 'control', enabled: settings.enabled && !dismissed && !privateRoute()}, location.origin);
        if (!settings.enabled) clearData();
        render(true); scan();
      }
    });
  }
  function schedule() {
    if (updateTimer || paused) return;
    updateTimer = setTimeout(() => {updateTimer = null; scan(); render();}, 350);
  }
  function readArticle(article) {
    // A permalink enclosing the main timestamp avoids confusing quote-tweet metrics.
    const times = [...article.querySelectorAll('a[href*="/status/"] time')];
    const time = times.find(t => !t.closest('[data-testid="quoteTweet"]'));
    const link = time?.closest('a');
    const match = link?.getAttribute('href')?.match(/^\/(\w+)\/status\/(\d+)/);
    if (!match) return null;
    const [, handle, id] = match;
    const text = article.querySelector('[data-testid="tweetText"]')?.textContent || '';
    const metric = (selector, full = false) => {
      const node = article.querySelector(selector);
      if (!node) return null;
      const label = node.getAttribute('aria-label') || '';
      return C.parseCount(full && /\d/.test(label) ? label : node.textContent) ?? C.parseCount(label);
    };
    const userName = article.querySelector('[data-testid="User-Name"]');
    const name = userName?.querySelector('span')?.textContent || handle;
    const known=store.get(id)?.kind,kind=known&&known!=='unknown'?{}:F.domType(article,location.href);
    const textNode=article.querySelector('[data-testid="tweetText"]'),viewNode=article.querySelector(`a[href*="/status/${id}/analytics"]`),viewLabel=viewNode?.getAttribute('aria-label')||'',exactViews=F.exactCount(/\d/.test(viewLabel)?viewLabel:viewNode?.textContent||'');
    const own=selector=>[...article.querySelectorAll(selector)].some(n=>!n.closest('[data-testid="quoteTweet"]'));
    const links=[...(textNode?.querySelectorAll('a[href]')||[])].some(a=>/^https?:\/\//.test(a.getAttribute('href')||''));
    return {id, text, ...kind, createdAt: Date.parse(time.dateTime),language:textNode?.getAttribute('lang'),media:{image:own('[data-testid="tweetPhoto"]'),video:own('video,[data-testid="videoPlayer"]'),link:links||own('[data-testid="card.wrapper"]')},viewsExact:exactViews!=null,author: {id: store.get(id)?.author.id || handle, handle, name},
      metrics: {views: metric(`a[href*="/status/${id}/analytics"]`, true), likes: metric('[data-testid="like"], [data-testid="unlike"]', true),
        reposts: metric('[data-testid="retweet"], [data-testid="unretweet"]', true), replies: metric('[data-testid="reply"]', true)}, source: 'dom'};
  }
  function scan() {
    if (!host || busy || paused || dismissed || !settings.enabled || privateRoute()) return;
    busy = true;
    try {
      for (const [id, article] of articles) if (!article.isConnected) {articles.delete(id); visibleIds.delete(id); intersection?.unobserve(article);}
      for (const article of document.querySelectorAll('article[data-testid="tweet"]')) {
        const raw = readArticle(article);
        if (!raw) continue;
        // React recycles article elements as the user scrolls.
        for (const [id, old] of articles) if (old === article && id !== raw.id) {articles.delete(id); visibleIds.delete(id);}
        const post = store.upsert(raw);
        if (!post) continue;
        pageIds.add(post.id); articles.set(post.id, article); article.dataset.xsrId = post.id;
        const rect=article.getBoundingClientRect();if(rect.height>0)articlePositions.set(post.id,Math.max(0,rect.top+window.scrollY));
        intersection?.observe(article);
        if (!intersection) visibleIds.add(post.id);
      }
      for (const id of pageIds) if (!store.get(id)) {pageIds.delete(id);articlePositions.delete(id);}
      identityClient?.scan();restoreMetrics();observeLoaded();
      updateBadges();
    } finally {busy = false;}
  }
  function updateBadges() {
    if(!settings.badges||!settings.enabled||!settings.panelOpen||dismissed){for(const node of document.querySelectorAll('[data-xsr-badge]'))node.remove();return;}
    for (const [id, article] of articles) {
      let badge = article.querySelector('[data-xsr-badge]');
      if (!settings.badges || !settings.enabled || !settings.panelOpen || dismissed) {badge?.remove(); continue;}
      const post = store.get(id); if (!post) continue;
      const viral = C.viralMetrics(post, Date.now(), settings);
      // Keep the indicator in the author's header, before X's own menu.
      // Find the shared header structurally: X's generated class names change.
      const own = selector => [...article.querySelectorAll(selector)].find(node => !node.closest('[data-testid="quoteTweet"]'));
      const name = own('[data-testid="User-Name"]');
      let menu = own('[data-testid="caret"]');
      while (menu?.parentElement && menu.parentElement !== article && !menu.parentElement.contains(name)) menu = menu.parentElement;
      const header = menu?.parentElement;
      if (!name || !header || header === article || !header.contains(name)) {badge?.remove(); continue;}
      if (!badge) {
        badge = document.createElement('button'); badge.type = 'button'; badge.dataset.xsrBadge = 'true';
        Object.assign(badge.style, {display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flex: '0 0 auto', alignSelf: 'center', margin: '0 6px 0 auto', padding: '3px 6px', borderRadius: '6px', border: '1px solid #3b6e582b', font: '10px system-ui', lineHeight: '14px', whiteSpace: 'nowrap', cursor: 'pointer', maxWidth: '110px'});
        badge.addEventListener('click', e => {e.preventDefault(); e.stopPropagation(); const current = article.dataset.xsrId; if (current) {save({panelOpen: true}); openDetail(current);}});
      }
      if (badge.parentElement !== header || badge.nextElementSibling !== menu) header.insertBefore(badge, menu);
      const value=metricValue(viral),tier=C.velocityTier(value),tierName=t('velocity'+(tier==='unknown'?'Pending':tier[0].toUpperCase()+tier.slice(1)));
      const palettes=settings.theme==='light'?{normal:['#edf1ed','#476254'],trending:['#eaf3fd','#1761a0'],viral:['#fff0e4','#a74512'],unknown:['#edf1ed','#60716d']}:{normal:['#29372f','#c0d1c5'],trending:['#233c50','#9acaff'],viral:['#4b3425','#ffbc8a'],unknown:['#29372f','#b4c0b7']};
      [badge.style.background,badge.style.color]=palettes[tier];badge.dataset.velocityTier=tier;
      const label=value==null?'—':C.formatRate(value)+'/h';
      if(badge.dataset.label!==label||badge.dataset.iconTier!==tier){badge.dataset.label=label;badge.dataset.iconTier=tier;const mark=document.createElement('span'),text=document.createElement('span');if(tier!=='unknown'){setIcon(mark,tier);const svg=mark.querySelector('svg');svg.style.width='12px';svg.style.height='12px';svg.style.verticalAlign='-2px';mark.style.marginRight='4px';}text.textContent=label;badge.replaceChildren(mark,text);}
      badge.title=tierName+' · '+label+' · '+t('点击查看增速趋势与收藏');
      badge.setAttribute('aria-label',badge.title);
    }
  }
  function makeSelect(label, values, key) {
    const wrap = el('label', 'select-wrap'); wrap.append(el('span', 'sr-only', label));
    const select = el('select'); translatedAttr(select, 'aria-label', label);
    for (const [value, text] of values) {const o = el('option', '', text); o.value = value; select.append(o);}
    select.value = settings[key]; select.dataset.setting = key;
    select.addEventListener('change', () => save({[key]: key === 'maxAgeHours' ? Number(select.value) : select.value}));
    wrap.append(select); return wrap;
  }
  function init() {
    if (!document.body) return;
    host = el('div'); host.id = 'x-signal-radar-root';
    if (demo) host.dataset.demo = 'true';
    // Inline UI is isolated from X's stylesheet; content never becomes HTML.
    shadow = host.attachShadow({mode: 'open'});
    const style = el('style'); style.textContent = STYLES; shadow.append(style);
    panel = el('aside', 'radar'); translatedAttr(panel, 'aria-label', 'X-Omni Radar 热榜与灵感');
    const header = el('header', 'header');
    const brand = el('div', 'brand'),logo=el('img','brand-logo');logo.src=B.logo;logo.alt='';const wordmark=el('div','wordmark'),credit=el('span','');credit.append('by ');const parentLink=el('a','parent-brand-link','FounderOmni');parentLink.href=globalThis.XOmniReferral.url('/');parentLink.target='_blank';parentLink.rel='noopener noreferrer';credit.append(parentLink);wordmark.append(el('strong','','X-Omni Radar'),credit);brand.append(logo,wordmark);
    const actions = el('div', 'actions');
    const language = makeSelect('语言', I.languageOptions(), 'language'); language.classList.add('language-picker'); translatedAttr(language.querySelector('select'),'title','跟随浏览器（未支持时英文）'); const languageArrow=el('span','language-select-arrow'); languageArrow.setAttribute('aria-hidden','true');setIcon(languageArrow,'chevron');language.append(languageArrow);
    actions.append(button('','icon-btn theme-toggle',()=>save({theme:settings.theme==='dark'?'light':'dark'}),'切换为浅色主题'),button('','icon-btn resize',()=>save({expandedView:!settings.expandedView}),'放大面板'),button('', 'icon-btn minimize', collapsePanel, '收起雷达'),button('','icon-btn close-panel',dismissPanel,'关闭本页雷达'));
    for(const [node,name]of [[actions.children[0],'moon'],[actions.children[1],'expand'],[actions.children[2],'collapse'],[actions.children[3],'close']]){setIcon(node,name);translatedAttr(node,'title',node.getAttribute('data-i18n-aria-label'));}
    header.append(brand, actions);
    const hero = el('div', 'hero');
    const live = el('div', 'eyebrow'); live.append(el('span', 'live-dot'), el('span', '', demo ? 'DEMO / 演示数据' : 'LIVE / 本地分析'));
    hero.append(live);
    stats = el('div', 'stats'); hero.append(stats);
    const modes = el('div', 'modes');
    for (const [value, label,glyph] of [['posts','帖子热榜','↗'],['opportunities','参与机会','💬'],['library','灵感收藏库','☆'],['watch','关注清单','🔔']]) {
      const b = button(glyph, 'mode', () => {view = value; detail.hidden = true; selectedId = null; linkedId = null; render(true);},label,true);translatedAttr(b,'title',label);b.replaceChildren(el('span','mode-icon',glyph),el('span','mode-label',({posts:'热榜',opportunities:'机会',library:'收藏',watch:'提醒'})[value]));b.dataset.view = value; modes.append(b);
    }
    const tabs = el('div', 'tabs scope-tabs');
    for (const [value,label] of [['page','本页浏览过'],['viewport','屏幕内可见']]) {
      const b=button(label,'tab',()=>save({scope:value}));b.dataset.scope=value;tabs.append(b);
    }
    const filters=el('div','filters filter-sections');
    const section=(title,cls='')=>{const n=el('section','filter-section '+cls);n.append(el('h3','',title));filters.append(n);return n;};
    const scopeSection=section('范围与排序');scopeSection.append(tabs,el('p','scope-help source-note'));
    const selection=(label,values,key)=>{const n=makeSelect(label,values,key);n.prepend(el('span','field-label',label));return n;};
    const sortRow=el('div','filter-grid');sortRow.append(selection('排序指标',[['average','平均速度 · 浏览/h'],['observed','近期增速 · 浏览/h']],'sort'),selection('发布时间',[[.5,'30 分钟'],[1,'1 小时'],[2,'2 小时'],[6,'6 小时'],[24,'24 小时'],[48,'48 小时'],[168,'7 天'],[0,'全部时间']],'maxAgeHours'));scopeSection.append(sortRow);
    const metricHelp=el('p','metric-help');scopeSection.append(metricHelp);
    const words=section('关键词');
    for(const [key,label]of [['includeKeywords','包含任一关键词'],['excludeKeywords','排除任一关键词']]){
      const wrap=el('div','keyword-field'),input=el('input','workspace-input keyword-draft'),chips=el('div','keyword-chips');chips.dataset.keywordChips=key;
      input.type='text';input.maxLength=256;input.dataset.setting=key;input.dataset.keywordDraft='true';translatedAttr(input,'aria-label',label);input.placeholder=t('输入词或短语，再按 Enter');input.dataset.i18nPlaceholder='输入词或短语，再按 Enter';
      const commit=()=>{if(!input.value.trim())return;const next=[...F.keywordParts(settings[key]),...F.keywordParts(input.value)];input.value='';save({[key]:F.keywordParts(next.join(';')).join('; ')});};
      input.addEventListener('keydown',e=>{if(!e.isComposing&&['Enter',',','，',';','；'].includes(e.key)){e.preventDefault();commit();}});
      input.addEventListener('input',e=>{if(!e.isComposing&&/[,，;；\n]/.test(input.value))commit();});input.addEventListener('blur',commit);
      wrap.append(el('span','field-label',label),chips,input);words.append(wrap);
    }
    words.append(el('p','source-note','逗号、分号或回车添加；空格保留词组。每组最多 10 个。包含任一即可，排除词优先。'));
    const mediaSection=section('语言与媒体'),mediaGrid=el('div','filter-grid');mediaGrid.append(selection('帖子语言',[['any','全部语言'],['en','英语'],['zh','中文'],['other','其他已知语言']],'contentLanguage'),selection('媒体类型',[['any','全部类型'],['image','含图片'],['video','含视频'],['link','含链接'],['text','纯文字']],'contentType'));mediaSection.append(mediaGrid);
    const discovery=el('section','filter-section discovery-options');discovery.append(copyNode('h3','','discoveryFilters'));const discoveryGrid=el('div','filter-grid');
    for(const [key,label,max,step]of [['followerMin','followersMin',1e12,1],['followerMax','followersMax',1e12,1],['minViewsPerFollower','viewsFollowerRatio',1e6,.1],['minRate','rateFloor',1e9,1]]){const wrap=el('label','workspace-field'),input=el('input','workspace-input');input.type='number';input.min='0';input.max=String(max);input.step=String(step);input.dataset.setting=key;copyAttr(input,'aria-label',label);input.addEventListener('change',()=>{if(input.reportValidity())save({[key]:Number(input.value)});});wrap.append(copyNode('span','',label),input);discoveryGrid.append(wrap);}
    const authorWrap=el('label','workspace-field'),authorSelect=el('select','workspace-input');authorSelect.dataset.setting='maxPerAuthor';copyAttr(authorSelect,'aria-label','perAuthorLimit');for(const [value,key]of [[0,'noLimit'],[1,'onePost'],[2,'twoPosts'],[3,'threePosts'],[5,'fivePosts']]){const o=copyNode('option','',key);o.value=String(value);authorSelect.append(o);}authorSelect.addEventListener('change',()=>save({maxPerAuthor:Number(authorSelect.value)}));authorWrap.append(copyNode('span','','perAuthorLimit'),authorSelect);discoveryGrid.append(authorWrap);discovery.append(discoveryGrid,copyNode('p','source-note','filterDataHint'),copyNode('p','source-note','ratioHelp'));const readToggle=el('label','read-toggle'),readCheck=el('input');readCheck.type='checkbox';readCheck.dataset.setting='hideRead';copyAttr(readCheck,'aria-label','hideRead');readCheck.addEventListener('change',()=>save({hideRead:readCheck.checked}));readToggle.append(readCheck,copyNode('span','','hideRead'));const clearRead=button('','small-btn clear-read',clearReadMarks);clearRead.dataset.releaseUi='clearRead';copyAttr(clearRead,'aria-label','clearRead');discovery.append(readToggle,copyNode('p','source-note','readHelp'),clearRead);filters.insertBefore(discovery,words);
    const opportunities=section('回复机会条件','opportunity-options');opportunities.append(el('p','source-note','筛选较新的、回复较少的讨论；不是回复效果预测。缺少浏览量或回复数时不入选。'));
    for(const [key,label,min,max]of [['opportunityHours','最近多少小时',.5,24],['opportunityReplies','最多几条回复',0,1000],['opportunityRate','最低浏览速度 / h',0,100000000]]){const wrap=el('label','workspace-field'),input=el('input','workspace-input');input.type='number';input.min=String(min);input.max=String(max);input.step=key==='opportunityHours'?'.5':'1';input.dataset.setting=key;translatedAttr(input,'aria-label',label);input.addEventListener('change',()=>save({[key]:Number(input.value)}));wrap.append(el('span','',label),input);opportunities.append(wrap);}opportunities.append(selection('机会速度指标',[['average','平均速度 · 浏览/h'],['observed','近期增速 · 浏览/h']],'opportunityMetric'));
    const presetFeedback=el('section','preset-feedback');presetFeedback.hidden=true;filters.prepend(presetFeedback);
    const listHeader = el('div', 'list-heading'); listHeader.append(el('span', 'rank-count', 'RANK / 全部已加载'), el('span', 'metric-heading', '发布以来平均每小时浏览'));
    const options=el('details','panel-options'),summary=el('summary');const chevron=el('span','filter-chevron');setIcon(chevron,'chevron');summary.append(el('span','filter-summary-label','筛选'),el('span','filter-count'),chevron);options.append(summary,filters);
    list = el('div', 'rank-list'); translatedAttr(list, 'aria-label', '帖子热度排行');
    workspaceList=el('div','workspace-view');workspaceList.hidden=true;
    detail = el('section', 'detail'); detail.hidden = true; translatedAttr(detail, 'aria-label', '帖子增速详情');
    const footer = el('footer', 'footer'); status = el('span', '', '等待帖子…');
    const controls = el('div', 'actions'); controls.append(button('', 'icon-btn pause', () => {
      paused = !paused; const p = shadow.querySelector('.pause'); setIcon(p,paused?'play':'pause'); translatedAttr(p, 'aria-label', paused ? '继续刷新' : '暂停界面刷新');
      if (!paused) {scan(); render(true);} else status.textContent = t('已暂停界面刷新');
    }, '暂停界面刷新'), button('', 'icon-btn', () => {clearData(); scan(); render(true);}, '清除本页观测记录'));
    setIcon(controls.children[0],'pause');setIcon(controls.children[1],'refresh');
    const reading=el('details','reading-options');reading.append(el('summary','','阅读设置'));const optionActions=el('div','option-actions');optionActions.append(language,button('指标说明','method-button',showMethod,'查看指标说明'),controls);
    const resetWindow=button('','method-button reset-window',()=>panelWindow?.reset());optionActions.append(resetWindow);reading.append(optionActions);options.append(reading);
    options.append(button('重置所有筛选','method-button reset-filters',()=>{for(const n of shadow.querySelectorAll('.keyword-draft'))n.value='';save({includeKeywords:'',excludeKeywords:'',contentLanguage:'any',contentType:'any',maxAgeHours:48,scope:'page',sort:'average',opportunityHours:2,opportunityReplies:20,opportunityRate:100,opportunityMetric:'average',followerMin:0,followerMax:0,minViewsPerFollower:0,minRate:0,maxPerAuthor:0,hideRead:false,activePresetId:''});}));
    updateIndicator=button('','update-indicator',()=>{if(!demo)void chrome.runtime.sendMessage({type:'updates:open'}).catch(()=>{});});updateIndicator.hidden=true;footer.append(status,updateIndicator);
    presetsUI=globalThis.XSignalPresetsUI.create({el,button,icon:setIcon,t,state:()=>workspaceState,settings:()=>settings,currentView:()=>view,action:workspaceAction,saveSettings:save,openFilters:()=>{options.open=true;},apply:async p=>{for(const n of shadow.querySelectorAll('.keyword-draft'))n.value='';view=p.view;selectedId=null;detail.hidden=true;await save({...p.filters,activePresetId:p.id});}});options.insertBefore(presetsUI.editor,filters);
    const spotlight=el('section','spotlight-strip');spotlight.hidden=true;
    panel.append(header,spotlight, hero, modes,presetsUI.bar, options, listHeader, list,workspaceList, detail, footer);
    workspaceUI=globalThis.XSignalWorkspaceUI.create({el,button,t,number,state:()=>workspaceState,settings:()=>settings,action:workspaceAction,refresh:()=>render(true),navigate:(id,p)=>openPostPage(id,p),saveSettings:save});
    dock = button('', 'dock', () => save({panelOpen: true}), '展开 X-Omni Radar');const dockLogo=el('img','dock-logo');dockLogo.src=B.logo;dockLogo.alt='';dock.append(dockLogo);
    const svg = name => document.createElementNS('http://www.w3.org/2000/svg', name);
    connector = svg('svg'); connector.classList.add('connector'); connector.setAttribute('aria-hidden', 'true');
    linkPath = svg('path'); linkDot = svg('circle'); linkDot.setAttribute('r', '4'); connector.append(linkPath, linkDot);
    linkHint = el('div', 'link-hint'); linkHint.hidden = true;
    shadow.append(connector, linkHint, panel, dock); document.body.append(host);
    panelWindow=globalThis.XOmniPanelWindow?.create({host,panel,header,settings:()=>settings,saveExpanded:value=>save({expandedView:value}),storage:demo?null:storage,onChange:scheduleLink,text:windowText});
    resetWindow.hidden=!panelWindow;
    if(!demo&&globalThis.XOmniIdentityClient)identityClient=globalThis.XOmniIdentityClient.create({chrome,enabled:()=>initialSettingsLoaded&&settings.enabled&&!privateRoute()});
    if(!demo&&globalThis.XOmniSpotlightUI)spotlightUI=globalThis.XOmniSpotlightUI.create({container:spotlight,send:m=>chrome.runtime.sendMessage(m),enabled:()=>initialSettingsLoaded&&settings.enabled&&settings.panelOpen&&!dismissed&&!privateRoute(),language:()=>I.resolve(settings.language),preview:()=>false,collapsed:()=>settings.spotlightCollapsed,onCollapse:value=>save({spotlightCollapsed:value}),identities:identityClient,join:()=>{void chrome.runtime.sendMessage({type:'spotlight:join'}).catch(()=>{});}});
    identityClient?.subscribe(()=>render(true));void loadUpdateState();
    const highlight = el('style'); highlight.textContent = 'article[data-xsr-linked="true"]{outline:2px solid #6a9b7e!important;outline-offset:-2px;background-color:#6a9b7e0a!important}'; document.head.append(highlight);
    window.addEventListener('scroll', scheduleLink, {capture: true, passive: true});
    window.addEventListener('resize', scheduleLink, {passive: true});
    window.addEventListener('languagechange', () => render(true));document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')void loadReadMarks();});
    new ResizeObserver(scheduleLink).observe(panel);
    shadow.addEventListener('keydown', e => {if (e.key === 'Escape') {if (!detail.hidden) {detail.hidden = true; selectedId = null; scheduleLink();} else collapsePanel();}});
    if ('IntersectionObserver' in window) intersection = new IntersectionObserver(entries => {
      for (const entry of entries) {const id = entry.target.dataset.xsrId; if (!id) continue; if (entry.isIntersecting) visibleIds.add(id); else visibleIds.delete(id);}
      if (settings.scope === 'viewport') schedule();
    }, {threshold: .05});
    observer = new MutationObserver(mutations => {
      if (mutations.some(m => !host.contains(m.target) && !(m.target.nodeType === 1 && m.target.closest?.('[data-xsr-badge]')) &&
        ![...m.addedNodes, ...m.removedNodes].every(n => n.nodeType === 1 && (n.hasAttribute('data-xsr-badge') || n === host)))) schedule();
    });
    observer.observe(document.body, {childList: true, subtree: true, characterData: true});
    scan(); render(true);
    window.postMessage({channel: CHANNEL, type: 'hello'}, location.origin);
    const syncRoute = () => {
      const nextRoute = location.pathname + location.search;
      if (route !== nextRoute) {
        route = nextRoute; pageIds.clear(); visibleIds.clear(); articles.clear(); articlePositions.clear(); locateAttempt++;locateCancel(); selectedId = null; linkedId = null; detail.hidden = true;
        window.postMessage({channel: CHANNEL, type: 'control', enabled: settings.enabled && !dismissed && !privateRoute()}, location.origin);
        if (privateRoute()) clearData();
        scan(); render(true);
      } else if (!paused && !document.hidden) {scan(); render();}
    };
    window.addEventListener('popstate', syncRoute);
    window.navigation?.addEventListener('navigatesuccess', syncRoute);
    setInterval(syncRoute, 5000);
    document.addEventListener('visibilitychange', () => {if (!document.hidden && !paused) {scan(); render(true);}});
  }
  function render(force = false) {
    if (!host || (paused && !force)) return;
    I.apply(shadow, settings.language);
    if (renderedLanguage !== I.resolve(settings.language)) {renderedLanguage = I.resolve(settings.language); updateBadges();}
    const hidden = privateRoute() || dismissed;spotlightUI?.update();
    host.hidden = hidden;
    if (hidden) {removeDecorations();return;}
    spotlightUI?.update();panel.hidden = !settings.panelOpen; dock.hidden = settings.panelOpen;
    dock.removeAttribute('data-i18n');
    panel.dataset.expanded=String(settings.expandedView);host.dataset.theme=settings.theme;
    panelWindow?.update();shadow.querySelector('.reset-window').textContent=windowText('resetPanel');renderUpdateIndicator();for(const n of shadow.querySelectorAll('[data-release-ui]'))n.textContent=windowText(n.dataset.releaseUi);for(const attr of ['aria-label','title'])for(const n of shadow.querySelectorAll('[data-release-'+attr+']'))n.setAttribute(attr,windowText(n.getAttribute('data-release-'+attr)));
    const theme=shadow.querySelector('.theme-toggle');setIcon(theme,settings.theme==='dark'?'sun':'moon');translatedAttr(theme,'aria-label',settings.theme==='dark'?'切换为浅色主题':'切换为深色主题');
    const resize=shadow.querySelector('.resize');setIcon(resize,settings.expandedView?'restore':'expand');translatedAttr(resize,'aria-label',settings.expandedView?'缩小面板':'放大面板');translatedAttr(resize,'title',settings.expandedView?'缩小面板':'放大面板');translatedAttr(theme,'title',settings.theme==='dark'?'切换为浅色主题':'切换为深色主题');
    panel.dataset.view = view;
    const rankingView=view==='posts'||view==='opportunities';
    for (const b of shadow.querySelectorAll('[data-view]')) b.setAttribute('aria-pressed', String(b.dataset.view === view));
    const unread=workspaceState.alerts.filter(a=>!a.read).length,watchButton=shadow.querySelector('.mode[data-view="watch"]');watchButton.querySelector('.mode-icon').textContent='🔔'+(unread?'·'+(unread>99?'99+':unread):'');watchButton.title=t('watchUnread',{count:unread});
    shadow.querySelector('.panel-options').hidden=!rankingView;presetsUI.bar.hidden=!rankingView;presetsUI.render();
    shadow.querySelector('.opportunity-options').hidden=view!=='opportunities';
    for (const node of shadow.querySelectorAll('.filters,.list-heading')) node.hidden = !rankingView;
    const heading=shadow.querySelector('.metric-heading'),help=shadow.querySelector('.metric-help');
    const selectedMetric=view==='opportunities'?settings.opportunityMetric:settings.sort;
    heading.dataset.i18n=selectedMetric==='observed'?'近期增速':'发布以来平均';heading.textContent=t(heading.dataset.i18n);heading.title=t(selectedMetric==='observed'?'最近观测：每小时新增浏览':'发布以来平均每小时浏览');
    help.dataset.i18n=selectedMetric==='observed'?'近期增速：两次浏览量之差 ÷ 间隔。至少相隔 60 秒；没有第二次计数时显示等待。':'平均速度：累计浏览量 ÷ 发布小时数。例：发布 2 小时、2,000 浏览 = 1,000 浏览/h；不是最近一小时新增。';help.textContent=t(help.dataset.i18n);
    list.hidden = !rankingView;workspaceList.hidden=!['library','watch'].includes(view);
    scheduleLink();
    for (const b of shadow.querySelectorAll('[data-scope]')) b.setAttribute('aria-pressed', b.dataset.scope === settings.scope ? 'true' : 'false');
    for (const control of shadow.querySelectorAll('[data-setting]')) {
      const value = settings[control.dataset.setting]; if (control.type === 'checkbox') control.checked = value; else if (control !== shadow.activeElement&&!control.dataset.keywordDraft) control.value = value;
    }
    if (!settings.enabled) {
      list.replaceChildren(el('div', 'empty', '雷达已关闭。点击浏览器工具栏的扩展图标重新开启。')); stats.replaceChildren(); status.textContent = t('已关闭 · 已清除观测记录'); return;
    }
    if(!settings.panelOpen){dock.title=t('展开 X-Omni Radar');removeDecorations();return;}
    const ids = settings.scope === 'viewport' ? visibleIds : pageIds;
    const candidates = store.rank(ids, settings).map(r=>{const identity=identityClient?.get(r.post.author.handle),post=r.post.author.followers==null&&Number.isFinite(identity?.followers)?{...r.post,author:{...r.post.author,followers:identity.followers}}:r.post;return {...r,post,growth:F.growth(post),opportunity:F.opportunity(post,settings)};});
    let ranks=candidates.filter(r=>F.matches(r.post,settings)&&(view!=='opportunities'||r.opportunity));
    if(view==='opportunities')ranks.sort((a,b)=>b.opportunity.rate-a.opportunity.rate||a.opportunity.replies-b.opportunity.replies||a.opportunity.age-b.opportunity.age);
    ranks=F.filterRanks(ranks,settings,readIds,view);
    const filterAudit=F.auditRanks(candidates,settings,readIds,view);renderPresetFeedback(filterAudit,ids.size);
    const rankCount=shadow.querySelector('.rank-count');rankCount.removeAttribute('data-i18n');rankCount.textContent=t('rankCount',{shown:ranks.length,total:ids.size,age:settings.maxAgeHours===168?'7d':settings.maxAgeHours?settings.maxAgeHours+'h':t('全部时间')});
    if(view==='opportunities')rankCount.textContent=t('opportunityCount',{shown:ranks.length,hours:settings.opportunityHours,replies:settings.opportunityReplies});
    if(!workspaceList.hidden)workspaceUI.render(workspaceList,view);
    renderFilterState();
    const signature = JSON.stringify(ranks.map(r => [r.post.id,r.post.text,Math.round(r.viral.average??-1),Math.round(r.viral.observed??-1),r.growth.direction,r.growth.status,r.opportunity?.replies]))+JSON.stringify(filterAudit)+selectedMetric+view+workspaceState.saved.map(x=>x.post.id).join(',')+I.resolve(settings.language);
    if (force || signature !== lastSignature) {
      const scrollTop = list.scrollTop;
      lastSignature = signature; list.replaceChildren();
      if (!ranks.length) {
        const empty = el('div', 'empty'); empty.append(el('span', 'empty-symbol', '◌'), el('strong', '', pageIds.size ? view==='opportunities'?'暂无符合条件的讨论机会':'当前筛选下暂无帖子' : '你的信息流，正在接入'), el('p', '', pageIds.size ? view==='opportunities'?'调整机会条件或继续浏览；缺失计数不会当作零。':'试试调整时间、关键词或内容筛选。' : '在 X 时间线向下浏览，已加载的帖子会自动进入热榜。'));
        if(settings.followerMin>0||settings.followerMax>0||settings.minViewsPerFollower>0){const message=empty.querySelector('p');message.removeAttribute('data-i18n');message.textContent=globalThis.XOmniReleaseCopy.text(I.resolve(settings.language),'presetCoverage',{known:candidates.filter(r=>Number.isFinite(r.post.author.followers)).length,total:candidates.length});}
        list.append(empty);
      }
      ranks.forEach((r, i) => {
        const chosen=view==='opportunities'?r.opportunity.rate:metricValue(r.viral),tier=C.velocityTier(chosen),row = el('article', `rank-row ${tier}`); row.dataset.postId = r.post.id;
        row.dataset.read=String(readIds.has(r.post.id));if(view==='opportunities')row.title=t('opportunityReason',{hours:r.opportunity.age.toFixed(1),replies:r.opportunity.replies,rate:C.formatRate(r.opportunity.rate)+'/h',basis:t(r.opportunity.basis==='observed'?'观测速度':'平均速度')});
        row.tabIndex=0;row.setAttribute('aria-label',t('locateRank',{rank:i+1}));
        row.addEventListener('click',e=>{if(!e.target.closest('button'))navigateTo(r.post.id);});
        row.addEventListener('keydown',e=>{if(e.target===row&&(e.key==='Enter'||e.key===' ')){e.preventDefault();navigateTo(r.post.id);}});
        row.addEventListener('mouseenter', () => linkTo(r.post.id));
        row.addEventListener('focusin', () => linkTo(r.post.id));
        const top = el('div', 'row-top');
        const who = el('div', 'who'); who.append(button(String(i + 1).padStart(2, '0'), 'position locate', () => navigateTo(r.post.id), t('locateRank', {rank:i+1})), el('span', 'handle', '@' + r.post.author.handle));
        const marker=el('span',`tier-icon ${tier}`);if(tier!=='unknown')setIcon(marker,tier);marker.setAttribute('role','img');marker.setAttribute('aria-label',t('velocity'+(tier==='unknown'?'Pending':tier[0].toUpperCase()+tier.slice(1))));marker.title=marker.getAttribute('aria-label')+' · '+t('热度图标按当前所选的每小时浏览量分级。');top.append(who,marker);
        const text = button(r.post.text.slice(0, 180) || t('查看这条帖子'), 'post-text', () => navigateTo(r.post.id), null, true); text.title = r.post.text + '\n'+windowText('locateOnlyHint');
        const meta = el('div', 'row-meta');
        const value=chosen,rate = el('span', 'rate');
        if(value!=null)rate.append(el('strong','',C.formatRate(value)),el('span','rate-unit','/h'));
        else rate.append(el('span','rate-pending',settings.sort==='observed'?'等待两次精确计数':r.viral.ageHours<2/60?'发布未满 2 分钟':'浏览量未知'));
        rate.title=selectedMetric==='observed'?(value==null?t('需间隔至少 60 秒的两次精确浏览量。'):t('recentRateExplanation',{minutes:(r.viral.intervalMinutes||r.growth.minutes||0).toFixed(1),count:number(value)})):t('平均每小时浏览 = 累计浏览量 ÷ 发布小时数。');if(value!=null)rate.title+=' '+number(value)+'/h';
        const open=button('','rank-open',()=>openPostPage(r.post.id));setIcon(open,'external');copyAttr(open,'aria-label','openPostDetails');copyAttr(open,'title','openPostDetails');rate.append(open);
        const tools=el('span','row-tools'),g=r.growth,growth=button('','growth-btn',()=>openDetail(r.post.id,'discovery'),t('查看增速趋势'),true);setIcon(growth,'chart');growth.dataset.growthStatus=g.status;growth.title=g.status==='ready'?t('growthWindow',{count:number(g.delta),minutes:g.minutes.toFixed(1)}):windowText('growthWaiting');
        const saved=workspaceState.saved.some(s=>s.post.id===r.post.id),star=button(saved?'★':'☆','save-post',()=>{if(saved){view='library';workspaceUI.reset();render(true);}else workspaceAction({type:'workspace:save',post:r.post}).catch(workspaceFailure);},t(saved?'查看已收藏帖子':'收藏这条帖子'),true);star.title=t(saved?'查看已收藏帖子':'收藏这条帖子');star.dataset.saved=String(saved);const read=button('','read-post',()=>{void markPostRead(r.post.id,!readIds.has(r.post.id));});setIcon(read,'check');copyAttr(read,'aria-label',readIds.has(r.post.id)?'markUnread':'markRead');copyAttr(read,'title',readIds.has(r.post.id)?'markUnread':'markRead');tools.append(read,growth,star);
        meta.append(rate,tools);
        row.append(top, text, meta); list.append(row);
      });
      list.scrollTop = scrollTop;
    }
    dock.removeAttribute('data-i18n');dock.title=t('radarCount', {count:ranks.length});
    status.removeAttribute('data-i18n');status.removeAttribute('role');status.textContent=(demo?t('演示')+' · ':'')+t('仅已加载页面 · 本地处理');status.title=paused?t('已暂停界面刷新'):t('updated', {time:new Date().toLocaleTimeString(I.resolve(settings.language), {hour:'2-digit',minute:'2-digit'})});
    if (selectedId && !detail.hidden) renderDetail(selectedId);

  }
  function connectedArticle(id) {
    const article=articles.get(id);
    return article?.isConnected&&readArticle(article)?.id===id?article:null;
  }
  function scrollToArticle(id,article) {
    if(!readIds.has(id))void markPostRead(id);
    const mobile=window.innerWidth<=900,y=article.getBoundingClientRect().top+window.scrollY-(mobile?70:Math.max(70,(window.innerHeight-article.offsetHeight)/2));
    locateCancel();
    window.scrollTo({top:Math.max(0,y),behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});linkTo(id);
    // X can change heights and scroll anchoring after restoring virtualized rows.
    // Briefly re-center this target; any real user input immediately gives control back.
    const attempt=locateAttempt,sourceRoute=route,events=['wheel','touchstart','pointerdown','keydown'];let timer,checks=0;
    const stop=()=>{clearTimeout(timer);for(const name of events)window.removeEventListener(name,onInput,true);if(locateCancel===stop)locateCancel=()=>{};};
    const onInput=event=>{if(event.isTrusted){locateAttempt++;stop();}};
    const settle=()=>{
      if(attempt!==locateAttempt||sourceRoute!==route||privateRoute()||dismissed||!settings.enabled||!settings.panelOpen){stop();return;}
      const current=connectedArticle(id);
      if(current){const rect=current.getBoundingClientRect(),offset=window.innerWidth<=900?70:Math.max(70,(window.innerHeight-current.offsetHeight)/2);if(Math.abs(rect.top-offset)>24)window.scrollTo({top:Math.max(0,rect.top+window.scrollY-offset),behavior:'instant'});scheduleLink();}
      if(++checks<7)timer=setTimeout(settle,200);else stop();
    };
    locateCancel=stop;for(const name of events)window.addEventListener(name,onInput,{capture:true,passive:true});timer=setTimeout(settle,600);
  }
  function navigateTo(id) {
    locateCancel();const attempt=++locateAttempt,sourceRoute=route;linkTo(id);
    const article=connectedArticle(id);if(article){scrollToArticle(id,article);return;}
    // X virtualizes old articles. Try their last position in this page, without opening anything.
    const top=articlePositions.get(id);if(!Number.isFinite(top))return;
    window.scrollTo({top:Math.max(0,top-70),behavior:'instant'});let retries=0;
    const retry=()=>{
      if(attempt!==locateAttempt||sourceRoute!==route||privateRoute()||dismissed||!settings.enabled||!settings.panelOpen||linkedId!==id)return;
      scan();const found=connectedArticle(id);if(found){scrollToArticle(id,found);return;}scheduleLink();
      if(++retries<6)setTimeout(retry,180);
    };setTimeout(retry,80);
  }
  function openPostPage(id,fallback) {
    const post=store.get(id)||fallback;if(!post)return;
    if(!readIds.has(id))void markPostRead(id);
    window.open(F.permalink(post),'_blank','noopener,noreferrer');
  }
  function linkTo(id) {linkedId = id; scheduleLink();}
  function scheduleLink() {if (!linkFrame) linkFrame = requestAnimationFrame(() => {linkFrame = 0; updateLink();});}
  function updateLink() {
    if (!connector) return;
    const row = linkedId && [...list.querySelectorAll('.rank-row')].find(n => n.dataset.postId === linkedId);
    const article = linkedId && connectedArticle(linkedId);
    for (const node of document.querySelectorAll('article[data-xsr-linked]')) if (node !== article || !settings.enabled || !['posts','opportunities'].includes(view) || !settings.panelOpen || privateRoute()) node.removeAttribute('data-xsr-linked');
    for (const node of list.querySelectorAll('[data-linked]')) if (node !== row) node.removeAttribute('data-linked');
    const visible = settings.enabled && settings.panelOpen && !dismissed && !privateRoute() && ['posts','opportunities'].includes(view) && detail.hidden && row?.isConnected;
    connector.style.display = 'none'; linkHint.hidden = true;
    if (!visible) return;
    row.dataset.linked = 'true';
    const rr = row.getBoundingClientRect(), lr = list.getBoundingClientRect(), pr = panel.getBoundingClientRect();
    if (rr.bottom <= lr.top || rr.top >= lr.bottom) return;
    const ar = article?.isConnected ? article.getBoundingClientRect() : null;
    const mobile = window.innerWidth <= 900;
    const ceiling = mobile ? 52 : 16, floor = window.innerHeight - 20;
    const middle = ar ? ar.top + ar.height / 2 : 0;
    const direction = !ar ? null : middle < ceiling ? '↑ 原帖在上方 · 点击定位' : middle > floor ? '↓ 原帖在下方 · 点击定位' : '原帖位置 · 点击定位';
    linkHint.textContent = direction?t(direction):windowText('unloadedLocalHint'); linkHint.hidden = false;
    if (!ar) {linkHint.style.left = Math.max(8, pr.left) + 'px'; linkHint.style.top = Math.max(8, pr.top - 25) + 'px'; return;}
    article.dataset.xsrLinked = 'true';
    const y = Math.max(ceiling, Math.min(floor, middle));
    const sy = Math.max(lr.top + 6, Math.min(lr.bottom - 6, rr.top + rr.height / 2));
    const fromRight=pr.left+pr.width/2<ar.left+ar.width/2;
    const sx=fromRight?pr.right:pr.left,tx=Math.max(12,Math.min(window.innerWidth-12,fromRight?ar.left-3:ar.right+3)),bend=fromRight?32:-32;
    connector.setAttribute('viewBox', `0 0 ${window.innerWidth} ${window.innerHeight}`);
    linkPath.setAttribute('d', `M ${sx} ${sy} C ${sx+bend} ${sy}, ${tx-bend} ${y}, ${tx} ${y}`);
    linkDot.setAttribute('cx', tx); linkDot.setAttribute('cy', y); connector.style.display = 'block';
    linkHint.style.left = Math.max(8, Math.min(window.innerWidth - 196, mobile ? tx - 160 : tx - 150)) + 'px';
    linkHint.style.top = Math.max(6, y - 27) + 'px';
  }
  function detailHeader(title) {
    detail.replaceChildren(); detail.hidden = false;
    const h=el('div','detail-heading'),close=button('','icon-btn',()=>{detail.hidden=true;selectedId=null;},'关闭详情');setIcon(close,'close');h.append(el('strong','',title),close);
    detail.append(h);
  }
  function openDetail(id) {selectedId=id;lastDetailSignature='';renderDetail(id);detail.scrollTop=0;detail.querySelector('button')?.focus();scheduleLink();}
  function renderDetail(id) {
    const post = store.get(id); if (!post) {selectedId = null; detail.hidden = true; return;}
    {
      const g=F.growth(post),saved=workspaceState.saved.some(s=>s.post.id===post.id),key=JSON.stringify(['discovery',id,post.metrics,g,saved,I.resolve(settings.language)]);if(!detail.hidden&&lastDetailSignature===key)return;lastDetailSignature=key;
      const scroll=detail.scrollTop;detailHeader('@'+post.author.handle);const quote=el('blockquote','quick-excerpt');quote.textContent=post.text.slice(0,280);detail.append(quote);workspaceUI.growthDetail(detail,post);
      const v=C.viralMetrics(post),op=F.opportunity(post,settings);detail.append(el('p','notice',v.average==null?'平均浏览量暂不可用':t('inlineHourly',{count:C.formatRate(v.average)})),el('h3','','参与机会'));
      detail.append(el('p','notice',op?t('opportunityReason',{hours:op.age.toFixed(1),replies:op.replies,rate:C.formatRate(op.rate)+'/h',basis:t(op.basis==='observed'?'观测速度':'平均速度')}):'此帖尚未满足当前机会条件，或缺少必要计数。'));
      detail.append(button(saved?'查看已收藏帖子':'收藏这条帖子','primary-btn',()=>{if(saved){detail.hidden=true;selectedId=null;view='library';render(true);}else workspaceAction({type:'workspace:save',post}).catch(workspaceFailure);}),button(windowText('locateInPage'),'primary-btn secondary',()=>{detail.hidden=true;selectedId=null;navigateTo(id);}),el('p','fineprint','机会榜是基于可见数据的条件筛选，不保证曝光、回复或转化效果。'));
      detail.scrollTop=scroll;return;
    }
  }
  function showMethod(){
    selectedId=null;detailHeader('指标说明');
    for(const [title,text]of [
      ['平均速度 · 浏览/h','平均速度：累计浏览量 ÷ 发布小时数。例：发布 2 小时、2,000 浏览 = 1,000 浏览/h；不是最近一小时新增。'],
      ['近期增速 · 浏览/h','近期增速：两次浏览量之差 ÷ 间隔。至少相隔 60 秒；没有第二次计数时显示等待。'],
      ['本页浏览过','保留当前页面浏览过、已加载的帖子；不搜索 X 全站，刷新或换页面后重新开始。'],
      ['屏幕内可见','只显示目前屏幕上露出的帖子，滚动页面时榜单会变化。'],
      ['仅本机收藏','收藏、标签、笔记和提醒规则保存在当前 Chrome 配置文件。没有云同步。重载或更新保留；卸载扩展或清除数据后可能丢失。请用 JSON 备份，之后可恢复。']
    ])detail.append(el('h3','',title),el('p','notice',text));
  }
  function renderPresetFeedback(audit,total){
    const node=shadow.querySelector('.preset-feedback');if(!node)return;
    const relevant=settings.followerMin>0||settings.followerMax>0||settings.minViewsPerFollower>0||settings.minRate>0;
    let toggle=shadow.querySelector('.preset-feedback-toggle');if(!toggle){toggle=el('button','preset-feedback-toggle');toggle.type='button';toggle.onclick=()=>{shadow.querySelector('.panel-options').open=true;};shadow.querySelector('.preset-bar').after(toggle);}
    toggle.hidden=node.hidden=!relevant;if(!relevant)return;node.replaceChildren();
    const copy=(k,args)=>globalThis.XOmniReleaseCopy.text(I.resolve(settings.language),k,args),rules=[];
    if(settings.maxAgeHours)rules.push(copy('presetWindow',{hours:settings.maxAgeHours}));
    if(settings.followerMax)rules.push(copy('presetFollowersRule',{count:C.formatRate(settings.followerMax)}));
    if(settings.minViewsPerFollower)rules.push(copy('presetRatioRule',{ratio:settings.minViewsPerFollower}));
    if(settings.minRate)rules.push(copy('presetRateRule',{metric:settings.sort==='observed'?copy('observedSpeed'):copy('averageSpeed'),rate:C.formatRate(settings.minRate)}));
    if(settings.maxPerAuthor)rules.push(copy('presetAuthorRule',{count:settings.maxPerAuthor}));
    toggle.textContent=copy('presetFeedback',{count:audit.matched});node.append(el('strong','',copy('presetFeedback',{count:audit.matched})),el('p','source-note',rules.join(' · ')));
    if(settings.followerMin>0||settings.followerMax>0||settings.minViewsPerFollower>0)node.append(el('p','source-note',copy('presetCoverage',{known:audit.knownFollowers,total:audit.inWindow})));
    node.append(el('p','source-note',copy('presetExcluded',{time:Math.max(0,total-audit.inWindow),followers:audit.followers,ratio:audit.ratio,rate:audit.rate,other:audit.other})));
    const selector=shadow.querySelector('.preset-select');if(selector)selector.title=rules.join(' · ');
    const count=shadow.querySelector('.filter-count');if(count)count.title=copy('presetFeedback',{count:audit.matched})+' · '+rules.join(' · ');
  }
  function renderFilterState(){
    const contentLanguage=shadow.querySelector('[data-setting="contentLanguage"]'),codes=[...new Set(['en','zh','es','pt','fr','de','ja','ko','it',...[...store.posts.values()].map(p=>F.language(p.language)).filter(Boolean),...(!['any','other'].includes(settings.contentLanguage)?[settings.contentLanguage]:[])])],langKey=JSON.stringify([codes,I.resolve(settings.language)]);if(contentLanguage.dataset.languages!==langKey){contentLanguage.dataset.languages=langKey;contentLanguage.replaceChildren();for(const code of ['any',...codes,'other']){const option=el('option');option.value=code;option.textContent=code==='any'?t('全部语言'):code==='other'?t('其他已知语言'):I.languageName(code,settings.language);contentLanguage.append(option);}contentLanguage.value=settings.contentLanguage;}
    const scope=shadow.querySelector('.scope-help');scope.textContent=t(settings.scope==='page'?'保留当前页面浏览过、已加载的帖子；不搜索 X 全站，刷新或换页面后重新开始。':'只显示目前屏幕上露出的帖子，滚动页面时榜单会变化。');
    let active=Number(settings.scope!=='page')+Number(settings.sort!=='average')+Number(settings.maxAgeHours!==48)+Number(settings.contentLanguage!=='any')+Number(settings.contentType!=='any');
    for(const key of ['includeKeywords','excludeKeywords']){
      const parts=F.keywordParts(settings[key]),chips=shadow.querySelector('[data-keyword-chips="'+key+'"]');if(parts.length)active++;
      if(chips.dataset.signature!==JSON.stringify([parts,I.resolve(settings.language)])){chips.dataset.signature=JSON.stringify([parts,I.resolve(settings.language)]);chips.replaceChildren();for(const term of parts){const chip=el('span','keyword-chip'),text=el('span');text.textContent=term;const remove=button('×','chip-remove',()=>save({[key]:F.keywordParts(settings[key]).filter(x=>x!==term).join('; ')}),t('removeKeyword',{term}),true);chip.append(text,remove);chips.append(chip);}}
    }
    for(const key of ['followerMin','followerMax','minViewsPerFollower','minRate','maxPerAuthor','hideRead'])if(settings[key])active++;
    const count=shadow.querySelector('.filter-count');count.textContent=active?t('filtersActive',{count:active}):t('默认');
    for(const draft of shadow.querySelectorAll('.keyword-draft'))draft.placeholder=t('输入词或短语，再按 Enter');
  }
  const STYLES = `
.spotlight-preview-heading{display:flex;align-items:center;justify-content:space-between;margin:4px 0;font-size:8px;line-height:12px;color:#829280}.spotlight-preview-heading>span{display:flex;align-items:center;gap:5px}.spotlight-preview-heading button{font:inherit;font-size:15px;line-height:16px;border:1px solid #809c6344;background:transparent;color:inherit;border-radius:5px;min-width:18px;padding:0 3px}.spotlight-example-note{display:block;font-size:8px;line-height:12px;opacity:.6;margin-top:4px}.spotlight-avatar{width:24px;height:24px;grid-row:1/4;grid-column:1;display:grid;place-items:center;border-radius:8px;color:white;font-size:12px;margin-right:7px}.spotlight-strip[data-preview=true] .spotlight-profile:first-child{grid-template-columns:auto minmax(0,1fr)}.spotlight-strip[data-preview=true] .spotlight-profile:first-child>small,.spotlight-strip[data-preview=true] .spotlight-profile:first-child>strong,.spotlight-strip[data-preview=true] .spotlight-profile:first-child>span:not(.spotlight-avatar){grid-column:2}

.spotlight-strip{flex-shrink:0;margin:2px 10px 4px;padding:5px 8px;border:1px solid var(--line);border-radius:12px;background:var(--soft)}.spotlight-strip[hidden]{display:none}.spotlight-heading{display:flex;justify-content:space-between;font-size:9px;line-height:11px;letter-spacing:.02em;opacity:.8}.spotlight-join{border:0;background:none;color:inherit;font:inherit;cursor:pointer}.spotlight-links{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:4px}.spotlight-profile{display:grid;gap:0;text-align:left;min-width:0;border:0;background:none;padding:0;color:inherit;font:inherit;cursor:pointer}.spotlight-profile small{font-size:8px;line-height:10px;opacity:.6}.spotlight-profile strong{font-size:10px;line-height:12px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.spotlight-profile>span{font-size:9px;line-height:11px;opacity:.7;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.spotlight-profile:hover strong{text-decoration:underline}

  :host{all:initial;position:fixed;top:16px;right:16px;z-index:2147483000;color-scheme:dark;font:12px Figtree,-apple-system,BlinkMacSystemFont,"Segoe UI","PingFang SC",sans-serif;line-height:1.5;color:#eeeae5}
  :host([hidden]),[hidden]{display:none!important}*{box-sizing:border-box}button,select,input{font:inherit}button,select{cursor:pointer}button{border:0;color:inherit}button:focus-visible,select:focus-visible,input:focus-visible{outline:2px solid #acd6b9;outline-offset:2px}
  .radar{position:relative;width:360px;height:calc(100dvh - 32px);max-height:calc(100dvh - 32px);display:flex;flex-direction:column;background:#18211d;border:1px solid #3b3d40;border-radius:14px;box-shadow:0 16px 45px #0006;overflow:hidden}
  .header{display:flex;align-items:center;justify-content:space-between;padding:10px 13px 4px;flex-shrink:0}.brand{display:flex;align-items:center;gap:8px}.brandmark{font-size:23px;line-height:1;color:#acd6b9}.brandtext{font-size:10px;font-weight:750;letter-spacing:1.7px}.actions{display:flex;align-items:center;gap:4px}.icon-btn{background:transparent;color:#939da9;border-radius:6px;min-width:26px;height:26px;font-size:16px}.icon-btn:hover{background:#292f37;color:white}
  .language-picker{flex:0 0 auto;width:79px}.language-picker select{padding:3px;font-size:9px}.row-meta{flex-wrap:wrap}.risk{max-width:100%}.stats{flex-shrink:0}.hero{flex-wrap:wrap}.list-heading{letter-spacing:0}.detail-heading{min-height:47px}
  .metric-help{margin:0;padding:0 14px 7px;font-size:9px;line-height:1.7;color:#a0afbd;flex-shrink:0}.tier-icon{font-size:12px;line-height:1.2}.rate{display:inline-flex;flex:0 0 auto;align-items:baseline;gap:5px;max-width:100%;white-space:normal!important;flex-wrap:wrap}.rate strong{font-size:14px!important;line-height:1.2;flex:0 0 auto;white-space:nowrap;color:#c5e2c7!important;overflow-wrap:anywhere}.rate-unit{font-size:9px;color:#a6b0bd}.rate-pending{font-size:10px;color:#8995a6}.hourly-equation{font-size:12px;line-height:1.9;color:#edc79d}.detail-grid strong{font-size:16px!important;overflow-wrap:anywhere}.advanced-metrics{border:1px solid #343e4b;border-radius:6px;padding:7px 9px!important}.viral-explanation{margin:13px 0}.rank-row .risk{margin-left:auto}
  .hero{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:3px 14px 10px;flex-shrink:0}.eyebrow{display:flex;align-items:center;gap:5px;font-size:8px;letter-spacing:.5px;color:#8e9a9d}.live-dot{width:4px;height:4px;background:#97c6ae;border-radius:50%}.stats{display:flex;gap:11px}.stat{display:flex;gap:4px;align-items:baseline;white-space:nowrap}.stat strong{font-size:12px;font-variant-numeric:tabular-nums;font-weight:600}.stat span{font-size:8px;color:#8f99a6}
  .modes{display:flex;gap:4px;padding:0 12px 10px;flex-shrink:0}.mode{flex:1;background:#20262e;color:#939eac;border-radius:6px;padding:6px;font-size:10px}.mode[aria-pressed=true]{background:#b7895b27;color:#c5e2c7;box-shadow:inset 0 0 0 1px #5a916955}.tabs{display:flex;gap:19px;margin:0 13px;border-bottom:1px solid #2d343d;flex-shrink:0}.tab{background:none;color:#8d98a6;font-size:10px;padding:4px 0 7px;border-bottom:2px solid transparent}.tab[aria-pressed=true]{border-color:#acd6b9;color:#acd6b9}
  .filters{display:flex;flex-wrap:wrap;gap:6px;padding:9px 13px 3px;flex-shrink:0}.select-wrap{flex:1}select{width:100%;border:1px solid #333d48;border-radius:5px;background:#29372e;color:#bdc6cf;padding:5px;font-size:10px}.risk-filter{width:100%;display:flex;align-items:center;gap:5px;font-size:9px;color:#8d99a9;padding:3px 0}.risk-filter input{accent-color:#dfaa78;width:11px;height:11px;margin:0}.list-heading{display:flex;justify-content:space-between;gap:6px;padding:7px 14px;font-size:8px;color:#778594;letter-spacing:.5px;flex-shrink:0}
  .rank-list,.account-list{flex:1;min-height:0;overflow-y:auto;overscroll-behavior:contain;scrollbar-width:thin;scrollbar-color:#4d545e transparent;padding:0 7px 5px}.rank-row{position:relative;margin:0 0 3px;padding:5px 8px;border:1px solid #2b323b;border-radius:7px;background:#222d27}.rank-row.viral{background:linear-gradient(110deg,#37291e99,#1a2027);border-color:#71503a66}.rank-row:hover,.rank-row[data-linked]{border-color:#6a9b7e;background-color:#2a2927}.row-top,.who,.row-meta{display:flex;align-items:center}.row-top,.row-meta{justify-content:space-between;gap:7px}.who{min-width:0;gap:6px}.position{font-size:9px;font-variant-numeric:tabular-nums;color:#a3927e;background:none;padding:0;white-space:nowrap}.locate:hover{color:#f4c69a}.handle{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:190px;font-size:10px;color:#bfc5cd}.score{font-size:13px;line-height:1.2;font-weight:650;font-variant-numeric:tabular-nums;white-space:nowrap;color:#b4c0cf}.score.viral{color:#f1b67b}.score.trending{color:#d6c0a3}.post-text{display:-webkit-box;-webkit-line-clamp:1;-webkit-box-orient:vertical;overflow:hidden;max-height:1.6em;overflow-wrap:anywhere;background:none;text-align:left;width:100%;padding:0;margin:4px 0 5px;font-size:11px;line-height:1.6;color:#e0e2e5}.post-text:hover{color:#f2bc89}.rate{font-size:8px;color:#8493a4;white-space:nowrap}.rate strong{font-size:11px;font-weight:550;font-variant-numeric:tabular-nums;color:#d5dce4}.risk{font-size:8px;line-height:1.4;padding:2px 5px;border-radius:4px;background:#28313b;color:#9eacbd;white-space:nowrap}.risk.high{background:#8e4a2c33;color:#edb28a}.risk.watch{background:#83672e2e;color:#d5bd86}.risk.none{background:#37634d22;color:#9fbaad}.risk:hover{filter:brightness(1.3)}
  .footer{border-top:1px solid #2d3540;display:flex;align-items:center;justify-content:space-between;padding:5px 11px;flex-shrink:0;font-size:8px;color:#8290a2}.footer .icon-btn{font-size:12px;height:22px;min-width:23px}.empty{display:flex;flex-direction:column;align-items:center;gap:10px;padding:30px 15px;text-align:center;color:#8f9cab;font-size:11px}.empty p{margin:0;line-height:1.8}.empty-symbol{font-size:30px;color:#bd9570}.dock{background:#1a2027;color:#e9bc91;border:1px solid #69503a;padding:10px 16px;border-radius:24px;box-shadow:0 5px 25px #0006}
  .account-note{font-size:10px;line-height:1.9;color:#9aa8b9;padding:4px 7px;margin:3px 0 12px}.account-row{display:flex;flex-direction:column;align-items:flex-start;width:100%;gap:7px;text-align:left;background:#29372e;border:1px solid #303b48;border-radius:8px;margin-bottom:6px;padding:11px}.account-row:hover{border-color:#c49a71}.account-row strong{font-size:12px;font-weight:550}.account-sample{font-size:9px;color:#8fa0b3}
  .history-box{border:1px solid #48574f;border-radius:8px;background:#8da68f09;padding:11px;margin:13px 0}.history-box>strong{color:#c7d4be;font-size:11px}.history-count{font-size:11px;color:#e2bf99}.history-box .source-note{line-height:1.8}.secondary{background:#303a45;color:#dfc3a2}.stream{border-top:1px solid #343d49;margin-top:17px}.stream-heading{display:flex;align-items:center;justify-content:space-between;gap:8px}.stream-heading h3{margin:13px 0 7px}.checks{font-size:10px;color:#a9b6c5;padding:8px 0}.checks summary{cursor:pointer}.error{color:#f0ac8c}button:disabled{opacity:.5;cursor:default}
  .detail{position:absolute;inset:0;z-index:2;border-radius:14px;background:#222d27;padding:0 14px 16px;overflow-y:auto;overscroll-behavior:contain;scrollbar-width:thin}.detail-heading{position:sticky;top:0;background:#222d27;z-index:1;display:flex;justify-content:space-between;align-items:center;gap:8px;padding:12px 0;border-bottom:1px solid #333d49}.detail-heading strong{font-size:13px;overflow-wrap:anywhere}.detail-grid{display:grid;grid-template-columns:1fr 1fr;gap:14px 10px;padding:17px 0 8px}.detail-grid div{display:flex;flex-direction:column;gap:3px}.detail-grid span{font-size:9px;color:#92a1b3}.detail-grid strong{font-size:18px;font-weight:500}.source-note{font-size:9px;color:#7c8da1}.notice{font-size:10px;line-height:1.9;color:#a5b1c0;margin:9px 0 12px}.detail h3{font-size:11px;color:#acd6b9;margin:18px 0 6px}.evidence{padding:10px;border:1px solid #5a4938;border-radius:7px;background:#a37c4908;margin:8px 0}.evidence strong{font-size:10px;color:#c5e2c7}.evidence p{font-size:10px;line-height:1.8;color:#a6b1bf;margin:5px 0 0}.fineprint{font-size:9px;line-height:1.9;color:#8696aa;border-top:1px solid #303c49;margin:18px 0 14px;padding-top:12px}.primary-btn{width:100%;padding:9px;border-radius:6px;background:#31644c;color:#ffffff;font-size:11px;font-weight:600}
  .connector{position:fixed;inset:0;width:100vw;height:100dvh;pointer-events:none;overflow:visible;display:none;z-index:-1}.connector path{fill:none;stroke:#acd6b9;stroke-width:1.7;stroke-dasharray:5 4;animation:flow 1.1s linear infinite}.connector circle{fill:#acd6b9;stroke:#191d23;stroke-width:2}.link-hint{position:fixed;pointer-events:none;border:1px solid #9a714e88;background:#211d19eb;color:#d8f1d0;border-radius:5px;font-size:9px;line-height:1.5;padding:3px 7px;white-space:nowrap;box-shadow:0 2px 8px #0005}@keyframes flow{to{stroke-dashoffset:-18}}
  .sr-only{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0}
  @media(max-width:1150px){:host{right:12px}.radar{width:312px}.handle{max-width:150px}.hero{gap:4px}.stats{gap:6px}.eyebrow{font-size:7px}}
  @media(min-width:901px){:host([data-demo=true]){top:56px}:host([data-demo=true]) .radar{height:calc(100dvh - 72px);max-height:calc(100dvh - 72px)}}
  @media(max-width:900px){:host{top:auto;bottom:8px;right:8px}.radar{width:min(420px,calc(100vw - 16px));height:46dvh;max-height:calc(100dvh - 24px)}.hero,.radar>.tabs,.radar>.list-heading,.risk-filter{display:none}.header{padding:6px 11px 3px}.modes{padding:0 10px 5px}.mode{padding:4px}.filters{padding:0 10px 5px}.rank-row{padding:6px 8px}.detail{border-radius:14px}.footer{padding:3px 10px}}
  @media(max-height:560px) and (min-width:901px){.hero,.risk-filter{display:none}.header{padding-top:5px}.modes{padding-bottom:5px}.filters{padding-top:5px}.tabs .tab{padding-bottom:4px}}
  .panel-options{flex-shrink:0;border-bottom:1px solid #2b333d;margin:0 10px 5px;max-height:180px;overflow-y:auto;scrollbar-width:thin}.panel-options>summary{cursor:pointer;list-style:none;padding:5px 3px 7px;font-size:10px;color:#94a1b2}.panel-options>summary::-webkit-details-marker{display:none}.panel-options>summary:after{content:'⌄';float:right}.panel-options[open]>summary:after{content:'⌃'}.panel-options .tabs{margin:0 3px}.panel-options .filters{padding:8px 3px 4px}.panel-options .metric-help{padding:3px}.option-actions{display:flex;align-items:center;justify-content:space-between;gap:7px;padding:7px 2px 9px}.option-actions .language-picker{width:100px}.method-button{background:none;color:#c8ac8c;font-size:9px;padding:3px}.option-actions .icon-btn{font-size:12px;min-width:23px;height:23px}.radar:not([data-expanded=true]) .hero{display:none}.radar:not([data-expanded=true]){width:312px;height:min(520px,calc(100dvh - 88px));max-height:calc(100dvh - 88px)}:host{top:72px}.radar[data-expanded=true]{width:360px;height:calc(100dvh - 88px);max-height:calc(100dvh - 88px)}.header{padding:8px 11px 6px}.header .actions{gap:1px}.brandtext{font-size:10px;letter-spacing:1.3px}.brandmark{font-size:21px}.modes{padding:0 10px 6px}.mode{padding:5px;font-size:10px}.list-heading{padding:5px 12px 7px;gap:5px}.metric-heading{max-width:170px;text-align:right}.footer{min-height:24px;padding:5px 11px}.dock{position:fixed;right:16px;bottom:18px;width:36px;height:36px;padding:0;font-size:22px;border-radius:50%;display:grid;place-items:center}.post-text{margin:3px 0 4px}.radar:not([data-expanded=true]) .rank-row{padding:5px 7px}.detail{overscroll-behavior:contain}.panel-options summary:focus-visible{outline:2px solid #acd6b9;outline-offset:-2px}
  @media(min-width:901px){:host([data-demo=true]){top:56px}:host([data-demo=true]) .radar:not([data-expanded=true]){height:min(520px,calc(100dvh - 72px));max-height:calc(100dvh - 72px)}:host([data-demo=true]) .radar[data-expanded=true]{height:calc(100dvh - 72px);max-height:calc(100dvh - 72px)}}
  @media(max-width:900px){:host{top:auto;bottom:8px;right:8px}.radar:not([data-expanded=true]){width:min(312px,calc(100vw - 16px));height:min(420px,46dvh);max-height:calc(100dvh - 24px)}.radar[data-expanded=true]{width:min(420px,calc(100vw - 16px));height:70dvh;max-height:calc(100dvh - 24px)}.radar .panel-options .tabs{display:flex}.radar .panel-options .risk-filter{display:flex}.option-actions{flex-wrap:wrap}.dock{right:10px;bottom:12px}}

  @media(prefers-reduced-motion:reduce){*{scroll-behavior:auto!important;animation:none!important}}
  /* Two short lines per item: ten rows fit in the standard desktop panel. */
  .rank-list{padding:0 6px 3px}.radar .rank-row{display:grid;grid-template-columns:24px minmax(0,1fr) 86px;grid-template-rows:14px 14px;column-gap:5px;row-gap:0;padding:2px 5px!important;margin-bottom:2px;border-radius:5px;min-height:34px;cursor:pointer}
  .row-top,.who,.row-meta{display:contents}.position{grid-column:1;grid-row:1/3;align-self:center;font-size:9px;overflow:hidden;width:24px;text-align:left}.handle{grid-column:2;grid-row:1;font-size:9px;max-width:none;line-height:14px}.tier-icon{position:absolute;left:18px;top:2px;font-size:8px;pointer-events:none}.tier-icon.normal,.tier-icon.unknown{display:none}
  .radar .post-text{grid-column:2;grid-row:2;margin:0;font-size:10px;line-height:14px;max-height:14px;align-self:center}.rate{grid-column:3;grid-row:1;justify-self:end;gap:3px;align-items:baseline;flex-wrap:nowrap}.rate strong{font-size:11px!important;line-height:14px}.rate-unit{font-size:7px}.rate-pending{font-size:8px;max-width:86px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  .rank-row .risk{grid-column:3;grid-row:2;margin:0;justify-self:end;font-size:8px;padding:0 3px;max-width:86px;overflow:hidden;text-overflow:ellipsis;line-height:14px;align-self:center}.rank-row:focus-visible{outline:2px solid #acd6b9;outline-offset:-2px}
  .header{padding:6px 9px 3px}.header .icon-btn{min-width:24px;height:24px}.modes{padding-bottom:4px}.panel-options{margin-bottom:2px}.panel-options>summary{padding:3px 3px 4px}.list-heading{padding:3px 11px 5px}.footer{min-height:21px;padding:3px 9px}
  .account-entry{position:relative}.account-row{padding:9px;gap:4px}.account-row strong{padding-right:90px}.account-analyze{position:absolute;right:7px;top:8px;padding:4px 6px;background:#31644c;color:#ffffff;border-radius:5px;font-size:9px}.account-search{display:flex;gap:6px;margin:0 4px 12px}.account-search input{width:0;flex:1;min-width:0;background:#29372e;border:1px solid #485566;border-radius:5px;color:inherit;padding:7px;font-size:11px}.account-search .primary-btn{width:auto;font-size:10px;padding:7px}
  :host([data-theme=light]){color-scheme:light;color:#17212e}
  :host([data-theme=light]) .radar,:host([data-theme=light]) .detail,:host([data-theme=light]) .detail-heading{background:#fff;border-color:#d4dce5;box-shadow:0 10px 35px #20304022}
  :host([data-theme=light]) .rank-row,:host([data-theme=light]) .account-row{background:#f5f7fa;border-color:#e0e5eb}
  :host([data-theme=light]) .rank-row.viral{background:#fff3e4;border-color:#e5bf8c}
  :host([data-theme=light]) .rank-row:hover,:host([data-theme=light]) .rank-row[data-linked]{background:#e7f7e2;border-color:#3b6e58}
  :host([data-theme=light]) .post-text,:host([data-theme=light]) .handle{color:#253447}
  :host([data-theme=light]) .rate strong{color:#31644c!important}
  :host([data-theme=light]) .icon-btn,:host([data-theme=light]) .rate-unit,:host([data-theme=light]) .position,:host([data-theme=light]) .list-heading,:host([data-theme=light]) .panel-options>summary,:host([data-theme=light]) .notice,:host([data-theme=light]) .source-note,:host([data-theme=light]) .account-note,:host([data-theme=light]) .account-sample,:host([data-theme=light]) .fineprint,:host([data-theme=light]) .checks,:host([data-theme=light]) .detail-grid span{color:#526276}
  :host([data-theme=light]) .mode,:host([data-theme=light]) select,:host([data-theme=light]) .account-search input{background:#f0f3f7;color:#40516a;border-color:#cbd4df}
  :host([data-theme=light]) .mode[aria-pressed=true]{background:#e7f7e2;color:#315847}
  :host([data-theme=light]) .risk{background:#e6ecf3;color:#4a5d74}:host([data-theme=light]) .risk.high{background:#ffe1cf;color:#8a3e17}:host([data-theme=light]) .risk.watch{background:#fff0c8;color:#7c5a00}:host([data-theme=light]) .risk.none{background:#e2f1e7;color:#356346}
  :host([data-theme=light]) .history-box>strong,:host([data-theme=light]) .history-count,:host([data-theme=light]) .hourly-equation,:host([data-theme=light]) .detail h3,:host([data-theme=light]) .evidence strong{color:#31644c}
  :host([data-theme=light]) .evidence p{color:#485d74}:host([data-theme=light]) .footer,:host([data-theme=light]) .panel-options,:host([data-theme=light]) .stream,:host([data-theme=light]) .detail-heading{border-color:#dce3eb}
  :host([data-theme=light]) .dock{background:#fff;color:#97551d;border-color:#d8ad80}
  .dock{width:44px;height:44px;padding:3px;display:grid;place-items:center;border-radius:50%;background:#dcebd6;border:1px solid #7b9c72;box-shadow:0 4px 18px #182a212b}.dock[hidden]{display:none}.dock-logo{width:36px;height:36px;object-fit:contain;pointer-events:none}:host([data-theme=light]) .dock{background:#dcebd6;border-color:#7b9c72}
  .brand-logo{width:27px;height:27px;object-fit:contain;flex:none}.wordmark{display:flex;flex-direction:column;line-height:1.15}.wordmark strong{font-size:11px;letter-spacing:-.2px}.wordmark span{font-size:8px;color:#91aa9a;margin-top:2px}.header{padding:6px 8px 4px}.quick-tabs{display:flex;gap:3px;padding:0 9px 4px;flex-shrink:0}.quick-tab{flex:1;padding:3px 1px;border-radius:6px;font-size:9px;background:#29372e;color:#c0d0c4;white-space:nowrap}.quick-tab[aria-pressed=true]{background:#3b7052;color:#fff}.quick-verdict{font-weight:600}.quick-verdict.ai-like{background:#6b512733;color:#ebc27d}.quick-verdict.human-like{background:#35634c55;color:#b9efad}.quick-verdict.unclear{background:#39433d;color:#bdc9bf}.automation-mark{position:absolute;right:94px;top:0;font-size:9px;color:#d8b477}.quick-result{border-bottom:1px solid #3b4840;padding-bottom:5px}.quick-result h3{margin-top:13px}.quick-label{font-size:20px;display:block;color:#d8e9d5;letter-spacing:-.5px}.quick-result.ai-like .quick-label{color:#edc67e}.quick-reason{font-size:10px;line-height:1.8;color:#b4c0b7;margin:5px 0}.quick-excerpt{margin:12px 0;padding:9px 11px;border-left:2px solid #5c886b;background:#29372e;border-radius:0 7px 7px 0;font-size:10px;line-height:1.7;white-space:pre-wrap;overflow-wrap:anywhere;color:#d8e2d9}.secondary{margin-bottom:6px}.primary-btn{color:#fff}.footer{color:#9bb19f}.brandtext{letter-spacing:0}.method-button{color:#c5e2c7}
  :host([data-theme=light]) .radar,:host([data-theme=light]) .detail,:host([data-theme=light]) .detail-heading{background:#fefdfb;color:#22332e;border-color:#dce1db;box-shadow:0 16px 45px #182a211a}
  :host([data-theme=light]) .wordmark span{color:#60716d}:host([data-theme=light]) .quick-tab{background:#edf0eb;color:#40514d}:host([data-theme=light]) .quick-tab[aria-pressed=true]{background:#31644c;color:#fff}:host([data-theme=light]) .rank-row{background:#f5f7f1;border-color:#dce1db}:host([data-theme=light]) .rank-row:hover,:host([data-theme=light]) .rank-row[data-linked]{background:#e7f7e2;border-color:#3b6e58}:host([data-theme=light]) .quick-verdict.ai-like{background:#fff0d5;color:#85580e}:host([data-theme=light]) .quick-verdict.human-like{background:#d8f1d0;color:#315847}:host([data-theme=light]) .quick-verdict.unclear{background:#edf0eb;color:#60716d}:host([data-theme=light]) .quick-label{color:#315847}:host([data-theme=light]) .quick-result.ai-like .quick-label{color:#85580e}:host([data-theme=light]) .quick-reason{color:#526b5b}:host([data-theme=light]) .quick-excerpt{background:#f0f3ee;color:#40514d}:host([data-theme=light]) .quick-result{border-color:#dce1db}:host([data-theme=light]) .footer,:host([data-theme=light]) .method-button{color:#60716d}

  .parent-brand-link{color:inherit;text-decoration:none}.parent-brand-link:hover{text-decoration:underline}.parent-brand-link:focus-visible{outline:2px solid #b9efad;outline-offset:2px;border-radius:2px}
  .quick-tab{font-size:13px;line-height:16px;padding:1px;min-height:22px}.quick-verdict{min-width:23px;text-align:center;font-size:12px;line-height:13px}.icon-tooltip{position:fixed;z-index:2147483647;max-width:230px;padding:5px 8px;border:1px solid #697d6d;border-radius:6px;background:#1d2b23;color:#e8f0e5;font:11px/1.5 system-ui;pointer-events:none;box-shadow:0 3px 12px #0003}.icon-tooltip[hidden]{display:none}
  .quick-verdict.template-like{background:#805f2d55;color:#f0ce8c}.quick-result.template-like .quick-label{color:#edc67e}.comparison-reply{display:block;width:100%;text-align:left;font-size:10px;line-height:1.6;margin:5px 0;padding:7px 9px;background:#29372e;color:#d8e2d9;border-left:2px solid #b78c4e;white-space:pre-wrap;overflow-wrap:anywhere}.comparison-reply:hover{background:#35483b}
  :host([data-theme=light]) .quick-verdict.template-like{background:#fff0d5;color:#85580e}:host([data-theme=light]) .quick-result.template-like .quick-label{color:#85580e}:host([data-theme=light]) .comparison-reply{background:#f0f3ee;color:#40514d}:host([data-theme=light]) .comparison-reply:hover{background:#e7f7e2}
  .mode{font-size:13px;padding:3px;min-width:0;height:24px}.modes{gap:4px;padding:0 9px 5px}.row-tools{grid-column:3;grid-row:2;display:flex;gap:5px;justify-self:end;align-items:center;height:14px}.row-tools .risk{display:block;font-size:8px!important;line-height:12px}.save-post,.growth-btn{background:none;color:#a8bfae;font:12px/14px system-ui;padding:0;min-width:13px;height:14px}.save-post[data-saved=true]{color:#ebca80}.save-post:hover,.growth-btn:hover{color:#b9efad}.workspace-view{flex:1;min-height:0;overflow-y:auto;padding:4px 11px 14px;overscroll-behavior:contain;scrollbar-width:thin}.workspace-heading{display:flex;justify-content:space-between;gap:8px;font-size:12px;font-weight:600;margin:3px 0 8px}.workspace-field,.keyword-field{display:flex;flex-direction:column;gap:3px;min-width:0;margin:5px 0;font-size:10px}.keyword-field{width:100%}.workspace-input{width:100%;min-width:0;max-width:100%;color:inherit;background:#26372e;border:1px solid #496451;border-radius:5px;padding:6px;font-size:10px}textarea.workspace-input{min-height:70px;resize:vertical}.workspace-actions{display:flex;align-items:center;flex-wrap:wrap;gap:6px;margin:7px 0}.small-btn,.workspace-link{background:#304738;color:#c6dfc9;border-radius:4px;font-size:9px;padding:4px 7px;text-decoration:none;cursor:pointer}.workspace-filters{display:flex;gap:5px;flex-wrap:wrap}.workspace-filters input{flex:2;min-width:140px}.workspace-filters select{flex:1;min-width:80px}.saved-item,.watch-rule,.watch-alert{border:1px solid #405446;background:#24352b;border-radius:7px;padding:9px;margin:8px 0;overflow-wrap:anywhere}.saved-item>strong,.watch-rule>strong,.watch-alert>strong{font-size:11px}.saved-text{font-size:10px;line-height:1.7;white-space:pre-wrap;overflow-wrap:anywhere;margin:7px 0}.saved-note{font-size:10px;line-height:1.7;white-space:pre-wrap;border-left:2px solid #87aa8b;padding-left:8px}.saved-tags{font-size:9px;color:#c9b77e}.workspace-status{font-size:10px;color:#a7d9a4}.workspace-trash,.watch-add{font-size:10px;border:1px solid #4a6151;border-radius:6px;padding:7px;margin:8px 0}.workspace-trash summary,.watch-add summary{cursor:pointer}.watch-alert[data-unread=true]{border-left:3px solid #b9efad}.opportunity-options{width:100%;display:grid;grid-template-columns:1fr 1fr;gap:5px}.opportunity-options>p{grid-column:1/-1}.growth-chart{width:100%;height:95px;border-bottom:1px solid #657c69;margin:7px 0}.growth-chart polyline{fill:none;stroke:#8bc59a;stroke-width:2}.growth-value{font-size:22px;color:#b9efad}.growth-detail{border-bottom:1px solid #445c4a;padding-bottom:8px}
  .panel-options[open]{max-height:235px;overflow-y:auto;flex-shrink:0}.workspace-view:focus-within{scroll-behavior:auto}
  :host([data-theme=light]) .workspace-input{background:#fff;color:#22332e;border-color:#c7d4c7}:host([data-theme=light]) .saved-item,:host([data-theme=light]) .watch-rule,:host([data-theme=light]) .watch-alert{background:#f5f7f1;border-color:#d7e0d6}:host([data-theme=light]) .small-btn,:host([data-theme=light]) .workspace-link{background:#e4eedf;color:#315847}:host([data-theme=light]) .save-post,:host([data-theme=light]) .growth-btn{color:#3b6e58}:host([data-theme=light]) .save-post[data-saved=true]{color:#977026}:host([data-theme=light]) .saved-tags{color:#806326}:host([data-theme=light]) .workspace-status{color:#31644c}:host([data-theme=light]) .workspace-trash,:host([data-theme=light]) .watch-add{border-color:#ccd9c9}:host([data-theme=light]) .growth-value{color:#31644c}:host([data-theme=light]) .growth-chart polyline{stroke:#31644c}
  
  .panel-options>summary{position:sticky;top:0;z-index:2;background:#18211d}:host([data-theme=light]) .panel-options>summary{background:#fefdfb}
  .mode{display:flex;justify-content:center;align-items:center;gap:4px;font-size:10px;height:25px}.mode-icon{font-size:12px}.mode-label{font-size:9px}
  .filter-summary-label{font-size:10px;font-weight:600}.filter-count{float:right;font-size:9px;color:#7e9b87;margin-right:12px}.filter-section{padding:10px 0;border-bottom:1px solid #405446;min-width:0}.filter-section h3{margin:0 0 7px;font-size:10px;font-weight:650}.filter-sections{display:block;padding:0 10px 8px}.filter-grid{display:grid;grid-template-columns:1fr 1fr;gap:8px}.field-label{display:block;font-size:9px;margin-bottom:4px}.filter-section .sr-only{display:none}.select-wrap{min-width:0}.scope-tabs{gap:5px;margin:0;border:0}.scope-tabs .tab{flex:1;padding:6px 3px;background:#29372e;border:1px solid transparent;border-radius:5px;font-size:10px}.scope-tabs .tab[aria-pressed=true]{background:#35573f;border-color:#709377;color:#dcf0d9}.scope-help{margin:6px 0 9px}.filter-section .metric-help{padding:6px 0 0;font-size:9px;line-height:1.65}.keyword-field{margin:6px 0 10px}.keyword-chips{display:flex;gap:4px;flex-wrap:wrap}.keyword-chip{display:inline-flex;align-items:center;gap:4px;max-width:100%;padding:2px 5px;border:1px solid #58795e;background:#304738;border-radius:5px;font-size:10px;overflow-wrap:anywhere}.chip-remove{padding:0 2px;color:inherit;background:transparent;font-size:12px}.keyword-draft{padding:6px}.filter-section .source-note{margin:5px 0 0}.reading-options{margin:3px 10px 7px;font-size:10px}.reading-options summary{cursor:pointer}.reset-filters{display:block;margin:4px 10px 10px;font-size:10px}.panel-options[open]{max-height:min(380px,55vh);overflow-y:auto}.opportunity-options{display:grid;grid-template-columns:1fr 1fr;gap:7px}.opportunity-options h3,.opportunity-options>p{grid-column:1/-1}.filter-section.opportunity-options .select-wrap{align-self:center}
  .local-data-card{font-size:10px;border:1px solid #4a6151;border-radius:6px;padding:7px;margin:8px 0}.local-data-card summary{cursor:pointer}.local-data-card p{line-height:1.7}.local-badge{font-size:9px;color:#9dc6a6}.export-format{max-width:95px}.detail .quick-excerpt{max-height:75px;overflow:auto}.source-note,.notice{overflow-wrap:anywhere}
  :host([data-theme=light]) .filter-section{border-color:#dce1db}:host([data-theme=light]) .scope-tabs .tab{background:#f1f4ee;color:#60716d}:host([data-theme=light]) .scope-tabs .tab[aria-pressed=true]{background:#e4efdf;border-color:#96b695;color:#315847}:host([data-theme=light]) .keyword-chip{background:#e7efdf;border-color:#bbcfb6;color:#315847}:host([data-theme=light]) .local-data-card{border-color:#ccd9c9}:host([data-theme=light]) .local-badge{color:#477255}
  
  .icon-btn{width:24px;min-width:24px;height:24px;padding:4px;display:grid;place-items:center}.header .actions{gap:3px}.header .icon-btn{width:24px;min-width:24px;height:24px;padding:4px;display:grid;place-items:center;line-height:1;color:#8fa196}.icon-btn svg,.preset-tool svg{display:block;width:16px;height:16px;pointer-events:none}.header .icon-btn:hover,.preset-tool:hover{background:#395140;color:#e5f0df}
  .panel-options>summary{display:flex;align-items:center;gap:12px;min-height:25px;padding:3px 3px}.panel-options>summary:after{display:none!important;content:none!important}.filter-count{float:none;margin:0 0 0 auto;padding:0 3px;line-height:18px}.filter-chevron{flex:none;width:12px;height:12px;display:block;margin-left:4px}.filter-chevron svg{width:12px;height:12px;display:block}.panel-options[open] .filter-chevron{transform:rotate(180deg)}
  .preset-bar{display:grid;grid-template-columns:auto minmax(0,1fr) 24px 24px 24px;gap:4px;align-items:center;flex:none;margin:0 10px 3px;min-height:27px}.preset-label{font-size:9px;max-width:55px;line-height:12px}.preset-select{font-size:10px;height:25px;min-width:0;padding:3px 18px 3px 6px;white-space:nowrap;text-overflow:ellipsis}.preset-tool{width:24px;height:24px;padding:4px;background:transparent;border-radius:5px;color:#b8cfbc;display:grid;place-items:center}.preset-editor{margin:5px 0 8px;padding:8px 10px;background:#25382c;border:1px solid #47624f;border-radius:6px}.preset-editor h3{font-size:11px;margin:0 0 7px}.preset-form .small-btn{margin:5px 5px 0 0}.preset-entry{display:flex;align-items:center;gap:5px;margin:6px 0}.preset-name{flex:1;min-width:0;text-align:left;background:transparent;font-size:11px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.preset-entry .small-btn{flex:none}.preset-bar[data-modified=true] select{border-color:#b99d5e}.option-actions .language-picker{flex:1;min-width:120px;width:auto;max-width:165px}.option-actions .language-picker select{font-size:10px}
  @media(min-width:901px){.radar:not([data-expanded=true]),:host([data-demo=true]) .radar:not([data-expanded=true]){height:min(552px,calc(100dvh - 88px))}}
  :host([data-theme=light]) .preset-tool,:host([data-theme=light]) .header .icon-btn{color:#526c5b}:host([data-theme=light]) .preset-tool:hover,:host([data-theme=light]) .header .icon-btn:hover{background:#e9f0e3;color:#315847}:host([data-theme=light]) .preset-editor{background:#f2f5ec;border-color:#cbd8c4}
  
  .tier-icon{display:inline-flex!important;position:static;grid-column:1;grid-row:2;justify-self:center;align-self:center;pointer-events:auto}.tier-icon svg{width:13px;height:13px}.position{grid-row:1;line-height:14px;text-align:center}.tier-icon.unknown{display:none!important}.tier-icon.normal{color:#a3c3af}.tier-icon.trending{color:#9acaff}.tier-icon.viral{color:#ffbc8a}:host([data-theme=light]) .tier-icon.normal{color:#476254}:host([data-theme=light]) .tier-icon.trending{color:#1761a0}:host([data-theme=light]) .tier-icon.viral{color:#a74512}

  .spotlight-strip{padding:8px 9px;background:linear-gradient(120deg,#809c630a,transparent);border:1px solid #809c632b}.spotlight-heading{align-items:center;gap:6px;margin-bottom:7px;font-size:9px;line-height:15px}.spotlight-actions{display:flex;align-items:center;gap:3px}.spotlight-join{margin-right:3px}.spotlight-previous,.spotlight-next{width:19px;height:19px;display:grid;place-items:center;border:1px solid #809c6333;border-radius:6px;background:transparent;color:inherit;padding:3px}.spotlight-actions svg{width:12px;height:12px;fill:none;stroke:currentColor;stroke-width:1.5;stroke-linecap:round;stroke-linejoin:round}.spotlight-previous:hover,.spotlight-next:hover{background:#809c631b}.spotlight-links{position:relative;overflow:hidden;display:block;margin:0;min-height:64px}.spotlight-pane{display:grid;gap:6px;width:100%}.spotlight-outgoing{position:absolute;inset:0;pointer-events:none}.spotlight-profile,.spotlight-strip[data-preview=true] .spotlight-profile:first-child{display:flex;align-items:center;gap:8px;width:100%;min-height:29px;text-align:left;border:0;padding:0;background:transparent;color:inherit}.spotlight-profile-body{display:block;flex:1;min-width:0}.spotlight-identity-line{display:flex;align-items:baseline;gap:5px;min-width:0;line-height:15px}.spotlight-identity-line strong{font-size:10px;line-height:15px;font-weight:650;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;flex:0 1 auto}.spotlight-handle{font-size:9px;line-height:14px;opacity:.65;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0;flex:0 1 auto}.spotlight-followers{display:block;font-size:8px;line-height:12px;opacity:.7}.spotlight-profile>.spotlight-avatar{display:grid;place-items:center;position:relative;overflow:hidden;flex:none;width:28px;height:28px;line-height:28px;font-size:11px;opacity:1;margin:0;border-radius:50%;background:#4e7860;color:white}.spotlight-profile[data-kind=company_click]>.spotlight-avatar{border-radius:8px;background:#6b7663}.spotlight-avatar img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}.spotlight-initial{font-size:11px;font-weight:650}.spotlight-example-note{font-size:7px;line-height:11px;margin-top:5px;opacity:.55;overflow-wrap:anywhere}.spotlight-profile:hover strong{text-decoration:underline}
  @media(prefers-reduced-motion:reduce){.spotlight-pane{transform:none!important;transition:none!important;animation:none!important}}

  .spotlight-strip{padding:0;border:1px solid #bfd2ba;border-radius:13px;background:#f7faf4;box-shadow:0 3px 12px #28432709;overflow:hidden}.spotlight-heading{margin:0;padding:7px 8px;min-height:38px;opacity:1;gap:5px;background:#eaf2e5;border-bottom:1px solid #d4e1ce}.spotlight-title{display:inline-flex;align-items:center;gap:5px;min-width:0;font-size:10px;line-height:15px;letter-spacing:-.15px;font-weight:700;color:#2e5037;white-space:nowrap}.spotlight-title svg{width:13px;height:13px;flex:none;fill:none;stroke:#568249;stroke-width:1.4;stroke-linejoin:round}.spotlight-actions{flex:none;gap:3px}.spotlight-join{margin:0 3px 0 0;background:#31644b;color:#fff;font-size:10px;line-height:16px;font-weight:650;letter-spacing:0;border:1px solid #2a5942;border-radius:7px;padding:4px 7px;box-shadow:0 1px 3px #234c3020;white-space:nowrap;transition:background-color .16s,box-shadow .16s}.spotlight-join:hover{background:#244f3b;box-shadow:0 2px 5px #234c3030;text-decoration:none}.spotlight-join:focus-visible{outline:2px solid #31644b;outline-offset:2px}.spotlight-previous,.spotlight-next{height:24px;width:19px;border-color:#c3d3bb;background:#f9fcf5;color:#49613f}.spotlight-previous:hover,.spotlight-next:hover{background:#dcebd3}.spotlight-links{margin:8px 10px 7px}.spotlight-profile>.spotlight-profile-body{opacity:1}.spotlight-example-note{margin:0;padding:0 10px 6px;font-size:7px;line-height:11px;color:#68785e;opacity:1}
  :host([data-theme=dark]) .spotlight-strip{background:#1e2c23;border-color:#46634c;box-shadow:0 3px 14px #0002}:host([data-theme=dark]) .spotlight-heading{background:#283a2c;border-color:#3d5540}:host([data-theme=dark]) .spotlight-title{color:#dfecd8}:host([data-theme=dark]) .spotlight-title svg{stroke:#b5d49e}:host([data-theme=dark]) .spotlight-join{background:#c2dda8;color:#203a27;border-color:#cce4b5;box-shadow:0 1px 3px #0003}:host([data-theme=dark]) .spotlight-join:hover{background:#d2e8bb}:host([data-theme=dark]) .spotlight-join:focus-visible{outline-color:#d2e8bb}:host([data-theme=dark]) .spotlight-previous,:host([data-theme=dark]) .spotlight-next{background:#293c2e;color:#d0e2c4;border-color:#4b6751}:host([data-theme=dark]) .spotlight-previous:hover,:host([data-theme=dark]) .spotlight-next:hover{background:#354e3b}:host([data-theme=dark]) .spotlight-example-note{color:#afc1a5}

  /* Floating panel: title-bar movement and native-style edge cursors. */
  .header{cursor:grab;touch-action:none;user-select:none;min-width:0}.header .brand{min-width:0;gap:6px}.header .wordmark{min-width:0}.header .wordmark strong{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.header .actions{flex-shrink:0}.header a,.header button{cursor:pointer}.header:focus-visible{outline:2px solid #86aa79;outline-offset:-3px;border-radius:13px 13px 0 0}.brand-logo{width:30px;height:30px}
  :host([data-manipulating]){user-select:none}:host([data-manipulating=move]) .header{cursor:grabbing}
  .panel-grip{position:absolute;z-index:5;touch-action:none}.panel-grip-n,.panel-grip-s{left:14px;right:14px;height:6px;cursor:ns-resize}.panel-grip-n{top:0}.panel-grip-s{bottom:0}.panel-grip-e,.panel-grip-w{top:14px;bottom:14px;width:6px;cursor:ew-resize}.panel-grip-e{right:0}.panel-grip-w{left:0}.panel-grip-ne,.panel-grip-nw,.panel-grip-se,.panel-grip-sw{width:13px;height:13px}.panel-grip-ne{top:0;right:0;cursor:nesw-resize}.panel-grip-nw{top:0;left:0;cursor:nwse-resize}.panel-grip-se{bottom:0;right:0;cursor:nwse-resize}.panel-grip-sw{bottom:0;left:0;cursor:nesw-resize}.panel-grip-se:after{content:'';position:absolute;right:3px;bottom:3px;width:6px;height:6px;border-right:1.5px solid currentColor;border-bottom:1.5px solid currentColor;border-radius:0 0 2px 0;opacity:.45}.panel-grip:focus-visible{outline:2px solid #86aa79;outline-offset:-2px;border-radius:3px}.panel-grip:hover:after{opacity:1}

  .spotlight-heading{flex-wrap:wrap}.spotlight-actions{margin-left:auto}.spotlight-title{gap:5px;font-size:10px;min-width:0}.spotlight-emphasis{color:#2b6644;background:#dfeccf;padding:1px 4px;border-radius:4px;font-weight:800}.spotlight-collapse{width:19px;height:19px;display:grid;place-items:center;background:transparent;color:#466346;border-radius:5px;padding:3px;flex:none}.spotlight-collapse:hover{background:#dce9d2}.spotlight-collapse svg{transition:transform .18s}.spotlight-strip[data-collapsed=true] .spotlight-heading{border-bottom:0;margin-bottom:0;border-radius:12px}.spotlight-strip[data-collapsed=true]{min-height:0}.spotlight-strip[data-collapsed=true] .spotlight-collapse svg{transform:rotate(180deg)}
  :host([data-theme=dark]) .spotlight-emphasis{background:#405a36;color:#e0f1bd}:host([data-theme=dark]) .spotlight-collapse{color:#d0e2c4}:host([data-theme=dark]) .spotlight-collapse:hover{background:#354e3b}

  /* Spotlight is one paired horizontal row, leaving the main area for posts. */
  .spotlight-strip{border-radius:9px;margin:1px 9px 4px;box-shadow:none}.spotlight-heading{min-height:26px;padding:3px 6px;gap:3px;flex-wrap:nowrap}.spotlight-title{font-size:9px;gap:3px;line-height:13px}.spotlight-title svg{width:11px;height:11px}.spotlight-emphasis{padding:0 3px}.spotlight-actions{gap:2px}.spotlight-join{font-size:9px;line-height:14px;padding:2px 5px;border-radius:5px;margin-right:2px}.spotlight-previous,.spotlight-next,.spotlight-collapse{width:17px;height:18px;padding:2px;border-radius:4px}.spotlight-actions svg{width:11px;height:11px}
  .preset-feedback-toggle{border:0;background:transparent;color:inherit;opacity:.8;text-align:left;padding:2px 9px 5px;font-size:10px;cursor:pointer;text-decoration:underline dotted;text-underline-offset:3px}.preset-feedback{padding:8px;border-radius:7px;background:#809c6312}.preset-feedback .source-note{margin:5px 0}
  .spotlight-links{margin:4px 7px;min-height:0;height:32px}.spotlight-pane{grid-template-columns:minmax(0,1fr) 10px minmax(0,1fr);align-items:center;gap:4px;min-height:32px}.spotlight-profile,.spotlight-strip[data-preview=true] .spotlight-profile:first-child{min-height:28px;gap:4px;min-width:0}.spotlight-profile>.spotlight-avatar{width:21px;height:21px;line-height:21px}.spotlight-profile[data-kind=company_click]>.spotlight-avatar{border-radius:5px}.spotlight-initial{font-size:9px}.spotlight-profile .spotlight-role{display:block;font-size:7px;line-height:10px;letter-spacing:.02em;color:#71806b;opacity:1}.spotlight-profile .spotlight-identity-line{display:block;line-height:13px}.spotlight-profile .spotlight-identity-line strong,.spotlight-profile .spotlight-handle{display:block;font-size:9px;line-height:13px;font-weight:650;opacity:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.spotlight-profile[data-has-handle=true] strong,.spotlight-profile[data-has-handle=false] .spotlight-handle,.spotlight-profile .spotlight-followers{display:none}.spotlight-profile[data-has-handle=true] .spotlight-handle{display:block}.spotlight-relation{font-size:11px;color:#7b9472;text-align:center}.spotlight-example-note{font-size:6px;line-height:9px;padding:0 7px 3px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.spotlight-strip[data-collapsed=true] .spotlight-heading{border-radius:8px}
  :host([data-theme=dark]) .spotlight-profile .spotlight-role{color:#adc1a2}:host([data-theme=dark]) .spotlight-relation{color:#adc1a2}
  .panel-grip-s{height:8px}.panel-grip-s:after{content:'';position:absolute;left:50%;bottom:2px;transform:translateX(-50%);width:24px;height:2px;background:currentColor;border-radius:2px;opacity:.25}.panel-grip-s:hover:after{opacity:.7}
  @media(min-width:901px){.radar:not([data-expanded=true]),:host([data-demo=true]) .radar:not([data-expanded=true]){height:min(740px,calc(100dvh - 88px))}}

  /* Known Spotlight follower counts share the role line; posts keep two lines. */
  .spotlight-role-line{display:flex;align-items:baseline;gap:4px;min-width:0;white-space:nowrap;overflow:hidden}.spotlight-role-line .spotlight-role{flex:none}.spotlight-profile .spotlight-followers{display:block;font-size:8px;line-height:10px;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;opacity:.75;font-variant-numeric:tabular-nums}
  @media(min-width:901px){
    .radar:not([data-expanded=true]),:host([data-demo=true]) .radar:not([data-expanded=true]){height:min(620px,calc(100dvh - 88px))}
    .radar[data-custom-layout=false]:not([data-expanded=true])[data-view=posts],.radar[data-custom-layout=false]:not([data-expanded=true])[data-view=opportunities]{height:auto;max-height:calc(100dvh - 88px)}
    .radar[data-custom-layout=false]:not([data-expanded=true]) .rank-list{flex:0 1 363px;max-height:363px}
  }

  .read-toggle{display:flex;align-items:center;gap:6px;font-size:10px;margin:8px 0}.read-post{display:grid;place-items:center;width:12px;height:14px;padding:0;background:none;color:#829b88}.read-post svg{width:11px;height:11px}.rank-row[data-read=true] .read-post{color:#3b8755}.rank-row[data-read=true] .post-text{opacity:.65}.update-indicator{font-size:8px;line-height:12px;border-radius:4px;padding:2px 4px;background:#cbe4bd;color:#27513a;max-width:48%;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.footer>span{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;flex:1}.footer{gap:5px}.discovery-options .workspace-field{margin:2px 0}:host([data-theme=dark]) .update-indicator{background:#405d3a;color:#e3f0d6}:host([data-theme=light]) .read-post{color:#71896b}:host([data-theme=dark]) .rank-row[data-read=true] .read-post{color:#b6dd9f}


  /* Clear destinations: row bodies locate locally; only the small external arrow opens details. */
  .spotlight-pane{grid-template-columns:minmax(0,1fr) 16px minmax(0,1fr);gap:5px}
  .spotlight-relation{display:grid;place-items:center;justify-self:center;align-self:center;width:16px;height:16px;line-height:1;margin:0;padding:0}
  .spotlight-links{height:38px}.spotlight-pane{min-height:38px}.spotlight-profile[data-has-handle=false] .spotlight-handle,.spotlight-profile[data-kind=company_click][data-has-handle=true] .spotlight-handle{display:block;font-size:8px;line-height:10px;opacity:.75}
  .spotlight-strip[data-has-description=true] .spotlight-links{height:auto;min-height:38px}.spotlight-description{grid-column:1/-1;margin:0;min-width:0;font-weight:400;text-align:left;font-size:10px;line-height:14px;color:inherit;overflow-wrap:anywhere;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}.spotlight-source-kind{flex:none;font-size:8px;line-height:10px;color:#7a9473;opacity:.8}
  .spotlight-person{display:flex;align-items:center;gap:2px;min-width:0}.spotlight-person>.spotlight-profile{flex:1;min-width:0}.spotlight-extra{flex:none;width:14px;height:22px;padding:0;border:0;background:transparent;color:inherit;font:10px system-ui;cursor:pointer;opacity:.7}.spotlight-extra:hover,.spotlight-extra:focus-visible{opacity:1;outline:1px solid #709377;border-radius:3px}.spotlight-profile[data-kind=company_click][data-has-handle=true] strong{display:block}
  button.spotlight-profile{cursor:pointer}button.spotlight-profile:hover .spotlight-handle,button.spotlight-profile:hover strong,button.spotlight-profile:focus-visible .spotlight-handle,button.spotlight-profile:focus-visible strong{text-decoration:underline;text-underline-offset:2px;text-decoration-thickness:1px}
  button.spotlight-profile:focus-visible{outline:2px solid #6c9578;outline-offset:2px;border-radius:4px}
  .spotlight-source{display:block;font-size:7px;line-height:9px;color:#7f9786;padding:0 7px 2px}.spotlight-source[hidden]{display:none}.spotlight-invitation{margin:3px 6px 4px;font-size:9px;line-height:1.35;color:#9fb3a3}.spotlight-strip[data-invitation=true] .spotlight-links{height:auto;min-height:0}.spotlight-strip[data-invitation=true] .spotlight-example-note{display:none}:host([data-theme=light]) .spotlight-invitation{color:#526b59}
  .spotlight-recruitment{position:relative;display:flex;flex-direction:column;justify-content:center;width:100%;height:32px;min-width:0;border:0;border-radius:4px;padding:0 19px 0 2px;background:transparent;color:inherit;text-align:left;cursor:pointer}.spotlight-recruitment strong{display:block;font-size:10px;line-height:15px;font-weight:700;color:#c2dda8;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:100%}.spotlight-recruitment small{display:block;font-size:8px;line-height:12px;color:#afc1b4;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:100%}.spotlight-recruitment-arrow{position:absolute;right:3px;top:8px;font-size:13px;line-height:16px}.spotlight-recruitment:hover strong{text-decoration:underline;text-underline-offset:2px}.spotlight-recruitment:focus-visible{outline:2px solid #6c9578;outline-offset:-2px}:host([data-theme=light]) .spotlight-recruitment strong{color:#2b6644}:host([data-theme=light]) .spotlight-recruitment small{color:#526b59}
  @keyframes spotlight-arrive{from{opacity:.4;transform:translateX(6px)}to{opacity:1;transform:translateX(0)}}.spotlight-pane,.spotlight-recruitment{animation:spotlight-arrive .22s ease-out}@media(prefers-reduced-motion:reduce){.spotlight-pane,.spotlight-recruitment{animation:none}}
  .rank-open{display:inline-grid;place-items:center;flex:none;width:14px;height:14px;padding:1px;margin-left:3px;background:none;color:#8ca393;border-radius:3px;vertical-align:middle}
  .rank-open svg{width:11px;height:11px}.rank-open:hover,.rank-open:focus-visible{color:#d4edcf;background:#54755740}.rank-open:focus-visible{outline:1px solid currentColor;outline-offset:1px}
  .growth-btn{display:inline-grid;place-items:center}.growth-btn svg{width:12px;height:12px}.growth-btn[data-growth-status=pending],.growth-btn[data-growth-status=waiting]{opacity:.65}
  .rate-pending{max-width:68px}:host([data-theme=light]) .rank-open{color:#5d7865}:host([data-theme=light]) .rank-open:hover,:host([data-theme=light]) .rank-open:focus-visible{color:#27583b;background:#e0edda}

  .language-picker{position:relative}.option-actions .language-picker select{appearance:none;-webkit-appearance:none;min-width:0;height:28px;line-height:16px;padding:5px 30px 5px 8px;white-space:nowrap;text-overflow:ellipsis;overflow:hidden}.language-select-arrow{position:absolute;right:9px;top:50%;transform:translateY(-50%);width:12px;height:12px;pointer-events:none;color:inherit}.language-select-arrow svg{display:block;width:12px;height:12px}
  .preset-label{font-size:8px;max-width:66px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}

  /* Constant placement geometry: cards move inside; the post list never follows their content height. */
  .spotlight-strip{position:relative;box-sizing:border-box;display:flex;flex-direction:column;flex:none;height:96px;min-height:96px;max-height:96px;padding:0 0 9px}
  .spotlight-strip .spotlight-heading{flex:0 0 26px;height:26px;min-height:26px;max-height:26px}
  .spotlight-strip .spotlight-links,.spotlight-strip[data-has-description=true] .spotlight-links,.spotlight-strip[data-invitation=true] .spotlight-links{position:relative;flex:1 1 auto;min-height:0;height:auto;margin:3px 7px;overflow:hidden}
  .spotlight-strip .spotlight-pane{height:100%;min-height:0;grid-template-rows:26px 26px;align-content:start;gap:1px 5px;animation:none}
  .spotlight-strip .spotlight-profile{min-height:26px;gap:8px}
  .spotlight-strip .spotlight-profile-body{padding-left:1px}
  .spotlight-strip .spotlight-role-line{line-height:11px}
  .spotlight-strip .spotlight-profile .spotlight-role{font-size:9px;line-height:11px;font-weight:650;color:#526b59}
  .spotlight-strip .spotlight-source-kind{font-size:10px;line-height:11px;font-weight:700;color:#526b59;opacity:1}
  .spotlight-strip .spotlight-identity-line{line-height:14px}
  .spotlight-strip .spotlight-profile .spotlight-identity-line strong,.spotlight-strip .spotlight-profile .spotlight-identity-line .spotlight-handle{font-size:11px;line-height:14px;font-weight:700;opacity:1}
  :host([data-theme=dark]) .spotlight-strip .spotlight-role,:host([data-theme=dark]) .spotlight-strip .spotlight-source-kind{color:#afc1a5}
  .spotlight-strip .spotlight-profile[data-has-handle=true] strong{display:none}
  .spotlight-strip .spotlight-profile[data-kind=company_click][data-has-handle=true] .spotlight-handle{font-size:11px;line-height:14px;font-weight:700}
  .spotlight-strip .spotlight-description{height:26px;max-height:26px;line-height:13px}
  .spotlight-strip .spotlight-source,.spotlight-strip .spotlight-example-note{position:absolute;bottom:1px;left:0;right:0;height:8px;padding:0 7px;margin:0;font-size:7px;line-height:8px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .spotlight-strip[data-preview=true] .spotlight-source,.spotlight-strip:not([data-preview=true]) .spotlight-example-note{display:none}
  .spotlight-strip .spotlight-recruitment{display:grid;grid-template-columns:26px minmax(0,1fr) auto;align-items:center;gap:7px;height:100%;padding:4px 6px;border:1px solid #496247;border-radius:6px;background:linear-gradient(110deg,#2c3e2c,#23332a);animation:none}
  .spotlight-invite-mark{width:26px;height:26px;display:grid;place-items:center;border-radius:8px;background:#3b5433;color:#d7eabd}
  .spotlight-invite-mark svg{width:15px;height:15px;fill:none;stroke:currentColor;stroke-width:1.5;stroke-linecap:round;stroke-linejoin:round}
  .spotlight-invite-copy{display:grid;gap:2px;min-width:0}
  .spotlight-strip .spotlight-recruitment strong{font-size:10px;line-height:13px}
  .spotlight-strip .spotlight-recruitment small{font-size:8px;line-height:11px;white-space:normal;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow:hidden}
  .spotlight-free-badge{font-size:8px;line-height:13px;font-weight:700;padding:1px 5px;border:1px solid #5c7850;border-radius:9px;background:#405b34;color:#e3f1d6;white-space:nowrap}
  :host([data-theme=light]) .spotlight-strip .spotlight-recruitment{background:linear-gradient(110deg,#e8f1df,#f7faf3);border-color:#c8d9be}
  :host([data-theme=light]) .spotlight-invite-mark{background:#d6e7ca;color:#316447}
  :host([data-theme=light]) .spotlight-free-badge{background:#dcebcf;border-color:#b5ce9f;color:#2d5b3e}
  .spotlight-strip .spotlight-invitation{margin:0;padding:3px;font-size:9px;line-height:12px;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:4;overflow:hidden}
  .spotlight-strip[data-collapsed=true]{height:28px;min-height:28px;max-height:28px;padding:0}
  .spotlight-strip[data-collapsed=true] .spotlight-links,.spotlight-strip[data-collapsed=true] .spotlight-source,.spotlight-strip[data-collapsed=true] .spotlight-example-note{display:none}

  .spotlight-strip[hidden]{display:none}

  .spotlight-strip .spotlight-role-line .spotlight-handle{font-size:7px;line-height:10px;font-weight:400;flex:1;min-width:0}
`;
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, {once: true}); else init();
})();

