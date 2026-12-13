// Shepherd's Desk 4.0 — 매일 아침 요약 메일 만들기 (겸 Supabase 깨우기)
// GitHub Actions가 매일 실행합니다. 앱과 똑같은 계산(logic.js)을 써서 생일·새가족·돌봄을 모읍니다.
// 결과는 mail.json 으로 남기고, 보내기는 send_mail.py 가 합니다.
// 개인정보를 실행 기록(로그)에 찍지 않습니다. 숫자만 찍습니다.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
if (!(process.env.SUPABASE_URL || '').trim()) { console.log('아직 GitHub 비밀값(SUPABASE_URL 등)을 넣지 않아 건너뜁니다'); fs.writeFileSync(path.join(here, 'mail.json'), JSON.stringify({ skip: true })); process.exit(0); }
const need = k => { const v = (process.env[k] || '').trim(); if (!v) throw new Error(`GitHub 비밀값 ${k} 이(가) 비어 있습니다`); return v; };
const URL_ = need('SUPABASE_URL').replace(/\/+$/, ''), KEY = need('SUPABASE_ANON_KEY');
// 로그인 비밀번호(SD_PASSWORD)를 아직 넣지 않았으면: 깨우기만 하고 메일은 건너뜀
if (!(process.env.SD_PASSWORD || '').trim()) {
  const r = await fetch(URL_ + '/rest/v1/sd_heartbeat?select=last_run&limit=1', { headers: { apikey: KEY, Authorization: 'Bearer ' + KEY } });
  console.log('Supabase 깨우기 요청: 응답 ' + r.status + ' (로그인 비밀번호가 없어 요약 메일은 건너뜀)');
  if (!r.ok) process.exit(1);
  fs.writeFileSync(path.join(here, 'mail.json'), JSON.stringify({ skip: true }));
  process.exit(0);
}
const EMAIL = need('SD_EMAIL'), PASSWORD = need('SD_PASSWORD');

async function call(p, opt = {}, token) {
  const r = await fetch(URL_ + p, { ...opt, headers: { apikey: KEY, 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}), ...(opt.headers || {}) } });
  const text = await r.text();
  if (!r.ok) throw new Error(`Supabase 응답 ${r.status} (${p.split('?')[0]})`);
  return text ? JSON.parse(text) : null;
}

// 1) 로그인 → 2) 자료 읽기 → 3) 깨어 있다는 기록 남기기
const auth = await call('/auth/v1/token?grant_type=password', { method: 'POST', body: JSON.stringify({ email: EMAIL, password: PASSWORD }) });
const token = auth.access_token;
const rows = await call('/rest/v1/sd_state?select=state,saved_at&limit=1', { method: 'GET' }, token);
await call('/rest/v1/sd_heartbeat', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=minimal' }, body: JSON.stringify({ owner: auth.user.id, last_run: new Date().toISOString(), note: 'morning' }) }, token);
console.log('Supabase 연결 확인 · 깨우기 기록 완료');

const state = rows && rows[0] && rows[0].state;
if (!state) { console.log('저장된 자료가 아직 없습니다 — 메일은 보내지 않습니다'); fs.writeFileSync(path.join(here, 'mail.json'), JSON.stringify({ skip: true })); process.exit(0); }

// 4) 앱의 계산 코드 불러오기 (브라우저용 파일을 그대로 씀)
const ctx = { console, Date, Math, JSON, Intl, setTimeout, clearTimeout };
ctx.window = ctx; ctx.self = ctx; ctx.globalThis = ctx;
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(here, '..', 'logic.js'), 'utf8'), ctx, { filename: 'logic.js' });
const { Core, Care } = ctx;

const now = new Date();                 // 워크플로가 TZ=Asia/Seoul 로 실행
const today = Core.ymd(now);
const S = Core.migrate(state);
const b = Care.board(S, today);
const cs = Care.settings(S.settings);
const nm = p => `${p.name}${p.title ? ' ' + p.title : ''}`;
const grp = p => p.group ? ` · ${p.group}` : '';

// 앱의 '오늘 확인할 일'과 같은 세 칸
const open = b.items.filter(i => !i.done && i.dday <= 0);
const birth = open.filter(i => i.type === '생일').map(i => ({ p: i.p, who: nm(i.p) + grp(i.p), why: i.dday === 0 ? `오늘 생일${i.milestone ? ' · ' + i.milestone : ''}` : `${-i.dday}일 지난 생일` }));
const soonBirth = b.items.filter(i => !i.done && i.type === '생일' && i.dday > 0 && i.dday <= 7).map(i => ({ who: nm(i.p) + grp(i.p), why: `${i.dday}일 뒤 생일` }));
const nc = b.newcomers.filter(r => r.status === '진행' && r.next && r.next.state !== 'locked' && r.next.due && r.next.due <= today)
  .map(r => ({ p: r.p, who: nm(r.p) + grp(r.p), why: `${r.next.name}${r.next.due < today ? ' · 기한 지남' : ''}` }));
