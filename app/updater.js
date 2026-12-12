// Shepherd's Desk 4.0 — 버전 표시 · 자동 업데이트
// GitHub에 새 version.js를 올리면, 열려 있는 모든 기기가 30분 안에(또는 화면을 다시 볼 때) 알아채고
// 알림을 띄운 뒤 저장할 것을 먼저 보내고 스스로 새로 고칩니다.
(() => {
  'use strict';
  const CUR = String(window.SD_VERSION || '0');
  const FILES = ['index.html', 'version.js', 'config.js', 'bridge.js', 'logic.js', 'verses.js', 'main.js', 'updater.js', 'styles.css', 'manifest.json'];
  const CHECK_MS = 30 * 60 * 1000, AUTO_SEC = 30, SNOOZE_MS = 2 * 60 * 60 * 1000;
  const K_SEEN = 'sd40.versionSeen', K_SNOOZE = 'sd40.updateSnooze';
  const ls = { get: k => { try { return localStorage.getItem(k); } catch (_) { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch (_) {} } };
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const newer = (a, b) => { const x = String(a).split('.').map(Number), y = String(b).split('.').map(Number); for (let i = 0; i < Math.max(x.length, y.length); i++) { const d = (x[i] || 0) - (y[i] || 0); if (d) return d > 0; } return false; };
  const isWeb = /^https?:$/.test(location.protocol) && !window.AndroidBridge;
  const mac = window.sdLocal || null;   // 단독 맥 앱: 화면 파일을 맥 앱이 받아서 바꿈

  // ── 1) 버전 보이기 ──
  function showVersion() {
    const sub = document.querySelector('.brand-sub');
    if (sub && !sub.querySelector('.sd-ver')) sub.insertAdjacentHTML('beforeend', ` <span class="sd-ver">v${esc(CUR)}</span>`);
    // 각 화면 아래쪽 상태 줄 (화면이 바뀔 때마다 다시 그려지므로 지켜봄)
    const put = () => { const f = document.querySelector('.workspace-status'); if (f && !f.querySelector('.sd-ver-foot')) f.insertAdjacentHTML('beforeend', `<span class="sd-ver-foot">버전 ${esc(CUR)}</span>`); };
    put(); const view = document.getElementById('view'); if (view) new MutationObserver(put).observe(view, { childList: true });
  }

  // ── 2) 방금 업데이트됐으면 무엇이 바뀌었는지 한 번 알려 줌 ──
  function announce() {
    const seen = ls.get(K_SEEN);
    ls.set(K_SEEN, CUR);
    if (!seen || seen === CUR || !newer(CUR, seen)) return;
    const notes = (window.SD_RELEASE && window.SD_RELEASE.notes) || [];
    bar(`<b>${esc(CUR)}</b>(으)로 업데이트했습니다${notes.length ? `<ul>${notes.map(n => `<li>${esc(n)}</li>`).join('')}</ul>` : ''}`, [['확인', 'primary', close]], 12000);
  }

  // ── 3) 새 버전 확인 ──
  let pending = null, timer = null, ticking = null;
  async function check() {
    if ((!isWeb && !mac) || document.hidden) return;
    if (pending && document.getElementById('sdUpdate')) return;   // 4.1.4: 알림이 사라졌으면 다시 띄움
    pending = null;
    if (mac) { try { const r = await mac.checkUpdate(); if (r && newer(r.version, CUR)) { if (r.needShell) offerShell(r.version); else offer(r.version, r.notes || []); } } catch (_) {} return; }
    try {
      const r = await fetch('version.js?t=' + Date.now(), { cache: 'no-store' });
      if (!r.ok) return;
      const text = await r.text(), m = text.match(/SD_VERSION\s*=\s*['"]([\d.]+)['"]/);
      if (!m || !newer(m[1], CUR)) return;
      const notes = [...text.matchAll(/^\s*'([^'\n]+)',?\s*$/gm)].map(x => x[1]).slice(0, 6);
      offer(m[1], notes);
    } catch (_) { /* 인터넷이 없으면 다음에 */ }
  }
  function offer(ver, notes) {
    pending = ver;
    const snooze = +ls.get(K_SNOOZE) || 0;
    if (Date.now() < snooze) { pending = null; return; }
    let left = AUTO_SEC;
    const html = () => `<b>새 버전 ${esc(ver)}</b>이 나왔습니다${notes.length ? `<ul>${notes.map(n => `<li>${esc(n)}</li>`).join('')}</ul>` : ''}<span class="sd-up-count">${left}초 뒤 저장할 것을 보내고 자동으로 업데이트합니다</span>`;
    bar(html(), [['지금 업데이트', 'primary', apply], ['나중에', '', () => { ls.set(K_SNOOZE, String(Date.now() + SNOOZE_MS)); clearInterval(ticking); close(); pending = null; }]]);
    ticking = setInterval(() => {
      // 글을 쓰는 중이거나 창이 열려 있으면 기다림
      const a = document.activeElement, typing = a && /INPUT|TEXTAREA/.test(a.tagName) && !/checkbox|radio|date|search/.test(a.type || '') && a.value, md = document.getElementById('modal'), modalOpen = md && !md.hidden && [...md.querySelectorAll('textarea,input[type=text]')].some(x => x.value.trim());   // 4.1.4: 글을 쓰는 창만 기다림 (출근 점검 창은 기다리지 않음)
      if (typing || modalOpen || document.hidden) return;
      left--; const c = document.querySelector('#sdUpdate .sd-up-count'); if (c) c.textContent = `${left}초 뒤 저장할 것을 보내고 자동으로 업데이트합니다`;
      if (left <= 0) { clearInterval(ticking); apply(); }
    }, 1000);
  }
  async function apply() {
    clearInterval(ticking);
    const msg = document.querySelector('#sdUpdate .sd-up-msg'); if (msg) msg.innerHTML = '<b>업데이트하는 중…</b> 저장할 것을 먼저 보냅니다';
    document.querySelectorAll('#sdUpdate button').forEach(b => b.disabled = true);
    try { if (window.sd && sd.syncNow) await Promise.race([sd.syncNow(), new Promise(r => setTimeout(r, 15000))]); } catch (_) {}
    if (mac) {
      try { await mac.applyUpdate(); }   // 맥 앱이 새 화면 파일을 받고 다시 엶
      catch (e) { const m = document.querySelector('#sdUpdate .sd-up-msg'); if (m) m.textContent = '업데이트하지 못했습니다: ' + (e.message || e) + ' — 인터넷 연결을 확인해 주세요'; document.querySelectorAll('#sdUpdate button').forEach(b => b.disabled = false); pending = null; }
      return;
    }
    // 브라우저에 남아 있는 예전 파일을 새 파일로 바꿔 둔 뒤 새로 고침
    await Promise.all(FILES.map(f => fetch(f, { cache: 'reload' }).catch(() => {})));
    location.reload();
  }

  // 맥 앱 자체를 새로 받아야 하는 큰 업데이트
  function offerShell(ver) {
    pending = ver;
    bar(`<b>새 맥 앱 ${esc(ver)}</b>이 나왔습니다<span class="sd-up-count">이번 버전은 맥 앱을 새로 설치해야 합니다. 홈페이지에서 DMG를 내려받아 주세요.</span>`, [['홈페이지 열기', 'primary', () => { window.open('https://shepherdsdesk.github.io/shepherds-desk/'); close(); }], ['나중에', '', () => { ls.set(K_SNOOZE, String(Date.now() + SNOOZE_MS)); close(); pending = null; }]]);
  }

  // ── 알림 띠 ──
  function bar(inner, buttons, autoClose) {
    close();
    const el = document.createElement('div'); el.id = 'sdUpdate'; el.setAttribute('role', 'status');
    el.innerHTML = `<div class="sd-up-msg">${inner}</div><div class="sd-up-btns">${buttons.map(([t, cls], i) => `<button data-i="${i}" class="${cls}">${esc(t)}</button>`).join('')}</div>`;
    el.querySelectorAll('button').forEach(b => b.onclick = () => buttons[+b.dataset.i][2]());
    document.body.appendChild(el);
    if (autoClose) timer = setTimeout(close, autoClose);
  }
  function close() { clearTimeout(timer); document.getElementById('sdUpdate')?.remove(); }

  // 인터넷이 끊겨도 열리게 (홈 화면 앱 · 맥 앱 모두)
  if (isWeb && location.protocol === 'https:' && 'serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});

  window.sdCheckUpdate = () => { ls.set(K_SNOOZE, '0'); pending = null; return check(); };
  document.addEventListener('DOMContentLoaded', () => {
    showVersion(); announce();
    setTimeout(check, 6000); setInterval(check, CHECK_MS);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) check(); });
    let lastFocus = 0; window.addEventListener('focus', () => { if (Date.now() - lastFocus > 5 * 60 * 1000) { lastFocus = Date.now(); check(); } });
  });
  if (document.readyState !== 'loading') { showVersion(); announce(); setTimeout(check, 6000); setInterval(check, CHECK_MS); }
})();
