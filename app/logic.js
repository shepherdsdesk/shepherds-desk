// Shepherd's Desk — 일정 엔진: 반복 펼치기, 공휴일, 교회력, 구글 캘린더(.ics) 읽기
// 메인 프로세스(require)와 화면(<script>) 양쪽에서 씀
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Cal = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const pad = n => String(n).padStart(2, '0');
  const ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const hm = d => `${pad(d.getHours())}:${pad(d.getMinutes())}`;
  const loc = d => `${ymd(d)}T${hm(d)}`;
  function parse(s) {
    const m = /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2}))?/.exec(s || '');
    return m ? new Date(+m[1], +m[2] - 1, +m[3], m[4] ? +m[4] : 0, m[5] ? +m[5] : 0) : null;
  }
  const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
  const addMin = (d, n) => new Date(d.getTime() + n * 60000);
  const dayDiff = (a, b) => Math.round((parse(b) - parse(a)) / 86400000);   // b - a (일)
  const minutes = s => { const d = parse(s); return d ? d.getHours() * 60 + d.getMinutes() : 0; };

  // 일정 하나의 날짜 정보
  function startDate(ev) { return (ev.start || '').slice(0, 10); }
  function lastDate(ev) {           // 이 일정이 끝나는 날 (종일·기간이면 endDate, 아니면 end의 날짜)
    if (ev.allDay) return ev.endDate && ev.endDate >= startDate(ev) ? ev.endDate : startDate(ev);
    const e = (ev.end || '').slice(0, 10);
    return e && e > startDate(ev) ? e : startDate(ev);
  }
  function spanDays(ev) { return dayDiff(startDate(ev), lastDate(ev)); }

  // 반복 규칙에 맞는 날인지
  function matches(ev, date, idx) {
    const r = ev.recur; const s = startDate(ev);
    if (!r) return date === s;
    if (date < s) return false;
    if (r.until && date > r.until) return false;
    const d = parse(date), s0 = parse(s);
    const iv = Math.max(1, r.interval || 1);
    switch (r.freq) {
      case 'daily': return dayDiff(s, date) % iv === 0;
      case 'weekly': {
        const days = r.days && r.days.length ? r.days : [s0.getDay()];
        if (!days.includes(d.getDay())) return false;
        // 주 간격: 시작 주(일요일 기준)부터 몇 주째인지
        const w0 = addDays(s0, -s0.getDay()), w = addDays(d, -d.getDay());
        return Math.round((w - w0) / (7 * 86400000)) % iv === 0;
      }
      case 'monthly': {
        const months = (d.getFullYear() - s0.getFullYear()) * 12 + d.getMonth() - s0.getMonth();
        if (months % iv) return false;
        if (r.nth && r.nth.length) {   // 예: 매월 첫째 주일 → [{n:1, d:0}] , 마지막 = n:-1
          return r.nth.some(x => x.d === d.getDay() && (x.n > 0 ? Math.ceil(d.getDate() / 7) === x.n
            : d.getDate() + 7 > new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate()));
        }
        return d.getDate() === s0.getDate();
      }
      case 'yearly': return d.getMonth() === s0.getMonth() && d.getDate() === s0.getDate() && (d.getFullYear() - s0.getFullYear()) % iv === 0;
      default: return date === s;
    }
  }

  // from~to(포함) 사이에 걸치는 일정 한 번 한 번을 펼침
  function expand(events, from, to) {
    const out = [];
    const F = parse(from), T = parse(to);
    for (const ev of events) {
      if (!ev || !ev.start) continue;
      const span = spanDays(ev);
      if (!ev.recur) {
        if (lastDate(ev) < from || startDate(ev) > to) continue;
        out.push(occ(ev, startDate(ev)));
        continue;
      }
      // 반복: 시작일이 (from - span) ~ to 인 날을 검사
      let count = 0;
      const begin = parse(startDate(ev));
      const scanFrom = addDays(F, -span) > begin ? addDays(F, -span) : begin;
      if (ev.recur.count) {   // 횟수 제한은 처음부터 세야 함
        for (let d = new Date(begin); d <= T; d = addDays(d, 1)) {
          const k = ymd(d);
          if (!matches(ev, k)) continue;
          count++; if (count > ev.recur.count) break;
          if (d >= scanFrom && !(ev.exdates || []).includes(k)) out.push(occ(ev, k));
        }
        continue;
      }
      for (let d = new Date(scanFrom); d <= T; d = addDays(d, 1)) {
        const k = ymd(d);
        if (matches(ev, k) && !(ev.exdates || []).includes(k)) out.push(occ(ev, k));
      }
    }
    return out.sort((a, b) => (a.allDay === b.allDay ? 0 : a.allDay ? -1 : 1) || a.start.localeCompare(b.start));
  }
  function occ(ev, date) {
    const ov = (ev.overrides || {})[date] || {};
    const base = Object.assign({}, ev, ov);
    const shift = dayDiff(startDate(ev), date);
    const st = ov.start || (ev.allDay ? date : `${date}${(ev.start || '').slice(10) || 'T09:00'}`);
    let en;
    if (ov.end) en = ov.end;
    else if (ev.allDay) en = null;
    else { const e0 = parse(ev.end) || addMin(parse(ev.start), 60); en = loc(addDays(e0, shift)); }
    const o = Object.assign(base, { occDate: date, start: st, end: en, key: ev.id + '@' + date, recurring: !!ev.recur, srcId: ev.id });
    if (ev.allDay) o.endDate = ov.endDate || (ev.endDate ? ymd(addDays(parse(ev.endDate), shift)) : date);
    return o;
  }
  // 특정 날에 보이는가 (기간 일정이 걸쳐 있는 날 포함)
  function onDay(o, date) {
    if (o.allDay) return o.start.slice(0, 10) <= date && (o.endDate || o.start.slice(0, 10)) >= date;
    return o.start.slice(0, 10) <= date && (o.end || o.start).slice(0, 10) >= date;
  }

  // ── 공휴일 ────────────────────────────────────────────
  // 음력 공휴일과 대체공휴일은 해마다 달라서 발표된 해만 넣음 (2026·2027 우주항공청 월력요항 기준)
  const LUNAR = {
    2026: [['2026-02-16', '설날 연휴'], ['2026-02-17', '설날'], ['2026-02-18', '설날 연휴'], ['2026-03-02', '대체공휴일(삼일절)'],
      ['2026-05-24', '부처님오신날'], ['2026-05-25', '대체공휴일(부처님오신날)'], ['2026-06-03', '전국동시지방선거'],
      ['2026-08-17', '대체공휴일(광복절)'], ['2026-09-24', '추석 연휴'], ['2026-09-25', '추석'], ['2026-09-26', '추석 연휴'], ['2026-10-05', '대체공휴일(개천절)']],
    2027: [['2027-02-06', '설날 연휴'], ['2027-02-07', '설날'], ['2027-02-08', '설날 연휴'], ['2027-02-09', '대체공휴일(설날)'],
      ['2027-05-03', '대체공휴일(노동절)'], ['2027-05-13', '부처님오신날'], ['2027-07-19', '대체공휴일(제헌절)'], ['2027-08-16', '대체공휴일(광복절)'],
      ['2027-09-14', '추석 연휴'], ['2027-09-15', '추석'], ['2027-09-16', '추석 연휴'], ['2027-10-04', '대체공휴일(개천절)'],
      ['2027-10-11', '대체공휴일(한글날)'], ['2027-12-27', '대체공휴일(성탄절)']]
  };
  function holidays(year) {
    const fixed = [['01-01', '신정'], ['03-01', '삼일절'], ['05-05', '어린이날'], ['06-06', '현충일'], ['08-15', '광복절'], ['10-03', '개천절'], ['10-09', '한글날'], ['12-25', '성탄절']];
    if (year >= 2026) fixed.push(['05-01', '노동절'], ['07-17', '제헌절']);
    return fixed.map(([md, name]) => ({ date: `${year}-${md}`, name })).concat((LUNAR[year] || []).map(([date, name]) => ({ date, name })))
      .sort((a, b) => a.date.localeCompare(b.date));
  }
  const hasLunar = year => !!LUNAR[year];

  // ── 교회력 ───────────────────────────────────────────
  function easter(y) {   // 그레고리력 부활절 (익명 계산법)
    const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3);
    const h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
    const month = Math.floor((h + l - 7 * m + 114) / 31), day = ((h + l - 7 * m + 114) % 31) + 1;
    return new Date(y, month - 1, day);
  }
  function nthSunday(y, m, n) { const d = new Date(y, m, 1); const first = addDays(d, (7 - d.getDay()) % 7); return addDays(first, 7 * (n - 1)); }
  function lastSunday(y, m) { const d = new Date(y, m + 1, 0); return addDays(d, -d.getDay()); }
  function churchYear(y) {
    const E = easter(y), days = [], periods = [];
    const add = (d, name) => days.push({ date: ymd(d), name });
    add(addDays(E, -46), '재의 수요일');
    add(addDays(E, -7), '종려주일');
    add(addDays(E, -3), '세족 목요일');
    add(addDays(E, -2), '성금요일');
    add(E, '부활주일');
    add(addDays(E, 49), '성령강림주일');
    add(nthSunday(y, 6, 1), '맥추감사주일');
    add(lastSunday(y, 9), '종교개혁주일');
    add(nthSunday(y, 10, 3), '추수감사주일');
    const xmas = new Date(y, 11, 25);
    const advent1 = addDays(xmas, -((xmas.getDay() || 7)) - 21);   // 성탄 전 넷째 주일
    ['대림절 첫째 주일', '대림절 둘째 주일', '대림절 셋째 주일', '대림절 넷째 주일'].forEach((n, i) => add(addDays(advent1, 7 * i), n));
    add(new Date(y, 11, 24), '성탄 전야');
    add(new Date(y, 11, 31), '송구영신예배');
    periods.push({ start: ymd(addDays(E, -46)), end: ymd(addDays(E, -1)), name: '사순절' });
    periods.push({ start: ymd(addDays(E, -7)), end: ymd(addDays(E, -1)), name: '고난주간' });
    periods.push({ start: ymd(advent1), end: ymd(new Date(y, 11, 24)), name: '대림절' });
    return { days, periods };
  }

  // ── 구글 캘린더 .ics 읽기 ─────────────────────────────
  function parseICS(text, calId) {
    const lines = text.replace(/\r\n[ \t]/g, '').replace(/\n[ \t]/g, '').split(/\r?\n/);
    const evs = []; let cur = null, inEv = false;
    const val = l => l.slice(l.indexOf(':') + 1);
    const params = l => l.slice(0, l.indexOf(':'));
    const unesc = s => s.replace(/\\n/gi, '\n').replace(/\\([,;\\])/g, '$1');
    function dt(l) {
      const v = val(l), p = params(l);
      const m = /^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})?(Z)?)?/.exec(v);
      if (!m) return null;
      if (!m[4] || /VALUE=DATE(?!-)/.test(p)) return { date: `${m[1]}-${m[2]}-${m[3]}`, allDay: true };
      let d;
      if (m[7]) d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]));
      else d = new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]);   // TZID 일정은 현지 시각으로 봄
      return { local: loc(d), allDay: false };
    }
    for (const l of lines) {
      if (l === 'BEGIN:VEVENT') { cur = { exdates: [] }; inEv = true; continue; }
      if (l === 'END:VEVENT') { if (cur) evs.push(cur); cur = null; inEv = false; continue; }
      if (!inEv || !cur) continue;
      const key = l.split(/[;:]/)[0];
      if (key === 'SUMMARY') cur.title = unesc(val(l));
      else if (key === 'LOCATION') cur.place = unesc(val(l));
      else if (key === 'DESCRIPTION') cur.memo = unesc(val(l)).slice(0, 300);
      else if (key === 'UID') cur.uid = val(l);
      else if (key === 'STATUS') cur.status = val(l);
      else if (key === 'DTSTART') cur.ds = dt(l);
      else if (key === 'DTEND') cur.de = dt(l);
      else if (key === 'RRULE') cur.rrule = val(l);
      else if (key === 'EXDATE') val(l).split(',').forEach(v => { const x = dt('X:' + v); if (x) cur.exdates.push(x.date || x.local.slice(0, 10)); });
      else if (key === 'RECURRENCE-ID') { const x = dt(l); cur.recId = x && (x.date || x.local.slice(0, 10)); }
    }
    const DAYS = { SU: 0, MO: 1, TU: 2, WE: 3, TH: 4, FR: 5, SA: 6 };
    const out = [], masters = {};
    for (const e of evs) {
      if (!e.ds || e.status === 'CANCELLED') continue;
      const ev = { id: `ext:${calId}:${e.uid || Math.random().toString(36).slice(2)}${e.recId ? ':' + e.recId : ''}`, title: e.title || '(제목 없음)', place: e.place || '', memo: e.memo || '',
        external: calId, exdates: e.exdates, category: '' };
      if (e.ds.allDay) {
        ev.allDay = true; ev.start = e.ds.date;
        const endEx = e.de && e.de.date ? e.de.date : null;    // DTEND는 다음 날(포함 안 함)
        ev.endDate = endEx ? ymd(addDays(parse(endEx), -1)) : e.ds.date;
        if (ev.endDate < ev.start) ev.endDate = ev.start;
      } else {
        ev.allDay = false; ev.start = e.ds.local;
        ev.end = e.de && e.de.local ? e.de.local : loc(addMin(parse(e.ds.local), 60));
      }
      if (e.rrule && !e.recId) {
        const r = Object.fromEntries(e.rrule.split(';').map(x => x.split('=')));
        const freq = { DAILY: 'daily', WEEKLY: 'weekly', MONTHLY: 'monthly', YEARLY: 'yearly' }[r.FREQ];
        if (freq) {
          ev.recur = { freq, interval: +r.INTERVAL || 1 };
          if (r.COUNT) ev.recur.count = +r.COUNT;
          if (r.UNTIL) { const u = dt('X:' + r.UNTIL); ev.recur.until = u ? (u.date || u.local.slice(0, 10)) : null; }
          if (r.BYDAY) {
            const parts = r.BYDAY.split(',').map(x => /^([+-]?\d)?(\w\w)$/.exec(x)).filter(Boolean);
            if (freq === 'weekly') ev.recur.days = parts.map(p => DAYS[p[2]]);
            else if (freq === 'monthly' && parts.some(p => p[1])) ev.recur.nth = parts.map(p => ({ n: +(p[1] || 1), d: DAYS[p[2]] }));
          }
        }
      }
      if (e.uid && !e.recId) masters[e.uid] = ev;
      out.push(Object.assign(ev, { _uid: e.uid, _recId: e.recId }));
    }
    // 반복 중 하루만 바뀐 일정은 원래 반복에서 그날을 빼 줌
    for (const ev of out) if (ev._recId && masters[ev._uid]) masters[ev._uid].exdates.push(ev._recId);
    return out.map(ev => { delete ev._uid; delete ev._recId; return ev; });
  }

  // 겹치는 시간 블록을 나란히 놓기 위한 칸 나누기
  function layoutDay(items) {
    const arr = items.map(o => ({ o, s: minutes(o.start), e: Math.max(minutes(o.start) + 15, o.end && o.end.slice(0, 10) === o.start.slice(0, 10) ? minutes(o.end) : 24 * 60) }))
      .sort((a, b) => a.s - b.s || b.e - a.e);
    const groups = []; let g = null, gEnd = -1;
    for (const it of arr) {
      if (!g || it.s >= gEnd) { g = []; groups.push(g); gEnd = it.e; } else gEnd = Math.max(gEnd, it.e);
      g.push(it);
    }
    for (const grp of groups) {
      const cols = [];
      for (const it of grp) {
        let c = cols.findIndex(end => end <= it.s);
        if (c < 0) { c = cols.length; cols.push(it.e); } else cols[c] = it.e;
        it.col = c;
      }
      for (const it of grp) it.cols = cols.length;
    }
    return arr;
  }
  // 한 주 안에서 여러 날에 걸친 막대를 줄(lane)에 배치
  function layoutBars(bars, weekStart) {
    const ws = ymd(weekStart), we = ymd(addDays(weekStart, 6));
    const rows = [];
    const items = bars.map(b => {
      const s = b.s < ws ? ws : b.s, e = b.e > we ? we : b.e;
      return { b, c0: dayDiff(ws, s), c1: dayDiff(ws, e), cutL: b.s < ws, cutR: b.e > we };
    }).sort((a, b) => a.c0 - b.c0 || (b.c1 - b.c0) - (a.c1 - a.c0));
    for (const it of items) {
      let r = rows.findIndex(end => end < it.c0);
      if (r < 0) { r = rows.length; rows.push(it.c1); } else rows[r] = it.c1;
      it.row = r;
    }
    return { items, rows: rows.length };
  }

  return { ymd, hm, loc, parse, addDays, addMin, dayDiff, minutes, startDate, lastDate, matches, expand, onDay, holidays, hasLunar, easter, churchYear, parseICS, layoutDay, layoutBars };
});

// Shepherd's Desk — 동기화 병합 (맥 앱·웹 공용)
// base = 마지막으로 맞춘 상태, mine = 이 기기에서 바꾼 상태, theirs = 서버(다른 기기)의 상태
// 항목 하나하나(메모·일정·성도 등, id 기준)와 설정 칸 하나하나를 따로 맞추므로, 서로 다른 것을 고쳤다면 둘 다 남는다.
// 같은 것을 양쪽에서 고쳤을 때만 이 기기(mine) 쪽을 남긴다.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.SDSync = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  function stable(v) {
    if (v === undefined) return 'u';
    if (v === null || typeof v !== 'object') return JSON.stringify(v);
    if (Array.isArray(v)) return '[' + v.map(stable).join(',') + ']';
    return '{' + Object.keys(v).sort().filter(k => v[k] !== undefined).map(k => JSON.stringify(k) + ':' + stable(v[k])).join(',') + '}';
  }
  const eq = (a, b) => stable(a) === stable(b);
  const isObj = v => v && typeof v === 'object' && !Array.isArray(v);
  const isIdList = v => Array.isArray(v) && v.length > 0 && v.every(x => isObj(x) && x.id != null);

  function merge3(b, m, t) {
    if (eq(m, t)) return m;
    if (eq(b, m)) return t;          // 이 기기는 안 바꿈 → 서버 것
    if (eq(b, t)) return m;          // 서버는 안 바꿈 → 이 기기 것
    // 양쪽 다 바뀜
    if ((isIdList(m) || isIdList(t) || isIdList(b)) && (Array.isArray(m) || m === undefined) && (Array.isArray(t) || t === undefined)) return mergeList(b || [], m || [], t || []);
    if (isObj(m) && isObj(t)) {
      const out = {}, bb = isObj(b) ? b : {};
      for (const k of new Set([...Object.keys(t), ...Object.keys(m), ...Object.keys(bb)])) {
        const r = merge3(bb[k], m[k], t[k]);
        if (r !== undefined) out[k] = r;
      }
      return out;
    }
    return m;                        // 숫자·글자 등은 이 기기 것
  }
  function mergeList(b, m, t) {
    const B = new Map(b.map(x => [x.id, x])), M = new Map(m.map(x => [x.id, x])), T = new Map(t.map(x => [x.id, x]));
    const pick = id => {
      const bi = B.get(id), mi = M.get(id), ti = T.get(id);
      if (mi && ti) return merge3(bi, mi, ti);
      if (mi && !ti) return bi && eq(bi, mi) ? undefined : mi;   // 서버에서 지움: 이 기기가 안 고쳤으면 지움
      if (!mi && ti) return bi && eq(bi, ti) ? undefined : ti;   // 이 기기에서 지움: 서버가 안 고쳤으면 지움
      return undefined;
    };
    const out = [], seen = new Set();
    // 이 기기에만 새로 생긴 것 먼저(새 메모가 위로), 그다음 서버 순서, 마지막으로 나머지
    for (const x of m) if (!B.has(x.id) && !T.has(x.id)) { const r = pick(x.id); if (r) out.push(r); seen.add(x.id); }
    for (const x of t) if (!seen.has(x.id)) { const r = pick(x.id); if (r) out.push(r); seen.add(x.id); }
    for (const x of m) if (!seen.has(x.id)) { const r = pick(x.id); if (r) out.push(r); seen.add(x.id); }
    return out;
  }
  function mergeStates(base, mine, theirs) {
    if (!theirs) return mine;
    if (!base) base = {};
    return merge3(base, mine, theirs);
  }
  return { mergeStates, merge3, eq, stable };
});

