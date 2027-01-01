(function () {
  'use strict';
  const KEY = 'beimian.state.v1';
  try { const b = window.bearStats; if (b) b.init({ save: localStorage.getItem(KEY) !== null }); } catch (e) {}
  const bs = (...a) => { try { window.bearStats && window.bearStats.p(...a); } catch (e) {} };

  function blank() { return { flags: {}, read: {}, seen: {}, ans: {}, ending: null }; }
  function load() {
    try {
      const raw = JSON.parse(localStorage.getItem(KEY) || '{}');
      return { flags: raw.flags || {}, read: raw.read || {}, seen: raw.seen || {}, ans: raw.ans || {}, ending: raw.ending || null };
    } catch (e) {
      return blank();
    }
  }
  function save(state) {
    localStorage.setItem(KEY, JSON.stringify(state));
    window.dispatchEvent(new CustomEvent('bm-change'));
  }

  const listeners = [];
  window.addEventListener('storage', e => { if (e.key === KEY) { window.BM.remote = true; try { listeners.forEach(fn => fn()); } finally { window.BM.remote = false; } } });
  window.addEventListener('bm-change', () => listeners.forEach(fn => fn()));

  function esc(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function rich(value) { return kw(esc(value).replace(/\[\[([\s\S]+?)\]\]/g, '<span class="k">$1</span>')).replace(/\n/g, '<br>'); }
  function marks(html) { return kw(String(html || '').replace(/\[\[([\s\S]+?)\]\]/g, '<span class="k">$1</span>')); }
  function kw(s) { return String(s).replace(/(?<!\*)\*\*(?!\*)([^*<>\n]+?)(?<!\*)\*\*(?!\*)/g, '<b class="em">$1</b>').replace(/\{\{([^{}]+?)\}\}/g, '<b class="kw">$1</b>'); }
  function norm(value) {
    return String(value || '')
      .replace(/[\uFF01-\uFF5E]/g, ch => String.fromCharCode(ch.charCodeAt(0) - 0xFEE0))
      .replace(/[\s\u3000·•.,，。、:：\-—_/“”"'‘’！!？?《》〈〉「」『』【】()（）]+/g, '')
      .toLowerCase();
  }

  const BM = {
    esc, rich, norm, marks, kw,
    get state() { return load(); },
    flag(name) { return !!load().flags[name]; },
    set(name, value) {
      const state = load();
      const next = value === undefined ? true : value;
      if (state.flags[name] === next) return;
      state.flags[name] = next;
      save(state);
      bs('flag', name, next === true ? 1 : 0);
    },
    read(id) { return !!load().read[id]; },
    markRead(id) {
      const state = load();
      if (state.read[id]) return;
      state.read[id] = true;
      save(state);
      bs('read', id);
    },
    seen(id) { return load().seen[id] || 0; },
    markSeen(id, n) {
      const state = load();
      if ((state.seen[id] || 0) >= n) return;
      state.seen[id] = n;
      save(state);
    },
    ans(key) { return load().ans[key]; },
    setAns(key, value) { const state = load(); state.ans[key] = value; save(state); bs('ans', key); },
    clearInterview() {
      const state = load();
      Object.keys(state.ans || {}).forEach(k => { if (/^(step|tip|log|accused|sign|final|rescue|call.*|ivFail_.*)$/.test(k)) delete state.ans[k]; });
      state.ending = null;
      ['called', 'dialed', 'signed', 'choice', 'rescueGo', 'endingSeen'].forEach(k => { delete state.flags[k]; });
      save(state);
      bs('redo', 'interview');
    },
    setEnding(kind) { const state = load(); state.ending = kind; state.flags.endingSeen = true; state.flags['ended_' + kind] = true; save(state); bs('end', kind); },
    reset() { bs('reset'); localStorage.removeItem(KEY); localStorage.removeItem('beimian.notified'); localStorage.removeItem('beimian.notified.v2'); window.dispatchEvent(new CustomEvent('bm-change')); },
    onChange(fn) { listeners.push(fn); },
    cond(name) {
      const fn = window.BM_DATA && BM_DATA.conds[name];
      return fn ? !!fn(load()) : true;
    },
    clock() {
      const s = load();
      for (const [test, time] of BM_DATA.clock) if (test(s)) return time;
      return '08:00';
    },
    route(handlers, fallback) {
      function run() {
        const hash = decodeURIComponent(location.hash.replace(/^#/, '')) || '/';
        for (const [pattern, handler] of handlers) {
          const m = hash.match(pattern);
          if (m) { handler(...m.slice(1)); return; }
        }
        (fallback || (() => {}))(hash);
      }
      window.addEventListener('hashchange', () => { run(); window.scrollTo(0, 0); });
      run();
      return run;
    },
    momNotify() {
      const D = window.BM_DATA; if (!D) return;
      const go = text => setTimeout(() => BM.notify({ icon: 'wx', app: '微信', title: '妈妈', text, url: 'wechat.html', ms: 12000 }), 900);
      if (BM.cond('momQ1') && !BM.read('n_momHi')) { BM.markRead('n_momHi'); const m = (D.wxChats.mom.msgs || []).filter(x => x.req === 'momQ1' && x.text).slice(-1)[0]; if (m) go(m.text); }
      else if (BM.cond('momQ2') && !BM.read('n_momQ2')) { BM.markRead('n_momQ2'); const q = (D.momQ || []).find(x => x.id === 'mom2'); const m = q && (q.open || []).find(x => x.text); if (m) go(m.text); }
    },
    dadCheck() {
      const D = window.BM_DATA;
      if (!D || BM.read('n_dad_zip') || !BM.cond('dadTalk')) return;
      BM.markRead('n_dad_zip');
      setTimeout(() => BM.notify({ icon: 'wx', app: '微信', title: '妈妈', text: D.dadNotify || '', url: 'wechat.html', ms: 12000 }), 900);
    },
    jcyCheck() {
      if (!window.BM_DATA) return;
      const push = (key, text) => { if (BM.read(key)) return; BM.markRead(key); setTimeout(() => BM.notify({ icon: 'wx', app: '微信', title: '澜江检察', text, url: 'wechat.html#/chat/jcy', ms: 12000 }), 900); };
      if (BM.cond('jcyPush')) push('n_jcyPush', '推送了一篇文章：澜江检察 12309 检察服务中心');
      if (BM.cond('jcyLaw')) push('n_jcyLaw', '推送了一篇文章：【以案释法】申诉人如何保全电子证据');
    },
    mpReadyCheck() { return BM.jcyCheck(); },
    notify(o) {
      let box = document.getElementById('notify') || document.querySelector('.bm-notify');
      if (!box) { box = document.createElement('div'); box.className = 'bm-notify'; box.style.cssText = 'position:fixed;right:16px;bottom:16px;z-index:995;display:flex;flex-direction:column;gap:8px'; document.body.appendChild(box); }
      const el = document.createElement('div');
      el.className = 'toast11';
      el.innerHTML = '<div class="t-app"><i class="appic sm ic-' + esc(o.icon || 'wx') + '"></i>' + esc(o.app || '') + '<span>现在</span></div><b>' + esc(o.title || '') + '</b><p>' + esc(o.text || '') + '</p>';
      el.addEventListener('click', () => { const w = window.open(o.url, '_blank'); if (w) w.focus(); el.remove(); });
      box.appendChild(el);
      setTimeout(() => el.remove(), o.ms || 9000);
    },
    toast(message) {
      let box = document.querySelector('.bm-toast');
      if (!box) { box = document.createElement('div'); box.className = 'bm-toast'; document.body.appendChild(box); }
      box.textContent = message;
      box.classList.add('show');
      clearTimeout(box._t);
      box._t = setTimeout(() => box.classList.remove('show'), 2600);
    },
    show(html, caption) {
      const box = document.createElement('div');
      box.className = 'bm-box';
      box.innerHTML = '<button class="x" type="button" aria-label="关闭">×</button><div class="in">' + marks(html) + (caption ? '<div class="cap">' + esc(caption) + '</div>' : '') + '</div>';
      box.addEventListener('click', e => { if (e.target === box || e.target.classList.contains('x')) box.remove(); });
      window.addEventListener('hashchange', () => box.remove(), { once: true });
      document.addEventListener('keydown', function onKey(e) { if (e.key === 'Escape') { box.remove(); document.removeEventListener('keydown', onKey); } });
      document.body.appendChild(box);
    },
    needLaptop() {
      if (load().flags.laptop) return false;
      document.body.innerHTML = '<div class="locked"><b>请在许禾的电脑上打开</b>这个页面要从许禾电脑的桌面进入。<br><a href="index.html">打开许禾的电脑</a></div>';
      return true;
    },
    embedded: window.self !== window.top,
    request(type, payload) {
      if (BM.embedded) localStorage.setItem(REQ, JSON.stringify({ type, payload: payload || null, t: Date.now() }));
      else window.open('index.html#/' + (type === 'dial' ? 'dial' : ''), '_blank');
    },
    onRequest(fn) {
      window.addEventListener('storage', e => { if (e.key === REQ && e.newValue) { try { fn(JSON.parse(e.newValue)); } catch (err) {  } } });
    },
    chrome(o) {
      return '<div class="br-chrome"><div class="br-tabs"><div class="br-tab"><i class="fav fav-' + esc(o.fav || 'q') + '"></i><span>' + esc(o.title || '新标签页') + '</span><b>×</b></div><div class="br-plus">＋</div></div>'
        + '<div class="br-bar"><button type="button" class="br-btn" data-br="back" title="后退">←</button><button type="button" class="br-btn" data-br="fwd" title="前进">→</button><button type="button" class="br-btn" data-br="reload" title="刷新">⟳</button>'
        + '<div class="br-addr"><i class="br-lock">' + (/^https/.test(o.url) ? '🔒' : 'ⓘ') + '</i><input id="brAddr" value="' + esc(o.url) + '" spellcheck="false" autocomplete="off"></div><button type="button" class="br-btn" title="收藏">☆</button><button type="button" class="br-btn" data-br="menu" title="设置及其他">⋯</button><div class="br-menu" id="brMenu" hidden><a href="web.html#/history">历史记录<span>Ctrl+H</span></a><span class="off">下载<span>Ctrl+J</span></span><span class="off">收藏夹<span>Ctrl+Shift+O</span></span><span class="off">新建 InPrivate 窗口</span></div></div>' + '</div>';
    },
    bindChrome() {
      document.querySelectorAll('[data-br]').forEach(b => b.addEventListener('click', () => {
        const k = b.getAttribute('data-br');
        if (k === 'back') history.back();
        if (k === 'fwd') history.forward();
        if (k === 'reload') location.reload();
        if (k === 'menu') { const m = document.getElementById('brMenu'); if (m) m.hidden = !m.hidden; }
      }));
      const addr = document.getElementById('brAddr');
      if (addr) addr.addEventListener('keydown', e => {
        if (e.key !== 'Enter') return;
        const v = addr.value.trim();
        if (!v) return;
        const s = v.replace(/^https?:\/\//i, '').replace(/\/+$/, '');
        const go = h => { location.href = 'web.html#' + h; };
        if (/^oa\.lcga\.gov\.cn\/jwt(\/|$)/i.test(s)) return go('/oajwt');
        const here = String(addr.defaultValue || '').replace(/^https?:\/\//i, '').replace(/\/+$/, '');
        if (s.toLowerCase() === here.toLowerCase()) return location.reload();
        if (/^(www\.)?qianxun\.com/i.test(s)) return go('/search');
        if (/^[\w-]+(\.[\w-]+)+(:\d+)?(\/.*)?$/.test(s)) return go('/err/' + encodeURIComponent(v));
        go('/search/' + encodeURIComponent(v));
      });
    }
  };
  const REQ = 'beimian.req';
  window.BM = BM;
})();
