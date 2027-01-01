(function () {
  'use strict';
  const D = BM_DATA;
  const app = document.getElementById('app');
  const esc = BM.esc;

  function page(o, html) {
    document.title = o.title;
    app.innerHTML = BM.chrome(o) + '<div class="br-page site-' + o.site + '">' + html + '</div>';
    BM.bindChrome();
    window.scrollTo(0, 0);
  }
  const plain = s => String(s || '').replace(/<[^>]+>/g, '').replace(/\[\[|\]\]|\{\{|\}\}/g, '');
  const hid = s => String(s).split('').reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 99991, 7);
  const wOrder = W => W.diaries.map((x, k) => k).sort((a, b) => String(W.diaries[a].d).localeCompare(String(W.diaries[b].d)) || a - b);
  function bindZoom() {
    app.querySelectorAll('[data-zimg]').forEach(el => el.addEventListener('click', () => BM.show('<img src="' + el.getAttribute('data-zimg') + '" alt="" style="max-width:90vw;max-height:80vh;display:block">', el.getAttribute('data-cap') || '')));
  }

  function findGroup(q) {
    const v = BM.norm(q);
    if (!v) return null;
    return D.webSearch.find(g => g.words.some(w => BM.norm(w) === v) && (!g.req || BM.cond(g.req))) || null;
  }
  const searchBox = (q, big) => '<form class="qx-form' + (big ? ' big' : '') + '" id="qf"><input id="qq" value="' + esc(q || '') + '" autocomplete="off"><button type="submit">千寻一下</button></form>';
  function bindSearch() {
    const f = document.getElementById('qf');
    if (f) f.addEventListener('submit', e => { e.preventDefault(); const v = document.getElementById('qq').value.trim(); if (v) location.hash = '#/search/' + encodeURIComponent(v); });
  }
  let corpusCache = null;
  function corpus() {
    if (corpusCache) return corpusCache;
    const docs = [
      { id: 'wbprofile', kind: 'svc', title: D.weiboUser.name + '的微博', text: plain(D.weiboUser.bio) + '　' + D.weiboPosts.map(p => plain(p.text)).join('　'), url: 'weibo.com', href: '#/weibo/u/songmama' },
      ...Object.keys(D.weiboUsers || {}).filter(u => u !== '刘佳').map(u => ({ id: 'wbu_' + u, kind: 'svc', title: u + '的微博', text: plain(D.weiboUsers[u].bio) + '　' + D.weiboUsers[u].posts.map(x => plain(x[1])).join('　'), url: 'weibo.com', href: '#/weibo/u2/' + encodeURIComponent(u) }))
    ];
    Object.keys(D.webPages).forEach(id => {
      const p = D.webPages[id], c = D.resultCards[id];
      if (!c) return;
      docs.push({ id, kind: 'page', full: !!p.full, title: c[1], text: plain(p.html), url: c[0], href: c[2].replace(/^web\.html/, '') });
    });
    Object.keys(D.forum).forEach(tid => { const t = D.forum[tid]; docs.push({ id: 'bbs_' + tid, kind: 'bbs', title: t.title, text: t.posts.map(x => plain(x[1])).join('　'), url: '柳林论坛（只读存档）　' + String(t.when || '').slice(0, 10), href: '#/bbs/' + tid }); });
    Object.keys(D.filler).forEach(fid => { const f = D.filler[fid]; docs.push({ id: fid, kind: 'filler', title: f.title, text: plain(f.html), url: f.src + '　' + f.date, href: '#/a/' + fid }); });
    return (corpusCache = docs);
  }
  function locate(text, nq) {
    let ns = '';
    const at = [];
    for (let i = 0; i < text.length; i++) { const c = BM.norm(text[i]); for (let k = 0; k < c.length; k++) { ns += c[k]; at.push(i); } }
    const j = nq ? ns.indexOf(nq) : -1;
    return j < 0 ? null : [at[j], at[j + nq.length - 1] + 1];
  }
  function hl(text, nq, before, after) {
    const m = locate(text, nq);
    if (!m) return esc(text.slice(0, before + after)) + (text.length > before + after ? '……' : '');
    const s = Math.max(0, m[0] - before), e = Math.min(text.length, m[1] + after);
    return (s > 0 ? '……' : '') + esc(text.slice(s, m[0])) + '<em class="qx-hl">' + esc(text.slice(m[0], m[1])) + '</em>' + esc(text.slice(m[1], e)) + (e < text.length ? '……' : '');
  }
  function search(q) {
    q = q || '';
    if (!q) {
      page({ site: 'qx', title: '千寻一下，你就知道', url: 'https://www.qianxun.com/', fav: 'q' },
        '<div class="qx-home"><div class="qx-logo">千<span>寻</span></div>' + searchBox('', true)
        + '<div class="qx-links"><span>千寻资讯</span><span>天气　澜城 9℃ 小雨</span><span>翻译</span><span>网盘</span></div></div>');
      bindSearch(); document.getElementById('qq').focus(); return;
    }
    const toks = q.split(/\s+/).map(t => BM.norm(t)).filter(Boolean);
    const g = findGroup(q);
    if (g) BM.set('k:web:' + g.key);
    const planKey = Object.keys(D.searchPlan || {}).find(k => BM.norm(k) === BM.norm(q));
    const hits = planKey ? D.searchPlan[planKey].map(id => corpus().find(d => d.id === id)).filter(Boolean) : [];
    if (hits.some(d => d.id === 'mpnotice')) { BM.markRead('mp_found'); if (BM.cond('callOk')) BM.markRead('n_mpReady'); }
    const nq = toks[0];
    let body;
    if (!hits.length) body = '<div class="qx-none"><p>很抱歉，没有找到与“<b>' + esc(q) + '</b>”相关的网页。</p><p class="small">请检查输入的字词是否有误，或者换一个更常见的词试试。</p></div>';
    else {
      body = '<div class="qx-count">千寻为您找到相关结果约 ' + hits.length + ' 个</div>' + hits.map(d => {
        const tm = locate(d.title, nq);
        const title = tm ? esc(d.title.slice(0, tm[0])) + '<em class="qx-hl">' + esc(d.title.slice(tm[0], tm[1])) + '</em>' + esc(d.title.slice(tm[1])) : esc(d.title);
        return '<div class="qx-item"><a class="qx-t" href="' + d.href + '"' + (/^https?:/.test(d.href) ? ' target="_blank" rel="noopener"' : '') + '>' + title + '</a><div class="qx-s">' + (d.full ? (m => m ? esc(d.text.slice(0, m[0])) + '<em class="qx-hl">' + esc(d.text.slice(m[0], m[1])) + '</em>' + esc(d.text.slice(m[1])) : esc(d.text))(locate(d.text, nq)) : hl(d.text, nq, 14, 30)) + '</div><div class="qx-u">' + (d.kind === 'svc' && locate(d.url, nq) ? (m => esc(d.url.slice(0, m[0])) + '<em class="qx-hl">' + esc(d.url.slice(m[0], m[1])) + '</em>' + esc(d.url.slice(m[1])))(locate(d.url, nq)) : esc(d.url)) + '</div></div>';
      }).join('');
    }
    page({ site: 'qx', title: q + '_千寻搜索', url: 'https://www.qianxun.com/s?wd=' + encodeURIComponent(q), fav: 'q' },
      '<div class="qx-head"><a class="qx-logo sm" href="#/search">千<span>寻</span></a>' + searchBox(q) + '</div><div class="qx-tabs"><b>网页</b><span>资讯</span><span>图片</span><span>视频</span><span>地图</span></div><div class="qx-body">' + body + '</div>');
    bindSearch();
  }
  function article(id) {
    const f = D.filler[id];
    if (!f) return search('');
    BM.markRead(id);
    page({ site: 'news', title: f.title + ' - ' + f.src, url: f.url || 'https://news.qianxun.com/a/' + id + '.html', fav: 'n' },
      '<div class="np"><div class="np-mast"><div class="np-name">' + esc(f.src) + '</div><div class="np-meta">' + esc(f.date) + '</div></div><div class="np-art"><h1>' + esc(f.title) + '</h1><div class="np-body">' + BM.kw(f.html) + '</div><div class="np-ed">责任编辑：王瑶</div></div></div>');
    bindZoom();
  }

  const newsUrl = { news11: '2005-07/29/content_A3_0729002', news12: '2005-10/13/content_A5_1013004', news1: '2006-07/16/content_A3_0716004' };
  function news(id) {
    const p = D.webPages[id];
    if (!p || p.site !== '澜城晚报') return search('');
    BM.markRead(id);
    const [date, ban] = p.date.split(/\s+/);
    page({ site: 'news', title: p.title + ' - 澜城晚报数字报', url: 'https://epaper.lcwb.com.cn/html/' + newsUrl[id] + '.htm', fav: 'n' },
      '<div class="np"><div class="np-mast"><div class="np-name">澜城晚报</div><div class="np-meta">' + esc(date) + '　' + esc(ban || '') + '　数字报　<span>上一版</span>　<span>下一版</span></div></div>'
      + '<div class="np-art"><h1>' + esc(p.title) + '</h1><div class="np-by">本报记者　' + (id === 'news1' ? '孙敏' : '何嘉') + '</div><div class="np-body">' + BM.kw(p.html) + '</div><div class="np-ed">责任编辑：王瑶</div>' + (id === 'news1' ? '<p class="np-src" style="margin-top:14px;padding-top:8px;border-top:1px solid #ddd;font-size:13px">本文刊于《澜城晚报》' + esc(date) + '　' + esc(ban || '') + '　｜　<a href="#/past">数字报 · 过刊检索（2005—2015）</a></p>' : '') + '</div></div>');
    bindZoom();
  }
  let pastMsg = '', pastList = [];
  function past() {
    page({ site: 'news', title: '过刊检索 - 澜城晚报数字报', url: 'https://epaper.lcwb.com.cn/past', fav: 'n' },
      '<div class="np"><div class="np-mast"><div class="np-name">澜城晚报</div><div class="np-meta">数字报 · 过刊检索（2005—2015）</div></div><div class="np-art"><h1>过刊检索</h1><p class="small" style="margin:0 0 10px">提示：一般新闻都会隔天见报。要找某天发生的事，请查第二天的版面。</p><form id="pf" class="past-f"><label>出版日期 <input id="pd" placeholder="年-月-日，例如 2010-05-01" autocomplete="off"></label><button type="submit">查看当日版面</button></form><p class="small">2015 年以前的报纸只提供按日期检索。</p>' + (pastMsg ? '<p>' + pastMsg + '</p>' : '') + pastList.map(id => '<a class="np-li" href="#/news/' + id + '">' + esc(D.webPages[id].title) + '<em>' + esc(D.webPages[id].date) + '</em></a>').join('') + '</div></div>');
    document.getElementById('pf').addEventListener('submit', e => {
      e.preventDefault();
      const m = document.getElementById('pd').value.match(/(\d{4})\D*(\d{1,2})\D*(\d{1,2})/);
      pastList = []; pastMsg = '';
      if (!m) { pastMsg = '请输入完整的出版日期。'; return past(); }
      const d = m[1] + '-' + m[2].padStart(2, '0') + '-' + m[3].padStart(2, '0');
      pastList = Object.keys(D.webPages).filter(k => /^news/.test(k) && k !== 'news1' && D.webPages[k].date.slice(0, 10) === d && +d.slice(0, 4) <= 2015);
      if (pastList.length) { BM.markRead('past_' + d); pastMsg = d + ' 版面中与检索相关的报道：'; }
      else if (d === '2006-07-16') pastMsg = '2006-07-16　A3 版《柳林江堤又一女子遇害》，全文见本报网站。';
      else if (d === '2006-07-15') pastMsg = '2006-07-15　A3 版简讯：今晨柳林江堤发现一具女尸，警方已介入调查，详见本报明日报道。';
      else if (+m[1] > 2015) pastMsg = '2016 年以后的报道请直接在首页搜索。';
      else pastMsg = d + ' 当日版面没有找到相关报道。';
      past();
    });
  }

  function bbs(tid) {
    const t = D.forum[tid];
    if (!t) return search('');
    BM.markRead('bbs_' + tid); BM.momNotify();
    page({ site: 'bbs', title: t.title + ' - 柳林论坛', url: 'http://bbs.liulin.net/thread-' + (1000 + hid(tid) % 9000) + '-1-1.html', fav: 'b' },
      '<div class="bbs-top"><b>柳林论坛</b><span>柳林人自己的论坛</span><em>本站 2016 年起停止发帖，现为只读存档</em></div><div class="bbs-thread"><h2>' + esc(t.title) + '</h2>' + t.posts.map((p, i) => '<div class="bbs-post"><div class="bbs-au"><div class="unm">' + esc(p[0]) + '</div><span>' + (i ? '#' + (i + 1) : '楼主') + '</span></div><div class="bbs-tx">' + BM.kw(esc(p[1])).replace(/\[link:(#\/[\w\/%-]+)\|([^\]]+)\]/g, '<a href="$1">$2</a>') + '</div></div>').join('') + '</div>');
  }

  const JWT_KEY = 'beimian.jwt';
  document.addEventListener('click', e => { const a = e.target && e.target.closest ? e.target.closest('#jwtDag') : null; if (!a) return; e.preventDefault(); window.open('web.html#/portal/dag', '_blank'); });
  function jwt(sub) {
    const J = D.jwt;
    const wrap = body => page({ site: 'jwt', title: '警务通 - 澜城市公安局内网门户', url: 'http://portal.lcga.gov.cn/jwt/' + ({ in: 'msg', me: 'me', ry: 'contacts' }[sub] || 'index') + '.do', fav: 'j' }, '<div class="jwt"><div class="jwt-top">澜城市公安局　警务通 3.0<span>2004—2015 年的历史消息正在从旧版迁移　<a href="#/portal">返回门户</a>' + (sessionStorage.getItem(JWT_KEY) ? '　｜　<a href="web.html#/portal/dag" id="jwtDag">数字化档案 ↗</a>' : '') + '</span></div>' + body + '</div>');
    const jLogged = !!sessionStorage.getItem(JWT_KEY);
    const jLoginPage = !sub || sub === 'index' || sub === 'login';
    if (!jLogged && !jLoginPage) { location.replace('#/jwt'); return; }
    if (jLoginPage) {
      wrap((jLogged ? '<p class="small" style="text-align:center;margin:10px 0 0">当前已登录：' + esc(J.lin.name) + '。用其他账号登录会先退出当前账号。</p>' : '') + '<form class="jwt-login" id="jf"><table><tr><td>用户名</td><td><input id="ju" autocomplete="off"></td></tr><tr><td>密　码</td><td><input id="jp" type="password" autocomplete="off"></td></tr></table><p class="jwt-err" id="je"></p><button type="submit">登 录</button><p class="small">用户名为本人警号。初始密码与警号相同，请首次登录后修改。离退休人员账号已停用。</p></form><div class="jwt-notice" style="margin:14px auto 0;max-width:460px;border:1px solid #c9b16a;background:#fffbe9;padding:8px 12px;font-size:13px;line-height:1.7"><b>系统公告</b>　旧版警务通（V2.1，2004—2015）已停用，新版不再提供旧版入口链接。历史数据迁移完成前，旧版网址保持不变。<div class="small" style="text-align:right">信息通信处　2026-06-15</div></div>');
      document.getElementById('jf').addEventListener('submit', e => {
        e.preventDefault();
        const u = document.getElementById('ju').value.trim(), p = document.getElementById('jp').value.trim();
        if (u === J.user) document.getElementById('je').textContent = '该账号已停用（离退休人员）。';
        else if (u === J.lin.user && p === J.lin.user) document.getElementById('je').textContent = '该账号已修改初始密码。';
        else if (u === J.lin.user && p.toLowerCase() === String(J.lin.pass).toLowerCase()) { sessionStorage.setItem(JWT_KEY, 'lin'); BM.markRead('jwt_lin'); location.hash = '#/jwt/in'; }
        else document.getElementById('je').textContent = '用户名或密码错误！';
      });
      return;
    }
    const A = J.lin;
    const bar = '<div class="jwt-bar">当前用户：' + esc(A.name) + '（' + esc(A.title) + '）　｜　<a href="#/jwt/in">站内消息</a>　｜　公文　｜　<a href="#/jwt/ry">通讯录</a>　｜　<a href="#/jwt/me">个人资料</a>　｜　<a id="jOut">注销</a></div>';
    const staffPage = (st, title) => '<h3 style="margin:12px 10px 4px;font-size:15px">' + esc(title) + '</h3><p class="small" style="margin:0 10px 8px">' + esc(st.note) + '</p>' + st.groups.map(g => '<h4 style="margin:12px 10px 4px">' + esc(g[0]) + '</h4><table class="jwt-tbl">' + g[1].map(r => '<tr><th style="width:150px">' + esc(r[0]) + '</th><td style="width:90px">' + esc(r[1]) + '</td><td>' + esc(r[2] || '') + '</td></tr>').join('') + '</table>').join('');
    if (sub === 'me') BM.markRead('jwt_me_lin');
    if (sub === 'ry') { BM.markRead('jwt_ry'); wrap(bar + staffPage(J.staff, '通讯录 · 局内人员')); }
    else if (sub === 'me') wrap(bar + '<table class="jwt-tbl">' + A.profile.map(r => '<tr><th style="width:120px">' + esc(r[0]) + '</th><td>' + BM.kw(esc(r[1])) + '</td></tr>').join('') + '</table>');
    else wrap(bar + '<p class="small" style="padding:6px 10px;margin:0">2004—2015 年的历史消息正在从旧版迁移，迁移完成前可登录旧版系统只读查询。</p><table class="jwt-tbl"><tr><th>时间</th><th>发件人</th><th>收件人</th><th>内容</th></tr>' + A.inbox.slice().reverse().map(r => '<tr><td>' + esc(r[0]) + '</td><td>' + esc(r[1]) + '</td><td>' + esc(r[2]) + '</td><td>' + esc(r[3]) + '</td></tr>').join('') + '</table>');
    document.getElementById('jOut').addEventListener('click', () => { sessionStorage.removeItem(JWT_KEY); location.hash = '#/jwt'; });
  }

  const portalHead = () => '<div class="gov-top"><div class="gov-emb"></div><div><div class="gov-name">澜城市公安局</div><div class="gov-en">内网门户</div></div></div><div class="gov-nav"><a href="#/portal">首页</a><span>通知公告</span><a href="#/portal/jg">机构沿革</a><a href="#/portal/dag">数字化档案（试运行）</a><a href="#/jwt">警务通</a></div>';
  const portalFoot = '<div class="gov-foot">澜城市公安局信息通信处　内部网站，请勿外传</div>';
  function portal(sub, id) {
    if ((sub === 'dag' || sub === 'doc') && !sessionStorage.getItem(JWT_KEY)) { page({ site: 'portal', title: '数字化档案 - 澜城市公安局内网门户', url: 'http://portal.lcga.gov.cn/dag/index.do', fav: 'j' }, portalHead() + '<div class="gov-box" style="margin:20px;padding:30px;text-align:center"><p>数字化档案（试运行）仅限局内账号访问。</p><p class="small">请先登录<a href="#/jwt">警务通</a>，再从门户进入。</p></div>'); return; }
    const P = D.portal;
    BM.markRead('portal');
    const wrap = (title, url, html) => page({ site: 'portal', title: title + ' - 澜城市公安局内网门户', url: 'http://portal.lcga.gov.cn/' + url, fav: 'p' }, portalHead() + '<div class="gov-main">' + html + '</div>' + portalFoot);
    if (sub === 'jg') { BM.markRead('pt_jg'); wrap(P.jg.title, 'jg.do', '<div class="gov-crumb">当前位置：首页 > 机构沿革</div><h2>' + esc(P.jg.title) + '</h2><div class="gov-box wide">' + P.jg.html + '</div>'); return; }
    if (sub === 'dag') {
      BM.markRead('pt_dag');
      const q = String(id || '').trim(); const qq = q.replace(/\s/g, '');
      const dm = qq.match(/(\d{4})\D*(\d{1,2})\D*(\d{1,2})/); const ymd = dm ? dm[1] + '-' + dm[2].padStart(2, '0') + '-' + dm[3].padStart(2, '0') : '';
      const hit = ymd === '2006-07-14' ? 'V6_p15' : '';
      if (hit) BM.markRead('dagq_' + hit);
      const res = hit ? '<div class="gov-box" style="margin-top:18px"><a class="dag-result" href="#/portal/doc/' + hit + '">' + esc(D.docs[hit].title) + '</a><p class="small">' + esc(D.docs[hit].pg || '') + '　查看文书</p></div>' : (q ? '<p class="small">没有检索到“' + esc(q) + '”的相关档案。</p>' : '');
      wrap('数字化档案（试运行）', 'dag/search.do', '<div class="gov-crumb">当前位置：首页 > 数字化档案（试运行）</div><h2>数字化档案（试运行）</h2><p class="small">' + esc(P.dagNote) + '</p><form id="dgf" class="past-f"><label>检索 <input id="dgq" placeholder="日期，如 2010-05-01" value="' + esc(q) + '" autocomplete="off"></label><button type="submit">检索</button></form>' + res);
      document.getElementById('dgf').addEventListener('submit', ev => { ev.preventDefault(); const v = document.getElementById('dgq').value.trim(); if (v) location.hash = '#/portal/dag/' + encodeURIComponent(v); });
      return;
    }
    if (sub === 'doc') { const doc = D.docs[id]; if (!doc || !P.dag.some(r => r[0] === id)) return unknown('portal.lcga.gov.cn/dag/' + id); if (!BM.read('dagq_' + id)) { location.hash = '#/portal/dag'; return; } BM.markRead(id); wrap(doc.title, 'dag/view.do?id=' + id, '<div class="gov-crumb">当前位置：首页 > 数字化档案 > 正文</div><div class="paper">' + BM.marks(doc.html) + '</div>'); return; }
    P.news.concat(P.notices).forEach(x => BM.markRead('pt_' + x.id));
    const full = x => '<div class="gov-art" style="margin-bottom:14px"><p><b>' + esc(x.title) + '</b>　<i>' + esc(x.date) + '</i></p>' + (x.html || ('<p>' + esc(x.text || '') + '</p>')) + '</div>';
    wrap('首页', 'index.do', '<div class="gov-cols"><div class="gov-box"><h3>工作动态</h3>' + P.news.map(full).join('') + '</div><div class="gov-box"><h3>通知公告</h3>' + P.notices.map(full).join('') + '<h3 style="margin-top:14px">常用系统</h3><p><a href="#/jwt">· 警务通</a></p><p><a href="#/portal/dag">· 数字化档案（试运行）</a></p><p><span>· 综合查询（需数字证书）</span></p></div></div>');
  }
  const OA_KEY = 'beimian.oajwt';
  function oaJwt(sub) {
    const O = D.oajwt;
    const wrap = body => page({ site: 'oajwt', title: '警务通 V2.1', url: 'http://oa.lcga.gov.cn/jwt/' + (sub || 'index') + '.do', fav: 'j' }, '<div class="jwt"><div class="jwt-top">澜城市公安局　警务通 V2.1<span>本系统已于 2015 年停用，数据只读</span></div>' + body + '</div>');
    const oLogged = !!sessionStorage.getItem(OA_KEY);
    if (!oLogged && ['memo', 'draft', 'ry'].includes(sub)) { location.replace('#/oajwt'); return; }
    if (!sub || sub === 'index' || sub === 'login' || sub === 'reset' || !oLogged) {
      if (sub === 'reset') {
        const st = sessionStorage.getItem('beimian.oareset');
        if (!st) {
          wrap('<form class="jwt-login" id="orf"><h3>找回密码</h3><table><tr><td>警　号</td><td><input id="oru" autocomplete="off"></td></tr></table><p class="jwt-err" id="ore"></p><button type="submit">下一步</button></form>');
          document.getElementById('orf').addEventListener('submit', e => { e.preventDefault(); const u = document.getElementById('oru').value.trim(); if (u === O.user) { sessionStorage.setItem('beimian.oareset', u); oaJwt('reset'); } else document.getElementById('ore').textContent = u ? '该账号已迁移至新版警务通，请到新版登录。' : '请输入警号。'; });
          return;
        }
        wrap('<form class="jwt-login" id="oqf"><h3>找回密码</h3><p>警号 ' + esc(st) + '　密保问题：' + esc(O.q) + '</p><table><tr><td>答　案</td><td><input id="oqa" autocomplete="off" placeholder="8 位数字"></td></tr></table><p class="jwt-err" id="oqe"></p><button type="submit">提 交</button><p class="small"><a id="oqb">换一个警号</a></p></form>');
        document.getElementById('oqb').addEventListener('click', () => { sessionStorage.removeItem('beimian.oareset'); oaJwt('reset'); });
        document.getElementById('oqf').addEventListener('submit', e => { e.preventDefault(); const v = document.getElementById('oqa').value.replace(/\D/g, ''); if (v === O.a) { sessionStorage.setItem(OA_KEY, '1'); BM.markRead('oa_in'); BM.dadCheck(); if (!BM.read('n_fake')) { BM.markRead('n_fake'); const fm = (D.wxChats.xu.msgs || []).find(m => m.req === 'sms' && m.text); if (fm) setTimeout(() => BM.notify({ icon: 'wx', app: '微信', title: '许禾', text: fm.text, url: 'wechat.html', ms: 12000 }), 900); } location.hash = '#/oajwt/memo'; } else document.getElementById('oqe').textContent = '密保答案错误。'; });
        return;
      }
      wrap((O.notice ? '<p class="small jwt-notice">' + esc(O.notice) + '</p>' : '') + (oLogged ? '<p class="small" style="text-align:center;margin:10px 0 0">当前已登录：' + esc(O.name) + '。</p>' : '') + '<form class="jwt-login" id="of"><table><tr><td>用户名</td><td><input id="ou" autocomplete="off"></td></tr><tr><td>密　码</td><td><input id="op" type="password" autocomplete="off"></td></tr></table><p class="jwt-err" id="oe"></p><button type="submit">登 录</button><p class="small"><a href="#/oajwt/reset">忘记密码？</a></p><p class="small">本系统数据正在迁移至新版警务通，计划于 2026 年 12 月 31 日下线。收发消息迁移期间只读；个人备忘、草稿箱不在迁移范围，请本人登录后自行导出。</p></form>');
      document.getElementById('of').addEventListener('submit', e => { e.preventDefault(); document.getElementById('oe').textContent = '用户名或密码错误！'; });
      return;
    }
    const bar = '<div class="jwt-bar">当前用户：' + esc(O.name) + '（' + esc(O.title) + '）　｜　<span>收发消息（已迁移至新版）</span>　｜　' + (sub === 'ry' ? '<a href="#/oajwt/memo">个人备忘</a>' : '<b>个人备忘</b>') + '　｜　<span>草稿箱（见下方）</span>　｜　' + (sub === 'ry' ? '<b>通讯录</b>' : '<a href="#/oajwt/ry">通讯录</a>') + '　｜　<a id="oOut">注销</a></div>';
    if (sub === 'ry') { BM.markRead('oa_ry'); wrap(bar + '<h3 style="margin:12px 10px 4px;font-size:15px">通讯录 · 局内人员</h3><p class="small" style="margin:0 10px 8px">' + esc(O.staff.note) + '</p>' + O.staff.groups.map(g => '<h4 style="margin:12px 10px 4px">' + esc(g[0]) + '</h4><table class="jwt-tbl">' + g[1].map(r => '<tr><th style="width:150px">' + esc(r[0]) + '</th><td style="width:90px">' + esc(r[1]) + '</td><td>' + esc(r[2] || '') + '</td></tr>').join('') + '</table>').join('')); }
    else { BM.markRead('oa_memo'); BM.dadCheck(); BM.markRead('oa_draft'); wrap(bar + '<table class="jwt-tbl"><tr><th>时间</th><th>个人备忘</th></tr>' + O.memos.map(r => '<tr><td style="white-space:nowrap">' + esc(r[0]) + '</td><td>' + esc(r[1]) + '</td></tr>').join('') + '</table><h4 style="margin:18px 0 6px">草稿箱</h4><table class="jwt-tbl"><tr><th>保存时间</th><th>收件人</th><th>内容（未发送）</th></tr>' + O.drafts.slice().reverse().map(r => '<tr><td style="white-space:nowrap">' + esc(r[0]) + '</td><td style="white-space:nowrap">' + esc(r[1]) + '</td><td>' + esc(r[2]).replace(/\n/g, '<br>') + '</td></tr>').join('') + '</table>'); }
    document.getElementById('oOut').addEventListener('click', () => { sessionStorage.removeItem(OA_KEY); sessionStorage.removeItem('beimian.oareset'); location.hash = '#/oajwt'; });
  }

  function historyPage(view) {
    BM.markRead('edge_history');
    const O = D.edgeOther;
    const other = view === 'other';
    const side = '<div class="eh-side"><b>历史记录</b><a href="#/history"' + (other ? '' : ' class="on"') + '>全部</a><span>最近关闭</span><a href="#/history/other"' + (other ? ' class="on"' : '') + '>其他设备的标签页</a></div>';
    if (other) {
      BM.markRead('edge_other');
      page({ site: 'edge', title: '历史记录', url: 'edge://history/syncedTabs', fav: 'e' }, '<div class="eh">' + side + '<div class="eh-main"><h4>' + esc(O.device) + '　<span class="small">上次同步：' + esc(O.synced) + '</span></h4>'
        + O.rows.map(r => r[2] ? '<a class="eh-row" href="' + esc(r[2]) + '"><span class="eh-t">' + esc(r[0]) + '</span><span class="eh-title">' + esc(r[1]) + '</span></a>' : '<div class="eh-row dim"><span class="eh-t">' + esc(r[0]) + '</span><span class="eh-title">' + esc(r[1]) + '</span><span class="eh-note">' + esc(r[3]) + '</span></div>').join('') + '</div></div>');
      return;
    }
    const by = {};
    (D.edgeHistory || []).forEach(h => { (by[h[0]] = by[h[0]] || []).push(h); });
    page({ site: 'edge', title: '历史记录', url: 'edge://history/all', fav: 'e' }, '<div class="eh">' + side + '<div class="eh-main"><input class="eh-q" placeholder="搜索历史记录" disabled>'
      + Object.keys(by).map(d => '<h4>' + esc(d) + '</h4>' + by[d].map(h => '<a class="eh-row" href="' + esc(h[3]) + '"><span class="eh-t">' + esc(h[1]) + '</span><span class="eh-title">' + esc(h[2]) + '</span></a>').join('')).join('') + '</div></div>');
  }
  function pdfView() {
    const P = D.projectDoc;
    BM.markRead('pdf_xz');
    page({ site: 'pdf', title: P.file, url: 'file:///C:/Users/许禾/Desktop/' + P.file, fav: 'p' }, '<div class="pdfv"><div class="pdf-bar"><span>☰</span><span>' + esc(P.file) + '</span><span class="pdf-pg">1 / 2</span><span>−　100%　＋</span><span>⟲　⤓　🖶</span></div><div class="pdf-paper">' + BM.kw(P.html) + '</div><div class="pdf-paper pdf-end"><p class="small">（第 2 页：附件 文渊加工管理系统操作截图，略）</p></div></div>');
  }
  const QZW_KEY = 'beimian.qzw';
  function qzoneW() {
    const W = D.qzoneW;
    const shell = (body, t) => page({ site: 'qz', title: 'X 的空间', url: 'https://user.qzone.qq.com/' + W.qq + (t ? '/' + t : ''), fav: 'z' }, '<div class="qz">' + body + '</div>');
    const head = '<div class="qz-head"><div class="qz-av">X</div><div><b>X</b><div class="small">' + (sessionStorage.getItem(QZW_KEY) ? esc(W.sign) : '性别：男　所在地：柳林') + '</div></div></div>';
    if (!(BM.flag('qqLin') || sessionStorage.getItem(QZW_KEY))) {
      shell(head + '<div class="qz-body"><p>🔒 主人设置了访问权限，仅好友可见。</p></div>');
      return;
    }
    const nav = head + '<div class="qz-nav"><a href="#/qzw">日志</a></div>';
    shell(nav + '<div class="qz-body"><h3>日志（' + W.diaries.length + '）</h3>' + wOrder(W).map(i => { const d = W.diaries[i]; BM.markRead('qzw_' + d.d); return '<div class="qz-diary" style="margin-bottom:18px"><h3>' + (d.ht ? '<b class="kw">' + esc(d.t) + '</b>' : esc(d.t)) + '</h3><div class="small">' + (d.hl ? '<b class="kw">' + esc(d.d) + '</b>' : esc(d.d)) + '　仅好友可见</div>' + String(d.text).split('\n').map(x => '<p>' + BM.kw(esc(x)) + '</p>').join('') + (d.pic ? '<div class="qz-pic" data-zimg="img/' + esc(d.pic) + '.jpg"><img src="img/' + esc(d.pic) + '.jpg" alt=""></div>' : '') + '</div>'; }).join('') + '</div>', 'blog');
  }
  const QZ_KEY = 'beimian.qzone';
  function qzone(sub) {
    const Q = D.qzone;
    const shellQz = (body, t) => page({ site: 'qz', title: 'QQ 空间', url: 'https://user.qzone.qq.com/' + (sessionStorage.getItem(QZ_KEY) ? Q.qq + (t ? '/' + t : '') : ''), fav: 'z' }, '<div class="qz">' + body + '</div>');
    if (!(BM.flag('qqSong') || sessionStorage.getItem(QZ_KEY))) {
      shellQz('<div class="qz-login"><h3>QQ 空间</h3><p>登录状态已失效。</p><p class="small">请在电脑上的 QQ 客户端登录后，从面板上的“QQ 空间”进入。</p></div>');
      return;
    }
    BM.markRead('qz_song'); BM.mpReadyCheck();
    const nav = '<div class="qz-head"><div class="qz-av">晴</div><div><b>' + esc(Q.name) + '</b><div class="small">' + esc(Q.sign) + '</div></div></div><div class="qz-nav"><a href="#/qzone/home">主页</a><a href="#/qzone/diary">日志</a><span>说说</span><span>留言板</span><span>个人档</span></div>';
    const list = Q.diaries.slice().sort((a, b) => String(b.d).localeCompare(String(a.d)));
    if (sub === 'diary') {
      BM.markRead('qq_diary'); list.forEach(d => BM.markRead('qq_blog_' + d.d)); BM.jcyCheck(); setTimeout(bindZoom, 0);
      shellQz(nav + '<div class="qz-body"><h3>日志（' + list.length + '）</h3>' + list.map((d, i) => '<div class="qz-diary" id="blog-' + i + '" style="margin-bottom:18px"><h3>' + esc(d.t) + '</h3><div class="small">' + (d.hl ? '<b class="kw">' + esc(d.d) + '</b>' : esc(d.d)) + '　仅自己可见</div>' + String(d.text).split('\n').map(x => '<p>' + BM.kw(esc(x)) + '</p>').join('') + (d.pic ? '<div class="qz-pic" data-zimg="img/' + esc(d.pic) + '.jpg"><img src="img/' + esc(d.pic) + '.jpg" alt=""></div>' : '') + '' + (d.comments ? '<div class="qz-cms"><span class="unm-lab">评论</span>' + d.comments.map(c => '<div class="qz-cm"><span class="unm">' + esc(c[0]) + '</span>：' + esc(c[1]) + '</div>').join('') + '</div>' : '') + '</div>').join('') + '</div>', 'blog');
      return;
    }
    if (sub && sub !== 'home') { location.replace(sub === 'blog' ? '#/qzone/diary' : '#/qzone/home'); return; }
    shellQz(nav + '<div class="qz-body"><h3>最近日志</h3>' + list.slice(0, 3).map(d => '<a class="qz-li" href="#/qzone/diary"><span>' + esc(d.t) + '</span><em>' + esc(d.d) + '</em></a>').join('') + '<h3>说说</h3>' + Q.says.map(s => '<div class="qz-say"><span class="small">' + esc(s[0]) + '</span>　' + esc(s[1]) + (s[2] ? '<div class="qz-pic" data-zimg="img/' + esc(s[2]) + '.jpg"><img src="img/' + esc(s[2]) + '.jpg" alt=""></div>' : '') + '</div>').join('') + '<h3>最近访客</h3><p class="small">刘佳（2006-07-12）　高中同学阿萍（2006-07-02）</p></div>', 'main'); bindZoom();
  }

  function mp() {
    BM.markRead('mp_found');
    const J = D.jcy;
    page({ site: 'mp', title: '微信公众平台', url: 'https://mp.weixin.qq.com/s/Lj8Xq2fZ0nB', fav: 'm' }, '<div class="mp mp-wxonly"><p class="mp-wxtip">请在微信客户端打开链接</p><div class="mp-card"><b>' + esc(J.name) + '</b><span>微信号：' + esc(J.wxid) + '</span><p>' + esc(J.intro) + '</p></div><p class="small">关注公众号后，可在微信中查看全文。</p></div>');
  }

  const wbHead = '<div class="wb-top"><span class="wb-logo">微博</span><form id="wf"><input id="wq" value="" placeholder="登录后才能搜索" autocomplete="off" disabled><button type="button" disabled>🔍</button></form><span>热搜</span><span>消息</span></div>';
  let openCm = '';
  function wbPost(p) {
    const seed = hid(p.id) % 97;
    const cms = D.weiboComments[p.id] || [];
    return '<div class="wb-card"><div class="wb-who"><span class="wb-av">燕</span><div><a href="#/weibo/u/songmama"><span class="unm">' + esc(D.weiboUser.name) + '</span></a><div class="small">' + esc(p.when) + '</div></div></div><div class="wb-txt">' + BM.kw(esc(p.text)) + '</div>'
      + (p.pic === 'flowers' ? '<div class="wb-pic" data-zimg="img/flowers.jpg">' + D.flowersSVG + '</div>' : p.pic ? '<div class="wb-pic" data-zimg="img/' + p.pic + '.jpg"><img src="img/' + p.pic + '.jpg" alt=""></div>' : '')
      + (p.link ? '<a class="wb-link" href="' + p.link[2] + '"><b>' + esc(p.link[0]) + '</b><span>' + esc(p.link[1]) + '</span></a>' : '')
      + '<div class="wb-act"><span>↗ ' + (seed * 7 % 40 + 3) + '</span><a data-cm="' + p.id + '">💬 ' + cms.length + '</a><span>👍 ' + (seed * 29 % 300 + 41) + '</span></div>'
      + (cms.length ? '<div class="wb-cms">' + cms.map(c => '<p>' + (D.weiboUsers[c[0]] ? '<a href="#/weibo/u2/' + encodeURIComponent(c[0]) + '">' + esc(c[0]) + '</a>' : '<span class="unm">' + esc(c[0]) + '</span>') + '：' + BM.kw(esc(c[1])) + '</p>').join('') + '</div>' : '') + '</div>';
  }
  function bindWb() {
    app.querySelectorAll('[data-cm]').forEach(el => el.addEventListener('click', () => { openCm = openCm === el.getAttribute('data-cm') ? '' : el.getAttribute('data-cm'); BM.markRead('wbc_' + openCm); wbProfile(); }));
    bindZoom();
  }
  function wbUser(name) {
    const u = D.weiboUsers[name];
    if (!u) return search('');
    BM.markRead('wbu_' + name); BM.dadCheck();
    page({ site: 'wb', title: name + '的微博_微博', url: 'https://weibo.com/n/' + encodeURIComponent(name), fav: 'w' }, wbHead + '<div class="wb-main"><div class="wb-profile"><span class="wb-av big">' + esc(name[0]) + '</span><div><span class="unm unm-big">' + esc(name) + '</span><div class="small">' + esc(u.bio) + '</div></div></div>' + u.posts.map(p => '<div class="wb-card"><div class="small">' + esc(p[0]) + '</div><div class="wb-txt">' + BM.kw(esc(p[1])) + '</div>' + (p[2] ? '<div class="wb-pic" data-zimg="img/' + p[2] + '.jpg"><img src="img/' + p[2] + '.jpg" alt=""></div>' : '') + '</div>').join('') + '</div>');
    bindWb();
  }
  function wbProfile() {
    BM.markRead('wb_song');
    const U = D.weiboUser;
    page({ site: 'wb', title: U.name + '的微博_微博', url: 'https://weibo.com/u/5823019476', fav: 'w' },
      wbHead + '<div class="wb-main"><div class="wb-profile"><span class="wb-av big">燕</span><div><span class="unm unm-big">' + esc(U.name) + '</span><div class="small">' + esc(U.bio) + '</div><div class="small"><span>粉丝 ' + U.fans + '</span> · <span>关注 ' + U.follow + '</span> · <span>微博 ' + D.weiboPosts.length + '</span></div></div></div>' + D.weiboPosts.map(wbPost).join('') + '</div>');
    bindWb();
  }

  function unknown(u) {
    page({ site: 'err', title: '无法访问此页面', url: u, fav: 'q' }, '<div class="err"><h2>嗯……无法访问此页面</h2><p>' + esc(u) + ' 的服务器 IP 地址无法找到。</p><p class="small">ERR_NAME_NOT_RESOLVED</p></div>');
  }

  BM.route([
    [/^\/?$/, () => search('')],
    [/^\/search(?:\/(.*))?$/, q => search(q || '')],
    [/^\/a\/(\w+)$/, article],
    [/^\/news\/(\w+)$/, news],
    [/^\/past$/, past],
    [/^\/bbs\/(\w+)$/, bbs],
    [/^\/portal\/doc\/(\w+)$/, id => portal('doc', id)],
    [/^\/portal\/dag\/(.+)$/, q => portal('dag', decodeURIComponent(q))],
    [/^\/portal(?:\/(\w+))?$/, s => portal(s || '')],
    [/^\/oajwt(?:\/(\w+))?$/, s => oaJwt(s)],
    [/^\/jwt(?:\/(\w+))?$/, s => jwt(s)],
    [/^\/pdf\/\w+$/, () => pdfView()],
    [/^\/history$/, () => historyPage()], [/^\/history\/other$/, () => historyPage('other')],
    [/^\/qzw(?:\/.*)?$/, () => qzoneW()],
    [/^\/qzone(?:\/(\w+))?(?:\/.*)?$/, s => qzone(s)],
    [/^\/mp\/notice$/, mp],
    [/^\/weibo\/u2\/(.+)$/, wbUser],
    [/^\/weibo\/u\/songmama(?:\/\w+)?$/, () => wbProfile()],
    [/^\/err\/(.*)$/, unknown]
  ], () => search(''));
})();