(function(){ var __mods = {}; function __req(n){ if (n.indexOf('calendar') >= 0) return window.Cal; var k = n.replace(/^.*[/]/, '').replace(/\.js$/, ''); return __mods[k]; }
__mods["lunar"] = (function(){ var module = { exports: {} }, exports = module.exports; var require = __req;
// 음력 → 양력 바꾸기 (한국천문연구원 기준 자료, 1900~2050년)
// 자료 출처: korean_lunar_calendar_js (MIT, Jinil Lee) — 필요한 부분만 옮김
(function (root, factory) { if (typeof module === 'object' && module.exports) module.exports = factory(); else root.Lunar = factory(); })(typeof self !== 'undefined' ? self : this, function () {
  const BASE = 1900, DATA = ["10cjjct","10a6jzi","10a9e8n","10cggul","1i1gm5i","10a9evp","10ckllh","10a6k4q","1i1jelp","10cj0il","10a6jzi","10cje57","1i1gll9","10a6lnp","10cjbmx","10a9efp","1i1gkmi","10cj1lm","10a9e1p","10cjg6z","1i1gkgr","10a6l3f","10cjb63","10a6kdl","1i1glp0","10cm185","10a6jli","10a9e1n","1i3t0zb","10a6jyv","10cgk7q","10a6lvu","1i1jfl1","10ckotl","10a9dbp","10a6jli","1i3uje6","10a6kvi","10ckwb1","10a6ljp","1i1gm6i","10cktca","10a9eg9","10a9d9p","1i3ulaz","10a6jj1","10a6kvh","10cj223","1i1gln9","10cjhw5","10a6lai","10a9efp","1i3up1x","10a9d5n","10a6jiz","10ckitz","1i1gkkr","10cjkij","10a6kd1","10a6kdm","1i3teqy","10a9eb9","10a6jzq","10cj7vy","1i1jeqf","10a6k2v","10cgaw6","10a9evp","1i3th2t","10a6k4q","10a9e3x","10cj9wd","1i1gkha","10a6l3i","10cj8el","10a6lnp","1i3tljt","10a6las","10a9eui","10cksii","1i1jejf","10a6jyz","10cj7vf","10a6l3f","1i3trfr","10a6kdh","10a6kes","10cm7hx","1i1gk3a","10a9e1n","10cj9vb","10a6jyv","1i1gksr","10cgax6","10a9f39","10cjjrt","1i1jdt9","10a6jli","10cjasu","10a6kvi","1i1gm1i","10cj8np","10a6loq","10a9ew5","1i3t1ed","10a6k4s","10cmaij","10a6jj1","1i1gld9","10cjbfv","10a6l5h","10a6lai","1i3ujwq","10a9efp","10cjmn1","10a6jzu","1i1jeqj","10cj9zr","10a6k2z","10a6l5h","1i3t8k5","10a6kdm","10a9ec5","10cj0s5","1i1gkhi","10cje5q","10a9e8n","10a6k2v","1i3qhly","10a9evn","10a6k6i","10cj4ve","1i1jejx","10cjstr","10a6jzi","10a6l3h","1i3utql","10a6lnp","10a6loy","10cjbo4","1i1jey2","10a9e25","10cj0ij","10a6jyz","1i3thsn","10a6l3f","10a6l9h","10ckpph","1i1gkwk","10a9eca","10ckiwm"].map(s => parseInt(s, 36));
  const data = y => DATA[y - BASE];
  const leapMonth = y => (data(y) >> 12) & 0xf;
  const yearDays = y => (data(y) >> 17) & 0x1ff;
  const monthDays = (y, m, leap) => {
    const d = data(y);
    const big = leap && leapMonth(y) === m ? ((d >> 16) & 1) : ((d >> (12 - m)) & 1);
    return big ? 30 : 29;
  };
  // 1900년 음력 1월 1일 = 1900년 양력 1월 31일
  const ORIGIN = Date.UTC(1900, 0, 31);
  function toSolar(y, m, d, leap) {
    if (y < BASE || y > BASE + DATA.length - 1 || m < 1 || m > 12) return null;
    let days = 0;
    for (let yy = BASE; yy < y; yy++) days += yearDays(yy);
    for (let mm = 1; mm < m; mm++) days += monthDays(y, mm, false);
    const lm = leapMonth(y);
    if (lm && lm < m) days += monthDays(y, lm, true);
    if (leap && lm === m) days += monthDays(y, m, false);
    const max = leap && lm === m ? monthDays(y, m, true) : monthDays(y, m, false);
    days += Math.min(d, max) - 1;   // 그 해에 30일이 없으면 29일로
    const t = new Date(ORIGIN + days * 86400000);
    return { y: t.getUTCFullYear(), m: t.getUTCMonth() + 1, d: t.getUTCDate() };
  }
  return { toSolar, leapMonth };
});

return module.exports; })();
__mods["care-defaults"] = (function(){ var module = { exports: {} }, exports = module.exports; var require = __req;
// 돌봄 기본 문구·상황별 말씀 — 사용자의 "돌봄 알림판(심방 보드)" 기본값을 그대로 옮김 (말씀: 개역개정, 사용자 제공)
(function (root, factory) { if (typeof module === 'object' && module.exports) module.exports = factory(); else root.CareDefaults = factory(); })(typeof self !== 'undefined' ? self : this, function () {
  return {
"templates": [
{
"id": "cb00",
"event": "새해",
"tag": "",
"text": "{호칭}, 새해 복 많이 받으세요. 새해에도 주님의 은혜가 가정 위에 날마다 새롭게 임하시길 기도합니다.\n- {서명}"
},
{
"id": "cb01",
"event": "새해",
"tag": "환우",
"text": "{호칭}, 새해 복 많이 받으세요. 새해에는 치료하시는 주님의 손길로 더 건강해지시길 간절히 기도합니다.\n- {서명}"
},
{
"id": "cb02",
"event": "새해",
"tag": "유족",
"text": "{호칭}, 새해를 맞아 문안드립니다. 그리움 속에서도 위로의 하나님께서 새 소망으로 채워 주시길 기도합니다.\n- {서명}"
},
{
"id": "cb03",
"event": "송구영신",
"tag": "",
"text": "{호칭}, 한 해 동안 함께 예배하고 섬겨 주셔서 감사합니다. 지나온 길을 인도하신 주님께서 새해의 걸음도 붙드시길 축복합니다.\n- {서명}"
},
{
"id": "cb04",
"event": "송구영신",
"tag": "환우",
"text": "{호칭}, 힘든 시간 속에서도 한 해를 믿음으로 걸어오셨습니다. 새해에는 회복과 평안이 넘치시길 기도합니다.\n- {서명}"
},
{
"id": "cb05",
"event": "설날",
"tag": "",
"text": "{호칭}, 새해 복 많이 받으세요. 올 한 해도 주님의 은혜와 평강이 가정 위에 늘 함께하시길 기도합니다.\n- {서명}"
},
{
"id": "cb06",
"event": "설날",
"tag": "환우",
"text": "{호칭}, 새해 복 많이 받으세요. 몸이 불편하신 가운데 맞는 명절이라 마음이 쓰입니다. 치료하시는 주님께서 붙드시고 새 힘 주시길 날마다 기도하겠습니다.\n- {서명}"
},
{
"id": "cb07",
"event": "설날",
"tag": "유족",
"text": "{호칭}, 사랑하는 가족을 먼저 보내고 맞는 명절이라 그리움이 더 크실 줄 압니다. 위로의 하나님께서 가정을 품어 주시고 소망 가운데 새해를 열어 주시길 기도합니다.\n- {서명}"
},
{
"id": "cb08",
"event": "설날",
"tag": "새가족",
"text": "{호칭}, {교회} 가족이 되어 함께 맞는 첫 명절이라 더욱 반갑고 감사합니다. 새해에도 주님 안에서 기쁨이 넘치시길 축복합니다.\n- {서명}"
},
{
"id": "cb09",
"event": "부활절",
"tag": "",
"text": "{호칭}, 부활의 기쁨을 함께 나눕니다. 다시 사신 주님의 생명과 소망이 가정 위에 넘치시길 축복합니다.\n- {서명}"
},
{
"id": "cb10",
"event": "어버이날",
"tag": "",
"text": "{호칭}, 어버이날을 맞아 감사와 존경의 마음을 전합니다. 믿음의 본을 보여 주셔서 감사합니다. 늘 건강하시고 평안하시길 기도합니다.\n- {서명}"
},
{
"id": "cb11",
"event": "맥추감사",
"tag": "",
"text": "{호칭}, 맥추감사주일을 맞아 한 해의 절반을 지켜 주신 하나님께 함께 감사드립니다. 남은 날들도 은혜로 채워지시길 축복합니다.\n- {서명}"
},
{
"id": "cb12",
"event": "추석",
"tag": "",
"text": "{호칭}, 풍성한 한가위 보내세요. 한 해의 열매를 거두게 하신 하나님께 감사하며, 가정마다 감사와 기쁨이 넘치시길 기도합니다.\n- {서명}"
},
{
"id": "cb13",
"event": "추석",
"tag": "환우",
"text": "{호칭}, 한가위를 맞아 문안드립니다. 몸이 불편하신 중에도 주님의 위로와 평안이 함께하시고, 속히 회복되시길 간절히 기도합니다.\n- {서명}"
},
{
"id": "cb14",
"event": "추석",
"tag": "유족",
"text": "{호칭}, 가족이 모이는 명절이라 빈자리가 더 크게 느껴지실 줄 압니다. 눈물을 닦아 주시는 주님의 위로가 가정에 가득하시길 기도합니다.\n- {서명}"
},
{
"id": "cb15",
"event": "추석",
"tag": "새가족",
"text": "{호칭}, 교회 가족으로 맞는 첫 한가위를 축하드립니다. 함께 예배하게 되어 감사하고, 주님 안에서 풍성한 명절 보내시길 축복합니다.\n- {서명}"
},
{
"id": "cb16",
"event": "추수감사",
"tag": "",
"text": "{호칭}, 추수감사주일을 맞아 한 해 동안 채우시고 지키신 하나님의 은혜를 함께 감사드립니다. 감사가 넘치는 가정 되시길 축복합니다.\n- {서명}"
},
{
"id": "cb17",
"event": "성탄",
"tag": "",
"text": "{호칭}, 메리 크리스마스! 우리를 위해 오신 아기 예수님의 사랑과 평강이 가정에 가득하시길 축복합니다.\n- {서명}"
},
{
"id": "cb18",
"event": "성탄",
"tag": "환우",
"text": "{호칭}, 성탄을 축하드립니다. 임마누엘 주님께서 아픈 자리에도 함께하셔서 위로와 회복을 주시길 기도합니다.\n- {서명}"
},
{
"id": "cb19",
"event": "수능 응원",
"tag": "",
"text": "{호칭}, 수능을 앞두고 응원의 마음을 전합니다. 그동안 애쓴 시간을 주님께서 아시니, 평안한 마음으로 실력을 다 펼치길 기도합니다.\n- {서명}"
},
{
"id": "cb20",
"event": "생일",
"tag": "",
"text": "{호칭}, 생일을 진심으로 축하드립니다. 지금까지 인도하신 하나님께서 새로운 한 해의 걸음도 선하게 이끄시길 축복합니다.\n- {서명}"
},
{
"id": "cb21",
"event": "생일",
"tag": "환우",
"text": "{호칭}, 생일을 축하드립니다. 생명의 주님께서 건강을 회복시켜 주시고 날마다 새 힘 주시길 기도합니다.\n- {서명}"
},
{
"id": "cb22",
"event": "결혼기념일",
"tag": "",
"text": "{호칭}, 결혼기념일을 축하드립니다. 두 분을 하나 되게 하신 주님께서 앞으로의 날들도 사랑과 기쁨으로 채우시길 축복합니다.\n- {서명}"
},
{
"id": "cb23",
"event": "새가족 환영",
"tag": "",
"text": "{호칭}, {교회}에 오신 것을 진심으로 환영합니다. 함께 예배하게 되어 기쁩니다. 궁금하신 것이나 필요한 것이 있으면 언제든 연락 주세요.\n- {서명}"
},
{
"id": "cb24",
"event": "위로",
"tag": "",
"text": "{호칭}, 어떻게 지내고 계신지 마음이 쓰여 연락드립니다. 위로의 하나님께서 가정을 붙드시길 기도하고 있습니다.\n- {서명}"
},
{
"id": "cb25",
"event": "문안",
"tag": "",
"text": "{호칭}, 회복은 잘 되고 계신지요. 치료하시는 주님께서 함께하시길 기도합니다. 필요한 것이 있으면 언제든 말씀해 주세요.\n- {서명}"
},
{
"id": "cb26",
"event": "개업 축하",
"tag": "",
"text": "{호칭}, 개업을 진심으로 축하드립니다. 일터 위에 주님의 복이 임하여 이웃을 섬기는 귀한 통로가 되길 기도합니다.\n- {서명}"
},
{
"id": "cb27",
"event": "이사 축하",
"tag": "",
"text": "{호칭}, 새 보금자리로 이사하심을 축하드립니다. 새 가정에 주님의 평강과 기쁨이 늘 머무르길 기도합니다.\n- {서명}"
},
{
"id": "cb28",
"event": "출산 축하",
"tag": "",
"text": "{호칭}, 귀한 생명의 탄생을 진심으로 축하드립니다. 아기가 주님의 사랑 안에서 건강하게 자라고, 산모님도 속히 회복되시길 기도합니다.\n- {서명}"
},
{
"id": "cb29",
"event": "생일",
"tag": "어르신",
"text": "{호칭}, 생신을 진심으로 축하드립니다. 오랜 세월 믿음의 길을 걸어오신 모습이 저희에게 큰 본이 됩니다. 늘 강건하시고 평안하시길 기도합니다.\n- {서명}"
},
{
"id": "cb30",
"event": "생일",
"tag": "고령 어르신",
"text": "{호칭}, 생신을 진심으로 축하드립니다. 긴 세월 지키시고 인도하신 하나님께 감사드립니다. 백발이 되기까지 품어 주시는 주님의 은혜 안에서 늘 평안하시길 기도합니다.\n- {서명}"
},
{
"id": "cb31",
"event": "어르신 안부",
"tag": "",
"text": "{호칭}, 요즘 건강은 어떠신지 안부 여쭙니다. 늘 기도로 교회를 섬겨 주셔서 감사합니다. 필요하신 것이 있으면 언제든 연락 주세요.\n- {서명}"
},
{
"id": "cb32",
"event": "어르신 안부",
"tag": "고령 어르신",
"text": "{호칭}, 평안하신지요. 늘 기도로 함께해 주셔서 감사합니다. 건강 잘 챙기시고, 조만간 찾아뵙겠습니다.\n- {서명}"
},
{
"id": "cb33",
"event": "설날",
"tag": "어르신",
"text": "{호칭}, 새해 복 많이 받으세요. 믿음의 어른으로 늘 기도해 주셔서 감사합니다. 올 한 해도 강건하시고 주님의 평강이 가득하시길 기도합니다.\n- {서명}"
},
{
"id": "cb34",
"event": "추석",
"tag": "어르신",
"text": "{호칭}, 풍성한 한가위 맞으세요. 늘 기도로 함께해 주셔서 감사합니다. 명절에도 건강 잘 챙기시고 평안하시길 기도합니다.\n- {서명}"
},
{
"id": "cb35",
"event": "오랜만의 안부",
"tag": "",
"text": "{호칭}, 오랜만에 안부 여쭙니다. 그동안 자주 연락드리지 못해 송구한 마음입니다. 늘 기억하며 기도하고 있습니다. 평안하신지요?\n- {서명}"
},
{
"id": "cb36",
"event": "오랜만의 안부",
"tag": "어르신",
"text": "{호칭}, 오랜만에 안부 여쭙니다. 자주 찾아뵙지 못해 송구합니다. 건강은 어떠신지요? 늘 기억하며 기도하고 있습니다.\n- {서명}"
},
{
"id": "cb37",
"event": "감사 인사",
"tag": "",
"text": "{호칭}, 오랜 세월 믿음의 자리를 지켜 주시고 기도로 교회를 섬겨 주셔서 깊이 감사드립니다. 늘 강건하시길 기도합니다.\n- {서명}"
},
{
"id": "nf1",
"event": "단톡방 안내",
"tag": "",
"text": "{호칭}, 새가족 단톡방에 초대해 드렸습니다. 교회 소식과 모임 안내를 이곳에서 나눠요. 편하게 인사 남겨 주세요.\n- {서명}"
},
{
"id": "nf-edu1",
"event": "새가족 교육 안내",
"tag": "",
"text": "{호칭}, 새가족 교육 4주 과정에 함께해 주셔서 감사합니다. 말씀과 교회 공동체를 알아가는 시간이 되기를 바랍니다.\n- {서명}"
},
{
"id": "nf-edu2",
"event": "새가족 교육 수료",
"tag": "",
"text": "{호칭}, 새가족 교육 4주 수료를 축하드립니다. 함께하신 걸음에 감사드립니다.\n- {서명}"
},
{
"id": "nf-fel1",
"event": "새사귐 안내",
"tag": "",
"text": "{호칭}, 새사귐 8주 과정에 함께해 주셔서 감사합니다. 서로 알아가며 믿음 안에서 교제하는 시간이 되기를 바랍니다.\n- {서명}"
},
{
"id": "nf-fel2",
"event": "새사귐 수료",
"tag": "",
"text": "{호칭}, 새사귐 8주 과정을 마치신 것을 축하드립니다. 앞으로도 공동체 안에서 함께 자라 가기를 기도합니다.\n- {서명}"
},
{
"id": "nf4",
"event": "소그룹 연결",
"tag": "",
"text": "{호칭}, {소그룹}에 함께하시게 된 것을 축하드립니다. 좋은 믿음의 가족들과 서로 돌보며 기쁨으로 신앙생활 하시길 기도합니다.\n- {서명}"
},
{
"id": "nf5",
"event": "새가족 안부",
"tag": "",
"name": "기본",
"text": "{호칭}, 교회 생활은 어떠신지요? 함께 예배드릴 수 있어 늘 감사합니다. 불편하신 점이나 궁금한 것이 있으면 언제든 말씀해 주세요.\n- {서명}"
},
{
"id": "s5-kcsat1",
"event": "자녀 수능 응원",
"tag": "",
"name": "기본",
"text": "{호칭}, 자녀분 수능이 이제 코앞이네요. 그동안 애쓴 시간이 헛되지 않도록, 시험 날 마음이 평안하고 아는 것을 다 쓰도록 함께 기도하겠습니다.\n- {서명}"
},
{
"id": "s5-kcsat2",
"event": "자녀 수능 응원",
"tag": "",
"name": "부모님 위로",
"text": "{호칭}, 수험생 자녀를 둔 부모님 마음이 가장 떨리실 것 같습니다. 자녀분도, {호칭}도 이번 주 잘 주무시고 건강하시길 기도합니다.\n- {서명}"
},
{
"id": "s5-kcsat3",
"event": "자녀 수능 응원",
"tag": "",
"name": "짧게",
"text": "{호칭}, 자녀분 수능 잘 치르도록 기도합니다. 힘내세요!\n- {서명}"
},
{
"id": "s5-after1",
"event": "수능 후 격려",
"tag": "",
"name": "수고했어요",
"text": "{호칭}, 자녀분 수능 치르느라 정말 수고 많았습니다. 결과와 상관없이 지금까지 걸어온 길이 귀합니다. 오늘은 푹 쉬게 해 주세요.\n- {서명}"
},
{
"id": "s5-after2",
"event": "수능 후 격려",
"tag": "",
"name": "아쉬울 때",
"text": "{호칭}, 마음 쓰이는 결과가 있더라도 자녀분의 길은 하나님 손에 있습니다. 실망보다 다음 걸음을 위해 함께 기도하겠습니다.\n- {서명}"
},
{
"id": "s5-pass1",
"event": "자녀 합격 축하",
"tag": "",
"name": "기본",
"text": "{호칭}, 자녀분 합격 소식 들었습니다. 정말 축하드립니다! 그동안 기도하며 기다리신 마음에 하나님께서 응답해 주셨네요.\n- {서명}"
},
{
"id": "s5-pass2",
"event": "자녀 합격 축하",
"tag": "",
"name": "짧게",
"text": "{호칭}, 자녀분 합격을 진심으로 축하드립니다. 새로운 출발을 위해 함께 기도하겠습니다.\n- {서명}"
},
{
"id": "s5-kin1",
"event": "자녀 입학 축하",
"tag": "",
"name": "기본",
"text": "{호칭}, 자녀분 입학을 축하드립니다. 새 학교, 새 친구들 가운데 잘 적응하고 좋은 만남이 이어지도록 기도하겠습니다.\n- {서명}"
},
{
"id": "s5-kin2",
"event": "자녀 입학 축하",
"tag": "",
"name": "유치원·초등",
"text": "{호칭}, 자녀분이 첫 등교를 하게 되었네요. 설렘과 걱정이 함께 있으실 텐데, 날마다 안전하고 즐거운 학교생활이 되길 기도합니다.\n- {서명}"
},
{
"id": "s5-kgrad1",
"event": "자녀 졸업 축하",
"tag": "",
"name": "기본",
"text": "{호칭}, 자녀분 졸업을 축하드립니다. 지금까지 지켜 주신 하나님께 감사드리며, 다음 걸음도 인도해 주시길 기도합니다.\n- {서명}"
},
{
"id": "s5-kgrad2",
"event": "자녀 졸업 축하",
"tag": "",
"name": "짧게",
"text": "{호칭}, 자녀분 졸업 정말 축하드립니다. 키우시느라 수고 많으셨습니다.\n- {서명}"
},
{
"id": "s5-kjob1",
"event": "자녀 취업 축하",
"tag": "",
"name": "기본",
"text": "{호칭}, 자녀분 취업 소식 축하드립니다! 첫 직장에서 좋은 동료들을 만나고, 맡은 일 가운데 인정받으며 믿음도 지켜 가길 기도합니다.\n- {서명}"
},
{
"id": "s5-kjob2",
"event": "자녀 취업 축하",
"tag": "",
"name": "짧게",
"text": "{호칭}, 자녀분 취업을 진심으로 축하드립니다. 그동안 기도하신 열매네요.\n- {서명}"
},
{
"id": "s5-kwed1",
"event": "자녀 결혼 축하",
"tag": "",
"name": "기본",
"text": "{호칭}, 자녀분 결혼을 진심으로 축하드립니다. 두 사람이 주님 안에서 믿음의 가정을 이루고, 서로 아끼며 살아가도록 기도하겠습니다.\n- {서명}"
},
{
"id": "s5-kwed2",
"event": "자녀 결혼 축하",
"tag": "",
"name": "준비 중",
"text": "{호칭}, 자녀분 혼례 준비로 바쁘시지요? 준비하는 과정도 기쁨이 되고, 양가가 평안 가운데 하나 되도록 기도합니다.\n- {서명}"
},
{
"id": "s5-gchild1",
"event": "손주 출생 축하",
"tag": "",
"name": "기본",
"text": "{호칭}, 손주가 태어났다는 기쁜 소식 들었습니다. 축하드립니다! 아기와 산모 모두 건강하고, 할머니·할아버지의 기도 안에서 자라 가길 기도합니다.\n- {서명}"
},
{
"id": "s5-gchild2",
"event": "손주 출생 축하",
"tag": "",
"name": "짧게",
"text": "{호칭}, 손주 보신 것을 축하드립니다. 집안에 웃음이 가득하시겠어요.\n- {서명}"
},
{
"id": "s5-karmy1",
"event": "자녀 군입대",
"tag": "",
"name": "기본",
"text": "{호칭}, 자녀분이 입대하게 되었네요. 보내는 마음이 많이 허전하실 것 같습니다. 복무하는 동안 몸도 마음도 건강하도록 함께 기도하겠습니다.\n- {서명}"
},
{
"id": "s5-karmy2",
"event": "자녀 군입대",
"tag": "",
"name": "훈련소",
"text": "{호칭}, 자녀분 훈련소 생활 잘하고 있지요? 무사히 마치고 좋은 자리에 배치되도록 기도합니다.\n- {서명}"
},
{
"id": "s5-kout1",
"event": "자녀 전역 축하",
"tag": "",
"name": "기본",
"text": "{호칭}, 자녀분 전역을 축하드립니다! 건강하게 돌아오게 하신 하나님께 감사드리며, 이제 새 출발도 인도해 주시길 기도합니다.\n- {서명}"
},
{
"id": "s5-job1",
"event": "취업 축하",
"tag": "",
"name": "기본",
"text": "{호칭}, 취업 소식 정말 축하드립니다! 기다리며 애쓰신 시간이 길었던 만큼 더 기쁘네요. 새 일터에서도 주님이 함께하시길 기도합니다.\n- {서명}"
},
{
"id": "s5-job2",
"event": "취업 축하",
"tag": "",
"name": "첫 출근",
"text": "{호칭}, 첫 출근을 앞두고 계시지요? 새로운 자리에서 좋은 사람들을 만나고 빨리 적응하시도록 기도하겠습니다.\n- {서명}"
},
{
"id": "s5-prom1",
"event": "승진 축하",
"tag": "",
"name": "기본",
"text": "{호칭}, 승진을 진심으로 축하드립니다. 그동안 성실하게 감당해 오신 결과네요. 더 큰 책임도 지혜롭게 감당하시도록 기도합니다.\n- {서명}"
},
{
"id": "s5-prom2",
"event": "승진 축하",
"tag": "",
"name": "짧게",
"text": "{호칭}, 승진 축하드립니다! 늘 성실하신 모습에 하나님께서 갚아 주셨네요.\n- {서명}"
},
{
"id": "s5-move1",
"event": "이직·새 출발",
"tag": "",
"name": "기본",
"text": "{호칭}, 새 직장에서 새 출발을 하신다고 들었습니다. 낯선 환경이지만 주님이 앞서 가시며 길을 열어 주시길 기도합니다.\n- {서명}"
},
{
"id": "s5-move2",
"event": "이직·새 출발",
"tag": "",
"name": "고민 중",
"text": "{호칭}, 진로를 두고 고민이 많으시지요? 서두르지 않고 하나님의 뜻을 분별하실 수 있도록 함께 기도하겠습니다.\n- {서명}"
},
{
"id": "s5-seek1",
"event": "구직 중 격려",
"tag": "",
"name": "기본",
"text": "{호칭}, 일자리를 찾는 시간이 길어져 마음이 무거우시지요. 혼자 견디지 마시고 필요한 것이 있으면 말씀해 주세요. 꼭 맞는 자리를 열어 주시도록 기도합니다.\n- {서명}"
},
{
"id": "s5-seek2",
"event": "구직 중 격려",
"tag": "",
"name": "면접 앞둠",
"text": "{호칭}, 면접을 앞두고 계시다고 들었습니다. 떨리는 마음 내려놓고, 준비한 것을 다 보여 드릴 수 있도록 기도하겠습니다.\n- {서명}"
},
{
"id": "s5-exam1",
"event": "시험 응원",
"tag": "",
"name": "기본",
"text": "{호칭}, 시험이 얼마 남지 않았네요. 준비한 만큼 충분히 실력을 발휘하시도록 기도합니다. 건강 잘 챙기세요.\n- {서명}"
},
{
"id": "s5-exam2",
"event": "시험 응원",
"tag": "",
"name": "자격증·고시",
"text": "{호칭}, 긴 시간 공부하시느라 지치셨지요. 끝까지 힘을 주시고, 좋은 결과로 수고를 갚아 주시길 기도합니다.\n- {서명}"
},
{
"id": "s5-biz1",
"event": "사업 격려",
"tag": "",
"name": "어려울 때",
"text": "{호칭}, 요즘 사업이 쉽지 않으시다고 들었습니다. 버티시는 하루하루가 얼마나 무거우실지요. 필요를 채우시는 하나님께서 길을 열어 주시도록 기도합니다.\n- {서명}"
},
{
"id": "s5-biz2",
"event": "사업 격려",
"tag": "",
"name": "새 계약·확장",
"text": "{호칭}, 사업에 좋은 소식이 있다고 들었습니다. 축하드립니다! 지혜와 정직함으로 잘 감당하시도록 기도하겠습니다.\n- {서명}"
},
{
"id": "s5-retire1",
"event": "퇴직 감사",
"tag": "",
"name": "기본",
"text": "{호칭}, 오랜 직장 생활을 마치셨다고 들었습니다. 그동안 정말 수고 많으셨습니다. 이제 쉼과 새로운 날들 가운데 주님의 은혜가 넘치길 기도합니다.\n- {서명}"
},
{
"id": "s5-retire2",
"event": "퇴직 감사",
"tag": "",
"name": "짧게",
"text": "{호칭}, 퇴직을 맞으셨네요. 긴 세월 수고하신 것에 감사드립니다. 건강하게 새 계절을 누리세요.\n- {서명}"
},
{
"id": "s5-op1",
"event": "수술 후 회복",
"tag": "",
"name": "기본",
"text": "{호칭}, 수술은 잘 끝났다고 들었습니다. 감사합니다. 회복하시는 동안 통증이 덜하고 빠르게 기력을 되찾으시도록 기도하겠습니다.\n- {서명}"
},
{
"id": "s5-op2",
"event": "수술 후 회복",
"tag": "",
"name": "가족께",
"text": "{호칭}, 가족분 수술이 잘 마쳐졌다니 다행입니다. 곁에서 간호하시는 {호칭}도 지치지 않도록 함께 기도합니다.\n- {서명}"
},
{
"id": "s5-ill1",
"event": "투병 격려",
"tag": "",
"name": "기본",
"text": "{호칭}, 치료 받으시느라 많이 힘드시지요. 오늘 하루도 견딜 힘을 주시고, 몸과 마음을 만져 주시길 이름을 부르며 기도하고 있습니다.\n- {서명}"
},
{
"id": "s5-ill2",
"event": "투병 격려",
"tag": "",
"name": "항암·장기 치료",
"text": "{호칭}, 긴 치료 과정을 묵묵히 견디고 계신 모습에 마음이 뭉클합니다. 혼자가 아니세요. 교회가 함께 기도하고 있습니다.\n- {서명}"
},
{
"id": "s5-test1",
"event": "검사 결과 기다림",
"tag": "",
"name": "기본",
"text": "{호칭}, 검사 결과를 기다리는 시간이 길게 느껴지시지요. 염려를 주님께 맡기시고, 좋은 소식이 있도록 함께 기도하겠습니다.\n- {서명}"
},
{
"id": "s5-heal1",
"event": "회복 감사",
"tag": "",
"name": "기본",
"text": "{호칭}, 건강을 많이 회복하셨다니 정말 감사합니다. 다시 함께 예배드릴 날을 기쁘게 기다리겠습니다.\n- {서명}"
},
{
"id": "s5-heal2",
"event": "회복 감사",
"tag": "",
"name": "짧게",
"text": "{호칭}, 회복되셨다는 소식에 감사드립니다. 무리하지 마시고 건강 잘 챙기세요.\n- {서명}"
},
{
"id": "nf5-first",
"event": "첫 주 인사",
"tag": "",
"name": "기본",
"text": "{호칭}, 지난 주일 함께 예배드릴 수 있어 참 반가웠습니다. 처음이라 낯선 것이 많으셨을 텐데, 편하게 오실 수 있도록 곁에서 돕겠습니다.\n- {서명}"
},
{
"id": "s5-nf1b",
"event": "첫 주 인사",
"tag": "",
"name": "짧게",
"text": "{호칭}, 우리 교회에 오신 것을 다시 한번 환영합니다. 이번 주도 평안하세요.\n- {서명}"
},
{
"id": "nf5-thanks",
"event": "2주 안부",
"tag": "",
"name": "예배 감사",
"text": "{호칭}, 이번 주일도 함께 예배드려 주셔서 감사합니다. 말씀 가운데 받으신 은혜가 한 주 내내 힘이 되기를 기도합니다.\n- {서명}"
},
{
"id": "s5-nf2b",
"event": "2주 안부",
"tag": "",
"name": "적응 묻기",
"text": "{호칭}, 교회에 오신 지 두 주가 되었네요. 예배 시간이나 주차 등 불편하신 점은 없으신지요? 편하게 말씀해 주세요.\n- {서명}"
},
{
"id": "nf5-month",
"event": "한 달 안부",
"tag": "",
"name": "기본",
"text": "{호칭}, 교회에 오신 지 한 달쯤 되었네요. 그동안 어떻게 지내셨는지 궁금합니다. 함께해 주셔서 늘 감사합니다.\n- {서명}"
},
{
"id": "nf5-adapt",
"event": "한 달 안부",
"tag": "",
"name": "적응 확인",
"text": "{호칭}, 교회 생활에 조금은 익숙해지셨는지요? 주차, 예배 시간, 모임 등 불편하신 점이 있으면 편하게 알려 주세요.\n- {서명}"
},
{
"id": "s5-nf4a",
"event": "정착 확인",
"tag": "",
"name": "기본",
"text": "{호칭}, 함께한 지 석 달이 되었네요. 이제 우리 교회 가족으로 함께 걸어가 주셔서 감사합니다. 섬기고 싶은 자리나 궁금한 것이 있으면 언제든 말씀해 주세요.\n- {서명}"
},
{
"id": "s5-nf4b",
"event": "정착 확인",
"tag": "",
"name": "사역 안내",
"text": "{호칭}, 교회 생활이 자리를 잡아 가시는 것 같아 기쁩니다. 함께 섬길 수 있는 사역팀도 소개해 드릴 수 있으니 편하실 때 이야기 나눠요.\n- {서명}"
},
{
"id": "nf5-absent",
"event": "새가족 결석 안부",
"tag": "",
"name": "기본",
"text": "{호칭}, 지난 주일에 뵙지 못해 안부가 궁금했습니다. 별일 없으시지요? 주일에 다시 반갑게 뵙기를 기다리겠습니다.\n- {서명}"
},
{
"id": "s5-nf5b",
"event": "새가족 결석 안부",
"tag": "",
"name": "오래 못 뵐 때",
"text": "{호칭}, 한동안 뵙지 못해 마음이 쓰였습니다. 바쁘시거나 어려운 일이 있으셨다면 기도로 함께하고 싶어요. 편하실 때 연락 주세요.\n- {서명}"
},
{
"id": "nf5-pray",
"event": "기도제목 묻기",
"tag": "",
"name": "기본",
"text": "{호칭}, 요즘 마음에 두고 계신 기도제목이 있으시면 나눠 주세요. 저도 이름을 부르며 함께 기도하겠습니다.\n- {서명}"
},
{
"id": "nf5-group",
"event": "사랑방 권유",
"tag": "",
"name": "기본",
"text": "{호칭}, 가까운 분들과 함께 말씀을 나누는 사랑방 모임이 있습니다. 부담 없이 한번 와 보시면 좋겠어요. 원하시면 연결해 드리겠습니다.\n- {서명}"
},
{
"id": "nf5-family",
"event": "새가족 가정 안부",
"tag": "",
"name": "기본",
"text": "{호칭}, 가정에 평안이 가득하시길 바랍니다. 가족분들과 함께 기도할 일이 있으면 언제든 말씀해 주세요.\n- {서명}"
},
{
"id": "s5-nf8b",
"event": "새가족 가정 안부",
"tag": "",
"name": "자녀 있는 가정",
"text": "{호칭}, 자녀분들도 교회에 잘 적응하고 있나요? 교회학교 안내가 필요하시면 담당 선생님과 연결해 드리겠습니다.\n- {서명}"
},
{
"id": "nf5-short",
"event": "새가족 안부",
"tag": "",
"name": "짧게",
"text": "{호칭}, 잘 지내시지요? 주일에 반갑게 뵙겠습니다. 늘 평안하세요.\n- {서명}"
},
{
"id": "s5-fel1",
"event": "새사귐 안내",
"tag": "",
"name": "매주 알림",
"text": "{호칭}, 이번 주 새사귐 모임에서 뵙기를 기다립니다. 8주 동안 함께 걸으며 서로 알아가는 시간이 기쁨이 되길 바랍니다.\n- {서명}"
},
{
"id": "s5-fel2",
"event": "새사귐 중간 격려",
"tag": "",
"name": "기본",
"text": "{호칭}, 새사귐 8주 과정의 절반을 함께 걸어오셨네요. 바쁘신 중에도 함께해 주셔서 감사합니다. 남은 시간도 기쁨으로 함께해요.\n- {서명}"
},
{
"id": "s5-fel3",
"event": "새사귐 중간 격려",
"tag": "",
"name": "결석 후",
"text": "{호칭}, 지난 새사귐 모임에서 뵙지 못해 아쉬웠습니다. 이번 주에는 꼭 함께하실 수 있기를 기다리겠습니다.\n- {서명}"
},
{
"id": "yb2",
"event": "생일",
"tag": "",
"name": "짧게",
"text": "{호칭}, 생일 축하드립니다! 오늘 하루 주님 안에서 기쁨이 가득하시길 기도합니다.\n- {서명}"
},
{
"id": "yb3",
"event": "생일",
"tag": "",
"name": "정성껏",
"text": "{호칭}, 귀한 생일을 맞으심을 진심으로 축하드립니다. 지난 한 해 지켜 주신 하나님께 감사드리며, 새 한 해도 건강과 평안 가운데 늘 주님의 은혜를 누리시길 기도합니다.\n- {서명}"
},
{
"id": "yb5",
"event": "생일",
"tag": "새가족",
"name": "새가족",
"text": "{호칭}, 생일을 축하드립니다! {교회}에서 처음 맞으시는 생일이라 더 반갑고 기쁩니다. 늘 주님의 사랑 안에서 행복하시길 기도합니다.\n- {서명}"
},
{
"id": "yw2",
"event": "결혼기념일",
"tag": "",
"name": "짧게",
"text": "{호칭} 가정의 결혼기념일을 축하드립니다! 서로 사랑하며 주님 안에서 늘 행복하시길 기도합니다.\n- {서명}"
},
{
"id": "yw3",
"event": "결혼 축하",
"tag": "",
"name": "",
"text": "{호칭}, 결혼을 진심으로 축하드립니다! 하나님께서 두 분을 하나 되게 하셨으니, 서로 사랑하고 섬기며 믿음의 가정을 아름답게 세워 가시길 기도합니다.\n- {서명}"
},
{
"id": "ye2",
"event": "어르신 안부",
"tag": "",
"name": "날씨",
"text": "{호칭}, 날씨가 많이 바뀌었는데 건강은 괜찮으신지요? 무리하지 마시고 따뜻하게 지내세요. 늘 기도하겠습니다.\n- {서명}"
},
{
"id": "yn2",
"event": "새가족 환영",
"tag": "",
"name": "짧게",
"text": "{호칭}, {교회}에 오신 것을 환영합니다! 함께 예배할 수 있어 기쁩니다. 언제든 편하게 연락 주세요.\n- {서명}"
},
{
"id": "yc1",
"event": "조문",
"tag": "",
"name": "",
"text": "{호칭}, 갑작스러운 소식에 깊은 위로의 마음을 전합니다. 슬픔 가운데 계신 가정에 주님의 위로와 평강이 함께하시길 기도합니다. 필요한 일이 있으시면 언제든 말씀해 주세요.\n- {서명}"
},
{
"id": "yc2",
"event": "위로",
"tag": "",
"name": "장례 후",
"text": "{호칭}, 장례를 치르시느라 몸과 마음이 많이 지치셨지요. 슬픔이 한꺼번에 사라지지는 않겠지만, 주님께서 하루하루 위로해 주시길 기도합니다. 이야기 나누고 싶으실 때 연락 주세요.\n- {서명}"
},
{
"id": "yh2",
"event": "문안",
"tag": "",
"name": "짧게",
"text": "{호칭}, 몸은 좀 어떠신지요? 빠른 회복을 위해 기도하고 있습니다.\n- {서명}"
},
{
"id": "yh3",
"event": "수술 앞둔 기도",
"tag": "",
"name": "",
"text": "{호칭}, 수술을 앞두고 마음이 많이 쓰이시지요. 의료진의 손길 위에 주님께서 함께하셔서 잘 마치고 속히 회복되도록 기도하겠습니다.\n- {서명}"
},
{
"id": "yh4",
"event": "퇴원 축하",
"tag": "",
"name": "",
"text": "{호칭}, 퇴원을 진심으로 축하드립니다! 그동안 얼마나 힘드셨을지요. 회복의 시간 동안 무리하지 마시고, 주님의 평안 가운데 온전히 강건해지시길 기도합니다.\n- {서명}"
},
{
"id": "ys1",
"event": "입학·졸업 축하",
"tag": "",
"name": "",
"text": "{호칭}, 입학(졸업)을 진심으로 축하합니다! 새로운 걸음 위에 주님의 지혜와 인도하심이 늘 함께하길 기도합니다.\n- {서명}"
},
{
"id": "ys2",
"event": "취업·승진 축하",
"tag": "",
"name": "",
"text": "{호칭}, 기쁜 소식 축하드립니다! 그동안의 수고가 열매 맺었네요. 새 자리에서도 주님의 영광을 드러내는 귀한 일꾼 되시길 기도합니다.\n- {서명}"
},
{
"id": "ys3",
"event": "군입대 격려",
"tag": "",
"name": "",
"text": "{이름}, 입대를 앞두고 마음이 많이 쓰이지? 어디에 있든 주님께서 지켜 주실 거야. 건강하게 잘 다녀오길 교구 식구들과 함께 기도할게.\n- {서명}"
},
{
"id": "ys4",
"event": "전역 축하",
"tag": "",
"name": "",
"text": "{이름}, 전역을 진심으로 축하해! 건강하게 잘 마치고 돌아와 줘서 고마워. 이제 새로 시작하는 걸음도 주님께서 인도해 주시길 기도할게.\n- {서명}"
},
{
"id": "ys5",
"event": "임직 축하",
"tag": "",
"name": "",
"text": "{호칭}, 귀한 직분을 받으심을 진심으로 축하드립니다. 교회와 성도를 섬기는 자리에 주님께서 지혜와 힘을 더해 주시길 기도합니다.\n- {서명}"
},
{
"id": "ys6",
"event": "세례 축하",
"tag": "",
"name": "",
"text": "{호칭}, 세례를 진심으로 축하드립니다! 주님의 자녀로 고백하신 오늘을 오래 기억하시고, 날마다 그 은혜 안에서 자라 가시길 기도합니다.\n- {서명}"
},
{
"id": "ys7",
"event": "은퇴 축하",
"tag": "",
"name": "",
"text": "{호칭}, 은퇴를 맞으심을 축하드립니다. 오랜 세월 교회를 섬겨 오신 수고에 깊이 감사드립니다. 앞으로의 시간도 주님 안에서 평안하고 복되시길 기도합니다.\n- {서명}"
},
{
"id": "ya1",
"event": "결석 안부",
"tag": "",
"name": "",
"text": "{호칭}, 요즘 주일에 뵙지 못해 안부가 궁금했습니다. 별일 없으신지요? 혹시 어려운 일이 있으시면 편하게 말씀해 주세요. 늘 기도하고 있습니다.\n- {서명}"
},
{
"id": "ya2",
"event": "어려움 격려",
"tag": "",
"name": "",
"text": "{호칭}, 요즘 많이 힘드시지요. 혼자 감당하지 않으셔도 됩니다. 주님께서 함께하시고, 저희도 곁에서 기도하겠습니다.\n- {서명}"
},
{
"id": "ya3",
"event": "기도 약속",
"tag": "",
"name": "",
"text": "{호칭}, 나눠 주신 기도제목 마음에 품고 함께 기도하겠습니다. 주님의 선하신 손길이 머물기를 바랍니다.\n- {서명}"
},
{
"id": "ya4",
"event": "심방 약속",
"tag": "",
"name": "",
"text": "{호칭}, 안녕하세요. 이번에 가정으로 찾아뵙고 함께 예배드리고 싶습니다. 편하신 날짜와 시간을 알려 주시면 맞추겠습니다.\n- {서명}"
},
{
"id": "ya5",
"event": "심방 약속",
"tag": "",
"name": "확인",
"text": "{호칭}, 내일 약속드린 심방 시간 다시 안내드립니다. 뵙고 함께 기도할 시간을 기대합니다.\n- {서명}"
},
{
"id": "ya6",
"event": "감사 인사",
"tag": "",
"name": "심방 후",
"text": "{호칭}, 오늘 귀한 시간 내어 맞아 주셔서 감사했습니다. 나눈 기도제목 함께 붙들고 기도하겠습니다.\n- {서명}"
},
{
"id": "ya7",
"event": "계절 안부",
"tag": "",
"name": "무더위",
"text": "{호칭}, 무더위에 건강 잘 챙기고 계신지요? 물 자주 드시고 무리하지 마세요. 늘 평안하시길 기도합니다.\n- {서명}"
},
{
"id": "ya8",
"event": "계절 안부",
"tag": "",
"name": "한파",
"text": "{호칭}, 갑자기 날씨가 많이 추워졌습니다. 감기 조심하시고 따뜻하게 지내세요. 늘 기도하겠습니다.\n- {서명}"
},
{
"id": "ya9",
"event": "사랑방 모임 안내",
"tag": "",
"name": "",
"text": "{호칭}, 이번 주 {소그룹} 모임 안내드립니다. 함께 말씀 나누고 기도하는 시간에 꼭 뵙길 기대합니다.\n- {서명}"
},
{
"id": "ya10",
"event": "특별새벽기도 초대",
"tag": "",
"name": "",
"text": "{호칭}, 이번 특별새벽기도회에 함께해 주시길 초대합니다. 새벽을 깨워 주님 앞에 나아가는 은혜를 함께 누려요.\n- {서명}"
},
{
"id": "ya11",
"event": "오랜만의 안부",
"tag": "",
"name": "짧게",
"text": "{호칭}, 오랜만에 안부 여쭙니다. 잘 지내고 계신지요? 늘 평안하시길 기도합니다.\n- {서명}"
}
],
"verses": [
{"id":"x14-edu","sit":"새가족 교육 안내","tag":"","ref":"시편 119:105","text":"주의 말씀은 내 발에 등이요 내 길에 빛이니이다"},
{"id":"x14-fel","sit":"새사귐 안내","tag":"","ref":"시편 119:105","text":"주의 말씀은 내 발에 등이요 내 길에 빛이니이다"},
{"id":"x15-edu","sit":"새가족 교육 안내","tag":"","ref":"사도행전 17:11","text":"베뢰아 사람은 데살로니가에 있는 사람보다 더 신사적이어서 간절한 마음으로 말씀을 받고 이것이 그러한가 하여 날마다 성경을 상고하므로"},
{"id":"x15-fel","sit":"새사귐 안내","tag":"","ref":"사도행전 17:11","text":"베뢰아 사람은 데살로니가에 있는 사람보다 더 신사적이어서 간절한 마음으로 말씀을 받고 이것이 그러한가 하여 날마다 성경을 상고하므로"},
{"id":"x16-edu","sit":"새가족 교육 안내","tag":"","ref":"요한복음 8:31,32","text":"그러므로 예수께서 자기를 믿은 유대인들에게 이르시되 너희가 내 말에 거하면 참 내 제자가 되고 진리를 알지니 진리가 너희를 자유케 하리라"},
{"id":"x16-fel","sit":"새사귐 안내","tag":"","ref":"요한복음 8:31,32","text":"그러므로 예수께서 자기를 믿은 유대인들에게 이르시되 너희가 내 말에 거하면 참 내 제자가 되고 진리를 알지니 진리가 너희를 자유케 하리라"},
{"id":"x17-edu","sit":"새가족 교육 수료","tag":"","ref":"빌립보서 3:13,14","text":"형제들아 나는 아직 내가 잡은 줄로 여기지 아니하고 오직 한 일 즉 뒤에 있는 것은 잊어버리고 앞에 있는 것을 잡으려고 푯대를 향하여 그리스도 예수 안에서 하나님이 위에서 부르신 부름의 상을 위하여 좇아가노라"},
{"id":"x17-fel","sit":"새사귐 수료","tag":"","ref":"빌립보서 3:13,14","text":"형제들아 나는 아직 내가 잡은 줄로 여기지 아니하고 오직 한 일 즉 뒤에 있는 것은 잊어버리고 앞에 있는 것을 잡으려고 푯대를 향하여 그리스도 예수 안에서 하나님이 위에서 부르신 부름의 상을 위하여 좇아가노라"},
{"id":"x18-edu","sit":"새가족 교육 수료","tag":"","ref":"시편 1:2,3","text":"오직 여호와의 율법을 즐거워하여 그 율법을 주야로 묵상하는 자로다 저는 시냇가에 심은 나무가 시절을 좇아 과실을 맺으며 그 잎사귀가 마르지 아니함같으니 그 행사가 다 형통하리로다"},
{"id":"x18-fel","sit":"새사귐 수료","tag":"","ref":"시편 1:2,3","text":"오직 여호와의 율법을 즐거워하여 그 율법을 주야로 묵상하는 자로다 저는 시냇가에 심은 나무가 시절을 좇아 과실을 맺으며 그 잎사귀가 마르지 아니함같으니 그 행사가 다 형통하리로다"},
{"id":"x19-edu","sit":"새가족 교육 수료","tag":"","ref":"골로새서 1:10","text":"주께 합당히 행하여 범사에 기쁘시게 하고 모든 선한 일에 열매를 맺게 하시며 하나님을 아는 것에 자라게 하시고"},
{"id":"x19-fel","sit":"새사귐 수료","tag":"","ref":"골로새서 1:10","text":"주께 합당히 행하여 범사에 기쁘시게 하고 모든 선한 일에 열매를 맺게 하시며 하나님을 아는 것에 자라게 하시고"},
{
"id": "cv00",
"sit": "기본",
"tag": "",
"ref": "민수기 6:24-26",
"text": "여호와는 네게 복을 주시고 너를 지키시기를 원하며 여호와는 그의 얼굴을 네게 비추사 은혜 베푸시기를 원하며 여호와는 그 얼굴을 네게로 향하여 드사 평강 주시기를 원하노라"
},
{
"id": "cv01",
"sit": "기본",
"tag": "환우",
"ref": "이사야 40:31",
"text": "오직 여호와를 앙망하는 자는 새 힘을 얻으리니 독수리가 날개치며 올라감 같을 것이요 달음박질하여도 곤비하지 아니하겠고 걸어가도 피곤하지 아니하리로다"
},
{
"id": "cv02",
"sit": "기본",
"tag": "유족",
"ref": "요한계시록 21:4",
"text": "모든 눈물을 그 눈에서 닦아 주시니 다시는 사망이 없고 애통하는 것이나 곡하는 것이나 아픈 것이 다시 있지 아니하리니 처음 것들이 다 지나갔음이러라"
},
{
"id": "cv03",
"sit": "기본",
"tag": "새가족",
"ref": "로마서 15:7",
"text": "그러므로 그리스도께서 우리를 받아 하나님의 영광을 위하심과 같이 너희도 서로 받으라"
},
{
"id": "cv04",
"sit": "새해",
"tag": "",
"ref": "이사야 43:19",
"text": "보라 내가 새 일을 행하리니 이제 나타낼 것이라 너희가 그것을 알지 못하겠느냐 반드시 내가 광야에 길을 사막에 강을 내리니"
},
{
"id": "cv05",
"sit": "새해",
"tag": "",
"ref": "예레미야애가 3:22-23",
"text": "여호와의 인자와 긍휼이 무궁하시므로 우리가 진멸되지 아니함이니이다 이것들이 아침마다 새로우니 주의 성실하심이 크시도소이다"
},
{
"id": "cv06",
"sit": "새해",
"tag": "환우",
"ref": "이사야 40:31",
"text": "오직 여호와를 앙망하는 자는 새 힘을 얻으리니 독수리가 날개치며 올라감 같을 것이요 달음박질하여도 곤비하지 아니하겠고 걸어가도 피곤하지 아니하리로다"
},
{
"id": "cv07",
"sit": "송구영신",
"tag": "",
"ref": "사무엘상 7:12",
"text": "사무엘이 돌을 취하여 미스바와 센 사이에 세워 이르되 여호와께서 여기까지 우리를 도우셨다 하고 그 이름을 에벤에셀이라 하니라"
},
{
"id": "cv08",
"sit": "송구영신",
"tag": "",
"ref": "빌립보서 3:13-14",
"text": "형제들아 나는 아직 내가 잡은 줄로 여기지 아니하고 오직 한 일 즉 뒤에 있는 것은 잊어버리고 앞에 있는 것을 잡으려고 푯대를 향하여 그리스도 예수 안에서 하나님이 위에서 부르신 부름의 상을 위하여 달려가노라"
},
{
"id": "cv09",
"sit": "설날",
"tag": "",
"ref": "시편 65:11",
"text": "주의 은택으로 한 해를 관 씌우시니 주의 길에는 기름 방울이 떨어지며"
},
{
"id": "cv10",
"sit": "설날",
"tag": "",
"ref": "민수기 6:24-26",
"text": "여호와는 네게 복을 주시고 너를 지키시기를 원하며 여호와는 그의 얼굴을 네게 비추사 은혜 베푸시기를 원하며 여호와는 그 얼굴을 네게로 향하여 드사 평강 주시기를 원하노라"
},
{
"id": "cv11",
"sit": "설날",
"tag": "유족",
"ref": "고린도후서 1:4",
"text": "우리의 모든 환난 중에서 우리를 위로하사 우리로 하여금 하나님께 받는 위로로써 모든 환난 중에 있는 자들을 능히 위로하게 하시는 이시로다"
},
{
"id": "cv12",
"sit": "부활절",
"tag": "",
"ref": "요한복음 11:25",
"text": "예수께서 이르시되 나는 부활이요 생명이니 나를 믿는 자는 죽어도 살겠고"
},
{
"id": "cv13",
"sit": "부활절",
"tag": "",
"ref": "고린도전서 15:20",
"text": "그러나 이제 그리스도께서 죽은 자 가운데서 다시 살아나사 잠자는 자들의 첫 열매가 되셨도다"
},
{
"id": "cv14",
"sit": "어버이날",
"tag": "",
"ref": "에베소서 6:2-3",
"text": "네 아버지와 어머니를 공경하라 이것은 약속이 있는 첫 계명이니 이로써 네가 잘되고 땅에서 장수하리라"
},
{
"id": "cv15",
"sit": "맥추감사",
"tag": "",
"ref": "시편 103:2",
"text": "내 영혼아 여호와를 송축하며 그의 모든 은택을 잊지 말지어다"
},
{
"id": "cv16",
"sit": "맥추감사",
"tag": "",
"ref": "데살로니가전서 5:16-18",
"text": "항상 기뻐하라 쉬지 말고 기도하라 범사에 감사하라 이것이 그리스도 예수 안에서 너희를 향하신 하나님의 뜻이니라"
},
{
"id": "cv17",
"sit": "추석",
"tag": "",
"ref": "시편 126:5-6",
"text": "눈물을 흘리며 씨를 뿌리는 자는 기쁨으로 거두리로다 울며 씨를 뿌리러 나가는 자는 반드시 기쁨으로 그 곡식 단을 가지고 돌아오리로다"
},
{
"id": "cv18",
"sit": "추석",
"tag": "",
"ref": "시편 65:11",
"text": "주의 은택으로 한 해를 관 씌우시니 주의 길에는 기름 방울이 떨어지며"
},
{
"id": "cv19",
"sit": "추석",
"tag": "유족",
"ref": "마태복음 5:4",
"text": "애통하는 자는 복이 있나니 그들이 위로를 받을 것임이요"
},
{
"id": "cv20",
"sit": "추수감사",
"tag": "",
"ref": "시편 100:4",
"text": "감사함으로 그의 문에 들어가며 찬송함으로 그의 궁정에 들어가서 그에게 감사하며 그의 이름을 송축할지어다"
},
{
"id": "cv21",
"sit": "추수감사",
"tag": "",
"ref": "데살로니가전서 5:16-18",
"text": "항상 기뻐하라 쉬지 말고 기도하라 범사에 감사하라 이것이 그리스도 예수 안에서 너희를 향하신 하나님의 뜻이니라"
},
{
"id": "cv22",
"sit": "성탄",
"tag": "",
"ref": "누가복음 2:11",
"text": "오늘 다윗의 동네에 너희를 위하여 구주가 나셨으니 곧 그리스도 주시니라"
},
{
"id": "cv23",
"sit": "성탄",
"tag": "",
"ref": "누가복음 2:14",
"text": "지극히 높은 곳에서는 하나님께 영광이요 땅에서는 하나님이 기뻐하신 사람들 중에 평화로다"
},
{
"id": "cv24",
"sit": "성탄",
"tag": "",
"ref": "마태복음 1:23",
"text": "보라 처녀가 잉태하여 아들을 낳을 것이요 그의 이름은 임마누엘이라 하리라 하셨으니 이를 번역한즉 하나님이 우리와 함께 계시다 함이라"
},
{
"id": "cv25",
"sit": "수능 응원",
"tag": "",
"ref": "이사야 41:10",
"text": "두려워하지 말라 내가 너와 함께 함이라 놀라지 말라 나는 네 하나님이 됨이라 내가 너를 굳세게 하리라 참으로 너를 도와 주리라 참으로 나의 의로운 오른손으로 너를 붙들리라"
},
{
"id": "cv26",
"sit": "수능 응원",
"tag": "",
"ref": "빌립보서 4:13",
"text": "내게 능력 주시는 자 안에서 내가 모든 것을 할 수 있느니라"
},
{
"id": "cv27",
"sit": "수능 응원",
"tag": "",
"ref": "잠언 16:3",
"text": "너의 행사를 여호와께 맡기라 그리하면 네가 경영하는 것이 이루어지리라"
},
{
"id": "cv28",
"sit": "생일",
"tag": "",
"ref": "예레미야 29:11",
"text": "여호와의 말씀이니라 너희를 향한 나의 생각을 내가 아나니 평안이요 재앙이 아니니라 너희에게 미래와 희망을 주는 것이니라"
},
{
"id": "cv29",
"sit": "생일",
"tag": "",
"ref": "시편 139:14",
"text": "내가 주께 감사하옴은 나를 지으심이 심히 기묘하심이라 주께서 하시는 일이 기이함을 내 영혼이 잘 아나이다"
},
{
"id": "cv30",
"sit": "생일",
"tag": "환우",
"ref": "이사야 40:31",
"text": "오직 여호와를 앙망하는 자는 새 힘을 얻으리니 독수리가 날개치며 올라감 같을 것이요 달음박질하여도 곤비하지 아니하겠고 걸어가도 피곤하지 아니하리로다"
},
{
"id": "cv31",
"sit": "결혼기념일",
"tag": "",
"ref": "전도서 4:12",
"text": "한 사람이면 패하겠거니와 두 사람이면 맞설 수 있나니 세 겹 줄은 쉽게 끊어지지 아니하느니라"
},
{
"id": "cv32",
"sit": "결혼기념일",
"tag": "",
"ref": "고린도전서 13:4",
"text": "사랑은 오래 참고 사랑은 온유하며 시기하지 아니하며 사랑은 자랑하지 아니하며 교만하지 아니하며"
},
{
"id": "cv33",
"sit": "새가족 환영",
"tag": "",
"ref": "로마서 15:7",
"text": "그러므로 그리스도께서 우리를 받아 하나님의 영광을 위하심과 같이 너희도 서로 받으라"
},
{
"id": "cv34",
"sit": "새가족 환영",
"tag": "",
"ref": "시편 133:1",
"text": "보라 형제가 연합하여 동거함이 어찌 그리 선하고 아름다운고"
},
{
"id": "cv35",
"sit": "위로",
"tag": "",
"ref": "요한계시록 21:4",
"text": "모든 눈물을 그 눈에서 닦아 주시니 다시는 사망이 없고 애통하는 것이나 곡하는 것이나 아픈 것이 다시 있지 아니하리니 처음 것들이 다 지나갔음이러라"
},
{
"id": "cv36",
"sit": "위로",
"tag": "",
"ref": "고린도후서 1:4",
"text": "우리의 모든 환난 중에서 우리를 위로하사 우리로 하여금 하나님께 받는 위로로써 모든 환난 중에 있는 자들을 능히 위로하게 하시는 이시로다"
},
{
"id": "cv37",
"sit": "위로",
"tag": "",
"ref": "요한복음 11:25",
"text": "예수께서 이르시되 나는 부활이요 생명이니 나를 믿는 자는 죽어도 살겠고"
},
{
"id": "cv38",
"sit": "문안",
"tag": "",
"ref": "이사야 41:10",
"text": "두려워하지 말라 내가 너와 함께 함이라 놀라지 말라 나는 네 하나님이 됨이라 내가 너를 굳세게 하리라 참으로 너를 도와 주리라 참으로 나의 의로운 오른손으로 너를 붙들리라"
},
{
"id": "cv39",
"sit": "문안",
"tag": "",
"ref": "시편 23:4",
"text": "내가 사망의 음침한 골짜기로 다닐지라도 해를 두려워하지 않을 것은 주께서 나와 함께 하심이라 주의 지팡이와 막대기가 나를 안위하시나이다"
},
{
"id": "cv40",
"sit": "문안",
"tag": "",
"ref": "마태복음 11:28",
"text": "수고하고 무거운 짐 진 자들아 다 내게로 오라 내가 너희를 쉬게 하리라"
},
{
"id": "cv41",
"sit": "개업 축하",
"tag": "",
"ref": "시편 127:1",
"text": "여호와께서 집을 세우지 아니하시면 세우는 자의 수고가 헛되며 여호와께서 성을 지키지 아니하시면 파수꾼의 깨어 있음이 헛되도다"
},
{
"id": "cv42",
"sit": "개업 축하",
"tag": "",
"ref": "신명기 28:6",
"text": "네가 들어와도 복을 받고 나가도 복을 받으리라"
},
{
"id": "cv43",
"sit": "이사 축하",
"tag": "",
"ref": "시편 121:8",
"text": "여호와께서 너의 출입을 지금부터 영원까지 지키시리로다"
},
{
"id": "cv44",
"sit": "이사 축하",
"tag": "",
"ref": "신명기 28:6",
"text": "네가 들어와도 복을 받고 나가도 복을 받으리라"
},
{
"id": "cv45",
"sit": "출산 축하",
"tag": "",
"ref": "시편 127:3",
"text": "보라 자식들은 여호와의 기업이요 태의 열매는 그의 상급이로다"
},
{
"id": "cv46",
"sit": "기본",
"tag": "어르신",
"ref": "시편 92:14",
"text": "그는 늙어도 여전히 결실하며 진액이 풍족하고 빛이 청청하니"
},
{
"id": "cv47",
"sit": "기본",
"tag": "고령 어르신",
"ref": "이사야 46:4",
"text": "너희가 노년에 이르기까지 내가 그리하겠고 백발이 되기까지 내가 너희를 품을 것이라 내가 지었은즉 내가 업을 것이요 내가 품고 구하여 내리라"
},
{
"id": "cv48",
"sit": "생일",
"tag": "어르신",
"ref": "시편 92:14",
"text": "그는 늙어도 여전히 결실하며 진액이 풍족하고 빛이 청청하니"
},
{
"id": "cv49",
"sit": "생일",
"tag": "어르신",
"ref": "잠언 16:31",
"text": "백발은 영화의 면류관이라 공의로운 길에서 얻으리라"
},
{
"id": "cv50",
"sit": "생일",
"tag": "고령 어르신",
"ref": "이사야 46:4",
"text": "너희가 노년에 이르기까지 내가 그리하겠고 백발이 되기까지 내가 너희를 품을 것이라 내가 지었은즉 내가 업을 것이요 내가 품고 구하여 내리라"
},
{
"id": "cv51",
"sit": "어르신 안부",
"tag": "",
"ref": "이사야 46:4",
"text": "너희가 노년에 이르기까지 내가 그리하겠고 백발이 되기까지 내가 너희를 품을 것이라 내가 지었은즉 내가 업을 것이요 내가 품고 구하여 내리라"
},
{
"id": "cv52",
"sit": "어르신 안부",
"tag": "",
"ref": "시편 71:18",
"text": "하나님이여 내가 늙어 백발이 될 때에도 나를 버리지 마시며 내가 주의 힘을 후대에 전하고 주의 능력을 장래의 모든 사람에게 전하기까지 나를 버리지 마소서"
},
{
"id": "cv53",
"sit": "오랜만의 안부",
"tag": "",
"ref": "빌립보서 1:3",
"text": "내가 너희를 생각할 때마다 나의 하나님께 감사하며"
},
{
"id": "cv54",
"sit": "오랜만의 안부",
"tag": "",
"ref": "데살로니가전서 1:2",
"text": "우리가 너희 모두로 말미암아 항상 하나님께 감사하며 기도할 때에 너희를 기억함은"
},
{
"id": "cv55",
"sit": "감사 인사",
"tag": "",
"ref": "빌립보서 1:3",
"text": "내가 너희를 생각할 때마다 나의 하나님께 감사하며"
},
{
"id": "cv56",
"sit": "감사 인사",
"tag": "",
"ref": "시편 92:14",
"text": "그는 늙어도 여전히 결실하며 진액이 풍족하고 빛이 청청하니"
},
{
"id": "cvx1",
"sit": "소그룹 연결",
"tag": "",
"ref": "시편 133:1",
"text": "보라 형제가 연합하여 동거함이 어찌 그리 선하고 아름다운고"
},
{
"id": "cvx2",
"sit": "새가족 안부",
"tag": "",
"ref": "로마서 15:7",
"text": "그러므로 그리스도께서 우리를 받아 하나님의 영광을 위하심과 같이 너희도 서로 받으라"
},
{
"id": "x0",
"sit": "생일",
"tag": "",
"ref": "시편 37:4,5",
"text": "또 여호와를 기뻐하라 저가 네 마음의 소원을 이루어 주시리로다 너의 길을 여호와께 맡기라 저를 의지하면 저가 이루시고"
},
{
"id": "x1",
"sit": "생일",
"tag": "",
"ref": "에베소서 1:3",
"text": "찬송하리로다 하나님 곧 우리 주 예수 그리스도의 아버지께서 그리스도 안에서 하늘에 속한 모든 신령한 복으로 우리에게 복 주시되"
},
{
"id": "x2",
"sit": "생일",
"tag": "",
"ref": "시편 146:1,2",
"text": "할렐루야 내 영혼아 여호와를 찬양하라 나의 생전에 여호와를 찬양하며 나의 평생에 내 하나님을 찬송하리로다"
},
{
"id": "x3",
"sit": "결혼기념일",
"tag": "",
"ref": "골로새서 3:14",
"text": "이 모든 것 위에 사랑을 더하라 이는 온전하게 매는 띠니라"
},
{
"id": "x4",
"sit": "결혼기념일",
"tag": "",
"ref": "에베소서 4:2,3",
"text": "모든 겸손과 온유로 하고 오래 참음으로 사랑 가운데서 서로 용납하고 평안의 매는 줄로 성령의 하나 되게 하신 것을 힘써 지키라"
},
{
"id": "x5",
"sit": "결혼 축하",
"tag": "",
"ref": "골로새서 3:14",
"text": "이 모든 것 위에 사랑을 더하라 이는 온전하게 매는 띠니라"
},
{
"id": "x6",
"sit": "결혼 축하",
"tag": "",
"ref": "에베소서 4:2,3",
"text": "모든 겸손과 온유로 하고 오래 참음으로 사랑 가운데서 서로 용납하고 평안의 매는 줄로 성령의 하나 되게 하신 것을 힘써 지키라"
},
{
"id": "x7",
"sit": "결혼 축하",
"tag": "",
"ref": "전도서 4:9,10",
"text": "두 사람이 한 사람보다 나음은 저희가 수고함으로 좋은 상을 얻을 것임이라 혹시 저희가 넘어지면 하나가 그 동무를 붙들어 일으키려니와 홀로 있어 넘어지고 붙들어 일으킬 자가 없는 자에게는 화가 있으리라"
},
{
"id": "x8",
"sit": "어르신 안부",
"tag": "",
"ref": "시편 86:15",
"text": "그러나 주여 주는 긍휼히 여기시며 은혜를 베푸시며 노하기를 더디하시며 인자와 진실이 풍성하신하나님이시오니"
},
{
"id": "x9",
"sit": "어르신 안부",
"tag": "",
"ref": "데살로니가후서 3:3",
"text": "주는 미쁘사 너희를 굳게 하시고 악한 자에게서 지키시리라"
},
{
"id": "x10",
"sit": "새가족 환영",
"tag": "",
"ref": "요한복음 10:28,29",
"text": "내가 저희에게 영생을 주노니 영원히 멸망치 아니할 터이요 또 저희를 내 손에서 빼앗을 자가 없느니라 저희를 주신 내 아버지는 만유보다 크시매 아무도 아버지 손에서 빼앗을 수 없느니라"
},
{
"id": "x11",
"sit": "새가족 환영",
"tag": "",
"ref": "에베소서 4:2,3",
"text": "모든 겸손과 온유로 하고 오래 참음으로 사랑 가운데서 서로 용납하고 평안의 매는 줄로 성령의 하나 되게 하신 것을 힘써 지키라"
},
{
"id": "x12",
"sit": "단톡방 안내",
"tag": "",
"ref": "데살로니가전서 5:11",
"text": "그러므로 피차 권면하고 피차 덕을 세우기를 너희가 하는 것 같이 하라"
},
{
"id": "x13",
"sit": "단톡방 안내",
"tag": "",
"ref": "로마서 15:5,6",
"text": "이제 인내와 안위의 하나님이 너희로 그리스도 예수를 본받아 서로 뜻이 같게 하여 주사 한 마음과 한 입으로 하나님 곧 우리 주 예수 그리스도의 아버지께 영광을 돌리게 하려 하노라"
},
{
"id": "x14",
"sit": "새사귐 안내",
"tag": "",
"ref": "시편 119:105",
"text": "주의 말씀은 내 발에 등이요 내 길에 빛이니이다"
},
{
"id": "x15",
"sit": "새사귐 안내",
"tag": "",
"ref": "사도행전 17:11",
"text": "베뢰아 사람은 데살로니가에 있는 사람보다 더 신사적이어서 간절한 마음으로 말씀을 받고 이것이 그러한가 하여 날마다 성경을 상고하므로"
},
{
"id": "x16",
"sit": "새사귐 안내",
"tag": "",
"ref": "요한복음 8:31,32",
"text": "그러므로 예수께서 자기를 믿은 유대인들에게 이르시되 너희가 내 말에 거하면 참 내 제자가 되고 진리를 알지니 진리가 너희를 자유케 하리라"
},
{
"id": "x17",
"sit": "새사귐 수료",
"tag": "",
"ref": "빌립보서 3:13,14",
"text": "형제들아 나는 아직 내가 잡은 줄로 여기지 아니하고 오직 한 일 즉 뒤에 있는 것은 잊어버리고 앞에 있는 것을 잡으려고 푯대를 향하여 그리스도 예수 안에서 하나님이 위에서 부르신 부름의 상을 위하여 좇아가노라"
},
{
"id": "x18",
"sit": "새사귐 수료",
"tag": "",
"ref": "시편 1:2,3",
"text": "오직 여호와의 율법을 즐거워하여 그 율법을 주야로 묵상하는 자로다 저는 시냇가에 심은 나무가 시절을 좇아 과실을 맺으며 그 잎사귀가 마르지 아니함같으니 그 행사가 다 형통하리로다"
},
{
"id": "x19",
"sit": "새사귐 수료",
"tag": "",
"ref": "골로새서 1:10",
"text": "주께 합당히 행하여 범사에 기쁘시게 하고 모든 선한 일에 열매를 맺게 하시며 하나님을 아는 것에 자라게 하시고"
},
{
"id": "x20",
"sit": "소그룹 연결",
"tag": "",
"ref": "전도서 4:9,10",
"text": "두 사람이 한 사람보다 나음은 저희가 수고함으로 좋은 상을 얻을 것임이라 혹시 저희가 넘어지면 하나가 그 동무를 붙들어 일으키려니와 홀로 있어 넘어지고 붙들어 일으킬 자가 없는 자에게는 화가 있으리라"
},
{
"id": "x21",
"sit": "소그룹 연결",
"tag": "",
"ref": "요한복음 13:34,35",
"text": "새 계명을 너희에게 주노니 서로 사랑하라 내가 너희를 사랑한 것 같이 너희도 서로 사랑하라 너희가 서로 사랑하면 이로써 모든 사람이 너희가 내 제 자인 줄 알리라"
},
{
"id": "x22",
"sit": "소그룹 연결",
"tag": "",
"ref": "로마서 15:5,6",
"text": "이제 인내와 안위의 하나님이 너희로 그리스도 예수를 본받아 서로 뜻이 같게 하여 주사 한 마음과 한 입으로 하나님 곧 우리 주 예수 그리스도의 아버지께 영광을 돌리게 하려 하노라"
},
{
"id": "x23",
"sit": "새가족 안부",
"tag": "",
"ref": "마태복음 11:28",
"text": "수고하고 무거운 짐진 자들아 다 내게로 오라 내가 너희를 쉬게 하리라"
},
{
"id": "x24",
"sit": "새가족 안부",
"tag": "",
"ref": "데살로니가후서 3:3",
"text": "주는 미쁘사 너희를 굳게 하시고 악한 자에게서 지키시리라"
},
{
"id": "x25",
"sit": "위로",
"tag": "",
"ref": "고린도후서 1:3,4",
"text": "찬송하리로다 그는 우리 주 예수 그리스도의 하나님이시요 자비의 아버지시요 모든 위로의 하나님 이시며 우리의 모든 환난 중에서 우리를 위로하사 우리로 하여금 하나님께 받는 위로로써 모든 환난 중에 있는 자들을 능히 위로하게 하시는 이시로다"
},
{
"id": "x26",
"sit": "위로",
"tag": "",
"ref": "로마서 8:28",
"text": "우리가 알거니와 하나님을 사랑하는 자 곧 그 뜻대로 부르심을 입은 자들에게는 모든 것이 합력하여 선을 이루느니라"
},
{
"id": "x27",
"sit": "위로",
"tag": "",
"ref": "베드로전서 5:10",
"text": "모든 은혜의 하나님 곧 그리스도 안에서 너희를 부르사 자기의 영원한 영광에 들어가게 하신 이가 잠간 고난을 받은 너희를 친히 온전케 하시며 굳게 하시며 강하게 하시며 터를 견고케 하시리라"
},
{
"id": "x28",
"sit": "조문",
"tag": "",
"ref": "고린도후서 1:3,4",
"text": "찬송하리로다 그는 우리 주 예수 그리스도의 하나님이시요 자비의 아버지시요 모든 위로의 하나님 이시며 우리의 모든 환난 중에서 우리를 위로하사 우리로 하여금 하나님께 받는 위로로써 모든 환난 중에 있는 자들을 능히 위로하게 하시는 이시로다"
},
{
"id": "x29",
"sit": "조문",
"tag": "",
"ref": "마태복음 11:28",
"text": "수고하고 무거운 짐진 자들아 다 내게로 오라 내가 너희를 쉬게 하리라"
},
{
"id": "x30",
"sit": "문안",
"tag": "",
"ref": "고린도후서 12:9",
"text": "내게 이르시기를 내 은혜가 네게 족하도다 이는 내 능력이 약한데서 온전하여짐이라 하신지라 이러므로 도리어 크게 기뻐함으로 나의 여러 약한 것들에 대하여 자랑하리니 이는 그리스도의 능력으로 내게 머물게 하려 함이라"
},
{
"id": "x31",
"sit": "문안",
"tag": "",
"ref": "시편 138:7",
"text": "내가 환난 중에 다닐지라도 주께서 나를 소성케 하시고 주의 손을 펴사 내 원수들의 노를 막으시며 주의 오른손이 나를 구원하시리이다"
},
{
"id": "x32",
"sit": "문안",
"tag": "",
"ref": "예레미야 33:3",
"text": "너는 내게 부르짖으라 내가 네게 응답하겠고 네가 알지 못하는 크고 비밀한 일을 네게 보이리라"
},
{
"id": "x33",
"sit": "수술 앞둔 기도",
"tag": "",
"ref": "예레미야 32:17",
"text": "슬프도소이다 주 여호와여 주께서 큰 능과 드신 팔로 천지를 지으셨사오니 주에게는 능치 못한 일이 없으시니이다"
},
{
"id": "x34",
"sit": "수술 앞둔 기도",
"tag": "",
"ref": "시편 138:7",
"text": "내가 환난 중에 다닐지라도 주께서 나를 소성케 하시고 주의 손을 펴사 내 원수들의 노를 막으시며 주의 오른손이 나를 구원하시리이다"
},
{
"id": "x35",
"sit": "수술 앞둔 기도",
"tag": "",
"ref": "이사야 30:18",
"text": "그러나 여호와께서 기다리시나니 이는 너희에게 은혜를 베풀려 하심이요 일어나시리니 이는 너희를 긍휼히 여기려 하심이라 대저 여호와는 공의의 하나님 이심이라 무릇 그를 기다리는 자는 복이 있도다"
},
{
"id": "x36",
"sit": "퇴원 축하",
"tag": "",
"ref": "시편 146:1,2",
"text": "할렐루야 내 영혼아 여호와를 찬양하라 나의 생전에 여호와를 찬양하며 나의 평생에 내 하나님을 찬송하리로다"
},
{
"id": "x37",
"sit": "퇴원 축하",
"tag": "",
"ref": "히브리서 13:15",
"text": "이러므로 우리가 예수로 말미암아 항상 찬미의제사를 하나님께 드리자 이는 그 이름을 증거하는 입술의 열매니라"
},
{
"id": "x38",
"sit": "이사 축하",
"tag": "",
"ref": "잠언 3:5,6",
"text": "너는 마음을 다하여 여호와를 의뢰하고 네 명철을 의지하지 말라 너는 범사에 그를 인정하라 그리하면 네 길을 지도하시리라"
},
{
"id": "x39",
"sit": "이사 축하",
"tag": "",
"ref": "요한계시록 3:8",
"text": "볼지어다 내가 네 앞에 열린 문을 두었으되 능히 닫을 사람이 없으리라 내가 네 행위를 아노니 네가 적은 능력을 가지고도 내 말을 지키며 내 이름을 배반치아니하였도다"
},
{
"id": "x40",
"sit": "개업 축하",
"tag": "",
"ref": "에베소서 3:20",
"text": "우리 가운데서 역사하시는 능력대로 우리의 온갖 구하는 것이나 생각하는 것에 더 넘치도록 능히 하실 이에게"
},
{
"id": "x41",
"sit": "개업 축하",
"tag": "",
"ref": "잠언 3:5,6",
"text": "너는 마음을 다하여 여호와를 의뢰하고 네 명철을 의지하지 말라 너는 범사에 그를 인정하라 그리하면 네 길을 지도하시리라"
},
{
"id": "x42",
"sit": "출산 축하",
"tag": "",
"ref": "에베소서 1:3",
"text": "찬송하리로다 하나님 곧 우리 주 예수 그리스도의 아버지께서 그리스도 안에서 하늘에 속한 모든 신령한 복으로 우리에게 복 주시되"
},
{
"id": "x43",
"sit": "출산 축하",
"tag": "",
"ref": "고린도후서 9:8",
"text": "하나님이 능히 모든 은혜를 너희에게 넘치게 하시나니 이는 너희로 모든 일에 항상 모든 것이 넉넉하여 모든 착한 일을 넘치게 하게 하려 하심이라"
},
{
"id": "x44",
"sit": "입학·졸업 축하",
"tag": "",
"ref": "잠언 3:5,6",
"text": "너는 마음을 다하여 여호와를 의뢰하고 네 명철을 의지하지 말라 너는 범사에 그를 인정하라 그리하면 네 길을 지도하시리라"
},
{
"id": "x45",
"sit": "입학·졸업 축하",
"tag": "",
"ref": "시편 119:105",
"text": "주의 말씀은 내 발에 등이요 내 길에 빛이니이다"
},
{
"id": "x46",
"sit": "입학·졸업 축하",
"tag": "",
"ref": "빌립보서 3:13,14",
"text": "형제들아 나는 아직 내가 잡은 줄로 여기지 아니하고 오직 한 일 즉 뒤에 있는 것은 잊어버리고 앞에 있는 것을 잡으려고 푯대를 향하여 그리스도 예수 안에서 하나님이 위에서 부르신 부름의 상을 위하여 좇아가노라"
},
{
"id": "x47",
"sit": "취업·승진 축하",
"tag": "",
"ref": "시편 37:4,5",
"text": "또 여호와를 기뻐하라 저가 네 마음의 소원을 이루어 주시리로다 너의 길을 여호와께 맡기라 저를 의지하면 저가 이루시고"
},
{
"id": "x48",
"sit": "취업·승진 축하",
"tag": "",
"ref": "에베소서 3:20",
"text": "우리 가운데서 역사하시는 능력대로 우리의 온갖 구하는 것이나 생각하는 것에 더 넘치도록 능히 하실 이에게"
},
{
"id": "x49",
"sit": "취업·승진 축하",
"tag": "",
"ref": "잠언 3:5,6",
"text": "너는 마음을 다하여 여호와를 의뢰하고 네 명철을 의지하지 말라 너는 범사에 그를 인정하라 그리하면 네 길을 지도하시리라"
},
{
"id": "x50",
"sit": "수능 응원",
"tag": "",
"ref": "잠언 3:5,6",
"text": "너는 마음을 다하여 여호와를 의뢰하고 네 명철을 의지하지 말라 너는 범사에 그를 인정하라 그리하면 네 길을 지도하시리라"
},
{
"id": "x51",
"sit": "수능 응원",
"tag": "",
"ref": "이사야 32:17",
"text": "의의 공효는 화평이요 의의 결과는 영원한 평안과 안전이라"
},
{
"id": "x52",
"sit": "군입대 격려",
"tag": "",
"ref": "데살로니가후서 3:3",
"text": "주는 미쁘사 너희를 굳게 하시고 악한 자에게서 지키시리라"
},
{
"id": "x53",
"sit": "군입대 격려",
"tag": "",
"ref": "에베소서 6:10,11",
"text": "종말로 너희가 주 안에서와 그 힘의 능력으로 강건하여지고 마귀의 궤계를 능히 대적하기 위하여 하나님의 전신갑주를 입으라"
},
{
"id": "x54",
"sit": "군입대 격려",
"tag": "",
"ref": "잠언 3:5,6",
"text": "너는 마음을 다하여 여호와를 의뢰하고 네 명철을 의지하지 말라 너는 범사에 그를 인정하라 그리하면 네 길을 지도하시리라"
},
{
"id": "x55",
"sit": "전역 축하",
"tag": "",
"ref": "히브리서 13:15",
"text": "이러므로 우리가 예수로 말미암아 항상 찬미의제사를 하나님께 드리자 이는 그 이름을 증거하는 입술의 열매니라"
},
{
"id": "x56",
"sit": "전역 축하",
"tag": "",
"ref": "시편 146:1,2",
"text": "할렐루야 내 영혼아 여호와를 찬양하라 나의 생전에 여호와를 찬양하며 나의 평생에 내 하나님을 찬송하리로다"
},
{
"id": "x57",
"sit": "임직 축하",
"tag": "",
"ref": "고린도전서 16:15",
"text": "형제들아 스데바나의 집은 곧 아가야의 첫 열매요 또 성도 섬기기로 작정한 줄을 너희가 아는지라 내가 너희를 권하노니"
},
{
"id": "x58",
"sit": "임직 축하",
"tag": "",
"ref": "히브리서 6:10",
"text": "하나님이 불의치 아니하사 너희 행위와 그의 이름을 위하여 나타낸 사랑으로 이미 성도를 섬긴 것과 이제도 섬기는 것을 잊어버리지 아니하시느니라"
},
{
"id": "x59",
"sit": "임직 축하",
"tag": "",
"ref": "베드로전서 4:10",
"text": "각각 은사를 받은 대로 하나님의 각양 은혜를 맡은 선한 청지기같이 서로 봉사하라"
},
{
"id": "x60",
"sit": "임직 축하",
"tag": "",
"ref": "마태복음 20:26,27",
"text": "너희 중에는 그렇지 아니하니 너희 중에 누구든지 크고자 하는 자는 너희를 섬기는 자가 되고 너희 중에 누구든지 으뜸이 되고자 하는 자는 너희 종이 되어야 하리라"
},
{
"id": "x61",
"sit": "세례 축하",
"tag": "",
"ref": "로마서 10:9,10",
"text": "네가 만일 네 입으로 예수를 주로 시인하며또 하나님께서 그를 죽은 자 가운데서 살리신 것을 네 마음에 믿으면 구원을 얻으리니 사람이 마음으로 믿어 의에 이르고 입으로 시인하여 구원에 이르느니라"
},
{
"id": "x62",
"sit": "세례 축하",
"tag": "",
"ref": "갈라디아서 3:26",
"text": "너희가 다 믿음으로 말미암아 그리스도 예수 안에서 하나님의 아들이 되었으니"
},
{
"id": "x63",
"sit": "세례 축하",
"tag": "",
"ref": "요한복음 10:28,29",
"text": "내가 저희에게 영생을 주노니 영원히 멸망치 아니할 터이요 또 저희를 내 손에서 빼앗을 자가 없느니라 저희를 주신 내 아버지는 만유보다 크시매 아무도 아버지 손에서 빼앗을 수 없느니라"
},
{
"id": "x64",
"sit": "결석 안부",
"tag": "",
"ref": "마태복음 11:28",
"text": "수고하고 무거운 짐진 자들아 다 내게로 오라 내가 너희를 쉬게 하리라"
},
{
"id": "x65",
"sit": "결석 안부",
"tag": "",
"ref": "이사야 30:18",
"text": "그러나 여호와께서 기다리시나니 이는 너희에게 은혜를 베풀려 하심이요 일어나시리니 이는 너희를 긍휼히 여기려 하심이라 대저 여호와는 공의의 하나님 이심이라 무릇 그를 기다리는 자는 복이 있도다"
},
{
"id": "x66",
"sit": "결석 안부",
"tag": "",
"ref": "히브리서 7:25",
"text": "그러므로 자기를 힙입어 하나님께 나아가는 자들을 온전히 구원하실 수 있으니 이는 그가 항상 살아서 저희를 위하여 간구하심이니라"
},
{
"id": "x67",
"sit": "어려움 격려",
"tag": "",
"ref": "야고보서 1:2-4",
"text": "내 형제들아 너희가 여러 가지 시험을 만나거든 온전히 기쁘게 여기라 이는 너희 믿음의 시련이 인내를 만들어 내는 줄 너희가 앎이라 인내를 온전히 이 루라 이는 너희로 온전하고 구비하여 조금도 부족함이 없게 하려 함이라"
},
{
"id": "x68",
"sit": "어려움 격려",
"tag": "",
"ref": "로마서 5:3-5",
"text": "다만 이뿐 아니라 우리가 환난 중에도 즐거워하나니 이는 환난은 인내를 인내는 연단을 연단은 소망을 이루는 줄 앎이로다 소망이 부끄럽게 아니함은 우리에게 주신 성령으로 말미암아 하나님의 사랑이 우리 마음에 부은 바 됨이니"
},
{
"id": "x69",
"sit": "어려움 격려",
"tag": "",
"ref": "고린도후서 12:9",
"text": "내게 이르시기를 내 은혜가 네게 족하도다 이는 내 능력이 약한데서 온전하여짐이라 하신지라 이러므로 도리어 크게 기뻐함으로 나의 여러 약한 것들에 대하여 자랑하리니 이는 그리스도의 능력으로 내게 머물게 하려 함이라"
},
{
"id": "x70",
"sit": "어려움 격려",
"tag": "",
"ref": "베드로전서 1:6,7",
"text": "그러므로 너희가 이제 여러 가지 시험을 인하여 잠간 근심하게 되지 않을 수 없었으나 오히려 크게 기뻐하도다 너희 믿음의 시련이 불로 연단하여도 없어질 금보다 더 귀하여 예수 그리스도의 나타나실 때에 칭찬과 영광과 존귀를 얻게 하려 함이라"
},
{
"id": "x71",
"sit": "어려움 격려",
"tag": "",
"ref": "로마서 8:28",
"text": "우리가 알거니와 하나님을 사랑하는 자 곧 그 뜻대로 부르심을 입은 자들에게는 모든 것이 합력하여 선을 이루느니라"
},
{
"id": "x72",
"sit": "기도 약속",
"tag": "",
"ref": "사무엘상 12:23",
"text": "나는 너희를 위하여 기도하기를 쉬는 죄를 여호와 앞에 결단코 범치 아니하고 선하고 의로운 도로 너희를 가르칠 것인즉"
},
{
"id": "x73",
"sit": "기도 약속",
"tag": "",
"ref": "야고보서 5:16",
"text": "이러므로 너희 죄를 서로 고하며 병 낫기를 위하여 서로 기도하라 의인의 간구는 역사하는 힘이 많으니라"
},
{
"id": "x74",
"sit": "기도 약속",
"tag": "",
"ref": "예레미야 33:3",
"text": "너는 내게 부르짖으라 내가 네게 응답하겠고 네가 알지 못하는 크고 비밀한 일을 네게 보이리라"
},
{
"id": "x75",
"sit": "감사 인사",
"tag": "",
"ref": "데살로니가전서 5:17,18",
"text": "쉬지 말고 기도하라 범사에 감사하라 이는 그리스도 예수 안에서 너희를 향하신 하나님의 뜻이니라"
},
{
"id": "x76",
"sit": "감사 인사",
"tag": "",
"ref": "히브리서 13:15",
"text": "이러므로 우리가 예수로 말미암아 항상 찬미의제사를 하나님께 드리자 이는 그 이름을 증거하는 입술의 열매니라"
},
{
"id": "x77",
"sit": "심방 약속",
"tag": "",
"ref": "데살로니가전서 2:8",
"text": "우리가 이같이 너희를 사모하여 하나님의 복음으로만 아니라 우리 목숨까지 너희에게 주기를 즐겨함은 너희가 우리의 사랑하는 자 됨이니라"
},
{
"id": "x78",
"sit": "계절 안부",
"tag": "",
"ref": "데살로니가후서 3:3",
"text": "주는 미쁘사 너희를 굳게 하시고 악한 자에게서 지키시리라"
},
{
"id": "x79",
"sit": "계절 안부",
"tag": "",
"ref": "이사야 32:17",
"text": "의의 공효는 화평이요 의의 결과는 영원한 평안과 안전이라"
},
{
"id": "x80",
"sit": "은퇴 축하",
"tag": "",
"ref": "히브리서 6:10",
"text": "하나님이 불의치 아니하사 너희 행위와 그의 이름을 위하여 나타낸 사랑으로 이미 성도를 섬긴 것과 이제도 섬기는 것을 잊어버리지 아니하시느니라"
},
{
"id": "x81",
"sit": "은퇴 축하",
"tag": "",
"ref": "고린도전서 16:15",
"text": "형제들아 스데바나의 집은 곧 아가야의 첫 열매요 또 성도 섬기기로 작정한 줄을 너희가 아는지라 내가 너희를 권하노니"
},
{
"id": "x82",
"sit": "오랜만의 안부",
"tag": "",
"ref": "데살로니가후서 3:3",
"text": "주는 미쁘사 너희를 굳게 하시고 악한 자에게서 지키시리라"
},
{
"id": "x83",
"sit": "오랜만의 안부",
"tag": "",
"ref": "빌립보서 4:8",
"text": "종말로 형제들아 무엇에든지 참되며 무엇에든지 경건하며 무엇에든지 옳으며 무엇에든지 정결하며 무엇에든지 사랑할만하며 무엇에든지 칭찬할만하며 무슨 덕이 있든지 무슨 기림이 있든지 이것들을 생각하라"
}
]
};
});

return module.exports; })();
__mods["care"] = (function(){ var module = { exports: {} }, exports = module.exports; var require = __req;
// Shepherd's Desk 3.2 — 돌봄 (돌봄 알림판·심방 보드 통합): 날짜별 챙길 일 · 어르신 · 가정 · 새가족 단계 · 문자 만들기
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./lunar.js'), require('./care-defaults.js'));
  else root.Care = factory(root.Lunar, root.CareDefaults);
})(typeof self !== 'undefined' ? self : this, function (Lunar, DEF) {
  'use strict';
  const pad = n => String(n).padStart(2, '0');
  const ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const parse = s => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s || ''); return m ? new Date(+m[1], +m[2] - 1, +m[3]) : null; };
  const daysBetween = (a, b) => Math.round((parse(b) - parse(a)) / 86400000);   // b - a (일)
  const addDays = (s, n) => { const d = parse(s); d.setDate(d.getDate() + n); return ymd(d); };
  const clone = x => JSON.parse(JSON.stringify(x));
  const nums = v => (Array.isArray(v) ? v : String(v || '').split(/[,\s]+/)).map(Number).filter(n => n > 0);

  const CV = 4;   // 돌봄 설정 판
  const STAGES = [
    { key: 'call', name: '환영 전화', days: 7, tpl: '새가족 환영' },
    { key: 'chat', name: '새가족 단톡방 초대', days: 7, tpl: '단톡방 안내' },
    { key: 'education', name: '새가족 교육 4주', days: 35, sessions: 4, tpl: '새가족 교육 안내' },
    { key: 'fellowship', name: '새사귐 8주', days: 91, sessions: 8, tpl: '새사귐 안내' },
    { key: 'friends', name: '프렌즈', days: 98, optional: true, tpl: '새사귐 수료' },
    { key: 'group', name: '{소그룹} 연결', days: 105, tpl: '소그룹 연결' },
    { key: 'settle', name: '정착 확인', days: 119, tpl: '새가족 안부' }
  ];
  const DEFAULTS = {
    cv: CV, church: '', dept: '', minister: '', groupName: '사랑방', leaderRole: '사랑방장', signature: '', basicTitle: '성도', msgBaseTitle: true,
    alertOn: true, alertTime: '09:00', previewDays: 7, pastDays: 3, visitCycleDays: 180,
    newcomerDays: 60, autoNewcomer: true, elderAge: 70, oldAge: 80, elderCycle: 30, milestoneMode: '세는나이',
    followDeath: [7, 30], followHosp: [3, 7, 14], followMove: [14],
    tags: [{ name: '환우', days: 7 }, { name: '유족', days: 14 }, { name: '새가족', days: 0 }, { name: '이사', days: 0 }, { name: '출산', days: 14 },
      { name: '수험생', days: 30 }, { name: '군복무', days: 30 }, { name: '장기결석', days: 30 }],
    stages: STAGES, templates: DEF.templates, verses: DEF.verses, audiences: []
  };
  const TAG_RENAME = { '사별': '유족', '군입대': '군복무' };
  const CACHE = typeof WeakMap !== 'undefined' ? new WeakMap() : null;
  // 돌봄 설정 (같은 설정이면 다시 계산하지 않음 — 고칠 때는 꼭 복사해서 쓸 것)
  function settings(s) {
    const raw = (s && s.care) || {};
    if (CACHE && s && s.care && CACHE.has(s.care)) return CACHE.get(s.care);
    const c = Object.assign({}, clone(DEFAULTS), raw);
    if ((+raw.cv || 0) < CV) {   // 3.0·3.1 → 3.2: 문구·말씀·단계는 돌봄 알림판 방식으로
      const old = Array.isArray(raw.templates) ? raw.templates : [];
      c.templates = clone(DEF.templates);
      for (const t of old) if (t && t.text && !/^t-/.test(t.id || '') && !c.templates.some(x => x.text === t.text)) c.templates.push({ id: t.id || 'u' + Math.random().toString(36).slice(2, 8), event: t.name || '직접 만든 문자', tag: '', text: t.text });
      c.verses = clone(DEF.verses);
      c.stages = clone(STAGES);
      c.tags = (Array.isArray(raw.tags) && raw.tags.length ? raw.tags.map(t => Object.assign({}, t, { name: TAG_RENAME[t.name] || t.name })) : clone(DEFAULTS.tags));
      for (const t of DEFAULTS.tags) if (!c.tags.some(x => x.name === t.name)) c.tags.push(Object.assign({}, t));
      c.cv = CV;
    }
    if ((+c.cv || 0) < 4 || (+raw.cv || 0) < 4) {   // 3.2 → 3.3: 새 문구·말씀을 더함 (고치신 것은 그대로)
      const tid = new Set((c.templates || []).map(t => t.id)), vk = new Set((c.verses || []).map(v => v.sit + '|' + v.ref));
      for (const t of DEF.templates) if (!tid.has(t.id)) c.templates.push(clone(t));
      for (const v of DEF.verses) if (!vk.has(v.sit + '|' + v.ref)) c.verses.push(clone(v));
      c.cv = CV;
    }
    for (const k of ['tags', 'stages', 'templates', 'verses', 'audiences']) if (!Array.isArray(c[k])) c[k] = clone(DEFAULTS[k]);
    // 4.1.5: 새로 더한 기본 문구를 한 번만 넣어 줌 (지우신 문구는 다시 넣지 않음)
    c.tplAdded = Array.isArray(c.tplAdded) ? c.tplAdded.slice() : [];
    for (const t of DEF.templates) if (/^(nf5|s5)-/.test(t.id) && !c.tplAdded.includes(t.id)) { if (!c.templates.some(x => x.id === t.id)) c.templates.push(clone(t)); c.tplAdded.push(t.id); }
    // 4.1.10: 새사귐반(4주)과 새사귐(8주)이 겹치던 것 → 새사귐 하나로 (기본 문구는 지우고, 고치신 문구·말씀은 새사귐으로 옮김)
    { const FEL = { '새사귐반 안내': '새사귐 안내', '새사귐반 수료': '새사귐 수료' };
      c.templates = c.templates.filter(t => !(FEL[t.event] && /^nf[23]$/.test(t.id || '') && /4주/.test(t.text || '')));
      for (const t of c.templates) if (FEL[t.event]) { t.event = FEL[t.event]; t.text = String(t.text || '').replace(/새사귐반/g, '새사귐').replace(/4주/g, '8주'); }
      for (const v of c.verses || []) if (FEL[v.sit]) v.sit = FEL[v.sit];
      for (const st of c.stages || []) if (FEL[st.tpl]) st.tpl = FEL[st.tpl]; }
    // 4.1.7: 4.1.5에서 '새가족 안부'에 넣었던 문구를 시기별 유형으로 옮김 (고치지 않은 것만)
    for (const t of c.templates) { const d = /^nf5-/.test(t.id || '') && DEF.templates.find(x => x.id === t.id); if (d && t.event !== d.event && t.text === d.text) { t.event = d.event; t.name = d.name; } }
    if (!c.stages.length) c.stages = clone(STAGES);
    if (!raw.nf392) migrateNf392(c);
    fixVerses393(c);
    if (CACHE && s && s.care) CACHE.set(s.care, c);
    return c;
  }
  // 3.9.3: 3.9.2 기본 말씀의 글자 오류를 저장된 데이터에서도 고침 (사용자가 직접 쓴 말씀은 같은 오류일 때만)
  function fixVerses393(c) {
    const F = [["좇아가노라G. 사랑을 나타냄", "좇아가노라"], ["좇아가노라G. 사랑을 나", "좇아가노라"], ["이것이 그 러한가 하여", "이것이 그러한가 하여"], ["하나님을 아는 것에 자 라게 하시고", "하나님을 아는 것에 자라게 하시고"]];
    for (const v of (c.verses || [])) { if (!v || typeof v.text !== 'string') continue; let t = v.text; for (const [a, b] of F) t = t.split(a).join(b); if (t !== v.text) v.text = t; }
  }
  // 3.9.2 새가족 과정: 새가족 교육 4주 → 새사귐 8주 → 프렌즈.
  // 기존 '새사귐반 4주(class)' 출석은 새 과정에 합산하지 않고 '이전 기록' 단계로 남김
  // (기록이 있는 분에게만 보이고, 꼭 거칠 단계가 아니며, 다음 단계를 막지 않음).
  // 사용자가 고친 문구·말씀·단계는 그대로 두고 없는 것만 더함. 한 번 저장되면(nf392) 다시 하지 않음.
  function migrateNf392(c) {
    const st = c.stages = clone(c.stages), byKey = k => st.find(x => x.key === k), def = k => clone(STAGES.find(x => x.key === k));
    const old = byKey('class');
    if (old && !old.legacy) Object.assign(old, { name: '기존 새사귐반 4주 (이전 기록)', optional: true, legacy: true, days: null });
    const fr = byKey('friends');
    if (fr) { if (fr.name === '프렌즈 입방') fr.name = '프렌즈'; if (fr.tpl === '새사귐반 수료') fr.tpl = '새사귐 수료'; if (+fr.days === 42) fr.days = 98; }
    const insertAt = (stage, i) => st.splice(Math.max(0, Math.min(i, st.length)), 0, stage);
    const idx = k => st.findIndex(x => x.key === k);
    if (!byKey('education')) insertAt(def('education'), idx('class') >= 0 ? idx('class') : idx('chat') >= 0 ? idx('chat') + 1 : st.length);
    if (!byKey('fellowship')) insertAt(def('fellowship'), idx('class') >= 0 ? idx('class') + 1 : idx('education') + 1);
    if (!byKey('friends')) insertAt(def('friends'), idx('fellowship') + 1);
    const g = byKey('group'); if (g && +g.days === 70) g.days = 105;
    const se = byKey('settle'); if (se && +se.days === 84) se.days = 119;
    const NEW_EV = ['새가족 교육 안내', '새가족 교육 수료', '새사귐 안내', '새사귐 수료'];
    c.templates = clone(c.templates || []); c.verses = clone(c.verses || []);
    for (const t of DEF.templates) if (NEW_EV.includes(t.event) && !c.templates.some(x => x.id === t.id || x.event === t.event)) c.templates.push(clone(t));
    for (const v of DEF.verses) if (NEW_EV.includes(v.sit) && !c.verses.some(x => x.sit === v.sit && x.ref === v.ref)) c.verses.push(clone(v));
    c.nf392 = true;
  }
  const groupWord = st => settings(st).groupName || '소그룹';
  const stageName = (st, s) => String(s.name || '').replace(/\{소그룹\}/g, groupWord(st));
  const signature = c => c.signature || ([c.church, c.dept, c.minister].filter(Boolean).join(' ') ? [c.church, c.dept, c.minister].filter(Boolean).join(' ') + ' 드림' : '');

  // ── 날짜 ──
  function parseBirth(v) {
    const s = String(v == null ? '' : v).trim(); if (!s) return '';
    if (/^\d{5}(\.\d+)?$/.test(s)) { const n = Math.floor(+s); if (n > 1000 && n < 80000) { const d = new Date(Date.UTC(1899, 11, 30) + n * 86400000); return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`; } }
    let m = /^(\d{4})(\d{2})(\d{2})$/.exec(s);
    if (!m) m = /^(\d{4})\s*[.\-/년]\s*(\d{1,2})\s*[.\-/월]\s*(\d{1,2})/.exec(s);
    if (!m) { const k = /^(\d{2})[.\-/](\d{1,2})[.\-/](\d{1,2})$/.exec(s); if (k) m = [0, (+k[1] > 30 ? '19' : '20') + k[1], k[2], k[3]]; }
    if (!m) return '';
    const y = +m[1], mo = +m[2], d = +m[3];
    if (mo < 1 || mo > 12 || d < 1 || d > 31) return '';
    return `${y}-${pad(mo)}-${pad(d)}`;
  }
  function birthdayIn(p, year) {
    const b = /^(\d{4})-(\d{2})-(\d{2})$/.exec(p && p.birth || ''); if (!b) return null;
    const mo = +b[2], d = +b[3];
    if (p.lunar && Lunar) { const r = Lunar.toSolar(year, mo, d, false); return r ? `${r.y}-${pad(r.m)}-${pad(r.d)}` : null; }
    if (mo === 2 && d === 29) { const leap = new Date(year, 1, 29).getMonth() === 1; return `${year}-02-${leap ? 29 : 28}`; }
    return `${year}-${pad(mo)}-${pad(d)}`;
  }
  function nextBirthday(p, today) {
    const y = +today.slice(0, 4);
    for (const yy of [y - 1, y, y + 1]) { const b = birthdayIn(p, yy); if (b && b >= today) return b; }
    return null;
  }
  // 만 나이 (음력이면 올해 양력 생일이 지났는지로)
  function age(p, today) {
    const b = /^(\d{4})-(\d{2})-(\d{2})$/.exec(p && p.birth || ''); if (!b) return null;
    const by = +b[1]; if (by < 1900) return null;
    const ty = +today.slice(0, 4);
    const bd = birthdayIn(p, ty) || `${ty}-${b[2]}-${b[3]}`;
    return ty - by - (today < bd ? 1 : 0);
  }
  function milestone(years, c) {
    const k = c.milestoneMode === '만 나이' ? years : years + 1;
    return { 60: '육순', 61: '환갑', 66: '미수(美壽)', 70: '칠순', 77: '희수', 80: '팔순', 88: '미수(米壽)', 90: '구순', 99: '백수', 100: '상수' }[k] || '';
  }
  // 같은 날짜가 from~to 안에 몇 번 오는지 (해마다)
  function occurrences(base, from, to) {
    const out = [], m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(base || ''); if (!m) return out;
    for (let y = +from.slice(0, 4); y <= +to.slice(0, 4); y++) {
      let d = `${y}-${m[2]}-${m[3]}`;
      if (m[2] === '02' && m[3] === '29' && new Date(y, 1, 29).getMonth() !== 1) d = `${y}-02-28`;
      if (d >= from && d <= to) out.push({ date: d, years: y - +m[1] });
    }
    return out;
  }

  // ── 사람 ──
  function gender(p) { const g = String(p && p.gender || '').trim(); return /^(여|여자|여성|f|female)$/i.test(g) ? '여' : /^(남|남자|남성|m|male)$/i.test(g) ? '남' : g.slice(0, 2); }
  function meta(p, today) { const a = age(p, today || ymd(new Date())), g = gender(p); return [a != null ? a + '세' : '', g].filter(Boolean).join(' · '); }
  const titleOf = (p, c) => (p && p.title || '').trim() || c.basicTitle || '성도';
  // (3.5) 문자에서만 쓰는 기본 직분: 원로장로·은퇴권사·서리집사·부목사·교육전도사 → 장로·권사·집사·목사·전도사
  const BASE_TITLES = ['전도사', '목사', '장로', '권사', '집사'];
  function shortTitle(t) { t = String(t || '').trim().replace(/님$/, ''); const b = BASE_TITLES.find(x => t.includes(x)); return b || t; }
  const msgTitle = (p, c) => (c.msgBaseTitle === false ? titleOf(p, c) : shortTitle(titleOf(p, c))).replace(/님$/, '');
  function honorMsg(p, c) { c = c || DEFAULTS; return `${(p && p.name || '').trim()} ${msgTitle(p, c)}님`; }
  function honor(p, c) { c = c || DEFAULTS; return `${(p && p.name || '').trim()} ${titleOf(p, c).replace(/님$/, '')}님`; }
  function ageTags(p, c, today) { const a = age(p, today); if (a == null) return []; const t = []; if (a >= c.oldAge) t.push('고령 어르신'); if (a >= c.elderAge) t.push('어르신'); return t; }
  function allTags(p, c, today) { const t = (p.tags || []).slice(); if (p.nc && (p.nc.status || '진행') === '진행' && !t.includes('새가족')) t.push('새가족'); return t.concat(ageTags(p, c, today)); }
  const hhKey = p => ((p.householder || p.name || '') + '|' + (p.address || '')).trim();

  // 마지막으로 돌본 날 (심방·연락·명단의 최근심방일)
  function touchIndex(state) {
    const T = {};
    const put = (id, date, kind) => { if (!id || !date) return; const d = date.slice(0, 10); if (!T[id] || T[id].date < d) T[id] = { date: d, kind }; };
    for (const v of state.visits || []) put(v.personId, v.date, '심방');
    for (const c of state.contacts || []) put(c.personId, c.date, c.kind || '연락');
    for (const p of state.people || []) if (p.lastVisitExt) put(p.id, p.lastVisitExt, '심방(명단)');
    return T;
  }

  // ── 새가족 단계 ──
  function stageRow(state, p, today, c) {
    c = c || settings(state.settings);
    const nc = p.nc, reg = nc.start || p.registered || today;
    let block = false;
    const hasRec = k => (nc.done && nc.done[k]) || ((nc.sessions || {})[k] || []).length;
    const st = c.stages.filter(s => !s.legacy || hasRec(s.key)).map(s => {
      const cell = (nc.done || {})[s.key];
      const due = s.days != null && s.days !== '' ? addDays(reg, +s.days) : '';
      const o = { key: s.key, name: stageName(state.settings, s), due, sessions: +s.sessions || 0, optional: !!s.optional, tpl: s.tpl || '', attended: [], done: '', state: 'wait' };
      if (cell === 'skip') { o.done = 'skip'; o.state = 'skip'; block = false; return o; }
      if (o.sessions) { o.attended = ((nc.sessions || {})[s.key] || []).slice().sort((a, b) => a - b); o.done = o.attended.length >= o.sessions ? (cell || 'Y') : ''; }
      else o.done = cell || '';
      if (o.done) o.state = 'done';
      else if (block && !s.legacy) o.state = 'locked';
      else if (due && due < today) o.state = 'late';
      else if (due && daysBetween(today, due) <= 7) o.state = 'soon';
      if (!s.legacy) block = !!o.sessions && !o.done && !o.optional;   // 이전 기록 단계는 앞뒤 잠금에 끼어들지 않음
      return o;
    });
    const next = st.find(x => !x.done && x.state !== 'locked');
    return { p, reg, weeks: Math.max(0, Math.floor(daysBetween(reg, today) / 7)), status: nc.status || '진행', stages: st, next,
      late: st.some(x => x.state === 'late'), doneCount: st.filter(x => x.done).length };
  }
  function newcomers(state, today) { const c = settings(state.settings); return (state.people || []).filter(p => p.nc).map(p => stageRow(state, p, today, c)).sort((a, b) => (b.late - a.late) || (a.reg < b.reg ? 1 : -1)); }

  // ── 날짜별 챙길 일 ──
  const FOLLOW = { '별세': ['followDeath', '장례 후 위로', '별세'], '입원·수술': ['followHosp', '문안', ''], '이사': ['followMove', '이사 후 심방', '이사'] };
  function items(state, today) {
    const c = settings(state.settings), done = state.careDone || {};
    const from = addDays(today, -c.pastDays), to = addDays(today, c.previewDays), inWin = d => d >= from && d <= to;
    const out = [], byId = new Map((state.people || []).map(p => [p.id, p]));
    for (const p of state.people || []) {
      if (p.hidden) continue;
      if (p.birth) {
        const by = +p.birth.slice(0, 4);
        for (let y = +from.slice(0, 4); y <= +to.slice(0, 4); y++) {
          const d = birthdayIn(p, y); if (!d || !inWin(d)) continue;
          const yrs = y - by;
          out.push({ type: '생일', p, date: d, years: yrs, lunar: !!p.lunar, detail: yrs > 0 && by > 1900 ? `만 ${yrs}세` : '', milestone: yrs > 0 ? milestone(yrs, c) : '' });
        }
      }
      if (p.wedding) for (const o of occurrences(p.wedding, from, to)) if (o.years > 0) out.push({ type: '결혼기념일', p, date: o.date, years: o.years, detail: o.years + '주년' });
    }
    for (const e of state.careEvents || []) {
      const p = byId.get(e.personId) || { id: e.personId || '', name: e.name || '' };
      const memo = e.text ? ' · ' + e.text : '', f = FOLLOW[e.kind];
      if (inWin(e.date)) out.push({ type: e.kind === '별세' ? '장례' : e.kind, p, date: e.date, detail: e.text || '', eventId: e.id });
      if (f) for (const n of nums(c[f[0]])) { const d = addDays(e.date, n); if (inWin(d)) out.push({ type: f[1], p, date: d, detail: `${f[2] || e.kind} ${n}일째${memo}`, eventId: e.id }); }
      if (e.kind === '별세' || e.kind === '개업' || e.kind === '기타') for (const o of occurrences(e.date, from, to)) if (o.years > 0)
        out.push({ type: e.kind === '별세' ? '기일' : e.kind === '개업' ? '개업 기념' : '기념일', p, date: o.date, detail: o.years + (e.kind === '별세' ? '주기' : '주년') + memo, eventId: e.id });
    }
    for (const it of out) { it.key = `${it.type}|${it.p.id || it.p.name}|${it.date}`; it.done = !!done[it.key]; it.dday = daysBetween(today, it.date); it.tags = it.p.id ? allTags(it.p, c, today) : []; }
    out.sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : (a.p.name || '').localeCompare(b.p.name || '', 'ko'));
    return out;
  }
  function elders(state, today, T) {
    const c = settings(state.settings); T = T || touchIndex(state);
    if (!(c.elderCycle > 0)) return { cycle: 0, min: c.oldAge, list: [] };
    const list = [];
    for (const p of state.people || []) {
      if (p.hidden) continue;
      const a = age(p, today); if (a == null || a < c.oldAge) continue;
      const t = T[p.id], days = t ? daysBetween(t.date, today) : null;
      if ((days == null || days >= c.elderCycle) && !(state.careSnooze || {})[p.id + ':elder']) list.push({ p, age: a, last: t, days, done: !!(state.careDone || {})[`어르신|${p.id}|${today}`] });
    }
    list.sort((a, b) => (b.days == null ? 9999 : b.days) - (a.days == null ? 9999 : a.days) || b.age - a.age);
    return { cycle: c.elderCycle, min: c.oldAge, list };
  }
  function households(state, today, T) {
    T = T || touchIndex(state);
    const H = new Map();
    for (const p of state.people || []) {
      if (p.hidden) continue;
      const k = hhKey(p);
      if (!H.has(k)) H.set(k, { key: k, headName: p.householder || p.name, members: [], group: p.group, last: null });
      const h = H.get(k); h.members.push(p);
      const t = T[p.id]; if (t && (!h.last || t.date > h.last.date)) h.last = t;
    }
    for (const h of H.values()) {
      h.head = h.members.find(m => m.name === h.headName) || h.members[0];
      h.phone = (h.head && h.head.phone) || (h.members.find(m => m.phone) || {}).phone || '';
      h.days = h.last ? daysBetween(h.last.date, today) : null;
    }
    return [...H.values()];
  }
  function overdue(state, today, T) {
    const c = settings(state.settings), snooze = state.careSnooze || {};
    if (!(c.visitCycleDays > 0)) return { cycle: 0, list: [] };
    const list = households(state, today, T).filter(h => (h.days == null || h.days >= c.visitCycleDays) && !(snooze['hh:' + h.key] >= today));
    list.sort((a, b) => a.days == null && b.days == null ? a.headName.localeCompare(b.headName, 'ko') : a.days == null ? 1 : b.days == null ? -1 : b.days - a.days);
    return { cycle: c.visitCycleDays, list };
  }
  function tagged(state, today, T) {
    const c = settings(state.settings); T = T || touchIndex(state);
    const td = {}; for (const t of c.tags) td[t.name] = +t.days || 0;
    const out = [];
    for (const p of state.people || []) {
      const tags = (p.tags || []).filter(x => td[x] > 0); if (!tags.length || p.hidden) continue;
      const need = Math.min(...tags.map(x => td[x])), t = T[p.id], days = t ? daysBetween(t.date, today) : null;
      const sn = (state.careSnooze || {})[p.id + ':tag'];
      if ((days == null || days >= need) && !(sn && sn >= today)) out.push({ p, tag: tags.join('·'), need, last: t, days });
    }
    out.sort((a, b) => (b.days == null ? 1e9 : b.days) - (a.days == null ? 1e9 : a.days));
    return out;
  }
  function board(state, today) {
    const T = touchIndex(state);
    const it = items(state, today), el = elders(state, today, T), od = overdue(state, today, T), tg = tagged(state, today, T), nf = newcomers(state, today);
    const nfOpen = nf.filter(r => r.status === '진행');
    const counts = {
      items: it.filter(i => !i.done).length, todayItems: it.filter(i => !i.done && i.dday === 0).length, missed: it.filter(i => !i.done && i.dday < 0).length,
      birthdays: it.filter(i => i.type === '생일' && !i.done && i.dday >= 0).length, birthdaysToday: it.filter(i => i.type === '생일' && !i.done && i.dday === 0).length,
      elders: el.list.filter(x => !x.done).length, overdue: od.list.length, tagged: tg.length,
      newcomers: nfOpen.length, stalled: nfOpen.filter(r => r.late).length
    };
    counts.today = counts.todayItems + counts.missed + counts.stalled + counts.tagged;
    return { items: it, elders: el, overdue: od, tagged: tg, newcomers: nf, counts };
  }
  function summaryLine(b) {
    const k = b.counts, parts = [];
    if (k.birthdaysToday) parts.push(`오늘 생일 ${k.birthdaysToday}명`); else if (k.birthdays) parts.push(`생일 ${k.birthdays}명`);
    const other = k.items - k.birthdays - k.missed; if (other > 0) parts.push(`기념일·문안 ${other}건`);
    if (k.missed) parts.push(`놓친 것 ${k.missed}건`);
    if (k.tagged) parts.push(`돌봄 연락 ${k.tagged}명`);
    if (k.elders) parts.push(`어르신 안부 ${k.elders}분`);
    if (k.stalled) parts.push(`새가족 늦어짐 ${k.stalled}명`); else if (k.newcomers) parts.push(`새가족 ${k.newcomers}명 정착 중`);
    if (k.overdue) parts.push(`오래 못 뵌 가정 ${k.overdue}`);
    return parts.join(' · ');
  }
  function dueAlert(state, now) {
    const c = settings(state.settings);
    if (!c.alertOn) return null;
    const today = ymd(now), [h, m] = (c.alertTime || '09:00').split(':').map(Number), cur = now.getHours() * 60 + now.getMinutes();
    if ((state.careAlerted || {})[today] || cur < h * 60 + m || cur > h * 60 + m + 180) return null;
    const b = board(state, today);
    return { date: today, line: summaryLine(b), board: b };
  }
  // 출근 점검 창·오늘 화면용 짧은 목록
  const ITEM_EVENT = { '장례': '조문', '퇴원': '퇴원 축하', '결혼': '결혼 축하', '입학·졸업': '입학·졸업 축하', '군입대': '군입대 격려', '임직': '임직 축하', '세례': '세례 축하', '어르신': '어르신 안부', '생일': '생일', '결혼기념일': '결혼기념일', '장례 후 위로': '위로', '기일': '위로', '문안': '문안', '입원·수술': '문안', '개업': '개업 축하', '개업 기념': '개업 축하', '이사': '이사 축하', '이사 후 심방': '이사 축하', '출산': '출산 축하', '가정': '오랜만의 안부' };
  const TAG_EVENT = { '환우': '문안', '유족': '위로', '출산': '출산 축하', '수험생': '수능 응원', '이사': '이사 축하', '군복무': '군입대 격려', '장기결석': '결석 안부', '새가족': '새가족 안부' };
  function brief(state, today, max) {
    const b = board(state, today), out = [], c = settings(state.settings), nm = p => `${p.name}${p.title ? ' ' + p.title : ''}`;
    const it = (x, why) => out.push({ pid: x.p.id, name: nm(x.p), meta: meta(x.p, today), ev: ITEM_EVENT[x.type], why });
    // 오늘 → 내일 → 상황태그 안부 → 새가족 늦어짐 → 놓친 것 순서
    for (const x of b.items.filter(i => !i.done && i.dday === 0)) it(x, `오늘 ${x.type}${x.milestone ? ' · ' + x.milestone : ''}`);
    for (const x of b.items.filter(i => !i.done && i.dday === 1)) it(x, `내일 ${x.type}`);
    for (const x of b.tagged) out.push({ pid: x.p.id, name: nm(x.p), meta: meta(x.p, today), ev: TAG_EVENT[x.tag.split('·')[0]] || '오랜만의 안부', why: `${x.tag} · ${x.days == null ? '연락 기록 없음' : x.days + '일 전 연락'}` });
    for (const r of b.newcomers.filter(r => r.status === '진행' && r.late)) { const s = r.stages.find(x => x.state === 'late'); out.push({ pid: r.p.id, name: nm(r.p), meta: meta(r.p, today), ev: s && s.tpl, why: `새가족 ${s ? s.name : ''} 늦어짐` }); }
    for (const x of b.items.filter(i => !i.done && i.dday < 0)) it(x, `${-x.dday}일 지난 ${x.type}`);
    const n = max || 6;
    return { items: out.slice(0, n), more: Math.max(0, out.length - n), line: summaryLine(b) };
  }

  // ── 문자 ──
  const DATED = { '생일': '생일', '결혼기념일': '결혼기념일' };
  const EV_FIRST = ['생일', '결혼기념일', '어르신 안부', '새가족 환영', '문안', '위로', '조문', '오랜만의 안부'];
  const EV_GROUPS = [
    ['자주', ['생일', '결혼기념일', '어르신 안부', '문안', '위로', '오랜만의 안부']],
    ['자녀·가정', ['자녀 수능 응원', '수능 후 격려', '자녀 합격 축하', '자녀 입학 축하', '자녀 졸업 축하', '자녀 취업 축하', '자녀 결혼 축하', '손주 출생 축하', '자녀 군입대', '자녀 전역 축하', '출산 축하', '결혼 축하', '이사 축하']],
    ['일·학업', ['취업 축하', '승진 축하', '이직·새 출발', '구직 중 격려', '시험 응원', '사업 격려', '개업 축하', '퇴직 감사', '은퇴 축하', '입학·졸업 축하', '취업·승진 축하', '수능 응원', '군입대 격려', '전역 축하']],
    ['건강·위로', ['수술 앞둔 기도', '수술 후 회복', '투병 격려', '검사 결과 기다림', '퇴원 축하', '회복 감사', '조문', '어려움 격려']],
    ['새가족', ['새가족 환영', '첫 주 인사', '2주 안부', '단톡방 안내', '한 달 안부', '새가족 교육 안내', '새가족 교육 수료', '새사귐 안내', '새사귐 중간 격려', '새사귐 수료', '소그룹 연결', '정착 확인', '새가족 결석 안부', '기도제목 묻기', '사랑방 권유', '새가족 가정 안부', '새가족 안부']],
    ['교회·목양', ['결석 안부', '기도 약속', '감사 인사', '심방 약속', '계절 안부', '사랑방 모임 안내', '특별새벽기도 초대', '임직 축하', '세례 축하']],
    ['절기', ['새해', '설날', '부활절', '어버이날', '맥추감사', '추석', '추수감사', '성탄', '송구영신']]
  ];
  function eventGroups(c) { const all = events(c), used = new Set(); const out = EV_GROUPS.map(([g, xs]) => [g, xs.filter(e => all.includes(e) && !used.has(e) && used.add(e))]).filter(g => g[1].length);
    const rest = all.filter(e => !used.has(e)); if (rest.length) out.push(['직접 만든 것', rest]); return out; }
  function events(c) { const s = new Set(), out = []; for (const t of c.templates) if (!s.has(t.event)) { s.add(t.event); out.push(t.event); } return EV_FIRST.filter(e => s.has(e)).concat(out.filter(e => !EV_FIRST.includes(e))); }
  function variants(c, ev) { return c.templates.filter(t => t.event === ev); }
  function pickTemplate(c, ev, tags, tplId) {
    const ts = c.templates.filter(t => t.event === ev);
    if (tplId) { const t = ts.find(x => x.id === tplId); if (t) return t; }
    for (const tg of tags || []) { const t = ts.find(x => x.tag === tg); if (t) return t; }
    return ts.find(t => !t.tag) || ts[0] || null;
  }
  function versesFor(c, ev, tags) {
    const V = c.verses.filter(v => v.text && String(v.text).trim()), sit = ev || '기본'; tags = tags || [];  // (3.6) 본문 없는 구절은 건너뜀
    for (const t of tags) { const l = V.filter(v => v.sit === sit && v.tag === t); if (l.length) return l; }
    let l = V.filter(v => v.sit === sit && !v.tag); if (l.length) return l;
    for (const t of tags) { l = V.filter(v => v.sit === '기본' && v.tag === t); if (l.length) return l; }
    return V.filter(v => v.sit === '기본' && !v.tag);
  }
  const hash = t => { let h = 0; for (let i = 0; i < t.length; i++) h = (h * 31 + t.charCodeAt(i)) >>> 0; return h; };
  // verse: { mode: 'auto'(골고루)|'one'(하나로)|'none'(빼기), pick: 말씀 id }
  function pickVerse(c, ev, p, tags, verse) {
    const m = (verse && verse.mode) || 'auto';
    if (m === 'none') return null;
    if (verse && verse.v && verse.v.text) return verse.v;
    if (m === 'one') { const v = c.verses.find(x => x.id === verse.pick); if (v && v.text) return v; }
    const l = versesFor(c, ev, tags); return l.length ? l[hash((p.name || '') + ev) % l.length] : null;
  }
  const verseLine = v => `“${v.text}” (${v.ref})`;
  function applyVerse(text, v) {
    if (text.includes('{말씀}')) return v ? text.replace(/\{말씀\}/g, verseLine(v)) : text.replace(/\n?[ \t]*\{말씀\}[ \t]*/g, '');
    if (!v) return text;
    const ls = text.split('\n');
    if (ls.length > 1 && /^\s*-/.test(ls[ls.length - 1])) { ls.splice(ls.length - 1, 0, verseLine(v)); return ls.join('\n'); }
    return text + '\n' + verseLine(v);
  }
  // 문구 채우기 — mode 'house'면 "OOO 집사님 가정"
  function fill(text, p, st, opt) {
    const c = settings(st), o = opt || {}, head = o.head || p;
    const family = `${head.name} ${msgTitle(head, c)}님 가정`;
    const sig = signature(c);
    const map = { '이름': p.name || '', '직분': msgTitle(p, c), '호칭': o.mode === 'house' ? family : honorMsg(p, c), '가정': family, '교회': c.church || '우리 교회', '부서': c.dept || '',
      '보내는사람': c.minister || '', '서명': sig, '보내는이': sig, '소그룹': p.group || c.groupName, '사랑방': p.group || c.groupName };
    let out = String(text || '').replace(/\{([^{}]+)\}/g, (all, k) => k in map ? map[k] : (k === '말씀' ? all : all));
    if (!sig) out = out.replace(/\n[ \t]*-[ \t]*(?=\n|$)/g, '');
    return out.trim();
  }
  function message(state, ev, p, opt) {
    const c = settings(state.settings), o = opt || {}, tags = o.tags || allTags(p, c, o.today || ymd(new Date()));
    const base = ev === '__custom' ? (o.custom || '') : ((pickTemplate(c, ev, tags, o.tplId) || {}).text || '');
    return applyVerse(fill(base, p, state.settings, o), pickVerse(c, ev === '__custom' ? '기본' : ev, p, tags, o.verse));
  }
  const sentKey = (ev, id, today) => `문자|${ev === '__custom' ? '직접' : ev}|${(today || ymd(new Date())).slice(0, 4)}|${id}`;

  // ── 보낼 대상 (조건 묶음) ──
  function matchRule(p, r, ctx) {
    if (!r) return true;
    if (r.exclude && r.exclude.includes(p.id)) return false;
    if (r.include && r.include.includes(p.id)) return true;
    const has = ['titles', 'groups', 'tags'].some(k => r[k] && r[k].length) || r.ageMin || r.ageMax || r.gender || r.lastDays || r.nf;
    if (!has) return false;
    const c = ctx.c, today = ctx.today;
    if (r.titles && r.titles.length && !r.titles.includes(titleOf(p, c))) return false;
    if (r.groups && r.groups.length && !r.groups.includes(p.group || '')) return false;
    if (r.tags && r.tags.length && !r.tags.some(t => allTags(p, c, today).includes(t))) return false;
    const a = age(p, today);
    if (r.ageMin !== '' && r.ageMin != null && (a == null || a < +r.ageMin)) return false;
    if (r.ageMax !== '' && r.ageMax != null && (a == null || a > +r.ageMax)) return false;
    if (r.gender && gender(p) !== r.gender) return false;
    if (r.lastDays) { const t = ctx.T[p.id], d = t ? daysBetween(t.date, today) : null; if (d == null) { if (r.noRecord === false) return false; } else if (d < +r.lastDays) return false; }
    if (r.nf && !(p.nc && (p.nc.status || '진행') === '진행')) return false;
    return true;
  }
  function ruleSummary(r) {
    if (!r) return '전체 명단';
    const a = [];
    if (r.titles && r.titles.length) a.push(r.titles.join('·'));
    if (r.groups && r.groups.length) a.push(r.groups.join('·'));
    if (r.tags && r.tags.length) a.push('#' + r.tags.join(' #'));
    if (r.ageMin || r.ageMax) a.push(`${r.ageMin ? '만 ' + r.ageMin + '세 이상' : ''}${r.ageMin && r.ageMax ? ' ~ ' : ''}${r.ageMax ? r.ageMax + '세 이하' : ''}`);
    if (r.gender) a.push(r.gender === '남' ? '남성' : '여성');
    if (r.lastDays) a.push(`${r.lastDays}일 넘게 연락 없음`);
    if (r.nf) a.push('정착 중인 새가족');
    if (r.include && r.include.length) a.push(`직접 추가 ${r.include.length}명`);
    if (r.exclude && r.exclude.length) a.push(`제외 ${r.exclude.length}명`);
    return a.join(' · ') || '조건 없음';
  }
  // 받는 분 목록 — o: { event, mode:'person'|'house', group, tag, rule, all(날짜 행사도 전체 명단), verse, custom, edits }
  function recipients(state, today, o) {
    const c = settings(state.settings), T = touchIndex(state), ctx = { c, today, T };
    const people = (state.people || []).filter(p => !p.hidden);
    const okP = p => (!o.group || p.group === o.group) && (!o.tag || allTags(p, c, today).includes(o.tag)) && matchRule(p, o.rule, ctx);
    const list = [], dated = DATED[o.event] && !o.all;
    if (dated) {
      const seen = new Set();
      for (const it of items(state, today).filter(i => i.type === DATED[o.event] && i.p.id)) {
        const p = it.p; if (seen.has(p.id) || !okP(p)) continue; seen.add(p.id);
        list.push({ id: p.id, p, label: p.name, title: titleOf(p, c), sub: [p.group, it.detail, it.milestone].filter(Boolean).join(' · '), phone: p.phone, tags: allTags(p, c, today), date: it.date, dday: it.dday,
          text: message(state, o.event, p, { verse: o.verse, custom: o.custom, today }) });
      }
    } else if (o.mode === 'house') {
      for (const h of households(state, today, T)) {
        const g = h.members;
        if (o.group && !g.some(p => p.group === o.group)) continue;
        if (o.rule && !g.some(p => matchRule(p, o.rule, ctx))) continue;
        const tags = [...new Set(g.flatMap(p => allTags(p, c, today)))];
        if (o.tag && !tags.includes(o.tag)) continue;
        const head = h.head;
        list.push({ id: 'hh:' + h.key, p: head, house: true, label: head.name, title: titleOf(head, c) + ' 가정', sub: g.map(p => p.name).join(', '), phone: h.phone, tags,
          text: message(state, o.event, head, { mode: 'house', head, tags, verse: o.verse, custom: o.custom, today }) });
      }
    } else {
      for (const p of people) if (okP(p)) list.push({ id: p.id, p, label: p.name, title: titleOf(p, c), sub: p.group || '', phone: p.phone, tags: allTags(p, c, today),
        text: message(state, o.event, p, { verse: o.verse, custom: o.custom, today }) });
    }
    const sent = state.msgSent || {}, cc = settings(state.settings);
    for (const r of list) {
      r.key = sentKey(o.event, r.id, today); r.sent = !!sent[r.key];
      const vv = o.vper && o.vper[r.key];
      if (vv || o.tplId) r.text = message(state, o.event, r.p, { mode: r.house ? 'house' : 'person', head: r.p, tags: r.tags, verse: vv ? (vv === 'none' ? { mode: 'none' } : { v: vv }) : o.verse, custom: o.custom, today, tplId: o.tplId });
      r.verse = vv ? (vv === 'none' ? null : vv) : pickVerse(cc, o.event === '__custom' ? '기본' : o.event, r.p, r.tags, o.verse);
      if (o.edits && o.edits[r.key] != null) r.text = o.edits[r.key];
    }
    return list;
  }
  // 문자 길이 (한글 2바이트) — 90바이트 넘으면 장문(LMS)
  const smsBytes = t => { let n = 0; for (const ch of String(t || '')) n += ch.charCodeAt(0) > 127 ? 2 : 1; return n; };
  const isMobile = ph => /^01[016789]\d{7,8}$/.test(String(ph || '').replace(/\D/g, ''));
  // 맥 '메시지' 앱으로 차례대로 보내는 AppleScript
  function appleScript(list, title) {
    const q = t => '"' + String(t).replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\r/g, '').split('\n').join('" & linefeed & "') + '"';
    const intl = p => { const d = String(p).replace(/\D/g, ''); return d.charAt(0) === '0' ? '+82' + d.slice(1) : d; };
    return `-- Shepherd's Desk · ${title || '문자'} ${list.length}건\nset msgList to {}\n` + list.map(x => `set end of msgList to {${q(intl(x.phone))}, ${q(x.text)}, ${q(x.label)}}`).join('\n') +
      `\nset sentCount to 0\nset failNames to {}\ntell application "Messages"\n\tset svc to missing value\n\ttry\n\t\tset svc to 1st account whose service type = SMS\n\tend try\n\tif svc is missing value then\n\t\ttry\n\t\t\tset svc to 1st account whose service type = iMessage\n\t\tend try\n\tend if\n\tif svc is missing value then error "메시지 앱에 로그인된 계정이 없습니다."\n` +
      `\trepeat with m in msgList\n\t\ttry\n\t\t\tset p to participant (item 1 of m) of svc\n\t\t\tsend (item 2 of m) to p\n\t\t\tset sentCount to sentCount + 1\n\t\ton error\n\t\t\tset end of failNames to (item 3 of m)\n\t\tend try\n\t\tdelay 1.5\n\tend repeat\nend tell\nset AppleScript's text item delimiters to ","\nreturn (sentCount as text) & "|" & (failNames as text)\n`;
  }

  // 3.0·3.1의 새가족 기록(현재 단계 하나) → 3.2 (단계마다 완료 날짜)
  function migratePerson(p) {
    if (TAG_RENAME && p.tags) p.tags = p.tags.map(t => TAG_RENAME[t] || t);
    const nc = p.nc; if (!nc || nc.done) return p;
    const order = ['reg', 'chat', 'class', 'friends', 'group'], map = { reg: 'call', chat: 'chat', class: 'class', friends: 'friends', group: 'group' };
    const i = order.indexOf(nc.stage), done = {}, log = nc.log || {};
    order.forEach((k, j) => { if (j < i || (k === 'group' && i === 4)) done[map[k]] = log[order[j + 1]] || log[k] || nc.start || ''; });
    if (nc.path === 'direct') done.friends = 'skip';
    const w = (nc.weeks || []).map((on, k) => on ? k + 1 : 0).filter(Boolean);
    p.nc = { start: nc.start || p.registered || '', status: nc.stopped ? '중단' : i === 4 ? '정착' : '진행', done, sessions: w.length ? { class: w } : {}, leader: p.guide || '', memo: '' };
    return p;
  }

  return { CV, DEFAULTS, settings, groupWord, stageName, signature, parseBirth, birthdayIn, nextBirthday, age, milestone, occurrences, gender, meta, titleOf, honor, honorMsg, shortTitle, ageTags, allTags, hhKey,
    touchIndex, stageRow, newcomers, items, elders, households, overdue, tagged, board, summaryLine, dueAlert, brief, ITEM_EVENT, TAG_EVENT, DATED, events, pickTemplate, versesFor, pickVerse,
    variants, eventGroups, verseLine, applyVerse, fill, message, sentKey, matchRule, ruleSummary, recipients, isMobile, smsBytes, appleScript, migratePerson, ymd, daysBetween, addDays };
});

return module.exports; })();
__mods["core"] = (function(){ var module = { exports: {} }, exports = module.exports; var require = __req;
// Shepherd's Desk — 순수 로직 (메인 프로세스와 테스트에서 함께 사용)
'use strict';
const Cal = require('../renderer/calendar.js');

const DAY_NAMES = ['일', '월', '화', '수', '목', '금', '토'];

function pad(n) { return String(n).padStart(2, '0'); }
function ymd(d) { return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; }
function hm(d) { return `${pad(d.getHours())}:${pad(d.getMinutes())}`; }
function local(d) { return `${ymd(d)}T${hm(d)}`; }
function parseLocal(s) {
  // 'YYYY-MM-DD' 또는 'YYYY-MM-DDTHH:mm' → 로컬 시각 Date
  const m = /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2}))?/.exec(s || '');
  if (!m) return null;
  return new Date(+m[1], +m[2] - 1, +m[3], m[4] ? +m[4] : 0, m[5] ? +m[5] : 0);
}
function addDays(d, n) { const x = new Date(d); x.setDate(x.getDate() + n); return x; }
function startOfDay(d) { return new Date(d.getFullYear(), d.getMonth(), d.getDate()); }
function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 8); }

