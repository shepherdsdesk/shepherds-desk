// Shepherd's Desk 4.0 — Supabase 연결 (앱스크립트 대신)
// 화면 코드(app.js)는 그대로 두고, 서버와 주고받는 이 파일만 바뀌었습니다.
// 요청 종류: get(불러오기) · rev(번호 확인) · put(저장) · ics(구글 캘린더 읽기) · link
(() => {
  'use strict';
  window.__sdStandalone = true;
  const isAndroid = !!window.AndroidBridge;
  const K_CONN = 'sd40.connection', K_SESS = 'sd40.session';
  const read = k => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (_) { return null; } };
  const write = (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); } catch (_) {} };

  // config.js에 주소와 공개 키를 적어 두면 모든 기기에서 로그인만 하면 됩니다.
  // 맥 앱(단독)에서는 기본으로 '이 맥에 저장'. 설정에서 Supabase(휴대폰과 함께)로 바꿀 수 있음
  const local = window.sdLocal || null, K_MODE = 'sd40.mode';
  let mode = local ? (localStorage.getItem(K_MODE) || 'local') : 'cloud';
  // 맥 앱: 창 왼쪽 위 닫기·최소화·최대화 단추 자리를 비워 둠
  if (local || window.sdMac) {   // 단독 맥 앱 · 웹을 여는 맥 앱 모두
    document.documentElement.classList.add('mac-shell');
    // 맥 앱에서는 '저장 안 된 내용' 경고가 창 닫기를 몰래 막아 버리므로 끔 (자료는 고칠 때마다 바로 맥에 저장됨)
    window.addEventListener('beforeunload', e => { e.stopImmediatePropagation(); }, true);
  }
  const pre = window.SD_CONFIG || {};
  let conn = read(K_CONN) || {};
  if (pre.supabaseUrl && pre.anonKey) conn = { url: pre.supabaseUrl, anon: pre.anonKey, fixed: true };
  let sess = read(K_SESS);
  const okUrl = u => /^https:\/\/[a-z0-9-]+\.supabase\.(co|in)\/?$/i.test(u || '');
  const base = () => String(conn.url || '').replace(/\/+$/, '');
  const ready = () => okUrl(conn.url) && !!conn.anon && !!(sess && sess.refresh_token);

  async function call(path, opt = {}, timeoutMs = 30000) {
    const ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), timeoutMs);
    try {
      const r = await fetch(base() + path, { ...opt, signal: ctl.signal, headers: { apikey: conn.anon, 'Content-Type': 'application/json', ...(opt.headers || {}) } });
      const text = await r.text(); let body = null;
      try { body = text ? JSON.parse(text) : null; } catch (_) { body = text; }
      if (!r.ok) { const e = new Error((body && (body.msg || body.message || body.error_description || body.error)) || ('서버 응답 ' + r.status)); e.status = r.status; throw e; }
      return body;
    } catch (e) { if (e.name === 'AbortError') throw new Error('서버 응답 시간이 초과되었습니다'); throw e; }
    finally { clearTimeout(timer); }
  }
  function keep(s) { sess = { access_token: s.access_token, refresh_token: s.refresh_token, expires_at: Date.now() + (s.expires_in || 3600) * 1000, email: (s.user && s.user.email) || (sess && sess.email) || '', uid: (s.user && s.user.id) || (sess && sess.uid) || '' }; write(K_SESS, sess); }
  async function login(email, password) { keep(await call('/auth/v1/token?grant_type=password', { method: 'POST', body: JSON.stringify({ email, password }) })); }
  let refreshing = null;
  async function refresh() {
    if (!refreshing) refreshing = call('/auth/v1/token?grant_type=refresh_token', { method: 'POST', body: JSON.stringify({ refresh_token: sess.refresh_token }) })
      .then(keep).catch(e => { if (e.status === 400 || e.status === 401) { sess = null; write(K_SESS, null); throw new Error('로그인이 만료되었습니다. 설정 → 동기화에서 다시 로그인해 주세요'); } throw e; })
      .finally(() => { refreshing = null; });
    return refreshing;
  }
  async function authed(path, opt, timeoutMs) {
    if (!ready()) throw new Error('Supabase에 로그인해 주세요 (설정 → 동기화와 백업 → 연결)');
    if (Date.now() > sess.expires_at - 60000) await refresh();
    const go = () => call(path, { ...opt, headers: { ...(opt && opt.headers || {}), Authorization: 'Bearer ' + sess.access_token } }, timeoutMs);
    try { return await go(); }
    catch (e) { if (e.status === 401) { await refresh(); return go(); } throw e; }
  }
  const tag = () => (base().match(/https:\/\/([a-z0-9]+)/i) || [, 'supa'])[1].slice(-6);

  async function getState(cols) {
    const rows = await authed('/rest/v1/sd_state?select=' + cols + '&limit=1', { method: 'GET' });
    return rows && rows[0] || null;
  }
  async function putState(baseRev, stateJson, device) {
    // 이미 글자로 된 자료를 다시 풀지 않고 그대로 붙여 보냄 (큰 자료도 빠르게)
    const body = '{"base_rev":' + (+baseRev || 0) + ',"device":' + JSON.stringify(device || '') + ',"new_state":' + stateJson + '}';
    return authed('/rest/v1/rpc/sd_put', { method: 'POST', body }, 60000);
  }

  window.__sdServer = async req => {
    if (local && (mode === 'local' || req.op === 'ics')) { const r = await local.request(req); if (r && r.error && req.op !== 'ics') throw new Error(r.error); return r; }
    if (req.op === 'get') { const r = await getState('rev,state,saved_at,device'); return r ? { rev: r.rev, state: r.state, savedAt: r.saved_at, by: r.device || '', file: tag() } : { rev: 0, state: null, savedAt: null, by: '', file: tag() }; }
    if (req.op === 'rev') { const r = await getState('rev,saved_at'); return { rev: r ? r.rev : 0, savedAt: r ? r.saved_at : null }; }
    if (req.op === 'put') { const r = await putState(req.baseRev, req.stateJson, req.device); return r && r.ok ? { ...r, file: tag() } : r; }
    if (req.op === 'ics') {
      // 구글 캘린더는 Supabase의 작은 기능(ics)이 대신 받아 옵니다. 설치하지 않았으면 조용히 건너뜀.
      try { return await authed('/functions/v1/ics', { method: 'POST', body: JSON.stringify({ urls: req.urls || [] }) }, 45000); }
      catch (e) { return { results: (req.urls || []).map(() => ({ error: '캘린더 기능(ics)이 설치되지 않았습니다' })) }; }
    }
    if (req.op === 'link') return { url: base(), token: '', supabase: true };
    return { error: '알 수 없는 요청' };
  };

  // ── 예전 구글 앱스크립트 서버에서 한 번에 옮겨 오기 ──
  const gasOk = u => /^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec\/?$/.test(u);
  async function fromGas(url, token) {
    const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ op: 'get', k: token }), redirect: 'follow' });
    if (!r.ok) throw new Error('구글 서버 응답 ' + r.status);
    const x = await r.json(); if (x.error) throw new Error(x.error);
    if (!x.state) throw new Error('구글 서버에 저장된 자료가 없습니다');
    return x.state;
  }

  // ── 연결·로그인 화면 ──
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  window.sdConfigure = () => {
    document.getElementById('sdConnection')?.remove();
    const cover = document.createElement('div'); cover.id = 'sdConnection';
    cover.style.cssText = 'position:fixed;inset:0;z-index:10000;background:var(--paper,#f7f4ee);overflow:auto;padding:48px 20px;color:var(--ink,#2a2925)';
    const box = document.createElement('div'); box.style.cssText = 'max-width:520px;margin:auto'; cover.appendChild(box);
    const field = (id, label, type, val, ph) => `<label for="${id}" style="display:block;font-weight:600;margin-top:16px">${label}</label><input id="${id}" type="${type}" value="${esc(val)}" placeholder="${esc(ph || '')}" autocomplete="${type === 'password' ? 'current-password' : 'off'}" style="width:100%;margin-top:6px;box-sizing:border-box">`;
    const signed = ready();
    const modeBox = local ? `<div class="sd-mode" style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;margin:14px 0 6px">
        <button type="button" data-mode="local" class="${mode === 'local' ? 'on' : ''}" style="text-align:left;padding:14px;border-radius:12px"><b>이 맥에만 저장</b><br><span class="muted" style="font-size:13px">로그인 없이 바로 씁니다. 예전 맥 앱 자료가 그대로 이어집니다.</span></button>
        <button type="button" data-mode="cloud" class="${mode === 'cloud' ? 'on' : ''}" style="text-align:left;padding:14px;border-radius:12px"><b>휴대폰과 함께 (Supabase)</b><br><span class="muted" style="font-size:13px">맥·휴대폰·웹이 같은 자료를 봅니다. 로그인이 필요합니다.</span></button>
      </div>` : '';
    box.innerHTML = `<h1 style="margin:0 0 6px">${local ? '자료 저장 방식' : '목자의 책상 연결'}</h1>
      <p class="muted" style="margin:0 0 8px">${local ? (mode === 'local' ? '지금은 <b>이 맥에만</b> 저장하고 있습니다.' : `지금은 <b>Supabase</b>${signed ? `(${esc(sess.email)})` : ''}에 저장하고 있습니다.`) : `4.0부터 자료는 Supabase에 저장됩니다. ${signed ? `지금 <b>${esc(sess.email)}</b>(으)로 연결되어 있습니다.` : '처음 한 번만 로그인하면 이 기기에서 계속 이어집니다.'}`}</p>
      ${modeBox}<div id="cCloud" ${local && mode === 'local' ? 'hidden' : ''}>
      ${conn.fixed ? '' : field('cUrl', 'Supabase 주소', 'url', conn.url || '', 'https://abcd1234.supabase.co') + field('cAnon', '공개 키 (anon / publishable)', 'password', conn.anon || '', 'eyJ… 또는 sb_publishable_…')}
      ${field('cEmail', '이메일', 'email', (sess && sess.email) || '', '')}${field('cPw', '비밀번호', 'password', '', '')}
      <p id="cErr" role="alert" style="color:#b3402a;min-height:1.4em;margin:12px 0 4px"></p>
      <div style="display:flex;gap:8px;flex-wrap:wrap"><button id="cLogin" class="primary">로그인</button>${signed ? '<button id="cOut">로그아웃</button>' : ''}</div></div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px">${local ? '<button id="cFolder">자료 폴더 열기</button>' : ''}<button id="cClose">닫기</button></div>
      <div id="cMove" hidden style="margin-top:28px;padding:18px;border:1px solid var(--line,#e2ddd2);border-radius:12px;background:var(--card,#fff)">
        <h3 style="margin:0 0 6px">새 저장소가 비어 있습니다</h3>
        <p class="muted" style="margin:0 0 4px">예전 구글 앱스크립트 서버의 자료를 그대로 옮겨 올 수 있습니다. 주소와 연결 키는 맥 앱이나 3.9 웹앱의 연결 설정에 있습니다.</p>
        ${field('gUrl', '예전 Google 웹앱 주소', 'url', (read('sd390.connection') || {}).url || '', 'https://script.google.com/macros/s/…/exec')}${field('gKey', '예전 연결 키', 'password', '', '')}
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:14px">${local ? '<button id="gLocal" class="primary">이 맥의 자료 올리기</button>' : ''}<button id="gMove" class="${local ? '' : 'primary'}">구글에서 옮겨 오기</button><button id="gSkip">새로 시작 (나중에 백업 파일 불러오기)</button></div>
      </div>
      <p class="faint" style="margin-top:28px;font-size:12.5px">${local && mode === 'local' ? '자료는 이 맥의 자료 폴더에 저장되고, 매일 한 부씩 30일치 백업이 남습니다. 백업 파일은 설정 → 연결·백업에서 저장하고 불러올 수 있습니다.' : '자료는 이 계정으로 로그인한 사람만 볼 수 있습니다. 인터넷이 끊겨도 이 기기에 먼저 저장했다가 연결되면 맞춥니다.'}</p>`;
    document.body.appendChild(cover);
    const $ = s => box.querySelector(s), err = t => { $('#cErr').textContent = t || ''; };
    $('#cClose').onclick = () => cover.remove();
    if ($('#cFolder')) $('#cFolder').onclick = () => local.openDataFolder();
    box.querySelectorAll('[data-mode]').forEach(b => b.onclick = () => {
      const m = b.dataset.mode;
      if (m === mode) { $('#cCloud').hidden = m === 'local'; return; }
      if (m === 'local') {
        if (!confirm('이 맥에 저장된 자료로 돌아갑니다. Supabase에서 고친 내용은 이 맥으로 옮겨지지 않습니다. 계속할까요?')) return;
        mode = 'local'; localStorage.setItem(K_MODE, 'local'); localStorage.removeItem('sd.web.cache.v1'); return finish();
      }
      $('#cCloud').hidden = false; box.querySelectorAll('[data-mode]').forEach(x => x.classList.toggle('on', x === b));
      if (ready()) { mode = 'cloud'; localStorage.setItem(K_MODE, 'cloud'); localStorage.removeItem('sd.web.cache.v1'); finish(); }
    });
    if ($('#cOut')) $('#cOut').onclick = () => { if (!confirm('로그아웃하면 이 기기의 화면 자료(임시 저장)도 비웁니다. 아직 보내지 못한 변경이 있다면 먼저 백업하세요. 계속할까요?')) return; sess = null; write(K_SESS, null); localStorage.removeItem('sd.web.cache.v1'); location.reload(); };
    const finish = () => location.reload();
    $('#cLogin').onclick = async () => {
      const b = $('#cLogin'), prevConn = conn;
      if (!conn.fixed) { const url = $('#cUrl').value.trim().replace(/\/+$/, ''), anon = $('#cAnon').value.trim(); if (!okUrl(url) || !anon) return err('https://○○○.supabase.co 형태의 주소와 공개 키를 넣어 주세요'); conn = { url, anon }; }
      const email = $('#cEmail').value.trim(), pw = $('#cPw').value; if (!email || !pw) return err('이메일과 비밀번호를 넣어 주세요');
      b.disabled = true; b.textContent = '확인 중…'; err('');
      try {
        const prevUid = sess && sess.uid;
        await login(email, pw);
        const row = await getState('rev');   // 표가 준비됐는지까지 확인
        if (local) { mode = 'cloud'; localStorage.setItem(K_MODE, 'cloud'); localStorage.removeItem('sd.web.cache.v1'); }
        if (!conn.fixed) write(K_CONN, conn);
        if (prevUid && prevUid !== sess.uid) localStorage.removeItem('sd.web.cache.v1');   // 다른 계정 자료가 섞이지 않게
        if (!row) { $('#cMove').hidden = false; b.textContent = '로그인됨'; return; }
        finish();
      } catch (e) {
        conn = prevConn; b.disabled = false; b.textContent = '로그인';
        err(/relation|does not exist|sd_state/i.test(e.message) ? 'Supabase에 표가 아직 없습니다. 안내서의 schema.sql을 먼저 실행해 주세요' : /Invalid login/i.test(e.message) ? '이메일 또는 비밀번호가 맞지 않습니다' : '연결하지 못했습니다: ' + e.message);
      }
    };
    $('#gSkip').onclick = finish;
    if ($('#gLocal')) $('#gLocal').onclick = async () => {
      const b = $('#gLocal'); b.disabled = true; b.textContent = '올리는 중…'; err('');
      try {
        const mine = await local.request({ op: 'get' });
        if (!mine || !mine.state) throw new Error('이 맥에 저장된 자료가 없습니다');
        const r = await putState(0, JSON.stringify(mine.state), '맥에서 올림');
        if (!r || !r.ok) throw new Error('이미 자료가 있어 덮어쓰지 않았습니다');
        alert('이 맥의 자료를 올렸습니다. 성도 ' + ((mine.state.people || []).length) + '명');
        finish();
      } catch (e) { b.disabled = false; b.textContent = '이 맥의 자료 올리기'; err('올리지 못했습니다: ' + e.message); }
    };
    $('#gMove').onclick = async () => {
      const b = $('#gMove'), url = $('#gUrl').value.trim(), key = $('#gKey').value.trim();
      if (!gasOk(url) || !key) return err('…/exec 로 끝나는 예전 주소와 연결 키를 넣어 주세요');
      b.disabled = true; b.textContent = '옮기는 중…'; err('');
      try {
        const state = await fromGas(url, key);
        const r = await putState(0, JSON.stringify(state), '구글에서 옮김');
        if (!r || !r.ok) throw new Error('이미 자료가 있어 덮어쓰지 않았습니다');
        localStorage.removeItem('sd.web.cache.v1');
        alert('옮기기를 마쳤습니다. 성도 ' + ((state.people || []).length) + '명, 메모 ' + ((state.notes || []).length) + '개');
        finish();
      } catch (e) { b.disabled = false; b.textContent = '구글에서 옮겨 오기'; err('옮기지 못했습니다: ' + e.message); }
    };
  };

  if (isAndroid && window.AndroidBridge.saveFile) {
    window.sd390SaveBlob = async (name, blob) => { const bytes = new Uint8Array(await blob.arrayBuffer()); let text = ''; for (let i = 0; i < bytes.length; i += 16384) text += String.fromCharCode(...bytes.subarray(i, i + 16384)); AndroidBridge.saveFile(name, blob.type || 'application/octet-stream', btoa(text)); };
  }
  document.addEventListener('DOMContentLoaded', () => { if (mode !== 'local' && !ready()) window.sdConfigure(); });
})();
