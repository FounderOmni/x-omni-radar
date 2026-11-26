(() => {
  'use strict';
  const now = Date.now(), H = 3600000;
  const base = (id, handle, name, text, hours, views, likes, reposts, replies) => ({id, text, createdAt: now - hours * H,
    author: {id: handle, handle, name, createdAt: now - 500 * 24 * H, followers: 8500, following: 600},
    metrics: {views, likes, reposts, replies, quotes: 8, bookmarks: 25}, kind:'post', source: 'network'});
  const posts = [
    base('2100000000000000001', 'lin_builds', '林 · Build in public', '做了一个小实验：把复杂的产品分析压缩成一个能直接动手的界面。\n\n好的工具，应该让你少切一个标签页，多看懂一点。', 2.4, 186000, 4300, 980, 216),
    base('2100000000000000002', 'research_notes', 'Research Notes', '我们常把「像 AI」和「自动化」混在一起。\n\n但这其实是两个问题：一段文字如何产生，一个账号如何运作。行为证据应该和内容线索分开展示。', 3.2, 121000, 1900, 420, 93),
    base('2100000000000000003', 'daily_insight', 'Daily Insight', 'Every builder needs to hear this: consistency is the secret to growth. Save this post and follow for more insights.', 1.3, 15800, 61, 3, 86),
    base('2100000000000000004', 'studio_chen', 'Chen / Studio', '新项目的第一个周末：没有发布大功能，只修了几个让人困惑的小地方。\n\n用户说「终于顺手了」的时候，比任何增长曲线都开心。', 4.5, 21700, 682, 53, 37),
    base('2100000000000000005', 'dev_journal', 'Developer Journal', '浏览量每小时增长多少，和发布以来平均每小时有多少浏览量，并不是同一个指标。\n\n一个看近期变化，一个看累计表现。两者都值得看。', 6.1, 16500, 241, 48, 19),
    base('2100000000000000006', 'mira_reads', 'Mira', '今天收藏的一句话：\n把注意力留给那些真正带来新信息的人。', 9.5, 2700, 143, 12, 8)
  ];
  const pattern = posts[2].text;
  const endings=['happy to meet fellow builders','looking forward to exchanging ideas','excited to see your progress','glad to hear more details','keep sharing what you build','hope we can learn together'];
  const history = Array.from({length: 14}, (_, i) => ({...base(String(2101000000000000000n + BigInt(i)), 'daily_insight', 'Daily Insight',
    `Your project ${i} explores topic ${i*i} with a detailed approach for its audience. ${endings[i%endings.length]}.`, 1.3 + (i + 1) / 6, 100, 1, 0, 0),kind:'reply',isReply:true,replyTo:String(3000+i)}));
  const root = document.getElementById('posts');
  function node(tag, text, attrs = {}) {const e = document.createElement(tag); if (text) e.textContent = text; for (const [k,v] of Object.entries(attrs)) e.setAttribute(k,v); return e;}
  function article(p, visual = false) {
    const row = node('article', '', {class: 'post', 'data-testid': 'tweet', id: 'post-' + p.id});
    const avatar = node('div', p.author.name[0], {class: 'post-avatar'}); const content = node('div', '', {class: 'post-content'});
    const head = node('div', '', {class: 'post-head', 'data-testid': 'User-Name'});
    head.append(node('strong', p.author.name), node('a', '@' + p.author.handle, {href: '/' + p.author.handle}));
    const permalink = node('a', '', {href: `/${p.author.handle}/status/${p.id}`}); permalink.append(node('time', `${Math.round((now - p.createdAt) / H)}小时`, {datetime: new Date(p.createdAt).toISOString()})); head.append(permalink);
    const header = node('div', '', {class:'post-header'}); header.append(head, node('button', '···', {class: 'more', 'data-testid':'caret', 'aria-label':'Post menu'}));
    content.append(header, node('div', p.text, {'data-testid': 'tweetText'}));
    if (visual) {
      const v = node('div', '', {class: 'post-visual'}); v.append(node('span', 'A LITTLE LESS NOISE.'), node('h3', 'Make room\nfor the signal.'), node('p', '观察趋势，也看清趋势背后的人。'));
      const bars = node('div', '', {class: 'bars'}); [9,14,19,18,28,34,45].forEach(h => {const i = node('i'); i.style.height = h + 'px'; bars.append(i);}); v.append(bars); content.append(v);
    }
    const group = node('div', '', {role: 'group'});
    for (const [key, symbol, testid] of [['replies', '♧', 'reply'], ['reposts', '⇄', 'retweet'], ['likes', '♡', 'like']]) group.append(node('button', `${symbol} ${p.metrics[key]}`, {'data-testid': testid, 'aria-label': `${p.metrics[key]} ${key}`}));
    group.append(node('a', `▥ ${XSignalCore.formatCount(p.metrics.views)}`, {href: `/${p.author.handle}/status/${p.id}/analytics`, 'aria-label': `${p.metrics.views} views`}));
    group.append(node('button', '↥', {'aria-label': '演示分享按钮'}));
    content.append(group); row.append(avatar, content); return row;
  }
  posts.forEach((p,i) => root.append(article(p, i === 0)));
  function publish() {window.postMessage({channel: 'x-signal-radar:v1', type: 'posts', posts: [...posts, ...history]}, location.origin);}
  publish(); window.addEventListener('message', e => {if (e.source === window && e.data?.type === 'hello' && e.data.channel === 'x-signal-radar:v1') publish();});
  document.getElementById('refresh-demo').addEventListener('click', () => {
    posts.forEach((p,i) => {p.metrics.views += (6 - i) * 1200; const a = document.querySelector(`#post-${p.id} a[href$="/analytics"]`); a.textContent = `▥ ${XSignalCore.formatCount(p.metrics.views)}`; a.setAttribute('aria-label', `${p.metrics.views} views`);}); publish();
    const b = document.getElementById('refresh-demo'); b.textContent = '已更新 · 间隔 ≥60 秒可见观测增速';
  });
  let serial = 10;
  document.getElementById('add-post').addEventListener('click', () => {
    const p = base(String(2100000000000000000n + BigInt(serial++)), 'fresh_signal', 'Fresh Signal', '一条刚刚加入信息流的新帖子。热榜会自动重新排序，点击榜单中的文字可以定位到它。', .2, 32000, 2500, 400, 120);
    posts.push(p); root.prepend(article(p)); publish();
  });
})();