function defaultState() {
  return {
    version: 1,
    settings: {
      commute: {
        // 0=일 … 6=토
        days: {
          0: { off: false, in: '07:30', out: '16:00' },
          1: { off: true, in: '09:00', out: '18:00' },
          2: { off: false, in: '09:00', out: '18:00' },
          3: { off: false, in: '09:00', out: '21:30' },
          4: { off: false, in: '09:00', out: '18:00' },
          5: { off: false, in: '09:00', out: '23:00' },
          6: { off: false, in: '09:00', out: '15:00' }
        },
        overrides: {},          // { 'YYYY-MM-DD': { off, in, out } } 특정한 날만 다르게
        repeatMin: 10,          // 확인 안 하면 몇 분 뒤 다시 물을지
        maxRepeat: 6            // 하루 최대 몇 번까지 다시 물을지
      },
      checks: {
        in: [
          '오늘 일정과 예배 확인',
          '오늘 심방 대상 준비 (지난 기록, 기도제목, 주소)',
          '어제 넘긴 할 일 확인',
          '연락할 성도 확인 (후속 돌봄 대상)',
          '설교·원고 마감 확인'
        ],
        out: [
          '오늘 심방 기록을 남겼는지',
          '통화·회의 메모 정리',
          '못 한 일은 내일로 넘기기',
          '내일 일정 확인',
          '오늘 만난 성도를 위해 기도하고 마무리'
        ]
      },
      followups: [
        { type: '환우', first: 3, next: 7, repeat: true, note: '회복까지 매주' },
        { type: '장례(유족)', first: 7, next: 30, repeat: false, note: '' },
        { type: '출산', first: 7, next: 0, repeat: false, note: '' },
        { type: '새가족', first: 7, next: 30, repeat: false, note: '' },
        { type: '이사', first: 14, next: 0, repeat: false, note: '' },
        { type: '학생', first: 14, next: 0, repeat: false, note: '시험 기간 전 연락' },
        { type: '개업', first: 30, next: 0, repeat: false, note: '' },
        { type: '사랑방', first: 30, next: 0, repeat: false, note: '' },
        { type: '기타', first: 0, next: 0, repeat: false, note: '' }
      ],
      eventLeadMin: 30,
      habits: [
        { id: 'h1', name: '성경 읽기', days: [0, 1, 2, 3, 4, 5, 6] },
        { id: 'h2', name: '묵상 원고', days: [1, 2, 3, 4, 5, 6] },
        { id: 'h3', name: '중보기도', days: [0, 1, 2, 3, 4, 5, 6] }
      ],
      calendars: [],          // 구글 캘린더 구독 [{id, name, url, color, enabled, alert}]
      showHolidays: true,
      showChurchYear: true,
      hiddenCats: [],         // 일정 화면에서 끈 분류
      dayStart: 5, dayEnd: 24,
      askVisitRecord: true,
      noteColorMode: 'auto', noteColorFixed: 'yellow', noteColorIdx: 0,
      verse: { text: '', ref: '' },   // (2.1) 직접 적는 말씀 — 2.2부터는 '내 구절'로 옮김
      scripture: { dailyPool: 'all', weeklyId: null, weeklySince: null, checkin: true },
      hotkey: 'CommandOrControl+Shift+M',
      openAtLogin: true,
      lockPeople: false,
      stickyOpacity: 0.85,
      care: require('./care.js').settings(null)
    },
    notes: [],
    events: [],
    todos: [],
    people: [],
    visits: [],
    checkins: {},  // { 'YYYY-MM-DD': { in: {done:[], completedAt, prompts, lastPrompt}, out: {...} } }
    habitLog: {},  // { 'YYYY-MM-DD': { habitId: true } }
    memory: {},        // { verseId: { stage, learnedAt, reviews: [], fav, lastPracticed } }
    memoryLog: {},     // { 'YYYY-MM-DD': { verseId: true } } 암송 연습한 날
    customVerses: [],  // 직접 넣은 구절 [{ id, ref, text, topic }]
    verseEdits: {},    // 본문 고침 { verseId: text }
    contacts: [],      // (3.0) 연락 기록 [{ id, personId, date, kind, note }]
    careSnooze: {},    // (3.0) 알림판에서 미룬 것 { 'personId:종류': '까지 날짜' }
    careAlerted: {},   // (3.0) 아침 돌봄 알림을 띄운 날
    careEvents: [],    // (3.2) 기념일·경조사 [{ id, personId, name, kind: 별세|입원·수술|이사|개업|출산|기타, date, text }]
    careDone: {},      // (3.2) 챙긴 항목 { '생일|personId|날짜': 시각 }
    msgSent: {}        // (3.2) 보낸 문자 { '문자|행사|해|대상': 시각 }
  };
}

