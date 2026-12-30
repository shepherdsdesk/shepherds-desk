// ── 4.2: 부고 — 문자 읽기(AI 없이) · 공지 문자 만들기 · 교적 기록 만들기 ──
const Obit = (() => {
  const EVENTS = [['visit', '조문예배'], ['comfort', '위로예배'], ['coffin', '입관예배'], ['service', '천국환송예배']];
  const EV_NAME = Object.fromEntries(EVENTS);
  const RANKS = ['원로목사', '목사', '전도사', '은퇴장로', '원로장로', '시무장로', '장로', '명예권사', '은퇴권사', '원로권사', '시무권사', '권사', '안수집사', '서리집사', '집사', '권찰', '청년', '성도'];
  const RELS = ['부친', '모친', '장인', '장모', '빙부', '빙모', '시부', '시모', '조부', '조모', '외조부', '외조모', '남편', '아내', '배우자', '아들', '딸', '형', '오빠', '누나', '언니', '남동생', '여동생', '동생', '형제', '자매', '사위', '며느리', '손자', '손녀', '조카', '숙부', '숙모', '고모', '이모', '외삼촌', '백부', '백모'];
  const blank = () => ({ districts: [], form: 'deceased', dead: '', rank: '', member: '', memberRank: '', memberId: '', relation: '', kin: '', kinRows: [],
    hall: '', room: '', noHall: false, events: EVENTS.map(([k]) => ({ k, when: '', ride: 'off', stops: [], text: '' })), leave: '', burial: '', notes: '', bio: {}, extra: '' });
  const clean = s => String(s == null ? '' : s).replace(/\r/g, '').replace(/：/g, ':').replace(/[ \t\u00a0]+/g, ' ');
  // 괄호 짝을 맞춰 가장 바깥 괄호 안을 꺼냄 (닫는 괄호가 빠진 문자도 받아 줌)
  function outerParen(s) {
    const i = s.indexOf('('); if (i < 0) return null; let d = 0;
    for (let j = i; j < s.length; j++) { if (s[j] === '(') d++; else if (s[j] === ')') { d--; if (!d) return { before: s.slice(0, i), inside: s.slice(i + 1, j), after: s.slice(j + 1) }; } }
    const end = s.search(/\)?\s*소천/); return { before: s.slice(0, i), inside: s.slice(i + 1, end > i ? end : s.length).replace(/\)+$/, ''), after: '' };
  }
  const splitTop = s => { const out = []; let d = 0, cur = ''; for (const ch of s) { if (ch === '(') d++; if (ch === ')') d--; if (ch === ',' && d <= 0) { out.push(cur.trim()); cur = ''; } else cur += ch; } if (cur.trim()) out.push(cur.trim()); return out; };
  const rankOf = t => RANKS.find(r => t.endsWith(r)) || '';
  function kinRow(t) {   // "이금자 권사 남편" · "딸 지윤경 권사(2교구)" · "정수경 집사(7교구) 모친"
    let district = ''; t = t.replace(/\((\d+|청장년|연합)교구\)?/, (m, d) => { district = d + '교구'; return ''; }).replace(/\s+/g, ' ').trim();
    const w = t.split(' '); let relation = '', pre = '';
    if (RELS.includes(w[w.length - 1]) && w.length > 1) relation = w.pop(); else if (RELS.includes(w[0]) && w.length > 1) { relation = w.shift(); pre = 'front'; }
    const rank = w.length > 1 && RANKS.includes(w[w.length - 1]) ? w.pop() : '';
    return { name: w.join(' '), rank, relation, district, front: pre === 'front' };
  }
  const FRONT = ['아들', '딸', '사위', '며느리', '손자', '손녀'];
  const kinText = rows => rows.filter(r => r.name || r.relation).map(r => (r.front != null ? r.front : FRONT.includes(r.relation)) ? [r.relation, r.name, r.rank].filter(Boolean).join(' ') + (r.district ? `(${r.district})` : '')
    : [r.name, r.rank].filter(Boolean).join(' ') + (r.district ? `(${r.district})` : '') + (r.relation ? ' ' + r.relation : '')).join(', ');
  function splitHall(t) {
    t = t.trim(); const m = t.match(/\s*((?:특실|VIP실|특\s*\d+호|[가-힣A-Za-z]*\d+호실?|[가-힣]{1,4}실|호실\s*미정)(?:\s*\(\d+층\))?)$/i) || t.match(/\s*\((호실\s*미정|[^)]*\d+호[^)]*)\)$/);
    if (!m) return { hall: t, room: '' }; let hall = t.slice(0, t.length - m[0].length).trim(), room = m[1].trim();
    if (!hall) return { hall: t, room: '' }; return { hall, room };
  }
  const FIELD = /^[●•◆■▶\-]?\s*(무빈소|빈소|장례식장|조문예배|위로예배|입관예배|천국환송예배|발인예배|발인|장지)\s*:?\s*(.*)$/;
  const RIDE = /^[-–•·]?\s*([가-힣A-Za-z0-9 ·()]{1,14}?)\s*:\s*((?:오전|오후|새벽|낮|밤)?\s*\d{1,2}(?::\d{2}|시)(?:\s*\d{1,2}\s*분)?(?:\s*\([^)]*\))?)\s*$/;
  const BIO = /^[*※•-]?\s*(성명|출생일|생년월일|소천일|교회\s*등록|등록일|세례|입교|직분)\s*:\s*(.+)$/;
  function parse(text) {
    const d = blank(), notes = [], lines = clean(text).split('\n').map(x => x.trim());
    let cur = null, inBus = false, titleDone = false;
    for (let raw of lines) {
      if (!raw) continue;
      if (/^\d{4}-\d{2}$/.test(raw)) continue;
      if (/^\([^)]*\)$/.test(raw)) continue;                             // (최종) 같은 메모 줄
      raw = raw.replace(/^\((?:최종|수정|정정|재공지|변경)\)\s*/, '');
      const h = raw.match(/^\[([^\]]*?)\s*訃告\s*\]\s*(.*)$/) || raw.match(/^\[([^\]]*?)\s*부고\s*\]\s*(.*)$/);
      if (h) { d.districts = (h[1].match(/(\d+|청장년|연합)교구/g) || []); raw = h[2].trim(); if (!raw) continue; }
      const b = raw.match(BIO); if (b) { const key = { 성명: 'name', 출생일: 'birth', 생년월일: 'birth', 소천일: 'death', 등록일: 'reg', 세례: 'baptism', 입교: 'confirm', 직분: 'rank' }[b[1].replace(/\s/g, '')] || (/등록/.test(b[1]) ? 'reg' : b[1]); d.bio[key] = b[2].trim(); continue; }
      if (!titleDone && /소천|별세|召天/.test(raw) && !FIELD.test(raw)) { titleLine(d, raw); titleDone = true; continue; }
      const f = raw.match(FIELD);
      if (f) {
        const k = f[1], v = f[2].trim(); inBus = false; cur = null;
        if (k === '빈소' || k === '장례식장' || k === '무빈소') { const x = splitHall(v); d.hall = x.hall; d.room = x.room; d.noHall = k === '무빈소'; continue; }
        if (k === '발인') { d.leave = v; continue; } if (k === '장지') { d.burial = v; continue; }
        const key = k === '발인예배' ? 'service' : EVENTS.find(e => e[1] === k)[0]; cur = d.events.find(e => e.k === key); cur.when = v; continue;
      }
      if (cur) {
        if (/^[-*※]?\s*차량\s*(시간|운행|안내)?\s*:?\s*$/.test(raw)) { inBus = true; continue; }
        const r = raw.match(RIDE);
        if (r && (inBus || /^[-–]/.test(raw) || /출발|역|경유|선교관|교회|공원|프라자/.test(r[1]))) { cur.ride = 'stops'; cur.stops.push({ stop: r[1].trim(), time: r[2].trim() }); continue; }
        if (/개별\s*이동/.test(raw) && !/^[*※]/.test(raw)) { cur.ride = 'self'; continue; }
        if (/차량\s*운행(은|이)?\s*없/.test(raw)) { cur.ride = 'none'; continue; }
      }
      cur = null; inBus = false;
      if (/^[*※]/.test(raw) || !notes.length) notes.push(raw); else notes[notes.length - 1] += '\n' + raw;
    }
    d.notes = notes.join('\n');
    if (!d.districts.length) d.districts = [];
    return d;
  }
  function titleLine(d, raw) {
    let s = raw.replace(/\s*(소천|별세|召天)\s*\.?\s*$/, '').replace(/\s+/g, ' ').trim(), paren = outerParen(s);
    if (paren) s = paren.before.trim();
    if (/^故/.test(s)) {
      d.form = 'deceased'; s = s.replace(/^故\s*/, ''); const w = s.split(' '); d.dead = w.shift() || ''; d.rank = w.join(' ');
      if (!d.rank && d.dead) { const r = rankOf(d.dead); if (r && d.dead.length > r.length) { d.rank = r; d.dead = d.dead.slice(0, -r.length); } }
    } else {
      d.form = 'family'; const w = s.split(' '); if (RELS.includes(w[w.length - 1])) d.relation = w.pop(); d.member = w.shift() || ''; d.memberRank = w.join(' ');
    }
    if (paren) { d.kin = paren.inside.trim(); d.kinRows = splitTop(d.kin).map(kinRow); }
  }
  // 공지 문자 (5교구 공지 모양 그대로)
  function format(d, o = {}) {
    const L = [], dist = (d.districts && d.districts.length ? d.districts : [o.district || '']).filter(Boolean);
    if (dist.length) L.push(`[${dist.join(', ')} 訃告]`);
    const kin = d.kinRows && d.kinRows.length ? kinText(d.kinRows) : d.kin;
    if (d.form === 'family') L.push(`${[d.member || '○○○', d.memberRank, d.relation].filter(Boolean).join(' ')}${kin ? `(${kin})` : ''} 소천`);
    else L.push(`故 ${[d.dead || '○○○', d.rank].filter(Boolean).join(' ')}${kin ? `(${kin})` : ''} 소천`);
    if (d.hall || d.room) L.push(`● ${d.noHall ? '무빈소' : '빈소'}: ${[d.hall, /^호실\s*미정$/.test(d.room) ? '(호실 미정)' : d.room].filter(Boolean).join(' ')}`);
    for (const e of d.events || []) {
      if (!e.when) continue; L.push(`● ${EV_NAME[e.k]}: ${e.when}`);
      if (e.ride === 'stops') for (const s of e.stops || []) { if (s.stop && s.time) L.push(`- ${s.stop}: ${s.time}`); }
      if (e.ride === 'self') L.push('- 차량은 개별이동합니다.');
      if (e.ride === 'none') L.push('- 차량운행은 없습니다.');
      if (e.ride === 'text' && e.text) L.push(e.text);
    }
    if (d.leave) L.push(`● 발인: ${d.leave}`);
    if (d.burial) L.push(`● 장지: ${d.burial}`);
    if (d.notes && d.notes.trim()) L.push(d.notes.trim());
    return L.join('\n');
  }
  // 교적 심방란에 붙여 넣을 기록
  function record(d, o = {}) {
    const who = d.form === 'family' ? `${[d.member, d.memberRank].filter(Boolean).join(' ')} ${d.relation || '가족'}${d.dead ? '(故 ' + d.dead + ')' : ''} 소천` : `故 ${[d.dead, d.rank].filter(Boolean).join(' ')} 소천`;
    const kin = d.kinRows && d.kinRows.length ? kinText(d.kinRows) : d.kin;
    const parts = [`[장례] ${o.date || ''} ${who}`.replace(/\s+/g, ' ').trim()];
    if (kin) parts.push(`유가족: ${kin}`);
    if (d.hall) parts.push(`${d.noHall ? '무빈소' : '빈소'}: ${[d.hall, d.room].filter(Boolean).join(' ')}`);
    for (const e of d.events || []) if (e.when) parts.push(`${EV_NAME[e.k]}: ${e.when}`);
    if (d.leave) parts.push(`발인: ${d.leave}`); if (d.burial) parts.push(`장지: ${d.burial}`);
    const n = (d.notes || '').split('\n').map(x => x.replace(/^[*※]\s*/, '').trim()).filter(x => x && !/차량|개별이동|공지해 드립니다|운영될 예정/.test(x));
    if (n.length) parts.push(n.join(' '));
    if (o.by) parts.push(`(${o.by})`);
    return parts.join(' / ');
  }
  const title = d => d.form === 'family' ? `${[d.member, d.memberRank].filter(Boolean).join(' ')} ${d.relation}`.trim() : `故 ${[d.dead, d.rank].filter(Boolean).join(' ')}`.trim();
  const smsBytes = t => [...String(t || '')].reduce((n, ch) => n + (ch.charCodeAt(0) > 127 ? 2 : 1), 0);
  return { EVENTS, EV_NAME, RANKS, RELS, blank, parse, format, record, title, kinRow, kinText, splitHall, smsBytes };
})();

// ── 4.2: 부고 작성 화면 (돌봄 → 장례) ──
const ObitUI = (() => {
  const st = { editing: null, d: null, id: null, tab: 'sms', override: null, date: '' };
  const HALLS = ['성남시의료원 장례식장', '분당서울대병원 장례식장', '분당차병원 장례식장', '분당제생병원 장례식장', '분당 성모장례식장'];
  const NOTES = ['*가족장으로 진행되며 교구에서는 조문예배로 섬깁니다.', '*차량은 개별이동합니다.', '※빈소는 내일 오전 10시부터 운영될 예정입니다.', '※이후의 장례일정은 추후 다시 공지해 드립니다.', '※장례는 교구장으로 진행됩니다.', '※장례는 타교회 주관으로 진행되고, 교구에서는 조문예배로 섬깁니다.'];
  const conf = () => S.obitConf || { routes: {}, halls: {} };
  const myDistrict = () => { const c = (S.settings && S.settings.care) || {}; const m = String(c.dept || '').match(/(\d+|청장년|연합)교구/); return m ? m[0] : ''; };
  const pLabel = p => `${p.name}${p.title ? ' ' + p.title : ''}${p.group ? ' · ' + p.group : ''}`;
  const people = () => S.people.filter(p => !p.hidden);
  const findPerson = v => { v = String(v || '').trim(); if (!v) return null; const ps = people(); return ps.find(p => pLabel(p) === v) || (ps.filter(p => p.name === v).length === 1 ? ps.find(p => p.name === v) : null); };
  const routeFor = dist => (conf().routes || {})[dist] || ['교회출발', '야탑역'];
  const text = () => st.override != null ? st.override : Obit.format(st.d, { district: myDistrict() });
  const recDate = () => (st.date || TODAY()).replace(/-/g, '.');
  const recText = () => Obit.record(st.d, { date: recDate() });
  const kinTxt = d => d.kinRows && d.kinRows.length ? Obit.kinText(d.kinRows) : d.kin;
  function obits() { return (S.obits || []).slice().sort((a, b) => String(b.date || '').localeCompare(String(a.date || ''))); }
  // ── 장례 칸 위쪽: 부고 목록 ──
  function listHtml() {
    const xs = obits();
    return `<section class="card obit-list"><div class="row"><h2 class="grow">부고</h2><button class="primary" id="obNew">새 부고 작성</button></div>
      <p class="past-hint">받은 부고 문자를 붙여 넣거나 칸을 채우면, 오른쪽 문자 화면에 공지가 바로 만들어집니다. 저장하면 유가족 성도에게 장례 후 위로 연락이 돌봄에 잡힙니다.</p>
      ${xs.length ? xs.slice(0, 30).map(o => `<article class="obit-row"><div class="grow"><b>${esc(o.title || '부고')}</b><small>${esc(o.date || '')}${o.careEventIds && o.careEventIds.length ? ' · 위로 연락 ' + o.careEventIds.length + '명' : ''}</small></div>
        <button class="small" data-ob-open="${esc(o.id)}">열기</button><button class="small ghost" data-ob-copy="${esc(o.id)}">문자 복사</button><button class="small ghost" data-ob-rec="${esc(o.id)}">교적 복사</button></article>`).join('') : '<div class="empty">아직 저장한 부고가 없습니다.</div>'}</section>`;
  }
  function bindList(root, rerender) {
    const n = root.querySelector('#obNew'); if (n) n.onclick = () => open(null, rerender);
    root.querySelectorAll('[data-ob-open]').forEach(b => b.onclick = () => open(b.dataset.obOpen, rerender));
    root.querySelectorAll('[data-ob-copy]').forEach(b => b.onclick = async () => { const o = (S.obits || []).find(x => x.id === b.dataset.obCopy); if (o && await copyText(o.text)) toast('부고 문자를 복사했습니다'); });
    root.querySelectorAll('[data-ob-rec]').forEach(b => b.onclick = async () => { const o = (S.obits || []).find(x => x.id === b.dataset.obRec); if (o && await copyText(o.record)) toast('교적 심방란에 붙여 넣으세요'); });
  }
  function open(id, rerender) {
    const o = id && (S.obits || []).find(x => x.id === id);
    st.id = o ? o.id : null; st.d = o ? JSON.parse(JSON.stringify(Object.assign(Obit.blank(), o.data))) : Obit.blank(); st.override = null; st.tab = 'sms'; st.date = o ? o.date : TODAY();
    if (!o) { const dist = myDistrict(); if (dist) st.d.districts = [dist]; }
    st.editing = true; st.rerender = rerender; rerender();
  }
  // ── 편집 화면 ──
  const evRide = e => `<div class="seg ob-ride" data-ride="${e.k}">${[['off', '표시 안 함'], ['stops', '정차지 시간'], ['self', '개별이동'], ['none', '운행 없음']].map(([v, l]) => `<button data-v="${v}" class="${e.ride === v ? 'on' : ''}">${l}</button>`).join('')}</div>`;
  const stopsHtml = e => e.ride !== 'stops' ? '' : `<div class="ob-stops">${e.stops.map((s, i) => `<div class="ob-stop"><input data-st="${e.k}" data-i="${i}" data-f="stop" value="${esc(s.stop)}" placeholder="정차지"><input data-st="${e.k}" data-i="${i}" data-f="time" value="${esc(s.time)}" placeholder="오후 3시 30분"><button class="small ghost" data-st-del="${e.k}" data-i="${i}" aria-label="정차지 빼기">빼기</button></div>`).join('')}
    <div class="row" style="gap:6px"><button class="small ghost" data-st-add="${e.k}">정차지 더하기</button><button class="small ghost" data-st-save="${e.k}">이 정차지를 교구 기본으로</button></div></div>`;
  function editorHtml() {
    const d = st.d, halls = [...new Set([...HALLS, ...Object.keys(conf().halls || {})])];
    return `<div class="page-head"><div><h1>돌봄</h1><div class="sub"><b>교구 부고 작성</b> · 칸을 채우는 대로 오른쪽 문자 화면에 공지가 만들어집니다. AI 없이 이 기기 안에서 처리합니다.</div></div><button id="obBack">부고 목록</button></div>
    <datalist id="obPeople">${people().map(p => `<option value="${esc(pLabel(p))}">`).join('')}</datalist>
    <datalist id="obRanks">${Obit.RANKS.map(r => `<option value="${r}">`).join('')}</datalist><datalist id="obRels">${Obit.RELS.map(r => `<option value="${r}">`).join('')}</datalist>
    <datalist id="obHalls">${halls.map(h => `<option value="${esc(h)}">`).join('')}</datalist>
    <div class="obit-grid"><div class="obit-form">
      <section class="card"><h2><em>01</em> 부고 가져오기</h2>
        <textarea id="obRaw" rows="5" placeholder="받으신 부고 문자를 그대로 붙여 넣으세요.\n사진 부고장은 사진 속 글자를 길게 눌러 복사(텍스트 인식)한 뒤 붙여 넣으시면 됩니다."></textarea>
        <div class="row" style="gap:6px"><button class="primary" id="obRead">문자 읽어 채우기</button><span class="faint" style="font-size:12.5px">AI 없이 기기 안에서 읽습니다. 읽은 뒤 원문과 꼭 대조해 주세요.</span></div></section>
      <section class="card"><h2><em>02</em> 고인과 유가족</h2>
        <div class="form"><label>교구</label><input id="obDist" value="${esc(d.districts.join(', '))}" placeholder="5교구 (여러 교구는 쉼표: 5교구, 7교구)">
        <label>누가 소천하셨나요</label><div class="seg" id="obForm"><button data-v="deceased" class="${d.form === 'deceased' ? 'on' : ''}">성도 본인 (故 ○○○)</button><button data-v="family" class="${d.form === 'family' ? 'on' : ''}">성도의 가족 (○○○ 집사 부친)</button></div>
        ${d.form === 'deceased' ? `<label>고인 성함</label><input data-k="dead" list="obPeople" value="${esc(d.dead)}" placeholder="이름 (성도 목록에서 고를 수 있습니다)"><label>고인 직분</label><input data-k="rank" list="obRanks" value="${esc(d.rank)}">`
          : `<label>성도</label><input data-k="member" list="obPeople" value="${esc(d.member)}" placeholder="유가족 성도 이름 (목록에서 고르면 직분이 채워집니다)"><label>직분</label><input data-k="memberRank" list="obRanks" value="${esc(d.memberRank)}"><label>고인과의 관계</label><input data-k="relation" list="obRels" value="${esc(d.relation)}" placeholder="부친 · 모친 · 장인 · 시모 · 빙부 …"><label>고인 성함 (선택)</label><input data-k="dead" value="${esc(d.dead)}" placeholder="공지에는 넣지 않고 교적 기록에만 남깁니다">`}
        <label>괄호 안 유가족</label><div class="ob-kin">${d.kinRows.map((r, i) => `<div class="ob-kinrow"><input data-kin="${i}" data-f="relation" list="obRels" value="${esc(r.relation)}" placeholder="관계"><input data-kin="${i}" data-f="name" list="obPeople" value="${esc(r.name)}" placeholder="이름"><input data-kin="${i}" data-f="rank" list="obRanks" value="${esc(r.rank)}" placeholder="직분"><input data-kin="${i}" data-f="district" value="${esc(r.district)}" placeholder="다른 교구"><button class="small ghost" data-kin-del="${i}">빼기</button></div>`).join('')}
          <button class="small ghost" id="obKinAdd">유가족 더하기</button></div></div></section>
      <section class="card"><h2><em>03</em> 빈소</h2><div class="form">
        <label>장례식장</label><input data-k="hall" list="obHalls" value="${esc(d.hall)}" placeholder="성남시의료원 장례식장"><label>호실</label><input data-k="room" value="${esc(d.room)}" placeholder="7호실 · 특실 · 호실 미정">
        <label></label><label class="cap-opt"><input type="checkbox" id="obNoHall" ${d.noHall ? 'checked' : ''}> 무빈소 (조문을 받지 않음)</label>
        <label>지도</label><div class="row" style="gap:6px"><a class="btnlike small" data-ext="1" href="https://map.naver.com/p/search/${encodeURIComponent(d.hall || '장례식장')}" target="_blank">네이버 지도</a><a class="btnlike small" data-ext="1" href="https://map.kakao.com/?q=${encodeURIComponent(d.hall || '장례식장')}" target="_blank">카카오맵</a></div></div></section>
      <section class="card"><h2><em>04</em> 예배와 차량</h2>${d.events.map(e => `<div class="ob-ev"><label>${Obit.EV_NAME[e.k]}</label><input data-ev="${e.k}" value="${esc(e.when)}" placeholder="12월 7일(월) 오후 4시">${e.when ? evRide(e) + stopsHtml(e) : ''}</div>`).join('')}
        <div class="form" style="margin-top:6px"><label>발인</label><input data-k="leave" value="${esc(d.leave)}" placeholder="12월 8일(화) 오전 7시"><label>장지</label><input data-k="burial" value="${esc(d.burial)}" placeholder="성남장례문화사업소"></div></section>
      <section class="card"><h2><em>05</em> 안내</h2><textarea id="obNotes" rows="3" placeholder="*가족장으로 진행되며 교구에서는 조문예배로 섬깁니다.">${esc(d.notes)}</textarea>
        <div class="ob-chips">${NOTES.map((n, i) => `<button class="small ghost" data-note="${i}">${esc(n.replace(/^[*※]/, ''))}</button>`).join('')}</div></section>
      <section class="card"><details ${Object.keys(d.bio || {}).length ? 'open' : ''}><summary><b>고인 약력</b> <span class="faint">천국환송예배·교적 기록용 (선택)</span></summary><div class="form">
        ${[['birth', '출생일'], ['death', '소천일'], ['reg', '교회 등록'], ['baptism', '세례']].map(([k, l]) => `<label>${l}</label><input data-bio="${k}" value="${esc((d.bio || {})[k] || '')}">`).join('')}</div></details>
        <div class="form"><label>기록 날짜</label><input type="date" id="obDate" value="${esc(st.date || TODAY())}"></div></section>
    </div>
    <aside class="obit-side"><div class="ob-phone"><div class="ob-phone-top"><b>문자</b><span>${esc(d.districts.join(', ') || '교구')} 공지</span></div>
      <div class="seg ob-tabs"><button data-tab="sms" class="${st.tab === 'sms' ? 'on' : ''}">문자 공지</button><button data-tab="rec" class="${st.tab === 'rec' ? 'on' : ''}">교적 기록</button></div>
      <div class="ob-screen"><div class="ob-bubble" id="obBubble"></div></div>
      <div class="ob-meta" id="obMeta"></div></div>
      <div class="ob-actions" id="obActs"></div><p class="warn" id="obWarn"></p></aside></div>`;
  }
  function paint() {
    const isSms = st.tab === 'sms', t = isSms ? text() : recText(), n = Obit.smsBytes(t);
    const bub = document.getElementById('obBubble'); if (!bub) return; bub.textContent = t;
    $('#obMeta').innerHTML = isSms ? `${n > 90 ? '장문' : '단문'} · ${n}바이트 · ${t.length}자${st.override != null ? ' · <b>직접 고친 내용</b> <button class="linkbtn" id="obReset">다시 만들기</button>' : ''}` : '오직교적 심방란에 그대로 붙여 넣으세요.';
    $('#obActs').innerHTML = isSms ? `<button class="primary" id="obCopy">문자 복사</button><button id="obSend">교구에 문자 보내기</button><button id="obEdit">직접 고치기</button><button id="obSave">저장</button>` : `<button class="primary" id="obRecCopy">교적용 복사</button><button id="obSave">저장</button>`;
    const d = st.d, miss = []; if (d.form === 'deceased' ? !d.dead : !(d.member && d.relation)) miss.push(d.form === 'deceased' ? '고인 성함' : '성도와 관계'); if (!d.hall) miss.push('빈소');
    d.events.forEach(e => { if (e.when && e.ride === 'stops' && e.stops.some(s => !s.time)) miss.push(Obit.EV_NAME[e.k] + ' 차량 시간'); });
    $('#obWarn').textContent = miss.length ? '확인 필요 · ' + miss.join(', ') : '';
    const r = $('#obReset'); if (r) r.onclick = () => { st.override = null; paint(); };
    const c = $('#obCopy'); if (c) c.onclick = async () => { if (await copyText(text())) toast('부고 문자를 복사했습니다'); };
    const rc = $('#obRecCopy'); if (rc) rc.onclick = async () => { if (await copyText(recText())) toast('교적 심방란에 붙여 넣으세요'); };
    const ed = $('#obEdit'); if (ed) ed.onclick = () => editText();
    const sv = $('#obSave'); if (sv) sv.onclick = save;
    const sd2 = $('#obSend'); if (sd2) sd2.onclick = sendParish;
  }
  function editText() {
    modal(`<h3>문자 직접 고치기</h3><p class="muted">여기서 고친 내용은 칸을 다시 바꾸기 전까지 그대로 쓰입니다.</p><textarea id="obOv" rows="14" style="width:100%">${esc(text())}</textarea><div class="btns"><button id="obOvC">취소</button><button class="primary" id="obOvOk">적용</button></div>`);
    $('#obOvC').onclick = closeModal; $('#obOvOk').onclick = () => { st.override = $('#obOv').value; closeModal(); paint(); };
  }
  function sendParish() {
    const t = text(); st.editing = false;
    msgUi.focus = null; msgUi.sel = {}; msgUi.aud = ''; msgUi.verse = { mode: 'none' };
    go('message:__custom'); msgUi.custom = t; msgUi.edits = {}; if (tab === 'message') renderMessage();
    toast('대상(교구·사랑방)을 고르고 보내세요. 문구에 {호칭}을 넣으면 사람마다 이름이 들어갑니다.');
  }
  async function save() {
    const d = st.d, ids = new Set(((st.id && (S.obits || []).find(x => x.id === st.id)) || {}).careEventIds || []), title = Obit.title(d), date = st.date || TODAY();
    // 유가족 성도에게 '별세' 돌봄 기록 → 장례 후 위로 연락이 돌봄에 잡힘 (이미 만든 분은 건너뜀)
    const targets = [];
    if (d.form === 'family' && d.memberId) targets.push(d.memberId);
    for (const r of d.kinRows || []) if (r.pid) targets.push(r.pid);
    const have = new Set((S.careEvents || []).filter(e => ids.has(e.id)).map(e => e.personId));
    for (const pid of [...new Set(targets)]) { if (have.has(pid)) continue;
      const e = await act('careEvent.add', { personId: pid, kind: '별세', date, text: d.form === 'family' ? `${d.relation || '가족'}${d.dead ? ' 故 ' + d.dead : ''} 소천` : `${title} 소천` }); if (e && e.id) ids.add(e.id); }
    const o = await act('obit.save', { id: st.id, data: d, text: text(), record: recText(), date, title, careEventIds: [...ids] });
    if (o && o.id) st.id = o.id;
    if (d.hall && !(conf().halls || {})[d.hall] && !HALLS.includes(d.hall)) await act('obit.conf', { halls: { [d.hall]: 1 } });
    toast(ids.size ? `저장했습니다 · 유가족 ${ids.size}명에게 장례 후 위로 연락이 잡혔습니다` : '저장했습니다 · 유가족을 성도 목록에서 고르면 위로 연락이 돌봄에 잡힙니다');
  }
  function bind(root) {
    const re = () => { const y = root.scrollTop; st.rerender(); root.scrollTop = y; };
    const changed = () => { st.override = null; paint(); };
    root.querySelector('#obBack').onclick = () => { st.editing = false; st.rerender(); };
    root.querySelector('#obRead').onclick = () => { const raw = root.querySelector('#obRaw').value; if (!raw.trim()) return toast('부고 문자를 먼저 붙여 넣으세요');
      const p = Obit.parse(raw); if (!p.districts.length) p.districts = st.d.districts.length ? st.d.districts : [myDistrict()].filter(Boolean);
      for (const e of p.events) if (e.when && e.ride === 'off' && /개별\s*이동/.test(p.notes)) e.ride = 'off';
      if (p.form === 'family') { const m = findPerson(p.member); if (m) p.memberId = m.id; }
      p.kinRows.forEach(r => { const m = findPerson(r.name); if (m) r.pid = m.id; });
      st.d = p; st.override = null; re(); toast('읽은 내용을 원문과 대조해 주세요'); };
    root.querySelector('#obDist').oninput = e => { st.d.districts = e.target.value.split(/[,·]/).map(x => x.trim()).filter(Boolean); changed(); };
    root.querySelectorAll('#obForm [data-v]').forEach(b => b.onclick = () => { st.d.form = b.dataset.v; changed(); re(); });
    root.querySelectorAll('[data-k]').forEach(i => i.oninput = () => { const k = i.dataset.k; let v = i.value;
      if ((k === 'member' || k === 'dead') && i.list) { const p = findPerson(v); if (p) { v = p.name; i.value = v; if (k === 'member') { st.d.memberRank = p.title || ''; st.d.memberId = p.id; const r = root.querySelector('[data-k="memberRank"]'); if (r) r.value = st.d.memberRank; } else { st.d.rank = p.title || st.d.rank; const r = root.querySelector('[data-k="rank"]'); if (r) r.value = st.d.rank; } } else if (k === 'member') st.d.memberId = ''; }
      st.d[k] = v; changed(); });
    root.querySelector('#obNoHall').onchange = e => { st.d.noHall = e.target.checked; changed(); };
    root.querySelectorAll('[data-kin]').forEach(i => i.oninput = () => { const r = st.d.kinRows[+i.dataset.kin]; let v = i.value;
      if (i.dataset.f === 'name') { const p = findPerson(v); if (p) { v = p.name; i.value = v; r.pid = p.id; if (!r.rank) { r.rank = p.title || ''; const rr = root.querySelector(`[data-kin="${i.dataset.kin}"][data-f="rank"]`); if (rr) rr.value = r.rank; } } else r.pid = ''; }
      if (i.dataset.f === 'relation') delete r.front; r[i.dataset.f] = v; changed(); });
    root.querySelectorAll('[data-kin-del]').forEach(b => b.onclick = () => { st.d.kinRows.splice(+b.dataset.kinDel, 1); if (!st.d.kinRows.length) st.d.kin = ''; changed(); re(); });
    root.querySelector('#obKinAdd').onclick = () => { if (!st.d.kinRows.length && st.d.kin) st.d.kinRows = []; st.d.kinRows.push({ name: '', rank: '', relation: '', district: '' }); re(); };
    root.querySelectorAll('[data-ev]').forEach(i => i.oninput = () => { const e = st.d.events.find(x => x.k === i.dataset.ev), had = !!e.when; e.when = i.value; changed(); if (!had && e.when) re(); });
    root.querySelectorAll('[data-ride] [data-v]').forEach(b => b.onclick = () => { const e = st.d.events.find(x => x.k === b.closest('[data-ride]').dataset.ride); e.ride = b.dataset.v;
      if (e.ride === 'stops' && !e.stops.length) e.stops = routeFor(st.d.districts[0] || myDistrict()).map(stop => ({ stop, time: '' })); changed(); re(); });
    root.querySelectorAll('[data-st]').forEach(i => i.oninput = () => { const e = st.d.events.find(x => x.k === i.dataset.st); e.stops[+i.dataset.i][i.dataset.f] = i.value; changed(); });
    root.querySelectorAll('[data-st-del]').forEach(b => b.onclick = () => { const e = st.d.events.find(x => x.k === b.dataset.stDel); e.stops.splice(+b.dataset.i, 1); changed(); re(); });
    root.querySelectorAll('[data-st-add]').forEach(b => b.onclick = () => { const e = st.d.events.find(x => x.k === b.dataset.stAdd); e.stops.push({ stop: '', time: '' }); re(); });
    root.querySelectorAll('[data-st-save]').forEach(b => b.onclick = async () => { const e = st.d.events.find(x => x.k === b.dataset.stSave), dist = st.d.districts[0] || myDistrict() || '교구';
      await act('obit.conf', { routes: { [dist]: e.stops.map(s => s.stop).filter(Boolean) } }); toast(`${dist} 기본 정차지로 저장했습니다`); });
    root.querySelector('#obNotes').oninput = e => { st.d.notes = e.target.value; changed(); };
    root.querySelectorAll('[data-note]').forEach(b => b.onclick = () => { const n = NOTES[+b.dataset.note], ta = root.querySelector('#obNotes'); if (ta.value.includes(n)) return; ta.value = (ta.value.trim() ? ta.value.trim() + '\n' : '') + n; st.d.notes = ta.value; changed(); });
    root.querySelectorAll('[data-bio]').forEach(i => i.oninput = () => { st.d.bio = st.d.bio || {}; st.d.bio[i.dataset.bio] = i.value; changed(); });
    root.querySelector('#obDate').onchange = e => { st.date = e.target.value; paint(); };
    root.querySelectorAll('.ob-tabs [data-tab]').forEach(b => b.onclick = () => { st.tab = b.dataset.tab; root.querySelectorAll('.ob-tabs [data-tab]').forEach(x => x.classList.toggle('on', x === b)); paint(); });
    if (typeof bindExtLinks === 'function') bindExtLinks(root);
    paint();
  }
  return { st, listHtml, bindList, editorHtml, bind, open, get editing() { return !!st.editing; } };
})();

window.SD_VERSION = window.SD_VERSION || "4.0.0";
const SAMPLE_XLSX_B64 = "UEsDBBQAAAAIAA+9ZF1GEYrYEAEAAC8DAAATAAAAW0NvbnRlbnRfVHlwZXNdLnhtbMWSTU8CMRCG/0rTK9kWOBhjWDj4cVQP+APG7izb0E6bzrAu/96woAeDGhMST3OYd97nSdrFaohB9VjYJ6r1zEy1QnKp8bSp9cv6obrWigWogZAIa71H1qvlYr3PyGqIgbjWnUi+sZZdhxHYpIw0xNCmEkHYpLKxGdwWNmjn0+mVdYkESSo5dOjl4g5b2AVR94MgHT0KBtbq9hg8sGoNOQfvQHwi21PzhVKdCKZgGDPc+cyTIQZtzxIOm+8Bp7unHkvxDapnKPIIEWtth2DfUtm+prQ1P5ecsUxt6x02ye0ikhjOBaHhDlFiMOM0ETxNfuePYbbjmF1Y5LP/jx7zf/Jg2QfkS7/GWPpBtuOHX74DUEsDBBQAAAAIAA+9ZF2Y2uuLsQAAACcBAAALAAAAX3JlbHMvLnJlbHONz0FuwjAQheGrWLNvHLpACMVhg5CyrcIBjDNJrNgzlseAuX23peqi+6fv6e9ONQb1wCyeycCuaUEhOZ48LQau4+XjAEqKpckGJjTwQoFT331hsMUzyeqTqBoDiYG1lHTUWtyK0UrDCanGMHOOtkjDedHJus0uqD/bdq/zTwPeTTVMBvIw7UCNr4T/sXmevcMzu3tEKn9c/FqAGm1esBioQT85bzfmrakxgO47/RbYfwNQSwMEFAAAAAgAD71kXeYi0ETdAAAATAEAAA8AAAB4bC93b3JrYm9vay54bWyNkDFOw0AQRa+ymh6v7QIhy5s0CCk9HGDxjuNVdmesnQVMi0RFTcMJAFFxLecQiIRIoUv1pdG896XfLqcY1D0m8UwGqqIEhdSx87Q2cHN9dXYBSrIlZwMTGnhEgeWifeC0uWXeqCkGEgNDzmOjtXQDRisFj0hTDD2naLMUnNZaxoTWyYCYY9B1WZ7raD3B3tCkUxzc977DS+7uIlLeSxIGmz2TDH4UWLS7BvlLRTaigfnzeX55B7W7rZyBClRqvDOQVq4C/f97+/S1ffuYv1+PgPoIqH8BfejRhykWP1BLAwQUAAAACAAPvWRdE5tEis0AAAA0AgAAGgAAAHhsL19yZWxzL3dvcmtib29rLnhtbC5yZWxzvZFBasMwEEWvImZfy3YhlBIlm1DItrgHEPLYFpFmhEZJ7dsHWtokEEoXpavh/8X7D2a9nWNQJ8zimQw0VQ0KyXHvaTTw1r08PIGSYqm3gQkNLCiw3axfMdjimWTySdQcA4mBqZT0rLW4CaOVihPSHMPAOdoiFedRJ+sOdkTd1vVK52sG3DLVvjeQ930DqlsS/obNw+Ad7tgdI1K5M6HfOR9kQiygOptHLAa+K9Efp6nmGEDfl2n/Wab9SebxL2WkLAHlYvKZv+b1zbc3Z1BLAwQUAAAACAAPvWRdsiB8bscBAABSBAAADQAAAHhsL3N0eWxlcy54bWydlMGO2yAQhl8FcW+Ik2zUVsAeVrXUy152K/WKbewgDWABWdk99RUqtcdKvfUB+lbdPkSFcWyn2m2j+mBmhvm/gRFArzsN6EE6r6xhOFutMZKmtJUyDcPv7vMXLzHyQZhKgDWS4V56fM2pDz3Iu4OUAXUajGf4EEL7mhBfHqQWfmVbaToNtXVaBL+yriG+dVJUPoo0kM16vSdaKIM5NUed6+BRaY8mMLzGhNPamjmywSnAqf+AHgQwnGUxyQgtk//4/dOvrx/Rzx/fHj9/iVMk5ad/Qf5UlhasQ64pGM7H7zLgMHhOawUwrW+LU4DTVoQgnckVABrt+76VDBtrZMIMef/Ibpzos83V5QJvQVVxFc3NcmfbN1c3u33EFOOEMpXsZMXwfjfQF8Sp1jB4TgvrKummXWb4FOIUZB0Ip041hzgG28YaNgSrCaeVEo01AmKBk2I0PKelBLiLB+h9fcbuapROwtsqHgIUO30yFcBoJkxyIn9JS+wFdvtfWNTVE/9MvXs1y7NZvnlGjkTbQp/btMHRUwCzd3vUhXT5cEti9G8FL1jvs1Ay9mXR/LPWT1EUbwDDt1EMC3BxVBCUeaLtnlMyPwf8N1BLAwQUAAAACAAPvWRdHGxxjFQDAAAiDgAAGAAAAHhsL3dvcmtzaGVldHMvc2hlZXQxLnhtbK2XW2/TMBiG/4rlK5DokjqHIpQEcdqEhFQkTteh9VhEEleJWQdXpXQIGEexQgvttInThnaxwTZ1Evyh2vkPKG2VDclkwnCTunHe58vnPJVT6/RC4IN5HMUeCW1YnFIhwGGFVL3wlg2vXZ0unIQgpm5YdX0SYhvexTE87Vh1Et2O5zCmYCHww9iGc5TWTilKXJnDgRtPkRoOFwJ/lkSBS+MpEt1S4lqE3eooFPgKUlVTCVwvhI41Onfdw/X40BikJW4Scjv9crFqQxU6Vs0NMbh7peZ71IZFCCipXcKz9Bz2fRueQRC4FerN48tueqs3CaUkSOdHLVBsw9mI3MMhVBxLyQodHseOVSH++AgCLxwVCdyF0Wfdq9I5GxYRBJU7MSXBjcmJlJcF0CSADgJqbkCbBLSDgJ4b0CcB/SBg5gaMScDIAig/YE4CZhbQ8nsoTQKlIwLKeHVH633epa5jRaQOonTWsSrp4Ez6VG3ohb4X4is0giAez3qxY41sOxXX3Aq2YS3CMY7mMXR4f4d9blkKdSwlvUypTGBnZWBf7rM9EeycDKy5yVZesa0NAe+8DO/tFuv/5N86At4FCd5wq8HXtgWwaZmb+/CDP3wqgM1IwNjGMvu6/jtMiUg9MwZlxiABHeXTk+6z4WDAXnRF0kjw+JdXvLkpkkYCZhSKIFccCaZaVAtFpOkFwyydFMkj03S7xZo7YLjfKJfBeAVOAL7yki02ABI5JVOjtc2a63ypB9heiy3tD3c3QbnM1nqgKCoxI1GCfd3g75Z5/wfgnY98tQWSh7tJdxkkzwdJu8OXNnMk1DIJtb8vPNxv8H4j6fREEsrw9p7+QUIJ2JESSjBTCRFCqKBpmiaSUILJmuvJ8wHg/Z1UwpVPbE20nNMSZJFe/4z5zR49s0eXaHyrnWq7+FhkjwQv/aW9EO57EjCjgPLtkWCm9ui6rhcMwzBE9kgwRar8H8yMzCN48Gi8IYNjSEUmW2yBosrfLwP2eput9Y/nqGRkKhkSdXd7SbvDnojeKs5K8JJ2lz/oi1SSgA2/r6bt7zVEGknwUo1M0zQLpVKpJNJIZgHf7LD1AVt6BPhuL9sMRXJJwEVySWDK5eH3VYCSdpcttkQmKYfeypXs/53zC1BLAwQUAAAACAAPvWRdD0GLdEoDAAAEBwAAGAAAAHhsL3dvcmtzaGVldHMvc2hlZXQyLnhtbK2VzW7bRhDHX2Wwl8aATFLyR2yDYlAg6a2ntMgh6IGQmEiISAokE6uXQnbpQLUERE4kW3EoVUbkyEqFlraZWAGUHPwoPXJG71AspdI9FHYF9LJLDHdnfzPzn135TkkvwDPNsvOmkWZJQWKgGRkzmzcep9n3332zuMbAdlQjqxZMQ0uzHzWb3VHkTdN6Yuc0zYGSXjDsNMs5TnFDFO1MTtNVWzCLmlHSC49MS1cdWzCtx6JdtDQ1G23SC2JKklZFXc0bTJEzZsGORtDzHIKBrpaieTOfdXJpti4xyDy1HVN/MDUkmajI4nRf5PGu6qiKbJmbYPG/ipzhH18nGThpljcKeUO771hMkfO2IkfQG3ZRzWhpVrQ0W7OeaUwh9xRfuIDvd7B6AnSwRztloJ9bk0YNaHtIhwM8a8qio8gi9yJmFFm0zM342FR8bGqeY6/xuBR7XJrHY1IANo2CAVW9ye6I2i2gVoWqHlDPvZX6aWWy/8sCtV2gfpkO/fC8C9PwsdoC6jbxPMDjMUya0QY6qEef+NGlxgCou0XemNwRHTaEa/CXY/zlefBTAtDZbxEotQN85yaA+lv4kc/bQ+zsoT9IAB342P5MZ60EhH6Zjk4TQG/H9LyWABw08P3JArXLf4d36uN2C9BvhF9G1C8D9is346/E+Cvz4C8JMMXGfg2oU6H9IJJVfYDVClZ7AuB2C08iDvo04pT4yaU3NcC9Ou00+OIw8Mj/nXY/zLZcQ7kaU67OQ7ksXGUQdxsgJaVFSZKmA7f9OoZF4BpA9y3tB7Oi4yAAanaoU8d3Q5CoHUQ1aY95onlAzd3/RH07pr49D/WKANQtU+c4UuPLHtzPacWcZmW/suGuZj+BP5+/nAn58oKqQ/QHkenhrKm5UrojavXCkf8DHdTJ9XixYFKrUXvM+yE87+JxcLM41uIA1uYJYHUqjj9GEPqvI4FGUrm8iItxeRGLPMpup8LLwzuPr+7U8cVrXocjD8LTAN0Kels3p3s9pl3/n66mpHR1yUrz+Aw/DMNReXYvcX3RK5+qHg6CjVkZoophtUeHAR55+MqLDN/mM5Zpm48cuFfKaIVbQqlglxaAJwL9NzNpXjXZv6GL/3gqxPgFU/4CUEsBAhQDFAAAAAgAD71kXUYRitgQAQAALwMAABMAAAAAAAAAAAAAAIABAAAAAFtDb250ZW50X1R5cGVzXS54bWxQSwECFAMUAAAACAAPvWRdmNrri7EAAAAnAQAACwAAAAAAAAAAAAAAgAFBAQAAX3JlbHMvLnJlbHNQSwECFAMUAAAACAAPvWRd5iLQRN0AAABMAQAADwAAAAAAAAAAAAAAgAEbAgAAeGwvd29ya2Jvb2sueG1sUEsBAhQDFAAAAAgAD71kXRObRIrNAAAANAIAABoAAAAAAAAAAAAAAIABJQMAAHhsL19yZWxzL3dvcmtib29rLnhtbC5yZWxzUEsBAhQDFAAAAAgAD71kXbIgfG7HAQAAUgQAAA0AAAAAAAAAAAAAAIABKgQAAHhsL3N0eWxlcy54bWxQSwECFAMUAAAACAAPvWRdHGxxjFQDAAAiDgAAGAAAAAAAAAAAAAAAgAEcBgAAeGwvd29ya3NoZWV0cy9zaGVldDEueG1sUEsBAhQDFAAAAAgAD71kXQ9Bi3RKAwAABAcAABgAAAAAAAAAAAAAAIABpgkAAHhsL3dvcmtzaGVldHMvc2hlZXQyLnhtbFBLBQYAAAAABwAHAMYBAAAmDQAAAAA=";
// 한글 정렬 속도: localeCompare(…, 'ko')는 부를 때마다 정렬 규칙을 새로 만들어 성도가 많으면 느려집니다.
// 같은 규칙을 한 번 만들어 두고 다시 씁니다(결과는 똑같습니다).
(function () {
  if (String.prototype.localeCompare.__sdFast) return;
  const orig = String.prototype.localeCompare, cache = new Map();
  const fast = function (that, loc, opt) {
    if (loc === undefined && opt === undefined) return orig.call(this, that);
    const k = String(loc) + '|' + (opt ? JSON.stringify(opt) : '');
    let c = cache.get(k); if (!c) { c = new Intl.Collator(loc, opt); cache.set(k, c); }
    return c.compare(String(this), String(that));
  };
  fast.__sdFast = true;
  String.prototype.localeCompare = fast;
})();
// 화면들이 함께 쓰는 도우미
const DAYS = ['일', '월', '화', '수', '목', '금', '토'];
const CATS = ['예배', '설교', '심방', '행정', '개인', '기도'];
// 분류 색: [바탕, 테두리, 글자]
const CAT_COLORS = { 예배: ['#f6e7c6', '#b8892e', '#5f420c'], 설교: ['#dbe8f7', '#3d6fa8', '#1d4068'], 심방: ['#dcefd9', '#3e7a4a', '#20482a'],
  행정: ['#fff1b3', '#b39a1c', '#544810'], 개인: ['#f8dfe6', '#b5566f', '#642637'], 기도: ['#e8e0f5', '#7357a8', '#3e2c63'], '': ['#ebe9e4', '#8a857a', '#3a3833'] };
const EXT_COLORS = { 파랑: '#3d6fa8', 초록: '#3e7a4a', 빨강: '#b5473a', 보라: '#7357a8', 주황: '#c47a1f', 회색: '#6b675e' };
// 메모 색: [바탕, 윗줄, 글자]
const NOTE_COLORS = { yellow: ['#fff4c2', '#f3e08a', '#4d4114'], peach: ['#ffe4cf', '#f6c49d', '#5a3517'], pink: ['#fbe0e8', '#f0b5c6', '#5d2334'],
  lavender: ['#ebe3fb', '#cdbcf0', '#3e2c63'], sky: ['#dcebfb', '#aecdef', '#1d4068'], mint: ['#d7f1e7', '#a6dcc6', '#1d4a3a'],
  sage: ['#e6f1d6', '#c4dca2', '#34461a'], gray: ['#eeede9', '#d6d3cb', '#3a3833'] };
const NOTE_COLOR_NAMES = { yellow: '노랑', peach: '살구', pink: '분홍', lavender: '보라', sky: '하늘', mint: '민트', sage: '연두', gray: '회색' };
const CAT_NOTE_COLOR = { 예배: 'peach', 설교: 'sky', 심방: 'sage', 행정: 'yellow', 개인: 'pink', 기도: 'lavender' };
function noteVars(n) { const k = NOTE_COLORS[n.color] ? n.color : (CAT_NOTE_COLOR[n.category] || 'yellow'); const c = NOTE_COLORS[k]; return `--nb:${c[0]};--ns:${c[1]};--ni:${c[2]}`; }
function catVars(cat) { const c = CAT_COLORS[cat] || CAT_COLORS['']; return `--bg:${c[0]};--bd:${c[1]};--fg:${c[2]}`; }

const $ = (sel, el = document) => el.querySelector(sel);
const $$ = (sel, el = document) => [...el.querySelectorAll(sel)];
function esc(s) { return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
function pad(n) { return String(n).padStart(2, '0'); }
function ymd(d) { return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; }
function parseLocal(s) {
  const m = /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2}))?/.exec(s || '');
  return m ? new Date(+m[1], +m[2] - 1, +m[3], m[4] ? +m[4] : 0, m[5] ? +m[5] : 0) : null;
}
function addDays(d, n) { const x = new Date(d); x.setDate(x.getDate() + n); return x; }
function fmtDate(s, withYear) {
  const d = typeof s === 'string' ? parseLocal(s) : s; if (!d) return '';
  return `${withYear ? d.getFullYear() + '. ' : ''}${d.getMonth() + 1}/${d.getDate()}(${DAYS[d.getDay()]})`;
}
function fmtTime(s) { const d = typeof s === 'string' ? parseLocal(s) : s; return d ? `${pad(d.getHours())}:${pad(d.getMinutes())}` : ''; }
function fmtWhen(start) {
  const d = parseLocal(start); if (!d) return '';
  const today = ymd(new Date()), tm = ymd(addDays(new Date(), 1)), key = ymd(d);
  const day = key === today ? '오늘' : key === tm ? '내일' : fmtDate(d);
  return `${day} ${fmtTime(d)}`;
}
function relDue(due) {
  if (!due) return '';
  const t = ymd(new Date());
  if (due === t) return '오늘';
  if (due === ymd(addDays(new Date(), 1))) return '내일';
  if (due < t) { const n = Math.round((parseLocal(t) - parseLocal(due)) / 86400000); return `${n}일 지남`; }
  return fmtDate(due);
}
function personLabel(state, id) {
  const p = state.people.find(x => x.id === id);
  const m = p && typeof Care !== 'undefined' ? Care.meta(p) : '';
  return p ? `${p.name}${p.title ? ' ' + p.title : ''}${m ? ` (${m.replace(' · ', '·')})` : ''}` : '';
}
// (3.5) 일정에 연결된 성도들 (여러 명)
function evIds(e) { if (!e) return []; const a = Array.isArray(e.personIds) && e.personIds.length ? e.personIds : (e.personId ? [e.personId] : []); return [...new Set(a.filter(Boolean))]; }
function evPeopleLabel(state, e, long) {
  const ids = evIds(e); if (!ids.length) return '';
  if (ids.length === 1) return personLabel(state, ids[0]);
  const first = state.people.find(p => p.id === ids[0]);
  return `${first ? first.name + (first.title ? ' ' + first.title : '') : ''} 외 ${ids.length - 1}명`;
}
// 글 속에 등록된 성도 이름이 있으면 찾아 주기 (가장 긴 이름 우선)
function matchPerson(state, text) {
  if (!text) return null;
  const hits = state.people.filter(p => p.name && p.name.length >= 2 && text.includes(p.name));
  hits.sort((a, b) => b.name.length - a.name.length);
  return hits[0] || null;
}
function guessCategory(text) {
  if (/예배|새벽기도|기도회|주일|성찬|세례/.test(text) && !/설교 준비|원고/.test(text)) return '예배';
  if (/심방|문병|병원|환우|개업|이사|장례|조문/.test(text)) return '심방';
  if (/설교|원고|본문|묵상|성경공부/.test(text)) return '설교';
  if (/기도/.test(text)) return '기도';
  if (/회의|보고|결재|예산|T\.?F|공문|행정/.test(text)) return '행정';
  return '';
}
function toast(msg) {
  let t = document.getElementById('toast');
  if (!t) { t = document.createElement('div'); t.id = 'toast'; document.body.appendChild(t); }
  t.textContent = msg; t.className = 'show';
  clearTimeout(t._h); t._h = setTimeout(() => { t.className = ''; }, 2200);
}
function autosize(ta) { ta.style.height = 'auto'; ta.style.height = Math.max(ta.scrollHeight, 40) + 'px'; }

// ── 메모·일정 바로 적기 (빠른 메모 창과 '오늘' 화면에서 함께 사용) ──
function mountCapture(root, opts = {}) {
  root.innerHTML = `
    <textarea class="cap-text" rows="${opts.rows || 2}" placeholder="${esc(opts.placeholder || '메모·일정을 바로 적으세요  예) 다음 주 화요일 2시 김OO 집사 심방')}"></textarea>
    <div class="cap-opts">
      <div class="cap-cats"></div>
      <label class="cap-opt cap-ev" hidden><input type="checkbox" class="cap-asev"> <span></span></label>
      <label class="cap-opt"><input type="checkbox" class="cap-astodo"> 할 일로도</label>
      <label class="cap-opt"><input type="checkbox" class="cap-pin"> 화면에 고정</label>
      <span class="cap-person chip green" hidden></span>
      <span class="grow"></span>
      <span class="faint cap-hint">Enter 저장 · Shift+Enter 줄바꿈</span>
      <button class="primary small cap-save">저장</button>
    </div>`;
  const ta = $('.cap-text', root), cats = $('.cap-cats', root);
  const evL = $('.cap-ev', root), evC = $('.cap-asev', root), todoC = $('.cap-astodo', root), pinC = $('.cap-pin', root), personEl = $('.cap-person', root);
  let parsed = null, cat = '', catTouched = false, person = null, personOff = false, evTouched = false, timer = null;
  function drawCats() {
    cats.innerHTML = CATS.map(c => `<button class="chip cat-btn ${c === cat ? 'on' : ''}" data-c="${c}">${c}</button>`).join('');
  }
  cats.addEventListener('click', e => { const b = e.target.closest('.cat-btn'); if (!b) return; cat = cat === b.dataset.c ? '' : b.dataset.c; catTouched = true; drawCats(); ta.focus(); });
  evC.addEventListener('change', () => { evTouched = true; });
  personEl.addEventListener('click', () => { personOff = !personOff; personEl.classList.toggle('off', personOff); });
  async function analyze() {
    const text = ta.value.trim();
    parsed = text ? await sd.parse(text) : null;
    if (parsed) {
      evL.hidden = false;
      $('span', evL).textContent = `일정으로 등록 · ${fmtDate(parsed.date)}${parsed.hasTime ? ' ' + fmtTime(parsed.start) : ' (시간 없음)'}`;
      if (!evTouched) evC.checked = true;
    } else { evL.hidden = true; evC.checked = false; }
    if (!catTouched) { cat = guessCategory(text); drawCats(); }
    const st = opts.getState ? opts.getState() : null;
    person = st ? matchPerson(st, text) : null;
    personEl.hidden = !person;
    if (person) personEl.textContent = `${person.name}${person.title ? ' ' + person.title : ''} 카드에 연결`;
  }
  ta.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(analyze, 160); if (opts.autosize !== false) autosize(ta); });
  ta.addEventListener('keydown', e => {
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); save(); }
    if (e.key === 'Escape' && opts.onEscape) opts.onEscape();
  });
  $('.cap-save', root).addEventListener('click', save);
  async function save() {
    const text = ta.value.trim(); if (!text) return;
    clearTimeout(timer); await analyze();
    const pid = person && !personOff ? person.id : null;
    const firstLine = text.split('\n')[0].slice(0, 80);
    const done = [];
    await sd.act('note.add', { text, category: cat, personId: pid, pin: pinC.checked });
    done.push('메모');
    if (parsed && evC.checked) {
      const st = parseLocal(parsed.start), en = new Date(st.getTime() + 60 * 60000);
      await sd.act('event.add', parsed.hasTime ? { title: firstLine, start: parsed.start, end: `${ymd(en)}T${fmtTime(en)}`, category: cat, personId: pid }
        : { title: firstLine, start: parsed.date, allDay: true, endDate: parsed.date, category: cat, personId: pid });
      done.push('일정');
    }
    if (todoC.checked) { await sd.act('todo.add', { text: firstLine, due: parsed ? parsed.date : null, personId: pid }); done.push('할 일'); }
    reset();
    if (opts.onSaved) opts.onSaved(done);
  }
  function reset() {
    ta.value = ''; parsed = null; cat = ''; catTouched = false; person = null; personOff = false; evTouched = false;
    evL.hidden = true; evC.checked = false; todoC.checked = false; pinC.checked = false; personEl.hidden = true; personEl.classList.remove('off');
    drawCats(); if (opts.autosize !== false) autosize(ta);
  }
  drawCats();
  return { focus: () => ta.focus(), reset };
}

// Shepherd's Desk 웹 — 맥 앱의 메인 프로세스 역할 (구글 앱스크립트 서버와 동기화)
// 화면 코드는 맥 앱과 똑같이 window.sd 를 부르고, 여기서 구글 드라이브에 저장한다.
window.SD_WEB = true;
(function () {
  const L = {};
  const emit = (ch, ...a) => (L[ch] || []).forEach(f => { try { f(...a); } catch (e) { console.error(e); } });
  const clone = x => x == null ? x : JSON.parse(JSON.stringify(x));
  const W = { state: null, base: null, rev: 0, dirty: false, pushing: false, timer: null, lastSync: null, error: null, online: true, ext: {} };
  const CACHE = 'sd.web.cache.v1';
  const store = { get(k) { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (_) { return null; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (_) {} } };

  // 서버 부르기: 앱스크립트 안에서는 google.script.run, 그 밖(시험)에서는 window.__sdServer
  function run(req) {
    return new Promise((res, rej) => {
      const done = r => { try { res(typeof r === 'string' ? JSON.parse(r) : r); } catch (e) { rej(e); } };
      if (window.google && google.script && google.script.run) google.script.run.withSuccessHandler(done).withFailureHandler(e => rej(e)).api(req);
      else if (window.__sdServer) window.__sdServer(req).then(done, rej);
      else rej(new Error('서버에 연결할 수 없습니다'));
    });
  }
  const DEVICE = /iPhone|iPad|Android/i.test(navigator.userAgent) ? '모바일 웹' : '웹';
  function saveCache() { store.set(CACHE, { state: W.state, base: W.base, rev: W.rev, dirty: W.dirty }); }
  function status(extra) { emit('sync', Object.assign({ lastSync: W.lastSync, error: W.error, dirty: W.dirty, rev: W.rev, online: W.online }, extra || {})); }

  async function pull() {
    try {
      const r = await run({ op: 'get' });
      W.online = true; W.error = null;
      if (!r.state) {   // 서버가 비어 있음 → 이 기기 것을 올림
        if (!W.state) W.state = Core.defaultState();
        W.base = null; W.rev = r.rev || 0; W.dirty = true; await push(); return;
      }
      W.file = r.file || W.file; W.savedAt = r.savedAt; W.by = r.by;
      const theirs = Core.migrate(r.state);
      if (W.state && W.dirty) W.state = clone(Core.migrate(SDSync.mergeStates(W.base, W.state, theirs)));
      else W.state = clone(theirs);
      W.base = clone(theirs); W.rev = r.rev;
      W.dirty = !SDSync.eq(W.state, theirs);
      W.lastSync = new Date().toISOString();
      saveCache(); emit('state', W.state); status();
      if (W.dirty) schedule(300);
    } catch (e) { W.online = false; W.error = String(e.message || e); status(); }
  }
  async function push() {
    if (W.pushing || !W.state) return;
    W.pushing = true;
    try {
      for (let tries = 0; tries < 4; tries++) {
        const snap = clone(W.state);
        const r = await run({ op: 'put', stateJson: JSON.stringify(snap), baseRev: W.rev, device: DEVICE });
        W.online = true; W.error = null;
        if (r.ok) {
          W.base = snap; W.rev = r.rev; W.lastSync = new Date().toISOString();
          W.dirty = !SDSync.eq(W.state, snap);
          break;
        }
        if (r.conflict) {   // 다른 기기가 먼저 저장함 → 합쳐서 다시
          const theirs = Core.migrate(r.state || Core.defaultState());
          W.state = clone(Core.migrate(SDSync.mergeStates(W.base, W.state, theirs)));
          W.base = clone(theirs); W.rev = r.rev; emit('state', W.state);
          continue;
        }
        throw new Error(r.error || '저장 실패');
      }
    } catch (e) { W.online = false; W.error = String(e.message || e); }
    W.pushing = false;
    saveCache(); status();
    if (W.dirty && W.online) schedule(1500);
  }
  function schedule(ms) { clearTimeout(W.timer); W.timer = setTimeout(push, ms); }

  // 맥 앱의 hooks 대신: 고정 메모 창 같은 것은 웹에서 하지 않음
  const hooks = {};
  function act(type, p) {
    const r = Actions.act(W.state, type, p || {}, hooks);
    W.dirty = true; saveCache(); emit('state', W.state); schedule(400); status();
    return clone(r);
  }

  // ── 출퇴근 점검·일정 알림 (창이 열려 있을 때) ──
  let shown = {};
  function notifyOS(title, body) {
    try { if ('Notification' in window && Notification.permission === 'granted') new Notification(title, { body }); } catch (_) {}
  }
  function tick() {
    if (!W.state || document.hidden) return;
    const t = new Date();
    const kind = Core.dueCheckin(W.state, t);
    if (kind) {
      const d = Core.ymd(t);
      W.state.checkins[d] = W.state.checkins[d] || {};
      const rec = W.state.checkins[d][kind] = W.state.checkins[d][kind] || { done: [], prompts: 0 };
      rec.prompts = (rec.prompts || 0) + 1; rec.lastPrompt = t.toISOString(); rec.snoozeUntil = null;
      W.dirty = true; schedule(700);
      notifyOS(kind === 'in' ? '출근 점검' : '퇴근 점검', kind === 'in' ? '좋은 아침입니다. 오늘 일정을 확인해 주세요.' : '오늘 하루를 점검해 주세요.');
      if (window.checkinModal) checkinModal(kind);
    }
    for (const o of Core.dueEvents(W.state, t)) {
      if (shown[o.key]) continue; shown[o.key] = 1;
      Actions.act(W.state, 'event.mark', { id: o.srcId, date: o.occDate, field: 'notifiedOcc' });
      W.dirty = true; schedule(700);
      const st = Core.parseLocal(o.start), mins = Math.round((st - t) / 60000);
      notifyOS(`${o.category ? o.category + ' · ' : ''}${o.title}`, mins > 0 ? `${mins}분 뒤 시작` : '지금 시작');
      if (window.toast) toast(`일정 알림 · ${o.title} ${mins > 0 ? mins + '분 뒤' : '지금'}`);
      if (window.eventBanner) eventBanner(o);
    }
    emit('state', W.state);
  }

  // ── 구글 캘린더 (.ics는 서버가 대신 받아 옴) ──
  async function syncExternal() {
    const cals = ((W.state && W.state.settings.calendars) || []).filter(c => c.enabled && c.url);
    if (!cals.length) { W.ext = {}; emit('external', W.ext); return W.ext; }
    try {
      const r = await run({ op: 'ics', urls: cals.map(c => c.url) });
      const out = {};
      cals.forEach((c, i) => {
        const x = r.results[i] || {};
        if (x.text && /BEGIN:VCALENDAR/.test(x.text)) out[c.id] = { fetchedAt: new Date().toISOString(), error: null, events: Cal.parseICS(x.text, c.id) };
        else out[c.id] = { events: [], error: x.error || '캘린더 주소가 아닙니다' };
      });
      W.ext = out; store.set('sd.web.ext', out); emit('external', out);
    } catch (e) { /* 다음에 다시 */ }
    return W.ext;
  }

  // ── 파일 고르기·내려받기 ──
  function pickFile(accept) {
    return new Promise(res => {
      const i = document.createElement('input'); i.type = 'file'; i.accept = accept;
      i.onchange = () => res(i.files[0] || null); i.click();
    });
  }
  function download(name, blob) { if(window.sd390SaveBlob){window.sd390SaveBlob(name,blob).catch(e=>toast('파일 저장 실패: '+e.message));return;} const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000); }

  window.sd = {
    state: async () => { while (!W.state) await new Promise(r => setTimeout(r, 50)); return W.state; },
    act: async (type, p) => act(type, p),
    parse: async text => Core.parseKoreanDate(text, new Date()),
    summary: async () => Core.todaySummary(W.state, new Date()),
    openMain: async tab => { if (window.closeModal && !String(tab).startsWith('word:practice')) closeModal(); if (window.go) go(tab); },
    openQuick: async () => window.quickModal && quickModal(),
    openCheckin: async kind => window.checkinModal && checkinModal(kind),
    openSticky: async () => window.toast && toast('화면 고정 메모는 맥 앱에서 보입니다'),
    stickyHover: async () => {}, close: async () => {}, hide: async () => {}, keep: async () => {}, stopBounce: async () => {},
    auth: async () => ({ ok: true }), touchIdAvailable: async () => false,
    openUrl: async u => { if (/^(sms|tel|mailto):/i.test(u)) { location.href = u; return true; } if (/^https:/i.test(u)) { window.open(u, '_blank'); return true; } return false; },
    setZoom: f => { try { document.documentElement.style.zoom = String(Math.min(2, Math.max(0.7, +f || 1))); } catch (_) {} },
    importPeople: async () => {
      const f = await pickFile('.xlsx,.csv,.tsv,.txt'); if (!f) return null;
      const buf = new Uint8Array(await f.arrayBuffer());
      let rows;
      if (/\.xlsx$/i.test(f.name)) rows = await readXlsxWeb(buf);
      else { let text; try { text = new TextDecoder('utf-8', { fatal: true }).decode(buf); } catch (_) { text = new TextDecoder('euc-kr').decode(buf); } rows = Core.parseCSV(text); }
      return { file: f.name, people: Core.rowsToPeople(rows), header: rows[0] || [] };
    },
    importTable: async () => {
      const f = await pickFile('.xlsx,.csv,.tsv,.txt'); if (!f) return null;
      const buf = new Uint8Array(await f.arrayBuffer()); let rows;
      if (/\.xlsx$/i.test(f.name)) rows = await readXlsxWeb(buf);
      else { let text; try { text = new TextDecoder('utf-8', { fatal: true }).decode(buf); } catch (_) { text = new TextDecoder('euc-kr').decode(buf); } rows = Core.parseCSV(text); }
      return { file: f.name, rows };
    },
    saveBytes: async (name, bytes) => { download(name, new Blob([bytes], { type: 'application/octet-stream' })); return true; },
    saveSample: async () => { const b = Uint8Array.from(atob(SAMPLE_XLSX_B64), c => c.charCodeAt(0)); download('성도명단_샘플.xlsx', new Blob([b], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })); return true; },
    exportBackup: async () => { download(`ShepherdsDesk-백업-${Core.ymd(new Date())}.json`, new Blob([JSON.stringify(W.state, null, 1)], { type: 'application/json' })); return true; },
    importBackup: async () => {
      const f = await pickFile('.json'); if (!f) return false;
      if (!confirm('지금 데이터를 백업 파일 내용으로 바꿀까요? (모든 기기에 반영됩니다)')) return false;
      W.state = Core.migrate(JSON.parse(await f.text())); W.base = null; W.dirty = true; emit('state', W.state); schedule(100); return true;
    },
    openDataFolder: async () => window.toast && toast('데이터는 구글 드라이브의 Shepherd\'s Desk 폴더에 있습니다'),
    mail: async () => { location.href = 'mailto:' + (window.SD_FEEDBACK || '') + '?subject=' + encodeURIComponent("목양수첩 의견"); },
    version: async () => (window.SD_VERSION || 'web'),
    external: async () => W.ext,
    syncExternal: async () => syncExternal(),
    syncNow: async () => { await push(); await pull(); return { lastSync: W.lastSync, error: W.error }; },
    syncStatus: async () => ({ lastSync: W.lastSync, error: W.error, dirty: W.dirty, rev: W.rev, online: W.online, web: true, file: W.file, savedAt: W.savedAt, by: W.by }),
    syncLink: async () => run({ op: 'link' }),
    on: (ch, fn) => { (L[ch] = L[ch] || []).push(fn); return () => { L[ch] = (L[ch] || []).filter(f => f !== fn); }; }
  };

  // 시작: 저장해 둔 것으로 바로 보여 주고, 서버에서 새로 받아 합침
  const c = store.get(CACHE);
  if (c && c.state) { W.state = Core.migrate(c.state); W.base = c.base; W.rev = c.rev || 0; W.dirty = !!c.dirty; }
  if (!W.state) W.state = Core.defaultState();
  W.ext = store.get('sd.web.ext') || {};
  pull().then(() => { syncExternal(); setTimeout(tick, 3000); });
  setInterval(() => { if (!document.hidden) pull(); }, 60000);
  setInterval(tick, 30000);
  setInterval(syncExternal, 30 * 60000);
  // 휴대폰에서 쓰고 바로 화면을 끄거나 다른 앱으로 가도 저장이 올라가도록: 화면을 떠나는 순간 바로 올림
  document.addEventListener('visibilitychange', () => { if (!document.hidden) pull(); else if (W.dirty) { clearTimeout(W.timer); push(); } });
  window.addEventListener('pagehide', () => { if (W.dirty) { clearTimeout(W.timer); push(); } });
  window.addEventListener('beforeunload', e => { if (W.dirty) { push(); e.preventDefault(); e.returnValue = ''; } });
})();

// 엑셀(.xlsx) 첫 시트 읽기 — 브라우저용
async function readXlsxWeb(buf) {
  const dv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  let eocd = -1; for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65557); i--) if (dv.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
  if (eocd < 0) throw new Error('엑셀 파일 형식이 아닙니다');
  const count = dv.getUint16(eocd + 10, true); let p = dv.getUint32(eocd + 16, true); const files = {};
  const td = new TextDecoder();
  for (let n = 0; n < count; n++) {
    if (dv.getUint32(p, true) !== 0x02014b50) break;
    const method = dv.getUint16(p + 10, true), csize = dv.getUint32(p + 20, true), nlen = dv.getUint16(p + 28, true), xlen = dv.getUint16(p + 30, true), clen = dv.getUint16(p + 32, true), off = dv.getUint32(p + 42, true);
    files[td.decode(buf.slice(p + 46, p + 46 + nlen))] = { method, csize, off }; p += 46 + nlen + xlen + clen;
  }
  async function get(name) {
    const f = files[name]; if (!f) return null;
    const start = f.off + 30 + dv.getUint16(f.off + 26, true) + dv.getUint16(f.off + 28, true);
    const data = buf.slice(start, start + f.csize);
    if (f.method !== 8) return td.decode(data);
    const ds = new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
    return await new Response(ds).text();
  }
  const unxml = s => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&amp;/g, '&');
  const shared = []; const ss = await get('xl/sharedStrings.xml');
  if (ss) for (const si of ss.match(/<si>[\s\S]*?<\/si>/g) || []) shared.push([...si.matchAll(/<t[^>]*>([\s\S]*?)<\/t>/g)].map(m => unxml(m[1])).join(''));
  let sheetPath = 'xl/worksheets/sheet1.xml';
  const wb = await get('xl/workbook.xml'), rels = await get('xl/_rels/workbook.xml.rels');
  if (wb && rels) { const first = /<sheet [^>]*r:id="([^"]+)"/.exec(wb); if (first) { const rel = new RegExp(`<Relationship [^>]*Id="${first[1]}"[^>]*Target="([^"]+)"`).exec(rels) || new RegExp(`<Relationship [^>]*Target="([^"]+)"[^>]*Id="${first[1]}"`).exec(rels); if (rel) sheetPath = rel[1].startsWith('/') ? rel[1].slice(1) : 'xl/' + rel[1].replace(/^[.][/]/, ''); } }
  const sheet = await get(sheetPath); if (!sheet) throw new Error('엑셀 시트를 찾지 못했습니다');
  const colIndex = ref => { let n = 0; for (const ch of /^[A-Z]+/.exec(ref)[0]) n = n * 26 + ch.charCodeAt(0) - 64; return n - 1; };
  const rows = [];
  for (const rm of sheet.matchAll(/<row[^>]*>([\s\S]*?)<\/row>/g)) {
    const row = [];
    for (const cm of rm[1].matchAll(/<c ([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      const attrs = cm[1], inner = cm[2] || '', ref = /r="([A-Z]+\d+)"/.exec(attrs), type = (/t="(\w+)"/.exec(attrs) || [])[1];
      let val = '';
      if (type === 'inlineStr') val = [...inner.matchAll(/<t[^>]*>([\s\S]*?)<\/t>/g)].map(m => unxml(m[1])).join('');
      else { const v = /<v>([\s\S]*?)<\/v>/.exec(inner); if (v) val = type === 's' ? (shared[+v[1]] || '') : unxml(v[1]); }
      const ci = ref ? colIndex(ref[1]) : row.length; while (row.length < ci) row.push(''); row[ci] = val;
    }
    rows.push(row);
  }
  return rows.filter(r => r.some(c => String(c).trim() !== ''));
}

// Shepherd's Desk 2.0 — 일정 화면 (월간·주간 접기, 타임블록 끌기, 할 일 서랍)
// app.js의 S, ui, act, modal, closeModal, toast, render, go 를 씀
let EXT = {};
const CV = (() => {
  let st = null;
  try { st = JSON.parse(localStorage.getItem('sd.cal') || 'null'); } catch (_) {}
  const now = new Date();
  return Object.assign({ month: ymd(new Date(now.getFullYear(), now.getMonth(), 1)), week: ymd(addDays(now, -now.getDay())), collapsed: false, drawer: true }, st || {},
    { month: ymd(new Date(now.getFullYear(), now.getMonth(), 1)), week: ymd(addDays(now, -now.getDay())) });
})();
function saveCV() { try { localStorage.setItem('sd.cal', JSON.stringify({ collapsed: CV.collapsed, drawer: CV.drawer })); } catch (_) {} }
const PPM = 0.75;        // 1분 = 0.75px (1시간 45px)
const SNAP = 15;

// ── 데이터 모으기 ────────────────────────────────────────
function hiddenCats() { return new Set(S.settings.hiddenCats || []); }
function calById(id) { return (S.settings.calendars || []).find(c => c.id === id); }
function occurrences(from, to, all) {
  const hid = all ? new Set() : hiddenCats();
  const own = Cal.expand(S.events, from, to).filter(o => !hid.has(o.category || '기타'));
  const ext = [];
  for (const c of S.settings.calendars || []) {
    if (!c.enabled || hid.has('ext:' + c.id) || !EXT[c.id]) continue;
    for (const o of Cal.expand(EXT[c.id].events || [], from, to)) ext.push(Object.assign(o, { extColor: EXT_COLORS[c.color] || c.color || '#3d6fa8', extName: c.name }));
  }
  return own.concat(ext);
}
function specialDays(from, to) {   // 공휴일·교회력: { date: [{name, kind}] }, periods
  const out = {}, periods = [];
  const y0 = +from.slice(0, 4), y1 = +to.slice(0, 4);
  for (let y = y0; y <= y1; y++) {
    if (S.settings.showHolidays) for (const h of Cal.holidays(y)) if (h.date >= from && h.date <= to) (out[h.date] = out[h.date] || []).push({ name: h.name, kind: 'holiday' });
    if (S.settings.showChurchYear) {
      const cy = Cal.churchYear(y);
      for (const d of cy.days) if (d.date >= from && d.date <= to) (out[d.date] = out[d.date] || []).push({ name: d.name, kind: 'church' });
      for (const p of cy.periods) if (p.end >= from && p.start <= to) periods.push(p);
    }
  }
  return { days: out, periods };
}
function weekDates(ws) { return [...Array(7)].map((_, i) => ymd(addDays(parseLocal(ws), i))); }
function barsFor(occs, periods) {
  const bars = [];
  for (const o of occs) if (o.allDay) bars.push({ s: o.start.slice(0, 10), e: o.endDate || o.start.slice(0, 10), o });
  for (const p of periods) bars.push({ s: p.start, e: p.end, period: p });
  return bars;
}
function barHtml(it) {
  const b = it.b, left = it.c0 / 7 * 100, width = (it.c1 - it.c0 + 1) / 7 * 100;
  const style = `left:calc(${left}% + 3px);width:calc(${width}% - 6px);top:${it.row * 21}px;`;
  if (b.period) return `<div class="bar period" style="${style}" title="${esc(b.period.name)}">${esc(b.period.name)}</div>`;
  const o = b.o, ext = !!o.external;
  return `<div class="bar ${ext ? 'ext' : ''} ${it.cutL ? 'cutl' : ''} ${it.cutR ? 'cutr' : ''}" data-key="${esc(o.key)}" style="${style}${ext ? `--bd:${o.extColor};--bg:#fff;--fg:#2a2925` : catVars(o.category)}" title="${esc(o.title)}">${o.recurring ? '<span class="rp">↻</span>' : ''}${esc(o.title)}</div>`;
}

// ── 화면 그리기 ──────────────────────────────────────────
function renderCalendar() {
  const today = ymd(new Date());
  const m0 = parseLocal(CV.month);
  const gStart = addDays(m0, -m0.getDay());
  const nWeeks = Math.ceil((m0.getDay() + new Date(m0.getFullYear(), m0.getMonth() + 1, 0).getDate()) / 7);
  const weeks = [...Array(nWeeks)].map((_, i) => ymd(addDays(gStart, 7 * i)));
  if (!CV.collapsed && !weeks.includes(CV.week)) CV.week = weeks.includes(ymd(addDays(new Date(), -new Date().getDay()))) ? ymd(addDays(new Date(), -new Date().getDay())) : weeks[0];
  const showWeeks = CV.collapsed ? [CV.week] : weeks;
  const from = showWeeks[0] < CV.week ? showWeeks[0] : CV.week;
  const to = ymd(addDays(parseLocal(showWeeks[showWeeks.length - 1] > CV.week ? showWeeks[showWeeks.length - 1] : CV.week), 6));
  const occs = occurrences(from, to);
  const sp = specialDays(from, to);
  const wd = weekDates(CV.week);
  const title = CV.collapsed ? weekTitle(wd) : `${m0.getFullYear()}년 ${m0.getMonth() + 1}월`;
  const lunarWarn = !Cal.hasLunar(+to.slice(0, 4)) && S.settings.showHolidays;

  view.innerHTML = `
    <div class="cal-head">
      <h1>${title}</h1>
      <div class="row navs"><button class="small" id="cPrev" aria-label="이전">‹</button><button class="small" id="cNext" aria-label="다음">›</button><button class="small" id="cToday">오늘</button></div>
      <button class="small fold" id="cFold">${CV.collapsed ? '월간 펼치기 ▾' : '월간 접기 ▴'}</button>
      <span class="grow"></span>
      <button class="small" id="cTemplate">기본 주간 틀</button>
      <button class="small" id="cDrawer">${CV.drawer ? '서랍 닫기' : '할 일 서랍'}</button>
      <button class="primary small" id="cAdd">+ 일정</button>
    </div>
    <div class="cal-filters">${filterChips()}</div>
    <div class="cal-body ${CV.drawer ? 'with-drawer' : ''}">
      <div class="cal-main">
        <div class="month ${CV.collapsed ? 'collapsed' : ''}">
          <div class="mdays">${DAYS.map((d, i) => `<div class="${i === 0 ? 'sun' : i === 6 ? 'sat' : ''}">${d}</div>`).join('')}</div>
          ${showWeeks.map(ws => monthWeek(ws, occs, sp, today, m0)).join('')}
        </div>
        ${weekGrid(wd, occs, sp, today)}
        ${lunarWarn ? `<div class="faint" style="font-size:12px;margin-top:6px">${to.slice(0, 4)}년 음력 공휴일(설·추석·부처님오신날)은 아직 들어 있지 않습니다. 설정에서 '대한민국 공휴일' 구글 캘린더를 추가하시면 함께 보입니다.</div>` : ''}
      </div>
      ${CV.drawer ? drawerHtml(wd, occs, today) : ''}
    </div>`;
  bindCalendar(wd);
  const sc = $('.wscroll');
  if (sc && !sc.__init) { sc.scrollTop = Math.max(0, (8 - S.settings.dayStart) * 60 * PPM - 10); sc.__init = true; }
  if (CV._scroll != null && sc) { sc.scrollTop = CV._scroll; CV._scroll = null; }
}
function weekTitle(wd) {
  const a = parseLocal(wd[0]), b = parseLocal(wd[6]);
  return a.getMonth() === b.getMonth() ? `${a.getFullYear()}년 ${a.getMonth() + 1}월 ${a.getDate()}–${b.getDate()}일` : `${a.getMonth() + 1}월 ${a.getDate()}일 – ${b.getMonth() + 1}월 ${b.getDate()}일`;
}
function filterChips() {
  const hid = hiddenCats();
  const chip = (key, label, style) => `<button class="fchip ${hid.has(key) ? 'off' : ''}" data-f="${esc(key)}" style="${style}"><i></i>${esc(label)}</button>`;
  return CATS.map(c => chip(c, c, catVars(c))).join('') + chip('기타', '기타', catVars(''))
    + (S.settings.calendars || []).filter(c => c.enabled).map(c => chip('ext:' + c.id, c.name, `--bd:${EXT_COLORS[c.color] || '#3d6fa8'};--bg:#fff`)).join('')
    + `<span class="fsep"></span><button class="fchip plain ${S.settings.showHolidays ? '' : 'off'}" data-toggle="showHolidays">공휴일</button><button class="fchip plain ${S.settings.showChurchYear ? '' : 'off'}" data-toggle="showChurchYear">교회력</button>`;
}

function monthWeek(ws, occs, sp, today, m0) {
  const wd = weekDates(ws);
  const bars = barsFor(occs.filter(o => o.allDay && wd.some(d => Cal.onDay(o, d))), sp.periods.filter(p => p.end >= wd[0] && p.start <= wd[6]));
  const lay = Cal.layoutBars(bars, parseLocal(ws));
  const lanes = Math.min(lay.rows, 4);
  const habits = S.settings.habits || [];
  const cells = wd.map((d, i) => {
    const dd = parseLocal(d);
    const other = dd.getMonth() !== m0.getMonth() && !CV.collapsed;
    const special = sp.days[d] || [];
    const hol = special.some(x => x.kind === 'holiday');
    const timed = occs.filter(o => !o.allDay && o.start.slice(0, 10) === d);
    const hs = habits.filter(h => h.days.includes(dd.getDay()));
    const log = (S.habitLog || {})[d] || {};
    return `<div class="mcell ${other ? 'other' : ''} ${d === today ? 'today' : ''}" data-day="${d}">
      <div class="mh"><span class="dn ${i === 0 || hol ? 'red' : i === 6 ? 'blue' : ''}">${dd.getDate()}</span><span class="sp">${special.map(x => `<em class="${x.kind}">${esc(x.name)}</em>`).join(' ')}</span></div>
      <div class="mlanes" style="height:${lanes * 21}px"></div>
      <div class="mitems">${timed.slice(0, 3).map(o => `<div class="mi" data-key="${esc(o.key)}" style="${o.external ? `--bd:${o.extColor}` : catVars(o.category)}"><i></i><b>${o.start.slice(11)}</b> ${esc(o.title)}</div>`).join('')}
        ${timed.length > 3 ? `<div class="more" data-weekpick="${ws}">+${timed.length - 3}개 더</div>` : ''}</div>
      ${hs.length ? `<div class="mhab">${hs.map(h => `<span class="hb ${log[h.id] ? 'on' : ''}" data-hab="${h.id}" data-date="${d}" title="${esc(h.name)}"></span>`).join('')}</div>` : ''}
    </div>`;
  }).join('');
  return `<div class="mweek ${ws === CV.week ? 'sel' : ''}" data-week="${ws}">${cells}<div class="mbars">${lay.items.filter(it => it.row < 4).map(barHtml).join('')}</div></div>`;
}

function weekGrid(wd, occs, sp, today) {
  const ds = S.settings.dayStart, de = S.settings.dayEnd;
  const H = (de - ds) * 60 * PPM;
  const bars = barsFor(occs.filter(o => o.allDay && wd.some(d => Cal.onDay(o, d))), []);
  const lay = Cal.layoutBars(bars, parseLocal(wd[0]));
  const now = new Date(), nowMin = now.getHours() * 60 + now.getMinutes();
  const hours = [...Array(de - ds)].map((_, i) => ds + i);
  const cols = wd.map((d, i) => {
    const items = Cal.layoutDay(occs.filter(o => !o.allDay && o.start.slice(0, 10) === d));
    const blocks = items.map(it => {
      const o = it.o, s = Math.max(it.s, ds * 60), e = Math.min(it.e, de * 60);
      if (e <= ds * 60 || s >= de * 60) return '';
      const top = (s - ds * 60) * PPM, h = Math.max((e - s) * PPM, 16);
      const short = h < 34;
      const ext = !!o.external;
      const person = evPeopleLabel(S, o);
      return `<div class="blk ${ext ? 'ext' : ''} ${short ? 'short' : ''}" data-key="${esc(o.key)}" style="top:${top}px;height:${h}px;left:calc(${it.col / it.cols * 100}% + 2px);width:calc(${100 / it.cols}% - 4px);${ext ? `--bd:${o.extColor};--bg:#ffffff;--fg:#2a2925` : catVars(o.category)}">
        <div class="bt">${o.recurring ? '<span class="rp">↻</span>' : ''}${esc(o.title)}</div>
        ${short ? '' : `<div class="bm">${o.start.slice(11)}–${(o.end || '').slice(11)}${person ? ' · ' + esc(person) : ''}${ext ? ' · ' + esc(o.extName) : ''}</div>`}
        ${ext ? '' : '<div class="rs"></div>'}</div>`;
    }).join('');
    const special = sp.days[d] || [];
    return { d, i, blocks, special };
  });
  return `<div class="week">
    <div class="whead"><div class="gut"></div>${cols.map(c => { const dd = parseLocal(c.d); const hol = c.special.some(x => x.kind === 'holiday');
      return `<div class="wh ${c.d === today ? 'today' : ''}" data-day="${c.d}"><span class="wdn ${c.i === 0 || hol ? 'red' : c.i === 6 ? 'blue' : ''}">${DAYS[c.i]} <b>${dd.getDate()}</b></span>${c.special.length ? `<span class="sp">${c.special.map(x => `<em class="${x.kind}">${esc(x.name)}</em>`).join(' ')}</span>` : ''}</div>`; }).join('')}</div>
    <div class="wall"><div class="gut faint">종일</div><div class="wallin" style="height:${Math.max(1, lay.rows) * 21 + 4}px">${cols.map(c => `<div class="wac" data-day="${c.d}"></div>`).join('')}<div class="mbars">${lay.items.map(barHtml).join('')}</div></div></div>
    <div class="wscroll ${CV.collapsed ? 'tall' : ''}"><div class="wgrid" style="height:${H}px">
      <div class="gut">${hours.map(h => `<div class="hr" style="top:${(h - ds) * 60 * PPM}px">${h < 12 ? '오전' : '오후'} ${h % 12 || 12}시</div>`).join('')}</div>
      ${cols.map(c => `<div class="wcol ${c.d === today ? 'today' : ''}" data-day="${c.d}">${hours.map(h => `<div class="hl" style="top:${(h - ds) * 60 * PPM}px"></div><div class="hl half" style="top:${((h - ds) * 60 + 30) * PPM}px"></div>`).join('')}
        ${c.d === today && nowMin >= ds * 60 && nowMin <= de * 60 ? `<div class="now" style="top:${(nowMin - ds * 60) * PPM}px"></div>` : ''}${c.blocks}</div>`).join('')}
    </div></div></div>`;
}

function drawerHtml(wd, occs, today) {
  const open = S.todos.filter(t => !t.done);
  const thisWeek = wd.includes(today);
  const weekTodos = open.filter(t => t.due && t.due >= wd[0] && t.due <= wd[6] && !t.follow);
  const overdue = open.filter(t => t.due && t.due < (thisWeek ? today : wd[0]) && !t.follow);
  const follows = open.filter(t => t.follow && t.due && t.due <= wd[6]);
  const someday = open.filter(t => !t.due);
  const own = occs.filter(o => !o.external && !o.allDay && wd.includes(o.start.slice(0, 10)));
  // 예배 앞에 설교 준비 블록이 있는지
  const nowLoc = `${ymd(new Date())}T${fmtTime(new Date())}`;
  const worship = own.filter(o => o.category === '예배' && /예배/.test(o.title) && !/새벽/.test(o.title) && (!thisWeek || o.start >= nowLoc));
  const prepHint = worship.map(w => {
    const before = own.filter(o => o.category === '설교' && o.start < w.start && o.start >= ymd(addDays(parseLocal(w.start), -4)));
    return { w, ok: before.length > 0, mins: before.reduce((a, o) => a + Math.max(0, Cal.minutes(o.end) - Cal.minutes(o.start)), 0) };
  });
  const hours = {};
  for (const o of own) { const m = Math.max(0, (parseLocal(o.end) - parseLocal(o.start)) / 60000); hours[o.category || '기타'] = (hours[o.category || '기타'] || 0) + m; }
  const total = Object.values(hours).reduce((a, b) => a + b, 0);
  const maxH = Math.max(60, ...Object.values(hours));
  const td = t => `<div class="dt" draggable="true" data-todo-drag="${t.id}"><span class="grip">⋮⋮</span><span class="grow">${esc(t.text)}</span>${t.due ? `<span class="chip ${t.due < today ? 'red' : ''}">${relDue(t.due)}</span>` : ''}</div>`;
  return `<aside class="cal-drawer">
    ${thisWeek ? `<div class="dsec plan"><h3>이번 주 계획</h3>
      ${prepHint.length ? prepHint.map(p => `<div class="ph ${p.ok ? 'ok' : ''}">${p.ok ? '✓' : '!'} ${esc(p.w.title)} <span class="faint">${fmtDate(p.w.start)} ${p.w.start.slice(11)}</span><div class="faint">${p.ok ? `설교 준비 ${Math.round(p.mins / 6) / 10}시간 잡혀 있음` : '앞에 설교 준비 블록이 없습니다'}</div></div>`).join('') : '<div class="empty">이번 주 예배 일정이 없습니다. \'기본 주간 틀\'로 매주 일정을 깔아 보세요.</div>'}
      ${overdue.length ? `<div class="dlab">지난 일 ${overdue.length} — 시간표로 끌어 놓으세요</div>${overdue.map(td).join('')}` : ''}
      ${follows.length ? `<div class="dlab">이번 주 연락할 성도 ${follows.length}</div>${follows.map(td).join('')}` : ''}</div>` : ''}
    <div class="dsec"><h3>이 주의 할 일 <span class="count">${weekTodos.length}</span></h3>${weekTodos.map(td).join('') || '<div class="empty">이 주에 마감인 할 일이 없습니다.</div>'}</div>
    <div class="dsec"><h3>언젠가 <span class="count">${someday.length}</span></h3>${someday.map(td).join('')}
      <input type="text" id="somedayIn" placeholder="날짜 없는 할 일 추가 (Enter)" style="width:100%;margin-top:6px"></div>
    <div class="dsec"><h3>이 주의 시간 <span class="count">${Math.round(total / 6) / 10}시간</span></h3>
      ${Object.keys(hours).length ? Object.entries(hours).sort((a, b) => b[1] - a[1]).map(([c, m]) => `<div class="st"><span class="stl">${esc(c)}</span><span class="stb"><i style="width:${m / maxH * 100}%;${catVars(c === '기타' ? '' : c)}"></i></span><span class="stv">${Math.round(m / 6) / 10}</span></div>`).join('') : '<div class="empty">이 주에 잡힌 시간 블록이 없습니다.</div>'}
      <div class="faint" style="font-size:11.5px;margin-top:6px">할 일을 끌어 주간 칸에 놓으면 1시간 블록이 됩니다. 월간 날짜 칸에 놓으면 그날 마감이 됩니다.</div></div>
  </aside>`;
}

// ── 조작 ────────────────────────────────────────────────
function snapMin(y) { return Math.round((y / PPM + S.settings.dayStart * 60) / SNAP) * SNAP; }
function mmToHm(m) { m = Math.max(0, Math.min(24 * 60 - 1, m)); return `${pad(Math.floor(m / 60))}:${pad(m % 60)}`; }
function findOcc(key) {
  const [id, date] = key.split('@');
  if (id.startsWith('ext:')) {
    for (const c of Object.keys(EXT)) { const o = Cal.expand((EXT[c].events || []).filter(e => e.id === id), date, date)[0]; if (o) { const cal = calById(c) || {}; return Object.assign(o, { extName: cal.name, extColor: EXT_COLORS[cal.color] }); } }
    return null;
  }
  const ev = S.events.find(e => e.id === id); if (!ev) return null;
  return Cal.expand([ev], date, date).find(o => o.occDate === date) || null;
}

function bindCalendar(wd) {
  $('#cPrev').onclick = () => navCal(-1); $('#cNext').onclick = () => navCal(1);
  $('#cToday').onclick = () => { const n = new Date(); CV.month = ymd(new Date(n.getFullYear(), n.getMonth(), 1)); CV.week = ymd(addDays(n, -n.getDay())); render(true); };
  $('#cFold').onclick = () => { CV.collapsed = !CV.collapsed; if (!CV.collapsed) { const w = parseLocal(CV.week); const th = addDays(w, 3); CV.month = ymd(new Date(th.getFullYear(), th.getMonth(), 1)); } saveCV(); render(true); };
  $('#cDrawer').onclick = () => { CV.drawer = !CV.drawer; saveCV(); render(true); };
  $('#cAdd').onclick = () => { const d = wd.includes(ymd(new Date())) ? new Date() : parseLocal(wd[1]); const h = Math.min(Math.max(d.getHours() + 1, 9), 21); eventEditor(null, { start: `${ymd(d)}T${pad(h)}:00`, end: `${ymd(d)}T${pad(h + 1)}:00` }); };
  $('#cTemplate').onclick = templateModal;
  $$('[data-f]').forEach(b => b.onclick = () => {
    const set = hiddenCats(); set.has(b.dataset.f) ? set.delete(b.dataset.f) : set.add(b.dataset.f);
    act('settings.set', { settings: Object.assign({}, S.settings, { hiddenCats: [...set] }) });
  });
  $$('[data-toggle]').forEach(b => b.onclick = () => act('settings.set', { settings: Object.assign({}, S.settings, { [b.dataset.toggle]: !S.settings[b.dataset.toggle] }) }));
  // 월간: 주 고르기, 날짜 두 번 눌러 종일 일정, 끌어서 기간 일정
  let dragFrom = null;
  $$('.mcell').forEach(c => {
    c.addEventListener('mousedown', e => { if (e.target.closest('[data-key],[data-hab],.more')) return; dragFrom = c.dataset.day; });
    c.addEventListener('mouseup', e => {
      if (!dragFrom) return;
      const a = dragFrom, b = c.dataset.day; dragFrom = null;
      if (a !== b) { const s = a < b ? a : b, en = a < b ? b : a; eventEditor(null, { allDay: true, start: s, endDate: en }); return; }
      const ws = c.closest('.mweek').dataset.week;
      if (ws !== CV.week) { CV.week = ws; render(true); }
    });
    c.addEventListener('dblclick', e => { if (e.target.closest('[data-key]')) return; eventEditor(null, { allDay: true, start: c.dataset.day, endDate: c.dataset.day }); });
    c.addEventListener('dragover', e => { if (e.dataTransfer.types.includes('text/sd-todo')) { e.preventDefault(); c.classList.add('drop'); } });
    c.addEventListener('dragleave', () => c.classList.remove('drop'));
    c.addEventListener('drop', e => { e.preventDefault(); c.classList.remove('drop'); const id = e.dataTransfer.getData('text/sd-todo'); if (id) act('todo.schedule', { todoId: id, start: c.dataset.day, allDay: true }).then(() => toast(`${fmtDate(c.dataset.day)} 마감으로 옮겼습니다`)); });
  });
  $$('[data-weekpick]').forEach(m => m.onclick = () => { CV.week = m.dataset.weekpick; render(true); });
  $$('[data-hab]').forEach(h => h.onclick = e => { e.stopPropagation(); if (h.dataset.date > ymd(new Date())) return toast('오늘까지의 루틴만 체크할 수 있습니다'); act('habit.toggle', { date: h.dataset.date, id: h.dataset.hab }); });
  $$('.bar[data-key], .mi[data-key]').forEach(b => b.onclick = e => { e.stopPropagation(); openOcc(b.dataset.key); });
  $$('.wh[data-day]').forEach(h => h.ondblclick = () => eventEditor(null, { allDay: true, start: h.dataset.day, endDate: h.dataset.day }));
  $$('.wac').forEach(c => c.ondblclick = () => eventEditor(null, { allDay: true, start: c.dataset.day, endDate: c.dataset.day }));
  // 서랍
  $$('[data-todo-drag]').forEach(el => el.addEventListener('dragstart', e => { e.dataTransfer.setData('text/sd-todo', el.dataset.todoDrag); e.dataTransfer.effectAllowed = 'move'; }));
  const si = $('#somedayIn'); if (si) si.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.isComposing && si.value.trim()) { act('todo.add', { text: si.value.trim(), due: null }); si.value = ''; } });
  bindWeekGrid();
}
function navCal(dir) {
  if (CV.collapsed) {
    CV.week = ymd(addDays(parseLocal(CV.week), 7 * dir));
    const th = addDays(parseLocal(CV.week), 3); CV.month = ymd(new Date(th.getFullYear(), th.getMonth(), 1));
  } else {
    const m = parseLocal(CV.month); const nm = new Date(m.getFullYear(), m.getMonth() + dir, 1);
    CV.month = ymd(nm);
    const n = new Date();
    CV.week = nm.getMonth() === n.getMonth() && nm.getFullYear() === n.getFullYear() ? ymd(addDays(n, -n.getDay())) : ymd(addDays(nm, -nm.getDay()));
  }
  render(true);
}

function bindWeekGrid() {
  const grid = $('.wgrid'); if (!grid) return;
  const sc = $('.wscroll');
  const colAt = x => $$('.wcol').find(c => { const r = c.getBoundingClientRect(); return x >= r.left && x < r.right; });
  const yIn = (col, cy) => cy - col.getBoundingClientRect().top;
  // 빈 칸 끌어서 새 블록
  $$('.wcol').forEach(col => {
    col.addEventListener('mousedown', e => {
      if (e.button !== 0 || e.target.closest('.blk')) return;
      e.preventDefault();
      const m0 = snapMin(yIn(col, e.clientY));
      const ghost = document.createElement('div'); ghost.className = 'blk ghost'; col.appendChild(ghost);
      let m1 = m0 + 60;
      const draw = () => { const a = Math.min(m0, m1), b = Math.max(m0, m1); ghost.style.top = (a - S.settings.dayStart * 60) * PPM + 'px'; ghost.style.height = Math.max(b - a, SNAP) * PPM + 'px'; ghost.textContent = `${mmToHm(a)}–${mmToHm(b)}`; };
      let moved = false; draw();
      const mv = ev => { moved = true; m1 = snapMin(yIn(col, ev.clientY)); if (m1 === m0) m1 = m0 + SNAP; draw(); };
      const up = () => {
        document.removeEventListener('mousemove', mv); document.removeEventListener('mouseup', up);
        const a = Math.min(m0, m1), b = moved ? Math.max(m0, m1) : m0 + 60;
        ghost.remove();
        CV._scroll = sc.scrollTop;
        eventEditor(null, { start: `${col.dataset.day}T${mmToHm(a)}`, end: `${col.dataset.day}T${mmToHm(b)}` });
      };
      document.addEventListener('mousemove', mv); document.addEventListener('mouseup', up);
    });
    col.addEventListener('dragover', e => { if (e.dataTransfer.types.includes('text/sd-todo')) { e.preventDefault(); col.classList.add('drop'); } });
    col.addEventListener('dragleave', () => col.classList.remove('drop'));
    col.addEventListener('drop', e => {
      e.preventDefault(); col.classList.remove('drop');
      const id = e.dataTransfer.getData('text/sd-todo'); if (!id) return;
      const td = S.todos.find(t => t.id === id); const m = snapMin(yIn(col, e.clientY));
      CV._scroll = sc.scrollTop;
      act('todo.schedule', { todoId: id, start: `${col.dataset.day}T${mmToHm(m)}`, end: `${col.dataset.day}T${mmToHm(m + 60)}`, category: guessCategory(td ? td.text : '') })
        .then(() => toast('할 일을 시간표에 넣었습니다'));
    });
  });
  // 블록 옮기기·늘이기
  $$('.blk[data-key]').forEach(el => {
    el.addEventListener('mousedown', e => {
      if (e.button !== 0) return;
      e.stopPropagation(); e.preventDefault();
      const o = findOcc(el.dataset.key); if (!o) return;
      if (o.external) { openOcc(el.dataset.key); return; }
      const resize = e.target.classList.contains('rs');
      const s0 = Cal.minutes(o.start), e0 = Cal.minutes(o.end), dur = e0 - s0;
      const startY = e.clientY, startX = e.clientX, grab = yIn(el.parentElement, e.clientY) - (s0 - S.settings.dayStart * 60) * PPM;
      let moved = false, nd = o.start.slice(0, 10), ns = s0, ne = e0;
      const mv = ev => {
        if (!moved && Math.abs(ev.clientY - startY) + Math.abs(ev.clientX - startX) < 4) return;
        moved = true; el.classList.add('dragging');
        if (resize) { ne = Math.max(ns + SNAP, snapMin(yIn(el.parentElement, ev.clientY))); el.style.height = (ne - ns) * PPM + 'px'; }
        else {
          const col = colAt(ev.clientX) || el.parentElement;
          if (col !== el.parentElement) col.appendChild(el);
          nd = col.dataset.day;
          ns = snapMin(yIn(col, ev.clientY) - grab); ne = ns + dur;
          el.style.top = (ns - S.settings.dayStart * 60) * PPM + 'px'; el.style.left = '2px'; el.style.width = 'calc(100% - 4px)';
        }
        const bm = el.querySelector('.bm'); if (bm) bm.textContent = `${mmToHm(ns)}–${mmToHm(ne)}`;
      };
      const up = () => {
        document.removeEventListener('mousemove', mv); document.removeEventListener('mouseup', up);
        if (!moved) { openOcc(el.dataset.key); return; }
        CV._scroll = sc.scrollTop;
        const patch = { start: `${nd}T${mmToHm(ns)}`, end: `${nd}T${mmToHm(ne)}` };
        if (patch.start === o.start && patch.end === o.end) return render(true);
        applyOccChange(o, patch);
      };
      document.addEventListener('mousemove', mv); document.addEventListener('mouseup', up);
    });
  });
}

// 반복 일정을 옮기면 이 날만인지 전체인지 묻기
function applyOccChange(o, patch) {
  if (!o.recurring) return act('event.update', Object.assign({ id: o.srcId }, patch));
  modal(`<h3>반복 일정을 바꿉니다</h3><p class="muted">'${esc(o.title)}'은 반복 일정입니다. 어디까지 바꿀까요?</p>
    <div class="btns"><button id="rCancel">취소</button><button id="rAll">반복 전체</button><button class="primary" id="rOne">이 날만</button></div>`);
  $('#rCancel').onclick = () => { closeModal(); render(true); };
  $('#rOne').onclick = () => { closeModal(); act('event.occ', { id: o.srcId, date: o.occDate, patch }); };
  $('#rAll').onclick = () => {
    closeModal();
    const ev = S.events.find(e => e.id === o.srcId);
    const shift = Cal.dayDiff(o.occDate, patch.start.slice(0, 10));
    const base = ev.start.slice(0, 10);
    const nb = shift ? ymd(addDays(parseLocal(base), shift)) : base;
    const rec = Object.assign({}, ev.recur);
    if (shift && rec.freq === 'weekly' && rec.days) rec.days = rec.days.map(d => (d + shift + 70) % 7);
    act('event.update', { id: ev.id, start: `${nb}T${patch.start.slice(11)}`, end: `${nb}T${patch.end.slice(11)}`, recur: rec, overrides: {} });
  };
}

function openOcc(key) {
  const o = findOcc(key); if (!o) return;
  if (o.external) {
    modal(`<h3>${esc(o.title)}</h3><p class="muted">${esc(o.extName || '구글 캘린더')} · ${o.allDay ? `${fmtDate(o.start)}${o.endDate && o.endDate !== o.start.slice(0, 10) ? ' ~ ' + fmtDate(o.endDate) : ''} 종일` : `${fmtDate(o.start)} ${o.start.slice(11)}–${(o.end || '').slice(11)}`}${o.place ? ' · ' + esc(o.place) : ''}</p>
      ${o.memo ? `<p style="white-space:pre-wrap">${esc(o.memo)}</p>` : ''}<p class="faint" style="font-size:12.5px">구글 캘린더에서 불러온 일정이라 여기서는 고칠 수 없습니다. 구글 캘린더에서 고치시면 30분 안에 반영됩니다.</p>
      <div class="btns"><button id="xCopy">내 일정으로 복사</button><button class="primary" id="xOk">확인</button></div>`);
    $('#xOk').onclick = closeModal;
    $('#xCopy').onclick = () => { closeModal(); eventEditor(null, { title: o.title, start: o.start, end: o.end, allDay: o.allDay, endDate: o.endDate, place: o.place, memo: o.memo }); };
    return;
  }
  eventEditor(o);
}

// ── 일정 편집 창 ─────────────────────────────────────────
function eventEditor(o, preset = {}) {
  const ev = o ? S.events.find(e => e.id === o.srcId) : null;
  const v = Object.assign({ title: '', category: '', allDay: false, place: '', memo: '', personId: null, lead: null, recur: null }, o || {}, preset);
  if (!v.allDay && !v.end && v.start) { const d = parseLocal(v.start); v.end = `${ymd(d)}T${fmtTime(new Date(d.getTime() + 3600000))}`; }
  const sd0 = (v.start || ymd(new Date())).slice(0, 10);
  const r = v.recur || {};
  const rk = !r.freq ? '' : r.freq === 'weekly' ? (r.interval === 2 ? 'biweekly' : 'weekly') : r.freq === 'monthly' ? (r.nth ? 'monthnth' : 'monthly') : r.freq;
  const dow = parseLocal(sd0).getDay();
  const rdays = r.days || [dow];
  const person = evIds(v).length === 1 ? S.people.find(p => p.id === evIds(v)[0]) : null;
  const lastV = person ? S.visits.filter(x => x.personId === person.id).sort((a, b) => b.date.localeCompare(a.date))[0] : null;
  const todo = v.todoId ? S.todos.find(t => t.id === v.todoId) : null;
  modal(`<h3>${o ? '일정 고치기' : '새 일정'}${o && o.recurring ? ` <span class="chip gold">반복 · ${fmtDate(o.occDate)}</span>` : ''}</h3>
    <div class="form">
      <label>제목</label><input type="text" id="eTitle" value="${esc(v.title)}" placeholder="예) 금요예배 설교 준비">
      <label>분류</label><div class="row" style="flex-wrap:wrap;gap:4px" id="eCats">${['', ...CATS].map(c => `<button class="fchip ${v.category === c ? 'pick' : ''}" data-cat="${c}" style="${catVars(c)}"><i></i>${c || '없음'}</button>`).join('')}</div>
      <label>날짜</label><div class="row" style="flex-wrap:wrap"><input type="date" id="eDate" value="${sd0}">
        <label class="cap-opt"><input type="checkbox" id="eAll" ${v.allDay ? 'checked' : ''}> 종일·기간</label>
        <span id="eEndDateW" ${v.allDay ? '' : 'hidden'}>~ <input type="date" id="eEndDate" value="${v.endDate || sd0}"></span></div>
      <label id="eTimeL" ${v.allDay ? 'hidden' : ''}>시간</label><div class="row" id="eTimeW" ${v.allDay ? 'hidden' : ''}><input type="time" id="eStart" value="${(v.start || '').slice(11) || '09:00'}" step="300"> – <input type="time" id="eEnd" value="${(v.end || '').slice(11) || '10:00'}" step="300"><span class="faint" id="eDur"></span></div>
      <label>반복</label><div><div class="row" style="flex-wrap:wrap"><select id="eRecur">
          <option value="">반복 안 함</option><option value="daily" ${rk === 'daily' ? 'selected' : ''}>매일</option><option value="weekly" ${rk === 'weekly' ? 'selected' : ''}>매주</option>
          <option value="biweekly" ${rk === 'biweekly' ? 'selected' : ''}>격주</option><option value="monthly" ${rk === 'monthly' ? 'selected' : ''}>매월 같은 날짜</option>
          <option value="monthnth" ${rk === 'monthnth' ? 'selected' : ''}>매월 같은 주·요일</option><option value="yearly" ${rk === 'yearly' ? 'selected' : ''}>매년</option></select>
          <span id="eUntilW" ${rk ? '' : 'hidden'}>끝나는 날 <input type="date" id="eUntil" value="${r.until || ''}"></span></div>
        <div class="row" id="eDaysW" style="margin-top:6px" ${rk === 'weekly' || rk === 'biweekly' ? '' : 'hidden'}>${DAYS.map((d, i) => `<label class="daypick"><input type="checkbox" value="${i}" ${rdays.includes(i) ? 'checked' : ''}><span>${d}</span></label>`).join('')}</div></div>
      <label>미리 알림</label><div class="row"><input type="number" id="eLead" min="0" max="1440" value="${v.lead != null ? v.lead : S.settings.eventLeadMin}" style="width:80px"> 분 전 <span class="faint">(종일 일정은 알리지 않음)</span></div>
      <label>장소</label><input type="text" id="ePlace" value="${esc(v.place)}">
      <label>성도 연결</label>${peoplePicker('ePerson', evIds(v))}
      ${person ? `<label></label><div class="pinfo">${lastV ? `지난 심방 ${fmtDate(lastV.date, true)} (${esc(lastV.type)})${lastV.content ? ' · ' + esc(lastV.content.slice(0, 60)) : ''}` : '아직 심방 기록이 없습니다'}${person.prayer ? `<br>기도제목 · ${esc(person.prayer)}` : ''}</div>` : ''}
      <label>메모</label><textarea id="eMemo" rows="2">${esc(v.memo)}</textarea>
      ${todo ? `<label>할 일</label><label class="cap-opt"><input type="checkbox" id="eTodoDone" ${todo.done ? 'checked' : ''}> ${esc(todo.text)} 마침</label>` : ''}
    </div>
    <div class="btns">${o ? (o.recurring ? '<button class="danger" id="eDelOne">이 날만 삭제</button><button class="danger" id="eDelAll">반복 전체 삭제</button>' : '<button class="danger" id="eDel">삭제</button>') : ''}
      ${o && evIds(v).length > 1 ? '<button class="ghost" id="eGroupV">함께한 심방 기록</button>' : ''}<span class="grow"></span><button id="eCancel">취소</button>
      ${o && o.recurring ? '<button id="eSaveAll">반복 전체 저장</button><button class="primary" id="eSaveOne">이 날만 저장</button>' : `<button class="primary" id="eSave">${o ? '저장' : '추가'}</button>`}</div>`);
  let cat = v.category || '';
  if (!o && !preset.category) {
    const ti = $('#eTitle');
    ti.addEventListener('input', () => { if (!cat) { const g = guessCategory(ti.value); if (g) { cat = g; $$('#eCats [data-cat]').forEach(b => b.classList.toggle('pick', b.dataset.cat === cat)); } } });
  }
  $$('#eCats [data-cat]').forEach(b => b.onclick = () => { cat = b.dataset.cat; $$('#eCats [data-cat]').forEach(x => x.classList.toggle('pick', x === b)); });
  const dur = () => { const a = Cal.minutes('2000-01-01T' + $('#eStart').value), b = Cal.minutes('2000-01-01T' + $('#eEnd').value); $('#eDur').textContent = b > a ? `${Math.floor((b - a) / 60) ? Math.floor((b - a) / 60) + '시간 ' : ''}${(b - a) % 60 ? (b - a) % 60 + '분' : ''}` : '끝 시각을 확인하세요'; };
  $('#eStart').addEventListener('change', () => { const a = Cal.minutes('2000-01-01T' + $('#eStart').value), b = Cal.minutes('2000-01-01T' + $('#eEnd').value); if (b <= a) $('#eEnd').value = mmToHm(a + 60); dur(); });
  $('#eEnd').addEventListener('change', dur); dur();
  $('#eAll').onchange = e => { const on = e.target.checked; $('#eEndDateW').hidden = !on; $('#eTimeW').hidden = on; $('#eTimeL').hidden = on; };
  $('#eRecur').onchange = e => { const k = e.target.value; $('#eUntilW').hidden = !k; $('#eDaysW').hidden = !(k === 'weekly' || k === 'biweekly'); };
  $('#eDate').onchange = () => { if ($('#eEndDate').value < $('#eDate').value) $('#eEndDate').value = $('#eDate').value; };
  const pickedIds = bindPeoplePicker('ePerson', evIds(v));
  $('#ePerson').onchange = () => { if (!cat && $('#ePerson').value) { cat = '심방'; $$('#eCats [data-cat]').forEach(b => b.classList.toggle('pick', b.dataset.cat === cat)); } };
  setTimeout(() => $('#eTitle').focus(), 30);
  const collect = () => {
    const d = $('#eDate').value; if (!d) return null;
    const all = $('#eAll').checked;
    const k = $('#eRecur').value;
    let recur = null;
    if (k) {
      const dd = parseLocal(d);
      recur = { freq: k === 'biweekly' ? 'weekly' : k === 'monthnth' ? 'monthly' : k, interval: k === 'biweekly' ? 2 : 1 };
      if (k === 'weekly' || k === 'biweekly') { recur.days = $$('#eDaysW input:checked').map(x => +x.value); if (!recur.days.length) recur.days = [dd.getDay()]; }
      if (k === 'monthnth') recur.nth = [{ n: Math.ceil(dd.getDate() / 7) > 4 ? -1 : Math.ceil(dd.getDate() / 7), d: dd.getDay() }];
      if ($('#eUntil').value) recur.until = $('#eUntil').value;
    }
    const p = { title: $('#eTitle').value.trim() || '일정', category: cat, allDay: all, place: $('#ePlace').value.trim(), memo: $('#eMemo').value.trim(),
      personId: pickedIds()[0] || null, personIds: pickedIds(), lead: $('#eLead').value === '' ? null : +$('#eLead').value, recur };
    if (all) { p.start = d; p.endDate = $('#eEndDate').value >= d ? $('#eEndDate').value : d; p.end = null; }
    else {
      p.start = `${d}T${$('#eStart').value || '09:00'}`;
      let e = $('#eEnd').value || mmToHm(Cal.minutes(p.start) + 60);
      p.end = `${d}T${e}`; if (p.end <= p.start) p.end = `${d}T${mmToHm(Cal.minutes(p.start) + 60)}`;
      p.endDate = null;
    }
    // 매주 반복인데 고른 요일에 시작일이 없으면, 고른 첫 요일로 시작일을 맞춤
    if (recur && recur.days && !recur.days.includes(parseLocal(d).getDay())) {
      let x = parseLocal(d); for (let i = 0; i < 7 && !recur.days.includes(x.getDay()); i++) x = addDays(x, 1);
      const nd = ymd(x); p.start = nd + p.start.slice(10); if (p.end) p.end = nd + p.end.slice(10); if (p.endDate) p.endDate = nd;
    }
    return p;
  };
  const finishTodo = () => { const c = $('#eTodoDone'); if (c && todo && c.checked !== !!todo.done) act('todo.toggle', { id: todo.id }); };
  const sv = $('#eSave'); if (sv) sv.onclick = async () => {
    const p = collect(); if (!p) return;
    if (o) await act('event.update', Object.assign({ id: o.srcId }, p)); else await act('event.add', p);
    finishTodo(); closeModal(); toast(o ? '일정을 고쳤습니다' : `${p.recur ? '반복 ' : ''}일정을 추가했습니다`);
  };
  const s1 = $('#eSaveOne'); if (s1) s1.onclick = async () => {
    const p = collect(); if (!p) return;
    const patch = { title: p.title, category: p.category, place: p.place, memo: p.memo, personId: p.personId, personIds: p.personIds, lead: p.lead };
    if (p.allDay) { patch.start = p.start; patch.endDate = p.endDate; } else { patch.start = p.start; patch.end = p.end; }
    await act('event.occ', { id: o.srcId, date: o.occDate, patch }); finishTodo(); closeModal(); toast(`${fmtDate(o.occDate)} 하루만 고쳤습니다`);
  };
  const sa = $('#eSaveAll'); if (sa) sa.onclick = async () => {
    const p = collect(); if (!p) return;
    // 반복의 첫 날짜는 그대로 두고 시간·내용만 바꿈 (날짜를 바꾸면 그 날부터 다시 시작)
    const base = ev.start.slice(0, 10), keepStart = p.start.slice(0, 10) === o.occDate;
    if (keepStart) { p.start = base + p.start.slice(10); if (p.end) p.end = base + p.end.slice(10); if (p.endDate) p.endDate = ymd(addDays(parseLocal(base), Cal.dayDiff(o.occDate, p.endDate))); }
    await act('event.update', Object.assign({ id: ev.id, overrides: {} }, p)); finishTodo(); closeModal(); toast('반복 일정을 모두 고쳤습니다');
  };
  $('#eCancel').onclick = closeModal;
  const gv = $('#eGroupV'); if (gv) gv.onclick = () => { closeModal(); setTimeout(() => groupVisitModal(o.key), 60); };
  const d0 = $('#eDel'); if (d0) d0.onclick = () => { act('event.delete', { id: o.srcId }); closeModal(); toast('일정을 지웠습니다'); };
  const d1 = $('#eDelOne'); if (d1) d1.onclick = () => { act('event.skip', { id: o.srcId, date: o.occDate }); closeModal(); toast(`${fmtDate(o.occDate)} 하루만 지웠습니다`); };
  const d2 = $('#eDelAll'); if (d2) d2.onclick = () => { closeModal(); confirmBox(`반복 일정 '${o.title}'을 모두 지울까요?`, () => act('event.delete', { id: o.srcId })); };
  document.querySelector('#modal .box').addEventListener('keydown', e => { if (e.key === 'Enter' && e.metaKey) (sv || s1).click(); });
}

// ── 기본 주간 틀 ─────────────────────────────────────────
const TEMPLATE = [
  { on: true, title: '새벽기도', category: '예배', days: [2, 3, 4, 5, 6], start: '05:00', end: '06:00' },
  { on: true, title: '교역자 회의', category: '행정', days: [2], start: '10:00', end: '11:30' },
  { on: true, title: '금요예배 설교 준비', category: '설교', days: [3, 4], start: '09:30', end: '12:00' },
  { on: true, title: '수요예배', category: '예배', days: [3], start: '19:30', end: '21:00' },
  { on: true, title: '금요예배', category: '예배', days: [5], start: '20:30', end: '22:30' },
  { on: true, title: '주일예배', category: '예배', days: [0], start: '08:00', end: '13:00' },
  { on: false, title: '심방', category: '심방', days: [2, 4], start: '14:00', end: '17:00' },
  { on: false, title: '묵상 원고', category: '설교', days: [6], start: '10:00', end: '12:00' }
];
function templateModal() {
  const existing = S.events.filter(e => e.template);
  const rows = TEMPLATE.map(t => Object.assign({}, t, { days: t.days.slice() }));
  const draw = () => $('#tRows').innerHTML = rows.map((t, i) => `<tr>
    <td><input type="checkbox" data-ti="${i}" data-k="on" ${t.on ? 'checked' : ''}></td>
    <td><input type="text" data-ti="${i}" data-k="title" value="${esc(t.title)}" style="width:150px"></td>
    <td><select data-ti="${i}" data-k="category">${CATS.map(c => `<option ${c === t.category ? 'selected' : ''}>${c}</option>`).join('')}</select></td>
    <td class="tdays">${DAYS.map((d, j) => `<label class="daypick sm"><input type="checkbox" data-ti="${i}" data-day="${j}" ${t.days.includes(j) ? 'checked' : ''}><span>${d}</span></label>`).join('')}</td>
    <td><input type="time" data-ti="${i}" data-k="start" value="${t.start}"> – <input type="time" data-ti="${i}" data-k="end" value="${t.end}"></td>
    <td><button class="ghost small danger" data-tdel="${i}">✕</button></td></tr>`).join('');
  modal(`<h3>기본 주간 틀</h3>
    <p class="muted">매주 반복되는 일정을 한 번에 깝니다. 아래 시간은 예시이니 실제 시간으로 고쳐 주세요. 만든 뒤에도 주간 시간표에서 끌어 옮기거나, 그 주만 따로 바꿀 수 있습니다.</p>
    ${existing.length ? `<p class="hintbox">이미 만든 주간 틀 일정이 ${existing.length}개 있습니다. <label class="cap-opt"><input type="checkbox" id="tReplace" checked> 지우고 새로 만들기</label></p>` : ''}
    <table class="set-table tpl"><tbody id="tRows"></tbody></table>
    <button class="small" id="tAdd" style="margin-top:8px">줄 추가</button>
    <div class="btns"><button id="tCancel">취소</button><button class="primary" id="tOk">이번 주부터 매주 깔기</button></div>`);
  document.querySelector('#modal .box').style.width = 'min(900px, 96vw)';
  draw();
  $('#tRows').addEventListener('input', e => {
    const el = e.target, t = rows[+el.dataset.ti]; if (!t) return;
    if (el.dataset.day != null) { const d = +el.dataset.day; t.days = el.checked ? [...new Set(t.days.concat(d))] : t.days.filter(x => x !== d); }
    else if (el.dataset.k === 'on') t.on = el.checked; else t[el.dataset.k] = el.value;
  });
  $('#tRows').addEventListener('click', e => { const b = e.target.closest('[data-tdel]'); if (b) { rows.splice(+b.dataset.tdel, 1); draw(); } });
  $('#tAdd').onclick = () => { rows.push({ on: true, title: '', category: '행정', days: [2], start: '09:00', end: '10:00' }); draw(); };
  $('#tCancel').onclick = closeModal;
  $('#tOk').onclick = async () => {
    const rep = $('#tReplace');
    if (rep && rep.checked) for (const e of existing) await act('event.delete', { id: e.id });
    const ws = parseLocal(ymd(addDays(new Date(), -new Date().getDay())));
    let n = 0;
    for (const t of rows) {
      if (!t.on || !t.title.trim() || !t.days.length) continue;
      let d = ws; for (let i = 0; i < 7 && !t.days.includes(d.getDay()); i++) d = addDays(d, 1);
      const e = await act('event.add', { title: t.title.trim(), category: t.category, start: `${ymd(d)}T${t.start}`, end: `${ymd(d)}T${t.end > t.start ? t.end : t.start}`, recur: { freq: 'weekly', interval: 1, days: t.days.slice().sort() } });
      await act('event.update', { id: e.id, template: true });
      n++;
    }
    closeModal(); toast(`매주 반복 일정 ${n}개를 깔았습니다`);
  };
}

// Shepherd's Desk 3.6 — 아주 작은 엑셀(.xlsx) 쓰기: 한 시트, 글자 칸만 (압축 없이 묶음)
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.XlsxW = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  const enc = s => new TextEncoder().encode(s);
  let CRC = null;
  function crc32(b) {
    if (!CRC) { CRC = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; CRC[n] = c >>> 0; } }
    let c = 0xFFFFFFFF; for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0;
  }
  function zip(files) {   // [{name, data:Uint8Array}] → Uint8Array (stored)
    const parts = [], cen = []; let off = 0;
    const u16 = v => [v & 255, (v >>> 8) & 255], u32 = v => [v & 255, (v >>> 8) & 255, (v >>> 16) & 255, (v >>> 24) & 255];
    for (const f of files) {
      const nm = enc(f.name), crc = crc32(f.data), sz = f.data.length;
      const head = [0x50, 0x4b, 3, 4, ...u16(20), ...u16(0x0800), ...u16(0), ...u16(0), ...u16(0x21), ...u32(crc), ...u32(sz), ...u32(sz), ...u16(nm.length), ...u16(0)];
      parts.push(Uint8Array.from(head), nm, f.data);
      cen.push(Uint8Array.from([0x50, 0x4b, 1, 2, ...u16(20), ...u16(20), ...u16(0x0800), ...u16(0), ...u16(0), ...u16(0x21), ...u32(crc), ...u32(sz), ...u32(sz), ...u16(nm.length), ...u16(0), ...u16(0), ...u16(0), ...u16(0), ...u32(0), ...u32(off)]), nm);
      off += head.length + nm.length + sz;
    }
    const cenLen = cen.reduce((a, b) => a + b.length, 0);
    const end = Uint8Array.from([0x50, 0x4b, 5, 6, 0, 0, 0, 0, ...u16(files.length), ...u16(files.length), ...u32(cenLen), ...u32(off), 0, 0]);
    const all = parts.concat(cen, [end]), out = new Uint8Array(all.reduce((a, b) => a + b.length, 0));
    let p = 0; for (const a of all) { out.set(a, p); p += a.length; } return out;
  }
  const x = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '');
  const col = i => { let s = ''; i++; while (i) { const m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26); } return s; };
  // rows: [[...]] 첫 줄은 제목 줄. widths: 칸 너비 배열(선택)
  function make(rows, opt) {
    opt = opt || {}; const name = x(opt.sheet || '시트1').slice(0, 31), widths = opt.widths || [];
    const cols = widths.length ? `<cols>${widths.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join('')}</cols>` : '';
    const body = rows.map((r, ri) => `<row r="${ri + 1}">${r.map((v, ci) => `<c r="${col(ci)}${ri + 1}" t="inlineStr"${ri === 0 ? ' s="1"' : ' s="2"'}><is><t xml:space="preserve">${x(v)}</t></is></c>`).join('')}</row>`).join('');
    const sheet = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>${cols}<sheetData>${body}</sheetData></worksheet>`;
    const styles = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="2"><font><sz val="11"/><name val="Apple SD Gothic Neo"/></font><font><b/><sz val="11"/><name val="Apple SD Gothic Neo"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFE8F1EA"/></patternFill></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="3"><xf/><xf fontId="1" fillId="2" applyFont="1" applyFill="1"/><xf applyAlignment="1"><alignment wrapText="1" vertical="top"/></xf></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`;
    const files = [
      { name: '[Content_Types].xml', data: enc(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>`) },
      { name: '_rels/.rels', data: enc(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`) },
      { name: 'xl/workbook.xml', data: enc(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="${name}" sheetId="1" r:id="rId1"/></sheets></workbook>`) },
      { name: 'xl/_rels/workbook.xml.rels', data: enc(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`) },
      { name: 'xl/styles.xml', data: enc(styles) },
      { name: 'xl/worksheets/sheet1.xml', data: enc(sheet) },
    ];
    return zip(files);
  }
  // 말씀 표 (불러오기·내보내기 같은 모양)
  const VERSE_HEAD = ['구분', '묶음', '태그', '주소', '본문', '주제'];
  return { make, VERSE_HEAD, crc32 };
});

// Shepherd's Desk 2.2 — 말씀: 오늘의 말씀, 이번 주 외울 말씀, 암송 연습, 말씀 서재
// 위쪽 도우미는 상태(st)를 받아서 동작 (출퇴근 점검 창에서도 씀). 아래쪽 화면 함수는 메인 창(app.js)에서만 씀.
const MY_SERIES = '내가 넣은 말씀';
function allVerses(st) {
  const ed = st.verseEdits || {};
  return VERSES.map(v => ed[v.id] ? Object.assign({}, v, { text: ed[v.id], edited: true }) : v)
    .concat((st.customVerses || []).map(v => Object.assign({ series: MY_SERIES, part: '', section: '', custom: true }, v)));
}
// (3.6) 본문이 비어 있으면 안내 문구
const NO_TEXT = '본문이 아직 없습니다 · 말씀 화면의 [엑셀 불러오기]로 넣어 주세요';
function vtx(v) { return (v && v.text) || NO_TEXT; }
function verseById(st, id) { return allVerses(st).find(v => v.id === id) || null; }
const normV = s => String(s || '').replace(/[\s.,!?·:;"'“”‘’()\-]/g, '');
const dayNo = d => Math.floor((parseLocal(d) - new Date(2026, 0, 1)) / 86400000);
function seededOrder(ids, seed) {
  let a = seed >>> 0; const rnd = () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const arr = ids.slice(); for (let i = arr.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [arr[i], arr[j]] = [arr[j], arr[i]]; } return arr;
}
function dailyPool(st) {
  const mode = (st.settings.scripture || {}).dailyPool || 'all', mem = st.memory || {};
  const all = allVerses(st), withText = all.filter(v => v.text);
  let pool = withText.length ? withText : all;
  if (mode === 'fav') pool = pool.filter(v => (mem[v.id] || {}).fav);
  else if (mode === 'learned') pool = pool.filter(v => (mem[v.id] || {}).learnedAt);
  else if (mode.startsWith('series:')) pool = pool.filter(v => v.series === mode.slice(7));
  return pool.length ? pool : (withText.length ? withText : all);
}
function dailyVerse(st, date) {
  const pool = dailyPool(st); const order = seededOrder(pool.map(v => v.id).sort(), 2026);
  const id = order[((dayNo(date) % order.length) + order.length) % order.length];
  return pool.find(v => v.id === id);
}
function nextUnlearned(st, afterId) {
  const all = allVerses(st), wt = all.filter(v => v.text), list = wt.length ? wt : all, mem = st.memory || {};
  const i = afterId ? list.findIndex(v => v.id === afterId) : -1;
  for (let k = 1; k <= list.length; k++) { const v = list[(i + k + list.length) % list.length]; if (!(mem[v.id] || {}).learnedAt && v.id !== afterId) return v; }
  return null;
}
function weeklyVerse(st) { const id = (st.settings.scripture || {}).weeklyId; return (id && verseById(st, id)) || nextUnlearned(st, null); }
function memStreak(st, today) {
  const log = st.memoryLog || {}; let d = parseLocal(today), n = 0;
  if (!log[today] || !Object.keys(log[today]).length) d = addDays(d, -1);
  while (log[ymd(d)] && Object.keys(log[ymd(d)]).length) { n++; d = addDays(d, -1); }
  return n;
}
const REVIEW_GAPS = [1, 3, 7, 14, 30, 60, 120];
function dueReview(st, today) {
  const mem = st.memory || {}; let best = null;
  for (const v of allVerses(st)) {
    const m = mem[v.id]; if (!m || !m.learnedAt) continue;
    const reviews = m.reviews || [];
    const last = reviews.length ? reviews[reviews.length - 1] : m.learnedAt.slice(0, 10);
    const over = Cal.dayDiff(last, today) - REVIEW_GAPS[Math.min(reviews.length, REVIEW_GAPS.length - 1)];
    if (over >= 0 && (!best || over > best.over)) best = { v, over };
  }
  return best ? best.v : null;
}
function practicedToday(st, today, id) { return !!((st.memoryLog || {})[today] || {})[id]; }
function stageDots(m) { const s = (m && m.learnedAt) ? 4 : (m ? m.stage || 0 : 0); return [1, 2, 3, 4].map(i => `<span class="sdot ${i <= s ? 'on' : ''}"></span>`).join(''); }

// ── 아래부터 메인 창 화면 ─────────────────────────────────
const wordUI = { q: '', filter: 'all', series: '' };
function renderWord() {
  const today = ymd(new Date());
  const list = allVerses(S), mem = S.memory || {};
  const learned = list.filter(v => (mem[v.id] || {}).learnedAt);
  const year = String(new Date().getFullYear());
  const yearN = learned.filter(v => mem[v.id].learnedAt.startsWith(year)).length;
  const streak = memStreak(S, today);
  const wk = weeklyVerse(S), dv = dailyVerse(S, today), rv = dueReview(S, today);
  const seriesNames = [...new Set(list.map(v => v.series))];
  const q = wordUI.q.trim();
  const shown = list.filter(v => {
    const m = mem[v.id] || {};
    if (wordUI.series && v.series !== wordUI.series) return false;
    if (wordUI.filter === 'learned' && !m.learnedAt) return false;
    if (wordUI.filter === 'fav' && !m.fav) return false;
    if (wordUI.filter === 'todo' && m.learnedAt) return false;
    if (q && !(v.ref + ' ' + v.text + ' ' + v.topic + ' ' + v.section + ' ' + v.part).includes(q)) return false;
    return true;
  });
  // 묶어서 보기: 시리즈 › 단원 › 주제
  let html = '', lastS = null, lastP = null, lastT = null;
  for (const v of shown.slice(0, 400)) {
    if (v.series !== lastS) { html += `<h2 class="wser">${esc(v.series)}</h2>`; lastS = v.series; lastP = lastT = null; }
    const p = [v.part, v.section].filter(Boolean).join(' · ');
    if (p !== lastP) { if (p) html += `<div class="wpart">${esc(p)}</div>`; lastP = p; lastT = null; }
    html += verseRow(v, mem[v.id], v.topic !== lastT);
    lastT = v.topic;
  }
  view.innerHTML = `
    <div class="page-head"><div><h1>말씀</h1><div class="sub">암송 ${learned.length}구절 · 올해 ${yearN}구절 · 연속 ${streak}일째</div></div>
      <div class="row"><button class="ghost" id="wXlsIn">엑셀 불러오기</button><button class="ghost" id="wXlsOut">엑셀로 내보내기</button><button id="wAdd">내 구절 추가</button><button class="primary" id="wPractice">이번 주 말씀 연습</button></div></div>
    <div class="grid2" style="margin-bottom:16px">
      <div class="card wcard"><div class="wk">오늘의 말씀 <button class="ghost small" id="wPool">${({ all: '전체에서', fav: '즐겨찾기에서', learned: '외운 말씀에서' })[(S.settings.scripture || {}).dailyPool] || '시리즈에서'}</button></div>
        ${dv ? `<div class="wtext">${esc(vtx(dv))}</div><div class="wref">${esc(dv.ref)}${dv.topic ? ` · ${esc(dv.topic)}` : ''}</div>
        <div class="row" style="margin-top:10px"><button class="small" data-fav="${dv.id}">${(mem[dv.id] || {}).fav ? '★ 은혜로운 말씀' : '☆ 은혜로운 말씀에 담기'}</button><button class="small" data-weekly="${dv.id}">이번 주 외울 말씀으로</button></div>` : ''}</div>
      <div class="card wcard wk2"><div class="wk">이번 주 외울 말씀 <span class="stages">${stageDots(mem[wk && wk.id])}</span></div>
        ${wk ? `<div class="wtext">${esc(vtx(wk))}</div><div class="wref">${esc(wk.ref)}${wk.topic ? ` · ${esc(wk.topic)}` : ''}</div>
        <div class="row" style="margin-top:10px;flex-wrap:wrap"><button class="primary small" data-practice="${wk.id}">암송 연습</button>${practicedToday(S, today, wk.id) ? '<span class="chip green">오늘 연습함</span>' : '<span class="chip">오늘 아직</span>'}
          ${rv ? `<span class="grow"></span><button class="small" data-practice="${rv.id}" data-review="1">복습: ${esc(rv.ref)}</button>` : ''}</div>` : '<div class="empty">모든 구절을 외우셨습니다!</div>'}</div>
    </div>
    <div class="card" style="margin-bottom:16px"><div class="wprog">${seriesNames.map(sn => { const all = list.filter(v => v.series === sn), n = all.filter(v => (mem[v.id] || {}).learnedAt).length;
      return `<div class="wp" data-series="${esc(sn)}"><div class="row"><b>${esc(sn)}</b><span class="grow"></span><span class="faint">${n} / ${all.length}</span></div><div class="stb"><i style="width:${all.length ? n / all.length * 100 : 0}%;--bd:var(--accent)"></i></div></div>`; }).join('')}</div></div>
    <div class="toolbar"><input type="search" id="wq" placeholder="말씀·장절·주제 찾기" value="${esc(q)}">
      <div class="filter">${[['all', '전체'], ['todo', '아직'], ['learned', '외운 말씀'], ['fav', '은혜로운 말씀']].map(([k, l]) => `<button class="${wordUI.filter === k ? 'on' : ''}" data-wf="${k}">${l}</button>`).join('')}</div>
      <select id="wser"><option value="">모든 시리즈</option>${seriesNames.map(sn => `<option ${wordUI.series === sn ? 'selected' : ''}>${esc(sn)}</option>`).join('')}</select>
      <span class="grow"></span><span class="faint">${shown.length}구절</span></div>
    <div class="wlist">${html || '<div class="empty">찾는 말씀이 없습니다.</div>'}</div>`;
  $('#wq').addEventListener('input', debounce(e => { wordUI.q = e.target.value; render(true); const x = $('#wq'); x.focus(); x.setSelectionRange(x.value.length, x.value.length); }, 250));
  $$('[data-wf]').forEach(b => b.onclick = () => { wordUI.filter = b.dataset.wf; render(true); });
  $('#wser').onchange = e => { wordUI.series = e.target.value; render(true); };
  $$('[data-series]').forEach(el => el.onclick = () => { wordUI.series = el.dataset.series; render(true); });
  $('#wAdd').onclick = addVerseModal;
  $('#wXlsOut').onclick = exportVersesXlsx;
  $('#wXlsIn').onclick = importVersesXlsx;
  $('#wPractice').onclick = () => wk && practiceModal(wk.id, 1);
  $('#wPool').onclick = poolModal;
  bindVerseActions(view);
}
function verseRow(v, m, showTopic) {
  m = m || {};
  return `<div class="vrow ${m.learnedAt ? 'learned' : ''}">
    <div class="vleft">${showTopic && v.topic ? `<div class="vtopic">${esc(v.topic)}</div>` : ''}<b>${esc(v.ref)}</b>
      <div class="vstat">${m.learnedAt ? `<span class="chip green">외움 ${fmtDate(new Date(m.learnedAt))}</span>` : `<span class="stages">${stageDots(m)}</span>`}</div></div>
    <div class="vtext">${esc(vtx(v))}${v.edited ? ' <span class="faint">(고침)</span>' : ''}</div>
    <div class="vacts">
      <button class="ghost small" data-fav="${v.id}" title="은혜로운 말씀">${m.fav ? '★' : '☆'}</button>
      <button class="ghost small" data-practice="${v.id}">연습</button>
      <button class="ghost small" data-weekly="${v.id}">이번 주로</button>
      <button class="ghost small" data-vedit="${v.id}">고치기</button>
    </div></div>`;
}
function bindVerseActions(root) {
  $$('[data-fav]', root).forEach(b => b.onclick = e => { e.stopPropagation(); act('verse.fav', { id: b.dataset.fav }); });
  $$('[data-weekly]', root).forEach(b => b.onclick = e => { e.stopPropagation(); act('verse.setWeekly', { id: b.dataset.weekly }).then(() => toast('이번 주 외울 말씀으로 정했습니다')); });
  $$('[data-practice]', root).forEach(b => b.onclick = e => { e.stopPropagation(); practiceModal(b.dataset.practice, b.dataset.review ? 4 : 1, !!b.dataset.review); });
  $$('[data-vedit]', root).forEach(b => b.onclick = e => { e.stopPropagation(); editVerseModal(b.dataset.vedit); });
}
function poolModal() {
  const cur = (S.settings.scripture || {}).dailyPool || 'all';
  const names = [...new Set(allVerses(S).map(v => v.series))];
  modal(`<h3>오늘의 말씀을 어디에서 고를까요</h3><div class="stack" style="gap:8px">
    ${[['all', '모든 구절에서'], ['fav', '은혜로운 말씀(즐겨찾기)에서'], ['learned', '외운 말씀에서 (복습 겸)'], ...names.map(n => ['series:' + n, n + '에서'])].map(([k, l]) => `<label class="cap-opt"><input type="radio" name="pool" value="${esc(k)}" ${cur === k ? 'checked' : ''}> ${esc(l)}</label>`).join('')}</div>
    <div class="btns"><button id="pCancel">취소</button><button class="primary" id="pOk">정하기</button></div>`);
  $('#pCancel').onclick = closeModal;
  $('#pOk').onclick = () => { const v = (document.querySelector('input[name=pool]:checked') || {}).value || 'all'; act('settings.set', { settings: Object.assign({}, S.settings, { scripture: Object.assign({}, S.settings.scripture, { dailyPool: v }) }) }); closeModal(); };
}
function addVerseModal() {
  modal(`<h3>내 구절 추가</h3><p class="muted">이번 주 설교 본문이나 좋아하는 말씀을 넣으세요. 성경 앱에서 복사해 붙여 넣으시면 됩니다.<br>여러 구절은 한 줄에 하나씩 <b>장절 + 본문</b>으로 붙여 넣으세요. (예: 요3:16 하나님이 세상을…)</p>
    <div class="form"><label>장절</label><input type="text" id="aRef" placeholder="예) 시23:1">
      <label>본문</label><textarea id="aText" rows="5" placeholder="본문을 붙여 넣으세요 (여러 구절이면 줄마다 장절로 시작)"></textarea>
      <label>주제</label><input type="text" id="aTopic" placeholder="예) 금요예배 설교 본문"></div>
    <label class="cap-opt" style="margin-top:10px"><input type="checkbox" id="aWeekly" checked> 이번 주 외울 말씀으로 정하기</label>
    <div class="btns"><button id="aCancel">취소</button><button class="primary" id="aOk">추가</button></div>`);
  $('#aRef').focus();
  $('#aCancel').onclick = closeModal;
  $('#aOk').onclick = async () => {
    const text = $('#aText').value.trim(); if (!text) return toast('본문을 넣어 주세요');
    let first = null;
    const multi = text.split('\n').filter(l => /^\s*[가-힣]{1,3}\s?\d+\s?:\s?\d/.test(l)).length >= 2 || (!$('#aRef').value.trim() && /^\s*[가-힣]{1,3}\s?\d+\s?:/.test(text));
    if (multi) { const r = await act('verse.addMany', { text, topic: $('#aTopic').value }); first = r[0]; toast(`${r.length}구절을 넣었습니다`); }
    else { first = await act('verse.add', { ref: $('#aRef').value, text, topic: $('#aTopic').value }); toast('구절을 넣었습니다'); }
    if (first && $('#aWeekly').checked) await act('verse.setWeekly', { id: first.id });
    closeModal(); wordUI.series = MY_SERIES; if (tab === 'word') render(true);
  };
}
function editVerseModal(id) {
  const v = verseById(S, id); if (!v) return;
  modal(`<h3>${esc(v.ref)} 고치기</h3><p class="muted">띄어쓰기나 글자를 바로잡거나, 개역개정 본문으로 바꿔 넣으실 수 있습니다.</p>
    <div class="form">${v.custom ? `<label>장절</label><input type="text" id="eRef" value="${esc(v.ref)}"><label>주제</label><input type="text" id="eTopic" value="${esc(v.topic || '')}">` : ''}
      <label>본문</label><textarea id="eText" rows="6">${esc(v.text)}</textarea></div>
    <div class="btns">${v.custom ? '<button class="danger" id="eDel">삭제</button>' : v.edited ? '<button id="eReset">원래 본문으로</button>' : ''}<span class="grow"></span><button id="eCancel">취소</button><button class="primary" id="eOk">저장</button></div>`);
  $('#eCancel').onclick = closeModal;
  $('#eOk').onclick = () => { act('verse.edit', Object.assign({ id, text: $('#eText').value.replace(/\s+/g, ' ').trim() }, v.custom ? { ref: $('#eRef').value.trim(), topic: $('#eTopic').value.trim() } : {})); closeModal(); };
  const r = $('#eReset'); if (r) r.onclick = () => { act('verse.edit', { id, reset: true }); closeModal(); };
  const d = $('#eDel'); if (d) d.onclick = () => { closeModal(); confirmBox(`${v.ref} 구절을 지울까요?`, () => act('verse.delete', { id })); };
}

// ── 암송 연습 (4단계) ────────────────────────────────────
function practiceModal(id, stage = 1, review = false) {
  const v = verseById(S, id); if (!v) return;
  const words = v.text.split(' ').filter(Boolean);
  let st = stage, reads = 0, blanks = null;
  const draw = () => {
    const m = (S.memory || {})[id] || {};
    let body = '';
    if (st === 1) body = `<div class="ptext big">${esc(vtx(v))}</div><p class="faint">소리 내어 세 번 읽어 보세요. 뜻을 생각하며 천천히.</p>
      <div class="row"><button class="primary" id="pRead">읽었어요 (${reads}/3)</button></div>`;
    if (st === 2) body = `<div class="ptext big hint">${words.map(w => `<span class="hw"><b>${esc(w[0])}</b>${'○'.repeat(Math.max(0, normV(w).length - 1))}</span>`).join(' ')}</div>
      <p class="faint">첫 글자만 보고 말해 보세요. 막히면 글자를 눌러 보세요.</p><div class="row"><button class="primary" id="pNext">다음 단계로</button></div>`;
    if (st === 3) {
      if (!blanks) { const idx = words.map((w, i) => i).filter(i => normV(words[i]).length >= 2); blanks = new Set(seededOrder(idx, Date.now() % 100000).slice(0, Math.max(2, Math.round(idx.length * 0.4)))); }
      body = `<div class="ptext big">${words.map((w, i) => blanks.has(i) ? `<input class="blank" data-bi="${i}" style="width:${Math.max(2.2, normV(w).length * 1.05 + .8)}em" autocomplete="off">${esc(w.slice(normV(w).length && /[.,!?]$/.test(w) ? -1 : w.length))}` : esc(w)).join(' ')}</div>
        <p class="faint">빈칸을 채우세요. 맞으면 초록색이 됩니다. (띄어쓰기·문장부호는 따지지 않음)</p>
        <div class="row"><button id="pShow">정답 보기</button><span class="grow"></span><span id="pScore" class="faint"></span><button class="primary" id="pNext">다음 단계로</button></div>`;
    }
    if (st === 4) body = `<p class="faint" style="margin-top:0">본문을 보지 않고 써 보세요.${review ? ' (복습)' : ''}</p>
      <textarea id="pWrite" rows="5" class="pwrite" placeholder="${esc(v.ref)} 말씀을 기억나는 대로 적어 보세요"></textarea>
      <div id="pResult"></div>
      <div class="row" style="margin-top:8px"><button id="pPeek">살짝 보기</button><span class="grow"></span><button class="primary" id="pCheck">채점</button></div>`;
    modal(`<div class="phead"><div><div class="pref">${esc(v.ref)}</div><div class="faint">${esc([v.series, v.topic].filter(Boolean).join(' · '))}</div></div><span class="grow"></span>
        <div class="ptabs">${['읽기', '첫 글자', '빈칸', '쓰기'].map((l, i) => `<button class="${st === i + 1 ? 'on' : ''}" data-st="${i + 1}"><i>${i + 1}</i>${l}</button>`).join('')}</div></div>
      <div class="pbody">${body}</div>
      <div class="btns"><span class="faint" style="margin-right:auto">연속 ${memStreak(S, ymd(new Date()))}일째 · ${m.learnedAt ? '외운 말씀' : `${m.stage || 0}/4 단계`}</span><button id="pClose">닫기</button></div>`);
    document.querySelector('#modal .box').classList.add('practice');
    $$('[data-st]').forEach(b => b.onclick = () => { st = +b.dataset.st; blanks = null; draw(); });
    $('#pClose').onclick = closeModal;
    const done = (s, score) => act('verse.practice', { id, stage: s, score, review });
    if (st === 1) $('#pRead').onclick = () => { reads++; if (reads >= 3) { done(1); st = 2; } draw(); };
    if (st === 2) { $$('.hw').forEach((el, i) => el.onclick = () => { el.textContent = words[i]; el.classList.add('open'); }); $('#pNext').onclick = () => { done(2); st = 3; draw(); }; }
    if (st === 3) {
      const ins = $$('.blank'); if (ins[0]) ins[0].focus();
      const score = () => { const ok = ins.filter(x => x.classList.contains('ok')).length; $('#pScore').textContent = `${ok} / ${ins.length}`; return ok / ins.length; };
      ins.forEach((inp, k) => inp.addEventListener('input', () => {
        const w = words[+inp.dataset.bi];
        if (normV(inp.value) === normV(w)) { inp.classList.add('ok'); inp.readOnly = true; const nx = ins.slice(k + 1).find(x => !x.classList.contains('ok')); if (nx) nx.focus(); }
        score();
      }));
      score();
      $('#pShow').onclick = () => ins.forEach(inp => { if (!inp.classList.contains('ok')) { inp.value = normV(words[+inp.dataset.bi]); inp.classList.add('shown'); } });
      $('#pNext').onclick = () => { done(3, score()); st = 4; draw(); };
    }
    if (st === 4) {
      $('#pWrite').focus();
      $('#pPeek').onclick = () => { const b = $('#pPeek'); b.textContent = v.text.slice(0, 18) + '…'; setTimeout(() => { if (b.isConnected) b.textContent = '살짝 보기'; }, 1600); };
      $('#pCheck').onclick = () => {
        const res = gradeVerse(v.text, $('#pWrite').value);
        const pct = Math.round(res.score * 100);
        $('#pResult').innerHTML = `<div class="presult ${pct >= 95 ? 'good' : ''}"><div class="psc">${pct}점</div><div class="ptext">${res.html}</div>
          ${pct >= 95 ? `<div class="row" style="margin-top:10px"><b>잘 외우셨습니다!</b><span class="grow"></span>${m.learnedAt ? '' : '<button class="primary" id="pLearned">외운 말씀에 넣기</button>'}</div>` : '<div class="faint" style="margin-top:6px">빨간 글자가 빠졌거나 다른 부분입니다. 다시 써 보세요.</div>'}</div>`;
        done(4, res.score);
        const L = $('#pLearned'); if (L) L.onclick = async () => {
          const isWeekly = (S.settings.scripture || {}).weeklyId === id || !(S.settings.scripture || {}).weeklyId;
          const nx = nextUnlearned(S, id);
          await act('verse.learned', { id, next: isWeekly, nextId: nx && nx.id });
          closeModal(); toast(isWeekly && nx ? `외운 말씀에 넣었습니다. 다음 말씀: ${nx.ref}` : '외운 말씀에 넣었습니다');
        };
      };
    }
  };
  draw();
}
// 글자 단위로 맞춰 보기 (띄어쓰기·문장부호 무시)
function gradeVerse(answer, typed) {
  const a = [...normV(answer)], b = [...normV(typed)];
  const n = a.length, mm = b.length;
  const dp = Array.from({ length: n + 1 }, () => new Uint16Array(mm + 1));
  for (let i = n - 1; i >= 0; i--) for (let j = mm - 1; j >= 0; j--) dp[i][j] = a[i] === b[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
  const hit = new Array(n).fill(false);
  for (let i = 0, j = 0; i < n && j < mm;) { if (a[i] === b[j]) { hit[i] = true; i++; j++; } else if (dp[i + 1][j] >= dp[i][j + 1]) i++; else j++; }
  // 원문(띄어쓰기 포함)에 색칠
  let k = 0, html = '';
  for (const ch of answer) {
    if (/[\s.,!?·:;"'“”‘’()\-]/.test(ch)) { html += esc(ch); continue; }
    html += `<span class="${hit[k] ? 'g' : 'r'}">${esc(ch)}</span>`; k++;
  }
  const score = n ? hit.filter(Boolean).length / Math.max(n, mm * 0.98) : 0;
  return { score: Math.min(1, score), html };
}

// 왼쪽 아래 카드 두 장
function sideVerseCards(today) {
  const dv = dailyVerse(S, today), wk = weeklyVerse(S), mem = S.memory || {};
  const streak = memStreak(S, today);
  return `${dv ? `<div class="sw-card verse" id="dailyCard" title="눌러서 크게 보기">
      <div class="sw-t">오늘의 말씀 <span class="grow"></span>${(mem[dv.id] || {}).fav ? '★' : ''}</div>
      <div class="vt clamp">${esc(vtx(dv))}</div><div class="vr">${esc(dv.ref)}</div></div>` : ''}
    ${wk ? `<div class="sw-card verse wkc" id="weeklyCard" title="눌러서 암송 연습">
      <div class="sw-t">이번 주 외울 말씀 <span class="grow"></span><span class="stages">${stageDots(mem[wk.id])}</span></div>
      <div class="vr left">${esc(wk.ref)}${wk.topic ? ` · <span class="faint">${esc(wk.topic)}</span>` : ''}</div>
      <div class="wkc-foot"><span class="faint">${streak ? `연속 ${streak}일째` : '오늘 시작해 보세요'}${practicedToday(S, today, wk.id) ? ' · 오늘 연습함' : ''}</span><span class="pbtn">연습</span></div></div>` : ''}`;
}
function bindSideVerse() {
  const today = ymd(new Date());
  const d = $('#dailyCard'); if (d) d.onclick = () => {
    const v = dailyVerse(S, today); const m = (S.memory || {})[v.id] || {};
    modal(`<div class="wk">오늘의 말씀</div><div class="wtext" style="font-size:19px;margin:10px 0">${esc(vtx(v))}</div><div class="wref">${esc(v.ref)}${v.topic ? ' · ' + esc(v.topic) : ''}</div>
      <div class="btns"><button id="dFav">${m.fav ? '★ 은혜로운 말씀' : '☆ 은혜로운 말씀에 담기'}</button><button id="dWeekly">이번 주 외울 말씀으로</button><span class="grow"></span><button id="dLib">말씀 서재</button><button class="primary" id="dClose">닫기</button></div>`);
    $('#dFav').onclick = () => { act('verse.fav', { id: v.id }); closeModal(); };
    $('#dWeekly').onclick = () => { act('verse.setWeekly', { id: v.id }); closeModal(); toast('이번 주 외울 말씀으로 정했습니다'); };
    $('#dLib').onclick = () => { closeModal(); go('word'); };
    $('#dClose').onclick = closeModal;
  };
  const w = $('#weeklyCard'); if (w) w.onclick = () => { const v = weeklyVerse(S); if (v) practiceModal(v.id, 1); };
}


// ── (3.6) 말씀 엑셀 불러오기·내보내기 ─────────────────────
// 한 시트: 구분(암송/상황) · 묶음(시리즈 또는 상황) · 태그 · 주소 · 본문 · 주제
function verseRows(st, withText) {
  const rows = [XlsxW.VERSE_HEAD];
  for (const v of allVerses(st)) rows.push(['암송', v.series || '', '', v.ref, withText === false ? '' : (v.text || ''), v.topic || '']);
  for (const v of Care.settings(st.settings).verses) rows.push(['상황', v.sit || '기본', v.tag || '', v.ref, withText === false ? '' : (v.text || ''), '']);
  return rows;
}
async function exportVersesXlsx() {
  const bytes = XlsxW.make(verseRows(S), { sheet: '말씀', widths: [8, 24, 10, 16, 80, 14] });
  const ok = await sd.saveBytes(`ShepherdsDesk-말씀-${ymd(new Date())}.xlsx`, bytes);
  if (ok) toast('말씀 엑셀을 저장했습니다');
}
function planVerseImport(st, rows) {
  const hi = rows.findIndex(r => r.some(c => String(c).trim() === '주소'));
  if (hi < 0) return { error: "제목 줄에 '주소' 칸이 없습니다. [엑셀로 내보내기]로 받은 파일 모양을 그대로 써 주세요." };
  const H = rows[hi].map(c => String(c).trim()), at = k => H.indexOf(k);
  const iK = at('구분'), iG = at('묶음'), iT = at('태그'), iR = at('주소'), iX = at('본문'), iP = at('주제');
  const mem = allVerses(st), byRef = new Map(), bySer = new Map();
  for (const v of mem) { const k = normV(v.ref); if (!byRef.has(k)) byRef.set(k, v); bySer.set(normV(v.series) + '|' + k, v); }
  const plan = { edits: {}, adds: [], sit: [], skipped: 0, same: 0 };
  for (const r of rows.slice(hi + 1)) {
    const g = c => (c >= 0 ? String(r[c] == null ? '' : r[c]).trim() : '');
    const ref = g(iR), text = g(iX).replace(/\s+/g, ' '), kind = g(iK) || '암송';
    if (!ref) { plan.skipped++; continue; }
    if (/상황/.test(kind)) { plan.sit.push({ sit: g(iG) || '기본', tag: g(iT), ref, text }); continue; }
    if (!text) { plan.skipped++; continue; }
    const hit = bySer.get(normV(g(iG)) + '|' + normV(ref)) || byRef.get(normV(ref));
    if (hit) { if (hit.text === text) plan.same++; else plan.edits[hit.id] = text; }
    else plan.adds.push({ ref, text, topic: g(iP) });
  }
  return plan;
}
async function importVersesXlsx() {
  const r = await sd.importTable('말씀 엑셀 불러오기'); if (!r) return;
  const plan = planVerseImport(S, r.rows || []);
  if (plan.error) { toast(plan.error); return; }
  const nE = Object.keys(plan.edits).length, nSit = plan.sit.filter(x => x.text).length;
  modal(`<h3>말씀 불러오기 <span class="faint" style="font-size:13px;font-weight:400">${esc(r.file || '')}</span></h3>
    <div class="form" style="grid-template-columns:1fr">
      <div class="pinfo">암송 말씀 본문 넣기·고치기 <b>${nE}</b>구절 · 새 구절 <b>${plan.adds.length}</b>개 · 상황별 말씀 <b>${nSit}</b>개${plan.same ? ` · 이미 같음 ${plan.same}` : ''}${plan.skipped ? ` · 건너뜀 ${plan.skipped}` : ''}</div>
      <p class="faint" style="font-size:13px">본문이 빈 줄은 지금 본문을 그대로 둡니다. 불러온 본문은 동기화된 모든 기기에 함께 반영됩니다.</p>
    </div>
    <div class="btns"><span class="grow"></span><button id="viCancel">취소</button><button class="primary" id="viOk">불러오기</button></div>`);
  $('#viCancel').onclick = closeModal;
  $('#viOk').onclick = async () => {
    const res = await act('verse.importMany', { edits: plan.edits, adds: plan.adds, sit: plan.sit });
    closeModal(); render(true);
    toast(`말씀을 불러왔습니다 · 암송 ${(res && res.edited) || 0} · 새 구절 ${(res && res.added) || 0} · 상황별 ${((res && res.sit) || 0) + ((res && res.sitAdded) || 0)}`);
  };
}

// Shepherd's Desk 3.0 — 화면 배치: 왼쪽 메뉴 폭 조절 · 아이콘만 보기 · 화면 크기에 맞춘 글자 크기
// 이 기기에서만 쓰는 값이라 localStorage에 둠 (맥미니 4K와 맥북의 폭이 다르므로)
const Layout = (() => {
  const LS = { get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (_) { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (_) {} } };
  const SIDE_MIN = 196, SIDE_MAX = 400, SIDE_DEF = 252, RAIL_AT = 980;
  const ICONS = {
    today: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
    notes: '<path d="M5 3h10l4 4v14H5z"/><path d="M15 3v4h4M8.5 11h7M8.5 15h7M8.5 19h4"/>',
    plan: '<rect x="3.5" y="5" width="17" height="15.5" rx="2"/><path d="M3.5 9.5h17M8 3v4M16 3v4M7.5 13.5h3M13.5 13.5h3M7.5 17h3"/>',
    people: '<circle cx="9" cy="8" r="3.2"/><path d="M3 20c.6-3.6 3-5.6 6-5.6s5.4 2 6 5.6"/><circle cx="17" cy="9" r="2.4"/><path d="M16.2 14.2c2.6.1 4.3 1.9 4.8 5"/>',
    care: '<path d="M12 20s-7.5-4.6-7.5-10.1A4.2 4.2 0 0 1 12 7.4a4.2 4.2 0 0 1 7.5 2.5C19.5 15.4 12 20 12 20z"/>',
    newcomer: '<path d="M12 20v-8"/><path d="M12 12c0-4 3-6.5 7-6.5 0 4-3 6.5-7 6.5zM12 14.5c0-3-2.4-5-5.5-5 0 3 2.4 5 5.5 5z"/>',
    message: '<path d="M4 5.5h16v10H9l-4.5 4v-4H4z"/><path d="M8 9.5h8M8 12.5h5"/>',
    word: '<path d="M4 5.5C6.5 4.3 9.3 4.3 12 6c2.7-1.7 5.5-1.7 8-.5V19c-2.5-1.2-5.3-1.2-8 .5-2.7-1.7-5.5-1.7-8-.5z"/><path d="M12 6v13.5"/>',
    settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>'
  };
  const svg = k => `<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[k] || ''}</svg>`;

  // ── 글자·화면 크기 ──
  const zoomPref = () => String(LS.get('sd.zoom', 'auto'));
  function autoZoom() {
    if (document.body.classList.contains('mobile')) return 1;
    const w = (window.screen && screen.width) || 1440;     // 맥에서 '처럼 보이기' 해상도 기준
    if (w >= 3400) return 1.5;       // 4K를 3840×2160 그대로
    if (w >= 2800) return 1.3;       // 3008·3200 등
    if (w >= 2300) return 1.15;      // 2560×1440 처럼 보이기
    return 1;                        // 맥북·1920 이하
  }
  const zoom = () => { const p = zoomPref(); return p === 'auto' ? autoZoom() : (+p || 1); };
  let applied = null;
  function applyZoom() {
    const z = document.body.classList.contains('mobile') ? 1 : zoom();
    if (z === applied) return; applied = z;
    if (window.sd && sd.setZoom) sd.setZoom(z);
    setTimeout(applySide, 30);
  }
  function setZoomPref(v) { LS.set('sd.zoom', v); applied = null; applyZoom(); }
  const STEPS = [0.8, 0.9, 1, 1.1, 1.25, 1.4, 1.6, 1.8];
  function stepZoom(d) {
    const z = zoom(); let i = STEPS.findIndex(x => x >= z - 0.001); if (i < 0) i = STEPS.length - 1;
    const n = STEPS[Math.min(STEPS.length - 1, Math.max(0, (STEPS[i] > z + 0.001 && d > 0 ? i - 1 : i) + d))];
    setZoomPref(String(n)); if (window.toast) toast(`화면 크기 ${Math.round(n * 100)}%`);
  }

  // ── 왼쪽 메뉴 ──
  const side = () => LS.get('sd.side', { w: SIDE_DEF, rail: false });
  function applySide() {
    const s = side(), b = document.body;
    b.style.setProperty('--side-w', Math.min(SIDE_MAX, Math.max(SIDE_MIN, s.w || SIDE_DEF)) + 'px');
    const auto = window.innerWidth < RAIL_AT && !s.forceOpen;
    b.classList.toggle('rail', !b.classList.contains('mobile') && (!!s.rail || auto));
  }
  function setSide(p) { LS.set('sd.side', Object.assign(side(), p)); applySide(); }
  function toggleRail() {
    const isRail = document.body.classList.contains('rail');
    if (window.innerWidth < RAIL_AT) setSide({ rail: false, forceOpen: isRail });
    else setSide({ rail: !isRail, forceOpen: false });
  }
  function resetSide() { setSide({ w: SIDE_DEF, rail: false, forceOpen: false }); }

  function mount() {
    const aside = document.querySelector('aside.side'); if (!aside) return;
    // 메뉴 아이콘
    aside.querySelectorAll('nav button[data-tab]').forEach(b => {
      if (!b.querySelector('.ni')) b.insertAdjacentHTML('afterbegin', `<i class="ni">${svg(b.dataset.tab)}</i>`);
      b.title = b.querySelector('span') ? b.querySelector('span').textContent : '';
    });
    // 접기 단추
    const brand = aside.querySelector('.brand');
    if (brand && !brand.querySelector('.rail-btn')) {
      brand.insertAdjacentHTML('beforeend', '<button class="rail-btn ghost" title="왼쪽 메뉴 접기·펴기 (⌘\\)" aria-label="왼쪽 메뉴 접기"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><rect x="3.5" y="4.5" width="17" height="15" rx="2.5"/><path d="M9.5 4.5v15"/></svg></button>');
      brand.querySelector('.rail-btn').onclick = toggleRail;
    }
    // (3.7) 로고·이름을 누르면 오늘 화면으로
    if (brand && !brand.dataset.home) {
      brand.dataset.home = '1';
      ['.brand-logo', '.brand-name', '.brand-sub'].forEach(sel => { const el = brand.querySelector(sel); if (el) { el.style.cursor = 'pointer'; el.title = '오늘 화면으로'; } });
      brand.addEventListener('click', e => { if (e.target.closest('.rail-btn')) return; if (e.target.closest('.brand-logo, .brand-name, .brand-sub, .brand > div')) { if (typeof go === 'function') go('today'); } });
    }
    const qb = document.getElementById('quickBtn');
    if (qb && !qb.querySelector('.ni')) qb.insertAdjacentHTML('afterbegin', '<i class="ni qplus">+</i>');
    // 폭 조절 손잡이
    if (!aside.querySelector('.side-rs')) {
      const h = document.createElement('div'); h.className = 'side-rs'; h.title = '끌어서 폭 조절 · 두 번 눌러 처음대로';
      aside.appendChild(h);
      h.addEventListener('pointerdown', e => {
        e.preventDefault(); h.setPointerCapture(e.pointerId); document.body.classList.add('resizing');
        const move = ev => {
          const x = ev.clientX;
          if (x < 120) { if (!document.body.classList.contains('rail')) setSide({ rail: true }); return; }
          setSide({ rail: false, forceOpen: window.innerWidth < RAIL_AT, w: Math.round(Math.min(SIDE_MAX, Math.max(SIDE_MIN, x))) });
        };
        const up = () => { h.removeEventListener('pointermove', move); h.removeEventListener('pointerup', up); document.body.classList.remove('resizing'); };
        h.addEventListener('pointermove', move); h.addEventListener('pointerup', up);
      });
      h.addEventListener('dblclick', resetSide);
    }
    applySide(); applyZoom();
    let rt; window.addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(applySide, 80); });
    if (window.sd && sd.on) sd.on('layout', cmd => { if (cmd === 'rail') toggleRail(); if (cmd === 'zoom+') stepZoom(1); if (cmd === 'zoom-') stepZoom(-1); if (cmd === 'zoom0') { setZoomPref('auto'); if (window.toast) toast('화면 크기 자동'); } });
    // 웹: 브라우저에서도 ⌘+/⌘-가 아닌 앱 설정을 쓰도록 (아이폰 제외)
  }
  return { mount, zoom, zoomPref, setZoomPref, stepZoom, applySide, applyZoom, toggleRail, resetSide, svg };
})();

// Shepherd's Desk 3.2 — 돌봄 화면 (돌봄 알림판·심방 보드 통합) + 공용 조각 (문자 창 · 연락 기록 · 성도 카드 돌봄 칸)
const careUi = { day: 'all', odLimit: 8, elLimit: 8 };
const CC = () => Care.settings(S.settings);
const gName = () => CC().groupName || '사랑방';
const TODAY = () => ymd(new Date());
const phoneOf = p => String(p && (p.phone || p.tel) || '').trim();
const md = d => { const x = parseLocal(d); return x ? `${x.getMonth() + 1}.${x.getDate()} ${DAYS[x.getDay()]}` : ''; };
const dotD = s => s ? s.replace(/-/g, '.') : '';
const agoLabel = n => n == null ? '기록 없음' : n === 0 ? '오늘' : n < 31 ? `${n}일 전` : n < 365 ? `${Math.round(n / 30)}개월 전` : `${Math.floor(n / 365)}년${Math.round((n % 365) / 30) ? ' ' + Math.round((n % 365) / 30) + '개월' : ''} 전`;
const careSave = p => act('care.save', p);
const ICO = {
  phone: '<path d="M5 4h3.5l1.7 4.3-2.2 1.4a11 11 0 0 0 6.3 6.3l1.4-2.2L20 15.5V19a1.5 1.5 0 0 1-1.6 1.5A16.5 16.5 0 0 1 3.5 5.6 1.5 1.5 0 0 1 5 4z"/>',
  msg: '<path d="M4 5.5h16v10H9l-4.5 4v-4H4z"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>', pen: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13.5 6.5l4 4"/>', plus: '<path d="M12 5v14M5 12h14"/>',
  cal: '<rect x="3.5" y="5" width="17" height="15" rx="2"/><path d="M3.5 9.5h17M8 3v4M16 3v4"/>', copy: '<rect x="8" y="8" width="11" height="11" rx="2"/><path d="M5 15V6a1 1 0 0 1 1-1h9"/>', x: '<path d="M6 6l12 12M18 6L6 18"/>', send: '<path d="M4 12l16-8-6 16-2.5-6.5z"/>'
};
const ico = (n, s = 17, w = 1.9) => `<svg class="ico" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round">${ICO[n] || ''}</svg>`;
const AVC = ['#e7eee9', '#efe9df', '#e6ecf2', '#f1e8ec', '#ebe8f2', '#eeeee8'];
function avatar(name, cls) { let h = 0; for (const ch of name || '') h = (h * 31 + ch.charCodeAt(0)) >>> 0; return `<span class="av ${cls || ''}" style="${cls ? '' : 'background:' + AVC[h % AVC.length]}">${esc((name || '?').slice(0, 1))}</span>`; }
function typeCls(t) { t = String(t || ''); if (/^장례|기일|별세/.test(t)) return 't-장례'; if (/입원|문안|퇴원/.test(t)) return 't-문안'; if (/^결혼$|임직|세례|입학|군입대/.test(t)) return 't-결혼'; if (/^이사/.test(t)) return 't-이사'; if (/^개업|기념일/.test(t)) return 't-개업'; if (t === '결혼기념일') return 't-결혼'; if (t === '생일') return 't-생일'; if (t === '출산') return 't-출산'; return 't-기타'; }
function tagHtml(t) { return `<span class="tg ${/환우|유족/.test(t) ? 'red' : t === '새가족' ? 'green' : /어르신/.test(t) ? 'soft' : ''}">${esc(t)}</span>`; }
function dateChip(dday, date) { return dday < 0 ? `<span class="dchip late">${-dday}일 지남</span>` : dday === 0 ? '<span class="dchip today">오늘</span>' : dday === 1 ? '<span class="dchip">내일</span>' : `<span class="dchip">${md(date)}</span>`; }
const pMeta = p => { const m = Care.meta(p, TODAY()); return m ? `<span class="pm">${esc(m)}</span>` : ''; };
const pName = p => `${esc(p.name || '')}${p.title ? ` <span class="faint">${esc(p.title)}</span>` : ''}${pMeta(p)}`;
const telA = p => phoneOf(p) ? `<a class="ib" href="tel:${esc(phoneOf(p).replace(/[^\d+]/g, ''))}" data-ext="1" title="전화">${ico('phone')}</a>` : '';
const msgB = (pid, ev) => `<button class="ib" data-msg="${pid}" data-ev="${esc(ev || '')}" title="문자">${ico('msg')}</button>`;

// ── 돌봄 (오늘의 돌봄) ──
const CARE_CATS = [
  { id: 'birth', name: '생일', types: ['생일'], cls: 't-생일' },
  { id: 'anniv', name: '기념일 · 축하', types: ['결혼기념일', '결혼', '개업', '개업 기념', '기념일', '기타', '출산', '입학·졸업', '임직', '세례', '군입대'], cls: 't-결혼' },
  { id: 'comfort', name: '위로 · 문안', types: ['장례', '장례 후 위로', '기일', '문안', '입원·수술', '퇴원'], cls: 't-문안' },
  { id: 'visit', name: '심방', types: ['이사', '이사 후 심방'], cls: 't-이사' }
];
const catOf = t => CARE_CATS.find(c => c.types.includes(t)) || CARE_CATS[1];
function itemMeta(it) {
  const parts = [];
  if (it.type === '생일' && it.p.birth) { parts.push(it.lunar ? `음력 ${+it.p.birth.slice(5, 7)}.${+it.p.birth.slice(8)} (${it.p.birth.slice(0, 4)})` : dotD(it.p.birth) + '생'); if (it.detail) parts.push(it.detail); }
  else if (it.type === '결혼기념일') { parts.push(dotD(it.p.wedding) + ' 결혼'); parts.push(it.detail); }
  else { parts.push(`<b class="k ${typeCls(it.type)}">${esc(it.type)}</b>`); if (it.detail) parts.push(esc(it.detail)); }
  if (it.p.group) parts.push(esc(it.p.group));
  return parts.join(' · ');
}
function itemRow(it) {
  const p = it.p, ev = Care.ITEM_EVENT[it.type] || '';
  const badges = (it.milestone ? `<span class="tg gold">${esc(it.milestone)}</span>` : '') + (it.tags.includes('고령 어르신') ? tagHtml('고령 어르신') : it.tags.includes('어르신') ? tagHtml('어르신') : '');
  return `<div class="li ${it.done ? 'done' : ''}">${avatar(p.name, typeCls(it.type))}
    <div class="li-main" data-card="${p.id || ''}"><div class="li-title">${pName(p)} ${badges}</div><div class="li-meta">${itemMeta(it)}</div></div>
    ${dateChip(it.dday, it.date)}
    <div class="li-acts">${!it.done ? telA(p) + (p.id ? msgB(p.id, ev) : '') : ''}<button class="ib check ${it.done ? 'on' : ''}" data-done="${esc(it.key)}" data-pid="${p.id || ''}" data-type="${esc(it.type)}" data-name="${esc(p.name || '')}" title="${it.done ? '되돌리기' : '챙겼어요'}">${ico('check', 15, 2.6)}</button></div></div>`;
}
function dayStrip(b) {
  const c = CC(), days = [];
  for (let k = 0; k <= Math.min(c.previewDays, 13); k++) days.push(ymd(addDays(new Date(), k)));
  const open = b.items.filter(i => !i.done), missed = open.filter(i => i.dday < 0).length;
  const pill = (v, top, big, n, cls) => `<button class="cday ${careUi.day === v ? 'on' : ''} ${cls || ''}" data-day="${v}"><span>${top}</span><b>${big}</b><i>${n || ''}</i></button>`;
  return `<div class="cdays">${pill('all', '이번 주', '전체', open.length)}${missed ? pill('missed', '놓친 것', '!', missed, 'red') : ''}${days.map((d, k) => { const x = parseLocal(d), n = open.filter(i => i.date === d).length;
    return pill(d, k === 0 ? '오늘' : k === 1 ? '내일' : DAYS[x.getDay()], k === 0 ? `${x.getMonth() + 1}.${x.getDate()}` : x.getDate(), n, (x.getDay() === 0 ? 'sun' : '') + (k === 0 ? ' tdy' : '')); }).join('')}</div>`;
}
function catsHtml(b) {
  const list = careUi.day === 'all' ? b.items : careUi.day === 'missed' ? b.items.filter(i => i.dday < 0) : b.items.filter(i => i.date === careUi.day);
  if (!list.length) return `<div class="list"><div class="empty">${careUi.day === 'all' ? '이번 주에 챙길 날이 없습니다.' : '이 날은 챙길 일이 없습니다.'}</div></div>`;
  return CARE_CATS.map(c => {
    const g = list.filter(i => catOf(i.type) === c); if (!g.length) return '';
    const open = g.filter(i => !i.done).length, word = c.id === 'birth' ? '생일' : '';
    const bk = [['past', word ? '지난 ' + word : '지난 날', g.filter(i => i.dday < 0)], ['today', word ? '오늘 ' + word : '오늘', g.filter(i => i.dday === 0)], ['soon', word ? '다가오는 ' + word : '다가오는 날', g.filter(i => i.dday > 0)]].filter(x => x[2].length);
    const body = (bk.length > 1 || careUi.day === 'all') ? bk.map(([k, l, xs]) => { xs.sort((a, b) => (a.done - b.done) || (a.dday - b.dday)); const left = xs.filter(i => !i.done).length;
      return `<div class="cap bk-${k}">${l} <span>${left}${xs.length > left ? ' / ' + xs.length : ''}</span></div>${xs.map(itemRow).join('')}`; }).join('') : g.map(itemRow).join('');
    return `<div class="sec"><div class="sec-h"><h2><span class="cdot ${c.cls}"></span>${c.name} <span class="cnt">${open}${g.length > open ? ' / ' + g.length : ''}</span></h2></div><div class="list">${body}</div></div>`;
  }).join('');
}
function sec(t, meta, body) { return `<div class="sec"><div class="sec-h"><h2>${t}</h2><span class="meta">${meta || ''}</span></div>${body}</div>`; }
function renderCare() {
  if(window.PastoralUI)return PastoralUI.renderCarePage();
  const today = TODAY(), b = Care.board(S, today), c = CC(), k = b.counts;
  if (!S.people.length) {
    view.innerHTML = `<div class="page-head"><div><h1>돌봄</h1></div></div><div class="hero"><h3>명단을 먼저 올려 주세요</h3><p>교회 시스템에서 내려받은 명단 엑셀(또는 CSV)을 올리면 생일·기념일·심방 알림이 바로 만들어집니다.</p><button class="primary" id="cImp">명단 가져오기</button></div>`;
    $('#cImp').onclick = importPeople; return;
  }
  const el = b.elders.list.filter(x => !x.done), odAll = b.overdue.list.filter(h => !careUi.odGroup || h.group === careUi.odGroup), od = odAll, nfLate = b.newcomers.filter(r => r.status === '진행' && r.late);
  const right =
    (b.tagged.length ? sec(`<span class="cdot t-문안"></span>상황태그 안부 <span class="cnt">${b.tagged.length}</span>`, '환우·유족 등 정한 날마다', `<div class="list">${b.tagged.map(x => `<div class="li">${avatar(x.p.name)}<div class="li-main" data-card="${x.p.id}"><div class="li-title">${pName(x.p)} ${x.tag.split('·').map(tagHtml).join('')}</div><div class="li-meta">마지막 연락 ${agoLabel(x.days)} · ${x.need}일마다${x.p.group ? ' · ' + esc(x.p.group) : ''}</div></div>
      <div class="li-acts">${telA(x.p)}${msgB(x.p.id, Care.TAG_EVENT[x.tag.split('·')[0]] || '오랜만의 안부')}<button class="ib check" data-contact="${x.p.id}" data-why="${esc(x.tag)} 안부" data-ev="${esc(Care.TAG_EVENT[x.tag.split('·')[0]] || '오랜만의 안부')}" title="연락했어요">${ico('check', 15, 2.6)}</button></div></div>`).join('')}</div>`) : '') +
    (b.elders.cycle ? sec(`<span class="cdot t-가정"></span>어르신 안부 <span class="cnt">${el.length}</span>`, `만 ${b.elders.min}세 이상 · ${b.elders.cycle}일 넘게 연락 못 한 분`, `<div class="list">${el.length ? el.slice(0, careUi.elLimit).map(x => `<div class="li">${avatar(x.p.name)}<div class="li-main" data-card="${x.p.id}"><div class="li-title">${pName(x.p)}</div><div class="li-meta">${x.last ? `마지막 ${esc(x.last.kind)} ${dotD(x.last.date)} · <span class="warn">${x.days}일 전</span>` : '연락 기록 없음'}${x.p.group ? ' · ' + esc(x.p.group) : ''}</div></div>
      <div class="li-acts">${telA(x.p)}${msgB(x.p.id, '어르신 안부')}<button class="ib check" data-elder="${x.p.id}" title="연락했어요">${ico('check', 15, 2.6)}</button></div></div>`).join('') + (el.length > careUi.elLimit ? `<button class="morebtn" data-more="el">${el.length - careUi.elLimit}분 더 보기</button>` : '') : '<div class="empty">모든 고령 어르신께 최근 연락드렸습니다.</div>'}</div>`) : '') +
    (nfLate.length ? sec(`<span class="cdot t-이사"></span>새가족 · 늦어지는 단계 <span class="cnt">${nfLate.length}</span>`, '<a href="#" data-go="newcomer">모두 보기</a>', `<div class="list">${nfLate.slice(0, 5).map(r => { const s = r.stages.filter(x => x.state === 'late');
      return `<div class="li">${avatar(r.p.name)}<div class="li-main" data-go="newcomer"><div class="li-title">${pName(r.p)} <span class="faint" style="font-size:12px">${r.weeks}주째</span></div><div class="li-meta"><span class="warn">${s.map(x => esc(x.name)).join(', ')}</span></div></div><div class="li-acts">${telA(r.p)}${msgB(r.p.id, (s[0] || {}).tpl)}</div></div>`; }).join('')}</div>`) : '') +
    (b.overdue.cycle ? sec(`<span class="cdot t-가정"></span>오래 못 뵌 가정 <span class="cnt">${odAll.length}</span>`, `<select id="odG" class="mini"><option value="">${esc(gName())} 전체</option>${[...new Set(b.overdue.list.map(h => h.group).filter(Boolean))].sort((a, b2) => a.localeCompare(b2, 'ko', { numeric: true })).map(g => `<option ${g === careUi.odGroup ? 'selected' : ''}>${esc(g)}</option>`).join('')}</select> ${b.overdue.cycle}일 이상`, `<div class="list">${od.length ? od.slice(0, careUi.odLimit).map(h => `<div class="li">${avatar(h.headName)}<div class="li-main" data-card="${h.head.id}"><div class="li-title">${esc(h.headName)} <span class="faint">${esc(Care.titleOf(h.head, c))} 가정 · ${h.members.length}명</span></div><div class="li-meta">${h.last ? `마지막 ${esc(h.last.kind)} ${dotD(h.last.date)} · ${h.days}일 전` : '심방 기록 없음'}${h.group ? ' · ' + esc(h.group) : ''}</div></div>
      <div class="li-acts">${h.phone ? `<a class="ib" href="tel:${esc(h.phone.replace(/[^\d+]/g, ''))}" data-ext="1">${ico('phone')}</a>` : ''}${msgB(h.head.id, '오랜만의 안부')}<button class="ib" data-plan="${h.head.id}" title="심방 일정 잡기">${ico('cal')}</button><button class="ib check" data-contact="${h.head.id}" data-why="가정 심방" data-ev="오랜만의 안부" title="심방·통화했어요">${ico('check', 15, 2.6)}</button></div></div>`).join('') + (od.length > careUi.odLimit ? `<button class="morebtn" data-more="od">${od.length - careUi.odLimit}가정 더 보기</button>` : '') : '<div class="empty">모든 가정을 최근에 뵈었습니다.</div>'}</div>`) : '');
  view.innerHTML = `
    <div class="page-head"><div><div class="eyebrow">${esc([c.church, c.dept].filter(Boolean).join(' ') || '오늘의 돌봄')}</div><h1>${(() => { const d = new Date(); return `${d.getMonth() + 1}월 ${d.getDate()}일 ${DAYS[d.getDay()]}요일`; })()}</h1></div>
      <div class="row"><button id="evAdd">${ico('plus', 15, 2.2)} 기념일·경조사</button><button class="primary" data-go="message">${ico('send', 15)} 문자 만들기</button></div></div>
    <div class="tiles"><button class="tile" data-day="${today}"><b>${k.todayItems}</b><span>오늘 챙길 일</span></button><button class="tile ${k.missed ? 'alert' : ''}" data-day="missed"><b>${k.missed}</b><span>놓친 것</span></button>
      <button class="tile" data-scroll="el"><b>${k.elders}</b><span>어르신 안부</span></button><button class="tile" data-go="newcomer"><b>${k.newcomers}</b><span>새가족 정착 중${k.stalled ? ` · <em class="warn">늦어짐 ${k.stalled}</em>` : ''}</span></button></div>
    ${dayStrip(b)}
    <div class="cols"><div><div class="headline">${careUi.day === 'all' ? `이번 주 · ${md(today)} – ${md(ymd(addDays(new Date(), c.previewDays)))}` : careUi.day === 'missed' ? '놓친 것' : (careUi.day === today ? '오늘 · ' : '') + md(careUi.day)}</div>${catsHtml(b)}</div><div id="careRight">${right}</div></div>`;
  bindCare(view);
  $$('[data-day]').forEach(x => x.onclick = () => { careUi.day = x.dataset.day; render(true); });
  $$('[data-more]').forEach(x => x.onclick = () => { if (x.dataset.more === 'od') careUi.odLimit += 20; else careUi.elLimit += 20; render(); });
  $$('[data-scroll]').forEach(x => x.onclick = () => { const r = $('#careRight'); if (r) r.scrollIntoView({ behavior: 'smooth' }); });
  $('#evAdd').onclick = () => careEventModal();
  const og = $('#odG'); if (og) og.onchange = () => { careUi.odGroup = og.value; careUi.odLimit = 8; render(true); };
  $$('[data-plan]').forEach(x => x.onclick = e => { e.stopPropagation(); const p = S.people.find(q => q.id === x.dataset.plan); const d = ymd(addDays(new Date(), 1));
    eventEditor(null, { title: `${p.name} ${Care.titleOf(p, CC())} 가정 심방`, category: '심방', personId: p.id, start: `${d}T14:00` }); });
}
function bindCare(box) {
  $$('[data-go]', box).forEach(x => x.onclick = e => { e.preventDefault(); go(x.dataset.go); });
  $$('[data-card]', box).forEach(x => x.onclick = () => { if (x.dataset.card) go('people:' + x.dataset.card); });
  $$('[data-msg]', box).forEach(x => x.onclick = e => { e.stopPropagation(); goMsg(x.dataset.msg, x.dataset.ev); });
  $$('[data-contact]', box).forEach(x => x.onclick = e => { e.stopPropagation(); recordModal({ pid: x.dataset.contact, why: x.dataset.why || '연락', ev: x.dataset.ev }); });
  $$('[data-elder]', box).forEach(x => x.onclick = e => { e.stopPropagation(); recordModal({ pid: x.dataset.elder, why: '어르신 안부', ev: '어르신 안부', doneKey: `어르신|${x.dataset.elder}|${TODAY()}` }); });
  $$('[data-done]', box).forEach(x => x.onclick = e => {
    e.stopPropagation();
    if (x.classList.contains('on')) return act('care.undo', { key: x.dataset.done }).then(() => toast('챙김 표시를 지웠습니다'));
    recordModal({ pid: x.dataset.pid, why: x.dataset.type, ev: Care.ITEM_EVENT[x.dataset.type], doneKey: x.dataset.done, name: x.dataset.name });
  });
  $$('[data-togroup]', box).forEach(x => x.onclick = e => { e.stopPropagation(); toGroupModal(x.dataset.togroup); });
  bindExtLinks(box);
}

// ── 4.1.11: 새가족을 사랑방으로 보내기 — 사랑방·사랑방장 이름으로 찾아 고르고, 정착 처리와 두 문자까지 ──
const leaderWords = () => String(CC().leaderRole || '사랑방장').split(/[,·\/]/).map(x => x.trim()).filter(Boolean);
const isLeader = p => { const w = leaderWords(), r = String(p.role || ''); return !!r && w.some(x => r.includes(x)); };
function groupList() {
  const m = new Map();
  for (const p of S.people) { if (p.hidden || !p.group) continue; const g = m.get(p.group) || { name: p.group, n: 0, leaders: [] }; g.n++; if (isLeader(p)) g.leaders.push(p); m.set(p.group, g); }
  return [...m.values()].sort((a, b) => a.name.localeCompare(b.name, 'ko', { numeric: true }));
}
const leaderLabel = g => g.leaders.length ? g.leaders.map(l => `${l.name} ${l.title || ''}`.trim()).join(', ') : `${leaderWords()[0]} 미지정`;
function toGroupModal(pid) {
  const p = S.people.find(x => x.id === pid); if (!p) return;
  const all = groupList(), G = gName();
  let q = '', pick = null;
  modal(`<h3>${esc(p.name)} ${esc(p.title || '')}님을 어느 ${esc(G)}으로 보낼까요?</h3>
    <input type="search" id="tgQ" class="full-width" placeholder="${esc(G)} 또는 ${esc(leaderWords()[0])} 이름 (일부만 적어도 됩니다)">
    <div class="tg-list" id="tgList"></div>
    <div class="tg-pick" id="tgPick"></div>
    <div class="btns"><button id="tgCancel">취소</button><button class="primary" id="tgOk" disabled>${esc(G)}으로 보내기</button></div>`);
  $('#modal .box').classList.add('tgbox');
  const norm = x => String(x || '').replace(/\s/g, '').toLowerCase();
  const draw = () => {
    const k = norm(q), rows = k ? all.filter(g => norm(g.name).includes(k) || g.leaders.some(l => norm(l.name).includes(k))) : all;
    $('#tgList').innerHTML = rows.length ? rows.map(g => `<button class="tg-row ${pick && pick.name === g.name ? 'on' : ''}" data-g="${esc(g.name)}"><b>${esc(g.name)}</b><span>${esc(leaderLabel(g))}</span><em>${g.n}명</em></button>`).join('') : `<div class="empty">찾는 ${esc(G)}이 없습니다. 새 이름으로 보내려면 그대로 적고 Enter를 누르세요.</div>`;
    $$('#tgList [data-g]').forEach(b => b.onclick = () => { pick = all.find(g => g.name === b.dataset.g); draw(); });
    const L = pick && pick.leaders[0];
    $('#tgPick').innerHTML = pick ? `고른 ${esc(G)}: <b>${esc(pick.name)}</b> · ${esc(leaderLabel(pick))}${L && phoneOf(L) ? ' · ' + esc(phoneOf(L)) : ''}` : '';
    $('#tgOk').disabled = !pick;
  };
  $('#tgQ').oninput = e => { q = e.target.value; draw(); };
  $('#tgQ').onkeydown = e => { if (e.key === 'Enter' && q.trim() && !pick) { pick = { name: q.trim(), n: 0, leaders: [] }; draw(); } };
  $('#tgCancel').onclick = closeModal;
  $('#tgOk').onclick = async () => {
    if (!pick) return; $('#tgOk').disabled = true;
    const today = TODAY(), g = pick, L = g.leaders;
    await act('person.update', { id: pid, group: g.name });
    const row = p.nc ? Care.stageRow(S, S.people.find(x => x.id === pid), today) : null;
    const st = row && (row.stages.find(x => x.tpl === '소그룹 연결') || row.stages.find(x => x.key === 'group'));
    if (st && !st.done) await act('nc.stage', { id: pid, key: st.key, done: true });
    if (p.nc) await act('nc.status', { id: pid, status: '정착' });
    await act('contact.add', { personId: pid, kind: '기타', date: today, note: `${g.name} 연결${L.length ? ' (' + leaderWords()[0] + ' ' + L.map(l => l.name).join(', ') + ')' : ''}` });
    closeModal(); toast(`${p.name}님을 ${g.name}으로 보내고 정착으로 바꿨습니다`);
    toGroupMessages(pid, g);
  };
  draw(); setTimeout(() => $('#tgQ').focus(), 50);
}
function toGroupMessages(pid, g) {
  const p = S.people.find(x => x.id === pid); if (!p) return;
  const today = TODAY(), c = CC();
  const r = (Care.recipients(S, today, { event: '소그룹 연결', mode: 'person', all: true, verse: { mode: 'none' }, edits: {}, vper: {} }) || []).find(x => x.p.id === pid);
  const L = g.leaders || [], nc = p.nc || {};
  const sig = c.signature || ([c.church, c.dept, c.minister].filter(Boolean).length ? [c.church, c.dept, c.minister].filter(Boolean).join(' ') + ' 드림' : '');
  const intro = L.map(l => {
    const info = [`등록 ${nc.start || ''}`.trim(), nc.leader ? '인도 ' + nc.leader : '', phoneOf(p) ? '연락처 ' + phoneOf(p) : '', nc.memo || p.memo || ''].filter(x => x && x !== '등록').join(' · ');
    return { l, key: Care.sentKey('새가족 소개', l.id, today) + '|' + pid, text: `${l.name} ${Care.titleOf ? Care.titleOf(l, c) : (l.title || '')}님, ${p.name} ${p.title || c.basicTitle || '성도'}님이 우리 ${g.name}에 함께하시게 되었습니다.${info ? '\n' + info : ''}\n따뜻하게 맞아 주시고, 이번 주에 먼저 인사 전해 주시면 감사하겠습니다.${sig ? '\n- ' + sig : ''}` };
  });
  const card = (who, ph, key, personId, ev, name, text, i) => `<div class="tg-msg"><div class="row"><b>${esc(who)}</b><span class="faint grow">${esc(ph || '연락처 없음')}</span></div>
    <textarea class="msg-text" data-tgt="${i}" rows="4">${esc(text)}</textarea>
    <div class="row" style="gap:6px;justify-content:flex-end"><button class="small" data-tgc="${i}">${ico('copy', 13)} 복사</button>${ph ? `<a class="btnlike" data-ext="1" data-tga="${i}" data-sent="${esc(key)}" data-pid="${esc(personId)}" data-ev="${esc(ev)}" data-name="${esc(name)}" data-text="${esc(text)}" href="${esc(smsHref(ph, text))}" target="_top">${ico('msg', 13)} 메시지 앱</a>` : ''}</div></div>`;
  const items = [];
  if (r) items.push(['새가족 · ' + p.name, phoneOf(p), r.key, pid, '소그룹 연결', p.name, r.text]);
  for (const x of intro) items.push([`${leaderWords()[0]} · ${x.l.name}`, phoneOf(x.l), x.key, x.l.id, '새가족 소개', x.l.name, x.text]);
  if (!items.length) return;
  modal(`<h3>${esc(g.name)} 연결 문자</h3><p class="muted">새가족에게 연결 소식을, ${esc(leaderWords()[0])}에게 소개를 보냅니다. 문구는 고쳐서 보낼 수 있습니다.</p>${L.length ? '' : `<p class="warn">이 ${esc(gName())}의 ${esc(leaderWords()[0])}을 찾지 못했습니다. 성도 정보의 그룹직책을 확인해 주세요.</p>`}
    ${items.map((it, i) => card(...it, i)).join('')}<div class="btns"><button class="primary" id="tgDone">닫기</button></div>`);
  $('#modal .box').classList.add('tgbox');
  $$('#modal [data-tgt]').forEach(t => t.oninput = () => { const i = +t.dataset.tgt, a = $(`#modal [data-tga="${i}"]`); items[i][6] = t.value; if (a) { a.dataset.text = t.value; a.href = smsHref(items[i][1], t.value); } });
  $$('#modal [data-tgc]').forEach(b => b.onclick = async () => { if (await copyText(items[+b.dataset.tgc][6])) toast('복사했습니다'); });
  $('#tgDone').onclick = closeModal; bindExtLinks($('#modal'));
}
// 챙긴 것 기록하기 (✓) — 전화·문자·심방·기타 + 메모 · 심방을 고르면 심방 기록에도 남김
const VISIT_TYPE = { '생일': '생일', '장례': '장례', '장례 후 위로': '장례', '기일': '장례', '문안': '환우', '입원·수술': '환우', '퇴원': '환우', '이사': '이사', '이사 후 심방': '이사', '개업': '개업', '개업 기념': '개업', '출산': '출산', '새가족': '새가족', '어르신 안부': '어르신' };
function recordModal(o) {
  const p = S.people.find(x => x.id === o.pid), c = CC(), today = TODAY();
  const name = p ? p.name : (o.name || ''), ag = p ? Care.age(p, today) : null;
  let kind = o.kind || '전화';
  modal(`<div class="rec-h"><div><h3>${esc(name)} <span class="faint" style="font-weight:500;font-size:14px">${esc(p ? Care.titleOf(p, c) : '')}</span></h3><div class="faint" style="font-size:13px;font-weight:600">${esc(o.why || '연락')}${ag != null ? ' · 만 ' + ag + '세' : ''}${p && p.group ? ' · ' + esc(p.group) : ''}</div></div><button class="ib" id="mX">${ico('x', 18)}</button></div>
    <div class="seg wide big" id="rcK">${['전화', '문자', '심방', '기타'].map(k => `<button class="${k === kind ? 'on' : ''}" data-k="${k}">${k}</button>`).join('')}</div>
    <div id="rcMsg"></div>
    <div class="flabel">메모 <em>선택</em></div><textarea id="rcN" rows="3" placeholder="나눈 이야기, 기도제목 등" style="width:100%"></textarea>
    <div class="row" style="margin-top:8px"><span class="faint" style="font-size:12.5px">날짜</span><input type="date" id="rcD" value="${today}"><span class="grow"></span></div>
    <button class="primary block big" id="mOk" style="margin-top:14px">기록하기</button>`);
  $('#modal .box').classList.add('rec');
  const drawMsg = () => { $('#rcMsg').innerHTML = kind === '문자' && p ? `<div class="rec-msg"><span>${(S.msgSent || {})[Care.sentKey(o.ev || '오랜만의 안부', p.id, today)] ? '✓ 올해 이 문자를 보냈습니다' : '아직 문자를 보내지 않으셨다면'}</span><button class="small" id="rcSend">${ico('msg', 14)} ${esc(o.ev || '안부')} 문자 쓰기</button></div>` : kind === '심방' ? '<div class="hint">성도 카드의 심방 기록에도 함께 남습니다 (심방 보고서에 들어갑니다).</div>' : '';
    const b = $('#rcSend'); if (b) b.onclick = () => { closeModal(); composeModal(p.id, o.ev, () => recordModal(Object.assign({}, o, { kind: '문자' }))); }; };
  $$('#rcK [data-k]').forEach(b => b.onclick = () => { kind = b.dataset.k; $$('#rcK [data-k]').forEach(x => x.classList.toggle('on', x === b)); drawMsg(); });
  drawMsg();
  $('#mX').onclick = closeModal;
  $('#mOk').onclick = async () => {
    const memo = $('#rcN').value.trim(), date = $('#rcD').value || today;
    if (kind === '심방' && p) await act('visit.add', { personId: p.id, date, type: VISIT_TYPE[o.why] || '기타', content: memo || `${o.why || ''} 심방`, followup: false });
    else if (p) await act('contact.add', { personId: p.id, kind, date, note: [o.why, memo].filter(Boolean).join(' · ') });
    if (o.doneKey) await act('care.done', { key: o.doneKey });
    closeModal(); toast(`${name} · ${kind} 기록했습니다`); if (o.after) o.after();
  };
}
const contactModal = (pid, after) => recordModal({ pid, after });
const EV_KINDS = ['별세', '입원·수술', '퇴원', '이사', '개업', '출산', '결혼', '입학·졸업', '군입대', '임직', '세례', '기타'];
const EV_TAG = { '별세': '유족', '입원·수술': '환우', '출산': '출산', '이사': '이사', '군입대': '군복무' };
function careEventModal(pid) {
  const opts = [...S.people].sort((a, b) => a.name.localeCompare(b.name, 'ko')).map(p => `<option value="${p.id}" ${p.id === pid ? 'selected' : ''}>${esc(p.name)} ${esc(p.title || '')}${p.group ? ' · ' + esc(p.group) : ''}</option>`).join('');
  const c = CC();
  modal(`<h3>기념일·경조사 추가</h3><p class="muted" style="margin-top:-6px">날짜를 넣으면 그날부터 정한 날에 '오늘의 돌봄'에 뜹니다 — 장례 후 ${c.followDeath.join('·')}일, 입원·수술 후 ${c.followHosp.join('·')}일, 이사 후 ${c.followMove.join('·')}일</p>
    <div class="form"><label>대상</label><select id="eP">${opts}</select>
      <label>종류</label><div class="seg wide" id="eK">${EV_KINDS.map((k, i) => `<button class="${i === 0 ? 'on' : ''}" data-k="${k}">${k}</button>`).join('')}</div>
      <label>날짜</label><input type="date" id="eD" value="${TODAY()}"><label>내용</label><input type="text" id="eT" placeholder="예) 남편 소천 · 무릎 수술 · 분당 새 집 · 큰아들 결혼"></div>
    <label class="cap-opt" style="margin-top:10px"><input type="checkbox" id="eTag" checked> <span id="eTagT"></span></label>
    <div class="btns"><button id="mCancel">취소</button><button class="primary" id="mOk">추가</button></div>`);
  let kind = EV_KINDS[0];
  const tt = () => { const t = EV_TAG[kind]; $('#eTag').disabled = !t && kind !== '퇴원'; $('#eTagT').textContent = kind === '퇴원' ? "'환우' 태그 떼기" : t ? `상황태그 '${t}' 붙이기 (문자·말씀이 그에 맞게 바뀝니다)` : '붙일 상황태그 없음'; };
  $$('#eK button').forEach(b => b.onclick = () => { kind = b.dataset.k; $$('#eK button').forEach(x => x.classList.toggle('on', x === b)); tt(); }); tt();
  $('#mCancel').onclick = closeModal;
  $('#mOk').onclick = async () => {
    const pid = $('#eP').value;
    await act('careEvent.add', { personId: pid, kind, date: $('#eD').value, text: $('#eT').value.trim(), tag: $('#eTag').checked ? EV_TAG[kind] : '' });
    if (kind === '퇴원' && $('#eTag').checked) await act('person.tag', { id: pid, tag: '환우', on: false });
    if (kind === '결혼') await act('person.update', { id: pid, wedding: $('#eD').value });
    closeModal(); toast('추가했습니다');
  };
}

// ── 문자 한 분께 (어느 화면에서든 [문자]) ──
function smsHref(phone, text) { const n = String(phone || '').replace(/[^\d+]/g, ''); return `sms:${n}${text ? (/iPhone|iPad|Macintosh/.test(navigator.userAgent) ? '&' : '?') + 'body=' + encodeURIComponent(text) : ''}`; }
async function copyText(t) { try { await navigator.clipboard.writeText(t); return true; } catch (_) { const ta = document.createElement('textarea'); ta.value = t; document.body.appendChild(ta); ta.select(); let ok = false; try { ok = document.execCommand('copy'); } catch (_) {} ta.remove(); return ok; } }
function bindExtLinks(box) {
  $$('a[data-ext]', box).forEach(a => { if (a._b) return; a._b = 1; a.addEventListener('click', e => {
    const txt = a.dataset.text || '';
    if (txt) copyText(txt);
    if (!window.SD_WEB) { e.preventDefault(); sd.openUrl(a.href); }
    // 4.1.9: 메시지 앱에서 돌아오면 '보내셨나요?'를 물어 보냄·연락 기록을 한 번에 남김
    if (a.dataset.sent && a.dataset.pid) {
      const pp = S.people.find(x => x.id === a.dataset.pid);
      SENT_ASK.list = SENT_ASK.list.filter(x => x.key !== a.dataset.sent).concat([{ key: a.dataset.sent, personId: a.dataset.pid, ev: a.dataset.ev || '', name: a.dataset.name || (pp ? pp.name : '') }]);
      SENT_ASK.at = Date.now();
    }
    if (txt) toast('문구를 복사하고 메시지 앱을 엽니다 · 비어 있으면 ⌘V');
  }); });
}
const SENT_ASK = { list: [], at: 0 };
function askSent() {
  if (!SENT_ASK.list.length || Date.now() - SENT_ASK.at < 1200 || document.hidden) return;
  const xs = SENT_ASK.list.filter(x => !(S.msgSent || {})[x.key]); SENT_ASK.list = [];
  if (!xs.length) return;
  const m = document.getElementById('modal'); if (m && !m.hidden) closeModal();
  modal(`<h3>문자를 보내셨나요?</h3><p class="muted">보내신 분을 '보냄'으로 표시하고 연락 기록(문자)도 함께 남깁니다.</p>
    <div class="sent-ask">${xs.map((x, i) => `<label class="cap-opt"><input type="checkbox" data-sa="${i}" checked> <b>${esc(x.name)}</b> <span class="faint">· ${esc(x.ev || '문자')}</span></label>`).join('')}</div>
    <div class="btns"><button id="saNo">아직 안 보냈어요</button><button class="primary" id="saOk">보냄 표시</button></div>`);
  $('#saNo').onclick = closeModal;
  $('#saOk').onclick = async () => {
    const pick = xs.filter((x, i) => { const c = document.querySelector(`[data-sa="${i}"]`); return c && c.checked; });
    closeModal(); if (!pick.length) return;
    const byEv = {}; for (const x of pick) (byEv[x.ev] = byEv[x.ev] || []).push({ key: x.key, personId: x.personId });
    for (const ev of Object.keys(byEv)) await act('msg.sent', { items: byEv[ev], event: ev });
    toast(`${pick.length}명 보냄으로 표시하고 연락 기록을 남겼습니다`);
  };
}
window.addEventListener('focus', () => setTimeout(askSent, 400));
document.addEventListener('visibilitychange', () => { if (!document.hidden) setTimeout(askSent, 400); });
// 그 사람에게 맞는 문자 먼저
function suggestEvents(p, ev) {
  const out = []; if (ev) out.push(ev);
  const today = TODAY();
  if (p.nc && (p.nc.status || '진행') === '진행') { const r = Care.stageRow(S, p, today); if (r.next && r.next.tpl) out.push(r.next.tpl); }
  const nb = Care.nextBirthday(p, today); if (nb && Care.daysBetween(today, nb) <= 7) out.push('생일');
  for (const t of p.tags || []) if (Care.TAG_EVENT[t]) out.push(Care.TAG_EVENT[t]);
  if (Care.ageTags(p, CC(), today).length) out.push('어르신 안부');
  out.push('오랜만의 안부');
  const evs = Care.events(CC());
  return [...new Set(out)].filter(e => evs.includes(e));
}
// 4.1.4: 문자 아이콘은 모두 문자 화면으로 바로 — 그분을 고르고 알맞은 문자 유형까지 골라 둠
function goMsg(pid, ev) {
  const evs = Care.events(CC()); let e = ev && evs.includes(ev) ? ev : '';
  if (!e) { const p = S.people.find(x => x.id === pid); try { e = p ? (suggestEvents(p, '')[0] || '') : ''; } catch (_) { e = ''; } }
  closeMsgMenu(); const m = document.getElementById('modal'); if (m && !m.hidden) closeModal();
  go('message:' + (e || '__custom'));
  if (tab !== 'message') return;
  msgUi.focus = [pid]; msgUi.sel = {}; msgUi.vper = {}; msgUi.search = ''; renderMessage();
}
function msgMenu(anchor, pid, ev) {
  const p = S.people.find(x => x.id === pid); if (!p) return;
  closeMsgMenu();
  const sug = suggestEvents(p, ev), sent = S.msgSent || {}, today = TODAY();
  const mark = e => sent[Care.sentKey(e, p.id, today)] ? ' <span class="ok">✓</span>' : '';
  const nfEv = p.nc ? CC().stages.map(s => s.tpl).filter(Boolean) : [];
  const rest = (nfEv.length ? nfEv : ['생일', '어르신 안부', '문안', '위로']).filter(e => !sug.includes(e) && Care.events(CC()).includes(e));
  const pop = document.createElement('div'); pop.id = 'msgPop';
  pop.innerHTML = `<div class="mph">${esc(Care.honor(p, CC()))} ${pMeta(p)}</div>${sug.map((e, i) => `<button data-mm="${esc(e)}">${i < 2 ? '<i>추천</i>' : ''}${esc(e)}${mark(e)}</button>`).join('')}${rest.length ? '<div class="mpsep"></div>' + rest.map(e => `<button data-mm="${esc(e)}">${esc(e)}${mark(e)}</button>`).join('') : ''}<div class="mpsep"></div><button data-mm="">모든 문자 고르기…</button>`;
  document.body.appendChild(pop);
  const r = anchor.getBoundingClientRect(), w = pop.offsetWidth, h = pop.offsetHeight;
  pop.style.left = Math.max(8, Math.min(innerWidth - w - 8, r.right - w)) + 'px';
  pop.style.top = (r.bottom + h + 8 > innerHeight ? Math.max(8, r.top - h - 4) : r.bottom + 4) + 'px';
  $$('[data-mm]', pop).forEach(b => b.onclick = () => { closeMsgMenu(); composeModal(pid, b.dataset.mm || sug[0]); });
  setTimeout(() => document.addEventListener('pointerdown', outsideMsgMenu), 0);
}
function outsideMsgMenu(e) { const m = $('#msgPop'); if (m && !m.contains(e.target)) closeMsgMenu(); }
function closeMsgMenu() { const m = $('#msgPop'); if (m) m.remove(); document.removeEventListener('pointerdown', outsideMsgMenu); }
document.addEventListener('keydown', e => { if (e.key === 'Escape') closeMsgMenu(); });
function verseSeg(vm) { return `<div class="seg wide vseg">${[['auto', '골고루'], ['one', '하나로'], ['none', '빼기']].map(([k, l]) => `<button class="${vm.mode === k ? 'on' : ''}" data-vm="${k}">${l}</button>`).join('')}</div>`; }
const tplLabel = (t, i) => t.tag ? '#' + t.tag + (t.name ? ' ' + t.name : '') : t.name || (i ? `문구 ${i + 1}` : '기본');
function variantChips(ev, sel, attr) {
  const vs = Care.variants(CC(), ev); if (vs.length < 2) return '';
  return `<div class="vchips"><span>문구</span>${vs.map((t, i) => `<button class="vc ${t.id === sel ? 'on' : ''}" ${attr}="${t.id}" title="${esc(t.text.slice(0, 80))}">${esc(tplLabel(t, i))}</button>`).join('')}</div>`;
}
// 행사 단추 — 묶음별 (자주 쓰는 것만 먼저, [모두 보기]로 펼침)
const evUi = { all: false };
function evChips(cur, attr, extra) {
  const gs = Care.eventGroups(CC()), sent = extra && extra.sent;
  const inFirst = gs[0] && gs[0][1].includes(cur);
  const show = evUi.all || !inFirst && cur !== '__custom' ? gs : gs.slice(0, 1);
  return `<div class="evg">${show.map(([g, xs]) => `<div class="evg-r"><span class="evg-l">${esc(g)}</span>${xs.map(e => `<button class="chip ${e === cur ? 'on' : ''}" ${attr}="${esc(e)}">${esc(e)}${sent && sent(e) ? ' ✓' : ''}</button>`).join('')}</div>`).join('')}
    <div class="evg-r"><span class="evg-l"></span>${extra && extra.custom ? extra.custom : ''}<button class="chip ghost" data-evall="1">${evUi.all || show.length > 1 ? '접기' : `모두 보기 (${gs.reduce((n, g) => n + g[1].length, 0)})`}</button></div></div>`;
}
function bindEvAll(box, re) { $$('[data-evall]', box).forEach(b => b.onclick = () => { evUi.all = !evUi.all; re(); }); }
function smsLen(t) { const n = Care.smsBytes(t); return `<span class="smslen ${n > 90 ? 'lms' : ''}">${n > 90 ? '장문' : '단문'} · ${n}바이트</span>`; }

// ── 말씀 고르기 (추천 · 상황별 말씀 전체 · 암송 구절 · 찾기) ──
function verseChooser(o) {
  const c = CC(), rec = Care.versesFor(c, o.ev || '기본', o.tags || []);
  const recIds = new Set(rec.map(v => v.ref));
  const sitAll = c.verses.filter(v => v.sit === (o.ev || '기본') && !recIds.has(v.ref));
  const lib = allVerses(S).map(v => ({ ref: v.ref, text: v.text, topic: v.topic || '' }));
  let tab = 'rec', q = '';
  const old = document.getElementById('vpick'); if (old) old.remove();
  const box = document.createElement('div'); box.id = 'vpick'; document.body.appendChild(box);
  const close = () => box.remove();
  const draw = () => {
    const qq = q.replace(/\s/g, '');
    const pool = qq ? c.verses.map(v => Object.assign({ src: v.sit + (v.tag ? ' · ' + v.tag : '') }, v)).concat(lib.map(v => Object.assign({ src: '암송 · ' + v.topic }, v)))
      : tab === 'rec' ? rec.map(v => Object.assign({ src: v.sit + (v.tag ? ' · ' + v.tag : '') }, v)).concat(sitAll.map(v => Object.assign({ src: v.sit + (v.tag ? ' · ' + v.tag : '') }, v)))
      : tab === 'sit' ? c.verses.map(v => Object.assign({ src: v.sit + (v.tag ? ' · ' + v.tag : '') }, v))
      : lib.map(v => Object.assign({ src: v.topic }, v));
    const list = (qq ? pool.filter(v => (v.ref + v.text + v.src).replace(/\s/g, '').includes(qq)) : pool).slice(0, 300);
    const seen = new Set(), uniq = list.filter(v => { const k = v.ref + v.text.slice(0, 10); if (seen.has(k)) return false; seen.add(k); return true; });
    box.innerHTML = `<div class="vp-bg"></div><div class="vp-box"><div class="row"><h3 style="margin:0">말씀 고르기</h3><span class="faint" style="font-size:12.5px">${esc(o.ev || '')}${o.who ? ' · ' + esc(o.who) : ''}</span><span class="grow"></span><button class="ib" id="vpX">${ico('x', 18)}</button></div>
      <input type="search" id="vpQ" placeholder="구절·낱말로 찾기 (예: 위로, 시편 23, 평안)" value="${esc(q)}" style="width:100%;margin:10px 0 8px">
      ${qq ? '' : `<div class="seg wide">${[['rec', `이 상황 추천 ${rec.length + sitAll.length}`], ['sit', `상황별 말씀 ${c.verses.length}`], ['lib', `암송 구절 ${lib.length}`]].map(([k, l]) => `<button class="${tab === k ? 'on' : ''}" data-vt="${k}">${l}</button>`).join('')}</div>`}
      <div class="vp-list">${uniq.map((v, k) => `<div class="vitem pick" data-vk="${k}"><div class="vref"><b>${esc(v.ref)}</b><span class="faint" style="font-size:11.5px">${esc(v.src || '')}</span>${o.cur && o.cur.ref === v.ref ? '<span class="tg green">지금</span>' : ''}</div><p>${esc(v.text)}</p></div>`).join('') || '<div class="empty">찾는 말씀이 없습니다.</div>'}</div>
      <div class="btns">${o.allowNone !== false ? '<button id="vpNone">말씀 빼기</button>' : ''}${o.allowAuto ? '<button id="vpAuto">자동으로 (상황에 맞게)</button>' : ''}<span class="grow"></span><button class="ghost" id="vpAdd">+ 상황별 말씀에 새로 넣기</button></div></div>`;
    $('#vpX', box).onclick = close; $('.vp-bg', box).onclick = close;
    const qi = $('#vpQ', box); qi.oninput = debounce(() => { q = qi.value; draw(); const n = $('#vpQ', box); n.focus(); n.setSelectionRange(n.value.length, n.value.length); }, 250);
    $$('[data-vt]', box).forEach(b => b.onclick = () => { tab = b.dataset.vt; draw(); });
    $$('[data-vk]', box).forEach(b => b.onclick = () => { const v = uniq[+b.dataset.vk]; close(); o.onPick({ ref: v.ref, text: v.text }); });
    const n = $('#vpNone', box); if (n) n.onclick = () => { close(); o.onPick('none'); };
    const a = $('#vpAuto', box); if (a) a.onclick = () => { close(); o.onPick(null); };
    $('#vpAdd', box).onclick = () => { close(); verseForm({ sit: o.ev || '기본', tag: '', ref: '', text: '' }); };
  };
  draw();
}

function composeModal(pid, ev, after) {
  const p = S.people.find(x => x.id === pid); if (!p) return;
  const c = CC(), evs = Care.events(c), today = TODAY();
  let cur = ev && evs.includes(ev) ? ev : evs[0], vsel = null, tplId = null, edited = null;   // vsel: null 자동 · 'none' · {ref,text}
  const draw = () => {
    const tags = Care.allTags(p, c, today), tpl = Care.pickTemplate(c, cur, tags, tplId);
    const verse = vsel === 'none' ? null : vsel || Care.pickVerse(c, cur, p, tags, { mode: 'auto' });
    const text = edited != null ? edited : Care.message(S, cur, p, { verse: vsel === 'none' ? { mode: 'none' } : vsel ? { v: vsel } : { mode: 'auto' }, today, tplId: tpl && tpl.id });
    const key = Care.sentKey(cur, p.id, today), sent = (S.msgSent || {})[key], ph = phoneOf(p);
    modal(`<h3>${esc(Care.honor(p, c))} ${pMeta(p)} <span class="faint" style="font-size:13px;font-weight:400">${esc([p.group, ph].filter(Boolean).join(' · '))}</span></h3>
      <div class="flabel">상황</div><div class="chips wrap">${evChips(cur, 'data-ev', { sent: e => (S.msgSent || {})[Care.sentKey(e, p.id, today)] })}</div>
      ${variantChips(cur, tpl && tpl.id, 'data-vtp')}
      <div class="vcard">${verse ? `<div class="vref"><b>${esc(verse.ref)}</b><span class="faint" style="font-size:11.5px">${vsel ? '직접 고름' : '상황에 맞춰 자동'}</span></div><p>${esc(verse.text)}</p>` : '<p class="faint" style="font-family:inherit">말씀을 넣지 않습니다</p>'}
        <div class="row" style="margin-top:6px"><button class="small" id="vChoose">${ico('pen', 13)} 다른 말씀 고르기</button>${vsel ? '<button class="small ghost" id="vAuto">자동으로</button>' : ''}${verse ? '<button class="small ghost" id="vNone">말씀 빼기</button>' : ''}</div></div>
      <textarea id="cmText" class="msg-text" rows="6" style="width:100%">${esc(text)}</textarea>
      <div class="row" style="justify-content:space-between"><span id="cmLen">${smsLen(text)}</span><span class="faint" style="font-size:12px">${sent ? '✓ 올해 이 문자를 보냈습니다' : edited != null ? '고친 문구는 이번에만 쓰입니다' : ''}</span></div>
      <div class="btns"><button id="cmCopy">${ico('copy', 15)} 복사</button>${ph ? `<a class="btnlike primary" id="cmSend" data-ext="1" data-sent="${esc(key)}" data-pid="${p.id}" data-ev="${esc(cur)}" data-text="${esc(text)}" href="${esc(smsHref(ph, text))}" target="_top">${ico('msg', 15)} 메시지 앱으로</a>` : '<span class="warn" style="font-size:12.5px">연락처 없음</span>'}
        <button id="cmMark">${sent ? '보냄 취소' : '보냄 표시'}</button><span class="grow"></span><button id="cmClose">닫기</button></div>`);
    $('#modal .box').classList.add('wide');
    $$('#modal [data-ev]').forEach(b => { if (b.id !== 'cmSend') b.onclick = () => { cur = b.dataset.ev; tplId = null; vsel = null; edited = null; draw(); }; });
    $$('#modal [data-vtp]').forEach(b => b.onclick = () => { tplId = b.dataset.vtp; edited = null; draw(); });
    bindEvAll($('#modal'), draw);
    $('#vChoose').onclick = () => verseChooser({ ev: cur, tags, who: p.name, cur: verse, allowAuto: true, onPick: v => { vsel = v; edited = null; draw(); } });
    const va = $('#vAuto'); if (va) va.onclick = () => { vsel = null; edited = null; draw(); };
    const vn = $('#vNone'); if (vn) vn.onclick = () => { vsel = 'none'; edited = null; draw(); };
    const ta = $('#cmText'); ta.oninput = () => { edited = ta.value; $('#cmLen').innerHTML = smsLen(ta.value); const a = $('#cmSend'); if (a) { a.dataset.text = ta.value; a.href = smsHref(ph, ta.value); } };
    $('#cmCopy').onclick = async () => { if (await copyText(ta.value)) toast('복사했습니다'); };
    $('#cmMark').onclick = () => act('msg.sent', { items: [{ key, personId: sent ? '' : p.id }], event: cur, on: !sent }).then(() => { toast(sent ? '보냄 표시를 지웠습니다' : '보냄으로 표시했습니다'); closeModal(); if (after && !sent) after(); });
    $('#cmClose').onclick = () => { closeModal(); if (after) after(); };
    bindExtLinks($('#modal'));
    const a = $('#cmSend'); if (a) a.addEventListener('click', () => setTimeout(() => { closeModal(); if (after) after(); }, 300));
  };
  draw();
}

// ── 성도 카드 안의 돌봄 칸 ──
function personCareCard(p) {
  const c = CC(), today = TODAY(), T = Care.touchIndex(S)[p.id];
  const cts = (S.contacts || []).filter(x => x.personId === p.id).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 6);
  const nb = Care.nextBirthday(p, today), ag = Care.age(p, today), evs = (S.careEvents || []).filter(e => e.personId === p.id).sort((a, b) => b.date.localeCompare(a.date));
  const auto = Care.ageTags(p, c, today), r = p.nc ? Care.stageRow(S, p, today) : null;
  return `<div class="card"><h2>돌봄<span class="grow"></span><button class="small" data-msg="${p.id}">${ico('msg', 14)} 문자</button><button class="small" data-contact="${p.id}">연락함</button></h2>
    <div class="cinfo">
      ${p.birth ? `<div><span class="k">생일</span>${esc(p.birth.slice(0, 4))}년 ${+p.birth.slice(5, 7)}월 ${+p.birth.slice(8)}일${p.lunar ? ' (음력)' : ''}${ag != null ? ` · 만 ${ag}세` : ''}${nb ? ` · <b>${p.lunar ? '올해 양력 ' : ''}${md(nb)}</b>` : ''}</div>` : ''}
      <div><span class="k">결혼기념일</span><input type="date" id="fWedding" value="${esc(p.wedding || '')}" style="width:160px"></div>
      <div><span class="k">마지막 돌봄</span>${T ? `${esc(T.kind)} ${agoLabel(Care.daysBetween(T.date, today))} · ${md(T.date)}` : '기록 없음'}</div>
      <div><span class="k">새가족</span>${r ? `<span class="chip ${r.status === '정착' ? 'green' : r.late ? 'red' : ''}">${esc(r.status)}${r.late && r.status === '진행' ? ' · 늦어짐' : ''}</span> ${r.doneCount}/${r.stages.length} 단계${r.next ? ' · 다음 ' + esc(r.next.name) : ''} <button class="ghost small" data-go="newcomer">새가족 화면</button>` : `<button class="ghost small" data-ncstart="${p.id}">정착 과정 시작</button>`}</div>
    </div>
    <div class="tagrow"><span class="k">상황태그</span>${c.tags.map(t => `<button class="tagb ${(p.tags || []).includes(t.name) ? 'on' : ''}" data-tag="${esc(t.name)}" title="${t.days ? t.days + '일마다 안부 알림' : '문자·말씀만 맞춤'}">${esc(t.name)}</button>`).join('')}${auto.map(t => `<span class="tg soft" title="나이로 자동">${esc(t)}</span>`).join('')}</div>
    <div class="evrow"><span class="k">기념일·경조사</span>${evs.map(e => `<span class="evchip ${typeCls(e.kind)}">${esc(e.kind)} ${dotD(e.date)}${e.text ? ' · ' + esc(e.text) : ''}<button class="x" data-evdel="${e.id}" title="지우기">×</button></span>`).join('')}<button class="ghost small" data-evadd="${p.id}">+ 추가</button></div>
    ${cts.length ? `<div class="faint" style="font-size:12px;margin-top:10px">최근 연락 · ${cts.map(x => `${md(x.date)} ${esc(x.kind)}${x.note ? '(' + esc(x.note) + ')' : ''}`).join(' · ')}</div>` : ''}
  </div>`;
}
function bindPersonCare(p) {
  bindCare(view);
  $$('[data-tag]').forEach(b => b.onclick = () => act('person.tag', { id: p.id, tag: b.dataset.tag, on: !b.classList.contains('on') }));
  $$('[data-ncstart]').forEach(b => b.onclick = () => act('nc.start', { id: p.id }).then(() => toast('정착 과정을 시작했습니다')));
  $$('[data-evadd]').forEach(b => b.onclick = () => careEventModal(p.id));
  $$('[data-evdel]').forEach(b => b.onclick = () => confirmBox('이 기념일·경조사를 지울까요?', () => act('careEvent.delete', { id: b.dataset.evdel })));
  const w = $('#fWedding'); if (w) w.onchange = () => act('person.update', { id: p.id, wedding: w.value });
}

// ── 오늘 화면 카드: 묶음마다 3명 + 더 보기 ──
const todayUi = { open: {} };
function todayCareCard(key) {
  if (!S.people.length) return '';
  const b = Care.board(S, key), open = b.items.filter(i => !i.done);
  const birth = open.filter(i => i.type === '생일' && i.dday >= 0);
  const anniv = open.filter(i => i.type !== '생일' && i.dday >= 0);
  const care = b.tagged.map(x => ({ p: x.p, why0: x.tag + ' 안부', ev: Care.TAG_EVENT[x.tag.split('·')[0]] || '오랜만의 안부', chip: x.tag.split('·').map(tagHtml).join(''), why: `마지막 연락 ${agoLabel(x.days)}` }))
;
  const nf = b.newcomers.filter(r => r.status === '진행' && r.late);
  const missed = open.filter(i => i.dday < 0).sort((a, c) => c.dday - a.dday);
  const itemLi = it => ({ p: it.p, ev: Care.ITEM_EVENT[it.type], chip: dateChip(it.dday, it.date), why: it.type === '생일' ? [it.detail, it.milestone, it.lunar ? '음력' : ''].filter(Boolean).join(' · ') : `${it.type}${it.detail ? ' · ' + it.detail : ''}`, key: it.key, type: it.type });
  const groups = [
    ['birth', '생일', 't-생일', birth.map(itemLi), birth.filter(i => i.dday === 0).length ? `오늘 ${birth.filter(i => i.dday === 0).length}명` : ''],
    ['anniv', '기념일 · 문안', 't-문안', anniv.map(itemLi), ''],
    ['care', '돌봄 연락', 't-가정', care, ''],
    ['nf', '새가족 늦어짐', 't-이사', nf.map(r => { const s = r.stages.find(x => x.state === 'late'); return { p: r.p, ev: s && s.tpl, chip: '<span class="dchip late">늦어짐</span>', why: `${s ? s.name : ''} · ${r.weeks}주째` }; }), ''],
    ['missed', '놓친 것', 't-가정', missed.map(itemLi), '']
  ].filter(g => g[3].length);
  const row = x => `<div class="tc-row"><div class="tc-main" data-card="${x.p.id || ''}"><div class="tc-n">${esc(x.p.name)} <span class="faint">${esc(x.p.title || '')}</span>${pMeta(x.p)}</div><div class="tc-w">${esc(x.why || '')}</div></div>
    <div class="tc-c">${x.chip || ''}</div><div class="tc-a">${x.p.id ? msgB(x.p.id, x.ev) : ''}${x.key ? `<button class="ib check" data-done="${esc(x.key)}" data-pid="${x.p.id || ''}" data-type="${esc(x.type)}" data-name="${esc(x.p.name)}" title="챙겼어요">${ico('check', 14, 2.6)}</button>` : x.elder ? `<button class="ib check" data-elder="${x.p.id}" title="연락했어요">${ico('check', 14, 2.6)}</button>` : `<button class="ib check" data-contact="${x.p.id}" data-why="${esc(x.why0 || '연락')}" data-ev="${esc(x.ev || '')}" title="연락했어요">${ico('check', 14, 2.6)}</button>`}</div></div>`;
  const total = groups.reduce((n, g) => n + g[3].length, 0);
  return `<div class="card tcare"><h2>오늘 돌봄 <span class="count">${total}</span><span class="grow"></span><button class="ghost small" data-go="message">문자 만들기</button><button class="ghost small" data-go="care">돌봄 화면</button></h2>
    ${groups.length ? groups.map(([k, name, cls, xs, note]) => { const n = todayUi.open[k] ? xs.length : 3;
      return `<div class="tc-g ${k === 'missed' ? 'missed' : ''}"><div class="tc-h"><span class="cdot ${cls}"></span><b>${name}</b><span class="cnt">${xs.length}</span>${note ? `<span class="tc-note">${note}</span>` : ''}</div>
        ${xs.slice(0, n).map(row).join('')}${xs.length > 3 ? `<button class="tc-more" data-tcm="${k}">${todayUi.open[k] ? '접기' : `${xs.length - 3}명 더 보기`}</button>` : ''}</div>`; }).join('')
      : '<div class="empty">오늘 따로 챙길 분이 없습니다. 평안한 하루 되세요.</div>'}</div>`;
}
// 어르신 안부 (오늘 화면 따로 카드)
function todayElderCard(key) {
  if (!S.people.length) return '';
  const el = Care.elders(S, key), xs = el.list.filter(x => !x.done);
  if (!el.cycle) return '';
  const n = todayUi.open.elder ? xs.length : 3;
  return `<div class="card tcare"><h2>어르신 안부 <span class="count">${xs.length}</span><span class="grow"></span><span class="faint" style="font-size:12px;font-weight:400">만 ${el.min}세 이상 · ${el.cycle}일마다</span></h2>
    ${xs.length ? `<div class="tc-g">${xs.slice(0, n).map(x => `<div class="tc-row"><div class="tc-main" data-card="${x.p.id}"><div class="tc-n">${esc(x.p.name)} <span class="faint">${esc(x.p.title || '')}</span>${pMeta(x.p)}</div><div class="tc-w">${x.last ? `마지막 ${esc(x.last.kind)} ${agoLabel(x.days)}` : '연락 기록 없음'}${x.p.group ? ' · ' + esc(x.p.group) : ''}</div></div>
      <div class="tc-a">${telA(x.p)}${msgB(x.p.id, '어르신 안부')}<button class="ib check" data-elder="${x.p.id}" title="연락했어요">${ico('check', 14, 2.6)}</button></div></div>`).join('')}
      ${xs.length > 3 ? `<button class="tc-more" data-tcm="elder">${todayUi.open.elder ? '접기' : `${xs.length - 3}분 더 보기`}</button>` : ''}</div>` : '<div class="empty">고령 어르신께 모두 최근에 연락드렸습니다.</div>'}</div>`;
}
function bindTodayCare(box) { $$('[data-tcm]', box).forEach(b => b.onclick = () => { todayUi.open[b.dataset.tcm] = !todayUi.open[b.dataset.tcm]; render(true); }); }

// Shepherd's Desk 3.2 — 새가족 (단계 타임라인 · 회차 · 선택 단계 · 단계별 문자)
const nfUi = { filter: '진행' };
function nfCard(r) {
  const p = r.p, sent = S.msgSent || {}, today = TODAY();
  const evs = [...new Set(r.stages.map(s => s.tpl).filter(Boolean))];
  const steps = r.stages.map(s => {
    let sub;
    if (s.sessions) sub = `<span class="sdots">${Array.from({ length: s.sessions }, (_, k) => `<em class="${s.attended.includes(k + 1) ? 'on' : ''}"></em>`).join('')}</span>${s.attended.length}/${s.sessions}회`;
    else sub = s.state === 'skip' ? '건너뜀' : s.state === 'locked' ? '수료 후' : s.done && s.done !== 'Y' ? md(s.done) : s.due ? '~' + md(s.due) : '';
    if (s.optional && !s.done && s.state !== 'locked') sub += ' · 선택';
    return `<button class="step ${s.state}" data-step="${p.id}" data-k="${s.key}"><i>${s.state === 'locked' ? '' : s.state === 'skip' ? '–' : ico('check', 14, 3)}</i><b>${esc(s.name)}</b><small>${sub}</small></button>`;
  }).join('');
  const sess = r.stages.filter(s => s.sessions).map(s => `<div class="sessrow"><span>${esc(s.name)}</span>${Array.from({ length: s.sessions }, (_, k) => { const on = s.attended.includes(k + 1); return `<button class="sbtn ${on ? 'on' : ''}" data-sess="${p.id}" data-k="${s.key}" data-n="${k + 1}">${k + 1}회${on ? ' ✓' : ''}</button>`; }).join('')}</div>`).join('');
  const msgs = `<div class="ncmsg"><span>문자</span>${evs.map(e => { const ok = sent[Care.sentKey(e, p.id, today)], nx = r.next && r.next.tpl === e; return `<button class="ncm-c ${ok ? 'ok' : nx ? 'next' : ''}" data-nce="${esc(e)}" data-pid="${p.id}" title="${ok ? '보냄' : nx ? '이번 단계에 보낼 문자' : ''}">${ok ? '✓ ' : ''}${esc(e)}</button>`; }).join('')}</div>`;
  return `<div class="nf"><div class="nf-top">${avatar(p.name)}<div class="li-main" data-card="${p.id}"><div class="li-title">${pName(p)}${r.late && r.status === '진행' ? ' <span class="tg red">확인일 지남</span>' : ''}${r.status !== '진행' ? ` <span class="tg ${r.status === '정착' ? 'green' : ''}">${esc(r.status)}</span>` : ''}</div>
      <div class="li-meta">등록 ${dotD(r.reg)} · ${r.weeks}주째 · ${r.doneCount}/${r.stages.length} 단계${p.nc.leader || p.guide ? ' · 인도 ' + esc(p.nc.leader || p.guide) : ''}${p.group ? ' · ' + esc(p.group) : ''}${p.nc.memo ? ' · ' + esc(p.nc.memo) : ''}</div></div>
      <div class="li-acts">${telA(p)}${msgB(p.id, r.next && r.next.tpl)}<button class="ib" data-nfedit="${p.id}" title="고치기">${ico('pen')}</button></div></div>
    <div class="nf-next-line">${r.status==='진행'&&r.next?`<span>다음: <b>${esc(r.next.name)}</b> · ${r.next.due?dotD(r.next.due):'기한 미정'}</span><span class="nf-btns"><button class="small" data-step="${p.id}" data-k="${r.next.key}">진행 기록</button><button class="small" data-togroup="${p.id}">${esc(gName())}으로 보내기</button></span>`:'<span>현재 상태: '+esc(r.status)+'</span>'+(r.status==='진행'?`<button class="small" data-togroup="${p.id}">${esc(gName())}으로 보내기</button>`:'')}</div><details class="nf-timeline"><summary>전체 진행 과정 · ${r.doneCount}/${r.stages.length} 단계</summary><div class="steps" style="--n:${r.stages.length}">${steps}</div>${sess}${msgs}</details></div>`;
}
function renderNewcomer() {
  const today = TODAY(), rows = Care.newcomers(S, today), cnt = { 진행: 0, 정착: 0, 중단: 0 };
  rows.forEach(r => cnt[r.status] = (cnt[r.status] || 0) + 1);
  const late = rows.filter(r => r.status === '진행' && r.late).length;
  const list = rows.filter(r => nfUi.filter === '전체' || (nfUi.filter==='확인일 지남'?r.status==='진행'&&r.late:r.status===nfUi.filter));
  const fresh = S.people.filter(p => !p.nc && p.registered && Care.daysBetween(p.registered, today) <= CC().newcomerDays && p.registered <= today);
  view.innerHTML = `<div class="page-head"><div><div class="eyebrow">정착 중 ${cnt.진행}명${late ? ` · <span class="warn">늦어짐 ${late}</span>` : ''}</div><h1>새가족</h1></div><button class="primary" id="nfAdd">${ico('plus', 15, 2.2)} 새가족 추가</button></div>
    <div class="toolbar"><div class="seg">${['진행', '확인일 지남', '정착', '중단', '전체'].map(f => `<button class="${nfUi.filter === f ? 'on' : ''}" data-nff="${f}">${f} ${f === '전체' ? rows.length : f==='확인일 지남'?late:cnt[f] || 0}</button>`).join('')}</div>
      <span class="faint" style="font-size:12.5px">단계는 설정 → 돌봄 → 새가족 단계에서 바꿉니다</span></div>
    ${fresh.length ? `<div class="notice"><span class="dotm"></span><span class="grow">최근 ${CC().newcomerDays}일 안에 등록하신 분 <b>${fresh.length}명</b>: ${fresh.slice(0, 6).map(p => esc(p.name)).join(', ')}${fresh.length > 6 ? ' …' : ''}</span><button class="small" id="nfFresh">정착 과정에 올리기</button></div>` : ''}
    <div class="list nflist">${list.length ? list.map(nfCard).join('') : `<div class="empty">${nfUi.filter === '진행' ? `정착 중인 새가족이 없습니다. 명단의 최초입력일이 최근 ${CC().newcomerDays}일 안이면 명단을 올릴 때 자동으로 들어옵니다.` : '해당하는 분이 없습니다.'}</div>`}</div>`;
  bindCare(view);
  $$('[data-nff]').forEach(b => b.onclick = () => { nfUi.filter = b.dataset.nff; render(true); });
  $$('[data-nce]').forEach(b => b.onclick = () => composeModal(b.dataset.pid, b.dataset.nce));
  $$('[data-sess]').forEach(b => b.onclick = () => act('nc.session', { id: b.dataset.sess, key: b.dataset.k, n: +b.dataset.n }));
  $$('[data-step]').forEach(b => b.onclick = () => stepClick(b.dataset.step, b.dataset.k));
  $$('[data-nfedit]').forEach(b => b.onclick = () => nfForm(b.dataset.nfedit));
  $('#nfAdd').onclick = () => nfForm(null);
  const fr = $('#nfFresh'); if (fr) fr.onclick = async () => { for (const p of fresh) await act('nc.start', { id: p.id }); toast(`${fresh.length}명을 정착 과정에 올렸습니다`); };
}
function stepClick(pid, key) {
  const p = S.people.find(x => x.id === pid); if (!p || !p.nc) return;
  const r = Care.stageRow(S, p, TODAY()), i = r.stages.findIndex(s => s.key === key), s = r.stages[i], nx = r.stages[i + 1];
  if (s.state === 'locked') return toast('앞 단계 훈련을 마치면 열립니다');
  if (s.sessions) {
    modal(`<h3>${esc(s.name)} · ${esc(p.name)}</h3><p class="muted">참석한 회차를 누르세요. ${s.sessions}회를 다 채우면 수료입니다.</p>
      <div class="sessgrid">${Array.from({ length: s.sessions }, (_, k) => { const on = s.attended.includes(k + 1); return `<button class="sbtn big ${on ? 'on' : ''}" data-n="${k + 1}">${k + 1}회${on ? ' ✓' : ''}</button>`; }).join('')}</div>
      <div class="btns"><button class="primary" id="mOk">닫기</button></div>`);
    $$('#modal [data-n]').forEach(b => b.onclick = () => act('nc.session', { id: pid, key, n: +b.dataset.n }).then(() => { closeModal(); stepClick(pid, key); }));
    $('#mOk').onclick = closeModal; return;
  }
  if (s.optional) {
    modal(`<h3>${esc(s.name)} · ${esc(p.name)}</h3><p class="muted">이 단계는 거치거나 건너뛸 수 있습니다.</p>
      <div class="stack" style="gap:8px"><button class="choice ${s.state === 'done' ? 'on' : ''}" id="oDo"><b>${esc(s.name)}</b><span>여기를 거쳐 ${nx ? esc(nx.name) + '(으)로' : '다음 단계로'} 갑니다</span></button>
        <button class="choice ${s.state === 'skip' ? 'on' : ''}" id="oSkip"><b>바로 ${nx ? esc(nx.name) : '다음 단계'}</b><span>${esc(s.name)}을(를) 건너뜁니다</span></button>
        ${s.done ? '<button class="choice" id="oClr"><b>표시 지우기</b><span>아직 정하지 않음</span></button>' : ''}</div><div class="btns"><button id="mCancel">닫기</button></div>`);
    $('#oDo').onclick = () => { act('nc.stage', { id: pid, key, done: true }); closeModal(); };
    $('#oSkip').onclick = () => { act('nc.stage', { id: pid, key, done: 'skip' }); closeModal(); };
    const c = $('#oClr'); if (c) c.onclick = () => { act('nc.stage', { id: pid, key, done: false }); closeModal(); };
    $('#mCancel').onclick = closeModal; return;
  }
  if (s.done) return act('nc.stage', { id: pid, key, done: false }).then(() => toast(`${s.name} 표시를 지웠습니다`));
  act('nc.stage', { id: pid, key, done: true }).then(() => {
    toast(`${s.name} 완료`);
    if (s.key === 'group' || /연결/.test(s.name)) setTimeout(() => nfForm(pid, true), 200);
  });
}
function nfForm(pid, focusGroup) {
  const p = pid && S.people.find(x => x.id === pid), nc = (p && p.nc) || {};
  const groups = [...new Set(S.people.map(x => x.group).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'ko'));
  modal(`<h3>${p ? esc(p.name) + ' · 새가족' : '새가족 추가'}</h3>
    <div class="form">${p ? '' : `<label>이름</label><input type="text" id="nName" list="nList" placeholder="명단에 있으면 골라 주세요"><datalist id="nList">${S.people.filter(x => !x.nc).map(x => `<option value="${esc(x.name)}">${esc(x.title || '')} ${esc(x.group || '')}</option>`).join('')}</datalist>
      <label>연락처</label><input type="text" id="nPhone" placeholder="선택">`}
      <label>등록일</label><input type="date" id="nReg" value="${esc(nc.start || (p && p.registered) || TODAY())}">
      <label>인도자</label><input type="text" id="nLeader" value="${esc(nc.leader || (p && p.guide) || '')}">
      <label>${esc(gName())} 연결</label><input type="text" id="nGroup" list="nGroups" value="${esc((p && p.group) || '')}"><datalist id="nGroups">${groups.map(g => `<option value="${esc(g)}">`).join('')}</datalist>
      ${p ? `<label>상태</label><div class="seg" id="nSt">${['진행', '정착', '중단'].map(s => `<button class="${(nc.status || '진행') === s ? 'on' : ''}" data-s="${s}">${s}</button>`).join('')}</div>` : ''}
      <label>메모</label><input type="text" id="nMemo" value="${esc(nc.memo || '')}"></div>
    <div class="btns">${p ? '<button class="danger" id="nDel">정착 과정에서 빼기</button>' : ''}<span class="grow"></span><button id="mCancel">취소</button><button class="primary" id="mOk">저장</button></div>`);
  let status = nc.status || '진행';
  $$('#nSt [data-s]').forEach(b => b.onclick = () => { status = b.dataset.s; $$('#nSt [data-s]').forEach(x => x.classList.toggle('on', x === b)); });
  if (focusGroup) setTimeout(() => $('#nGroup').focus(), 50);
  $('#mCancel').onclick = closeModal;
  const del = $('#nDel'); if (del) del.onclick = () => confirmBox(`${p.name} 님을 새가족 정착 과정에서 뺄까요? (성도 카드는 그대로)`, () => act('nc.remove', { id: p.id }));
  $('#mOk').onclick = async () => {
    let q = p;
    if (!q) {
      const name = $('#nName').value.trim(); if (!name) return toast('이름을 적어 주세요');
      q = S.people.find(x => x.name === name && !x.nc) || await act('person.add', { name, title: CC().basicTitle, phone: $('#nPhone').value.trim(), registered: $('#nReg').value });
      await act('nc.start', { id: q.id, date: $('#nReg').value, leader: $('#nLeader').value.trim(), memo: $('#nMemo').value.trim() });
    } else {
      for (const [f, v] of [['start', $('#nReg').value], ['leader', $('#nLeader').value.trim()], ['memo', $('#nMemo').value.trim()]]) await act('nc.field', { id: q.id, field: f, value: v });
      if (status !== (nc.status || '진행')) await act('nc.status', { id: q.id, status });
    }
    const g = $('#nGroup').value.trim(); if (g !== (q.group || '')) await act('person.update', { id: q.id, group: g });
    closeModal(); toast('저장했습니다');
  };
}

// Shepherd's Desk 3.2 — 문자 만들기 (행사·대상·말씀 고르기 · 사람마다 고치기 · 메시지 앱으로 한꺼번에) + 상황별 말씀
const msgUi = { tplPick: {}, vper: {}, event: '', search: '', limit: 100, onlySelected: false, group: '', tag: '', mode: 'person', edits: {}, custom: '{호칭}, \n{말씀}\n- {서명}', verse: { mode: 'auto', pick: null }, aud: '', audTmp: null, all: false, sel: {}, selectedIds: {}, step: 1, previewLimit: 50, list: [] };
const TITLE_RANK = ['목사', '전도사', '장로', '시무장로', '원로장로', '은퇴장로', '시무권사', '권사', '명예권사', '원로권사', '은퇴권사', '안수집사', '시무집사', '서리집사', '집사', '권찰', '청년', '성도'];
const titleRank = t => { const i = TITLE_RANK.indexOf(t); if (i >= 0) return i; const k = TITLE_RANK.findIndex(x => t.includes(x)); return k >= 0 ? k + 0.5 : 50; };
function distinct(fn) { const c = {}; for (const p of S.people) for (const v of [].concat(fn(p) || [])) if (v) c[v] = (c[v] || 0) + 1; return c; }
const audList = () => CC().audiences || [];
function audRule() { if (!msgUi.aud) return null; if (msgUi.aud === 'tmp') return msgUi.audTmp; const a = audList().find(x => x.id === msgUi.aud); return a ? a.rule : null; }
function audCount(rule) { const c = CC(), today = TODAY(), ctx = { c, today, T: Care.touchIndex(S) }; return S.people.filter(p => !p.hidden && Care.matchRule(p, rule, ctx)).length; }
const macSend=()=>(!window.SD_WEB&&window.sd&&sd.platform==='darwin')||!!(window.sdLocal&&window.sdLocal.sendMessages);
// 4.1.4: 문자 유형을 칸으로 한눈에 — 경조사·안부 / 새가족 / 직접 작성
function evGrid(evs, ev, selected, today) {
  const sent = S.msgSent || {}, allSent = e => selected.length > 0 && selected.every(r => sent[Care.sentKey(e, r.p.id, today)]);
  const chip = (e, l) => `<button class="ev-chip ${e === ev ? 'on' : ''}" data-mev="${esc(e)}">${esc(l || e)}${e !== '__custom' && allSent(e) ? ' <i class="ev-ok">✓</i>' : ''}</button>`;
  const gs = Care.eventGroups(CC()).filter(([, xs]) => xs.length);   // 4.1.7: 자주 · 자녀·가정 · 일·학업 · 건강·위로 · 새가족 · 교회·목양 · 절기
  return gs.map(([g, xs], i) => `<div class="ev-group"><h4>${esc(g)}</h4><div class="ev-grid">${xs.map(e => chip(e)).join('')}${i === 0 ? chip('__custom', '직접 작성') : ''}</div></div>`).join('');
}
function isSel(r){
  if(!Care.isMobile(r.phone))return false;
  const s=msgUi.sel||{};if(s[r.key]!==undefined)return s[r.key];
  if(msgUi.focus&&msgUi.focus.length)return true;
  if(!msgUi.aud&&!(Care.DATED[msgUi.event]&&!msgUi.all)&&msgUi.list.length>60)return false;   // 전체 명단은 실수로 다 보내지 않도록
  return !r.sent;
}
// 4.1.6: 3.7 방식 문자 화면 — 왼쪽에서 고르고, 오른쪽에서 사람마다 문자를 보며 보냄
function renderMessage() {
  const c=CC(),today=TODAY(),evs=Care.events(c);
  msgUi.sel=msgUi.sel||{};msgUi.limit=msgUi.limit||100;
  if(!msgUi.event||(msgUi.event!=='__custom'&&!evs.includes(msgUi.event)))msgUi.event=evs[0]||'__custom';
  const ev=msgUi.event,focus=(msgUi.focus||[]).filter(Boolean),dated=!!Care.DATED[ev]&&!msgUi.all&&!focus.length;
  const groups=Object.keys(distinct(p=>p.group)).sort((a,b)=>a.localeCompare(b,'ko',{numeric:true}));
  const tags=Object.keys(distinct(p=>Care.allTags(p,c,today))).sort();
  const vm=msgUi.verse;
  let list=Care.recipients(S,today,{event:ev,mode:focus.length?'person':msgUi.mode,group:focus.length?'':msgUi.group,tag:focus.length?'':msgUi.tag,rule:focus.length?null:audRule(),all:msgUi.all||!!focus.length,verse:vm.v?{v:vm.v}:vm,custom:msgUi.custom,edits:msgUi.edits,tplId:msgUi.tplPick[ev],vper:msgUi.vper});
  if(focus.length)list=list.filter(r=>focus.includes(r.p.id));
  msgUi.list=list;
  const q=(msgUi.search||'').trim(),shown=q?list.filter(r=>Pastoral.matches(r.p,q)):list;
  const sent=list.filter(r=>r.sent).length,sel=list.filter(isSel);
  const variants=ev==='__custom'?[]:Care.variants(c,ev);
  const L=`<div class="stick"><div class="card mcard">
      <div class="flabel">행사</div>${evGrid(evs,ev,sel,today)}
      ${variants.length>1?`<div class="ev-group"><h4>문구</h4><div class="ev-grid">${[['','상황에 맞게 자동'],...variants.map((t,i)=>[t.id,tplLabel(t,i)])].map(([id,l])=>`<button class="ev-chip ${(msgUi.tplPick[ev]||'')===id?'on':''}" data-mtpl="${esc(id)}" title="${esc(id?(variants.find(t=>t.id===id)||{}).text||'':'상황태그에 맞는 문구가 사람마다 쓰입니다')}">${esc(l)}</button>`).join('')}</div></div>`:''}
      ${ev==='__custom'?`<div class="flabel">문구 <em>{호칭} {이름} {직분} {가정} {교회} {${esc(gName())}} {서명} {말씀}</em></div><textarea id="mCustom" rows="4" style="width:100%">${esc(msgUi.custom)}</textarea><div class="row" style="margin-top:6px"><button class="small" id="mApply">적용</button><button class="small ghost" id="mSaveTpl">문구로 저장</button></div>`:''}
      ${focus.length?'':`<div class="flabel">보낼 대상 ${msgUi.aud&&msgUi.aud!=='tmp'?'<a href="#" id="audEdit">고치기</a>':''}</div>
      <div class="chips wrap"><button class="chip ${!msgUi.aud?'on':''}" data-aud="">전체<span class="n">${S.people.filter(p=>!p.hidden).length}</span></button>${audList().map(a=>`<button class="chip ${msgUi.aud===a.id?'on':''}" data-aud="${a.id}">${esc(a.name)}<span class="n">${audCount(a.rule)}</span></button>`).join('')}
        ${msgUi.audTmp?`<button class="chip ${msgUi.aud==='tmp'?'on':''}" data-aud="tmp">이번만<span class="n">${audCount(msgUi.audTmp)}</span></button>`:''}<button class="chip ghost" id="audNew">${ico('plus',13,2.2)} 대상 만들기</button></div>
      ${msgUi.aud?`<div class="hint">${esc(Care.ruleSummary(audRule()))}</div>`:''}
      <div class="row2"><div><div class="flabel">${esc(gName())}</div><select id="mGroup"><option value="">전체</option>${groups.map(g=>`<option ${g===msgUi.group?'selected':''}>${esc(g)}</option>`).join('')}</select></div>
        <div><div class="flabel">상황태그</div><select id="mTag"><option value="">전체</option>${tags.map(t=>`<option ${t===msgUi.tag?'selected':''}>${esc(t)}</option>`).join('')}</select></div></div>
      ${dated?'':`<div class="flabel">보내는 방식</div><div class="seg wide"><button class="${msgUi.mode==='person'?'on':''}" data-mmode="person">한 분씩</button><button class="${msgUi.mode==='house'?'on':''}" data-mmode="house">가정별 (세대주)</button></div>`}`}
      <div class="row" style="margin-top:12px;gap:6px"><button class="small ghost grow" id="tplMan">${ico('pen',13)} 문구 관리</button><button class="small ghost grow" id="messageSignature">서명 설정</button></div></div>
    <div class="card mcard"><div class="row" style="margin-bottom:8px"><b>말씀</b><span class="faint grow" style="font-size:12.5px">${esc(ev==='__custom'?'직접 작성':ev)}</span></div>
      ${verseSeg(vm)}<div class="hint">${{auto:'상황태그(환우·유족·어르신 등)에 맞는 말씀을 사람마다 골고루 넣습니다. 받는 분 옆 [말씀]으로 한 분씩 바꿀 수도 있어요.',one:'고른 말씀 하나를 모두에게 넣습니다.',none:'문자에 말씀을 넣지 않습니다.'}[vm.mode]||''}</div>
      ${vm.mode==='one'&&vm.v?`<div class="vitem on"><div class="vref"><b>${esc(vm.v.ref)}</b></div><p>${esc(vm.v.text)}</p></div>`:''}
      ${vm.mode==='none'?'':`<button class="small block" id="vFind" style="margin-top:8px">${ico('pen',13)} ${vm.mode==='one'?'다른 말씀 찾기':'이 상황 말씀 보기 · 찾기'}</button>`}</div>
</div>`;
  const head=focus.length?`<div class="headline">${esc(list.map(r=>r.label).slice(0,3).join(', '))}${list.length>3?` 외 ${list.length-3}명`:''}에게 보내기 · <a href="#" id="mFocusOff">전체 명단 보기</a></div>`
    :Care.DATED[ev]?`<div class="headline">${dated?`이번 주 ${esc(ev)}인 분만 보여 드립니다 · <a href="#" id="mAll">전체 명단 보기</a>`:`전체 명단 · <a href="#" id="mAll">이번 주 ${esc(ev)}만 보기</a>`}</div>`:'';
  const R=`${head}
    <div class="sec-h"><h2>${list.length}${msgUi.mode==='house'&&!dated&&!focus.length?'가정':'명'} <span class="faint" style="font-weight:400;font-size:13px">· 선택 ${sel.length} · 보냄 ${sent} · 연락처 없음 ${list.filter(r=>!r.phone).length}</span></h2><span class="meta"><a href="#" id="selAll">모두 선택</a> · <a href="#" id="selNone">선택 해제</a></span></div>
    <div class="pbar"><i style="width:${list.length?Math.round(sent/list.length*100):0}%"></i></div>
    <div class="bulk bulk-row"><div class="grow"><b>메시지 앱으로 한꺼번에 · ${sel.length}명</b>
      ${macSend()?`<p>선택한 분들에게 맥 '메시지' 앱으로 차례대로 바로 보냅니다 (한 분에 1.5초). 아이폰 문자 전달이 켜져 있으면 일반 문자로도 갑니다.</p></div><div class="row"><button class="small" id="bulkSend" ${sel.length?'':'disabled'}>${ico('send',14)} ${sel.length}명에게 보내기</button><button class="small ghost" id="bulkCopy" ${sel.length?'':'disabled'}>스크립트 복사</button></div>`
      :`<p>선택한 분들에게 맥 메시지 앱으로 차례대로 보내는 파일을 받습니다. 맥에서 열고 ▶ 실행을 누르세요. 맥 앱에서는 바로 보낼 수 있습니다.</p></div><div class="row"><button class="small" id="bulkDl" ${sel.length?'':'disabled'}>보내기 파일 받기</button><button class="small ghost" id="bulkCopy" ${sel.length?'':'disabled'}>스크립트 복사</button></div>`}</div>
    ${list.length>8?`<input type="search" id="msgSearch" class="full-width msg-search" value="${esc(msgUi.search||'')}" placeholder="이름·전화번호·소속으로 찾기">`:''}
    <div class="list">${shown.length?shown.slice(0,msgUi.limit).map(r=>{const i=list.indexOf(r),on=isSel(r),mob=Care.isMobile(r.phone);
      return `<div class="msg ${r.sent?'sent':''}"><button class="cb ${on?'on':''}" data-msel="${i}" ${mob?'':'disabled title="휴대폰 번호가 아닙니다"'}>${ico('check',13,3)}</button><div class="msg-body">
        <div class="msg-top"><div class="li-main" data-card="${r.p.id}"><div class="li-title">${esc(r.label)} <span class="faint">${esc(r.title||'')}</span>${r.house?'':pMeta(r.p)}${r.sent?' <span class="tg green">보냄</span>':''}</div>
          <div class="li-meta">${r.dday!=null?dateChip(r.dday,r.date):''}${(r.tags||[]).map(tagHtml).join('')}${esc(r.sub||'')}${r.phone?' · '+esc(r.phone):' · <span class="warn">연락처 없음</span>'}</div></div>
          <div class="li-acts"><button class="small" data-mcopy="${i}">${ico('copy',13)} 복사</button>${r.phone?`<a class="btnlike" data-ext="1" data-sent="${esc(r.key)}" data-pid="${esc(r.p.id)}" data-ev="${esc(ev==='__custom'?'인사':ev)}" data-name="${esc(r.label)}" data-text="${esc(r.text)}" href="${esc(smsHref(r.phone,r.text))}" target="_top" data-mi="${i}">${ico('msg',13)} 메시지 앱</a>`:''}<button class="small ghost" data-mverse="${i}" title="이 분께 넣을 말씀 바꾸기">말씀${msgUi.vper[r.key]?' ✓':''}</button><button class="small ghost" data-msent="${i}">${r.sent?'보냄 취소':'보냄 표시'}</button></div></div>
        <textarea class="msg-text" data-medit="${i}" rows="3">${esc(r.text)}</textarea><div class="msg-foot">${smsLen(r.text)}${r.verse?`<span class="faint">말씀 ${esc(r.verse.ref)}</span>`:''}</div></div></div>`;}).join('')+(shown.length>msgUi.limit?`<button class="morebtn" id="msgMore">${shown.length-msgUi.limit}명 더 보기</button>`:'')
      :`<div class="empty">${S.people.length?'조건에 맞는 분이 없습니다.':'명단을 먼저 올려 주세요.'}</div>`}</div>`;
  view.innerHTML=`<div class="page-head"><div><h1>문자 보내기</h1><div class="sub">왼쪽에서 행사와 대상을 고르면, 오른쪽에 받는 분마다 문자가 만들어집니다.</div></div></div><div class="msgcols">${L}<div>${R}</div></div>`;
  autoGrow();bindCare(view);bindExtLinks(view);
  // 4.1.8: 고른 뒤에도 왼쪽 칸·오른쪽 명단의 스크롤 자리를 그대로 (위로 튀지 않게)
  const keep=fn=>{const st=view.querySelector('.msgcols .stick'),se=document.scrollingElement,y=view.scrollTop,ly=st?st.scrollTop:0,wy=se?se.scrollTop:0;fn();view.scrollTop=y;if(se)se.scrollTop=wy;const st2=view.querySelector('.msgcols .stick');if(st2)st2.scrollTop=ly;};
  const rerender=()=>keep(()=>{if(tab==='message')renderMessage();});
  const reset=()=>{msgUi.sel={};msgUi.limit=100;};
  $$('[data-mev]').forEach(b=>b.onclick=()=>{msgUi.event=b.dataset.mev;msgUi.edits={};msgUi.vper={};msgUi.all=false;if(!focus.length)reset();if(msgUi.verse.v)msgUi.verse={mode:'auto'};rerender();});
  $$('[data-mtpl]').forEach(b=>b.onclick=()=>{msgUi.tplPick[ev]=b.dataset.mtpl;msgUi.edits={};rerender();});
  $$('[data-aud]').forEach(b=>b.onclick=()=>{msgUi.aud=b.dataset.aud;reset();rerender();});
  $$('[data-mmode]').forEach(b=>b.onclick=()=>{msgUi.mode=b.dataset.mmode;msgUi.edits={};reset();rerender();});
  $$('[data-vm]').forEach(b=>b.onclick=()=>{msgUi.verse={mode:b.dataset.vm,pick:null};msgUi.edits={};msgUi.vper={};rerender();});
  const vf=$('#vFind');if(vf)vf.onclick=()=>verseChooser({ev:ev==='__custom'?'기본':ev,tags:[],cur:vm.v,allowNone:false,onPick:v=>{if(v&&v!=='none'){msgUi.verse={mode:'one',v};msgUi.edits={};msgUi.vper={};rerender();}}});
  $$('[data-mverse]').forEach(b=>b.onclick=()=>{const r=list[+b.dataset.mverse];verseChooser({ev:ev==='__custom'?'기본':ev,tags:r.tags,who:r.label,cur:r.verse,allowAuto:true,onPick:v=>{if(v===null)delete msgUi.vper[r.key];else msgUi.vper[r.key]=v;delete msgUi.edits[r.key];rerender();}});});
  const mg=$('#mGroup');if(mg)mg.onchange=e=>{msgUi.group=e.target.value;reset();rerender();};
  const mt=$('#mTag');if(mt)mt.onchange=e=>{msgUi.tag=e.target.value;reset();rerender();};
  const ma=$('#mAll');if(ma)ma.onclick=e=>{e.preventDefault();msgUi.all=!msgUi.all;reset();rerender();};
  const fo=$('#mFocusOff');if(fo)fo.onclick=e=>{e.preventDefault();msgUi.focus=null;reset();rerender();};
  const ap=$('#mApply');if(ap)ap.onclick=()=>{msgUi.custom=$('#mCustom').value;msgUi.edits={};rerender();};
  const mc=$('#mCustom');if(mc)mc.oninput=()=>{msgUi.custom=mc.value;};
  const stp=$('#mSaveTpl');if(stp)stp.onclick=()=>{msgUi.custom=$('#mCustom').value;if(typeof tplForm==='function')tplForm({event:'',tag:'',text:msgUi.custom});else tplManager(ev);};
  const ms=$('#msgSearch');if(ms)ms.oninput=debounce(e=>{msgUi.search=e.target.value;msgUi.limit=100;if(tab!=='message')return;renderMessage();const s2=$('#msgSearch');if(s2){s2.focus();s2.setSelectionRange(s2.value.length,s2.value.length);}},200);
  const more=$('#msgMore');if(more)more.onclick=()=>{msgUi.limit+=100;rerender();};
  $('#selAll').onclick=e=>{e.preventDefault();shown.forEach(r=>{if(Care.isMobile(r.phone))msgUi.sel[r.key]=true;});rerender();};
  $('#selNone').onclick=e=>{e.preventDefault();list.forEach(r=>msgUi.sel[r.key]=false);rerender();};
  $$('[data-msel]').forEach(b=>b.onclick=()=>{const r=list[+b.dataset.msel];msgUi.sel[r.key]=!isSel(r);rerender();});
  $$('[data-medit]').forEach(t=>t.addEventListener('input',()=>{const r=list[+t.dataset.medit];msgUi.edits[r.key]=t.value;r.text=t.value;const f=t.nextElementSibling;if(f&&f.firstElementChild)f.firstElementChild.outerHTML=smsLen(t.value);const a=view.querySelector(`a[data-mi="${t.dataset.medit}"]`);if(a){a.dataset.text=t.value;a.href=smsHref(r.phone,t.value);}}));
  $$('[data-mcopy]').forEach(b=>b.onclick=async()=>{const r=list[+b.dataset.mcopy];if(await copyText(r.text))toast('복사했습니다');});
  $$('[data-msent]').forEach(b=>b.onclick=()=>{const r=list[+b.dataset.msent];act('msg.sent',{items:[{key:r.key,personId:r.sent?'':r.p.id}],event:ev,on:!r.sent});});
  $('#tplMan').onclick=()=>tplManager(ev);
  const sg=$('#messageSignature');if(sg)sg.onclick=()=>window.PastoralUI.openSettings('care');
  const an=$('#audNew');if(an)an.onclick=()=>audForm(null);
  const ae=$('#audEdit');if(ae)ae.onclick=e=>{e.preventDefault();audForm(audList().find(a=>a.id===msgUi.aud));};
  const items=()=>list.filter(isSel).map(r=>({key:r.key,personId:r.p.id,label:r.label,phone:r.phone,text:r.text}));
  const evName = ev === '__custom' ? '인사' : ev;
  const afterBulk = xs => setTimeout(() => {
    modal(`<h3>보낸 다음 ${xs.length}명을 '보냄'으로 표시할까요?</h3><p class="muted">표시해 두면 다음에 같은 문자를 겹쳐 보내지 않습니다.</p><div class="btns"><button id="mCancel">나중에</button><button class="primary" id="mOk">보냄 표시</button></div>`);
    $('#mCancel').onclick = closeModal; $('#mOk').onclick = () => { closeModal(); act('msg.sent', { items: xs, event: evName }).then(() => toast(`${xs.length}명 보냄으로 표시했습니다`)); };
  }, 500);
  const bc = $('#bulkCopy'); if (bc) bc.onclick = async () => { const xs = items(); if (!xs.length) return; await copyText(Care.appleScript(xs, evName));
    modal(`<h3>스크립트를 복사했습니다</h3><div class="card" style="line-height:1.9">1. 맥에서 <b>스크립트 편집기</b>를 엽니다 (Spotlight에서 "스크립트 편집기")<br>2. 새 문서에 <b>⌘V</b>로 붙여 넣습니다<br>3. ▶ <b>실행</b>을 누르면 메시지 앱으로 차례대로 보냅니다<br><span class="faint">처음 한 번은 "메시지 앱 제어 허용"을 물어봅니다. 허용해 주세요.</span></div><div class="btns"><button class="primary" id="mOk">확인</button></div>`);
    $('#mOk').onclick = () => { closeModal(); afterBulk(xs); }; };
  const bd = $('#bulkDl'); if (bd) bd.onclick = () => { const xs = items(); if (!xs.length) return;
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([Care.appleScript(xs, evName)], { type: 'text/plain;charset=utf-8' })); a.download = `shepherds-desk-문자-${today.replace(/-/g, '')}.applescript`;
    document.body.appendChild(a); a.click(); a.remove(); toast('파일을 받았습니다 · 맥에서 열어 ▶ 실행'); afterBulk(xs); };
  const bs = $('#bulkSend'); if (bs) bs.onclick = () => { const xs = items(); if (!xs.length) return;
    modal(`<h3>메시지 앱으로 ${xs.length}명에게 보낼까요?</h3><p class="muted">'${esc(evName)}' 문자를 한 분에 1.5초씩 차례대로 보냅니다 (약 ${Math.ceil(xs.length * 1.6)}초). 보내는 동안 메시지 앱을 닫지 마세요. 처음 한 번은 "메시지 제어 허용"을 물어봅니다.</p>
      <div class="cm-prev" style="max-height:160px;overflow:auto">${xs.slice(0, 3).map(x => `<b>${esc(x.label)}</b>\n${esc(x.text)}`).join('\n\n')}${xs.length > 3 ? `\n\n… 외 ${xs.length - 3}명` : ''}</div>
      <div class="btns"><button id="mCancel">취소</button><button class="primary" id="mOk">${ico('send', 14)} 보내기</button></div>`);
    $('#mCancel').onclick = closeModal;
    $('#mOk').onclick = async () => {
      $('#mOk').disabled = true; $('#mOk').textContent = '보내는 중…';
      const r = await (window.sdLocal && window.sdLocal.sendMessages ? window.sdLocal.sendMessages({ list: xs, title: evName }) : sd.sendMessages({ list: xs, title: evName }));
      closeModal();
      if (!r || r.error) { modal(`<h3>보내지 못했습니다</h3><p class="muted">${esc((r && r.error) || '알 수 없는 문제')}</p><p class="faint">시스템 설정 → 개인정보 보호 및 보안 → 자동화에서 Shepherd's Desk가 '메시지'를 제어하도록 켜 주세요. 또는 [스크립트 복사]로 보내실 수 있습니다.</p><div class="btns"><button class="primary" id="mOk">확인</button></div>`); $('#mOk').onclick = closeModal; return; }
      const failed = new Set(r.failed || []), ok = xs.filter(x => !failed.has(x.label));
      if (ok.length) await act('msg.sent', { items: ok, event: evName });
      modal(`<h3>${r.sent}건을 보냈습니다</h3>${failed.size ? `<p class="warn">보내지 못한 분: ${esc([...failed].join(', '))}</p>` : '<p class="muted">보낸 분은 \'보냄\'으로 표시했습니다.</p>'}<div class="btns"><button class="primary" id="mOk">확인</button></div>`); $('#mOk').onclick = closeModal;
    };
  };
  if(window.PastoralUI)PastoralUI.afterRender();
}
function autoGrow(root) { $$('textarea.msg-text', root || view).forEach(t => { t.style.height = 'auto'; t.style.height = (t.scrollHeight + 4) + 'px'; }); }
document.addEventListener('input', e => { if (e.target.classList && e.target.classList.contains('msg-text')) { e.target.style.height = 'auto'; e.target.style.height = (e.target.scrollHeight + 4) + 'px'; } });

// ── 문구 관리 ──
function tplManager(ev) {
  const c = CC(), evs = Care.events(c), cur = ev && ev !== '__custom' ? ev : evs[0];
  const ts = c.templates.filter(t => t.event === cur);
  modal(`<h3>문구 관리</h3><div class="chips wrap">${evs.map(e => `<button class="chip ${e === cur ? 'on' : ''}" data-te="${esc(e)}">${esc(e)}<span class="n">${c.templates.filter(t => t.event === e).length}</span></button>`).join('')}</div>
    <p class="faint" style="font-size:12.5px">같은 행사에 상황태그별 문구를 두면 (예: 생일 · 환우) 그 태그가 있는 분께 먼저 쓰입니다. 비운 태그는 모든 분께.</p>
    <div class="tlist2">${ts.map(t => `<div class="trow" data-tid="${t.id}"><div class="row"><b>${esc(t.event)}</b>${t.name ? `<span class="tg gold">${esc(t.name)}</span>` : ''}${t.tag ? tagHtml(t.tag) : '<span class="faint" style="font-size:12px">모든 분</span>'}<span class="grow"></span><button class="ghost small">${ico('pen', 13)} 고치기</button></div><div class="cm-prev sm">${esc(t.text)}</div></div>`).join('')}</div>
    <div class="btns"><button id="tNewEv">+ 새 행사</button><button id="tNew">+ ${esc(cur)} 문구 추가</button><span class="grow"></span><button class="primary" id="mOk">닫기</button></div>`);
  $('#modal .box').classList.add('wide');
  $$('[data-te]').forEach(b => b.onclick = () => tplManager(b.dataset.te));
  $$('[data-tid]').forEach(b => b.onclick = () => tplForm(c.templates.find(t => t.id === b.dataset.tid)));
  $('#tNew').onclick = () => tplForm({ event: cur, tag: '', text: '{호칭}, \n- {서명}' });
  $('#tNewEv').onclick = () => tplForm({ event: '', tag: '', text: '{호칭}, \n- {서명}' });
  $('#mOk').onclick = closeModal;
}
function tplForm(t) {
  const c = CC(), tags = [...new Set(c.tags.map(x => x.name).concat(['어르신', '고령 어르신', '새가족']))];
  modal(`<h3>${t.id ? '문구 고치기' : '문구 추가'}</h3><div class="form"><label>행사</label><input type="text" id="tfE" list="tfEs" value="${esc(t.event || '')}" placeholder="예) 생일, 성탄, 개업 축하"><datalist id="tfEs">${Care.events(c).map(e => `<option value="${esc(e)}">`).join('')}</datalist>
    <label>상황태그</label><input type="text" id="tfT" list="tfTs" value="${esc(t.tag || '')}" placeholder="비우면 모든 분">
    <label>문구 이름</label><input type="text" id="tfNm" value="${esc(t.name || '')}" placeholder="예) 짧게 · 정성껏 · 격식 (같은 행사에 여러 문구일 때)"><datalist id="tfTs">${tags.map(e => `<option value="${esc(e)}">`).join('')}</datalist>
    <label class="full">문구 <span class="faint">{호칭} {이름} {직분} {가정} {교회} {${esc(gName())}} {서명} {말씀}</span></label><textarea class="full" id="tfX" rows="6">${esc(t.text || '')}</textarea></div>
    <p class="faint" style="font-size:12px">말씀은 서명(- 로 시작하는 마지막 줄) 바로 위에 들어갑니다. {말씀}을 쓰면 그 자리에 들어갑니다.</p>
    <div class="btns">${t.id ? '<button class="danger" id="tfDel">삭제</button>' : ''}<span class="grow"></span><button id="mCancel">취소</button><button class="primary" id="mOk">저장</button></div>`);
  $('#mCancel').onclick = () => tplManager(t.event);
  const d = $('#tfDel'); if (d) d.onclick = () => careSave({ list: 'templates', remove: t.id }).then(() => tplManager(t.event));
  $('#mOk').onclick = async () => {
    const it = { id: t.id, event: $('#tfE').value.trim(), tag: $('#tfT').value.trim(), name: $('#tfNm').value.trim(), text: $('#tfX').value.trim() };
    if (!it.event || !it.text) return toast('행사와 문구를 넣어 주세요');
    await careSave({ list: 'templates', item: it }); msgUi.edits = {}; if (msgUi.event === '__custom') msgUi.event = it.event; toast('저장했습니다'); tplManager(it.event);
  };
}

// ── 보낼 대상 (조건 묶음) ──
let AUDD = null;
function audForm(a) {
  AUDD = { id: a && a.id || '', name: a && a.name || '', rule: JSON.parse(JSON.stringify(a && a.rule || {})) };
  drawAud();
}
function audPresets() {
  const T = Object.keys(distinct(p => Care.titleOf(p, CC())));
  const pick = ws => T.filter(t => ws.some(w => t.includes(w)));
  const out = [];
  const el = pick(['원로장로', '은퇴장로', '협동장로']); if (el.length) out.push(['원로 장로님', { titles: el }]);
  const kw = pick(['원로권사', '은퇴권사', '명예권사']); if (kw.length) out.push(['원로·은퇴·명예 권사님', { titles: kw }]);
  out.push(['오래 연락 못 드린 분', { lastDays: 180, noRecord: true }], ['80세 이상 어르신', { ageMin: 80 }], ['환우 가정', { tags: ['환우'] }], ['유족 가정', { tags: ['유족'] }], ['정착 중인 새가족', { nf: true }]);
  return out;
}
function drawAud() {
  const c = CC(), today = TODAY(), r = AUDD.rule;
  const chip = (f, v, n) => `<button class="chip ${(r[f] || []).includes(v) ? 'on' : ''}" data-af="${f}" data-av="${esc(v)}">${esc(v)}<span class="n">${n}</span></button>`;
  const titles = Object.entries(distinct(p => Care.titleOf(p, c))).sort((a, b) => titleRank(a[0]) - titleRank(b[0]));
  const groups = Object.entries(distinct(p => p.group)).sort((a, b) => a[0].localeCompare(b[0], 'ko', { numeric: true }));
  const tags = Object.entries(distinct(p => Care.allTags(p, c, today))).sort();
  const ctx = { c, today, T: Care.touchIndex(S) }, hit = S.people.filter(p => !p.hidden && Care.matchRule(p, r, ctx));
  modal(`<h3>${AUDD.id ? '보낼 대상 고치기' : '보낼 대상 만들기'}</h3>
    ${AUDD.id ? '' : `<div class="flabel">빠르게 시작</div><div class="chips wrap">${audPresets().map(([n, x], i) => `<button class="chip ghost" data-ap="${i}">${esc(n)}</button>`).join('')}</div>`}
    <div class="flabel">이름</div><input type="text" id="aName" value="${esc(AUDD.name)}" placeholder="예) 원로 권사님, 2교구 어르신" style="width:100%">
    <div class="flabel">직분</div><div class="chips wrap">${titles.map(([t, n]) => chip('titles', t, n)).join('')}</div>
    <div class="flabel">${esc(gName())}</div><div class="chips wrap scrolly">${groups.map(([g, n]) => chip('groups', g, n)).join('')}</div>
    <div class="flabel">상황태그</div><div class="chips wrap">${tags.map(([t, n]) => chip('tags', t, n)).join('') || '<span class="faint">태그가 없습니다</span>'}</div>
    <div class="row2"><div><div class="flabel">나이 (만)</div><div class="row"><input type="number" id="aMin" value="${esc(r.ageMin || '')}" placeholder="이상" style="width:80px"> ~ <input type="number" id="aMax" value="${esc(r.ageMax || '')}" placeholder="이하" style="width:80px"></div></div>
      <div><div class="flabel">성별</div><div class="seg wide">${[['', '모두'], ['남', '남'], ['여', '여']].map(([v, l]) => `<button class="${(r.gender || '') === v ? 'on' : ''}" data-ag="${v}">${l}</button>`).join('')}</div></div></div>
    <div class="row" style="flex-wrap:wrap;margin-top:10px"><label class="cap-opt">마지막 연락이 <input type="number" id="aLast" value="${esc(r.lastDays || '')}" style="width:70px"> 일 넘은 분</label><label class="cap-opt"><input type="checkbox" id="aNf" ${r.nf ? 'checked' : ''}> 정착 중인 새가족만</label></div>
    <div class="hint" style="margin-top:12px"><b>${hit.length}명</b> · ${esc(Care.ruleSummary(r))}${hit.length ? ' — ' + hit.slice(0, 8).map(p => esc(p.name)).join(', ') + (hit.length > 8 ? ' …' : '') : ''}</div>
    <div class="btns">${AUDD.id ? '<button class="danger" id="aDel">삭제</button>' : ''}<span class="grow"></span><button id="mCancel">취소</button><button id="aTmp">이번만 쓰기</button><button class="primary" id="aSave">저장</button></div>`);
  $('#modal .box').classList.add('wide');
  const pull = () => { AUDD.name = $('#aName').value; r.ageMin = $('#aMin').value.trim(); r.ageMax = $('#aMax').value.trim(); r.lastDays = $('#aLast').value.trim(); r.nf = $('#aNf').checked; if (r.lastDays) r.noRecord = true; };
  $$('[data-af]').forEach(b => b.onclick = () => { pull(); const f = b.dataset.af, v = b.dataset.av, s = new Set(r[f] || []); s.has(v) ? s.delete(v) : s.add(v); r[f] = [...s]; drawAud(); });
  $$('[data-ag]').forEach(b => b.onclick = () => { pull(); r.gender = b.dataset.ag; drawAud(); });
  $$('[data-ap]').forEach(b => b.onclick = () => { const [n, x] = audPresets()[+b.dataset.ap]; AUDD.name = n; AUDD.rule = JSON.parse(JSON.stringify(x)); drawAud(); });
  ['#aMin', '#aMax', '#aLast'].forEach(id => $(id).onchange = () => { pull(); drawAud(); }); $('#aNf').onchange = () => { pull(); drawAud(); };
  $('#mCancel').onclick = closeModal;
  $('#aTmp').onclick = () => { pull(); msgUi.audTmp = JSON.parse(JSON.stringify(r)); msgUi.aud = 'tmp'; msgUi.sel = {}; closeModal(); render(true); };
  $('#aSave').onclick = async () => { pull(); if (!AUDD.name.trim()) return toast('이름을 넣어 주세요'); const it = await careSave({ list: 'audiences', item: { id: AUDD.id || undefined, name: AUDD.name.trim(), rule: r } }); msgUi.aud = (it && it.id) || AUDD.id; msgUi.sel = {}; closeModal(); toast('저장했습니다'); };
  const d = $('#aDel'); if (d) d.onclick = () => careSave({ list: 'audiences', remove: AUDD.id }).then(() => { msgUi.aud = ''; closeModal(); });
}

// ── 상황별 말씀 (말씀 화면 안) ──
const vsUi = { sit: '', q: '' };
function renderVerseSits(box) {
  const c = CC(), V = c.verses, sits = [...new Set(['기본'].concat(Care.events(c)).concat(V.map(v => v.sit)))];
  if (!vsUi.sit || !sits.includes(vsUi.sit)) vsUi.sit = sits[0];
  const q = vsUi.q.replace(/\s/g, ''), list = q ? V.filter(v => (v.ref + v.text + v.sit + v.tag).replace(/\s/g, '').includes(q)) : V.filter(v => v.sit === vsUi.sit);
  const groups = [...new Set(list.map(v => v.tag || '모두'))];
  box.innerHTML = `<div class="toolbar"><input type="search" id="vsQ" placeholder="구절이나 낱말로 찾기 (예: 시편 23, 위로)" value="${esc(vsUi.q)}" style="width:min(360px,100%)"><span class="faint" style="font-size:12.5px">상황태그 말씀이 먼저 쓰이고, 없으면 그 상황 말씀, 그다음 '기본' 말씀이 쓰입니다</span></div>
    <div class="vcols"><div class="list stick">${sits.map(x => { const n = V.filter(v => v.sit === x).length; return `<div class="li vs ${x === vsUi.sit && !q ? 'on' : ''}" data-vsit="${esc(x)}"><div class="li-main"><div class="li-title">${esc(x)}</div></div><span class="faint" style="font-size:12px">${n || '기본'}</span></div>`; }).join('')}</div>
      <div><div class="sec-h"><h2>${q ? `"${esc(vsUi.q)}" 찾기 · ${list.length}개` : `${esc(vsUi.sit)} · ${list.length}개`}</h2>${q ? '' : `<button class="small primary" data-vedit="" data-sit="${esc(vsUi.sit)}">${ico('plus', 14, 2.2)} 말씀 추가</button>`}</div>
        ${list.length ? groups.map(g => `<div class="cap" style="padding:10px 2px 6px">${g === '모두' ? '모든 분께' : esc(g) + ' 태그가 있는 분께'}</div><div class="vgrid">${list.filter(v => (v.tag || '모두') === g).map(v => `<div class="vitem"><div class="vref"><b>${esc(v.ref)}</b>${q ? `<span class="faint" style="font-size:12px">${esc(v.sit)}</span>` : ''}<span class="vacts"><button class="ib" data-vcopy="${v.id}" title="복사">${ico('copy', 14)}</button><button class="ib" data-vedit="${v.id}" title="고치기">${ico('pen', 14)}</button></span></div><p>${esc(v.text)}</p></div>`).join('')}</div>`).join('')
          : `<div class="list"><div class="empty">${q ? '찾는 말씀이 없습니다.' : "이 상황에는 아직 말씀이 없어 '기본' 말씀이 쓰입니다."}</div></div>`}</div></div>`;
  $$('[data-vsit]', box).forEach(b => b.onclick = () => { vsUi.sit = b.dataset.vsit; vsUi.q = ''; render(true); });
  const qi = $('#vsQ'); qi.addEventListener('input', debounce(() => { vsUi.q = qi.value; render(true); const n = $('#vsQ'); n.focus(); n.setSelectionRange(n.value.length, n.value.length); }, 300));
  $$('[data-vcopy]', box).forEach(b => b.onclick = async () => { const v = V.find(x => x.id === b.dataset.vcopy); if (await copyText(`${v.text} (${v.ref})`)) toast('복사했습니다'); });
  $$('[data-vedit]', box).forEach(b => b.onclick = () => verseForm(b.dataset.vedit ? V.find(x => x.id === b.dataset.vedit) : { sit: b.dataset.sit || vsUi.sit, tag: '', ref: '', text: '' }));
}
function verseForm(v) {
  const c = CC(), sits = [...new Set(['기본'].concat(Care.events(c)).concat(c.verses.map(x => x.sit)))], tags = [...new Set(c.tags.map(x => x.name).concat(['어르신', '고령 어르신', '새가족']))];
  const lib = allVerses(S).map(x => x.ref);
  modal(`<h3>${v.id ? '말씀 고치기' : '말씀 추가'}</h3><div class="form"><label>상황</label><input type="text" id="vfS" list="vfSs" value="${esc(v.sit || '')}"><datalist id="vfSs">${sits.map(e => `<option value="${esc(e)}">`).join('')}</datalist>
    <label>상황태그</label><input type="text" id="vfT" list="vfTs" value="${esc(v.tag || '')}" placeholder="비우면 모두"><datalist id="vfTs">${tags.map(e => `<option value="${esc(e)}">`).join('')}</datalist>
    <label>구절</label><input type="text" id="vfR" list="vfRs" value="${esc(v.ref || '')}" placeholder="예) 시편 23:1 · 암송 구절 이름을 고르면 본문이 채워집니다"><datalist id="vfRs">${lib.map(e => `<option value="${esc(e)}">`).join('')}</datalist>
    <label class="full">본문 <span class="faint">개역개정</span></label><textarea class="full" id="vfX" rows="5">${esc(v.text || '')}</textarea></div>
    <div class="btns">${v.id ? '<button class="danger" id="vfDel">삭제</button>' : ''}<span class="grow"></span><button id="mCancel">취소</button><button class="primary" id="mOk">저장</button></div>`);
  $('#vfR').onchange = () => { if ($('#vfX').value.trim()) return; const hit = allVerses(S).find(x => x.ref === $('#vfR').value.trim()); if (hit) $('#vfX').value = hit.text; };
  $('#mCancel').onclick = closeModal;
  const d = $('#vfDel'); if (d) d.onclick = () => careSave({ list: 'verses', remove: v.id }).then(closeModal);
  $('#mOk').onclick = async () => { const it = { id: v.id, sit: $('#vfS').value.trim(), tag: $('#vfT').value.trim(), ref: $('#vfR').value.trim(), text: $('#vfX').value.trim() };
    if (!it.sit || !it.text) return toast('상황과 본문을 넣어 주세요'); await careSave({ list: 'verses', item: it }); vsUi.sit = it.sit; msgUi.edits = {}; closeModal(); toast('저장했습니다'); };
}

// Shepherd's Desk 3.4 — 오늘 화면 꾸미기 (카드 끌어 옮기기 · 숨기기 · 접기 · 미리 만든 배치)
// 기기마다 따로 저장 (localStorage) — 맥미니 4K는 두 칸, 아이폰은 한 칸이라서
const TodayLayout = (() => {
  const KEY = 'sd.todayLayout';
  const NAMES = { cap: '빠른 메모 입력', word: '이번 주 외울 말씀', habits: '오늘의 루틴', care: '오늘 확인할 돌봄', events: '오늘 일정', upcoming: '다가오는 일정', todos: '할 일', pinned: '고정 메모' };
  const PRESETS = {
    '처음대로':{top:['cap'],left:['events'],right:['todos'],bottom:['care','word','habits'],hidden:['upcoming','pinned'],collapsed:['word','habits']},
    '목양 중심':{top:['cap'],left:['events'],right:['todos'],bottom:['care','word','habits'],hidden:['upcoming','pinned'],collapsed:['word','habits']},
    '일정 중심':{top:['cap'],left:['events','upcoming'],right:['todos'],bottom:['care','word','habits'],hidden:['pinned'],collapsed:['word','habits']},
    '간단히':{top:[],left:['events'],right:['todos'],bottom:['care'],hidden:['cap','word','habits','upcoming','pinned'],collapsed:[]}
  };
  const ZONES=[['top','위'],['left','왼쪽'],['right','오른쪽'],['bottom','아래']];
  let editing = false;
  const clone = x => JSON.parse(JSON.stringify(x));
  function get() {
    let L; try { L = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (_) { L = null; }
    L = Object.assign({ top: [], left: [], right: [], bottom: [], hidden: [], collapsed: [] }, L || clone(PRESETS['처음대로']));
    // 새로 생긴 카드는 처음 자리로
    const all = new Set([...L.top, ...L.left, ...L.right, ...L.bottom, ...L.hidden]), def = PRESETS['처음대로'];
    for (const z of ['top', 'left', 'right', 'bottom']) for (const id of def[z]) if (!all.has(id)) { L[z].push(id); all.add(id); }
    for(const id of def.hidden)if(!all.has(id)){L.hidden.push(id);all.add(id);}
    for (const z of ['top', 'left', 'right', 'bottom', 'hidden']) L[z] = L[z].filter(id => NAMES[id]);
    return L;
  }
  function set(L) { try { localStorage.setItem(KEY, JSON.stringify(L)); } catch (_) {} }
  function place(view, CARDS) {
    const L = get();
    for (const [z] of ZONES) {
      const box = view.querySelector(`.tz[data-zone="${z}"]`); if (!box) continue;
      box.innerHTML = L[z].map(id => CARDS[id] ? `<div class="tcard ${L.collapsed.includes(id) ? 'collapsed' : ''}" data-cid="${id}">${CARDS[id]}</div>` : (editing ? `<div class="tcard empty-card" data-cid="${id}"><div class="card"><h2>${NAMES[id]}</h2><div class="empty">오늘은 보여 줄 내용이 없는 카드입니다.</div></div></div>` : '')).join('')
        + (editing ? `<div class="tz-drop">여기로 끌어 놓기 · ${ZONES.find(x => x[0] === z)[1]}</div>` : '');
    }
    const ed = view.querySelector('#tzEdit');
    if (ed) ed.innerHTML = editing ? `<div class="tz-panel"><div class="row" style="flex-wrap:wrap"><b>화면 꾸미기</b><span class="faint" style="font-size:12.5px">카드를 ⠿로 끌어 옮기거나 ▲▼·칸 단추로 바꾸세요. 이 기기에만 저장됩니다.</span><span class="grow"></span><button class="primary small" id="tzDone">완료</button></div>
      <div class="row" style="flex-wrap:wrap;margin-top:8px"><span class="faint" style="font-size:12.5px">미리 만든 배치</span>${Object.keys(PRESETS).map(k => `<button class="small" data-tzp="${k}">${k}</button>`).join('')}</div>
      ${L.hidden.length ? `<div class="row" style="flex-wrap:wrap;margin-top:8px"><span class="faint" style="font-size:12.5px">숨긴 카드</span>${L.hidden.map(id => `<button class="small ghost" data-tzshow="${id}">+ ${NAMES[id]}</button>`).join('')}</div>` : ''}</div>` : '';
    document.body.classList.toggle('tz-editing', editing);
  }
  function move(id, zone, index) {
    const L = get();
    for (const z of ['top', 'left', 'right', 'bottom', 'hidden']) L[z] = L[z].filter(x => x !== id);
    const arr = L[zone]; arr.splice(index == null ? arr.length : Math.max(0, Math.min(index, arr.length)), 0, id);
    set(L);
  }
  function bind(view) {
    const btn = view.querySelector('#tzBtn'); if (btn) { btn.textContent = editing ? '꾸미기 끝내기' : '⠿ 화면 꾸미기'; btn.onclick = () => { editing = !editing; render(true); }; }
    // 접기 (평소에도)
    view.querySelectorAll('.tcard').forEach(tc => {
      const id = tc.dataset.cid, h = tc.querySelector('.card > h2');
      if (h) {
        if (!h.querySelector('.tz-fold')) h.insertAdjacentHTML('afterbegin', `<button class="tz-fold" title="접기·펴기">${tc.classList.contains('collapsed') ? '▸' : '▾'}</button>`);
        h.querySelector('.tz-fold').onclick = e => { e.stopPropagation(); const L = get(); L.collapsed = L.collapsed.includes(id) ? L.collapsed.filter(x => x !== id) : L.collapsed.concat(id); set(L); render(true); };
      }
      if (!editing) return;
      // 편집 도구
      const L = get(), zone = ['top', 'left', 'right', 'bottom'].find(z => L[z].includes(id)), i = L[zone].indexOf(id);
      tc.insertAdjacentHTML('afterbegin', `<div class="tz-tools"><span class="tz-handle" draggable="true" title="끌어서 옮기기">⠿</span><b>${NAMES[id]}</b><span class="grow"></span>
        <button data-tzm="up" ${i || zone !== 'top' ? '' : 'disabled'} title="위로">▲</button><button data-tzm="down" ${i < L[zone].length - 1 || zone !== 'bottom' ? '' : 'disabled'} title="아래로">▼</button>
        <span class="tz-zs">${ZONES.map(([z, l]) => `<button class="${z === zone ? 'on' : ''}" data-tzz="${z}">${l.replace(' (넓게)', '')}</button>`).join('')}</span><button data-tzm="hide" title="숨기기">숨기기</button></div>`);
      tc.querySelectorAll('[data-tzm]').forEach(b => b.onclick = () => {
        const m = b.dataset.tzm;
        if (m === 'hide') { const L2 = get(); for (const z of ['top', 'left', 'right', 'bottom']) L2[z] = L2[z].filter(x => x !== id); L2.hidden.push(id); set(L2); }
        else {   // 칸 끝에서는 앞·뒤 칸으로 넘어감 (아이폰은 위→왼쪽→오른쪽 순서로 한 줄)
          const Z = ['top', 'left', 'right', 'bottom'], zi = Z.indexOf(zone);
          if (m === 'up' && i === 0) move(id, Z[zi - 1]);
          else if (m === 'down' && i === L[zone].length - 1) move(id, Z[zi + 1], 0);
          else move(id, zone, i + (m === 'up' ? -1 : 1));
        }
        render(true);
      });
      tc.querySelectorAll('[data-tzz]').forEach(b => b.onclick = () => { if (b.dataset.tzz !== zone) { move(id, b.dataset.tzz); render(true); } });
      const hd = tc.querySelector('.tz-handle');
      hd.addEventListener('dragstart', e => { e.dataTransfer.setData('text/plain', id); e.dataTransfer.effectAllowed = 'move'; tc.classList.add('dragging'); });
      hd.addEventListener('dragend', () => tc.classList.remove('dragging'));
    });
    if (!editing) return;
    view.querySelectorAll('.tz').forEach(z => {
      z.addEventListener('dragover', e => {
        e.preventDefault(); z.classList.add('over');
        const cards = [...z.querySelectorAll('.tcard:not(.dragging)')];
        const after = cards.find(c => e.clientY < c.getBoundingClientRect().top + c.getBoundingClientRect().height / 2);
        view.querySelectorAll('.tz-mark').forEach(x => x.remove());
        const mk = document.createElement('div'); mk.className = 'tz-mark';
        after ? z.insertBefore(mk, after) : z.insertBefore(mk, z.querySelector('.tz-drop'));
      });
      z.addEventListener('dragleave', e => { if (!z.contains(e.relatedTarget)) { z.classList.remove('over'); z.querySelectorAll('.tz-mark').forEach(x => x.remove()); } });
      z.addEventListener('drop', e => {
        e.preventDefault(); const id = e.dataTransfer.getData('text/plain'); if (!NAMES[id]) return;
        const kids = [...z.children].filter(c => c.classList.contains('tcard') || c.classList.contains('tz-mark'));
        const idx = kids.filter(c => !c.classList.contains('dragging')).findIndex(c => c.classList.contains('tz-mark'));
        move(id, z.dataset.zone, idx < 0 ? null : idx); render(true);
      });
    });
    const d = view.querySelector('#tzDone'); if (d) d.onclick = () => { editing = false; render(true); toast('오늘 화면 배치를 저장했습니다'); };
    view.querySelectorAll('[data-tzp]').forEach(b => b.onclick = () => { const L = get(); const P = clone(PRESETS[b.dataset.tzp]); P.collapsed = L.collapsed; set(P); render(true); toast(`'${b.dataset.tzp}' 배치`); });
    view.querySelectorAll('[data-tzshow]').forEach(b => b.onclick = () => { const id = b.dataset.tzshow, L = get(); L.hidden = L.hidden.filter(x => x !== id); set(L); move(id, PRESETS['처음대로'].top.includes(id) ? 'top' : PRESETS['처음대로'].left.includes(id) ? 'left' : 'right'); render(true); });
  }
  return { get, set, place, bind, NAMES, PRESETS, isEditing: () => editing };
})();



// Shepherd's Desk 웹 — 출퇴근 점검 창, 빠른 메모 (맥 앱의 따로 뜨는 창을 웹에서는 팝업으로)
const CK = { kind: null, open: false };
function checkinModal(kind) {
  CK.kind = kind; CK.open = true;
  modal(`<div class="ckm blink" id="ckWin"><div class="ckhead"><div class="kind" id="ckKind"></div><div class="title" id="ckTitle"></div><div class="when" id="ckWhen"></div></div>
    <div class="ckbody" id="ckBody"></div>
    <div class="ckfoot"><span class="prog" id="ckProg"></span><span class="grow"></span><button id="ckSnooze">10분 뒤 다시</button><button class="primary" id="ckOk">점검 완료</button></div></div>`);
  document.querySelector('#modal .box').classList.add('ckbox');
  $('#ckWin').addEventListener('pointerdown', () => $('#ckWin').classList.remove('blink'));
  const k = ymd(new Date());
  $('#ckSnooze').onclick = async () => { await sd.act('checkin.snooze', { date: k, kind }); CK.open = false; closeModal(); };
  $('#ckOk').onclick = async () => {
    await sd.act('checkin.save', { date: k, kind, complete: true }); CK.open = false;
    $('#ckBody').innerHTML = `<div class="ckfin">${kind === 'in' ? '오늘도 주님과 함께 출발합니다' : '평안히 쉬세요'}<small>${kind === 'in' ? '점검을 마쳤습니다' : '퇴근 점검을 마쳤습니다'}</small></div>`;
    setTimeout(closeModal, 1300);
  };
  drawCK();
}
  function drawCK() {
    const kind = CK.kind; if (!document.querySelector("#modal .ckm")) { CK.open = false; return; }
    if (!S) return;
    const key = () => ymd(new Date()); const rec = () => ((S.checkins[key()] || {})[kind]) || { done: [] };
    const now = new Date(), k = key();
    const plan = Object.assign({}, S.settings.commute.days[now.getDay()], (S.settings.commute.overrides || {})[k] || {});
    const items = S.settings.checks[kind].filter(Boolean);
    const done = rec().done || [];
    const events = Cal.expand(S.events, k, k).filter(o => !o.allDay);
    const habits = (S.settings.habits || []).filter(h => h.days.includes(now.getDay()));
    const hlog = (S.habitLog || {})[k] || {};
    let planDay = null; for (let d = 1; d <= 6; d++) { if (!S.settings.commute.days[d].off) { planDay = d; break; } }
    const open = S.todos.filter(t => !t.done);
    const left = open.filter(t => t.due && t.due <= k && !t.follow);
    const follows = open.filter(t => t.follow && t.due && t.due <= k);
    const visitsToday = S.visits.filter(v => v.date === k);
    $('#ckKind').textContent = kind === 'in' ? '출근 점검' : '퇴근 점검';
    $('#ckTitle').textContent = kind === 'in' ? '좋은 아침입니다, 목사님' : '오늘도 수고 많으셨습니다';
    $('#ckWhen').textContent = `${now.getMonth() + 1}월 ${now.getDate()}일 ${DAYS[now.getDay()]}요일 · ${kind === 'in' ? '출근' : '퇴근'} ${plan.off ? '휴무일' : plan[kind]}`;
    $('#ckSnooze').textContent = `${S.settings.commute.repeatMin}분 뒤 다시`;
    const evLi = e => `<div class="li"><span class="tm">${fmtTime(e.start)}</span><span class="grow">${esc(e.title)}${e.end ? ` <span class="faint">~${e.end.slice(11)}</span>` : ''}${e.place ? ` <span class="faint">· ${esc(e.place)}</span>` : ''}</span></div>`;
    const habLi = h => `<div class="li ${hlog[h.id] ? 'done' : ''}"><input type="checkbox" data-hab="${h.id}" ${hlog[h.id] ? 'checked' : ''}><span class="grow">${esc(h.name)}</span></div>`;
    const tdLi = t => `<div class="li ${t.done ? 'done' : ''}"><input type="checkbox" data-td="${t.id}" ${t.done ? 'checked' : ''}><span class="grow">${esc(t.text)} ${t.due < k ? `<span class="chip red">${relDue(t.due)}</span>` : ''}</span>
      ${kind === 'out' ? `<button class="ghost small" data-tm="${t.id}">내일로</button>` : ''}${t.personId ? `<button class="ghost small" data-p="${t.personId}">카드</button>` : ''}</div>`;
    let html = '';
    if (kind === 'in') {
      if (now.getDay() === planDay) html += `<div class="hint" style="margin-top:12px"><span class="grow"><b>이번 주 첫 출근입니다.</b> 지난주 못 한 일과 이번 주 예배 준비를 시간표에 놓아 보세요.</span><button class="small" id="weekPlan">이번 주 계획</button></div>`;
      html += `<div class="sec"><h3>오늘 일정 <span class="chip">${events.length}</span></h3>${events.length ? events.map(evLi).join('') : '<div class="empty">오늘 등록된 일정이 없습니다.</div>'}</div>`;
      if (habits.length) html += `<div class="sec"><h3>오늘의 루틴</h3>${habits.map(habLi).join('')}</div>`;
      html += `<div class="sec"><h3>연락할 성도 <span class="chip gold">${follows.length}</span></h3>${follows.length ? follows.map(tdLi).join('') : '<div class="empty">오늘 후속 연락할 성도가 없습니다.</div>'}</div>`;
      if (window.Care) { const cb = Care.brief(S, k, 6); if (cb.items.length || cb.line) html += `<div class="sec"><h3>오늘 돌봄 <span class="chip gold">${cb.items.length + cb.more}</span><span class="grow"></span><button class="ghost small" data-care="1">돌봄 알림판</button></h3>${cb.items.map(x => `<div class="li"><span class="grow"><b>${esc(x.name)}</b>${x.meta ? ` <span class="faint">(${esc(x.meta)})</span>` : ''} <span class="faint">${esc(x.why)}</span></span><button class="ghost small" data-p="${x.pid}">카드</button></div>`).join('')}${cb.more ? `<div class="faint" style="font-size:12px">외 ${cb.more}명</div>` : ''}${!cb.items.length ? `<div class="empty">${esc(cb.line)}</div>` : ''}</div>`; }
      html += `<div class="sec"><h3>오늘까지 할 일 <span class="chip">${left.length}</span></h3>${left.length ? left.map(tdLi).join('') : '<div class="empty">밀린 할 일이 없습니다.</div>'}</div>`;
    } else {
      const visitEvents = events.filter(e => evIds(e).length && (e.category === '심방' || /심방/.test(e.title)) && parseLocal(e.start) < now && evIds(e).some(id => !visitsToday.some(v => v.personId === id)));
      html += `<div class="sec"><h3>오늘 심방 기록 <span class="chip green">${visitsToday.length}건</span></h3>
        ${visitsToday.map(v => `<div class="li"><span class="grow">${esc(personLabel(S, v.personId))} <span class="faint">· ${esc(v.type)}</span></span></div>`).join('')}
        ${visitEvents.map(e => evIds(e).length > 1 ? `<div class="hint"><span class="grow">${esc(evPeopleLabel(S, e))} 심방 기록이 아직 없습니다</span><button class="small" data-vg="${e.key}">함께 기록</button></div>` : `<div class="hint"><span class="grow">${esc(personLabel(S, e.personId))} 심방 기록이 아직 없습니다</span><button class="small" data-p="${e.personId}">기록하기</button></div>`).join('')}
        ${!visitsToday.length && !visitEvents.length ? '<div class="empty">오늘 남긴 심방 기록이 없습니다.</div>' : ''}</div>`;
      const notDone = left.concat(follows);
      html += `<div class="sec"><h3>남은 일 <span class="chip">${notDone.length}</span><span class="grow"></span>${notDone.length ? '<button class="ghost small" id="allTm">모두 내일로</button>' : ''}</h3>${notDone.length ? notDone.map(tdLi).join('') : '<div class="empty">오늘 할 일을 모두 마쳤습니다.</div>'}</div>`;
      const tm = ymd(addDays(now, 1));
      const tmEv = Cal.expand(S.events, tm, tm).filter(o => !o.allDay);
      const left2 = habits.filter(h => !hlog[h.id]);
      if (left2.length) html += `<div class="sec"><h3>오늘의 루틴 <span class="chip">${habits.length - left2.length}/${habits.length}</span></h3>${habits.map(habLi).join('')}</div>`;
      html += `<div class="sec"><h3>내일 일정 <span class="chip">${tmEv.length}</span></h3>${tmEv.length ? tmEv.map(evLi).join('') : '<div class="empty">내일 등록된 일정이 없습니다.</div>'}</div>`;
    }
    if ((S.settings.scripture || {}).checkin !== false) {
      const wv = weeklyVerse(S), rv = dueReview(S, k);
      if (wv) html += `<div class="sec"><h3>${kind === 'in' ? '오늘 외울 말씀' : '외운 말씀 점검'} <span class="chip ${practicedToday(S, k, wv.id) ? 'green' : ''}">${practicedToday(S, k, wv.id) ? '오늘 연습함' : '아직'}</span></h3>
        <div class="li"><span class="grow"><b style="color:var(--accent)">${esc(wv.ref)}</b> <span class="faint">${esc(kind === 'in' ? wv.text.slice(0, 34) + '…' : '본문을 가리고 써 보세요')}</span></span><button class="small" data-word="${wv.id}" data-stage="${kind === 'in' ? 1 : 4}">${kind === 'in' ? '읽기' : '써 보기'}</button></div>
        ${rv && kind === 'out' ? `<div class="li"><span class="grow">복습 · <b>${esc(rv.ref)}</b> <span class="faint">아직 기억나세요?</span></span><button class="small" data-word="${rv.id}" data-stage="4">복습</button></div>` : ''}</div>`;
    }
    html += `<div class="sec checks"><h3>꼭 점검할 것</h3>${items.map((c, i) => `<label class="check ${done[i] ? 'on' : ''}"><input type="checkbox" data-ck="${i}" ${done[i] ? 'checked' : ''}><span>${esc(c)}</span></label>`).join('')}</div>`;
    const y = $('#ckBody').scrollTop;
    $('#ckBody').innerHTML = html; $('#ckBody').scrollTop = y;
    const n = items.filter((_, i) => done[i]).length;
    $('#ckProg').textContent = `${n} / ${items.length} 확인`;
    $$('[data-ck]').forEach(c => c.onchange = () => {
      const d = (rec().done || []).slice(); d[+c.dataset.ck] = c.checked;
      sd.act('checkin.save', { date: key(), kind, done: d });
    });
    $$('[data-td]').forEach(c => c.onchange = () => sd.act('todo.toggle', { id: c.dataset.td }));
    $$('[data-hab]').forEach(c => c.onchange = () => sd.act('habit.toggle', { date: k, id: c.dataset.hab }));
    $$('[data-word]').forEach(b => b.onclick = () => sd.openMain(`word:practice:${b.dataset.word}:${b.dataset.stage}`));
    const wp = $('#weekPlan'); if (wp) wp.onclick = () => sd.openMain('plan:week');
    $$('[data-tm]').forEach(b => b.onclick = () => sd.act('todo.tomorrow', { id: b.dataset.tm }));
    $$('[data-p]').forEach(b => b.onclick = () => sd.openMain('people:' + b.dataset.p));
    $$('[data-vg]').forEach(b => b.onclick = () => sd.openMain('visitgroup:' + b.dataset.vg));
    $$('[data-care]').forEach(b => b.onclick = () => sd.openMain('care'));
    const all = $('#allTm'); if (all) all.onclick = () => sd.act('todo.tomorrow', { ids: left.concat(follows).map(t => t.id) });
  }

sd.on('state', () => { if (CK.open) drawCK(); });

function quickModal() {
  modal(`<h3>빠른 메모</h3><div class="card capture" id="qcap" style="margin:0"></div>`);
  const cap = mountCapture($('#qcap'), { rows: 3, getState: () => S, onSaved: d => { closeModal(); toast(d.join('·') + ' 저장됨'); } });
  setTimeout(() => cap.focus(), 50);
}
function eventBanner(o) {}

// Shepherd's Desk — 메인 창
let S = null;               // 현재 상태
let tab = 'today';
let pending = false;        // 입력 중이라 미뤄 둔 다시 그리기
let peopleUnlocked = false;
const ui = { noteFilter: '', noteCat: '', personId: null, personQ: '', personLimit: 100, personFilterKey: '', personGroup: '', personTag: '', psort: 'group', showPast: false, peopleView: 'card',
  reportFrom: null, reportTo: null };
const view = $('#view');

const debounce = (fn, ms) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };
const act = (type, p) => sd.act(type, p);

// ── 화면 전환 ────────────────────────────────────────────
let wordMode = 'memo';
function renderWordAll() {
  if (wordMode === 'sit') {
    view.innerHTML = `<div class="page-head"><div><div class="eyebrow">문자에 넣을 성경 구절 · 개역개정</div><h1>상황별 말씀</h1></div><div class="seg"><button data-wm="memo">암송·묵상</button><button class="on" data-wm="sit">상황별 말씀</button></div></div><div id="vsBox"></div>`;
    renderVerseSits($('#vsBox'));
  } else {
    renderWord();
    const ph = view.querySelector('.page-head'); if (ph) ph.insertAdjacentHTML('beforeend', '<div class="seg"><button class="on" data-wm="memo">암송·묵상</button><button data-wm="sit">상황별 말씀</button></div>');
  }
  $$('[data-wm]').forEach(b => b.onclick = () => { wordMode = b.dataset.wm; render(true); });
}
function go(t) {
  if(window.PastoralUI)PastoralUI.flushPersonFields();
  if (t === 'notes:new') { tab = 'notes'; render(); setTimeout(() => newNote(), 50); return; }
  if (t && t.startsWith('word:practice:')) { const [, , id, stg] = t.split(':'); t = 'word'; setTimeout(() => practiceModal(id, +stg || 1), 150); }
  if (t === 'plan:week') { const n = new Date(); CV.collapsed = true; CV.week = ymd(addDays(n, -n.getDay())); CV.drawer = true; t = 'plan'; }
  if (t && t.startsWith('visitgroup:')) { const k = t.slice(11); t = 'plan'; setTimeout(() => groupVisitModal(k), 150); }
  if (t && t.startsWith('people:')) { ui.personId = t.slice(7); ui.peopleView = 'card'; t = 'people'; }
  if (t && t.startsWith('care:')) t = 'care';
  if (t === 'word:sit') { wordMode = 'sit'; t = 'word'; }
  if (t && t.startsWith('message:')) { msgUi.event = t.slice(8); msgUi.edits = {}; msgUi.sel = {}; t = 'message'; } else if (t === 'message') { msgUi.focus = null; msgUi.sel = {}; }
  tab = t || 'today'; RENDER.nav = true;
  $$('nav button').forEach(b => b.classList.toggle('on', b.dataset.tab === tab));
  render(true);
}
$$('nav button').forEach(b => b.addEventListener('click', () => go(b.dataset.tab)));
$('#quickBtn').addEventListener('click', () => sd.openQuick());

function editing() {
  const a = document.activeElement;
  return a && view.contains(a) && /^(TEXTAREA|INPUT|SELECT)$/.test(a.tagName) && a.type !== 'checkbox';
}
document.addEventListener('focusout', () => setTimeout(() => { if (pending && !editing()) { pending = false; render(); } }, 120));
// 창을 떠나 있으면(다른 앱을 보는 중) 입력 칸에 커서가 남아 있어도 새로 받은 내용을 그립니다 (입력한 글은 이미 저장된 뒤)
window.addEventListener('blur', () => setTimeout(() => { if (pending && !document.hasFocus()) { pending = false; render(); } }, 1200));
setInterval(() => { if (pending && !document.hasFocus()) { pending = false; render(); } }, 5000);

const RENDER = { last: '', nav: false };
function render(force) {
  if (!S) return;
  if (!force && editing()) { pending = true; return; }
  const y = view.scrollTop, inner = [...view.querySelectorAll('.stick')].map(e => e.scrollTop);
  // 4.1.10: 같은 화면 안에서 다시 그릴 때(저장·동기화·고르기)는 스크롤 자리를 그대로 — 메뉴로 옮겨 갈 때만 맨 위로
  const stay = !force || (RENDER.last === tab && !RENDER.nav);
  RENDER.nav = false; RENDER.last = tab;
  view.dataset.tab = tab;
  ({ today: renderToday, notes: renderNotes, plan: renderCalendar, people: renderPeople, care: renderCare, newcomer: renderNewcomer, message: renderMessage, word: renderWordAll, settings: renderSettings, about: renderAbout }[tab] || renderToday)();
  if (stay) { view.scrollTop = y; view.querySelectorAll('.stick').forEach((e, i) => { if (inner[i]) e.scrollTop = inner[i]; }); } else view.scrollTop = 0;
  renderSide();
  if(window.PastoralUI)PastoralUI.afterRender();
}

function renderSide() {
  const t = ymd(new Date());
  const rec = S.checkins[t] || {};
  const st = k => rec[k] && rec[k].completedAt ? `완료 ${fmtTime(new Date(rec[k].completedAt))}` : '아직';
  // 4.0.2: 출퇴근 한 줄 + 오른쪽에 설정
  const sh = k => rec[k] && rec[k].completedAt ? fmtTime(new Date(rec[k].completedAt)) : '아직';
  $('#sideCheck').innerHTML = `<span>출근 ${sh('in')} · 퇴근 ${sh('out')}</span><button class="side-set" data-side-set title="설정 (⌘,)">설정</button>`;
  const ss = $('[data-side-set]'); if (ss) ss.onclick = () => go('settings');
  drawSideWidgets();
  if (window.Care) { const k = Care.board(S, t).counts, cbd = $('#careBadge'), nbd = $('#nfBadge'); const n = k.todayItems + k.missed + k.tagged; cbd.hidden = !n; cbd.textContent = n; nbd.hidden = !k.stalled; nbd.textContent = k.stalled; }
  $('#hk').textContent = S.settings.hotkey.replace('CommandOrControl', '⌘').replace('Command', '⌘').replace('Shift', '⇧').replace('Alt', '⌥').replace('Option', '⌥').replace('Control', '⌃').replace(/\+/g, '');
}

// ── 왼쪽 아래: 미니 달력 · 다음 일정 · 이번 주 말씀 ─────────
let miniMonth = null;
function drawSideWidgets() {
  const box = $('#sideW'); if (!box || !S) return;
  const now = new Date(), today = ymd(now);
  const m0 = miniMonth || new Date(now.getFullYear(), now.getMonth(), 1);
  const g0 = addDays(m0, -m0.getDay());
  const nW = Math.ceil((m0.getDay() + new Date(m0.getFullYear(), m0.getMonth() + 1, 0).getDate()) / 7);
  const gEnd = ymd(addDays(g0, nW * 7 - 1));
  const occ = Cal.expand(S.events, ymd(g0), gEnd);
  const busy = {}; for (const o of occ) { const d = o.start.slice(0, 10); busy[d] = (busy[d] || 0) + 1; }
  const hol = {}; if (S.settings.showHolidays) for (const y of [m0.getFullYear()]) for (const x of Cal.holidays(y)) hol[x.date] = x.name;
  const days = [...Array(nW * 7)].map((_, i) => { const d = addDays(g0, i), k = ymd(d);
    return `<span class="md ${d.getMonth() !== m0.getMonth() ? 'o' : ''} ${k === today ? 't' : ''} ${d.getDay() === 0 || hol[k] ? 'r' : ''}" data-mini="${k}" title="${hol[k] || ''}">${d.getDate()}${busy[k] ? `<i class="${busy[k] > 3 ? 'many' : ''}"></i>` : ''}</span>`; }).join('');
  const nowLoc = `${today}T${fmtTime(now)}`;
  const next = occurrences(today, ymd(addDays(now, 2)), true).filter(o => !o.allDay && (o.end || o.start) > nowLoc).slice(0, 3);
  // 4.0.2: 달력 · 다음 일정 · 말씀 중 하나만 (탭) — 메뉴가 화면을 넘지 않게
  let swTab = 'cal'; try { swTab = localStorage.getItem('sd40.sideTab') || 'cal'; } catch (_) {}
  const swSeg = `<div class="sw-seg" role="tablist">${[['cal', '달력'], ['next', '다음 일정'], ['verse', '말씀']].map(([k, l]) => `<button type="button" role="tab" data-swtab="${k}" class="${swTab === k ? 'on' : ''}" aria-selected="${swTab === k}">${l}</button>`).join('')}</div>`;
  box.innerHTML = swSeg + `
    <div class="sw-card" data-swpane="cal">
      <div class="sw-h"><button class="ghost small" data-mm="-1" aria-label="이전 달">‹</button><b>${m0.getFullYear()}년 ${m0.getMonth() + 1}월</b><button class="ghost small" data-mm="1" aria-label="다음 달">›</button></div>
      <div class="mini">${DAYS.map((d, i) => `<span class="mw ${i === 0 ? 'r' : ''}">${d}</span>`).join('')}${days}</div>
    </div>
    <div class="sw-card" data-swpane="next">
      <div class="sw-t">다음 일정</div>
      ${next.length ? next.map(o => `<div class="nx" data-occ="${esc(o.key)}" style="${o.external ? `--bd:${o.extColor || '#3d6fa8'}` : catVars(o.category)}"><i></i><div><b>${o.start.slice(0, 10) === today ? '' : fmtDate(o.start) + ' '}${o.start.slice(11)}</b> ${esc(o.title)}</div></div>`).join('') : '<div class="faint" style="font-size:12px">남은 일정이 없습니다</div>'}
    </div>
    <div data-swpane="verse" class="sw-verse">${sideVerseCards(today)}</div>`;
  $$('[data-swpane]', box).forEach(p => { p.hidden = p.dataset.swpane !== swTab; });
  $$('[data-swtab]', box).forEach(b => b.onclick = () => { try { localStorage.setItem('sd40.sideTab', b.dataset.swtab); } catch (_) {} drawSideWidgets(); });
  $$('[data-mm]', box).forEach(b => b.onclick = () => { miniMonth = new Date(m0.getFullYear(), m0.getMonth() + +b.dataset.mm, 1); drawSideWidgets(); });
  $$('[data-mini]', box).forEach(el => el.onclick = () => { const d = parseLocal(el.dataset.mini); CV.week = ymd(addDays(d, -d.getDay())); CV.month = ymd(new Date(d.getFullYear(), d.getMonth(), 1)); go('plan'); });
  $$('[data-occ]', box).forEach(el => el.onclick = () => openOcc(el.dataset.occ));
  bindSideVerse();
}

// ── 오늘 ────────────────────────────────────────────────
let capture = null;
function renderToday() {
  const now = new Date(), key = ymd(now);
  const plan = Object.assign({}, S.settings.commute.days[now.getDay()], (S.settings.commute.overrides || {})[key] || {});
  const rec = S.checkins[key] || {};
  const dayOcc = occurrences(key, key, true);
  const events = dayOcc.filter(o => !o.allDay);
  const allDayToday = dayOcc.filter(o => o.allDay);
  const nowM = now.getHours() * 60 + now.getMinutes();
  const curBlk = events.find(o => Cal.minutes(o.start) <= nowM && o.end && Cal.minutes(o.end) > nowM && o.end.slice(0, 10) === key);
  const nextBlk = events.find(o => Cal.minutes(o.start) > nowM);
  const habits = (S.settings.habits || []).filter(h => h.days.includes(now.getDay()));
  const hlog = (S.habitLog || {})[key] || {};
  const special = specialDays(key, key).days[key] || [];
  const open = S.todos.filter(t => !t.done);
  const overdue = open.filter(t => t.due && t.due < key && !t.follow);
  const today = open.filter(t => t.due === key && !t.follow);
  const nodue = open.filter(t => !t.due).slice(0, 6);
  const follows = open.filter(t => t.follow && t.due && t.due <= key);
  const soonFollows = open.filter(t => t.follow && t.due && t.due > key && t.due <= ymd(addDays(now, 7)));
  const pinned = S.notes.filter(n => n.pinned);
  const upcoming = occurrences(ymd(addDays(now, 1)), ymd(addDays(now, 7)), true).filter(o => !o.allDay || o.start.slice(0, 10) > key).slice(0, 8);
  const cm = (k, label, time) => {
    const r = rec[k] || {};
    const done = !!r.completedAt;
    return `<div class="cm ${done ? 'done' : ''}"><div class="cm-top">${label}</div><div class="cm-mid">${plan.off ? '<button class="offbtn" data-offday title="휴무 요일 바꾸기">휴무</button>' : time}</div>
      ${done ? `<span class="chip green">완료 ${fmtTime(new Date(r.completedAt))}</span> <button class="ghost small" data-reopen="${k}">다시 보기</button>`
        : `<button class="small" data-open="${k}">지금 점검</button>`}</div>`;
  };
  view.innerHTML = `${updateBanner()}
    <div class="page-head">
      <div><h1>${now.getMonth() + 1}월 ${now.getDate()}일 ${DAYS[now.getDay()]}요일</h1>
        <div class="sub">${plan.off ? '오늘은 휴무일입니다. 쉼도 사역입니다. <button class="linkbtn" data-offday>휴무 바꾸기</button>' : greet(now)}${special.length ? ` · <span style="color:${special.some(x => x.kind === 'holiday') ? 'var(--red)' : '#7357a8'}">${special.map(x => esc(x.name)).join(', ')}</span>` : ''}${allDayToday.length ? ` · ${allDayToday.map(o => esc(o.title)).join(', ')}` : ''}</div></div>
      <div class="commute">${cm('in', '출근 점검', plan.in)}${cm('out', '퇴근 점검', plan.out)}</div>
    </div>
    <div class="tz-bar"><button class="ghost small" id="tzBtn">⠿ 화면 꾸미기</button></div>
    ${curBlk || nextBlk ? (() => { const b = curBlk || nextBlk; return `<div class="nowcard" style="${b.external ? '' : catVars(b.category)}"><div class="grow"><div class="k">${curBlk ? '지금 시간' : '다음 시간'} · ${b.start.slice(11)}–${(b.end || '').slice(11)}</div><div class="t">${esc(b.title)}</div>
      ${b.personId ? `<div class="m">${esc(personLabel(S, b.personId))}${(S.people.find(p => p.id === b.personId) || {}).prayer ? ' · 기도제목 ' + esc(S.people.find(p => p.id === b.personId).prayer) : ''}</div>` : (curBlk ? `<div class="m">${dur(Math.max(0, Cal.minutes(b.end) - nowM))} 남았습니다</div>` : `<div class="m">${dur(Cal.minutes(b.start) - nowM)} 뒤 시작</div>`)}</div>
      <button class="small" data-occ="${esc(b.key)}">열기</button><button class="small" data-go="plan">시간표</button></div>`; })() : ''}
    <div id="tzEdit"></div>
    <div class="stack tz" data-zone="top"></div>
    <div class="grid2"><div class="stack tz" data-zone="left"></div><div class="stack tz" data-zone="right"></div></div><div class="stack tz review-bottom" data-zone="bottom"></div>`;
  const CARDS = {
    cap: '<div class="card capture" id="cap"></div>',
    word: todayWordCard(key),
    habits: habits.length ? `<div class="card"><h2>오늘의 루틴 <span class="count">${habits.filter(h => hlog[h.id]).length}/${habits.length}</span></h2><div class="habits">${habits.map(h => `<span class="habit ${hlog[h.id] ? 'on' : ''}" data-habit="${h.id}"><span class="hb ${hlog[h.id] ? 'on' : ''}"></span>${esc(h.name)}</span>`).join('')}</div></div>` : '',
    care: window.PastoralUI ? PastoralUI.todayCard() : '',
    elder: '',
    events: `<div class="card"><h2>오늘 일정 <span class="count">${events.length}</span><span class="grow"></span><button class="ghost small" data-go="plan">시간표 열기</button></h2>
          ${events.length ? events.map(e => evRow(e)).join('') : '<div class="empty">오늘 등록된 일정이 없습니다.</div>'}</div>`,
    follows: '',
    upcoming: `<div class="card"><h2>다가오는 일정 <span class="count">7일</span></h2>
          ${upcoming.length ? upcoming.map(o => evRow(o, true)).join('') : '<div class="empty">일주일 안에 예정된 일정이 없습니다.</div>'}</div>`,
    todos: `<div class="card"><h2>할 일 <span class="count">${overdue.length + today.length}</span><span class="grow"></span>
          ${overdue.length + today.length ? `<button class="ghost small" id="allTomorrow">남은 일 모두 내일로</button>` : ''}</h2>
          ${overdue.map(todoRow).join('')}${today.map(todoRow).join('')}
          ${!overdue.length && !today.length ? '<div class="empty">오늘 마감인 할 일이 없습니다.</div>' : ''}
          ${nodue.length ? `<div class="faint" style="margin:10px 0 2px;font-size:12px">날짜 없는 할 일</div>${nodue.map(todoRow).join('')}` : ''}
          <div class="row" style="margin-top:10px"><input type="text" id="newTodo" class="grow" placeholder="할 일 추가 (Enter) · 오늘 마감"></div></div>`,
    pinned: `<div class="card"><h2>고정 메모 <span class="count">${pinned.length}</span><span class="grow"></span><button class="ghost small" data-go="notes">메모 전체</button></h2>
          ${pinned.length ? pinned.map(n => `<div class="item"><span class="chip cat-${esc(n.category)}" style="background:var(--cc)">${esc(n.category || '메모')}</span>
            <div class="main"><div class="title">${esc(n.text.split('\n')[0])}</div></div></div>`).join('') : '<div class="empty">화면에 고정한 메모가 없습니다. 메모에서 \'화면에 고정\'을 눌러 보세요.</div>'}</div>`
  };
  TodayLayout.place(view, CARDS);
  if ($('#cap')) capture = mountCapture($('#cap'), { getState: () => S, onSaved: d => toast(d.join('·') + ' 저장됨') });
  bindRows();
  view.querySelectorAll('[data-open]').forEach(b => b.onclick = () => sd.openCheckin(b.dataset.open));
  view.querySelectorAll('[data-reopen]').forEach(b => b.onclick = () => sd.openCheckin(b.dataset.reopen));
  view.querySelectorAll('[data-offday]').forEach(b => b.onclick = offDayModal);
  bindUpdateBanner(view);
  view.querySelectorAll('[data-go]').forEach(b => b.onclick = () => go(b.dataset.go));
  view.querySelectorAll('[data-habit]').forEach(b => b.onclick = () => act('habit.toggle', { date: key, id: b.dataset.habit }));
  bindVerseActions(view);
  bindCare(view);
  bindTodayCare(view);
  const at = $('#allTomorrow'); if (at) at.onclick = () => act('todo.tomorrow', { ids: [...overdue, ...today].map(t => t.id) }).then(() => toast('내일로 넘겼습니다'));
  TodayLayout.bind(view);
  if(window.PastoralUI)PastoralUI.bindToday(view);
  const nt = $('#newTodo');
  if (nt) nt.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.isComposing && nt.value.trim()) { act('todo.add', { text: nt.value.trim(), due: key }); nt.value = ''; } });
}
function todayWordCard(key) {
  const wk = weeklyVerse(S), rv = dueReview(S, key), mem = S.memory || {};
  if (!wk && !rv) return '';
  return `<div class="card twc" style="margin-bottom:16px"><div class="row" style="align-items:flex-start;gap:18px">
    ${wk ? `<div class="grow"><div class="wk">이번 주 외울 말씀 <span class="stages">${stageDots(mem[wk.id])}</span></div><div class="wtext sm">${esc(vtx(wk))}</div><div class="wref">${esc(wk.ref)}</div></div>
      <div class="stack" style="gap:6px;align-items:flex-end;flex:none"><button class="primary small" data-practice="${wk.id}">${practicedToday(S, key, wk.id) ? '한 번 더 연습' : '오늘 연습하기'}</button>
      ${rv ? `<button class="small" data-practice="${rv.id}" data-review="1">복습 · ${esc(rv.ref)}</button>` : ''}<span class="faint" style="font-size:12px">연속 ${memStreak(S, key)}일째</span></div>` : ''}
  </div></div>`;
}
function dur(m) { const h = Math.floor(m / 60), r = m % 60; return h ? `${h}시간${r ? ' ' + r + '분' : ''}` : `${r}분`; }
function greet(d) {
  const h = d.getHours();
  return h < 11 ? '좋은 아침입니다, 목사님. 오늘도 주님과 함께.' : h < 17 ? '평안한 오후 보내세요.' : '오늘 하루도 수고 많으셨습니다.';
}

function evRow(o, withDate) {
  const d = parseLocal(o.start);
  const past = o.end ? parseLocal(o.end) < new Date() : d < new Date();
  const style = o.external ? `--bd:${o.extColor || '#3d6fa8'}` : catVars(o.category);
  return `<div class="item ev ${past && !withDate ? 'done' : ''}" style="${style}"><div class="time">${withDate ? fmtDate(d) : fmtTime(d)}</div>
    <div class="main"><div class="title"><span class="cdot"></span>${esc(o.title)}${o.recurring ? ' <span class="faint">↻</span>' : ''}</div>
    <div class="meta">${withDate ? fmtTime(d) + (o.end ? '–' + o.end.slice(11) : '') : (o.end ? '~' + o.end.slice(11) : '')}${o.category ? `<span>${esc(o.category)}</span>` : ''}${o.external ? `<span>${esc(o.extName || '구글 캘린더')}</span>` : ''}${o.place ? `<span>${esc(o.place)}</span>` : ''}${evIds(o).length ? `<span class="chip green">${esc(evPeopleLabel(S, o))}</span>` : ''}</div></div>
    <div class="acts"><button class="ghost small" data-occ="${esc(o.key)}">${o.external ? '보기' : '열기'}</button></div></div>`;
}
function todoRow(t) {
  const late = t.due && t.due < ymd(new Date()) && !t.done;
  return `<div class="item ${t.done ? 'done' : ''}"><input type="checkbox" data-todo="${t.id}" ${t.done ? 'checked' : ''}>
    <div class="main"><div class="title">${esc(t.text)}</div>
    <div class="meta">${t.due ? `<span class="chip ${late ? 'red' : ''}">${relDue(t.due)}</span>` : ''}${t.carried ? `<span>${t.carried}번 넘김</span>` : ''}${t.follow ? `<span class="chip gold">후속 돌봄</span>` : ''}${t.personId && !t.follow ? `<span class="chip green">${esc(personLabel(S, t.personId))}</span>` : ''}</div></div>
    <div class="acts">${!t.done ? `<button class="ghost small" data-tm="${t.id}">내일로</button>` : ''}${t.personId ? `<button class="ghost small" data-person="${t.personId}">성도 카드</button>` : ''}<button class="ghost small danger" data-todo-del="${t.id}">삭제</button></div></div>`;
}
function bindRows() {
  view.querySelectorAll('[data-todo]').forEach(c => c.onchange = () => act('todo.toggle', { id: c.dataset.todo }).then(t => { if (t && t.done && t.follow) toast('후속 연락 완료'); }));
  view.querySelectorAll('[data-tm]').forEach(b => b.onclick = () => act('todo.tomorrow', { id: b.dataset.tm }));
  view.querySelectorAll('[data-todo-del]').forEach(b => b.onclick = () => act('todo.delete', { id: b.dataset.todoDel }));
  view.querySelectorAll('[data-occ]').forEach(b => b.onclick = () => openOcc(b.dataset.occ));
  view.querySelectorAll('[data-person]').forEach(b => b.onclick = () => { ui.personId = b.dataset.person; go('people'); });
}

// ── 메모 ────────────────────────────────────────────────
function renderNotes() {
  const q = ui.noteFilter.trim();
  const list = S.notes.filter(n => (!ui.noteCat || n.category === ui.noteCat || (ui.noteCat === '고정' && n.pinned)) && (!q || n.text.includes(q)));
  view.innerHTML = `
    <div class="page-head"><div><h1>메모</h1><div class="sub">전화·회의 중 적은 메모와 화면에 고정한 메모가 모두 여기 있습니다.</div></div>
      <button class="primary" id="newNote">새 메모</button></div>
    <div class="toolbar"><input type="search" id="nq" placeholder="메모 검색" value="${esc(q)}">
      <div class="filter">${['', '고정', ...CATS].map(c => `<button class="${ui.noteCat === c ? 'on' : ''}" data-cat="${c}">${c || '전체'}</button>`).join('')}</div>
      <span class="grow"></span><span class="faint">${list.length}개</span></div>
    <div class="note-grid">${list.length ? list.map(noteCard).join('') : '<div class="empty">메모가 없습니다.</div>'}</div>`;
  $('#newNote').onclick = newNote;
  $('#nq').addEventListener('input', debounce(e => { ui.noteFilter=e.target.value;if(tab!=='notes')return;render(true);const v=$('#nq');if(v){v.focus();v.setSelectionRange(v.value.length,v.value.length);} }, 250));
  $$('[data-cat]').forEach(b => b.onclick = () => { ui.noteCat = b.dataset.cat; render(true); });
  const save = debounce((id, text) => act('note.update', { id, text }), 400);
  $$('.note textarea').forEach(ta => { autosize(ta); ta.addEventListener('input', () => { autosize(ta); save(ta.dataset.id, ta.value); }); });
  $$('.note select').forEach(sel => sel.onchange = () => act('note.update', { id: sel.dataset.id, category: sel.value }));
  $$('[data-ncolor]').forEach(b => b.onclick = () => act('note.update', { id: b.dataset.id, color: b.dataset.ncolor }));
  $$('[data-pin]').forEach(b => b.onclick = () => act(b.dataset.on === '1' ? 'note.unpin' : 'note.pin', { id: b.dataset.pin }));
  $$('[data-ndel]').forEach(b => b.onclick = () => confirmBox('이 메모를 삭제할까요?', () => act('note.delete', { id: b.dataset.ndel })));
}
function noteCard(n) {
  const when = new Date(n.updatedAt || n.createdAt);
  return `<div class="note" style="${noteVars(n)}">
    <div class="ntop">
      <select class="ncat" data-id="${n.id}" title="분류">${['', ...CATS].map(c => `<option value="${c}" ${n.category === c ? 'selected' : ''}>${c || '분류 없음'}</option>`).join('')}</select>
      ${n.pinned ? '<span class="npin">고정됨</span>' : ''}
      <span class="grow"></span>
      <div class="ntools">
        <button class="nbtn ${n.pinned ? 'on' : ''}" data-pin="${n.id}" data-on="${n.pinned ? 1 : 0}" title="${n.pinned ? '화면 고정 해제' : '화면에 고정 (항상 위에 띄우기)'}">${n.pinned ? '고정 해제' : '고정'}</button>
        <button class="nbtn del" data-ndel="${n.id}" title="삭제">삭제</button>
      </div>
    </div>
    <div class="nopts"><span class="ol">색</span><div class="npal">${Object.keys(NOTE_COLORS).map(k => `<button class="sw ${n.color === k ? 'on' : ''}" data-ncolor="${k}" data-id="${n.id}" title="${NOTE_COLOR_NAMES[k]}" style="background:${NOTE_COLORS[k][0]};border-color:${NOTE_COLORS[k][1]}"></button>`).join('')}</div></div>
    <textarea data-id="${n.id}" spellcheck="false" placeholder="메모를 적으세요">${esc(n.text)}</textarea>
    <div class="nfoot"><span>${fmtDate(when)} ${fmtTime(when)}</span>${n.personId ? `<span class="nperson">${esc(personLabel(S, n.personId))}</span>` : ''}</div>
  </div>`;
}
async function newNote() {
  const n = await act('note.add', { text: '', category: ui.noteCat && ui.noteCat !== '고정' ? ui.noteCat : '' });
  render(true);
  const ta = view.querySelector(`.note textarea[data-id="${n.id}"]`); if (ta) ta.focus();
}

// ── 일정 (calendar-view.js) ─────────────────────────────
function personOptions(sel) {
  return `<option value="">연결 안 함</option>` + [...S.people].sort((a, b) => a.name.localeCompare(b.name, 'ko'))
    .map(p => `<option value="${p.id}" ${p.id === sel ? 'selected' : ''}>${esc(p.name)} ${esc(p.title)}${Care.meta(p) ? ' · ' + esc(Care.meta(p)) : ''}${p.group ? ' · ' + esc(p.group) : ''}</option>`).join('');
}
// 성도 찾기 칸: 이름·직분·사랑방·전화로 찾고, 초성(ㄱㄱㅇ)으로도 찾음
const CHO = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ';
const choOf = s => [...String(s || '')].map(c => { const k = c.charCodeAt(0) - 0xAC00; return k >= 0 && k < 11172 ? CHO[Math.floor(k / 588)] : c; }).join('');
const ppLabel = p => [p.name + (p.title ? ' ' + p.title : ''), Care.meta(p), p.group].filter(Boolean).join(' · ');
function findPeople(q, max = 40) {
  q = String(q || '').trim().toLowerCase().replace(/\s+/g, ' ');
  const all = [...S.people].sort((a, b) => a.name.localeCompare(b.name, 'ko'));
  if (!q) return all.slice(0, max);
  const words = q.split(' '), onlyCho = w => /^[ㄱ-ㅎ]+$/.test(w);
  const hit = p => { const hay = [p.name, p.title, p.group, p.phone, (p.tags || []).join(' ')].join(' ').toLowerCase(), digits = String(p.phone || '').replace(/\D/g, '');
    return words.every(w => hay.includes(w) || (onlyCho(w) && choOf(p.name).includes(w)) || (/^\d{3,}$/.test(w) && digits.includes(w))); };
  const r = all.filter(hit);
  r.sort((a, b) => (b.name.startsWith(words[0]) ? 1 : 0) - (a.name.startsWith(words[0]) ? 1 : 0));
  return r.slice(0, max);
}
function personPicker(id, sel) {
  const p = sel && S.people.find(x => x.id === sel);
  return `<div class="ppick" data-pp="${id}"><input type="hidden" id="${id}" value="${p ? p.id : ''}">
    <div class="ppick-in"><input type="search" class="ppick-q" placeholder="이름·사랑방·직분·전화 (초성도 됨)" value="${p ? esc(ppLabel(p)) : ''}" autocomplete="off" enterkeyhint="search">
    <button type="button" class="ppick-x" title="연결 안 함" ${p ? '' : 'hidden'}>✕</button></div><div class="ppick-list" hidden></div></div>`;
}
function bindPersonPicker(id) {
  const box = document.querySelector(`[data-pp="${id}"]`); if (!box) return;
  const hid = box.querySelector('#' + id), q = box.querySelector('.ppick-q'), x = box.querySelector('.ppick-x'), list = box.querySelector('.ppick-list');
  let idx = -1, rows = [];
  const set = p => { hid.value = p ? p.id : ''; q.value = p ? ppLabel(p) : ''; x.hidden = !p; list.hidden = true; if (hid.onchange) hid.onchange(); };
  const draw = () => { const sel = S.people.find(p => p.id === hid.value); const text = sel && q.value === ppLabel(sel) ? '' : q.value;
    rows = findPeople(text); idx = rows.length ? 0 : -1;
    list.innerHTML = rows.length ? rows.map((p, i) => `<button type="button" class="ppick-r ${i === idx ? 'on' : ''}" data-i="${i}"><b>${esc(p.name)}</b> <span>${esc(p.title || '')}</span><small>${esc([Care.meta(p), p.group].filter(Boolean).join(' · '))}</small></button>`).join('') + (rows.length >= 40 ? '<div class="ppick-more">더 있습니다 · 글자를 더 넣어 주세요</div>' : '') : '<div class="ppick-more">찾는 성도가 없습니다</div>';
    list.hidden = false; };
  q.addEventListener('focus', () => { q.select(); draw(); });
  q.addEventListener('input', draw);
  q.addEventListener('keydown', e => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); if (!rows.length) return; idx = (idx + (e.key === 'ArrowDown' ? 1 : -1) + rows.length) % rows.length; list.querySelectorAll('.ppick-r').forEach((b, i) => b.classList.toggle('on', i === idx)); const on = list.querySelector('.ppick-r.on'); on && on.scrollIntoView({ block: 'nearest' }); }
    else if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); if (idx >= 0) set(rows[idx]); }
    else if (e.key === 'Escape' && !list.hidden) { e.stopPropagation(); list.hidden = true; } });
  list.addEventListener('mousedown', e => e.preventDefault());
  list.addEventListener('click', e => { const b = e.target.closest('.ppick-r'); if (b) { set(rows[+b.dataset.i]); q.blur(); } });
  x.onclick = () => { set(null); q.focus(); };
  q.addEventListener('blur', () => setTimeout(() => { list.hidden = true; const sel = S.people.find(p => p.id === hid.value);
    if (!q.value.trim()) { if (sel) set(null); } else if (sel) q.value = ppLabel(sel); else q.value = ''; }, 120));
}
// (3.5) 여러 성도 고르기: 고른 분은 이름표로 쌓이고, 사랑방 전체를 한 번에 넣을 수 있음
function peoplePicker(id, ids) {
  const groups = [...new Set(S.people.map(p => p.group).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'ko', { numeric: true }));
  return `<div class="ppick multi" data-pp="${id}"><input type="hidden" id="${id}" value="${(ids || [])[0] || ''}">
    <div class="pchips"></div>
    <div class="ppick-in"><input type="search" class="ppick-q" placeholder="성도 추가 — 이름·사랑방·직분·전화 (초성도 됨)" autocomplete="off" enterkeyhint="search"></div>
    <div class="ppick-list" hidden></div>
    ${groups.length ? `<div class="pgroup-w"><select class="pgroup"><option value="">${esc(Care.groupWord(CC()))} 전체 넣기…</option>${groups.map(g => `<option value="${esc(g)}">${esc(g)} (${S.people.filter(p => p.group === g).length}명)</option>`).join('')}</select><button type="button" class="ghost small pclear" hidden>모두 빼기</button></div>` : ''}</div>`;
}
function bindPeoplePicker(id, ids) {
  const box = document.querySelector(`[data-pp="${id}"]`); if (!box) return () => [];
  const hid = box.querySelector('#' + id), q = box.querySelector('.ppick-q'), list = box.querySelector('.ppick-list'), chips = box.querySelector('.pchips');
  const gsel = box.querySelector('.pgroup'), clr = box.querySelector('.pclear');
  let sel = (ids || []).filter(x => S.people.some(p => p.id === x)), rows = [], idx = -1;
  const changed = () => { hid.value = sel[0] || ''; if (hid.onchange) hid.onchange(); };
  const drawChips = () => {
    chips.innerHTML = sel.map(pid => { const p = S.people.find(x => x.id === pid); return p ? `<span class="pchip" title="${esc(ppLabel(p))}">${esc(p.name)}${p.title ? `<small>${esc(p.title)}</small>` : ''}<button type="button" data-rm="${pid}" aria-label="빼기">✕</button></span>` : ''; }).join('')
      + (sel.length > 1 ? `<span class="pcount">${sel.length}명</span>` : '');
    chips.hidden = !sel.length; if (clr) clr.hidden = sel.length < 2;
    q.placeholder = sel.length ? '함께할 성도 더 넣기' : '성도 추가 — 이름·사랑방·직분·전화 (초성도 됨)';
  };
  const add = p => { if (p && !sel.includes(p.id)) { sel.push(p.id); drawChips(); changed(); } };
  const draw = () => {
    rows = findPeople(q.value, 60).filter(p => !sel.includes(p.id)).slice(0, 40); idx = rows.length ? 0 : -1;
    list.innerHTML = rows.length ? rows.map((p, i) => `<button type="button" class="ppick-r ${i === idx ? 'on' : ''}" data-i="${i}"><b>${esc(p.name)}</b> <span>${esc(p.title || '')}</span><small>${esc([Care.meta(p), p.group].filter(Boolean).join(' · '))}</small></button>`).join('') + (rows.length >= 40 ? '<div class="ppick-more">더 있습니다 · 글자를 더 넣어 주세요</div>' : '') : '<div class="ppick-more">찾는 성도가 없습니다</div>';
    list.hidden = false;
  };
  chips.addEventListener('click', e => { const b = e.target.closest('[data-rm]'); if (b) { sel = sel.filter(x => x !== b.dataset.rm); drawChips(); changed(); } });
  q.addEventListener('focus', draw); q.addEventListener('input', draw);
  q.addEventListener('keydown', e => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); if (!rows.length) return; idx = (idx + (e.key === 'ArrowDown' ? 1 : -1) + rows.length) % rows.length; list.querySelectorAll('.ppick-r').forEach((b, i) => b.classList.toggle('on', i === idx)); const on = list.querySelector('.ppick-r.on'); on && on.scrollIntoView({ block: 'nearest' }); }
    else if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); if (idx >= 0) { add(rows[idx]); q.value = ''; draw(); } }
    else if (e.key === 'Backspace' && !q.value && sel.length) { sel.pop(); drawChips(); changed(); }
    else if (e.key === 'Escape' && !list.hidden) { e.stopPropagation(); list.hidden = true; } });
  list.addEventListener('mousedown', e => e.preventDefault());
  list.addEventListener('click', e => { const b = e.target.closest('.ppick-r'); if (b) { add(rows[+b.dataset.i]); q.value = ''; draw(); } });
  q.addEventListener('blur', () => setTimeout(() => { list.hidden = true; q.value = ''; }, 120));
  if (gsel) gsel.onchange = () => { const g = gsel.value; if (!g) return; const before = sel.length;
    S.people.filter(p => p.group === g).sort((a, b) => a.name.localeCompare(b.name, 'ko')).forEach(p => { if (!sel.includes(p.id)) sel.push(p.id); });
    gsel.value = ''; drawChips(); changed(); toast(`${g} ${sel.length - before}명을 넣었습니다`); };
  if (clr) clr.onclick = () => { sel = []; drawChips(); changed(); };
  drawChips();
  return () => sel.slice();
}
// 함께한 심방 한 번에 기록 (사랑방 심방 등)
function groupVisitModal(key) {
  const [eid, date] = String(key).split('@'); const ev = S.events.find(e => e.id === eid); if (!ev) return;
  const o = Cal.expand([ev], date || ymd(new Date()), date || ymd(new Date()))[0] || Object.assign({ occDate: (ev.start || '').slice(0, 10) }, ev);
  const ids = evIds(o).filter(id => S.people.some(p => p.id === id)); const d0 = o.occDate || ymd(new Date());
  const types = S.settings.followups.map(f => f.type); const t0 = types.find(t => /사랑방|구역|소그룹/.test(t)) || types.find(t => /심방/.test(t)) || types[0];
  const done = id => S.visits.some(v => v.personId === id && v.date === d0);
  modal(`<h3>함께한 심방 기록 <span class="faint" style="font-size:13px;font-weight:400">${esc(o.title || '')} · ${fmtDate(d0)}</span></h3>
    <div class="form">
      <label>함께한 분</label><div><div class="gv-list">${ids.map(id => { const p = S.people.find(x => x.id === id); return `<label class="gv-r"><input type="checkbox" value="${id}" ${done(id) ? 'disabled' : 'checked'}> <b>${esc(p.name)}</b> <span class="faint">${esc([p.title, p.group].filter(Boolean).join(' · '))}</span>${done(id) ? ' <span class="chip green">기록됨</span>' : ''}</label>`; }).join('')}</div>
        <div class="row" style="margin-top:6px"><button type="button" class="ghost small" id="gvAll">모두</button><button type="button" class="ghost small" id="gvNone">모두 빼기</button><span class="faint" id="gvN"></span></div></div>
      <label>날짜</label><div class="row"><input type="date" id="gvDate" value="${d0}"><select id="gvType">${types.map(t => `<option ${t === t0 ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></div>
      <label>나눈 이야기</label><textarea id="gvContent" rows="4" placeholder="말씀 · 나눔 · 기도제목 (함께한 분 모두의 기록에 남습니다)">${esc(o.memo || '')}</textarea>
      <label>말씀</label><input type="text" id="gvVerse" placeholder="예) 시편 23:1">
    </div>
    <div class="btns"><span class="grow"></span><button id="gvCancel">나중에</button><button class="primary" id="gvSave">기록하기</button></div>`);
  const boxes = () => $$('.gv-list input:not(:disabled)');
  const cnt = () => { $('#gvN').textContent = `${boxes().filter(b => b.checked).length}명 기록`; };
  $$('.gv-list input').forEach(b => b.onchange = cnt); cnt();
  $('#gvAll').onclick = () => { boxes().forEach(b => b.checked = true); cnt(); };
  $('#gvNone').onclick = () => { boxes().forEach(b => b.checked = false); cnt(); };
  $('#gvCancel').onclick = closeModal;
  $('#gvSave').onclick = async () => {
    const pick = boxes().filter(b => b.checked).map(b => b.value); if (!pick.length) { toast('기록할 분을 골라 주세요'); return; }
    const r = await act('visit.addMany', { personIds: pick, date: $('#gvDate').value || d0, type: $('#gvType').value, content: $('#gvContent').value.trim(), verse: $('#gvVerse').value.trim(), eventId: ev.id, occDate: d0 });
    closeModal(); toast(`${(r && r.added) || pick.length}명의 심방 기록을 남겼습니다`);
  };
}
// ── 성도·심방 ────────────────────────────────────────────
async function renderPeople() {
  if (S.settings.lockPeople && !peopleUnlocked) {
    view.innerHTML = `<div class="lock"><h1>성도·심방 기록</h1><p class="muted">심방 기록은 잠겨 있습니다.</p><button class="primary" id="unlock">Touch ID로 열기</button><p class="faint" id="lockMsg"></p></div>`;
    $('#unlock').onclick = async () => {
      const r = await sd.auth();
      if (r.ok) { peopleUnlocked = true; render(true); }
      else $('#lockMsg').textContent = r.reason === 'notouch' ? '이 맥에서는 Touch ID를 쓸 수 없습니다. 설정에서 잠금을 끄시거나 Touch ID 키보드를 연결해 주세요.' : '취소되었습니다.';
    };
    return;
  }
  if (ui.peopleView === 'report') return renderReport();
  if (ui.peopleView === 'table') return renderPeopleTable();
  const q = ui.personQ.trim();
  const filterKey = JSON.stringify([q, ui.personGroup]);
  if (ui.personFilterKey !== filterKey) { ui.personFilterKey = filterKey; ui.personLimit = 100; }
  const groups = [...new Set(S.people.map(p => p.group).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'ko'));
  const list = S.people.filter(p => (!ui.personGroup || p.group === ui.personGroup) && (!q || (Pastoral.matches(p,q)||Pastoral.normalized([p.memo,p.role,p.guide,(p.tags||[]).join(' ')].join(' ')).includes(Pastoral.normalized(q)))))
    .sort((a, b) => a.name.localeCompare(b.name, 'ko'));
  const LV = {}; for (const v of S.visits) { const o = LV[v.personId]; if (!o || (v.date || '') > (o.date || '')) LV[v.personId] = v; }
  const lastVisit = id => LV[id];
  const oldList = $('.plist'), keepScroll = oldList && view.dataset.tab === 'people' ? oldList.scrollTop : 0;
  if (ui.personId && !S.people.some(p => p.id === ui.personId)) ui.personId = null;
  const cur = S.people.find(p => p.id === ui.personId);
  view.innerHTML = `
    <div class="page-head"><div><h1>성도·심방</h1><div class="sub">성도 ${S.people.length}명 · 심방 기록 ${S.visits.length}건</div></div>
      <div class="row"><div class="seg"><button class="${ui.peopleView !== 'table' ? 'on' : ''}" data-pv="card">카드</button><button class="${ui.peopleView === 'table' ? 'on' : ''}" data-pv="table">표</button></div><button id="toReport">심방 보고서</button><button id="imp">명단 가져오기</button>${S.people.length ? '<button id="cleanP">명단 정리</button>' : ''}<button class="primary" id="addP">새 성도</button></div></div>
    <div class="people ${cur ? 'has-cur' : ''}">
      <div class="card plist-card" style="padding:12px">
        <div class="row" style="margin-bottom:8px"><input type="search" id="pq" class="grow" placeholder="이름·${esc(gName())}·메모 검색" value="${esc(q)}"></div>
        ${groups.length ? `<select id="pgroup" style="width:100%;margin-bottom:8px"><option value="">모든 ${esc(gName())}</option>${groups.map(g => `<option ${g === ui.personGroup ? 'selected' : ''}>${esc(g)}</option>`).join('')}</select>` : ''}
        <div class="plist">${list.length ? list.slice(0, ui.personLimit).map(p => { const lv = lastVisit(p.id); return `<div class="pitem ${p.id === ui.personId ? 'on' : ''}" data-pid="${p.id}">
          <div><div class="pn">${esc(p.name)} <span class="faint" style="font-weight:400">${esc(p.title)}</span>${p.nc && !p.nc.stopped ? ' <span class="dot nc" title="새가족"></span>' : ''}${(p.tags || []).length ? ' <span class="dot tgd" title="' + esc(p.tags.join(', ')) + '"></span>' : ''}</div><div class="pg">${esc([p.group, Care.meta(p)].filter(Boolean).join(' · '))}</div></div>
          <div class="pg">${lv ? fmtDate(lv.date) : ''}</div></div>`; }).join('') : (S.people.length ? '<div class="empty">찾는 성도가 없습니다.</div>' : `<div class="empty">아직 성도가 없습니다. 엑셀 샘플에 명단을 채운 뒤 '명단 가져오기'로 한 번에 넣을 수 있습니다.</div><button class="small" id="sampleBtn">엑셀 샘플 받기</button>`)}${list.length > ui.personLimit ? `<button class="morebtn" id="peopleMore">100명 더 보기 · ${Math.min(ui.personLimit, list.length)} / ${list.length}명</button>` : ''}</div>
      </div>
      <div class="pdetail">${cur ? `<button class="ghost small pback" id="pBack">‹ 성도 목록</button>${personCard(cur)}` : `<div class="card"><div class="empty">왼쪽에서 성도를 고르시면 카드와 심방 기록이 보입니다.</div></div>`}</div>
    </div>`;
  $('#pq').addEventListener('input', debounce(e => { ui.personQ=e.target.value;if(tab!=='people')return;render(true);const v=$('#pq');if(v){v.focus();v.setSelectionRange(v.value.length,v.value.length);} }, 250));
  const pg = $('#pgroup'); if (pg) pg.onchange = () => { ui.personGroup = pg.value; render(true); };
  const pl = $('.plist'); if (pl && keepScroll) pl.scrollTop = keepScroll;
  $$('.plist [data-pid]').forEach(el => el.onclick = () => showPerson(el.dataset.pid));
  $('#addP').onclick = async () => { const p = await act('person.add', { name: '새 성도' }); ui.personId = p.id; render(true); const n = $('#fName'); if (n) { n.focus(); n.select(); } };
  const more = $('#peopleMore'); if (more) more.onclick = () => { ui.personLimit += 100; renderPeople(); };
  $('#imp').onclick = importPeople;
  const sb = $('#sampleBtn'); if (sb) sb.onclick = saveSample;
  const cp = $('#cleanP'); if (cp) cp.onclick = () => cleanPeople(list, !!(q || ui.personGroup));
  $('#toReport').onclick = () => { ui.peopleView = 'report'; render(true); };
  $$('[data-pv]').forEach(b => b.onclick = () => { ui.peopleView = b.dataset.pv; render(true); });
  if (cur) bindPersonCard(cur);
  const pb = $('#pBack'); if (pb) pb.onclick = () => { ui.personId = null; render(true); };
}
// 성도 하나를 고를 때: 900명 목록을 다시 그리지 않고 오른쪽 카드만 바꿉니다 (목록 스크롤 위치도 그대로)
function showPerson(id) {
  const p = S.people.find(x => x.id === id), box = $('.pdetail'), wrap = $('.people');
  if (!p || !box || !wrap) { ui.personId = id; return render(true); }
  ui.personId = id;
  $$('.plist .pitem.on').forEach(el => el.classList.remove('on'));
  const el = $(`.plist [data-pid="${id}"]`); if (el) el.classList.add('on');
  wrap.classList.add('has-cur');
  box.innerHTML = `<button class="ghost small pback" id="pBack">‹ 성도 목록</button>${personCard(p)}`;
  bindPersonCard(p);
  $('#pBack').onclick = () => { ui.personId = null; render(true); };
  if (window.innerWidth > 900) box.scrollIntoView({ block: 'nearest' }); else view.scrollTop = 0;
}

function personCard(p) {
  const visits = S.visits.filter(v => v.personId === p.id).sort((a, b) => b.date.localeCompare(a.date));
  const todos = S.todos.filter(t => t.personId === p.id && !t.done);
  const events = Cal.expand(S.events.filter(e => evIds(e).includes(p.id) || Object.values(e.overrides || {}).some(ov => (ov.personIds || []).includes(p.id))), ymd(new Date()), ymd(addDays(new Date(), 90))).slice(0, 5);
  const types = S.settings.followups.map(f => f.type);
  const f = (id, label, val, ph = '') => `<label>${label}</label><input type="text" id="${id}" data-f="${id.slice(1).toLowerCase()}" value="${esc(val)}" placeholder="${ph}">`;
  return `<div class="person-workspace"><section class="card person-header"><div><h2>${esc(p.name)} ${esc(p.title||'')}</h2><p class="faint">${esc(p.group||'소속 미입력')} · ${esc(phoneOf(p)||'연락처 미입력')}</p></div><div class="person-header-actions"><button id="pastPrep" class="primary">심방 준비</button><button id="personMessage">연락·기록</button><details class="person-more"><summary>더 보기</summary><button id="personVisit">심방 기록 쓰기</button><button id="delP" class="danger">성도 삭제</button></details></div></section>
  <div class="seg person-tabs" role="tablist" aria-label="성도 카드">${[['basic','기본 정보'],['family','가족'],['visits','심방 기록'],['prayers','기도제목']].map(([key,label])=>`<button id="person-tab-${key}" role="tab" aria-controls="person-panel-${key}" data-person-tab="${key}">${label}</button>`).join('')}</div>
  <div id="person-panel-basic" data-person-panel="basic" role="tabpanel" aria-labelledby="person-tab-basic"><div class="card"><h2>기본 정보</h2><div class="form">
        ${f('fName', '이름', p.name)}${f('fTitle', '직분', p.title, '예) 집사, 권사, 장로, 청년')}${f('fGroup', gName(), p.group)}${f('fRole', '그룹직책', p.role || '', '예) 사랑방장')}
        ${f('fPhone', '연락처', p.phone)}
        <label>생년월일</label><div class="row" style="flex-wrap:wrap"><input type="date" id="fBirth" data-f="birth" value="${esc(p.birth || '')}" style="flex:1;min-width:140px"><label class="cap-opt"><input type="checkbox" id="fLunar" ${p.lunar ? 'checked' : ''}> 음력</label>${Care.age(p, ymd(new Date())) != null ? `<span class="faint">${Care.age(p, ymd(new Date()))}세</span>` : ''}</div>
        <label>성별</label><div class="seg" id="fGenderSeg">${['여', '남', ''].map(g => `<button class="${Care.gender(p) === g ? 'on' : ''}" data-g="${g}">${g || '모름'}</button>`).join('')}</div>
        
        <details class="full more"><summary>명단 정보 더 보기</summary><div class="form" style="margin-top:8px">
          ${f('fTel', '다른 전화', p.tel || '')}${f('fFaith', '신급', p.faith || '', '예) 세례, 입교, 학습')}
          <label>등록일</label><input type="date" id="fRegistered" data-f="registered" value="${esc(p.registered || '')}">
          ${f('fGuide', '인도자', p.guide || '')}
          <label>최근심방일</label><input type="date" id="fLastVisitExt" data-f="lastvisitext" value="${esc(p.lastVisitExt || '')}">
        </div></details>
        <label>메모</label><textarea id="fMemo" data-f="memo" rows="2">${esc(p.memo)}</textarea>

  </div></div>${personCareCard(p)}${todos.length||events.length?`<div class="card"><h2>예정된 돌봄</h2>${events.map(e=>evRow(e,true)).join('')}${todos.map(todoRow).join('')}</div>`:''}</div>
  <div id="person-panel-family" data-person-panel="family" role="tabpanel" aria-labelledby="person-tab-family" hidden><section class="card"><h2>가족과 주소</h2><div class="form">${f('fFamily','가족 메모',p.family||'')}${f('fAddress','주소',p.address||'')}${f('fHouseholder','신앙세대주',p.householder||'')}${f('fRelation','세대주와 관계',p.relation||'')}</div><h3 class="set-h3">연결된 가족 카드</h3>${Pastoral.preparation(S,p,TODAY(),Care,Cal).family.filter(x=>x.id!==p.id).map(x=>`<button class="family-link" data-card="${esc(x.id)}">${esc(x.name)} ${esc(x.title||'')}</button>`).join('')||'<p class="faint">명단에 연결된 가족 카드가 없습니다.</p>'}</section></div>
  <div id="person-panel-visits" data-person-panel="visits" role="tabpanel" aria-labelledby="person-tab-visits" hidden><div class="review-visit-toolbar"><button class="primary" id="showVisitEntry">새 심방 기록</button></div>
    <details class="card visit-entry" id="visitEntry"><summary>심방 기록 입력</summary>
      <div class="form">
        <label>날짜</label><div class="row"><input type="date" id="vDate" value="${ymd(new Date())}"><select id="vType">${types.map(t => `<option>${esc(t)}</option>`).join('')}</select></div>
        <label>동행자</label><input type="text" id="vWith" placeholder="함께 간 분">
        <label>나눈 이야기</label><textarea id="vContent" rows="3"></textarea>
        <label>본문 말씀</label><input type="text" id="vVerse" placeholder="예) 시편 23:1">
        <label>기도제목</label><input type="text" id="vPrayer" placeholder="적으면 성도 카드의 기도제목도 바뀝니다">
        <label></label><label class="cap-opt"><input type="checkbox" id="vFollow" checked> <span id="vFollowTxt"></span></label>
      </div>
      <div class="btns" style="display:flex;justify-content:flex-end;margin-top:10px"><button class="primary" id="vSave">심방 기록 저장</button></div></details>
    <div class="card"><h2>지난 심방 <span class="count">${visits.length}</span></h2>
      ${visits.length ? visits.map(v => `<div class="visit"><div class="vh"><b>${fmtDate(v.date, true)}</b><span class="chip green">${esc(v.type)}</span>${v.with ? `<span class="faint">동행 ${esc(v.with)}</span>` : ''}<span class="grow"></span><button class="ghost small danger" data-vdel="${v.id}">삭제</button></div>
        ${v.content ? `<div class="vb">${esc(v.content)}</div>` : ''}${v.verse ? `<div class="vv">말씀 · ${esc(v.verse)}</div>` : ''}${v.prayer ? `<div class="vv">기도 · ${esc(v.prayer)}</div>` : ''}</div>`).join('') : '<div class="empty">아직 심방 기록이 없습니다.</div>'}
    </div>
  </div><div id="person-panel-prayers" data-person-panel="prayers" role="tabpanel" aria-labelledby="person-tab-prayers" hidden><section class="card"><h2>기존 기도제목</h2><textarea id="fPrayer" data-f="prayer" rows="3" class="full-width">${esc(p.prayer||'')}</textarea><p class="faint">기존에 작성한 기도제목을 그대로 보존합니다.</p></section>${window.PastoralUI?PastoralUI.prayerHtml(p):''}</div></div>`;
}
function bindPersonCard(p) {
  $('#personMessage').onclick = e => msgMenu(e.currentTarget, p.id);
  $('#personVisit').onclick = () => { $('#vContent').scrollIntoView({ block: 'center', behavior: 'smooth' }); $('#vContent').focus({ preventScroll: true }); };
  bindExtLinks($('.pdetail')); 
  const FIELD = { lastvisitext: 'lastVisitExt', registered: 'registered', householder: 'householder' };
  const save = (field,val) => window.PastoralUI ? PastoralUI.savePersonField(p.id,FIELD[field]||field,val) : act('person.update',{id:p.id,[FIELD[field]||field]:val});
  $$('[data-f]').forEach(el => el.addEventListener(el.type === 'date' ? 'change' : 'input', () => save(el.dataset.f, el.value)));
  $('#fLunar').onchange = e => act('person.update', { id: p.id, lunar: e.target.checked });
  $$('#fGenderSeg [data-g]').forEach(b => b.onclick = () => act('person.update', { id: p.id, gender: b.dataset.g }));
  $('#fBirth').addEventListener('change', () => setTimeout(() => render(true), 500));
  bindPersonCare(p);
  $('#delP').onclick = () => confirmBox(`${p.name} 성도 카드와 심방 기록을 모두 삭제할까요?`, () => { ui.personId = null; act('person.delete', { id: p.id }); });
  const ft = () => {
    const rule = S.settings.followups.find(f => f.type === $('#vType').value);
    const base = parseLocal($('#vDate').value) || new Date();
    $('#vFollowTxt').textContent = rule && rule.first ? `후속 연락 할 일 만들기 · ${rule.first}일 뒤 ${fmtDate(addDays(base, rule.first))}${rule.next ? (rule.repeat ? `, 이후 ${rule.next}일마다` : `, 그 뒤 ${rule.next}일 후 한 번 더`) : ''}${rule.note ? ` (${rule.note})` : ''}` : '이 심방 종류는 후속 연락을 만들지 않습니다';
    $('#vFollow').disabled = !(rule && rule.first);
  };
  $('#vType').onchange = ft; $('#vDate').onchange = ft; ft();
  $('#vSave').onclick = async () => {
    const r = await act('visit.add', { personId: p.id, date: $('#vDate').value, type: $('#vType').value, with: $('#vWith').value.trim(),
      content: $('#vContent').value.trim(), verse: $('#vVerse').value.trim(), prayer: $('#vPrayer').value.trim(), followup: $('#vFollow').checked && !$('#vFollow').disabled });
    toast(r && r.todo ? `심방 기록 저장 · ${relDue(r.todo.due)} 안부 연락 할 일이 생겼습니다` : '심방 기록을 저장했습니다');
    render(true);
  };
  $$('[data-vdel]').forEach(b => b.onclick = () => confirmBox('이 심방 기록을 삭제할까요?', () => act('visit.delete', { id: b.dataset.vdel })));
  bindRows();
  if(window.PastoralUI)PastoralUI.bindPerson(p);
}

// 성도 표 (돌봄 알림판 방식): 정렬 · 묶음 · 가정 · 생년월일(음→양) · 상황태그 · 마지막 심방
const PSORTS = [['group', () => gName() + '별'], ['title', () => '직분별'], ['age', () => '나이순'], ['name', () => '이름순'], ['last', () => '오래 못 뵌 순']];
function renderPeopleTable() {
  const c = CC(), today = TODAY(), T = Care.touchIndex(S), q = ui.personQ.trim().replace(/\s/g, ''), qd = q.replace(/\D/g, '');
  ui.psort = ui.psort || 'group';
  const groups = [...new Set(S.people.map(p => p.group).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'ko', { numeric: true }));
  const TG = new Map(), tagsOf = p => { let t = TG.get(p.id); if (!t) { t = Care.allTags(p, c, today); TG.set(p.id, t); } return t; };
  const tags = [...new Set(S.people.flatMap(p => tagsOf(p)))].sort();
  let list = S.people.filter(p => (!ui.personGroup || p.group === ui.personGroup) && (!ui.personTag || tagsOf(p).includes(ui.personTag)) &&
    (!q || [p.name, p.group, p.title, p.role].join('').replace(/\s/g, '').includes(q) || (qd.length >= 3 && String(p.phone || '').replace(/\D/g, '').includes(qd))));
  const days = p => T[p.id] ? Care.daysBetween(T[p.id].date, today) : null;
  const by = {
    group: [p => p.group || '(소속 없음)', (a, b) => a.localeCompare(b, 'ko', { numeric: true })],
    title: [p => Care.titleOf(p, c), (a, b) => titleRank(a) - titleRank(b) || a.localeCompare(b, 'ko')],
    age: [p => { const a = Care.age(p, today); return a == null ? '나이 모름' : a >= 80 ? '80세 이상' : a >= 70 ? '70대' : a >= 60 ? '60대' : a >= 50 ? '50대' : a >= 40 ? '40대' : a >= 30 ? '30대' : a >= 20 ? '20대' : '20세 미만'; }, (a, b) => (b === '나이 모름') - (a === '나이 모름') || b.localeCompare(a, 'ko', { numeric: true })],
    name: [() => '이름순', () => 0],
    last: [p => { const d = days(p); return d == null ? '기록 없음' : d >= 365 ? '1년 넘음' : d >= 180 ? '6개월 넘음' : d >= 90 ? '3개월 넘음' : '최근 3개월'; }, (a, b) => ['기록 없음', '1년 넘음', '6개월 넘음', '3개월 넘음', '최근 3개월'].indexOf(a) - ['기록 없음', '1년 넘음', '6개월 넘음', '3개월 넘음', '최근 3개월'].indexOf(b)]
  }[ui.psort];
  const inner = (a, b) => ui.psort === 'age' ? (Care.age(b, today) || -1) - (Care.age(a, today) || -1) : ui.psort === 'last' ? (days(b) == null ? 1e9 : days(b)) - (days(a) == null ? 1e9 : days(a)) : titleRank(Care.titleOf(a, c)) - titleRank(Care.titleOf(b, c)) || a.name.localeCompare(b.name, 'ko');
  const G = {}; for (const p of list) (G[by[0](p)] = G[by[0](p)] || []).push(p);
  const keys = Object.keys(G).sort(by[1]);
  // 성도가 많으면 표를 나눠 그립니다: 처음 줄들은 바로, 나머지는 잠깐씩 이어서
  const ROWS = keys.map(k => [`<tr class="grp-h"><td colspan="8">${esc(k)} · ${G[k].length}명</td></tr>`].concat(G[k].sort(inner).map(p => { const d = days(p), nb = p.lunar ? Care.birthdayIn(p, +today.slice(0, 4)) : '', a = Care.age(p, today);
        return `<tr data-pid="${p.id}"><td><div class="nm">${avatar(p.name)}<span>${esc(p.name)}</span>${Care.gender(p) ? `<small>${esc(Care.gender(p))}</small>` : ''}</div></td><td>${esc(Care.titleOf(p, c))}</td><td class="faint">${esc(p.group || '')}</td>
          <td class="faint">${p.householder && p.householder !== p.name ? esc(p.householder) + ' ' + esc(p.relation || '') : p.householder ? '세대주' : ''}</td><td>${esc(p.phone || '-')}</td>
          <td class="faint">${p.birth ? dotD(p.birth) + (p.lunar ? ` (음)${nb ? ` <span style="color:var(--accent)">→ ${md(nb)}</span>` : ''}` : '') + (a != null ? ` · 만 ${a}` : '') : ''}</td>
          <td class="tgs">${tagsOf(p).map(tagHtml).join('')}</td><td>${T[p.id] ? `<span class="${d >= c.visitCycleDays ? 'warn' : ''}">${dotD(T[p.id].date)}</span> <span class="faint">${d}일 전</span>` : '<span class="faint">기록 없음</span>'}</td></tr>`; }))).flat(), FIRST = 160;
  view.innerHTML = `<div class="page-head"><div><h1>성도·심방</h1><div class="sub">성도 ${S.people.length}명 · 보이는 ${list.length}명</div></div>
      <div class="row"><div class="seg"><button data-pv="card">카드</button><button class="on" data-pv="table">표</button></div><button id="imp">명단 가져오기</button><button class="primary" id="addP">새 성도</button></div></div>
    <div class="toolbar"><input type="search" id="pq" placeholder="이름, 전화번호, ${esc(gName())}로 찾기" value="${esc(ui.personQ)}" style="width:min(320px,100%)">
      <select id="pgroup"><option value="">${esc(gName())} 전체</option>${groups.map(g => `<option ${g === ui.personGroup ? 'selected' : ''}>${esc(g)}</option>`).join('')}</select>
      <select id="ptag"><option value="">상황태그 전체</option>${tags.map(t => `<option ${t === ui.personTag ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select>
      <div class="seg">${PSORTS.map(([k, l]) => `<button class="${ui.psort === k ? 'on' : ''}" data-ps="${k}">${l()}</button>`).join('')}</div></div>
    <div class="tablewrap"><table class="ptable"><thead><tr><th>이름</th><th>직분</th><th>${esc(gName())}</th><th>가정</th><th>연락처</th><th>생년월일</th><th>상황태그</th><th>마지막 심방·통화</th></tr></thead><tbody id="ptbody">${ROWS.slice(0, FIRST).join('')}
    </tbody></table></div>`;
  $('#pq').addEventListener('input', debounce(e => { ui.personQ = e.target.value; render(true); const v = $('#pq'); v.focus(); v.setSelectionRange(v.value.length, v.value.length); }, 250));
  $('#pgroup').onchange = e => { ui.personGroup = e.target.value; render(true); };
  $('#ptag').onchange = e => { ui.personTag = e.target.value; render(true); };
  $$('[data-ps]').forEach(b => b.onclick = () => { ui.psort = b.dataset.ps; render(true); });
  $$('[data-pv]').forEach(b => b.onclick = () => { ui.peopleView = b.dataset.pv; render(true); });
  const tb = $('#ptbody');
  tb.onclick = e => { const tr = e.target.closest('tr[data-pid]'); if (tr) { ui.personId = tr.dataset.pid; ui.peopleView = 'card'; render(true); } };
  let at = FIRST; const more = () => { if (!tb.isConnected || at >= ROWS.length) return; tb.insertAdjacentHTML('beforeend', ROWS.slice(at, at + 200).join('')); at += 200; requestAnimationFrame(more); };
  if (ROWS.length > FIRST) requestAnimationFrame(more);
  $('#imp').onclick = importPeople;
  $('#addP').onclick = async () => { const p = await act('person.add', { name: '새 성도' }); ui.personId = p.id; ui.peopleView = 'card'; render(true); };
}

function saveSample() { sd.saveSample().then(ok => ok && toast('엑셀 샘플을 저장했습니다. 채운 뒤 \'명단 가져오기\'로 넣으세요')); }

// 명단 한꺼번에 지우기 — 지우기 전 자동 백업
function cleanPeople(visible, filtered) {
  const all = S.people;
  const groups = [...new Set(all.map(p => p.group).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'ko'));
  const visitCount = ids => S.visits.filter(v => ids.has(v.personId)).length;
  modal(`<h3>명단 정리</h3>
    <p class="muted">지울 범위를 고르세요. 그 성도의 심방 기록과 후속 연락 할 일도 함께 지워집니다. 지우기 직전 상태는 자동으로 백업되어, 설정 → 백업에서 되돌릴 수 있습니다.</p>
    <div class="stack" style="gap:8px">
      <label class="cap-opt"><input type="radio" name="scope" value="all" checked> 전체 성도 ${all.length}명</label>
      ${filtered ? `<label class="cap-opt"><input type="radio" name="scope" value="visible"> 지금 목록에 보이는 ${visible.length}명 (검색·사랑방 거른 결과)</label>` : ''}
      ${groups.length ? `<label class="cap-opt"><input type="radio" name="scope" value="group"> 사랑방별 <select id="cgroup">${groups.map(g => `<option>${esc(g)}</option>`).join('')}</select></label>` : ''}
      <label class="cap-opt"><input type="radio" name="scope" value="novisit"> 심방 기록이 하나도 없는 성도만</label>
    </div>
    <p id="cinfo" style="margin:14px 0 6px;font-weight:600"></p>
    <div class="row"><input type="text" id="cconfirm" class="grow" placeholder="확인을 위해 삭제 라고 입력하세요"></div>
    <div class="btns"><button id="mCancel">취소</button><button class="primary" id="mOk" style="background:var(--red);border-color:var(--red)" disabled>삭제</button></div>`);
  const pick = () => {
    const sc = (document.querySelector('input[name=scope]:checked') || {}).value;
    if (sc === 'visible') return visible;
    if (sc === 'group') return all.filter(p => p.group === $('#cgroup').value);
    if (sc === 'novisit') return all.filter(p => !S.visits.some(v => v.personId === p.id));
    return all;
  };
  const upd = () => {
    const ids = new Set(pick().map(p => p.id));
    $('#cinfo').textContent = `성도 ${ids.size}명 · 심방 기록 ${visitCount(ids)}건이 지워집니다`;
    $('#mOk').disabled = !ids.size || $('#cconfirm').value.trim() !== '삭제';
  };
  $$('input[name=scope]').forEach(r => r.onchange = upd);
  const cg = $('#cgroup'); if (cg) cg.onchange = () => { document.querySelector('input[value=group]').checked = true; upd(); };
  $('#cconfirm').oninput = upd; upd();
  $('#mCancel').onclick = closeModal;
  $('#mOk').onclick = async () => {
    const ids = pick().map(p => p.id);
    const r = await act('person.deleteMany', { ids });
    closeModal(); ui.personId = null; ui.personGroup = ''; ui.personQ = '';
    toast(`${r.deleted}명을 지웠습니다 (자동 백업 저장됨)`); render(true);
  };
}

async function importPeople() {
  const r = await sd.importPeople();
  if (!r) return;
  if (!r.people.length) { modal(`<h3>가져올 성도가 없습니다</h3><p class="muted">제목 줄에 '이름' 칸이 있는지 확인해 주세요. 교회 시스템 명단(소속·그룹직책·이름·교회직분·생년월일·양/음·핸드폰·최초입력일·최근심방일·인도자·특이사항 …)과 샘플 양식(이름, 직분, 사랑방, 연락처, 가족, 주소, 메모)을 읽을 수 있습니다.</p><div class="btns"><button id="mSample">엑셀 샘플 받기</button><button class="primary" id="mOk">확인</button></div>`); $('#mOk').onclick = closeModal; $('#mSample').onclick = saveSample; return; }
  modal(`<h3>성도 명단 가져오기</h3>
    <p class="muted">${esc(r.file)}에서 <b>${r.people.length}명</b>을 찾았습니다. 이미 있는 분(이름+생년월일, 또는 이름+연락처가 같은 분)은 명단 칸만 새로 고치고, 심방 기록·메모·기도제목·돌봄 표시는 그대로 둡니다.</p>
    <div style="overflow-x:auto"><table class="report-table"><tr><th>이름</th><th>직분</th><th>${esc(gName())}</th><th>연락처</th><th>생년월일</th><th>등록일</th></tr>
      ${r.people.slice(0, 8).map(p => `<tr><td>${esc(p.name)}</td><td>${esc(p.title)}</td><td>${esc(p.group)}</td><td>${esc(p.phone)}</td><td>${esc(p.birth || '')}${p.lunar ? ' 음' : ''}</td><td>${esc(p.registered || '')}</td></tr>`).join('')}
      ${r.people.length > 8 ? `<tr><td colspan="6" class="faint">… 외 ${r.people.length - 8}명</td></tr>` : ''}</table></div>
    ${r.people.some(p => p.registered) ? `<label class="cap-opt" style="margin-top:10px"><input type="checkbox" id="mNc" checked> 최근 ${Care.settings(S.settings).newcomerDays}일 안에 등록한 분은 새가족 정착 과정에 올리기</label>` : ''}
    <div class="btns"><button id="mCancel">취소</button><button class="primary" id="mOk">${r.people.length}명 가져오기</button></div>`);
  $('#mCancel').onclick = closeModal;
  $('#mOk').onclick = async () => { const button = $('#mOk'); if (button.disabled) return; button.disabled = true; button.textContent = '저장 중…'; const nc = $('#mNc');
    try { const res = await act('person.import', { people: r.people, autoNewcomer: nc ? nc.checked : false }); closeModal();
    toast([res.added ? `${res.added}명 추가` : '', res.updated ? `${res.updated}명 새로 고침` : '', res.skipped ? `${res.skipped}명 그대로` : '', res.newcomers ? `새가족 ${res.newcomers}명` : ''].filter(Boolean).join(' · ') || '바뀐 것이 없습니다');
    } catch (err) { button.disabled = false; button.textContent = `${r.people.length}명 가져오기`; toast('저장하지 못했습니다: ' + (err.message || err)); } };
}

function renderReport() {
  const now = new Date();
  const q = Math.floor(now.getMonth() / 3);
  ui.reportFrom = ui.reportFrom || ymd(new Date(now.getFullYear(), q * 3, 1));
  ui.reportTo = ui.reportTo || ymd(new Date(now.getFullYear(), q * 3 + 3, 0));
  const vs = S.visits.filter(v => v.date >= ui.reportFrom && v.date <= ui.reportTo).sort((a, b) => a.date.localeCompare(b.date));
  const byType = {}; for (const v of vs) byType[v.type] = (byType[v.type] || 0) + 1;
  const persons = new Set(vs.map(v => v.personId)).size;
  const pl = id => { const p = S.people.find(x => x.id === id); return p ? `${p.name} ${p.title || ''}`.trim() : '(삭제된 성도)'; };
  const pgroup = id => (S.people.find(x => x.id === id) || {}).group || '';
  view.innerHTML = `
    <div class="page-head"><div><h1>심방 보고서</h1><div class="sub">기간을 고르면 심방 건수와 내용이 정리됩니다. '글로 복사'로 보고서에 붙여 넣으세요.</div></div>
      <div class="row"><button id="back">성도 목록으로</button><button class="primary" id="copy">글로 복사</button></div></div>
    <div class="card" style="margin-bottom:16px"><div class="row">
      <input type="date" id="rf" value="${ui.reportFrom}"> ~ <input type="date" id="rt" value="${ui.reportTo}">
      <button class="small" data-pr="q">이번 분기</button><button class="small" data-pr="y">올해</button><button class="small" data-pr="m">이번 달</button>
      <span class="grow"></span><b>총 ${vs.length}건 · ${persons}명</b></div>
      <div class="row" style="margin-top:10px;flex-wrap:wrap">${Object.entries(byType).sort((a, b) => b[1] - a[1]).map(([t, n]) => `<span class="chip green">${esc(t)} ${n}건</span>`).join('') || '<span class="faint">이 기간에는 심방 기록이 없습니다.</span>'}</div></div>
    <div class="card"><table class="report-table"><tr><th style="width:96px">날짜</th><th style="width:70px">종류</th><th style="width:150px">성도</th><th>내용</th></tr>
      ${vs.map(v => `<tr><td>${fmtDate(v.date)}</td><td>${esc(v.type)}</td><td>${esc(pl(v.personId))}<div class="faint">${esc(pgroup(v.personId))}</div></td><td>${esc(v.content)}${v.prayer ? `<div class="faint">기도 · ${esc(v.prayer)}</div>` : ''}</td></tr>`).join('')}</table></div>`;
  $('#back').onclick = () => { ui.peopleView = 'card'; render(true); };
  $('#rf').onchange = e => { ui.reportFrom = e.target.value; render(true); };
  $('#rt').onchange = e => { ui.reportTo = e.target.value; render(true); };
  $$('[data-pr]').forEach(b => b.onclick = () => {
    const y = now.getFullYear();
    if (b.dataset.pr === 'q') { ui.reportFrom = ymd(new Date(y, q * 3, 1)); ui.reportTo = ymd(new Date(y, q * 3 + 3, 0)); }
    if (b.dataset.pr === 'y') { ui.reportFrom = `${y}-01-01`; ui.reportTo = `${y}-12-31`; }
    if (b.dataset.pr === 'm') { ui.reportFrom = ymd(new Date(y, now.getMonth(), 1)); ui.reportTo = ymd(new Date(y, now.getMonth() + 1, 0)); }
    render(true);
  });
  $('#copy').onclick = () => {
    const lines = [`심방 보고 (${fmtDate(ui.reportFrom, true)} ~ ${fmtDate(ui.reportTo, true)})`, `총 ${vs.length}건 · ${persons}명`,
      Object.entries(byType).map(([t, n]) => `${t} ${n}건`).join(', '), '',
      ...vs.map(v => `- ${fmtDate(v.date)} [${v.type}] ${pl(v.personId)}${pgroup(v.personId) ? ` (${pgroup(v.personId)})` : ''}${v.content ? ': ' + v.content.replace(/\n/g, ' ') : ''}`)];
    navigator.clipboard.writeText(lines.join('\n')).then(() => toast('보고서를 복사했습니다'));
  };
}

// ── 설정 ────────────────────────────────────────────────
let settingsRenderId=0;
async function renderSettings() {
  const request=++settingsRenderId;
  const st = JSON.parse(JSON.stringify(S.settings));
  const touch = await sd.touchIdAvailable();
  if(request!==settingsRenderId||(tab!=='settings'&&tab!=='about'))return;
  const order = [1, 2, 3, 4, 5, 6, 0];
  const ov = Object.entries(st.commute.overrides || {}).sort((a, b) => a[0].localeCompare(b[0]));
  view.innerHTML = `
    <div class="page-head"><div><h1>설정</h1><div class="sub">바꾸시면 바로 저장됩니다.</div></div></div>
    <div class="grid2">
      <div class="stack">
        <div class="card set-sec"><h2>요일별 출근·퇴근 시간</h2><p>정한 시간이 되면 점검 창이 뜨고 깜빡입니다. 휴무일에는 묻지 않습니다.</p>
          <table class="set-table"><tr><th>요일</th><th>휴무</th><th>출근</th><th>퇴근</th></tr>
          ${order.map(d => { const x = st.commute.days[d]; return `<tr><td><b>${DAYS[d]}</b></td><td><input type="checkbox" data-day="${d}" data-k="off" ${x.off ? 'checked' : ''}></td>
            <td><input type="time" data-day="${d}" data-k="in" value="${x.in}" ${x.off ? 'disabled' : ''}></td><td><input type="time" data-day="${d}" data-k="out" value="${x.out}" ${x.off ? 'disabled' : ''}></td></tr>`; }).join('')}</table>
          <div class="row" style="margin-top:12px;flex-wrap:wrap">확인하지 않으면 <input type="number" id="rep" min="1" max="120" value="${st.commute.repeatMin}" style="width:64px"> 분 뒤 다시, 최대 <input type="number" id="max" min="1" max="30" value="${st.commute.maxRepeat}" style="width:64px"> 번 묻기</div></div>
        <div class="card set-sec"><h2>특별한 날</h2><p>새벽기도 인도, 행사, 휴가처럼 그날만 시간이 다를 때 적어 두세요.</p>
          ${ov.length ? `<table class="set-table"><tr><th>날짜</th><th>내용</th><th></th></tr>${ov.map(([d, x]) => `<tr><td>${fmtDate(d, true)}</td><td>${x.off ? '휴무' : `출근 ${x.in} · 퇴근 ${x.out}`}</td><td><button class="ghost small danger" data-ovdel="${d}">삭제</button></td></tr>`).join('')}</table>` : ''}
          <div class="row" style="margin-top:10px;flex-wrap:wrap"><input type="date" id="ovD"><label class="cap-opt"><input type="checkbox" id="ovOff"> 휴무</label>
            <input type="time" id="ovIn" value="05:00"><input type="time" id="ovOut" value="18:00"><button class="small" id="ovAdd">추가</button></div></div>
        <div class="card set-sec"><h2>구글 캘린더 불러오기</h2>
          <p>교회 행사 달력을 일정 화면에 함께 보여 줍니다 (읽기 전용, 30분마다 새로 읽음).<br>주소 찾기: 컴퓨터 브라우저에서 구글 캘린더 → 왼쪽 캘린더 이름 옆 ⋮ → <b>설정 및 공유</b> → 아래쪽 <b>캘린더 통합</b> → <b>iCal 형식의 비공개 주소</b>를 복사해 넣으세요.</p>
          <div class="edit-list cal-list" id="calList"></div>
          <div class="row" style="flex-wrap:wrap;margin-top:8px"><input type="text" id="calName" placeholder="이름 (예: 교회 행사)" style="width:150px"><input type="text" id="calUrl" class="grow" placeholder="https://calendar.google.com/calendar/ical/…/basic.ics">
            <button class="small" id="calAdd">추가</button></div>
          <div class="row" style="margin-top:8px"><button class="ghost small" id="calKr">+ 대한민국 공휴일 (구글 공개 달력)</button><button class="ghost small" id="calSync">지금 새로 읽기</button></div></div>
        <div class="card set-sec"><h2>일정 화면</h2>
          <div class="form">
            <label>시간표 범위</label><div class="row"><select id="dStart">${[4, 5, 6, 7, 8].map(h => `<option value="${h}" ${st.dayStart === h ? 'selected' : ''}>오전 ${h}시</option>`).join('')}</select> 부터
              <select id="dEnd">${[20, 21, 22, 23, 24].map(h => `<option value="${h}" ${st.dayEnd === h ? 'selected' : ''}>${h === 24 ? '자정' : '오후 ' + (h - 12) + '시'}</option>`).join('')}</select> 까지</div>
            <label>달력 표시</label><div class="row" style="flex-wrap:wrap"><label class="cap-opt"><input type="checkbox" id="sHol" ${st.showHolidays ? 'checked' : ''}> 공휴일</label><label class="cap-opt"><input type="checkbox" id="sChurch" ${st.showChurchYear ? 'checked' : ''}> 교회력 (부활절·대림절·추수감사주일 등)</label></div>
            <label>말씀 암송</label><label class="cap-opt"><input type="checkbox" id="sWord" ${(st.scripture || {}).checkin !== false ? 'checked' : ''}> 출근 때 이번 주 말씀 읽기, 퇴근 때 가리고 써 보기를 점검 창에 넣기</label>
            <label>심방 뒤</label><label class="cap-opt"><input type="checkbox" id="sVisit" ${st.askVisitRecord ? 'checked' : ''}> 성도와 연결된 심방 블록이 끝나면 심방 기록을 남길지 묻기</label>
          </div></div>
        <div class="card set-sec"><h2>목회 루틴</h2><p>매일 지키고 싶은 일을 정하면 '오늘' 화면과 월간 달력에 동그라미로 보입니다.</p>
          <div class="edit-list" id="habList"></div><button class="small" id="habAdd">루틴 추가</button></div>
        <div class="card set-sec"><h2>일정 알림</h2><div class="row" style="flex-wrap:wrap">일정 시작 <input type="number" id="lead" min="0" max="1440" value="${st.eventLeadMin}" style="width:72px"> 분 전에 알리기</div><p style="margin-top:8px">일정마다 따로 바꿀 수도 있습니다.</p></div>
      </div>
      <div class="stack">
        <div class="card set-sec"><h2>출근 점검 항목</h2><div class="edit-list" id="ckIn"></div><button class="small" data-addck="in">항목 추가</button></div>
        <div class="card set-sec"><h2>퇴근 점검 항목</h2><div class="edit-list" id="ckOut"></div><button class="small" data-addck="out">항목 추가</button></div>
        <div class="card set-sec"><h2>심방 종류별 후속 연락</h2><p>심방 기록을 저장하면 이 간격대로 '안부 연락' 할 일이 생깁니다. 0일은 만들지 않음.</p>
          <table class="set-table"><tr><th>심방 종류</th><th>첫 연락</th><th>다음</th><th>계속</th><th>메모</th><th></th></tr>
          ${st.followups.map((f, i) => `<tr><td><input type="text" data-fu="${i}" data-k="type" value="${esc(f.type)}" style="width:100px"></td>
            <td><input type="number" data-fu="${i}" data-k="first" min="0" value="${f.first}" style="width:60px">일</td>
            <td><input type="number" data-fu="${i}" data-k="next" min="0" value="${f.next}" style="width:60px">일</td>
            <td><input type="checkbox" data-fu="${i}" data-k="repeat" ${f.repeat ? 'checked' : ''}></td>
            <td><input type="text" data-fu="${i}" data-k="note" value="${esc(f.note)}"></td>
            <td><button class="ghost small danger" data-fudel="${i}">삭제</button></td></tr>`).join('')}</table>
          <button class="small" id="fuAdd" style="margin-top:8px">심방 종류 추가</button></div>
        <div class="card set-sec"><h2>사용 환경</h2>
          <div class="form">
            <label class="mac-only">빠른 메모 키</label><div class="row mac-only"><input type="text" id="hotkey" value="${esc(st.hotkey)}" style="width:240px"><span class="faint">예) CommandOrControl+Shift+M</span></div>
            <label class="mac-only">로그인 시 실행</label><label class="cap-opt mac-only"><input type="checkbox" id="login" ${st.openAtLogin ? 'checked' : ''}> 맥을 켜면 자동으로 시작</label>
            <label>새 메모 색</label><div><select id="ncMode"><option value="auto" ${(st.noteColorMode || 'auto') === 'auto' ? 'selected' : ''}>분류 색 · 분류 없으면 돌아가며</option><option value="category" ${st.noteColorMode === 'category' ? 'selected' : ''}>분류 색 따라</option><option value="rotate" ${st.noteColorMode === 'rotate' ? 'selected' : ''}>새 메모마다 돌아가며</option><option value="fixed" ${st.noteColorMode === 'fixed' ? 'selected' : ''}>한 가지 색</option></select>
              <span id="ncFixedW" ${st.noteColorMode === 'fixed' ? '' : 'hidden'}><select id="ncFixed">${Object.keys(NOTE_COLORS).map(k => `<option value="${k}" ${st.noteColorFixed === k ? 'selected' : ''}>${NOTE_COLOR_NAMES[k]}</option>`).join('')}</select></span>
              <div class="faint" style="font-size:12px;margin-top:4px">분류 색: 예배 살구 · 설교 하늘 · 심방 연두 · 행정 노랑 · 개인 분홍 · 기도 보라. 메모마다 직접 바꿀 수도 있습니다.</div></div>
            <label class="mac-only">고정 메모 투명도</label><div class="row mac-only"><input type="range" id="opa" min="0.2" max="1" step="0.05" value="${st.stickyOpacity}"><span id="opaV">${Math.round(st.stickyOpacity * 100)}%</span></div>
            <label class="mac-only">심방 기록 잠금</label><label class="cap-opt mac-only"><input type="checkbox" id="lock" ${st.lockPeople ? 'checked' : ''}> Touch ID로 잠그기 ${touch ? '' : '<span class="faint">(이 맥에서는 Touch ID를 쓸 수 없음)</span>'}</label>
          </div></div>
        <div class="card set-sec"><h2>돌봄</h2><p>오늘의 돌봄 · 새가족 · 문자 만들기에 쓰입니다.</p>
          <div class="form">
            <label>교회 이름</label><input type="text" data-cs="church" value="${esc(st.care.church)}" placeholder="예) 샘물교회">
            <label>부서 이름</label><input type="text" data-cs="dept" value="${esc(st.care.dept)}" placeholder="예) 2교구">
            <label>사역자 이름</label><input type="text" data-cs="minister" value="${esc(st.care.minister)}" placeholder="예) 홍길동 목사">
            <label>서명</label><input type="text" data-cs="signature" value="${esc(st.care.signature)}" placeholder="비우면 '교회 부서 사역자 드림'">
            <label>소그룹 명칭</label><input type="text" data-cs="groupName" value="${esc(st.care.groupName)}" placeholder="사랑방 · 구역 · 목장">
            <label>소그룹 리더 직책</label><input type="text" data-cs="leaderRole" value="${esc(st.care.leaderRole || '사랑방장')}" placeholder="그룹직책에 적힌 말 · 여러 개는 쉼표 (예: 사랑방장, 구역장, 목자)">
            <label>기본 호칭</label><input type="text" data-cs="basicTitle" value="${esc(st.care.basicTitle)}" placeholder="직분이 없는 분을 부르는 말 (성도)">
            <label>문자 호칭</label><label class="cap-opt"><input type="checkbox" data-cb="msgBaseTitle" ${st.care.msgBaseTitle !== false ? 'checked' : ''}> 문자에서는 기본 직분으로 부르기 <span class="faint">(원로장로·은퇴권사·서리집사·부목사 → 장로님·권사님·집사님·목사님)</span></label>
            <label>아침 알림</label><div class="row"><label class="cap-opt"><input type="checkbox" data-cb="alertOn" ${st.care.alertOn ? 'checked' : ''}> 매일</label><input type="time" data-cs="alertTime" value="${esc(st.care.alertTime)}"><span class="faint">에 오늘 챙길 일 알리기</span></div>
            <label>보여 줄 날</label><div class="row" style="flex-wrap:wrap">오늘부터 <input type="number" data-cn="previewDays" value="${st.care.previewDays}" style="width:56px"> 일 뒤까지 · 놓친 것은 <input type="number" data-cn="pastDays" value="${st.care.pastDays}" style="width:56px"> 일 전까지</div>
            <label>심방 주기</label><div class="row"><input type="number" data-cn="visitCycleDays" value="${st.care.visitCycleDays}" style="width:72px"> 일 넘게 심방·통화가 없으면 '오래 못 뵌 가정'</div>
            <label>어르신</label><div class="row" style="flex-wrap:wrap">만 <input type="number" data-cn="elderAge" value="${st.care.elderAge}" style="width:56px"> 세 이상 '어르신', <input type="number" data-cn="oldAge" value="${st.care.oldAge}" style="width:56px"> 세 이상 '고령 어르신' · <input type="number" data-cn="elderCycle" value="${st.care.elderCycle}" style="width:56px"> 일마다 안부</div>
            <label>장수 생신</label><select data-cs="milestoneMode"><option ${st.care.milestoneMode !== '만 나이' ? 'selected' : ''}>세는나이</option><option ${st.care.milestoneMode === '만 나이' ? 'selected' : ''}>만 나이</option></select>
            <label>경조사 후 연락</label><div class="row" style="flex-wrap:wrap">장례 후 <input type="text" data-cl="followDeath" value="${esc(st.care.followDeath.join(','))}" style="width:70px"> 입원·수술 후 <input type="text" data-cl="followHosp" value="${esc(st.care.followHosp.join(','))}" style="width:80px"> 이사 후 <input type="text" data-cl="followMove" value="${esc(st.care.followMove.join(','))}" style="width:60px"> 일</div>
            <label>새가족</label><label class="cap-opt"><input type="checkbox" data-cb="autoNewcomer" ${st.care.autoNewcomer ? 'checked' : ''}> 명단을 올릴 때 최근 <input type="number" data-cn="newcomerDays" value="${st.care.newcomerDays}" style="width:56px"> 일 안에 등록한 분은 정착 과정에 올리기</label>
          </div>
          <h3 class="set-h3">상황태그 <span class="faint">태그마다 며칠마다 안부할지 (0은 알림 없이 문자·말씀만 맞춤)</span></h3><div class="edit-list" id="tagList"></div><button class="small" id="tagAdd">태그 추가</button>
          <h3 class="set-h3">새가족 단계 <span class="faint">이름 · 등록 후 기한(일) · 회차 · 선택 단계 · 보낼 문자</span></h3><div class="edit-list" id="stgList"></div><button class="small" id="stgAdd">단계 추가</button></div>
        <div class="card set-sec"><h2>화면</h2>
          <div class="form">
            <label>글자·화면 크기</label><div class="row" style="flex-wrap:wrap"><select id="zoomSel">${[['auto', '자동 (화면에 맞춤)'], ['0.9', '90%'], ['1', '100%'], ['1.1', '110%'], ['1.25', '125%'], ['1.4', '140%'], ['1.6', '160%']].map(([v, l]) => `<option value="${v}" ${Layout.zoomPref() === v ? 'selected' : ''}>${l}</option>`).join('')}</select><span class="faint" id="zoomNow"></span></div>
            <label>왼쪽 메뉴</label><div class="row" style="flex-wrap:wrap"><button class="small" id="sideReset">폭 처음대로</button><button class="small" id="sideToggle">아이콘만 / 펼치기</button><span class="faint">메뉴 오른쪽 가장자리를 끌어서 폭을 바꿀 수 있습니다</span></div>
          </div>
          <p class="faint mac-only" style="font-size:12px;margin-top:8px">4K 모니터에서 글씨가 흐리거나 깨져 보이면: 시스템 설정 → 디스플레이에서 해상도를 '기본값'이나 '2560 × 1440처럼 보이기'로 두시면 레티나처럼 선명하게 나옵니다. (3840 × 2160 그대로 쓰시면 글씨가 1배로 그려져 거칠어집니다.)</p></div>
        <div class="card set-sec"><h2>기기 동기화 (구글 드라이브)</h2><div id="syncBox"><div class="empty">불러오는 중…</div></div></div>
        <div class="card set-sec"><h2>백업</h2><p>매일 자동 백업이 30일치 보관됩니다. 다른 곳에 따로 저장해 두시면 더 안전합니다.</p>
          <div class="row" style="flex-wrap:wrap"><button id="bSample">성도 명단 엑셀 샘플</button><button id="bExp">백업 파일 저장</button><button id="bImp">백업 불러오기</button><button class="ghost mac-only" id="bDir">데이터 폴더 열기</button></div></div>
        <div class="card set-sec"><h2>정보</h2><div class="about" id="aboutBox"></div></div>
      </div>
    </div>`;
  const commitSettings = debounce(() => act('settings.set', { settings: st }), 300);
  $$('[data-day]').forEach(el => el.addEventListener('change', () => {
    const d = st.commute.days[el.dataset.day];
    if (el.dataset.k === 'off') { d.off = el.checked; act('settings.set', { settings: st }).then(() => render(true)); return; }
    d[el.dataset.k] = el.value; commitSettings();
  }));
  $('#rep').onchange = e => { st.commute.repeatMin = Math.max(1, +e.target.value || 10); commitSettings(); };
  $('#max').onchange = e => { st.commute.maxRepeat = Math.max(1, +e.target.value || 6); commitSettings(); };
  $('#lead').onchange = e => { st.eventLeadMin = Math.max(0, +e.target.value || 0); commitSettings(); };
  $('#ovAdd').onclick = () => {
    const d = $('#ovD').value; if (!d) return toast('날짜를 골라 주세요');
    st.commute.overrides = st.commute.overrides || {};
    st.commute.overrides[d] = { off: $('#ovOff').checked, in: $('#ovIn').value, out: $('#ovOut').value };
    act('settings.set', { settings: st }).then(() => render(true));
  };
  $$('[data-ovdel]').forEach(b => b.onclick = () => { delete st.commute.overrides[b.dataset.ovdel]; act('settings.set', { settings: st }).then(() => render(true)); });
  const drawCk = (kind, box) => {
    box.innerHTML = st.checks[kind].map((c, i) => `<div class="er"><input type="text" value="${esc(c)}" data-ck="${kind}" data-i="${i}"><button class="ghost small" data-up="${kind}" data-i="${i}" ${i ? '' : 'disabled'}>위로</button><button class="ghost small danger" data-ckdel="${kind}" data-i="${i}">삭제</button></div>`).join('');
    $$('[data-ck]', box).forEach(el => el.addEventListener('input', () => { st.checks[kind][+el.dataset.i] = el.value; commitSettings(); }));
    $$('[data-ckdel]', box).forEach(b => b.onclick = () => { st.checks[kind].splice(+b.dataset.i, 1); drawCk(kind, box); commitSettings(); });
    $$('[data-up]', box).forEach(b => b.onclick = () => { const i = +b.dataset.i; const a = st.checks[kind]; [a[i - 1], a[i]] = [a[i], a[i - 1]]; drawCk(kind, box); commitSettings(); });
  };
  drawCk('in', $('#ckIn')); drawCk('out', $('#ckOut'));
  $$('[data-addck]').forEach(b => b.onclick = () => { const k = b.dataset.addck; st.checks[k].push(''); drawCk(k, $(k === 'in' ? '#ckIn' : '#ckOut')); const ins = $$(`[data-ck="${k}"]`); ins[ins.length - 1].focus(); });
  $$('[data-fu]').forEach(el => el.addEventListener('change', () => {
    const f = st.followups[+el.dataset.fu], k = el.dataset.k;
    f[k] = el.type === 'checkbox' ? el.checked : el.type === 'number' ? Math.max(0, +el.value || 0) : el.value.trim();
    commitSettings();
  }));
  $$('[data-fudel]').forEach(b => b.onclick = () => { st.followups.splice(+b.dataset.fudel, 1); act('settings.set', { settings: st }).then(() => render(true)); });
  $('#fuAdd').onclick = () => { st.followups.push({ type: '새 종류', first: 7, next: 0, repeat: false, note: '' }); act('settings.set', { settings: st }).then(() => render(true)); };
  $('#hotkey').onchange = e => { st.hotkey = e.target.value.trim() || 'CommandOrControl+Shift+M'; commitSettings(); };
  $('#login').onchange = e => { st.openAtLogin = e.target.checked; commitSettings(); };
  $('#opa').oninput = e => { st.stickyOpacity = +e.target.value; $('#opaV').textContent = Math.round(st.stickyOpacity * 100) + '%'; commitSettings(); };
  $('#ncMode').onchange = e => { st.noteColorMode = e.target.value; $('#ncFixedW').hidden = st.noteColorMode !== 'fixed'; commitSettings(); };
  $('#ncFixed').onchange = e => { st.noteColorFixed = e.target.value; commitSettings(); };
  $('#lock').onchange = e => { st.lockPeople = e.target.checked; peopleUnlocked = false; commitSettings(); };
  $('#bExp').onclick = () => sd.exportBackup().then(ok => ok && toast('백업 파일을 저장했습니다'));
  $('#bImp').onclick = () => sd.importBackup().then(ok => ok && toast('백업을 불러왔습니다'));
  $('#bDir').onclick = () => sd.openDataFolder();
  $('#bSample').onclick = saveSample;
  $('#dStart').onchange = e => { st.dayStart = +e.target.value; commitSettings(); };
  $('#dEnd').onchange = e => { st.dayEnd = +e.target.value; commitSettings(); };
  $('#sHol').onchange = e => { st.showHolidays = e.target.checked; commitSettings(); };
  $('#sChurch').onchange = e => { st.showChurchYear = e.target.checked; commitSettings(); };
  $('#sWord').onchange = e => { st.scripture = Object.assign({}, st.scripture, { checkin: e.target.checked }); commitSettings(); };
  $('#sVisit').onchange = e => { st.askVisitRecord = e.target.checked; commitSettings(); };
  const drawCals = () => {
    $('#calList').innerHTML = (st.calendars || []).map((c, i) => { const x = EXT[c.id] || {};
      return `<div class="er"><label class="cap-opt"><input type="checkbox" data-ci="${i}" data-k="enabled" ${c.enabled ? 'checked' : ''}></label>
        <input type="text" data-ci="${i}" data-k="name" value="${esc(c.name)}" style="width:130px;flex:none">
        <select data-ci="${i}" data-k="color">${Object.keys(EXT_COLORS).map(k => `<option ${c.color === k ? 'selected' : ''}>${k}</option>`).join('')}</select>
        <label class="cap-opt"><input type="checkbox" data-ci="${i}" data-k="alert" ${c.alert ? 'checked' : ''}> 알림</label>
        <button class="ghost small danger" data-cdel="${i}">삭제</button>
        <div class="cstat ${x.error ? '' : 'faint'}" style="${x.error ? 'color:var(--red)' : ''}">${x.error ? '읽기 실패 · ' + esc(x.error) : x.fetchedAt ? `일정 ${(x.events || []).length}개 · ${fmtDate(new Date(x.fetchedAt))} ${fmtTime(new Date(x.fetchedAt))}에 읽음` : '아직 읽지 않음'}</div></div>`; }).join('') || '<div class="empty">아직 불러온 캘린더가 없습니다.</div>';
    $$('#calList [data-ci]').forEach(el => el.onchange = () => { const c = st.calendars[+el.dataset.ci]; c[el.dataset.k] = el.type === 'checkbox' ? el.checked : el.value; act('settings.set', { settings: st }); });
    $$('#calList [data-cdel]').forEach(b => b.onclick = () => { st.calendars.splice(+b.dataset.cdel, 1); act('settings.set', { settings: st }).then(drawCals); });
  };
  drawCals();
  const addCal = (name, url, color) => { st.calendars = (st.calendars || []).concat({ id: 'c' + Date.now().toString(36), name, url, color, enabled: true, alert: false }); act('settings.set', { settings: st }).then(() => { drawCals(); toast('캘린더를 읽는 중입니다…'); }); };
  $('#calAdd').onclick = () => { const url = $('#calUrl').value.trim(); if (!/^(https|webcal):[/][/]/i.test(url)) return toast('https:// 로 시작하는 iCal 주소를 넣어 주세요'); addCal($('#calName').value.trim() || '교회 달력', url, '파랑'); $('#calUrl').value = ''; $('#calName').value = ''; };
  $('#calKr').onclick = () => { if ((st.calendars || []).some(c => /south_korea/.test(c.url))) return toast('이미 추가되어 있습니다'); addCal('대한민국 공휴일', 'https://calendar.google.com/calendar/ical/ko.south_korea%23holiday%40group.v.calendar.google.com/public/basic.ics', '빨강'); };
  $('#calSync').onclick = () => { toast('새로 읽는 중…'); sd.syncExternal().then(x => { EXT = x || {}; drawCals(); toast('다 읽었습니다'); }); };
  const drawHab = () => {
    st.habits = st.habits || [];
    $('#habList').innerHTML = st.habits.map((h, i) => `<div class="er"><input type="text" data-hi="${i}" value="${esc(h.name)}" style="flex:1">${DAYS.map((d, j) => `<label class="daypick sm"><input type="checkbox" data-hi="${i}" data-hd="${j}" ${h.days.includes(j) ? 'checked' : ''}><span>${d}</span></label>`).join('')}<button class="ghost small danger" data-hdel="${i}">삭제</button></div>`).join('') || '<div class="empty">루틴이 없습니다.</div>';
    $$('#habList input[type=text]').forEach(el => el.oninput = () => { st.habits[+el.dataset.hi].name = el.value; commitSettings(); });
    $$('#habList [data-hd]').forEach(el => el.onchange = () => { const h = st.habits[+el.dataset.hi], d = +el.dataset.hd; h.days = el.checked ? [...new Set(h.days.concat(d))].sort() : h.days.filter(x => x !== d); commitSettings(); });
    $$('#habList [data-hdel]').forEach(b => b.onclick = () => { st.habits.splice(+b.dataset.hdel, 1); drawHab(); commitSettings(); });
  };
  drawHab();
  $('#habAdd').onclick = () => { st.habits.push({ id: 'h' + Date.now().toString(36), name: '', days: [0, 1, 2, 3, 4, 5, 6] }); drawHab(); const ins = $$('#habList input[type=text]'); ins[ins.length - 1].focus(); };
  // 돌봄 설정
  st.care = JSON.parse(JSON.stringify(Care.settings(st)));
  $$('[data-cs]').forEach(el => el.addEventListener(el.tagName === 'SELECT' || el.type === 'time' ? 'change' : 'input', () => { st.care[el.dataset.cs] = el.value; commitSettings(); }));
  $$('[data-cn]').forEach(el => el.onchange = () => { st.care[el.dataset.cn] = Math.max(0, +el.value || 0); commitSettings(); });
  $$('[data-cb]').forEach(el => el.onchange = () => { st.care[el.dataset.cb] = el.checked; commitSettings(); });
  $$('[data-cl]').forEach(el => el.onchange = () => { st.care[el.dataset.cl] = el.value.split(/[,\s]+/).map(Number).filter(n => n > 0); commitSettings(); });
  const drawTags = () => {
    $('#tagList').innerHTML = st.care.tags.map((t, i) => `<div class="er"><input type="text" data-tg="${i}" data-k="name" value="${esc(t.name)}"><input type="number" data-tg="${i}" data-k="days" min="0" value="${t.days}" style="width:64px;flex:none"><span class="faint" style="align-self:center">일마다</span><button class="ghost small danger" data-tgdel="${i}">삭제</button></div>`).join('');
    $$('#tagList [data-tg]').forEach(el => el.oninput = () => { const t = st.care.tags[+el.dataset.tg]; t[el.dataset.k] = el.type === 'number' ? Math.max(0, +el.value || 0) : el.value.trim(); commitSettings(); });
    $$('#tagList [data-tgdel]').forEach(b => b.onclick = () => { st.care.tags.splice(+b.dataset.tgdel, 1); drawTags(); commitSettings(); });
  };
  drawTags();
  $('#tagAdd').onclick = () => { st.care.tags.push({ name: '', days: 14 }); drawTags(); const ins = $$('#tagList input[type=text]'); ins[ins.length - 1].focus(); };
  const evNames = Care.events(st.care);
  const drawStg = () => {
    $('#stgList').innerHTML = st.care.stages.map((t, i) => `<div class="er stg"><span class="faint" style="width:18px;align-self:center">${i + 1}</span><input type="text" data-sg="${i}" data-k="name" value="${esc(t.name)}" title="{소그룹}은 소그룹 명칭으로 바뀝니다">
      <input type="number" data-sg="${i}" data-k="days" min="0" value="${t.days == null ? '' : t.days}" placeholder="기한" style="width:58px;flex:none"><input type="number" data-sg="${i}" data-k="sessions" min="0" value="${t.sessions || ''}" placeholder="회차" style="width:58px;flex:none">
      <label class="cap-opt" title="건너뛸 수 있는 단계"><input type="checkbox" data-sg="${i}" data-k="optional" ${t.optional ? 'checked' : ''}> 선택</label>
      <select data-sg="${i}" data-k="tpl" style="width:120px"><option value="">문자 없음</option>${evNames.map(e => `<option ${t.tpl === e ? 'selected' : ''}>${esc(e)}</option>`).join('')}</select>
      <button class="ghost small" data-sgup="${i}" ${i ? '' : 'disabled'}>위로</button><button class="ghost small danger" data-sgdel="${i}">삭제</button></div>`).join('');
    $$('#stgList [data-sg]').forEach(el => el.onchange = () => { const t = st.care.stages[+el.dataset.sg], k = el.dataset.k; t[k] = el.type === 'checkbox' ? el.checked : el.type === 'number' ? (el.value === '' ? (k === 'days' ? null : 0) : Math.max(0, +el.value)) : el.value; commitSettings(); });
    $$('#stgList [data-sgdel]').forEach(b => b.onclick = () => { st.care.stages.splice(+b.dataset.sgdel, 1); drawStg(); commitSettings(); });
    $$('#stgList [data-sgup]').forEach(b => b.onclick = () => { const i = +b.dataset.sgup, a = st.care.stages; [a[i - 1], a[i]] = [a[i], a[i - 1]]; drawStg(); commitSettings(); });
  };
  drawStg();
  $('#stgAdd').onclick = () => { st.care.stages.push({ key: 's' + Date.now().toString(36), name: '새 단계', days: 30 }); drawStg(); commitSettings(); };
  // 화면
  const zn = () => { $('#zoomNow').textContent = `지금 ${Math.round(Layout.zoom() * 100)}%`; };
  $('#zoomSel').onchange = e => { Layout.setZoomPref(e.target.value); zn(); };
  zn();
  $('#sideReset').onclick = () => Layout.resetSide();
  $('#sideToggle').onclick = () => Layout.toggleRail();
  aboutHtml($('#aboutBox'));
  drawSync();
  if(window.PastoralUI){PastoralUI.organizeSettings(st);PastoralUI.afterRender();}
}
async function drawSync() {
  const box = $('#syncBox'); if (!box) return;
  const stt = sd.syncStatus ? await sd.syncStatus() : null;
  if(!box.isConnected||tab!=='settings')return;
  const when = x => x ? `${fmtDate(new Date(x))} ${fmtTime(new Date(x))}` : '아직 없음';
  // 맥 앱과 웹이 같은 파일을 보는지 확인하는 표시 (두 곳의 '데이터 파일' 글자가 같아야 합니다)
  const fileLine = stt && stt.file ? `<p class="faint" style="margin-top:8px">데이터 파일 <b style="font-family:ui-monospace,monospace">…${esc(stt.file)}</b>${stt.savedAt ? ` · 마지막 저장 ${when(stt.savedAt)}${stt.by ? ' (' + esc(stt.by) + ')' : ''}` : ''}<br>맥 앱과 휴대폰(웹)에서 이 글자가 같아야 같은 데이터를 봅니다.</p>` : '';
  if (window.SD_WEB) {
    box.innerHTML = `<p>이 화면은 구글 드라이브에 바로 저장됩니다. 맥 앱과 아이폰이 같은 데이터를 봅니다.</p>
      <div class="row" style="flex-wrap:wrap"><span class="chip ${stt && stt.error ? 'red' : 'green'}">${stt && stt.error ? '연결 안 됨 · ' + esc(stt.error) : stt && stt.dirty ? '저장 중…' : '저장됨'}</span><span class="faint">마지막 동기화 ${when(stt && stt.lastSync)}</span><span class="grow"></span><button class="small" id="syncNow">지금 동기화</button></div>
      ${fileLine}
      <div class="card" style="margin-top:12px;padding:12px 14px"><b>맥 앱 연결 정보</b><p class="faint" style="margin:4px 0 8px">맥 앱 설정 → 동기화에 아래 주소와 키를 그대로 넣으면, 맥 앱이 지금 이 웹과 같은 데이터를 씁니다.</p>
        <div id="linkBox"><button class="small" id="showLink">주소와 키 보기</button></div></div>
      <p class="faint" style="margin-top:10px">아이폰에서는 사파리 공유 버튼 → '홈 화면에 추가'를 하면 앱처럼 열 수 있습니다.</p>`;
    $('#showLink').onclick = async () => {
      try {
        const r = await sd.syncLink();
        if(!box.isConnected||!$('#linkBox'))return;
        $('#linkBox').innerHTML = `<label class="faint">연결 주소</label><div class="row"><input type="text" readonly value="${esc(r.url)}" class="grow"><button class="small" data-cp="${esc(r.url)}">복사</button></div>
          <label class="faint" style="margin-top:6px;display:block">연결 키</label><div class="row"><input type="text" readonly value="${esc(r.token)}" class="grow"><button class="small" data-cp="${esc(r.token)}">복사</button></div>
          <p class="faint" style="margin-top:6px">키는 남에게 보여 주지 마세요.</p>`;
        $$('#linkBox [data-cp]').forEach(b => b.onclick = () => { const t = b.dataset.cp; (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(() => toast('복사했습니다'), () => { const i = b.previousElementSibling; i.select(); document.execCommand('copy'); toast('복사했습니다'); }); });
      } catch (e) { toast('연결 정보를 가져오지 못했습니다: ' + (e.message || e)); }
    };
  } else {
    const cfg = sd.syncConfig ? await sd.syncConfig() : {};
    if(!box.isConnected||tab!=='settings')return;
    box.innerHTML = `<p>웹 버전(구글 앱스크립트)과 같은 데이터를 쓰려면 연결 주소와 키를 넣으세요. <b>휴대폰에서 쓰는 웹 버전</b>의 설정 → 동기화 → ‘맥 앱 연결 정보’에서 복사해 오면 됩니다.</p>
      <div class="form"><label>연결 주소</label><input type="text" id="syncUrl" value="${esc(cfg.url || '')}" placeholder="https://script.google.com/macros/s/…/exec">
        <label>연결 키</label><input type="text" id="syncKey" value="${esc(cfg.token || '')}" placeholder="웹 버전에서 복사한 키">
        <label>사용</label><label class="cap-opt"><input type="checkbox" id="syncOn" ${cfg.enabled ? 'checked' : ''}> 1분마다, 고칠 때마다, 창을 다시 볼 때 동기화</label></div>
      <div class="row" style="margin-top:10px;flex-wrap:wrap"><span class="chip ${stt && stt.error ? 'red' : stt && stt.lastSync ? 'green' : ''}">${stt && stt.error ? '실패 · ' + esc(stt.error) : stt && stt.lastSync ? '연결됨' : '꺼짐'}</span><span class="faint">마지막 동기화 ${when(stt && stt.lastSync)}</span><span class="grow"></span><button id="syncSave">저장</button><button class="small" id="syncNow">지금 동기화</button></div>
      ${fileLine}`;
    $('#syncSave').onclick = async () => { await sd.syncSet({ url: $('#syncUrl').value.trim(), token: $('#syncKey').value.trim(), enabled: $('#syncOn').checked }); toast('동기화 설정을 저장했습니다'); drawSync(); };
  }
  $('#syncNow').onclick = async () => { toast('동기화 중…'); const r = await sd.syncNow(); toast(r && r.error ? '동기화 실패: ' + r.error : '동기화했습니다'); drawSync(); };
}
async function aboutHtml(el) {
  const v = await sd.version();
  el.innerHTML = `<b>목양수첩</b> 버전 ${esc(v)}<br>Mokyang Note — 심방·메모·일정·사역을 한곳에서<br>만든 사람 이세진 목사
    <div class="row" style="margin-top:10px;flex-wrap:wrap;gap:6px"><button class="small" id="abHome">홈페이지</button><button class="small" id="abHelp">설치 도움말</button><button class="small" id="mailBtn">의견 보내기</button><button class="small primary" id="abUpd">새 버전 확인</button></div>
    <div class="faint" style="font-size:12.5px;margin-top:6px">홈페이지 ${esc(SD_HOME)} · 의견 ${esc(window.SD_FEEDBACK || '')}</div>`;
  $('#mailBtn', el).onclick = () => sd.mail();
  $('#abHome', el).onclick = () => sd.openUrl(SD_LINKS.home);
  $('#abHelp', el).onclick = () => sd.openUrl(SD_LINKS.install);
  $('#abUpd', el).onclick = manualUpdateCheck;
}
function renderAbout() { if(window.PastoralUI)return PastoralUI.openSettings('about');tab = 'settings'; renderSettings().then(() => { const a = $('#aboutBox'); if (a) a.scrollIntoView(); }); }

// (3.7) 휴무 요일 바로 바꾸기 · 오늘만 근무/휴무
function offDayModal() {
  const st = JSON.parse(JSON.stringify(S.settings)), c = st.commute, today = ymd(new Date()), dow = new Date().getDay();
  const ov = (c.overrides || {})[today], todayOff = ov ? !!ov.off : !!(c.days[dow] || {}).off;
  modal(`<h3>휴무일 정하기</h3>
    <div class="form" style="grid-template-columns:1fr">
      <div><div class="faint" style="font-size:13px;margin-bottom:8px">매주 쉬는 요일을 고르세요. 휴무일에는 출근·퇴근 점검을 묻지 않습니다.</div>
        <div class="offdays">${[1, 2, 3, 4, 5, 6, 0].map(d => `<label class="offday ${c.days[d].off ? 'on' : ''}"><input type="checkbox" value="${d}" ${c.days[d].off ? 'checked' : ''}> ${DAYS[d]}</label>`).join('')}</div></div>
      <div class="pinfo">오늘(${DAYS[dow]})은 지금 <b>${todayOff ? '휴무' : '근무'}</b>입니다. ${ov ? '<span class="faint">(오늘만 따로 정함)</span>' : ''}
        <div class="row" style="margin-top:8px;flex-wrap:wrap">${todayOff ? '<button class="small" id="odWork">오늘만 근무로</button>' : '<button class="small" id="odRest">오늘만 휴무로</button>'}${ov ? '<button class="ghost small" id="odClear">오늘 따로 정한 것 지우기</button>' : ''}</div></div>
      <p class="faint" style="font-size:12.5px">요일별 출근·퇴근 시간은 설정 → 요일별 출근·퇴근 시간에서 바꿉니다.</p>
    </div>
    <div class="btns"><span class="grow"></span><button id="odCancel">닫기</button><button class="primary" id="odSave">저장</button></div>`);
  $$('.offday input').forEach(i => i.onchange = () => i.parentElement.classList.toggle('on', i.checked));
  const save = async (patch) => {
    $$('.offday input').forEach(i => { c.days[i.value].off = i.checked; });
    c.overrides = c.overrides || {};
    if (patch === 'clear') delete c.overrides[today];
    else if (patch) c.overrides[today] = Object.assign({ in: (c.days[dow] || {}).in || '09:00', out: (c.days[dow] || {}).out || '18:00' }, { off: patch === 'rest' });
    await act('settings.set', { settings: st }); closeModal(); render(true); toast('휴무일을 저장했습니다');
  };
  $('#odCancel').onclick = closeModal; $('#odSave').onclick = () => save();
  const w = $('#odWork'), r = $('#odRest'), cl = $('#odClear');
  if (w) w.onclick = () => save('work'); if (r) r.onclick = () => save('rest'); if (cl) cl.onclick = () => save('clear');
}

// (3.7) 새 버전 확인 — 홈페이지의 version.json
const SD_HOME = 'https://shepherdsdesk.github.io/shepherds-desk/';
const IS_WEB = typeof window.SD_VERSION === 'string';
const SD_LINKS = { home: SD_HOME, install: SD_HOME + 'install.html', update: SD_HOME + 'install.html#update', versionJson: SD_HOME + 'version.json' };
function verNum(v) { return String(v || '').replace(/[^\d.]/g, ' ').trim().split(/\s+/)[0].split('.').map(n => parseInt(n, 10) || 0); }
function verNewer(a, b) { const x = verNum(a), y = verNum(b); for (let i = 0; i < 3; i++) { if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0); } return false; }
let UPDATE = null;
async function checkUpdate(force) {
  try {
    const last = +(localStorage.getItem('sd.updChecked') || 0);
    if (!force && Date.now() - last < 20 * 3600e3) { const c = JSON.parse(localStorage.getItem('sd.updInfo') || 'null'); if (c) UPDATE = c; return UPDATE; }
  } catch (_) {}
  try {
    const info = sd.fetchJson ? await sd.fetchJson(SD_LINKS.versionJson) : await (await fetch(SD_LINKS.versionJson + '?t=' + Date.now(), { cache: 'no-store' })).json();
    if (!info) throw new Error('no info');
    const cur = await sd.version();
    UPDATE = info && info.version && verNewer(info.version, cur) ? Object.assign({ current: cur }, info) : null;
    try { localStorage.setItem('sd.updChecked', String(Date.now())); localStorage.setItem('sd.updInfo', JSON.stringify(UPDATE)); } catch (_) {}
    return UPDATE || { latest: true, version: info && info.version, current: cur };
  } catch (e) { return { error: '홈페이지에 연결하지 못했습니다' }; }
}
function updateBanner() {
  if (!UPDATE) return '';
  try { if (localStorage.getItem('sd.updHide') === UPDATE.version) return ''; } catch (_) {}
  return `<div class="upd-band"><b>새 버전 ${esc(UPDATE.version)}이 나왔습니다</b><span class="faint">${esc((UPDATE.notes || [])[0] || '')}</span><span class="grow"></span>
    <button class="small" data-upd="notes">무엇이 바뀌었나</button><button class="small primary" data-upd="get">내려받기</button><button class="ghost small" data-upd="hide" title="이 버전 알림 닫기">✕</button></div>`;
}
function updateNotesModal(u) {
  modal(`<h3>새 버전 ${esc(u.version)} ${u.date ? `<span class="faint" style="font-size:13px;font-weight:400">${esc(u.date)}</span>` : ''}</h3>
    <p class="faint" style="font-size:13px">지금 쓰시는 버전: ${esc(u.current || '')}</p>
    <ul style="margin:10px 0 0;padding-left:1.2em;display:grid;gap:6px">${(u.notes || []).map(n => `<li>${esc(n)}</li>`).join('')}</ul>
    <p class="faint" style="font-size:12.5px;margin-top:12px">맥은 새 DMG로 덮어쓰면 됩니다. 웹은 설치 도움말의 "새 버전 받기"를 따라 주세요. 성도 정보와 설정은 그대로 남습니다.</p>
    <div class="btns"><button id="unHelp">설치 도움말</button><span class="grow"></span><button id="unClose">닫기</button><button class="primary" id="unGet">내려받기</button></div>`);
  $('#unClose').onclick = closeModal; $('#unHelp').onclick = () => sd.openUrl(SD_LINKS.update);
  $('#unGet').onclick = () => sd.openUrl(IS_WEB ? SD_LINKS.update : (u.mac || SD_LINKS.home + '#download'));
}
function bindUpdateBanner(root) {
  $$('[data-upd]', root || document).forEach(b => b.onclick = () => {
    const k = b.dataset.upd; if (!UPDATE) return;
    if (k === 'notes') updateNotesModal(UPDATE);
    else if (k === 'get') sd.openUrl(IS_WEB ? SD_LINKS.update : (UPDATE.mac || SD_LINKS.home + '#download'));
    else { try { localStorage.setItem('sd.updHide', UPDATE.version); } catch (_) {} b.closest('.upd-band').remove(); }
  });
}
async function manualUpdateCheck() {
  toast('새 버전을 확인하는 중…');
  const r = await checkUpdate(true);
  if (r && r.error) toast(r.error + ' · 인터넷 연결을 확인해 주세요');
  else if (UPDATE) updateNotesModal(UPDATE);
  else toast(`지금 쓰시는 버전이 최신입니다 (${(r && r.current) || ''})`);
}

// ── 모달 ────────────────────────────────────────────────
function modal(html) { const m = $('#modal'); m.innerHTML = `<div class="box">${html}</div>`; m.hidden = false; m.onclick = e => { if (e.target === m) closeModal(); }; }
function closeModal() { const m = $('#modal'); m.hidden = true; m.innerHTML = ''; }
function confirmBox(msg, ok) {
  modal(`<h3>${esc(msg)}</h3><div class="btns"><button id="cNo">취소</button><button class="primary" id="cYes" style="background:var(--red);border-color:var(--red)">삭제</button></div>`);
  $('#cNo').onclick = closeModal; $('#cYes').onclick = () => { closeModal(); ok(); };
}
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('#modal').hidden) closeModal(); });

// ── 시작 ────────────────────────────────────────────────
sd.on('state', s => { S = s; render(); });
sd.on('external', x => { EXT = x || {}; if (tab === 'plan' || tab === 'today') render(); });
(sd.external ? sd.external() : Promise.resolve({})).then(x => { EXT = x || {}; if (S && (tab === 'plan' || tab === 'today')) render(); });
document.addEventListener('keydown', e => {
  if (tab !== 'plan' || !$('#modal').hidden || editing()) return;
  if (e.key === 'ArrowLeft' && !e.metaKey) { navCal(-1); e.preventDefault(); }
  if (e.key === 'ArrowRight' && !e.metaKey) { navCal(1); e.preventDefault(); }
  if (e.metaKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) { CV.collapsed = e.key === 'ArrowUp'; saveCV(); render(true); e.preventDefault(); }
  if (e.key === 't' || e.key === 'T') { $('#cToday') && $('#cToday').click(); }
});
sd.on('nav', t => go(t));
Layout.mount();
sd.state().then(s => { S = s; go((location.hash || '#today').slice(1)); setTimeout(() => checkUpdate().then(() => { if (UPDATE && tab === 'today' && $('#modal').hidden) render(true); }), 2500); });
setInterval(() => checkUpdate().then(() => { if (UPDATE && tab === 'today' && $('#modal').hidden && !editing()) render(true); }), 6 * 3600e3);
sd.on('menu', k => { if (k === 'update') manualUpdateCheck(); if (k === 'fullscreen') toast('전체 화면입니다 · 나가기: esc 또는 ⌃⌘F', 4500); });
// (3.7) 전체 화면에서 esc로 나가기 (열린 창이 없을 때만)
document.addEventListener('keydown', e => { if (e.key === 'Escape' && $('#modal').hidden && !editing() && sd.exitFullscreen) sd.exitFullscreen(); });
// 날짜가 바뀌면 '오늘' 화면을 새로 그림
let lastDay = ymd(new Date());
setInterval(() => { const d = ymd(new Date()); if (d !== lastDay) { lastDay = d; render(); } }, 60000);



// Shepherd's Desk 웹 — 아이폰 화면: 아래쪽 탭, 일정은 하루씩 보기
(function () {
  const mq = window.matchMedia('(max-width: 760px)');
  document.body.classList.add('web');
  const nav = document.createElement('nav');
  nav.id = 'mnav';
  nav.innerHTML = [['today', '오늘'], ['plan', '일정'], ['people', '성도'], ['care', '돌봄'], ['newcomer', '새가족'], ['message', '문자'], ['notes', '메모'], ['settings', '설정']]
    .map(([t, l]) => `<button data-mtab="${t}"><i>${Layout.svg(t)}</i><span>${l}</span></button>`).join('');
  document.body.appendChild(nav);
  const fab = document.createElement('button');
  fab.id = 'mfab'; fab.textContent = '+'; fab.setAttribute('aria-label', '빠른 메모'); fab.onclick = () => quickModal();
  document.body.appendChild(fab);
  nav.addEventListener('click', e => { const b = e.target.closest('[data-mtab]'); if (b) go(b.dataset.mtab); });
  const apply = () => { document.body.classList.toggle('mobile', mq.matches); Layout.applyZoom(); if (typeof S !== 'undefined' && S) render(true); };
  mq.addEventListener ? mq.addEventListener('change', apply) : mq.addListener(apply);
  document.body.classList.toggle('mobile', mq.matches);
  const markNav = () => $$('#mnav [data-mtab]').forEach(b => b.classList.toggle('on', b.dataset.mtab === tab));
  const _go = go;
  window.go = function (t) { _go(t); markNav(); window.scrollTo(0, 0); };
  setTimeout(markNav, 300);

  // 일정: 아이폰에서는 월·주·일·목록
  const _renderCalendar = renderCalendar;
  let day = ymd(new Date());
  let mview = 'month';
  try { mview = localStorage.getItem('sd.mview') || 'month'; } catch (_) {}
  const setView = v => { mview = v; try { localStorage.setItem('sd.mview', v); } catch (_) {} render(true); };
  const itemHtml = o => `<div class="agi ${o.external ? 'ext' : ''} ${o.allDay ? 'all' : ''}" data-occ="${esc(o.key)}" style="${o.external ? `--bd:${o.extColor}` : catVars(o.category)}">
      <div class="agt">${o.allDay ? '종일' : `${o.start.slice(11)}<small>${(o.end || '').slice(11)}</small>`}</div>
      <div class="grow"><div class="agn">${o.recurring ? '<span class="rp">↻</span>' : ''}${esc(o.title)}</div><div class="agm">${[o.category, o.place, evPeopleLabel(S, o), o.external ? o.extName : ''].filter(Boolean).map(esc).join(' · ')}</div></div></div>`;
  const dayList = (occ, d) => { const xs = occ.filter(o => Cal.onDay(o, d)); return xs.length ? xs.map(itemHtml).join('') : '<div class="empty">이 날은 일정이 없습니다.</div>'; };
  const spLine = (sp, d) => (sp.days[d] || []).length ? `<div class="agsp">${sp.days[d].map(x => `<span class="${x.kind}">${esc(x.name)}</span>`).join(' · ')}</div>` : '';
  renderCalendar = function () {
    if (!document.body.classList.contains('mobile')) return _renderCalendar();
    const d0 = parseLocal(day), today = ymd(new Date());
    let title = '', body = '', from, to;
    if (mview === 'month') {
      const m0 = new Date(d0.getFullYear(), d0.getMonth(), 1), g0 = addDays(m0, -m0.getDay());
      const nW = Math.ceil((m0.getDay() + new Date(m0.getFullYear(), m0.getMonth() + 1, 0).getDate()) / 7);
      from = ymd(g0); to = ymd(addDays(g0, nW * 7 - 1));
      const occ = occurrences(from, to), sp = specialDays(from, to);
      title = `${m0.getFullYear()}년 ${m0.getMonth() + 1}월`;
      const weeks = [...Array(nW)].map((_, w) => {
        const ws = addDays(g0, 7 * w), wd = [...Array(7)].map((_, i) => ymd(addDays(ws, i)));
        const bars = occ.filter(o => o.allDay && wd.some(d => Cal.onDay(o, d))).map(o => ({ s: o.start.slice(0, 10), e: o.endDate || o.start.slice(0, 10), o }));
        const lay = Cal.layoutBars(bars, ws), lanes = Math.min(lay.rows, 2);
        const cells = wd.map((d, i) => {
          const dd = parseLocal(d), hol = (sp.days[d] || []).some(x => x.kind === 'holiday'), church = (sp.days[d] || []).some(x => x.kind === 'church');
          const timed = occ.filter(o => !o.allDay && o.start.slice(0, 10) === d);
          const maxShow = 3 - lanes;
          return `<div class="mmc ${dd.getMonth() !== m0.getMonth() ? 'o' : ''} ${d === today ? 't' : ''} ${d === day ? 'sel' : ''}" data-day="${d}">
            <span class="mmd ${i === 0 || hol ? 'red' : i === 6 ? 'blue' : ''}">${dd.getDate()}${church ? '<i class="ch"></i>' : ''}</span>
            <div style="height:${lanes * 15}px"></div>
            ${timed.slice(0, Math.max(1, maxShow)).map(o => `<div class="mmb" style="${o.external ? `--bg:#fff;--bd:${o.extColor};--fg:#333` : catVars(o.category)}">${esc(o.title)}</div>`).join('')}
            ${timed.length > Math.max(1, maxShow) ? `<div class="mmm">+${timed.length - Math.max(1, maxShow)}</div>` : ''}</div>`;
        }).join('');
        const barH = lay.items.filter(it => it.row < 2).map(it => `<div class="mmbar" style="left:calc(${it.c0 / 7 * 100}% + 2px);width:calc(${(it.c1 - it.c0 + 1) / 7 * 100}% - 4px);top:${it.row * 15}px;${it.b.o.external ? `--bg:#fff;--bd:${it.b.o.extColor};--fg:#333` : catVars(it.b.o.category)}">${esc(it.b.o.title)}</div>`).join('');
        return `<div class="mmw">${cells}<div class="mmbars">${barH}</div></div>`;
      }).join('');
      body = `<div class="mm"><div class="mmh">${DAYS.map((x, i) => `<span class="${i === 0 ? 'red' : i === 6 ? 'blue' : ''}">${x}</span>`).join('')}</div>${weeks}</div>
        <div class="msel"><div class="mselh"><b>${d0.getMonth() + 1}월 ${d0.getDate()}일 ${DAYS[d0.getDay()]}요일</b><button class="small" id="aAdd">+ 일정</button></div>${spLine(sp, day)}<div class="aglist">${dayList(occ, day)}</div></div>`;
    } else if (mview === 'week' || mview === 'day') {
      const ws = addDays(d0, -d0.getDay()), wd = [...Array(7)].map((_, i) => ymd(addDays(ws, i)));
      from = wd[0]; to = wd[6];
      const occ = occurrences(from, to), sp = specialDays(from, to);
      const strip = `<div class="agw">${wd.map((d, i) => { const n = occ.filter(o => Cal.onDay(o, d)).length, hol = (sp.days[d] || []).some(x => x.kind === 'holiday');
        return `<button class="agd ${d === day ? 'on' : ''} ${d === today ? 'today' : ''}" data-day="${d}"><span class="${i === 0 || hol ? 'red' : i === 6 ? 'blue' : ''}">${DAYS[i]}</span><b>${parseLocal(d).getDate()}</b><i>${n ? '•'.repeat(Math.min(n, 3)) : ''}</i></button>`; }).join('')}</div>`;
      if (mview === 'day') {
        title = `${d0.getMonth() + 1}월 ${d0.getDate()}일 ${DAYS[d0.getDay()]}요일`;
        body = strip + spLine(sp, day) + `<div class="aglist">${dayList(occ, day)}</div><button class="primary" id="aAdd" style="width:100%;margin:12px 0">+ 이 날 일정 추가</button>`;
      } else {
        const a = parseLocal(wd[0]), z = parseLocal(wd[6]);
        title = `${a.getMonth() + 1}월 ${a.getDate()}일 – ${z.getMonth() !== a.getMonth() ? z.getMonth() + 1 + '월 ' : ''}${z.getDate()}일`;
        body = strip + wd.map((d, i) => { const dd = parseLocal(d), xs = occ.filter(o => Cal.onDay(o, d));
          return `<div class="wkday ${d === today ? 'today' : ''}"><div class="wkh" data-day="${d}"><b class="${i === 0 || (sp.days[d] || []).some(x => x.kind === 'holiday') ? 'red' : i === 6 ? 'blue' : ''}">${dd.getDate()} ${DAYS[i]}</b>${(sp.days[d] || []).map(x => `<span class="${x.kind}">${esc(x.name)}</span>`).join('')}<span class="grow"></span><span class="faint">${xs.length ? xs.length + '개' : ''}</span></div>
            ${xs.length ? `<div class="aglist">${xs.map(itemHtml).join('')}</div>` : '<div class="wkempty">일정 없음</div>'}</div>`; }).join('');
      }
    } else {   // 목록: 앞으로 60일
      from = today; to = ymd(addDays(new Date(), 60));
      const occ = occurrences(from, to), sp = specialDays(from, to);
      title = '다가오는 일정';
      const days = [...new Set(occ.map(o => o.start.slice(0, 10) < from ? from : o.start.slice(0, 10)))].sort();
      body = days.length ? days.map(d => { const dd = parseLocal(d), xs = occ.filter(o => (o.start.slice(0, 10) < from ? from : o.start.slice(0, 10)) === d);
        return `<div class="wkday ${d === today ? 'today' : ''}"><div class="wkh" data-day="${d}"><b class="${dd.getDay() === 0 ? 'red' : dd.getDay() === 6 ? 'blue' : ''}">${dd.getMonth() + 1}/${dd.getDate()} ${DAYS[dd.getDay()]}</b>${d === today ? '<span class="chip green">오늘</span>' : ''}${(sp.days[d] || []).map(x => `<span class="${x.kind}">${esc(x.name)}</span>`).join('')}</div><div class="aglist">${xs.map(itemHtml).join('')}</div></div>`; }).join('')
        : '<div class="empty">앞으로 60일 동안 일정이 없습니다.</div>';
    }
    view.innerHTML = `
      <div class="agh"><h1>${title}</h1><div class="row"><button class="small" id="aPrev" aria-label="이전">‹</button><button class="small" id="aToday">오늘</button><button class="small" id="aNext" aria-label="다음">›</button></div></div>
      <div class="mseg">${[['month', '월'], ['week', '주'], ['day', '일'], ['list', '목록']].map(([k, l]) => `<button class="${mview === k ? 'on' : ''}" data-mv="${k}">${l}</button>`).join('')}</div>
      <div class="cal-filters m">${filterChips()}</div>
      ${body}
      ${mview !== 'day' && mview !== 'month' ? '<button class="primary" id="aAdd" style="width:100%;margin:12px 0">+ 일정 추가</button>' : ''}`;
    const step = dir => {
      if (mview === 'month') { const n = new Date(d0.getFullYear(), d0.getMonth() + dir, 1); const now = new Date(); day = n.getMonth() === now.getMonth() && n.getFullYear() === now.getFullYear() ? ymd(now) : ymd(n); }
      else if (mview === 'week') day = ymd(addDays(d0, 7 * dir));
      else if (mview === 'day') day = ymd(addDays(d0, dir));
      render(true);
    };
    $('#aPrev').onclick = () => step(-1); $('#aNext').onclick = () => step(1);
    $('#aToday').onclick = () => { day = ymd(new Date()); render(true); };
    if (mview === 'list') { $('#aPrev').hidden = true; $('#aNext').hidden = true; }
    $$('[data-mv]').forEach(b => b.onclick = () => setView(b.dataset.mv));
    $$('.mmc').forEach(c => c.onclick = () => { day = c.dataset.day; render(true); });
    $$('.mmc').forEach(c => c.ondblclick = () => { day = c.dataset.day; setView('day'); });
    $$('.agd').forEach(b => b.onclick = () => { day = b.dataset.day; render(true); });
    $$('.wkh[data-day]').forEach(h => h.onclick = () => { day = h.dataset.day; setView('day'); });
    $$('[data-occ]').forEach(el => el.onclick = () => openOcc(el.dataset.occ));
    $$('[data-f]').forEach(b => b.onclick = () => { const set = hiddenCats(); set.has(b.dataset.f) ? set.delete(b.dataset.f) : set.add(b.dataset.f); act('settings.set', { settings: Object.assign({}, S.settings, { hiddenCats: [...set] }) }); });
    $$('[data-toggle]').forEach(b => b.onclick = () => act('settings.set', { settings: Object.assign({}, S.settings, { [b.dataset.toggle]: !S.settings[b.dataset.toggle] }) }));
    const add = $('#aAdd'); if (add) add.onclick = () => eventEditor(null, { start: `${day}T10:00`, end: `${day}T11:00` });
    // 손가락으로 밀기: 월은 달, 주는 주, 일은 하루
    let x0 = null, y0 = null;
    view.ontouchstart = e => { x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; };
    view.ontouchend = e => { if (x0 == null || tab !== 'plan' || mview === 'list') return; const dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0; x0 = null; if (Math.abs(dx) > 70 && Math.abs(dx) > Math.abs(dy) * 1.5) step(dx < 0 ? 1 : -1); };
    bindRows();
  };
})();

window.__sdParts = (window.__sdParts || []).concat('App');
//# sourceURL=App.js
(function(root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Pastoral = factory();
})(typeof self !== 'undefined' ? self : this, function() {
  'use strict';
  const normalized = s => String(s || '').normalize('NFKC').toLocaleLowerCase('ko').replace(/[\s()-]/g, '');
  function matches(p, q) {
    const needle = normalized(q);
    return !needle || [p.name,p.title,p.phone,p.tel,p.group,p.family].some(v => normalized(v).includes(needle));
  }
  function prayers(p) { return Array.isArray(p.pastoralPrayers) ? p.pastoralPrayers : []; }
  function duePrayers(state, today) {
    return (state.people || []).filter(p => !p.hidden).flatMap(p => prayers(p).filter(x => x.status === 'open' && x.nextDate && x.nextDate <= today).map(x => ({p, prayer:x})))
      .sort((a,b) => a.prayer.nextDate.localeCompare(b.prayer.nextDate));
  }
  function classify(state,today,Care) {
    const people=new Map((state.people||[]).filter(p=>!p.hidden).map(p=>[p.id,p]));
    const groups={today:new Map(),week:new Map(),old:new Map(),unlogged:new Map()},last=Care.touchIndex(state),weekEnd=Care.addDays(today,7);
    function add(group,pid,reason) {
      if(!people.has(pid))return;
      if(!groups[group].has(pid))groups[group].set(pid,{p:people.get(pid),reasons:[],items:[],todoIds:[],careKeys:[],rank:reason.rank||0,date:reason.date||today,event:reason.event||''});
      const row=groups[group].get(pid);
      if(row.items.some(x=>x.type===reason.type&&x.ref===reason.ref))return;
      row.items.push(reason);row.reasons.push(reason.label);
      if(reason.type==='todo')row.todoIds.push(reason.ref);
      if(reason.type==='occasion')row.careKeys.push(reason.ref);
      if((reason.rank||0)<row.rank){row.rank=reason.rank||0;row.event=reason.event||row.event;}
      if(reason.date&&reason.date<row.date)row.date=reason.date;
    }
    function due(pid,reason){if(!reason.date)return;if(reason.date<=today)add('today',pid,reason);else if(reason.date<=weekEnd)add('week',pid,reason);}
    const board=Care.board(state,today);
    const cd=state.careDone||{},doneToday=k=>{const v=cd[k];if(!v)return false;const d=new Date(v);return !isNaN(d)&&ymd(d)===today;};
    for(const item of board.items)if(!item.done||doneToday(item.key))due(item.p.id,{done:!!item.done,type:'occasion',ref:item.key,label:(item.date===today?'오늘 ':item.date<today?'확인일 지난 ':'예정 ')+item.type,rank:item.date===today?0:2,date:item.date,event:Care.ITEM_EVENT[item.type]});
    for(const t of state.todos||[])if(!t.done&&t.personId&&t.due&&(t.follow||t.pastoralContact===true))due(t.personId,{type:'todo',ref:t.id,label:'후속 연락 · '+t.text,rank:1,date:t.due});
    for(const p of people.values())for(const prayer of prayers(p))if(prayer.status==='open'&&prayer.nextDate)due(p.id,{type:'prayer',ref:prayer.id,label:'기도 확인 · '+prayer.text,rank:1,date:prayer.nextDate});
    for(const row of board.newcomers)if(row.status==='진행'&&row.next&&row.next.state!=='locked'&&row.next.due)due(row.p.id,{type:'newcomer',ref:row.next.key,label:'새가족 · '+row.next.name,rank:2,date:row.next.due,event:row.next.tpl});
    const cycle=Math.max(1,Number(state.settings.pastoralContactDays)||60);
    for(const p of people.values()) {
      const touch=last[p.id];
      if(!touch)add('unlogged',p.id,{type:'unlogged',ref:p.id,label:'앱에 등록된 연락 기록 없음',rank:4,date:today});
      else if(Care.daysBetween(touch.date,today)>=cycle)add('old',p.id,{type:'old',ref:p.id,label:'마지막 등록 기록 '+touch.date+' · '+Care.daysBetween(touch.date,today)+'일 전',rank:3,date:touch.date,event:'오랜만의 안부'});
    }
    for(const item of board.tagged)if(last[item.p.id])add('old',item.p.id,{type:'tag',ref:item.tag,label:item.tag+' · 정한 연락 주기 확인',rank:2,date:last[item.p.id].date,event:Care.TAG_EVENT[item.tag.split('·')[0]]});
    for(const item of board.elders.list)if(last[item.p.id])add('old',item.p.id,{type:'elder',ref:item.p.id,label:'어르신 안부 · 마지막 등록 기록 '+last[item.p.id].date,rank:2,date:last[item.p.id].date,event:'어르신 안부'});
    for(const house of board.overdue.list)if(house.last&&house.head)add('old',house.head.id,{type:'household',ref:house.key||house.head.id,label:'가정 심방 · 최근 가정 기록 '+house.last.date,rank:3,date:house.last.date,event:'오랜만의 안부'});
    const sort=(a,b)=>a.rank-b.rank||a.date.localeCompare(b.date)||a.p.name.localeCompare(b.p.name,'ko');
    return Object.fromEntries(Object.entries(groups).map(([k,v])=>[k,[...v.values()].sort(sort)]));
  }
  function queue(state,today,Care){return classify(state,today,Care).today;}
  function preparation(state,p,today,Care,Cal) {
    const key=Care.hhKey(p);
    const family=(state.people || []).filter(x => !x.hidden && (x.id===p.id || (p.householder && Care.hhKey(x)===key) || (x.householder === p.name && x.address === p.address)));
    const visits=(state.visits || []).filter(x=>x.personId===p.id).sort((a,b)=>(b.date||'').localeCompare(a.date||'')).slice(0,3);
    const todos=(state.todos || []).filter(x=>!x.done && x.personId===p.id);
    const end=Care.addDays(today,90);
    const events=Cal.expand((state.events || []).filter(e=>e.personId===p.id||(e.personIds||[]).includes(p.id)||Object.values(e.overrides||{}).some(o=>(o.personIds||[]).includes(p.id))),today,end).slice(0,6);
    return {family,visits,todos,events,prayers:prayers(p).filter(x=>x.status==='open')};
  }
  return {matches,normalized,prayers,duePrayers,classify,queue,preparation};
});

// Shepherd's Desk 3.9.1 — shared desktop/web/mobile experience.
(() => {
  'use strict';
  const labels={people:'성도·심방',care:'돌봄',message:'문자',word:'말씀'};
  const prefKey='sd390.appearance'; let pref={theme:'field',size:'normal',font:'system'};
  try {pref=Object.assign(pref,JSON.parse(localStorage.getItem(prefKey)||'{}'));} catch (_) {}
  // 4.0: 색 테마 · 글꼴 · 글자 크기 (기기마다 따로 저장)
  const THEMES=[['field','목자의 들판','#3e5c46','#f7f4ee'],['study','정갈한 서재','#314d73','#eef1f5'],['sea','갈릴리 바다','#2a6f73','#eef4f3'],['vine','포도원','#6b4a73','#f5f1f4'],['olive','감람산','#6f6a2e','#f5f3ea'],['clay','토기장이','#9a5a3c','#f7f1ec'],['stone','돌판','#4a4e55','#f3f3f1'],['evening','저녁 묵상','#a9ceab','#202723']];
  const FONTS=[['system','기본 고딕'],['pretendard','프리텐다드'],['noto','본고딕'],['serif','명조']];
  const SIZES=[['xsmall','아주 작게'],['small','작게'],['normal','보통'],['large','크게'],['xlarge','아주 크게']];
  const FONT_CSS={pretendard:'https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css',noto:'https://fonts.googleapis.com/css2?family=Noto+Sans+KR:wght@400;500;700&display=swap',serif:'https://fonts.googleapis.com/css2?family=Gowun+Batang:wght@400;700&display=swap'};
  function loadFont(f){const href=FONT_CSS[f];if(!href||document.querySelector(`link[data-sd-font="${f}"]`))return;const l=document.createElement('link');l.rel='stylesheet';l.href=href;l.dataset.sdFont=f;document.head.appendChild(l);}
  function appearance() {const d=document.documentElement.dataset;d.sdTheme=pref.theme;d.sdSize=pref.size;d.sdFont=pref.font||'system';loadFont(pref.font);}
  function savePref(){try{localStorage.setItem(prefKey,JSON.stringify(pref));}catch(_){}appearance();}
  appearance();
  const visible=()=>!S.settings.lockPeople || peopleUnlocked;
  const hint=t=>`<p class="past-hint">${esc(t)}</p>`;
  const date=d=>d ? esc(d.slice(0,10).replace(/-/g,'.')) : '미정';
  function prayerOverview() {
    if(!visible())return toast('성도 화면의 잠금을 먼저 해제해 주세요');
    const rows=S.people.filter(p=>!p.hidden).flatMap(p=>Pastoral.prayers(p).filter(x=>x.status==='open').map(prayer=>({p,prayer})));
    rows.sort((a,b)=>(a.prayer.nextDate||'9999').localeCompare(b.prayer.nextDate||'9999'));
    modal(`<h2>함께 기도할 제목 <span class="count">${rows.length}</span></h2>${hint('기존 성도 카드의 기도제목은 그대로 유지됩니다. 새 후속 관리 항목은 성도 카드에서 추가해 주세요.')}<div class="past-modal-list">${rows.map(x=>`<article class="past-person"><div><b>${esc(x.p.name)}</b><p>${esc(x.prayer.text)}</p><small>다음 확인 ${date(x.prayer.nextDate)}</small></div><button data-prayer-person="${esc(x.p.id)}">카드 열기</button></article>`).join('')||'<div class="empty">진행 중인 기도제목이 없습니다.</div>'}</div><div class="btns"><button id="pastClose">닫기</button></div>`);
    $('#pastClose').onclick=closeModal;$$('[data-prayer-person]').forEach(b=>b.onclick=()=>{closeModal();go('people:'+b.dataset.prayerPerson);});
  }
  function prayerHtml(p) {
    return `<section class="card past-card" id="pastPrayers"><div class="past-title"><h2>기도제목 후속 관리</h2><button id="pastPrayerAdd" class="primary">기도제목 추가</button></div>${hint('다음 확인일을 정하고, 진행 중·응답·잠시 보류로 관리하세요. 기존 기도제목은 이 탭에서 계속 수정할 수 있습니다.')}
    ${Pastoral.prayers(p).map(x=>`<article class="past-prayer"><div><span class="chip ${x.status==='answered'?'green':''}">${esc({open:'진행 중',answered:'응답',paused:'잠시 보류'}[x.status]||'진행 중')}</span><b>${esc(x.text)}</b><p>다음 확인 ${date(x.nextDate)}${x.answeredAt?' · 응답 기록 '+date(x.answeredAt):''}</p>${x.note?`<p>${esc(x.note)}</p>`:''}</div><button data-prayer-edit="${esc(x.id)}">수정</button></article>`).join('')||'<div class="empty">확인일을 정해 함께 기도할 제목을 추가해 보세요.</div>'}</section>`;
  }
  function prayerEditor(pid,id) {
    const person=S.people.find(p=>p.id===pid);if(!person)return;
    const old=Pastoral.prayers(person).find(x=>x.id===id)||{text:'',status:'open',nextDate:'',note:''};
    modal(`<h2>${id?'기도제목 수정':'기도제목 추가'}</h2><p>${esc(person.name)} 성도</p><div class="form"><label for="pastPText">기도제목</label><textarea id="pastPText" rows="3">${esc(old.text)}</textarea><label for="pastPDate">다음 확인일</label><input type="date" id="pastPDate" value="${esc(old.nextDate)}"><label for="pastPState">상태</label><select id="pastPState">${[['open','진행 중'],['answered','응답'],['paused','잠시 보류']].map(([v,l])=>`<option value="${v}" ${old.status===v?'selected':''}>${l}</option>`).join('')}</select><label for="pastPNote">후속 메모</label><textarea id="pastPNote" rows="2">${esc(old.note)}</textarea></div><div class="btns"><button id="pastPCancel">취소</button><button class="primary" id="pastPSave">저장</button></div>`);
    $('#pastPCancel').onclick=closeModal;
    $('#pastPSave').onclick=async()=>{
      const text=$('#pastPText').value.trim();if(!text)return toast('기도제목을 적어 주세요');
      const button=$('#pastPSave');button.disabled=true;
      const status=$('#pastPState').value;
      const patch={id:id||('pr'+Date.now().toString(36)+Math.random().toString(36).slice(2,7)),text,status,nextDate:$('#pastPDate').value,note:$('#pastPNote').value.trim(),updatedAt:new Date().toISOString(),answeredAt:status==='answered'?(old.answeredAt||TODAY()):null};
      const current=S.people.find(p=>p.id===pid);if(!current){button.disabled=false;return toast('성도 정보를 찾을 수 없습니다');}
      const list=Pastoral.prayers(current).slice(),i=list.findIndex(x=>x.id===id);if(i>=0)list[i]=patch;else list.push(patch);
      try{await act('person.update',{id:pid,pastoralPrayers:list});closeModal();render(true);toast('기도제목을 저장했습니다');}catch(e){button.disabled=false;toast('저장 실패: '+e.message);}
    };
  }
  function preparation(pid) {
    const p=S.people.find(x=>x.id===pid);if(!p||!visible())return;
    const x=Pastoral.preparation(S,p,TODAY(),Care,Cal);
    modal(`<div class="past-title"><div><span class="past-kicker">방문 전 1분 확인</span><h2>${esc(p.name)} ${esc(p.title)} · 심방 준비</h2></div></div>
    <div class="past-modal-list"><section class="past-summary"><h3>가족·연락처</h3><p>${esc(p.phone||p.tel||'연락처 없음')} · ${esc(p.address||'주소 미입력')}</p><p>${esc(p.family||'가족 메모 없음')}</p>${hint('아래 가족 카드는 신앙세대주·주소가 연결된 명단을 기준으로 표시합니다.')}<p>${x.family.map(a=>esc(a.name)+' '+esc(a.title)).join(' · ')}</p></section>
    <section class="past-summary"><h3>함께 기도할 제목</h3><p>${esc(p.prayer||'기존 기도제목 없음')}</p>${x.prayers.map(a=>`<p>• ${esc(a.text)} · 확인 ${date(a.nextDate)}</p>`).join('')}</section>
    <section class="past-summary"><h3>최근 심방 3건</h3>${x.visits.map(v=>`<p><b>${date(v.date)} ${esc(v.type)}</b><br>${esc(v.content||'내용 없음')}${v.prayer?'<br>기도: '+esc(v.prayer):''}</p>`).join('')||'<p>심방 기록 없음</p>'}</section>
    <section class="past-summary"><h3>약속·후속 할 일</h3>${x.events.map(e=>`<p>${date(e.start)} · ${esc(e.title)} ${esc(e.place||'')}</p>`).join('')}${x.todos.map(t=>`<p>□ ${esc(t.text)} · ${date(t.due)}</p>`).join('')||(!x.events.length?'<p>예정된 항목 없음</p>':'')}</section></div>
    <div class="btns"><button id="pastPrepClose">닫기</button><button class="primary" id="pastPrepVisit">심방 기록 작성</button></div>`);
    $('#pastPrepClose').onclick=closeModal;$('#pastPrepVisit').onclick=()=>{closeModal();go('people:'+p.id);personTab('visits');setTimeout(()=>{const entry=$('#visitEntry');if(entry)entry.open=true;const t=$('#vContent');if(t){t.scrollIntoView({block:'center'});t.focus();}},100);};
  }
  function syncHtml() {return `<section class="card past-card past-sync"><div class="past-title"><h2>동기화와 백업</h2><span class="past-sync-state" role="status">상태 확인 중…</span></div><p class="past-sync-detail"></p><p class="past-backup-detail"></p><div class="past-acts"><button data-sync-now>지금 동기화</button></div></section>`;}
  let syncGeneration=0;
  async function refreshSync() {
    const generation=++syncGeneration;let st,cfg,backup;
    try{st=await sd.syncStatus();cfg=sd.syncConfig?await sd.syncConfig():{enabled:true};backup=sd.backupStatus?await sd.backupStatus():null;}catch(e){st={error:e.message};}
    if(generation!==syncGeneration)return;
    $$('.workspace-state').forEach(el=>{el.textContent=st.error?'동기화 확인 필요 · '+st.error:st.dirty?'이 기기에 저장됨 · 서버 전송 대기':cfg&&!cfg.enabled?'동기화 꺼짐':st.lastSync?'동기화됨 · '+new Date(st.lastSync).toLocaleTimeString('ko-KR'):'아직 동기화되지 않음';el.closest('.workspace-status')?.classList.toggle('has-error',!!st.error);});
    $$('.past-sync').forEach(root=>{
      const a=root.querySelector('.past-sync-state'),d=root.querySelector('.past-sync-detail'),b=root.querySelector('.past-backup-detail');
      a.textContent=st.error?'연결 확인 필요':st.dirty?'이 기기에 저장 · 서버 전송 대기':cfg&&!cfg.enabled?'동기화 꺼짐':st.lastSync?'동기화됨':'아직 동기화되지 않음';
      d.textContent=st.error?'실패 이유: '+st.error:st.lastSync?'마지막 동기화: '+new Date(st.lastSync).toLocaleString('ko-KR'):'연결 설정에서 기존 Google Drive 연결 주소와 키를 확인해 주세요.';
      let exported='';try{exported=localStorage.getItem('sd390.lastBackup')||'';}catch(_){}
      b.textContent=backup&&backup.latest?'최근 자동 백업: '+backup.latest+' · '+backup.count+'개 보관':st.web?'Drive 서버 저장 시 기존 자동 백업 정책이 적용됩니다.':'자동 백업 기록이 아직 없습니다.';
      if(exported)b.textContent+=' · 최근 내보내기 요청: '+new Date(exported).toLocaleString('ko-KR');
    });
  }
  function bindSync() {
    $$('[data-sync-now]').forEach(b=>b.onclick=async()=>{b.disabled=true;try{const r=await sd.syncNow();toast(r&&r.error?'동기화 실패: '+r.error:'동기화 요청을 완료했습니다');}catch(e){toast(e.message);}finally{b.disabled=false;refreshSync();}});
    $$('[data-backup-now]').forEach(b=>b.onclick=async()=>{b.disabled=true;try{const ok=await sd.exportBackup();if(ok!==false){try{localStorage.setItem('sd390.lastBackup',new Date().toISOString());}catch(_){}toast('백업 파일 저장을 요청했습니다');refreshSync();}}catch(e){toast('백업 실패: '+e.message);}finally{b.disabled=false;}});
    $$('[data-sync-settings]').forEach(b=>b.onclick=()=>{if(window.AndroidBridge||window.__sdStandalone){window.sdConfigure();}else go('settings');});refreshSync();
  }
  const ui={care:'today',careQ:'',careLimit:100,personTab:'basic',personId:null,settings:'appearance'};
  const filters=[['today','돌봄'],['birth','생일'],['week','이번 주'],['funeral','장례'],['prayer','기도제목'],['old','오래된 기록'],['unlogged','기록 없음']];
  const fields=new Map();
  function savePersonField(pid,field,value){const key=pid+':'+field,old=fields.get(key);if(old)clearTimeout(old.timer);const item={pid,field,value};item.timer=setTimeout(()=>flushPersonFields(pid,field),400);fields.set(key,item);}
  async function flushPersonFields(pid,field){const jobs=[...fields.entries()].filter(([,x])=>(!pid||x.pid===pid)&&(!field||x.field===field));for(const [key,item]of jobs){clearTimeout(item.timer);fields.delete(key);try{await act('person.update',{id:item.pid,[item.field]:item.value});}catch(e){fields.set(key,item);toast('성도 정보 저장 실패: '+e.message);}}}
  function personTab(name){ui.personTab=name;ui.personId=uiPersonId();$$('[data-person-panel]',view).forEach(p=>p.hidden=p.dataset.personPanel!==name);$$('[data-person-tab]',view).forEach(b=>{const on=b.dataset.personTab===name;b.classList.toggle('on',on);b.setAttribute('aria-selected',String(on));});flushPersonFields(ui.personId);}
  const uiPersonId=()=>typeof window.__sdSelectedPerson==='string'?window.__sdSelectedPerson:(typeof uiNativePersonId==='function'?uiNativePersonId():null);
  function contactMenu(pid){
    const p=S.people.find(x=>x.id===pid);if(!p||!visible())return;
    const buckets=Pastoral.classify(S,TODAY(),Care),row=[...buckets.today,...buckets.week,...buckets.old].find(r=>r.p.id===pid);
    modal(`<h2>${esc(p.name)} ${esc(p.title||'')} · 연락과 기록</h2>${row?hint(row.reasons.join(' · ')):hint('앱의 기록 여부와 실제 연락 여부는 다를 수 있습니다.')}<div class="action-grid"><button id="contactCompose" class="primary">문자 작성</button>${phoneOf(p)?`<a class="btnlike" data-ext="1" href="tel:${esc(phoneOf(p).replace(/[^\d+]/g,''))}">전화 앱 열기</a>`:''}<button id="contactRecord">연락 기록 남기기</button><button id="contactCard">성도 카드</button></div>
    ${row&&row.items.some(x=>['occasion','todo','prayer','newcomer'].includes(x.type))?`<details class="completion-details"><summary>항목별 확인·완료</summary>${row.items.filter(x=>['occasion','todo','prayer','newcomer'].includes(x.type)).map((x,i)=>`<div class="review-row"><span>${esc(x.label)}</span><button data-reason-index="${i}">${x.type==='prayer'?'기도 기록 수정':x.type==='newcomer'?'단계 기록':'이 항목 완료'}</button></div>`).join('')}</details>`:''}<div class="btns"><button id="contactClose">닫기</button></div>`);
    $('#contactClose').onclick=closeModal;$('#contactCompose').onclick=()=>{closeModal();composeModal(pid,row&&row.event);};$('#contactRecord').onclick=()=>recordModal({pid,why:'목회 연락'});$('#contactCard').onclick=()=>{closeModal();go('people:'+pid);};bindExtLinks($('#modal'));
    const items=row?row.items.filter(x=>['occasion','todo','prayer','newcomer'].includes(x.type)):[];
    $$('[data-reason-index]').forEach(b=>b.onclick=async()=>{const item=items[+b.dataset.reasonIndex];if(item.type==='prayer')return prayerEditor(pid,item.ref);if(item.type==='newcomer'){closeModal();go('newcomer');return stepClick(pid,item.ref);}b.disabled=true;try{if(item.type==='occasion')await act('care.done',{key:item.ref});else{const t=S.todos.find(x=>x.id===item.ref);if(t&&!t.done)await act('todo.toggle',{id:item.ref});}closeModal();render(true);toast('선택한 항목을 완료했습니다');}catch(e){b.disabled=false;toast(e.message);}});
  }
  // 4.0.5: 이름 앞 종류 아이콘 · 오늘/내일 색 표시 · 문자 바로가기
  const ROW_ICON={birth:'<path d="M4.5 20h15M5.5 20v-6.5h13V20"/><path d="M5.5 16.5c1.3 1 2.7 1 4 0s2.7-1 4 0 2.7 1 4 0"/><path d="M12 13.5v-3M12 8.2c.9-.7.9-1.7 0-2.7-.9 1-.9 2 0 2.7z"/>',nc:'<path d="M12 20v-8"/><path d="M12 12c0-4 3-6.5 7-6.5 0 4-3 6.5-7 6.5zM12 14.5c0-3-2.4-5-5.5-5 0 3 2.4 5 5.5 5z"/>',care:'<path d="M12 20s-7.5-4.6-7.5-10.1A4.2 4.2 0 0 1 12 7.4a4.2 4.2 0 0 1 7.5 2.5C19.5 15.4 12 20 12 20z"/>',msg:'<path d="M4 5.5h16v10H9l-4.5 4v-4H4z"/><path d="M8 9.5h8M8 12.5h5"/>'};
  const rowSvg=k=>`<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ROW_ICON[k]}</svg>`;
  function rowKind(row){const it=row.items||[];if(it.length&&it.every(x=>x.type==='occasion'&&/생일$/.test(x.label)))return'birth';if(it.some(x=>x.type==='newcomer'))return'nc';return'care';}
  function dayTag(date){if(!date)return'';const t=TODAY(),d=Math.round((parseLocal(date)-parseLocal(t))/86400000);
    if(d===0)return'<span class="dtag d0">오늘</span>';if(d===1)return'<span class="dtag d1">내일</span>';if(d>1)return`<span class="dtag d2">${d}일 뒤</span>`;return`<span class="dtag dl">${-d}일 지남</span>`;}
  function rowDate(row){return(row.items||[]).map(x=>x.date).filter(Boolean).sort()[0]||row.date;}
  function rowEvent(row){const it=(row.items||[]).find(x=>x.event);return it?it.event:(row.event||'');}
  // 4.1.2: 체크한 줄은 그날 하루 '챙김' 표시로 남음 (생일 등은 그 항목 키, 나머지는 '확인|성도|날짜' 키)
  function rowKey(row){const occ=(row.items||[]).find(x=>x.type==='occasion'&&x.ref&&!x.done)||(row.items||[]).find(x=>x.type==='occasion'&&x.ref);return occ?occ.ref:`확인|${row.p.id}|${TODAY()}`;}
  function rowOn(row){return !!(S.careDone||{})[rowKey(row)];}
  function rowHtml(row){const k=rowKind(row),ev=rowEvent(row);
    const dk=rowKey(row),on=rowOn(row);
    const chk=`<button class="ib check ${on?'on':''}" data-review-check="${esc(row.p.id)}" data-key="${esc(dk)}" data-why="${esc(row.reasons[0]||'연락')}" data-ev="${esc(ev)}" title="${on?'되돌리기':'챙겼어요'}" aria-label="${esc(row.p.name)}님 챙김 표시">${ico('check',15,2.6)}</button>`;
    return `<article class="review-row kind-${k}${on?' is-done':''}"><span class="rk" title="${k==='birth'?'생일':k==='nc'?'새가족':'돌봄'}">${rowSvg(k)}</span><div class="review-main"><div class="rn">${dayTag(rowDate(row))}<button class="text-button" data-review-card="${esc(row.p.id)}">${esc(row.p.name)} ${esc(row.p.title||'')}</button></div><p>${row.p.group?`<span class="rg">${esc(row.p.group)}</span> · `:''}${esc(row.reasons.join(' · '))}</p></div><div class="ra"><button class="icon-btn" data-review-msg="${esc(row.p.id)}" data-ev="${esc(ev)}" title="문자 보내기" aria-label="${esc(row.p.name)}님께 문자">${rowSvg('msg')}</button>${chk}</div></article>`;}
  function bindRowMsg(root){$$('[data-review-msg]',root).forEach(b=>b.onclick=()=>goMsg(b.dataset.reviewMsg,b.dataset.ev));}
  function bindContacts(root){bindRowMsg(root);$$('[data-review-card]',root).forEach(b=>b.onclick=()=>go('people:'+b.dataset.reviewCard));$$('[data-review-contact]',root).forEach(b=>b.onclick=()=>contactMenu(b.dataset.reviewContact));
    $$('[data-review-check]',root).forEach(b=>b.onclick=e=>{e.stopPropagation();const key=b.dataset.key;
      if(b.classList.contains('on')&&key)return act('care.undo',{key}).then(()=>{toast('챙김 표시를 지웠습니다');render(true);});
      recordModal({pid:b.dataset.reviewCheck,why:b.dataset.why,ev:b.dataset.ev||undefined,doneKey:key||undefined});});}
  // 4.0: 오늘 화면을 생일 · 돌봄 · 새가족 세 칸으로 나눔 (한 분이 두 칸에 나올 수 있음)
  const isBirth=x=>x.type==='occasion'&&/생일$/.test(x.label);
  function splitRows(rows){
    const pick=(row,f)=>{const items=row.items.filter(f);return items.length?{...row,items,reasons:items.map(x=>x.label)}:null;};
    return {
      birth:rows.map(r=>pick(r,isBirth)).filter(Boolean),
      care:rows.map(r=>pick(r,x=>!isBirth(x)&&x.type!=='newcomer')).filter(Boolean),
      nc:rows.map(r=>pick(r,x=>x.type==='newcomer')).filter(Boolean)
    };
  }
  function todayCard(){
    if(!visible())return `<div class="card review-today"><h2>오늘 확인할 일</h2>${hint('성도·심방에서 잠금을 해제하면 확인할 수 있습니다.')}</div>`;
    const g=splitRows(Pastoral.classify(S,TODAY(),Care).today),total=[...g.birth,...g.care,...g.nc].filter(r=>!rowOn(r)).length;
    const col=(key,title,rows,empty)=>`<section class="today-col"><h3>${title} <span class="count">${rows.filter(r=>!rowOn(r)).length}</span></h3>${rows.slice(0,4).map(rowHtml).join('')||`<div class="empty">${empty}</div>`}${rows.length>4?`<button class="morebtn" data-review-go="${key}">나머지 ${rows.length-4}명 보기</button>`:''}</section>`;
    return `<div class="card review-today"><h2>오늘 확인할 일 <span class="count">${total}</span><span class="grow"></span><button class="ghost small" data-review-care>전체 보기</button></h2><div class="today-cols">${col('birth','생일',g.birth,'오늘 생일인 분이 없습니다.')}${col('nc','새가족',g.nc,'오늘 챙길 새가족 단계가 없습니다.')}${col('care','돌봄',g.care,'오늘 확인할 돌봄이 없습니다.')}</div></div>`;
  }
  function bindToday(root){bindContacts(root);$$('[data-review-care]',root).forEach(b=>b.onclick=()=>{ui.care='today';go('care');});$$('[data-review-go]',root).forEach(b=>b.onclick=()=>{const k=b.dataset.reviewGo;if(k==='nc')return go('newcomer');ui.care=k==='birth'?'birth':'today';go('care');});}
  // 4.0: 돌봄 화면의 묶음 — 생일과 새가족을 돌봄에서 떼어 냄
  function careGroups(){
    const raw=Pastoral.classify(S,TODAY(),Care),T=splitRows(raw.today),W=splitRows(raw.week);
    const fun=[...raw.today,...raw.week].filter(r=>/장례|기일|별세|조문/.test((r.reasons||[]).join(' ')));   // 4.2: 장례 칸 — 장례·장례 후 위로·기일
    return {today:T.care,birth:T.birth.concat(W.birth),week:W.care,funeral:fun,old:raw.old,unlogged:raw.unlogged};
  }
  function renderCarePage(){
    if(!visible()){view.innerHTML=`<div class="page-head"><div><h1>연락과 돌봄</h1></div></div><div class="card"><p>성도 화면에서 잠금을 먼저 해제해 주세요.</p><button id="careUnlock">성도와 가정 열기</button></div>`;$('#careUnlock').onclick=()=>go('people');return;}
    if(ui.care==='funeral'&&ObitUI.editing){view.innerHTML=ObitUI.editorHtml();ObitUI.st.rerender=()=>render(true);ObitUI.bind(view);return;}
    const groups=careGroups(),allPrayers=S.people.filter(p=>!p.hidden).flatMap(p=>Pastoral.prayers(p).filter(x=>x.status==='open').map(prayer=>({p,prayer})));
    const source=ui.care==='prayer'?allPrayers:groups[ui.care];const rows=source.filter(row=>Pastoral.matches(row.p,ui.careQ)||Pastoral.normalized(row.prayer?row.prayer.text:row.reasons.join(' ')).includes(Pastoral.normalized(ui.careQ)));
    const funTop=ui.care==='funeral'?ObitUI.listHtml():'';
    const description={today:'경조사 문안·후속 연락·기도 확인처럼 직접 챙길 돌봄입니다. 생일은 생일 탭, 새가족은 새가족 메뉴에 따로 있습니다.',funeral:'장례와 장례 후 위로 연락, 기일입니다. 부고를 저장하면 유가족 성도의 위로 연락 일정이 여기에 잡힙니다.',birth:'지난 생일 중 아직 챙기지 않은 분과 앞으로 7일 안의 생일입니다.',week:'앞으로 7일 안에 예정된 돌봄입니다.',prayer:'진행 중인 기도제목입니다. 기존 기도제목 문장은 성도 카드에 보존됩니다.',old:'등록된 최근 연락·심방 기록을 기준으로 합니다. 실제로 연락하지 않은 기간을 뜻하지 않습니다.',unlogged:'앱에 등록된 연락 기록이 없는 분입니다. 오늘 연락해야 한다는 뜻은 아닙니다.'}[ui.care];
    view.innerHTML=`<div class="page-head"><div><h1>연락과 돌봄</h1><div class="sub">연락 이유와 확인 날짜별로 관리합니다.</div></div><button id="reviewCareSettings">돌봄 기준</button></div><div class="seg review-filters">${filters.map(([k,l])=>`<button data-care-filter="${k}" class="${ui.care===k?'on':''}" aria-pressed="${ui.care===k}">${l} <span class="count">${k==='prayer'?allPrayers.length:groups[k].length}</span></button>`).join('')}</div><div class="toolbar"><input type="search" id="reviewCareSearch" placeholder="이름·연락처·소속·연락 이유로 검색" value="${esc(ui.careQ)}"><span class="faint">검색 결과 ${rows.length}${ui.care==='prayer'?'건':'명'}</span></div>${hint(description)}${funTop}<section class="card review-list">${rows.slice(0,ui.careLimit).map(row=>ui.care==='prayer'?`<article class="review-row"><div class="review-main"><button class="text-button" data-review-card="${esc(row.p.id)}">${esc(row.p.name)}</button><p>${esc(row.prayer.text)}</p><small>다음 확인 ${date(row.prayer.nextDate)}</small></div><button data-review-prayer="${esc(row.p.id)}" data-prayer="${esc(row.prayer.id)}">기록 수정</button></article>`:rowHtml(row)).join('')||'<div class="empty">이 조건에 해당하는 항목이 없습니다.</div>'}</section>${rows.length>ui.careLimit?'<button class="morebtn" id="reviewCareMore">100명 더 보기</button>':''}`;
    if(ui.care==='funeral')ObitUI.bindList(view,()=>render(true));
    bindContacts(view);$$('[data-care-filter]').forEach(b=>b.onclick=()=>{ui.care=b.dataset.careFilter;ui.careLimit=100;ObitUI.st.editing=false;render(true);});$('#reviewCareSearch').oninput=debounce(e=>{ui.careQ=e.target.value;ui.careLimit=100;if(tab!=='care')return;renderCarePage();afterRender();const q=$('#reviewCareSearch');if(q)q.focus();},200);
    $$('[data-review-prayer]').forEach(b=>b.onclick=()=>prayerEditor(b.dataset.reviewPrayer,b.dataset.prayer));const more=$('#reviewCareMore');if(more)more.onclick=()=>{ui.careLimit+=100;render(true);};$('#reviewCareSettings').onclick=()=>{ui.settings='care';go('settings');};
  }
  function appearanceHtml(){
    const seg=(key,list)=>`<div class="seg sd-seg" data-pref="${key}">${list.map(([v,l])=>`<button type="button" data-v="${v}" class="${(pref[key]||'')===v?'on':''}" aria-pressed="${(pref[key]||'')===v}">${l}</button>`).join('')}</div>`;
    return `<section class="card set-sec review-appearance"><h2>색과 글꼴</h2>${hint('누르면 바로 바뀌고 이 기기에만 저장됩니다. 목회 자료는 바뀌지 않습니다.')}
      <h3 class="set-h3">색</h3><div class="sd-swatches" data-pref="theme">${THEMES.map(([v,l,a,p])=>`<button type="button" data-v="${v}" class="${pref.theme===v?'on':''}" aria-pressed="${pref.theme===v}"><span class="sd-sw" style="background:${p}"><i style="background:${a}"></i></span>${l}</button>`).join('')}</div>
      <h3 class="set-h3">글꼴</h3>${seg('font',FONTS)}
      <h3 class="set-h3">글자 크기</h3>${seg('size',SIZES)}
      <p class="sd-sample">여호와는 나의 목자시니 내게 부족함이 없으리로다 <span class="faint">시편 23:1</span></p></section>`;
  }
  function bindAppearance(root){$$('[data-pref] button',root).forEach(b=>b.onclick=()=>{const box=b.closest('[data-pref]');pref[box.dataset.pref]=b.dataset.v;savePref();$$('button',box).forEach(x=>{x.classList.toggle('on',x===b);x.setAttribute('aria-pressed',String(x===b));});});}
  function changeSettings(name){ui.settings=name;$$('[data-settings-panel]',view).forEach(p=>p.hidden=p.dataset.settingsPanel!==name);$$('[data-settings-tab]',view).forEach(b=>{b.classList.toggle('on',b.dataset.settingsTab===name);b.setAttribute('aria-selected',String(b.dataset.settingsTab===name));});}
  function organizeSettings(draft){
    const sections=$$('.set-sec',view),host=document.createElement('div');host.className='settings-workspace';
    // 4.0: 왼쪽 분류 8개 · 오른쪽에 고른 분류만
    const categories=[['appearance','화면·글자'],['calendar','일정·달력'],['notifications','출퇴근·알림'],['care','돌봄 기준'],['newcomer','새가족 단계'],['message','문자·서명'],['sync','연결·백업'],['security','잠금·보안'],['about','앱 정보']];
    const shell=document.createElement('div');shell.className='settings-shell';
    const tabs=document.createElement('nav');tabs.className='settings-nav';tabs.setAttribute('role','tablist');tabs.innerHTML=categories.map(([key,label])=>`<button data-settings-tab="${key}" role="tab">${label}</button>`).join('');
    host.className='settings-workspace';shell.appendChild(tabs);shell.appendChild(host);
    const panels={};for(const [key,label]of categories){const panel=document.createElement('section');panel.dataset.settingsPanel=key;panel.className='settings-category';panel.innerHTML=`<h2 class="settings-cat-title">${label}</h2>`;panels[key]=panel;host.appendChild(panel);}
    panels.appearance.insertAdjacentHTML('beforeend',appearanceHtml());panels.sync.insertAdjacentHTML('beforeend',syncHtml());
    const card=(title,nodes)=>{const c=document.createElement('div');c.className='card set-sec';c.innerHTML=`<h2>${title}</h2>`;const f=document.createElement('div');f.className='form';nodes.forEach(n=>f.appendChild(n));c.appendChild(f);return c;};
    // 예전 '돌봄' 카드 하나를 문자·서명 / 돌봄 기준 / 새가족으로 나눔
    function splitCare(section){
      const form=section.querySelector('.form'),kids=form?[...form.children]:[],pairs=[];
      for(let i=0;i<kids.length;i++){if(kids[i].tagName==='LABEL'&&!kids[i].classList.contains('cap-opt')&&kids[i+1]){pairs.push([kids[i].textContent.trim(),kids[i],kids[i+1]]);i++;}}
      const take=re=>pairs.filter(p=>re.test(p[0])).flatMap(p=>[p[1],p[2]]);
      const msg=take(/교회 이름|부서 이름|사역자 이름|서명|소그룹 명칭|기본 호칭|문자 호칭/),nc=take(/^새가족$/),rest=pairs.filter(p=>!/교회 이름|부서 이름|사역자 이름|서명|소그룹 명칭|기본 호칭|문자 호칭|^새가족$/.test(p[0])).flatMap(p=>[p[1],p[2]]);
      panels.message.appendChild(card('교회와 서명',msg));
      panels.care.appendChild(card('알림과 기준',rest));
      const h3s=[...section.querySelectorAll('h3.set-h3')];
      const block=(h,title)=>{const c=document.createElement('div');c.className='card set-sec';c.innerHTML=`<h2>${title}</h2>`;let n=h.nextSibling;const hint=h.querySelector('.faint');if(hint)c.insertAdjacentHTML('beforeend',`<p class="past-hint">${esc(hint.textContent)}</p>`);while(n&&!(n.tagName==='H3')){const next=n.nextSibling;c.appendChild(n);n=next;}return c;};
      const tagH=h3s.find(h=>/상황태그/.test(h.textContent)),stgH=h3s.find(h=>/새가족 단계/.test(h.textContent));
      const tagCard=tagH&&block(tagH,'상황태그'),stgCard=stgH&&block(stgH,'새가족 단계');
      if(tagCard)panels.care.appendChild(tagCard);
      if(nc.length)panels.newcomer.appendChild(card('정착 과정에 올리기',nc));
      if(stgCard)panels.newcomer.appendChild(stgCard);
    }
    for(const section of sections){const title=(section.querySelector('h2')?.textContent||'').trim();
      if(title==='돌봄'){splitCare(section);continue;}
      if(title.includes('기기 동기화')){const wrap=document.createElement('details');wrap.className='connection-details';wrap.innerHTML='<summary>예전 구글 연결 정보</summary>';wrap.appendChild(section);panels.sync.appendChild(wrap);continue;}
      if(title==='화면'){const h=section.querySelector('h2');if(h)h.textContent='화면 크기와 메뉴';}
      const category=/동기화|백업/.test(title)?'sync':/정보/.test(title)?'about':/심방 종류/.test(title)?'care':/일정 화면|구글 캘린더/.test(title)?'calendar':/화면|사용 환경/.test(title)?'appearance':'notifications';
      panels[category].appendChild(section);
    }
    const oldGrid=$('.grid2',view);if(oldGrid)oldGrid.remove();view.appendChild(shell);
    bindAppearance(panels.appearance);
    panels.about.insertAdjacentHTML('afterbegin',`<section class="card set-sec"><h2>버전</h2><div class="row" style="flex-wrap:wrap"><b style="font-size:18px">${esc(window.SD_VERSION||'')}</b><span class="faint">${esc((window.SD_RELEASE&&window.SD_RELEASE.date)||'')}</span><span class="grow"></span><button id="sdUpCheck">업데이트 확인</button></div>${hint('새 버전이 올라오면 알림이 뜨고, 저장할 것을 먼저 보낸 뒤 자동으로 업데이트합니다.')}</section>`);
    $('#sdUpCheck').onclick=async()=>{const b=$('#sdUpCheck');b.disabled=true;b.textContent='확인 중…';await (window.sdCheckUpdate?window.sdCheckUpdate():0);setTimeout(()=>{b.disabled=false;b.textContent='업데이트 확인';if(!document.getElementById('sdUpdate'))toast('지금이 최신 버전입니다');},800);};
    panels.care.insertAdjacentHTML('beforeend',`<section class="card set-sec"><h2>오래된 연락 기록 기준</h2><label>마지막 등록 기록으로부터 <input type="number" id="pastContactDays" min="1" max="3650" value="${Number(S.settings.pastoralContactDays)||60}"> 일</label>${hint('연락 기록이 없는 분은 별도 목록으로 표시하며 오늘 대상에 자동 포함하지 않습니다.')}</section>`);
    $('#pastContactDays').onchange=async e=>{const days=Number(e.target.value);if(!Number.isInteger(days)||days<1||days>3650)return toast('1~3650일로 입력해 주세요');draft.pastoralContactDays=days;await act('settings.set',{settings:{pastoralContactDays:days}});toast('연락 기록 기준을 저장했습니다');};
    if(window.sdLock){panels.security.insertAdjacentHTML('beforeend',sdLock.html());sdLock.bind(panels.security);}
    $$('[data-settings-tab]').forEach(b=>b.onclick=()=>changeSettings(b.dataset.settingsTab));changeSettings(ui.settings);bindSync();
    const backup=$('#bExp');if(backup)backup.onclick=async()=>{const result=await sd.exportBackup();if(result!==false){try{localStorage.setItem('sd390.lastBackup',new Date().toISOString());}catch(_){}toast('백업 파일 내보내기를 요청했습니다');refreshSync();}};
  }
  function afterRender(){
    if(!S)return;
    if(sd.platform==='win32')$$('kbd').forEach(e=>e.textContent=e.textContent.replaceAll('⌘','Ctrl+').replaceAll('⇧','Shift+').replaceAll('⌥','Alt+'));
    Object.entries(labels).forEach(([key,label])=>$$(`aside nav [data-tab="${key}"] span`).forEach(e=>e.textContent=label));
    const h=$('h1',view);if(h&&labels[tab])h.textContent=labels[tab];
    const badge=$('#careBadge');if(badge){const count=visible()?careGroups().today.length:0;badge.textContent=count;badge.hidden=!count;badge.title='오늘까지 챙길 돌봄 (생일·새가족 제외)';}
    if(tab!=='settings'&&!$('.workspace-status',view)){view.insertAdjacentHTML('beforeend','<footer class="workspace-status"><span class="workspace-state" role="status">동기화 상태 확인 중…</span><button class="ghost small" data-workspace-settings>동기화·백업</button></footer>');$('[data-workspace-settings]',view).onclick=()=>{ui.settings='sync';go('settings');};}
    refreshSync();
  }
  function bindPerson(p){
    window.__sdSelectedPerson=p.id;
    if(ui.personId!==p.id){ui.personId=p.id;ui.personTab='basic';}
    $$('[data-person-tab]',view).forEach(b=>b.onclick=()=>personTab(b.dataset.personTab));personTab(ui.personTab);
    $('#pastPrep').onclick=()=>preparation(p.id);$('#personMessage').onclick=()=>contactMenu(p.id);$('#personVisit').onclick=()=>{personTab('visits');const form=$('#visitEntry');if(form)form.open=true;$('#vContent').focus();};
    $('#pastPrayerAdd').onclick=()=>prayerEditor(p.id);$$('[data-prayer-edit]',view).forEach(b=>b.onclick=()=>prayerEditor(p.id,b.dataset.prayerEdit));
    const addVisit=$('#showVisitEntry');if(addVisit)addVisit.onclick=()=>{$('#visitEntry').open=true;$('#vContent').focus();};
  }
  function openSettings(category){ui.settings=category;go('settings');}
  window.addEventListener('beforeunload',()=>flushPersonFields());
  window.PastoralUI={openSettings,todayCard,bindToday,renderCarePage,prayerHtml,bindPerson,personTab,contactMenu,organizeSettings,afterRender,savePersonField,flushPersonFields};
  if(sd.on)sd.on('sync',refreshSync);
  if(S)render(true);
})();

// ── 4.1.12: 자동 잠금 — 기기마다 PIN · 쓰지 않으면 잠금 · 앱을 열 때 잠금 · ⌘L ──
(() => {
  const K = 'sd41.lock', MINS = [[5, '5분'], [10, '10분'], [30, '30분'], [60, '1시간'], [0, '안 함']];
  const get = () => { try { return JSON.parse(localStorage.getItem(K)) || {}; } catch (_) { return {}; } };
  const set = v => { try { localStorage.setItem(K, JSON.stringify(v)); } catch (_) {} };
  const hash = async (pin, salt) => { const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(salt + ':' + pin)); return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join(''); };
  const cloud = () => { try { return localStorage.getItem('sd40.mode') === 'cloud'; } catch (_) { return false; } };
  let locked = false, last = Date.now(), hiddenAt = 0, fails = 0, typed = '';
  function show() {
    const c = get(); if (!c.hash || locked) return;
    locked = true; typed = ''; fails = 0;
    const el = document.createElement('div'); el.id = 'sdLock';
    el.innerHTML = `<div class="lk-box"><div class="lk-logo">${typeof ico === 'function' ? '' : ''}목양수첩</div><h2>잠겨 있습니다</h2><p class="lk-sub">PIN ${c.len}자리를 눌러 주세요</p>
      <div class="lk-dots">${Array.from({ length: c.len }, () => '<i></i>').join('')}</div><p class="lk-err" aria-live="polite"></p>
      <div class="lk-pad">${[1, 2, 3, 4, 5, 6, 7, 8, 9, '', 0, '⌫'].map(k => k === '' ? '<span></span>' : `<button data-k="${k}">${k}</button>`).join('')}</div>
      <button class="lk-forgot" id="lkForgot">PIN을 잊으셨나요?</button></div>`;
    document.body.appendChild(el); document.body.classList.add('sd-locked');
    const dots = () => el.querySelectorAll('.lk-dots i').forEach((d, i) => d.classList.toggle('on', i < typed.length));
    const press = async k => {
      if (k === '⌫') typed = typed.slice(0, -1); else if (typed.length < c.len) typed += k;
      dots(); if (typed.length < c.len) return;
      const ok = (await hash(typed, c.salt)) === c.hash; typed = '';
      if (ok) { unlock(); return; }
      fails++; dots(); const box = el.querySelector('.lk-box'); box.classList.remove('shake'); void box.offsetWidth; box.classList.add('shake');
      el.querySelector('.lk-err').textContent = fails >= 5 ? '5번 틀렸습니다. PIN을 잊으셨다면 아래를 눌러 주세요.' : `PIN이 맞지 않습니다 (${fails}/5)`;
    };
    el.querySelectorAll('[data-k]').forEach(b => b.onclick = () => press(b.dataset.k));
    el._key = e => { if (/^\d$/.test(e.key)) press(e.key); else if (e.key === 'Backspace') press('⌫'); e.stopPropagation(); e.preventDefault(); };
    document.addEventListener('keydown', el._key, true);
    el.querySelector('#lkForgot').onclick = () => forgot(el);
  }
  function unlock() { const el = document.getElementById('sdLock'); if (el) { document.removeEventListener('keydown', el._key, true); el.remove(); } document.body.classList.remove('sd-locked'); locked = false; last = Date.now(); }
  function forgot(el) {
    const box = el.querySelector('.lk-box');
    if (cloud()) {
      box.innerHTML = `<h2>PIN을 잊으셨나요?</h2><p class="lk-sub">이 기기에서 로그아웃합니다. 자료는 서버에 그대로 있고, 비밀번호로 다시 로그인한 뒤 새 PIN을 정하시면 됩니다.</p><div class="lk-btns"><button id="lkBack">돌아가기</button><button class="primary" id="lkOut">로그아웃하고 다시 로그인</button></div>`;
      box.querySelector('#lkOut').onclick = () => { try { ['sd40.session', 'sd.web.cache.v1', K].forEach(k => localStorage.removeItem(k)); } catch (_) {} location.reload(); };
    } else {
      box.innerHTML = `<h2>PIN을 잊으셨나요?</h2><p class="lk-sub">이 맥에만 저장하는 방식이라 서버 확인이 없습니다. 30초를 기다리면 이 맥의 PIN을 지우고 엽니다. (맥 로그인 암호로 지켜지는 기기에서만 쓰세요)</p><div class="lk-btns"><button id="lkBack">돌아가기</button><button class="primary" id="lkWait">30초 뒤 PIN 지우기</button></div>`;
      box.querySelector('#lkWait').onclick = e => { let n = 30; const b = e.target; b.disabled = true; const t = setInterval(() => { n--; b.textContent = `${n}초…`; if (n <= 0) { clearInterval(t); const c = get(); delete c.hash; set(c); unlock(); } }, 1000); };
    }
    box.querySelector('#lkBack').onclick = () => { unlock(); show(); };
  }
  // 쓰지 않으면 잠금 · 다른 앱에 갔다 오래 있다 돌아와도 잠금
  ['pointerdown', 'keydown', 'wheel', 'touchstart'].forEach(ev => document.addEventListener(ev, () => { if (!locked) last = Date.now(); }, { passive: true, capture: true }));
  setInterval(() => { const c = get(); if (c.hash && c.mins && !locked && Date.now() - last > c.mins * 60000) show(); }, 15000);
  document.addEventListener('visibilitychange', () => { const c = get(); if (document.hidden) hiddenAt = Date.now(); else if (c.hash && c.mins && hiddenAt && Date.now() - hiddenAt > c.mins * 60000) show(); });
  document.addEventListener('keydown', e => { if ((e.metaKey || e.ctrlKey) && !e.shiftKey && (e.key === 'l' || e.key === 'L') && get().hash) { e.preventDefault(); show(); } });
  // 설정 → 잠금·보안
  function html() {
    const c = get(), on = !!c.hash, m = c.mins == null ? 10 : c.mins;
    return `<section class="card set-sec"><h2>자동 잠금</h2><p class="past-hint">PIN은 <b>이 기기에만</b> 저장됩니다. 맥·휴대폰·사무실 컴퓨터마다 따로 정하세요.</p>
      <div class="form"><label>PIN</label><div class="row" style="gap:6px;flex-wrap:wrap"><span class="${on ? '' : 'faint'}">${on ? `${c.len}자리 PIN 사용 중` : '아직 없음'}</span><span class="grow"></span><button class="small" id="lkSet">${on ? 'PIN 바꾸기' : 'PIN 정하기'}</button>${on ? '<button class="small ghost" id="lkOff">PIN 끄기</button>' : ''}</div>
      <label>쓰지 않으면</label><div class="seg" id="lkMins">${MINS.map(([v, l]) => `<button data-m="${v}" class="${m === v ? 'on' : ''}" ${on ? '' : 'disabled'}>${l}</button>`).join('')}</div>
      <label>앱을 열 때</label><label class="cap-opt"><input type="checkbox" id="lkStart" ${c.start !== false ? 'checked' : ''} ${on ? '' : 'disabled'}> 항상 잠긴 채로 열기</label>
      <label>바로 잠그기</label><div class="row"><button class="small" id="lkNow" ${on ? '' : 'disabled'}>지금 잠그기</button><span class="faint" style="font-size:12.5px">⌘L (윈도우는 Ctrl+L)</span></div></div></section>`;
  }
  function pinModal(done) {
    modal(`<h3>PIN 정하기</h3><p class="muted">숫자 4~6자리. 잊으면 ${cloud() ? '비밀번호로 다시 로그인해서' : '30초를 기다려서'} 새로 정할 수 있습니다.</p>
      <div class="form"><label>새 PIN</label><input type="password" id="lkP1" inputmode="numeric" maxlength="6" autocomplete="new-password"><label>한 번 더</label><input type="password" id="lkP2" inputmode="numeric" maxlength="6" autocomplete="new-password"></div>
      <p class="warn" id="lkErr"></p><div class="btns"><button id="lkCancel">취소</button><button class="primary" id="lkOk">정하기</button></div>`);
    $('#lkCancel').onclick = closeModal; setTimeout(() => $('#lkP1').focus(), 50);
    $('#lkOk').onclick = async () => {
      const a = $('#lkP1').value.trim(), b = $('#lkP2').value.trim();
      if (!/^\d{4,6}$/.test(a)) return $('#lkErr').textContent = '숫자 4~6자리로 정해 주세요';
      if (a !== b) return $('#lkErr').textContent = '두 번 적은 PIN이 다릅니다';
      if (/^(\d)\1+$/.test(a) || '0123456789'.includes(a) || '9876543210'.includes(a)) return $('#lkErr').textContent = '1111·1234처럼 쉬운 번호는 피해 주세요';
      const c = get(), salt = Math.random().toString(36).slice(2) + Date.now().toString(36);
      set(Object.assign(c, { salt, hash: await hash(a, salt), len: a.length, mins: c.mins == null ? 10 : c.mins, start: c.start !== false }));
      closeModal(); toast('PIN을 정했습니다'); done && done();
    };
  }
  function bind(root) {
    const re = () => { const box = root.querySelector('#lkSet')?.closest('section'); if (box) { box.outerHTML = html(); bind(root); } };
    const ask = (title, ok) => { modal(`<h3>${title}</h3><div class="form"><label>지금 PIN</label><input type="password" id="lkCur" inputmode="numeric" maxlength="6"></div><p class="warn" id="lkErr"></p><div class="btns"><button id="lkCancel">취소</button><button class="primary" id="lkOk">확인</button></div>`);
      $('#lkCancel').onclick = closeModal; setTimeout(() => $('#lkCur').focus(), 50);
      $('#lkOk').onclick = async () => { const c = get(); if ((await hash($('#lkCur').value.trim(), c.salt)) !== c.hash) return $('#lkErr').textContent = 'PIN이 맞지 않습니다'; closeModal(); ok(); }; };
    const s = root.querySelector('#lkSet'); if (s) s.onclick = () => get().hash ? ask('PIN 바꾸기', () => pinModal(re)) : pinModal(re);
    const off = root.querySelector('#lkOff'); if (off) off.onclick = () => ask('PIN 끄기', () => { const c = get(); delete c.hash; set(c); toast('자동 잠금을 껐습니다'); re(); });
    root.querySelectorAll('#lkMins [data-m]').forEach(b => b.onclick = () => { const c = get(); c.mins = +b.dataset.m; set(c); root.querySelectorAll('#lkMins [data-m]').forEach(x => x.classList.toggle('on', x === b)); });
    const st = root.querySelector('#lkStart'); if (st) st.onchange = () => { const c = get(); c.start = st.checked; set(c); };
    const now = root.querySelector('#lkNow'); if (now) now.onclick = show;
  }
  window.sdLock = { html, bind, show };
  const c0 = get(); if (c0.hash && c0.start !== false) { if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', show); else show(); }
})();
