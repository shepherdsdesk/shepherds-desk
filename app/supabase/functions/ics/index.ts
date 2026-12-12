// Shepherd's Desk 4.0 — 구글 캘린더(.ics) 대신 받아 오기 (선택 기능)
// 브라우저는 보안 때문에 구글 캘린더 주소를 직접 읽지 못해서, Supabase가 대신 받아 줍니다.
// Supabase → Edge Functions → Deploy a new function → 이름 'ics' → 이 파일 내용 붙여 넣기 → Deploy
// (로그인한 사람만 부를 수 있습니다. 'Verify JWT' 를 켠 채로 두세요.)

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

function allowed(raw: string): string | null {
  try {
    const u = new URL(String(raw).replace(/^webcal:\/\//i, 'https://'));
    if (u.protocol !== 'https:') return null;
    const h = u.hostname.toLowerCase();
    // 내부 주소로는 보내지 않음
    if (h === 'localhost' || /^\d+\.\d+\.\d+\.\d+$/.test(h) || h.includes(':') || h.endsWith('.local') || h.endsWith('.internal')) return null;
    return u.toString();
  } catch { return null; }
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  try {
    const { urls } = await req.json();
    const list: string[] = Array.isArray(urls) ? urls.slice(0, 10) : [];
    const results = await Promise.all(list.map(async (raw) => {
      const url = allowed(raw);
      if (!url) return { error: 'https 캘린더 주소가 아닙니다' };
      const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 15000);
      try {
        const r = await fetch(url, { signal: ctl.signal, redirect: 'follow' });
        if (!r.ok) return { error: '서버 응답 ' + r.status };
        const text = await r.text();
        if (text.length > 5_000_000) return { error: '캘린더가 너무 큽니다' };
        return { text };
      } catch (e) { return { error: String((e as Error).message || e) }; }
      finally { clearTimeout(t); }
    }));
    return new Response(JSON.stringify({ results }), { headers: { ...CORS, 'Content-Type': 'application/json' } });
  } catch (e) {
    return new Response(JSON.stringify({ error: String((e as Error).message || e) }), { status: 400, headers: { ...CORS, 'Content-Type': 'application/json' } });
  }
});