// 저장된 상태에 새 기본값을 채워 넣기 (버전이 올라가도 기존 데이터 유지)
function migrate(s) {
  const d = defaultState();
  if (!s || typeof s !== 'object') return d;
  const out = Object.assign({}, d, s);
  out.settings = Object.assign({}, d.settings, s.settings || {});
  out.settings.commute = Object.assign({}, d.settings.commute, (s.settings || {}).commute || {});
  out.settings.commute.days = Object.assign({}, d.settings.commute.days, ((s.settings || {}).commute || {}).days || {});
  out.settings.checks = Object.assign({}, d.settings.checks, (s.settings || {}).checks || {});
  for (const k of ['notes', 'events', 'todos', 'people', 'visits']) if (!Array.isArray(out[k])) out[k] = [];
  if (!out.checkins || typeof out.checkins !== 'object') out.checkins = {};
  if (!out.habitLog || typeof out.habitLog !== 'object') out.habitLog = {};
  for (const k of ['memory', 'memoryLog', 'verseEdits']) if (!out[k] || typeof out[k] !== 'object') out[k] = {};
  if (!Array.isArray(out.customVerses)) out.customVerses = [];
  if (!Array.isArray(out.contacts)) out.contacts = [];
  for (const k of ['careSnooze', 'careAlerted']) if (!out[k] || typeof out[k] !== 'object') out[k] = {};
  out.settings.care = JSON.parse(JSON.stringify(require('./care.js').settings(out.settings)));
  for (const k of ['careEvents', 'obits']) if (!Array.isArray(out[k])) out[k] = [];
  if (!out.obitConf || typeof out.obitConf !== 'object') out.obitConf = { routes: {}, halls: {} };   // 4.2: 부고 — 교구별 정차지·장례식장
  for (const k of ['careDone', 'msgSent']) if (!out[k] || typeof out[k] !== 'object') out[k] = {};
  for (const p of out.people) require('./care.js').migratePerson(p);
  out.settings.scripture = Object.assign({}, d.settings.scripture, out.settings.scripture || {});
  // 2.1에서 적어 둔 '이번 주 붙잡을 말씀'은 내 구절로 옮김
  const ov = out.settings.verse;
  if (ov && ov.text && !out.customVerses.some(v => v.text === ov.text)) {
    const id = 'c' + Date.now().toString(36);
    out.customVerses.push({ id, ref: ov.ref || '내 말씀', text: ov.text, topic: '이번 주 붙잡을 말씀' });
    if (!out.settings.scripture.weeklyId) out.settings.scripture.weeklyId = id;
    out.settings.verse = { text: '', ref: '' };
  }
  // 1.x 일정 → 2.0 일정(끝 시각·분류·반복 알림 기록)
  for (const e of out.events) {
    if (!e.allDay && !e.end && e.start) e.end = local(new Date(parseLocal(e.start).getTime() + 60 * 60000));
    if (e.category == null) e.category = '';
    if (!e.notifiedOcc) { e.notifiedOcc = {}; if (e.notified && e.start) e.notifiedOcc[e.start.slice(0, 10)] = true; }
    if (!e.snooze) e.snooze = {};
  }
  return out;
}

