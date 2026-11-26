/* X Signal Radar. Original implementation; no external model or remote rules. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.XSignalCore = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  const HOUR = 3600000;
  const DEFAULTS = Object.freeze({enabled: true, panelOpen: true, expandedView: false, badges: true, language: 'auto', theme: 'light', quickMode: false, showSignals:false, quickFilter: 'all', sort: 'average', scope: 'page', maxAgeHours: 48, hideHighRisk: false, trending: 1000, viral: 10000,includeKeywords:'',excludeKeywords:'',contentLanguage:'any',contentType:'any',opportunityHours:2,opportunityReplies:20,opportunityRate:100,opportunityMetric:'average',desktopAlerts:false,spotlightPreview:false,spotlightCollapsed:false,activePresetId:'',followerMin:0,followerMax:0,minViewsPerFollower:0,minRate:0,maxPerAuthor:0,hideRead:false});
  const count = value => value !== null && value !== undefined && value !== '' && Number.isFinite(Number(value)) && Number(value) >= 0 ? Number(value) : null;
  function sanitizeSettings(input = {}) {
    const out = {...DEFAULTS};
    for (const key of ['enabled', 'panelOpen', 'expandedView', 'badges', 'quickMode', 'showSignals', 'hideHighRisk','desktopAlerts','spotlightCollapsed','hideRead']) if (typeof input[key] === 'boolean') out[key] = input[key];
    // Retired AI preferences cannot re-enable a removed feature after upgrade.
    out.showSignals=false;out.quickMode=false;out.hideHighRisk=false;out.quickFilter='all';
    if (['auto',...["en","zh-CN","zh-TW","es","pt-BR","fr","de","ja","ko","it"]].includes(input.language)) out.language = input.language;
    if(typeof input.activePresetId==='string'&&/^[a-zA-Z0-9_-]{1,80}$/.test(input.activePresetId))out.activePresetId=input.activePresetId;
    if (['dark', 'light'].includes(input.theme)) out.theme = input.theme;
    
    if (['average', 'observed'].includes(input.sort)) out.sort = input.sort;
    if (['page', 'viewport'].includes(input.scope)) out.scope = input.scope;
    if ([.5,1,2,6,24,48,168,0].includes(input.maxAgeHours)) out.maxAgeHours = input.maxAgeHours;
    for(const k of ['includeKeywords','excludeKeywords'])if(typeof input[k]==='string')out[k]=input[k].slice(0,256);
    if(typeof input.contentLanguage==='string'&&(['any','other'].includes(input.contentLanguage)||/^[a-z]{2,3}(?:-[a-z0-9]{2,8})?$/i.test(input.contentLanguage)))out.contentLanguage=input.contentLanguage.toLowerCase();
    if(['any','image','video','link','text'].includes(input.contentType))out.contentType=input.contentType;
    for(const [k,lo,hi]of [['opportunityHours',.5,24],['opportunityReplies',0,1000],['opportunityRate',0,100000000]])if(Number.isFinite(input[k]))out[k]=Math.max(lo,Math.min(hi,input[k]));
    for(const [k,max]of [['followerMin',1e12],['followerMax',1e12],['minViewsPerFollower',1e6],['minRate',1e9]])if(Number.isFinite(input[k]))out[k]=Math.max(0,Math.min(max,input[k]));
    if([0,1,2,3,5].includes(input.maxPerAuthor))out.maxPerAuthor=input.maxPerAuthor;
    if(['average','observed'].includes(input.opportunityMetric))out.opportunityMetric=input.opportunityMetric;
    return out;
  }
  function parseCount(raw) {
    if (typeof raw === 'number') return count(raw);
    if (typeof raw !== 'string' || !raw.trim()) return null;
    const s = raw.replace(/[\u00a0\u202f]/g, ' ').trim();
    const m = s.match(/(\d[\d.,\s]*)(万|萬|亿|億|千|[kmb])?/i);
    if (!m) return null;
    const unit = (m[2] || '').toLowerCase();
    let n = m[1].replace(/\s/g, '');
    // Prefer accessible full counts. Ambiguous locale abbreviations are estimates.
    if (unit) n = n.replace(/,(?=\d{1,2}$)/, '.').replace(/,/g, '');
    else n = n.replace(/[,.]/g, '');
    const factor = {k: 1e3, m: 1e6, b: 1e9, '千': 1e3, '万': 1e4, '萬': 1e4, '亿': 1e8, '億': 1e8}[unit] || 1;
    return count(Number(n) * factor);
  }
  function formatCount(n) {
    if (!Number.isFinite(n)) return '—';
    if (n >= 1e6) return (n / 1e6).toFixed(n >= 1e7 ? 0 : 1) + 'M';
    if (n >= 1e4) return (n / 1e3).toFixed(0) + 'K';
    if (n >= 1e3) return (n / 1e3).toFixed(1) + 'K';
    return Math.round(n).toLocaleString('en-US');
  }
  function formatRate(n){
    if(typeof n!=='number'||!Number.isFinite(n)||n<0)return '—';
    const round=value=>Number(value.toFixed(1)).toString();
    if(n>=999950)return round(n/1e6)+'m';
    if(n>=1000)return round(n/1000)+'k';
    return String(Math.round(n));
  }
  function formatNumber(n, locale = 'en') {
    return Number.isFinite(n) ? Math.round(n).toLocaleString(locale, {maximumFractionDigits: 0}) : '—';
  }
  function normalizePost(input) {
    if (!input || !/^\d{1,25}$/.test(String(input.id))) return null;
    const handle = String(input.author?.handle || '').replace(/^@/, '').slice(0, 30);
    if (!/^[\w]{1,30}$/.test(handle)) return null;
    const kind = ['post','reply','quote','repost','unknown'].includes(input.kind) ? input.kind : input.isReply === true || /^\d{1,25}$/.test(String(input.replyTo)) ? 'reply' : input.isReply === false ? 'post' : 'unknown';
    const post = {
      id: String(input.id), text: String(input.text || '').slice(0, 16000),
      createdAt: count(input.createdAt), replyTo: /^\d{1,25}$/.test(String(input.replyTo)) ? String(input.replyTo) : null,
      kind, isReply: kind === 'reply', timeIsAction: input.timeIsAction !== false && kind !== 'repost',
      author: {id: String(input.author.id || handle).slice(0, 40), handle, name: String(input.author.name || handle).slice(0, 100),
        createdAt: count(input.author.createdAt), followers: count(input.author.followers), following: count(input.author.following),
        statuses: count(input.author.statuses), automated: input.author.automated === true},
      language:typeof input.language==='string'&&/^[a-z]{2,3}(?:-[a-z0-9]{2,8})?$/i.test(input.language)?input.language.toLowerCase():null,
      media:Object.fromEntries(['image','video','link'].map(k=>[k,typeof input.media?.[k]==='boolean'?input.media[k]:null])),
      metrics: {}, source: input.source === 'network' ? 'network' : 'dom'
    };
    for (const key of ['views', 'likes', 'reposts', 'replies', 'quotes', 'bookmarks']) post.metrics[key] = count(input.metrics?.[key]);
    return post;
  }
  function extractTweets(payload) {
    const posts = new Map(), visited = new WeakSet();
    let nodes = 0;
    function walk(value, depth = 0) {
      if (!value || typeof value !== 'object' || depth > 45 || nodes++ > 60000 || visited.has(value)) return;
      visited.add(value);
      const legacy = value.legacy;
      if (value.rest_id && legacy && (typeof legacy.full_text === 'string' || value.note_tweet)) {
        const user = value.core?.user_results?.result;
        if (user) {
          const ul = user.legacy || {}, uc = user.core || {};
          const p = normalizePost({id: value.rest_id,
            text: value.note_tweet?.note_tweet_results?.result?.text || legacy.full_text,
            createdAt: Date.parse(legacy.created_at), replyTo: legacy.in_reply_to_status_id_str,
            kind: legacy.retweeted_status_result || legacy.retweeted_status_id_str ? 'repost' : legacy.in_reply_to_status_id_str || legacy.in_reply_to_user_id_str ? 'reply' : legacy.is_quote_status || value.quoted_status_result ? 'quote' : 'post',
            isReply: Boolean(legacy.in_reply_to_status_id_str || legacy.in_reply_to_user_id_str),language:legacy.lang,
            media:{image:legacy.entities?Boolean((legacy.extended_entities?.media||legacy.entities.media||[]).some(m=>m.type==='photo')):null,video:legacy.entities?Boolean((legacy.extended_entities?.media||legacy.entities.media||[]).some(m=>['video','animated_gif'].includes(m.type))):null,link:legacy.entities?Boolean(legacy.entities.urls?.some(x=>/^https?:\/\//.test(x.expanded_url||x.url||''))):null},
            author: {id: user.rest_id, handle: uc.screen_name || ul.screen_name, name: uc.name || ul.name,
              createdAt: Date.parse(uc.created_at || ul.created_at), followers: ul.followers_count ?? user.public_metrics?.followers_count,
              following: ul.friends_count, statuses: ul.statuses_count,
              automated: user.is_automated === true || user.automated === true},
            metrics: {views: value.views?.count, likes: legacy.favorite_count, reposts: legacy.retweet_count,
              replies: legacy.reply_count, quotes: legacy.quote_count, bookmarks: legacy.bookmark_count}, source: 'network'});
          if (p) posts.set(p.id, p);
        }
      }
      for (const v of Object.values(value)) {
        if (Array.isArray(v)) for (const item of v) walk(item, depth + 1);
        else if (v && typeof v === 'object') walk(v, depth + 1);
      }
    }
    walk(payload);
    return [...posts.values()].slice(0, 500);
  }
  // Stable product tiers. Missing or invalid metrics never imply Normal.
  function velocityTier(value){return typeof value!=='number'||!Number.isFinite(value)||value<0?'unknown':value>=10000?'viral':value>=1000?'trending':'normal';}
  function viralMetrics(post, now = Date.now(), settings = DEFAULTS) {
    const ageHours = post.createdAt == null ? null : (now - post.createdAt) / HOUR;
    const eligible = ageHours != null && ageHours >= 2 / 60 && post.metrics.views != null;
    const average = eligible ? post.metrics.views / ageHours : null;
    const m = post.metrics;
    const engagements = (m.likes || 0) + (m.reposts || 0) + (m.replies || 0) + (m.quotes || 0);
    const engagementRate = m.views > 0 ? engagements / m.views : null;
    let observed = null, intervalMinutes = null;
    const samples = post.samples || [];
    const latest = samples.at(-1);
    if (latest && latest.at<=now && now - latest.at <= 5 * 60000) {
      const baseline = samples.find(s => latest.at - s.at >= 60000 && latest.at - s.at <= 30 * 60000);
      if (baseline && latest.views >= baseline.views) {
        observed = (latest.views - baseline.views) * HOUR / (latest.at - baseline.at);
        intervalMinutes = (latest.at - baseline.at) / 60000;
      }
    }
    const tier = velocityTier(average);
    return {ageHours,eligible,average,observed,intervalMinutes,tier,engagementRate};
  }

  class RadarStore {
    constructor(limit = 2500) {this.limit = limit; this.posts = new Map();}
    upsert(raw, now = Date.now()) {
      const p = normalizePost(raw);
      if (!p) return null;
      const old = this.posts.get(p.id);
      if (old) {
        for (const key of Object.keys(p.metrics)) {
          // Exact network counts take precedence over rounded DOM counts.
          if (p.metrics[key] == null || (p.source === 'dom' && old.source === 'network'&&!(key==='views'&&raw.viewsExact===true&&p.metrics.views>=old.metrics.views))) p.metrics[key] = old.metrics[key];
        }
        p.author = {...old.author, ...Object.fromEntries(Object.entries(p.author).filter(([,v]) => v != null && v !== ''))};
        if (p.source === 'dom' && old.source === 'network') p.author = old.author;
        if (!p.text || (p.source === 'dom' && old.text.length > p.text.length)) p.text = old.text;
        p.createdAt ??= old.createdAt;
        p.language ??=old.language;
        for(const k of ['image','video','link'])p.media[k]??=old.media?.[k]??null;
        if(raw.source==='dom'&&old.source==='network'){p.language=old.language||p.language;for(const k of ['image','video','link'])if(old.media?.[k]!=null)p.media[k]=old.media[k];}
        p.replyTo ??= old.replyTo;
        if (p.kind === 'unknown' && old.kind !== 'unknown') p.kind = old.kind;
        p.isReply = p.kind === 'reply';
        if(old.timeIsAction===false)p.timeIsAction=false;
        if (old.source === 'network') p.source = 'network';
      }
      p.samples = old?.samples ? [...old.samples] : [];
      // Unchanged DOM text is not a fresh measurement. Changed full DOM counts
      // can supply a new observation; abbreviated labels never do.
      const domChanged=raw.source==='dom'&&raw.viewsExact===true&&p.metrics.views===count(raw.metrics?.views)&&p.metrics.views!==old?.metrics.views;
      if ((raw.source === 'network'||domChanged) && p.metrics.views != null && (!p.samples.length || now - p.samples.at(-1).at >= 15000)) {
        if (p.samples.at(-1)?.views > p.metrics.views) p.samples = [];
        p.samples.push({at: now, views: p.metrics.views,source:raw.source==='network'?'network':'dom-exact'});
        p.samples = p.samples.filter(s => now - s.at <= 30 * 60000).slice(-120);
      }
      p.seenAt = now;
      this.posts.delete(p.id); this.posts.set(p.id, p);
      while (this.posts.size > this.limit) this.posts.delete(this.posts.keys().next().value);
      return p;
    }
    get(id) {return this.posts.get(String(id));}
    clear() {this.posts.clear();}
    rank(ids,settings=DEFAULTS,now=Date.now()){
      const key=settings.sort==='observed'?'observed':'average';
      return [...new Set(ids)].map(id=>this.get(id)).filter(Boolean).map(post=>({post,viral:viralMetrics(post,now,settings)}))
        .filter(r=>r.viral.ageHours!=null&&r.viral.ageHours>=0&&(!settings.maxAgeHours||r.viral.ageHours<=settings.maxAgeHours))
        .sort((a,b)=>(b.viral[key]??-1)-(a.viral[key]??-1)||(b.post.createdAt||0)-(a.post.createdAt||0));
    }
  }

  return {DEFAULTS, HOUR, velocityTier, sanitizeSettings, parseCount, formatCount, formatRate, formatNumber, normalizePost, extractTweets, viralMetrics, RadarStore};
});
