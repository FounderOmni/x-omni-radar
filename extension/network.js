/* Passive, local observer. No new requests, authentication headers or cookies. */
(() => {
  'use strict';
  if (window.__xSignalNetworkInstalled) return;
  window.__xSignalNetworkInstalled = true;
  const CHANNEL = 'x-signal-radar:v1';
  const buffer = new Map();
  let enabled = true, ready = false;
  const privateRoute = () => /^\/(compose|messages|i\/chat|i\/grok|settings|i\/flow|login|logout|account\/access)(\/|$)/.test(location.pathname);
  const allowed = raw => {
    try {
      const u = new URL(raw, location.origin);
      return ['x.com', 'twitter.com'].includes(u.hostname) && /\/graphql\//.test(u.pathname) &&
        /\/(HomeTimeline|HomeLatestTimeline|UserTweets|UserTweetsAndReplies|UserMedia|SearchTimeline|TweetDetail|TweetResultByRestId|ListLatestTweetsTimeline|Likes|Bookmarks)$/.test(u.pathname);
    } catch {return false;}
  };
  // Self-contained MAIN-world projection. The isolated core validates again.
  // Do not depend on globals belonging to X or on shared-file injection order.
  function extract(payload) {
    const posts = new Map(), visited = new WeakSet(); let nodes = 0;
    function walk(value, depth = 0) {
      if (!value || typeof value !== 'object' || depth > 45 || nodes++ > 60000 || visited.has(value)) return;
      visited.add(value);
      const l = value.legacy, u = value.core?.user_results?.result;
      if (value.rest_id && l && u && (typeof l.full_text === 'string' || value.note_tweet)) {
        const ul = u.legacy || {}, uc = u.core || {};
        posts.set(String(value.rest_id), {
          id: String(value.rest_id), text: String(value.note_tweet?.note_tweet_results?.result?.text || l.full_text || '').slice(0, 16000),
          createdAt: Date.parse(l.created_at), replyTo: l.in_reply_to_status_id_str || null,
          kind: l.retweeted_status_result || l.retweeted_status_id_str ? 'repost' : l.in_reply_to_status_id_str || l.in_reply_to_user_id_str ? 'reply' : l.is_quote_status || value.quoted_status_result ? 'quote' : 'post',
          isReply: Boolean(l.in_reply_to_status_id_str || l.in_reply_to_user_id_str),
          author: {id: String(u.rest_id || uc.screen_name || ul.screen_name || ''), handle: uc.screen_name || ul.screen_name,
            name: uc.name || ul.name, createdAt: Date.parse(uc.created_at || ul.created_at), followers: ul.followers_count,
            following: ul.friends_count, statuses: ul.statuses_count, automated: u.is_automated === true || u.automated === true},
          metrics: {views: value.views?.count, likes: l.favorite_count, reposts: l.retweet_count, replies: l.reply_count, quotes: l.quote_count, bookmarks: l.bookmark_count}, source: 'network'
        });
      }
      for (const v of Object.values(value)) {
        if (Array.isArray(v)) for (const item of v) walk(item, depth + 1);
        else if (v && typeof v === 'object') walk(v, depth + 1);
      }
    }
    walk(payload); return [...posts.values()].slice(0, 500);
  }
  function accept(payload) {
    if (!enabled || privateRoute()) return;
    try {
      const posts = extract(payload);
      if (!ready) {
        for (const p of posts) {buffer.delete(p.id); buffer.set(p.id, p);}
        while (buffer.size > 500) buffer.delete(buffer.keys().next().value);
      } else if (posts.length) window.postMessage({channel: CHANNEL, type: 'posts', posts}, location.origin);
    } catch { /* An observer must never interrupt X. */ }
  }
  window.addEventListener('message', event => {
    if (event.source !== window || event.origin !== location.origin || event.data?.channel !== CHANNEL) return;
    if (event.data.type === 'hello') {
      ready = true;
      if (enabled && !privateRoute() && buffer.size) window.postMessage({channel: CHANNEL, type: 'posts', posts: [...buffer.values()]}, location.origin);
      buffer.clear();
    }
    if (event.data.type === 'control' && typeof event.data.enabled === 'boolean') {
      enabled = event.data.enabled;
      if (!enabled) buffer.clear();
    }
    if (event.data.type === 'clear') buffer.clear();
  });
  const originalFetch = window.fetch;
  window.fetch = function (...args) {
    const responsePromise = Reflect.apply(originalFetch, this, args);
    const request = args[0];
    const url = typeof request === 'string' ? request : request?.url || String(request);
    if (enabled && !privateRoute() && allowed(url)) responsePromise.then(response => {
      if (!response.ok || Number(response.headers.get('content-length')) > 8e6) return;
      const copy = response.clone();
      copy.text().then(text => {if (text.length <= 8e6) accept(JSON.parse(text));}).catch(() => {});
    }).catch(() => {});
    return responsePromise;
  };
  const originalSend = XMLHttpRequest.prototype.send;
  XMLHttpRequest.prototype.send = function (...args) {
    this.addEventListener('load', () => {
      if (!enabled || privateRoute() || !allowed(this.responseURL)) return;
      try {
        if (this.responseType === 'json') accept(this.response);
        else if ((!this.responseType || this.responseType === 'text') && this.responseText.length <= 8e6) accept(JSON.parse(this.responseText));
      } catch { /* Non-JSON and changed schemas are ignored. */ }
    }, {once: true});
    return Reflect.apply(originalSend, this, args);
  };
})();