// ── 출퇴근 일정 ─────────────────────────────────────────
function dayPlan(settings, date) {
  const c = settings.commute;
  const key = ymd(date);
  const base = c.days[date.getDay()] || { off: true };
  return Object.assign({}, base, (c.overrides || {})[key] || {});
}

function atTime(date, t) {
  const [h, m] = String(t || '00:00').split(':').map(Number);
  return new Date(date.getFullYear(), date.getMonth(), date.getDate(), h || 0, m || 0);
}

// 지금 물어봐야 할 점검이 있으면 'in' 또는 'out'을 돌려줌
function dueCheckin(state, now) {
  const plan = dayPlan(state.settings, now);
  if (plan.off) return null;
  const key = ymd(now);
  const rec = state.checkins[key] || {};
  const c = state.settings.commute;
  const inT = atTime(now, plan.in), outT = atTime(now, plan.out);
  const ok = (kind) => {
    const r = rec[kind] || {};
    if (r.completedAt || r.dismissed) return false;
    if ((r.prompts || 0) >= c.maxRepeat) return false;
    if (r.snoozeUntil && now < new Date(r.snoozeUntil)) return false;
    if (r.lastPrompt && !r.snoozeUntil && now - new Date(r.lastPrompt) < c.repeatMin * 60000) return false;
    return true;
  };
  if (now >= outT && ok('out')) return 'out';
  if (now >= inT && now < outT && ok('in')) return 'in';
  return null;
}