const care = open.filter(i => i.type !== '생일').map(i => ({ p: i.p, who: nm(i.p) + grp(i.p), why: i.dday === 0 ? `오늘 ${i.type}` : `${-i.dday}일 지난 ${i.type}` }));
const sum = Core.todaySummary(S, now);
const events = sum.events.map(o => ({ who: o.title || '일정', why: o.start ? String(o.start).slice(11, 16) : '' }));
const todos = sum.today.concat(sum.overdue).map(t => ({ who: t.text, why: t.due < today ? '기한 지남' : '오늘' }));

const church = [cs.church, cs.dept].filter(Boolean).join(' ');
// 한 분에게 이유가 여럿이면 한 줄로 합침 (앱 화면과 같게)
// 4.1.12: 메모와 진행 중인 기도제목도 함께 (사람마다 짧게)
const cut = (t, n) => { t = String(t || '').replace(/\s+/g, ' ').trim(); return t.length > n ? t.slice(0, n) + '…' : t; };
const extra = p => { if (!p) return []; const out = [];
  const memo = [p.memo, p.nc && p.nc.memo].filter(Boolean).map(x => cut(x, 80)).join(' / '); if (memo) out.push('메모: ' + memo);
  const pr = (Array.isArray(p.pastoralPrayers) ? p.pastoralPrayers : []).filter(x => x && x.status === 'open' && x.text).slice(0, 2).map(x => cut(x.text, 60));
  if (!pr.length && p.prayer) pr.push(cut(p.prayer, 60)); if (pr.length) out.push('기도: ' + pr.join(' / ')); return out; };
const merge = list => { const m = new Map(); for (const x of list) { if (!m.has(x.who)) m.set(x.who, { who: x.who, p: x.p, why: [] }); m.get(x.who).why.push(x.why); } return [...m.values()].map(x => ({ who: x.who, why: x.why.join(' · '), more: extra(x.p) })); };
for (const L of [birth, nc, care]) L.splice(0, L.length, ...merge(L));
const subject = `[목자의 책상] ${today.slice(5).replace('-', '월 ')}일 · 생일 ${birth.length} · 새가족 ${nc.length} · 돌봄 ${care.length}`;
const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const block = (title, list, empty) => `<tr><td style="padding:18px 0 6px;font-weight:700;font-size:15px;color:#3e5c46">${title} <span style="color:#9a958a;font-weight:400">${list.length}</span></td></tr>` +
  (list.length ? list.map(x => `<tr><td style="padding:7px 0;border-top:1px solid #ece6da"><b style="color:#2a2925">${esc(x.who)}</b><br><span style="color:#6b675e;font-size:13px">${esc(x.why)}</span>${(x.more || []).map(m => `<br><span style="color:#8a7a52;font-size:12.5px">${esc(m)}</span>`).join('')}</td></tr>`).join('') : `<tr><td style="padding:6px 0;color:#9a958a;font-size:13px">${empty}</td></tr>`);
const html = `<div style="background:#f7f4ee;padding:24px 12px;font-family:-apple-system,'Apple SD Gothic Neo','Malgun Gothic',sans-serif">
<table role="presentation" style="max-width:560px;margin:auto;background:#fff;border-radius:14px;padding:22px 24px;border:1px solid #e6e0d4;width:100%">
<tr><td style="font-size:20px;font-weight:700;color:#2a2925">${esc(Core.DAY_NAMES ? `${+today.slice(5, 7)}월 ${+today.slice(8)}일 ${Core.DAY_NAMES[now.getDay()]}요일` : today)}</td></tr>
<tr><td style="color:#6b675e;font-size:13px;padding-top:4px">${esc(Care.summaryLine(b) || '오늘은 챙길 일이 많지 않습니다.')}</td></tr>
${block('생일', birth, '오늘 생일인 분이 없습니다.')}
${block('새가족', nc, '오늘 챙길 새가족 단계가 없습니다.')}
${block('돌봄', care, '오늘 확인할 돌봄이 없습니다.')}
${events.length ? block('오늘 일정', events, '') : ''}
${todos.length ? block('할 일', todos, '') : ''}
${soonBirth.length ? block('다가오는 생일 (7일 안)', soonBirth, '') : ''}
<tr><td style="padding-top:22px;color:#9a958a;font-size:12px">${esc([church, "Shepherd's Desk 아침 요약"].filter(Boolean).join(' · '))} · 이 메일은 매일 자동으로 옵니다</td></tr>
</table></div>`;
const text = [subject, '', '[생일]', ...birth.map(x => `- ${x.who}: ${x.why}${(x.more||[]).map(m => '\n    ' + m).join('')}`), '', '[새가족]', ...nc.map(x => `- ${x.who}: ${x.why}${(x.more||[]).map(m => '\n    ' + m).join('')}`), '', '[돌봄]', ...care.map(x => `- ${x.who}: ${x.why}${(x.more||[]).map(m => '\n    ' + m).join('')}`)].join('\n');

const alertOn = cs.alertOn !== false;
fs.writeFileSync(path.join(here, 'mail.json'), JSON.stringify({ skip: !alertOn, subject, html, text }));
console.log(`메일 준비: 생일 ${birth.length} · 새가족 ${nc.length} · 돌봄 ${care.length} · 일정 ${events.length}${alertOn ? '' : ' (앱 설정에서 아침 알림이 꺼져 있어 보내지 않음)'}`);