// ── 일정 알림 ───────────────────────────────────────────
function dueEvents(state, now) {
  // 오늘 앞뒤로 펼친 일정 가운데, 알림 시각이 지났고 아직 알리지 않은 것 (종일 일정은 알리지 않음)
  const lead = state.settings.eventLeadMin;
  const from = ymd(addDays(now, -1)), to = ymd(addDays(now, 1));
  return Cal.expand(state.events, from, to).filter(o => {
    if (o.allDay || o.done) return false;
    const ev = state.events.find(e => e.id === o.srcId); if (!ev) return false;
    if ((ev.notifiedOcc || {})[o.occDate]) return false;
    const st = parseLocal(o.start); if (!st) return false;
    const sz = (ev.snooze || {})[o.occDate];
    if (sz) return now >= new Date(sz) && now - st < 3 * 3600000;
    const l = o.lead != null ? o.lead : lead;
    return now >= new Date(st.getTime() - l * 60000) && now - st < 2 * 3600000;
  });
}

// (3.5) 일정에 연결된 성도들 — personIds가 있으면 그것, 없으면 예전 personId 하나
function evIds(e) {
  if (!e) return [];
  const a = Array.isArray(e.personIds) && e.personIds.length ? e.personIds : (e.personId ? [e.personId] : []);
  return [...new Set(a.filter(Boolean))];
}

// 심방 블록이 끝났는데 그날 심방 기록이 없으면 물어볼 대상
function dueVisitAsks(state, now) {
  if (!state.settings.askVisitRecord) return [];
  const today = ymd(now);
  return Cal.expand(state.events, today, today).filter(o => {
    if (o.allDay || !evIds(o).length || o.category !== '심방' || !o.end) return false;
    const ev = state.events.find(e => e.id === o.srcId); if (!ev) return false;
    if ((ev.visitAsked || {})[o.occDate]) return false;
    const en = parseLocal(o.end);
    if (!(now >= en && now - en < 3 * 3600000)) return false;
    return evIds(o).some(id => !state.visits.some(v => v.personId === id && v.date === o.occDate));
  });
}

// ── 오늘 요약 ───────────────────────────────────────────
function todaySummary(state, now) {
  const key = ymd(now);
  const events = Cal.expand(state.events, key, key).filter(o => !o.allDay);
  const open = state.todos.filter(t => !t.done);
  const overdue = open.filter(t => t.due && t.due < key);
  const today = open.filter(t => t.due === key);
  const followups = open.filter(t => t.follow && t.due && t.due <= key);
  const nodue = open.filter(t => !t.due);
  return { key, events, overdue, today, followups, nodue };
}

// ── 심방 후속 연락 ──────────────────────────────────────
function followupFor(settings, type) {
  return settings.followups.find(f => f.type === type) || null;
}

function makeFollowupTodo(person, visit, rule, stage, fromDate) {
  const days = stage === 1 ? rule.first : rule.next;
  if (!days) return null;
  const due = ymd(addDays(fromDate, days));
  const label = stage === 1 ? `${visit.type} 심방 후 안부 연락` : `${visit.type} 후속 연락 (${stage}차)`;
  return {
    id: uid(), text: `${person.name} ${person.title || ''} — ${label}`.replace(/\s+/g, ' ').trim(),
    due, done: false, carried: 0, personId: person.id, createdAt: new Date().toISOString(),
    follow: { visitId: visit.id, type: visit.type, stage }
  };
}

// 후속 할 일을 마쳤을 때 다음 후속 연락 만들기
function nextFollowup(state, todo, now) {
  if (!todo.follow) return null;
  const rule = followupFor(state.settings, todo.follow.type);
  if (!rule || !rule.next) return null;
  const stage = todo.follow.stage;
  if (stage >= 2 && !rule.repeat) return null;
  const person = state.people.find(p => p.id === todo.personId);
  const visit = state.visits.find(v => v.id === todo.follow.visitId);
  if (!person || !visit) return null;
  return makeFollowupTodo(person, visit, rule, stage + 1, now);
}

// ── 한국어 날짜·시간 알아듣기 ───────────────────────────
// "다음 주 화요일 2시 김OO 집사 심방", "내일 오후 3시 반", "11월 10일 14:00" 등
function parseKoreanDate(text, now = new Date()) {
  if (!text) return null;
  const t = text;
  let date = null, matched = [];
  const dayIdx = (ch) => DAY_NAMES.indexOf(ch);

  let m;
  if ((m = /(오늘|내일|모레|글피)/.exec(t))) {
    const off = { 오늘: 0, 내일: 1, 모레: 2, 글피: 3 }[m[1]];
    date = addDays(startOfDay(now), off); matched.push(m[0]);
  }
  if (!date && (m = /(이번\s*주|다음\s*주|담주|다다음\s*주)\s*([일월화수목금토])요일?/.exec(t))) {
    const week = /다다음/.test(m[1]) ? 2 : (/다음|담주/.test(m[1]) ? 1 : 0);
    const target = dayIdx(m[2]);
    // 한 주의 시작을 월요일로 봄 (일요일은 그 주의 마지막 날)
    const cur = (now.getDay() + 6) % 7, tgt = (target + 6) % 7;
    date = addDays(startOfDay(now), tgt - cur + 7 * week); matched.push(m[0]);
  }
  if (!date && (m = /(\d{1,2})\s*월\s*(\d{1,2})\s*일/.exec(t))) {
    date = new Date(now.getFullYear(), +m[1] - 1, +m[2]);
    if (date < startOfDay(now) && now - date > 60 * 86400000) date.setFullYear(date.getFullYear() + 1);
    matched.push(m[0]);
  }
  if (!date && (m = /(?:^|\s)(\d{1,2})\/(\d{1,2})(?=\s|$)/.exec(t))) {
    date = new Date(now.getFullYear(), +m[1] - 1, +m[2]);
    if (date < startOfDay(now) && now - date > 60 * 86400000) date.setFullYear(date.getFullYear() + 1);
    matched.push(m[0].trim());
  }
  if (!date && (m = /(?:^|[^가-힣])([일월화수목금토])요일/.exec(t))) {
    const target = dayIdx(m[1]);
    let diff = (target - now.getDay() + 7) % 7;
    date = addDays(startOfDay(now), diff); matched.push(m[1] + '요일');
  }

  // 시간
  let hour = null, min = 0;
  if ((m = /(\d{1,2}):(\d{2})/.exec(t))) {
    hour = +m[1]; min = +m[2]; matched.push(m[0]);
    const ap = /(오전|오후|저녁|밤|아침|새벽)\s*$/.exec(t.slice(0, m.index));
    if (ap && /오후|저녁|밤/.test(ap[1]) && hour < 12) hour += 12;
  } else if ((m = /(오전|오후|저녁|밤|아침|새벽)?\s*(\d{1,2})\s*시(?:\s*(반|(\d{1,2})\s*분))?/.exec(t))) {
    hour = +m[2];
    if (m[3] === '반') min = 30; else if (m[4]) min = +m[4];
    const ap = m[1];
    if (ap && /오후|저녁|밤/.test(ap) && hour < 12) hour += 12;
    // "2시"처럼 오전·오후가 없으면 1~7시는 오후로 봄 (목회 일정 기준)
    if (!ap && hour >= 1 && hour <= 7) hour += 12;
    matched.push(m[0].trim());
  }
  if (hour != null && hour > 23) hour = null;

  if (!date && hour == null) return null;
  if (!date) {
    date = startOfDay(now);
    if (hour != null && (hour < now.getHours() || (hour === now.getHours() && min <= now.getMinutes()))) date = addDays(date, 1);
  }
  const hasTime = hour != null;
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate(), hasTime ? hour : 9, hasTime ? min : 0);
  return { start: local(d), date: ymd(d), hasTime, matched };
}

// ── CSV ─────────────────────────────────────────────────
function parseCSV(text) {
  const rows = []; let row = [], cell = '', q = false;
  text = text.replace(/^\uFEFF/, '');
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) {
      if (ch === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; }
      else cell += ch;
    } else if (ch === '"') q = true;
    else if (ch === ',' || ch === '\t') { row.push(cell); cell = ''; }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      row.push(cell); rows.push(row); row = []; cell = '';
    } else cell += ch;
  }
  if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
  return rows.filter(r => r.some(c => String(c).trim() !== ''));
}

// 표를 성도 목록으로 바꾸기 — 교회 시스템 명단(교구 양식)과 샘플 양식 둘 다
// 제목 줄은 '이름' 칸이 있는 줄을 찾음 (맨 위 "○교구" 같은 줄은 건너뜀)
const COLS = {
  name: ['이름', '성명', 'name'],
  title: ['교회직분', '직분', 'title'],
  role: ['그룹직책', '직책', '역할'],
  group: ['소속(주요항목)', '소속', '사랑방', '목장', '구역', '소그룹', 'group'],
  phone: ['핸드폰', '휴대폰', '휴대전화', '연락처', 'phone', 'mobile'],
  tel: ['전화번호', '집전화', '전화'],
  birth: ['생년월일', '생일', 'birth'],
  lunar: ['양/음', '음/양', '양음', '음양'],
  gender: ['성별'],
  householder: ['신앙세대주', '세대주'],
  relation: ['세대주와의관계'],
  address: ['지번 주소', '도로명 주소', '주소', 'address'],
  faith: ['신급'],
  registered: ['최초입력일', '등록일'],
  lastVisitExt: ['최근심방일'],
  guide: ['인도자'],
  family: ['가족관계(전체)', '가족관계', '가족', 'family'],
  wedding: ['결혼기념일', '결혼일'],
  memo: ['특이사항', '메모', '비고', 'memo', 'note']
};
const normH = h => String(h == null ? '' : h).replace(/\s+/g, '').toLowerCase();
function headerRow(rows) {
  const names = COLS.name.map(normH);
  for (let i = 0; i < Math.min(rows.length, 8); i++) if (rows[i].some(c => names.includes(normH(c)))) return i;
  return -1;
}
function rowsToPeople(rows) {
  if (!rows.length) return [];
  const hi = headerRow(rows);
  const head = hi >= 0 ? rows[hi].map(normH) : [];
  const idx = {}, used = new Set();
  for (const [k, names] of Object.entries(COLS)) {      // 1) 이름이 똑같은 칸
    const i = head.findIndex((h, j) => !used.has(j) && names.some(n => h === normH(n)));
    if (i >= 0) { idx[k] = i; used.add(i); }
  }
  for (const [k, names] of Object.entries(COLS)) {      // 2) 이름이 들어 있는 칸
    if (idx[k] != null) continue;
    const i = head.findIndex((h, j) => h && !used.has(j) && names.some(n => h.includes(normH(n))));
    if (i >= 0) { idx[k] = i; used.add(i); }
  }
  let body = rows.slice(hi + 1);
  if (hi < 0) { idx.name = 0; body = rows; }            // 제목 줄이 없으면 첫 칸을 이름으로
  const parseDate = require('./care.js').parseBirth;
  return body.map(r => {
    const g = k => idx[k] != null ? String(r[idx[k]] ?? '').trim() : '';
    const p = { id: uid(), name: g('name'), title: g('title'), group: g('group'), phone: g('phone') || g('tel'), family: g('family'), address: g('address'), memo: g('memo'), prayer: '' };
    const extra = { role: g('role'), tel: g('phone') && g('tel') && g('tel') !== g('phone') ? g('tel') : '', gender: g('gender'), householder: g('householder'), relation: g('relation'),
      faith: g('faith'), guide: g('guide'), birth: parseDate(g('birth')), registered: parseDate(g('registered')), lastVisitExt: parseDate(g('lastVisitExt')), wedding: parseDate(g('wedding')) };
    if (idx.lunar != null) extra.lunar = /음/.test(g('lunar'));
    for (const [k, v] of Object.entries(extra)) if (v !== '' && v != null) p[k] = v;
    return p;
  }).filter(p => p.name && !/^(이름|성명|합계|계)$/.test(p.name));
}
// 같은 사람인지 (다시 올릴 때 겹치지 않게)
function personKey(p) {
  const n = (p.name || '').replace(/\s+/g, '');
  if (p.birth) return n + '|b' + p.birth;
  const ph = String(p.phone || '').replace(/\D/g, '');
  if (ph.length >= 7) return n + '|p' + ph.slice(-8);
  return n + '|g' + (p.group || '');
}
const IMPORT_FIELDS = ['wedding', 'title', 'group', 'phone', 'family', 'address', 'role', 'tel', 'gender', 'householder', 'relation', 'faith', 'guide', 'birth', 'lunar', 'registered', 'lastVisitExt'];

module.exports = {
  DAY_NAMES, pad, ymd, hm, local, parseLocal, addDays, startOfDay, uid,
  defaultState, migrate, dayPlan, atTime, dueCheckin, dueEvents, dueVisitAsks, evIds, todaySummary, Cal,
  followupFor, makeFollowupTodo, nextFollowup, parseKoreanDate, parseCSV, rowsToPeople, personKey, IMPORT_FIELDS
};

return module.exports; })();
__mods["actions"] = (function(){ var module = { exports: {} }, exports = module.exports; var require = __req;
// Shepherd's Desk — 데이터 바꾸기 (메인 프로세스에서 사용, 테스트 가능)
'use strict';
const core = require('./core');


// 새 메모 색: auto(분류가 있으면 분류 색, 없으면 돌아가며) · category · rotate · fixed
const NOTE_ROTATE = ['yellow', 'peach', 'pink', 'lavender', 'sky', 'mint', 'sage'];
const CAT_NOTE = { 예배: 'peach', 설교: 'sky', 심방: 'sage', 행정: 'yellow', 개인: 'pink', 기도: 'lavender' };
function pickNoteColor(state, cat) {
  const st = state.settings, mode = st.noteColorMode || 'auto';
  if (mode === 'fixed') return st.noteColorFixed || 'yellow';
  if ((mode === 'auto' || mode === 'category') && CAT_NOTE[cat]) return CAT_NOTE[cat];
  if (mode === 'category') return 'yellow';
  st.noteColorIdx = ((st.noteColorIdx || 0) + 1) % NOTE_ROTATE.length;
  return NOTE_ROTATE[st.noteColorIdx];
}

// 끝 시각이 시작보다 앞서면 1시간짜리로 바로잡음
function fixEnd(e) {
  if (e.allDay || !e.start) return;
  const st = core.parseLocal(e.start), en = core.parseLocal(e.end);
  if (!en || en <= st) e.end = core.local(new Date(st.getTime() + 60 * 60000));
}

// 새가족: 꼭 거칠 단계를 다 마치면 '정착'으로 (손으로 바꾼 상태는 그대로)
function ncStatus(pr) {
  if (!pr.nc || pr.nc.manual) return;
  const C = require('./care.js').settings(globalState.settings);
  const need = C.stages.filter(s => !s.optional), d = pr.nc.done || {};
  const ok = need.length && need.every(s => d[s.key]);
  if (!ok && pr.nc.status === '정착' && d.class) return;
  pr.nc.status = ok ? '정착' : '진행';
}
let globalState = null;
function act(state, type, p = {}, h = {}) {
  globalState = state;
  const t = h.now ? h.now() : new Date();
  const find = (list, id) => state[list].find(x => x.id === id);
  const checkinRec = (date, kind) => {
    state.checkins[date] = state.checkins[date] || {};
    state.checkins[date][kind] = state.checkins[date][kind] || { done: [], prompts: 0 };
    return state.checkins[date][kind];
  };
  const call = (name, ...a) => { if (h[name]) h[name](...a); };
  const mem = id => { state.memory[id] = state.memory[id] || { stage: 0, fav: false, reviews: [] }; return state.memory[id]; };
  switch (type) {
    case 'note.add': {
      const n = { id: core.uid(), text: p.text || '', color: p.color || pickNoteColor(state, p.category), colorManual: !!p.color, category: p.category || '', personId: p.personId || null,
        createdAt: t.toISOString(), updatedAt: t.toISOString(), pinned: false, opacity: state.settings.stickyOpacity, bounds: null };
      state.notes.unshift(n);
      if (p.pin) { n.pinned = true; call('openSticky', n.id); }
      return n;
    }
    case 'note.update': { const n = find('notes', p.id); if (n) {
        if (p.color) p.colorManual = true;
        else if (p.category != null && !n.colorManual && state.settings.noteColorMode !== 'rotate' && state.settings.noteColorMode !== 'fixed') p.color = CAT_NOTE[p.category] || n.color;
        Object.assign(n, p, { updatedAt: t.toISOString() }); if (p.opacity != null) call('setOpacity', n.id, n.opacity); } return n; }
    case 'note.delete': { call('closeSticky', p.id); state.notes = state.notes.filter(n => n.id !== p.id); return true; }
    case 'note.pin': { const n = find('notes', p.id); if (n) { n.pinned = true; call('openSticky', n.id); } return n; }
    case 'note.unpin': { const n = find('notes', p.id); if (n) { n.pinned = false; call('closeSticky', n.id); } return n; }

    case 'event.add': {
      const e = { id: core.uid(), title: p.title || '일정', start: p.start, end: p.end || null, allDay: !!p.allDay, endDate: p.endDate || null,
        category: p.category || '', lead: p.lead != null && p.lead !== '' ? +p.lead : null, place: p.place || '', personId: (p.personIds && p.personIds[0]) || p.personId || null, personIds: core.evIds(p),
        todoId: p.todoId || null, memo: p.memo || '', recur: p.recur || null, exdates: [], overrides: {}, notifiedOcc: {}, snooze: {}, visitAsked: {},
        done: false, createdAt: t.toISOString() };
      fixEnd(e);
      state.events.push(e); return e;
    }
    case 'event.update': {   // 반복 전체(또는 한 번짜리 일정) 고치기
      const e = find('events', p.id); if (!e) return null;
      if ((p.start && p.start !== e.start) || (p.end && p.end !== e.end)) { e.notifiedOcc = {}; e.snooze = {}; }
      Object.assign(e, p); if (p.personIds) { e.personIds = core.evIds(p); e.personId = e.personIds[0] || null; } fixEnd(e);
      return e;
    }
    case 'event.occ': {      // 반복 중 이 날만 고치기 (다른 날로 옮기면 그날은 빼고 한 번짜리 일정으로 새로 만듦)
      const e = find('events', p.id); if (!e) return null;
      const patch = Object.assign({}, p.patch || {});
      const newDate = (patch.start || '').slice(0, 10);
      if (!e.recur) { Object.assign(e, patch); e.notifiedOcc = {}; return e; }
      if (newDate && newDate !== p.date) {
        e.exdates = (e.exdates || []).concat(p.date);
        const copy = Object.assign({}, e, (e.overrides || {})[p.date] || {}, patch, { id: core.uid(), recur: null, exdates: [], overrides: {}, notifiedOcc: {}, snooze: {}, visitAsked: {} });
        state.events.push(copy); return copy;
      }
      e.overrides = e.overrides || {};
      e.overrides[p.date] = Object.assign({}, e.overrides[p.date] || {}, patch);
      if (e.notifiedOcc) delete e.notifiedOcc[p.date];
      return e;
    }
    case 'event.skip': { const e = find('events', p.id); if (e) e.exdates = [...new Set((e.exdates || []).concat(p.date))]; return e; }
    case 'event.snooze': { const e = find('events', p.id); if (e) { e.snooze = e.snooze || {}; e.snooze[p.date] = p.until; if (e.notifiedOcc) delete e.notifiedOcc[p.date]; } return e; }
    case 'event.mark': { const e = find('events', p.id); if (e) { e[p.field] = e[p.field] || {}; e[p.field][p.date] = true; } return e; }
    case 'event.delete': { state.events = state.events.filter(e => e.id !== p.id); return true; }

    case 'todo.schedule': {  // 할 일을 시간표에 끌어다 놓기
      const td = find('todos', p.todoId); if (!td) return null;
      td.due = p.start.slice(0, 10);
      if (p.allDay) return td;
      const e = { id: core.uid(), title: td.text, start: p.start, end: p.end, allDay: false, category: p.category || '', lead: null, place: '',
        personId: td.personId || null, todoId: td.id, memo: '', recur: null, exdates: [], overrides: {}, notifiedOcc: {}, snooze: {}, visitAsked: {}, done: false, createdAt: t.toISOString() };
      state.events.push(e); return e;
    }
    // ── 말씀 암송 ──
    case 'verse.fav': { const m = mem(p.id); m.fav = !m.fav; return m.fav; }
    case 'verse.setWeekly': { state.settings.scripture = Object.assign({}, state.settings.scripture, { weeklyId: p.id, weeklySince: core.ymd(t) }); return true; }
    case 'verse.practice': {   // 연습 한 번: 단계 기록 + 연습한 날 기록
      const m = mem(p.id); const d = core.ymd(t);
      m.stage = Math.max(m.stage || 0, p.stage || 1); m.lastPracticed = t.toISOString();
      if (p.score != null) m.best = Math.max(m.best || 0, p.score);
      if (m.learnedAt && p.review) { m.reviews = (m.reviews || []).concat(d); }
      state.memoryLog[d] = state.memoryLog[d] || {}; state.memoryLog[d][p.id] = true;
      return m;
    }
    case 'verse.learned': {
      const m = mem(p.id);
      if (p.learned === false) { m.learnedAt = null; m.reviews = []; return m; }
      m.learnedAt = t.toISOString(); m.stage = 4; m.reviews = [];
      const d = core.ymd(t); state.memoryLog[d] = state.memoryLog[d] || {}; state.memoryLog[d][p.id] = true;
      if (p.next && state.settings.scripture.weeklyId === p.id && p.nextId) state.settings.scripture = Object.assign({}, state.settings.scripture, { weeklyId: p.nextId, weeklySince: d });
      return m;
    }
    case 'verse.add': {
      const v = { id: 'c' + core.uid(), ref: (p.ref || '').trim() || '내 말씀', text: (p.text || '').replace(/\s+/g, ' ').trim(), topic: (p.topic || '').trim() };
      if (!v.text) return null;
      state.customVerses.push(v); return v;
    }
    case 'verse.addMany': {   // 여러 구절 한 번에 붙여 넣기: "요3:16 하나님이 세상을…" 한 줄에 한 구절
      const out = [];
      for (const line of String(p.text || '').split(/\n+/)) {
        const m = /^\s*([가-힣]{1,3}\s?\d+\s?:\s?[\d,\-~]+)\s+(.+)$/.exec(line);
        if (m) { const v = { id: 'c' + core.uid(), ref: m[1].replace(/\s/g, ''), text: m[2].trim(), topic: p.topic || '' }; state.customVerses.push(v); out.push(v); }
        else if (line.trim() && out.length) out[out.length - 1].text += ' ' + line.trim();
      }
      return out;
    }
    case 'verse.edit': {
      const cv = state.customVerses.find(v => v.id === p.id);
      if (cv) { if (p.text != null) cv.text = p.text; if (p.ref != null) cv.ref = p.ref; if (p.topic != null) cv.topic = p.topic; return cv; }
      if (p.text != null) state.verseEdits[p.id] = p.text;
      if (p.reset) delete state.verseEdits[p.id];
      return true;
    }
    case 'verse.importMany': {   // (3.6) 엑셀로 말씀 불러오기 — edits: {구절id: 본문}, adds: [{ref,text,topic}], sit: [{sit,tag,ref,text}]
      const out = { edited: 0, added: 0, sit: 0, sitAdded: 0 };
      for (const [id, text] of Object.entries(p.edits || {})) { const tx = String(text || '').trim(); if (!tx) continue; const cv = state.customVerses.find(v => v.id === id); if (cv) cv.text = tx; else state.verseEdits[id] = tx; out.edited++; }
      const nr = s => String(s || '').replace(/\s+/g, '');
      for (const a of p.adds || []) { const tx = String(a.text || '').trim(); if (!tx) continue; const ex = state.customVerses.find(v => nr(v.ref) === nr(a.ref)); if (ex) { ex.text = tx; out.edited++; continue; } state.customVerses.push({ id: 'c' + core.uid(), ref: String(a.ref || '').trim(), text: tx, topic: String(a.topic || '').trim() }); out.added++; }
      if ((p.sit || []).length) {
        const C = JSON.parse(JSON.stringify(require('./care.js').settings(state.settings)));
        for (const r of p.sit) {
          const sit = String(r.sit || '기본').trim() || '기본', tag = String(r.tag || '').trim(), tx = String(r.text || '').trim();
          const hit = C.verses.find(v => v.sit === sit && (v.tag || '') === tag && nr(v.ref) === nr(r.ref));
          if (hit) { if (tx && hit.text !== tx) { hit.text = tx; out.sit++; } }
          else if (tx || r.ref) { C.verses.push({ id: 'xi' + core.uid(), sit, tag, ref: String(r.ref || '').trim(), text: tx }); out.sitAdded++; }
        }
        state.settings = Object.assign({}, state.settings, { care: C });
      }
      return out;
    }
    case 'verse.delete': { state.customVerses = state.customVerses.filter(v => v.id !== p.id); delete state.memory[p.id]; if (state.settings.scripture.weeklyId === p.id) state.settings.scripture.weeklyId = null; return true; }
    case 'habit.toggle': {
      state.habitLog[p.date] = state.habitLog[p.date] || {};
      state.habitLog[p.date][p.id] = !state.habitLog[p.date][p.id];
      return state.habitLog[p.date][p.id];
    }

    case 'todo.add': {
      const td = { id: core.uid(), text: p.text || '', due: p.due || null, done: false, carried: 0, personId: p.personId || null, createdAt: t.toISOString() };
      state.todos.push(td); return td;
    }
    case 'todo.update': { const td = find('todos', p.id); if (td) Object.assign(td, p); return td; }
    case 'todo.toggle': {
      const td = find('todos', p.id); if (!td) return null;
      td.done = !td.done; td.doneAt = td.done ? t.toISOString() : null;
      if (td.done && td.follow && !td.followNextMade) {
        const nx = core.nextFollowup(state, td, t);
        if (nx) { state.todos.push(nx); td.followNextMade = true; }
      }
      return td;
    }
    case 'todo.tomorrow': {
      const ids = p.ids || [p.id];
      const tm = core.ymd(core.addDays(t, 1));
      for (const id of ids) { const td = find('todos', id); if (td && !td.done) { td.due = tm; td.carried = (td.carried || 0) + 1; } }
      return true;
    }
    case 'todo.delete': { state.todos = state.todos.filter(x => x.id !== p.id); return true; }

    case 'person.add': {
      const pr = Object.assign({ id: core.uid(), name: '', title: '', group: '', phone: '', family: '', address: '', memo: '', prayer: '' }, p, { id: core.uid() });
      state.people.push(pr); return pr;
    }
    case 'person.update': { const pr = find('people', p.id); if (pr) Object.assign(pr, p); return pr; }
    case 'person.delete':
    case 'person.deleteMany': {
      const ids = new Set(p.ids || [p.id]);
      const before = state.people.length;
      state.people = state.people.filter(x => !ids.has(x.id));
      state.visits = state.visits.filter(v => !ids.has(v.personId));
      // 그 성도의 후속 연락 할 일은 지우고, 다른 메모·일정·할 일은 남긴 채 연결만 풂
      state.todos = state.todos.filter(td => !(td.follow && ids.has(td.personId)));
      for (const list of ['todos', 'notes', 'events']) for (const x of state[list]) if (ids.has(x.personId)) x.personId = null;
      for (const e of state.events) if (Array.isArray(e.personIds) && e.personIds.some(i => ids.has(i))) { e.personIds = e.personIds.filter(i => !ids.has(i)); e.personId = e.personIds[0] || null; }
      return { deleted: before - state.people.length };
    }
    case 'person.import': {
      // 같은 사람(이름+생년월일, 없으면 이름+연락처)이면 명단 칸만 새로 고침 — 심방 기록·메모·기도제목·돌봄 표시는 그대로
      let added = 0, updated = 0, skipped = 0, newcomers = 0;
      const byKey = new Map(state.people.map(x => [core.personKey(x), x]));
      const byName = new Map(); for (const x of state.people) { const n = (x.name || '').replace(/\s+/g, ''); byName.set(n, byName.has(n) ? null : x); }
      const C = require('./care.js').settings(state.settings), today = core.ymd(t);
      for (const np of p.people || []) {
        let cur = byKey.get(core.personKey(np));
        if (!cur && !np.birth) { const one = byName.get((np.name || '').replace(/\s+/g, '')); if (one && (!one.phone || !np.phone)) cur = one; }
        if (!cur && np.birth) { const one = byName.get((np.name || '').replace(/\s+/g, '')); if (one && !one.birth && (!one.phone || !np.phone || String(one.phone).replace(/\D/g, '').slice(-8) === String(np.phone).replace(/\D/g, '').slice(-8))) cur = one; }
        if (cur) {
          let ch = false;
          for (const k of core.IMPORT_FIELDS) if (np[k] != null && np[k] !== '' && cur[k] !== np[k]) { cur[k] = np[k]; ch = true; }
          if (np.memo && !(cur.memo || '').includes(np.memo)) { cur.memo = cur.memo ? cur.memo + '\n' + np.memo : np.memo; ch = true; }
          ch ? updated++ : skipped++;
          continue;
        }
        const pr = Object.assign({}, np, { id: core.uid() });
        if (p.autoNewcomer !== false && C.autoNewcomer && pr.registered && core.addDays(core.parseLocal(pr.registered), C.newcomerDays) >= core.startOfDay(t) && pr.registered <= today) {
          pr.nc = { start: pr.registered, status: '진행', done: {}, sessions: {}, leader: pr.guide || '', memo: '명단에서 자동 추가' };
          newcomers++;
        }
        state.people.push(pr); byKey.set(core.personKey(pr), pr); added++;
      }
      return { added, updated, skipped, newcomers };
    }
    case 'person.tag': {
      const pr = find('people', p.id); if (!pr) return null;
      const tags = new Set(pr.tags || []);
      if (p.on) tags.add(p.tag); else tags.delete(p.tag);
      pr.tags = [...tags]; return pr;
    }

    // ── 돌봄 (3.0) ──
    case 'contact.add': {
      const c = { id: core.uid(), personId: p.personId, date: p.date || core.ymd(t), kind: p.kind || '연락', note: p.note || '', tpl: p.tpl || '', createdAt: t.toISOString() };
      state.contacts.push(c);
      // 그 사람의 오늘까지 마감인 후속 연락 할 일은 끝난 것으로
      if (p.closeFollow !== false) for (const td of state.todos) if (td.follow && td.personId === p.personId && !td.done && td.due && td.due <= core.ymd(t)) { td.done = true; td.doneAt = t.toISOString(); }
      return c;
    }
    case 'contact.delete': { state.contacts = state.contacts.filter(c => c.id !== p.id); return true; }
    case 'care.snooze': {
      state.careSnooze = state.careSnooze || {};
      state.careSnooze[p.personId + ':' + p.kind] = p.until || core.ymd(core.addDays(t, p.days || 7));
      // 지난 미룸은 정리
      const today = core.ymd(t); for (const k of Object.keys(state.careSnooze)) if (state.careSnooze[k] < today) delete state.careSnooze[k];
      return true;
    }
    case 'care.alerted': { state.careAlerted = state.careAlerted || {}; state.careAlerted[p.date] = t.toISOString();
      const keep = core.ymd(core.addDays(t, -14)); for (const k of Object.keys(state.careAlerted)) if (k < keep) delete state.careAlerted[k]; return true; }
    // ── 새가족 (3.2: 단계마다 완료 날짜 · 회차 · 건너뛰기 · 상태) ──
    case 'nc.start': {
      const pr = find('people', p.id); if (!pr) return null;
      pr.nc = { start: p.date || pr.registered || core.ymd(t), status: '진행', done: {}, sessions: {}, leader: p.leader || pr.guide || '', memo: p.memo || '' };
      return pr;
    }
    case 'nc.stage': {   // done: true(오늘 완료) · 날짜 · 'skip' · false(취소)
      const pr = find('people', p.id); if (!pr || !pr.nc) return null;
      const done = Object.assign({}, pr.nc.done);
      if (p.done === false) delete done[p.key]; else done[p.key] = p.done === true ? core.ymd(t) : p.done;
      pr.nc = Object.assign({}, pr.nc, { done }); ncStatus(pr); return pr;
    }
    case 'nc.session': {
      const pr = find('people', p.id); if (!pr || !pr.nc) return null;
      const ss = Object.assign({}, pr.nc.sessions), cur = new Set(ss[p.key] || []);
      cur.has(p.n) ? cur.delete(p.n) : cur.add(p.n); ss[p.key] = [...cur].sort((a, b) => a - b);
      const done = Object.assign({}, pr.nc.done);
      const C = require('./care.js').settings(state.settings), stg = C.stages.find(x => x.key === p.key);
      if (stg && ss[p.key].length >= (+stg.sessions || 0)) { if (!done[p.key]) done[p.key] = core.ymd(t); } else if (done[p.key] && done[p.key] !== 'skip') delete done[p.key];
      pr.nc = Object.assign({}, pr.nc, { sessions: ss, done }); ncStatus(pr); return pr;
    }
    case 'nc.status': { const pr = find('people', p.id); if (!pr || !pr.nc) return null; pr.nc = Object.assign({}, pr.nc, { status: p.status, manual: true }); return pr; }
    case 'nc.field': { const pr = find('people', p.id); if (!pr || !pr.nc) return null; pr.nc = Object.assign({}, pr.nc, { [p.field]: p.value }); if (p.field === 'sarang' && p.value) pr.group = p.value; return pr; }
    case 'nc.remove': { const pr = find('people', p.id); if (pr) delete pr.nc; return pr; }

    // ── 날짜별 챙길 일 · 기념일 · 보낸 문자 (3.2) ──
    case 'care.done': { state.careDone = Object.assign({}, state.careDone); for (const k of p.keys || [p.key]) state.careDone[k] = t.toISOString();
      if (p.personId) state.contacts.push({ id: core.uid(), personId: p.personId, date: core.ymd(t), kind: p.kind || '연락', note: p.note || '', createdAt: t.toISOString() });
      return true; }
    case 'care.undo': { state.careDone = Object.assign({}, state.careDone); delete state.careDone[p.key]; return true; }
    case 'careEvent.add': { const e = { id: core.uid(), personId: p.personId || '', name: p.name || '', kind: p.kind || '기타', date: p.date || core.ymd(t), text: p.text || '' }; state.careEvents.push(e);
      if (p.personId && p.tag) { const pr = find('people', p.personId); if (pr) { const tg = new Set(pr.tags || []); tg.add(p.tag); pr.tags = [...tg]; } }
      return e; }
    case 'careEvent.delete': { state.careEvents = state.careEvents.filter(e => e.id !== p.id); return true; }
    // 4.2: 부고 저장·삭제·설정 (부고 본문과 입력 칸을 그대로 보관)
    case 'obit.save': { if (!Array.isArray(state.obits)) state.obits = []; const now = new Date(t).toISOString();
      let o = p.id && state.obits.find(x => x.id === p.id);
      if (!o) { o = { id: core.uid(), createdAt: now }; state.obits.unshift(o); }
      Object.assign(o, { data: p.data || {}, text: String(p.text || ''), record: String(p.record || ''), date: p.date || o.date || core.ymd(t), title: String(p.title || ''), careEventIds: Array.isArray(p.careEventIds) ? p.careEventIds : (o.careEventIds || []), updatedAt: now });
      return o; }
    case 'obit.delete': { state.obits = (state.obits || []).filter(x => x.id !== p.id); return true; }
    case 'obit.conf': { const c = state.obitConf && typeof state.obitConf === 'object' ? state.obitConf : { routes: {}, halls: {} };
      if (p.routes) c.routes = Object.assign({}, c.routes, p.routes); if (p.halls) c.halls = Object.assign({}, c.halls, p.halls);
      if (p.removeHall) { c.halls = Object.assign({}, c.halls); delete c.halls[p.removeHall]; }
      state.obitConf = c; return c; }
    case 'msg.sent': { state.msgSent = Object.assign({}, state.msgSent); for (const x of p.items || []) {
        if (p.on === false) { delete state.msgSent[x.key]; continue; }
        state.msgSent[x.key] = t.toISOString();
        if (x.personId) state.contacts.push({ id: core.uid(), personId: x.personId, date: core.ymd(t), kind: '문자', note: p.event || '', tpl: p.event || '', createdAt: t.toISOString() });
      }
      // 1년 넘은 기록은 정리
      const y = String(t.getFullYear() - 1); for (const k of Object.keys(state.msgSent)) { const yy = k.split('|')[2]; if (yy && yy < y) delete state.msgSent[k]; }
      return true; }
    case 'care.save': {   // 돌봄 설정 한 부분 바꾸기: { list: 'templates'|'verses'|'audiences'|'stages'|'tags', item | remove | all } 또는 { set: {키: 값} }
      const C = JSON.parse(JSON.stringify(require('./care.js').settings(state.settings)));
      if (p.set) Object.assign(C, p.set);
      if (p.list) {
        let L = C[p.list] || [];
        if (p.all) L = p.all;
        else if (p.remove) L = L.filter(x => x.id !== p.remove);
        else if (p.item) { const it = Object.assign({}, p.item); if (!it.id) it.id = 'u' + core.uid(); const i = L.findIndex(x => x.id === it.id); if (i >= 0) L[i] = it; else L.push(it); C[p.list] = L; state.settings = Object.assign({}, state.settings, { care: C }); return it; }
        C[p.list] = L;
      }
      state.settings = Object.assign({}, state.settings, { care: C });
      return true;
    }

    case 'visit.addMany': {   // (3.5) 사랑방 심방처럼 여러 분과 함께한 심방을 한 번에 기록
      const people = [...new Set(p.personIds || [])].map(id => find('people', id)).filter(Boolean);
      const out = [];
      for (const person of people) {
        const others = people.filter(x => x !== person).map(x => x.name);
        const withTxt = [p.with || '', others.length ? (others.length > 6 ? others.slice(0, 6).join(', ') + ` 외 ${others.length - 6}명` : others.join(', ')) : ''].filter(Boolean).join(' · ');
        const v = { id: core.uid(), personId: person.id, date: p.date || core.ymd(t), type: p.type || '기타', with: withTxt,
          content: p.content || '', verse: p.verse || '', prayer: '', group: p.groupId || '', createdAt: t.toISOString() };
        state.visits.push(v); out.push(v);
      }
      if (p.eventId && p.occDate) { const e = find('events', p.eventId); if (e) { e.visitAsked = e.visitAsked || {}; e.visitAsked[p.occDate] = true; } }
      return { added: out.length };
    }
    case 'visit.add': {
      const person = find('people', p.personId); if (!person) return null;
      const v = { id: core.uid(), personId: person.id, date: p.date || core.ymd(t), type: p.type || '기타', with: p.with || '',
        content: p.content || '', verse: p.verse || '', prayer: p.prayer || '', createdAt: t.toISOString() };
      state.visits.push(v);
      if (p.prayer) person.prayer = p.prayer;
      let todo = null;
      if (p.followup !== false) {
        const rule = core.followupFor(state.settings, v.type);
        if (rule) { todo = core.makeFollowupTodo(person, v, rule, 1, core.parseLocal(v.date) || t); if (todo) state.todos.push(todo); }
      }
      return { visit: v, todo };
    }
    case 'visit.update': { const v = find('visits', p.id); if (v) Object.assign(v, p); return v; }
    case 'visit.delete': { state.visits = state.visits.filter(v => v.id !== p.id); return true; }

    case 'settings.set': {
      const old = state.settings;
      state.settings = Object.assign({}, old, p.settings);
      if (old.hotkey !== state.settings.hotkey) call('registerHotkey');
      if (old.openAtLogin !== state.settings.openAtLogin) call('applyLogin');
      return state.settings;
    }

    case 'checkin.save': {
      const rec = checkinRec(p.date, p.kind);
      if (p.done) rec.done = p.done;
      if (p.complete) { rec.completedAt = t.toISOString(); call('stopBounce'); }
      return rec;
    }
    case 'checkin.snooze': {
      const rec = checkinRec(p.date, p.kind);
      rec.snoozeUntil = new Date(t.getTime() + (p.min || state.settings.commute.repeatMin) * 60000).toISOString();
      call('stopBounce');
      return rec;
    }
    case 'checkin.reset': { // 오늘 점검을 다시 하고 싶을 때
      const rec = checkinRec(p.date, p.kind);
      Object.assign(rec, { completedAt: null, dismissed: false, prompts: 0, snoozeUntil: null, lastPrompt: null });
      return rec;
    }
    default: throw new Error('알 수 없는 동작: ' + type);
  }
}

module.exports = { act };

return module.exports; })();

window.Core = __mods.core; window.Actions = __mods.actions; window.Lunar = __mods.lunar; window.Care = __mods.care; })();
window.__sdParts = (window.__sdParts || []).concat('Logic');
//# sourceURL=Logic.js