// =====================================================================
// kakao-alert — 선생님 카카오톡 "나에게 보내기" (Supabase Edge Function · 2026-12-21)
//
//  카카오 앱: 카카오 디벨로퍼스 「gogo 알림」(앱 ID 1704679 · 선생님 카카오 계정)
//  이 함수 주소(= 카카오 로그인 리다이렉트 URI):
//    https://kpsxnpfsnkbrbcqkzett.supabase.co/functions/v1/kakao-alert
//
//  ■ 하는 일
//   1) 처음 연결 · 다시 연결 (선생님이 브라우저에서 한 번)
//      GET  ?start=<KAKAO_ALERT_KEY>  → 카카오 로그인·동의 화면으로 보냄 (talk_message)
//      GET  ?code=...&state=...       → 카카오가 돌려보냄 → 토큰을 kakao_auth 표에 저장 → "연결됐어요" 카톡 1통
//   2) 보내기 (서버 안에서만 · 헤더 x-alert-key 필요)
//      POST {"mode":"flush"}          → bot_alerts 표에서 아직 안 보낸 글을 모두 보냄 (SQL kakao_kick() 이 부름)
//      POST {"mode":"send","text":"…"} → 그 글을 바로 보냄 (다른 작업용)
//      POST {"mode":"keepalive"}      → 토큰만 새로 받음 (매일 새벽 4시 pg_cron)
//   3) 토큰 관리
//      - 액세스 토큰(약 6시간)은 끝나기 10분 전부터 리프레시 토큰으로 새로 받음
//      - 리프레시 토큰(약 2개월)은 남은 기간이 1개월 아래가 되면 카카오가 새것을 줌 → 매일 keepalive 로 계속 이어짐
//      - 리프레시 토큰이 14일 안에 끝나면(이어지지 않은 경우) 하루 한 번 "다시 연결해 주세요" 카톡을 보냄
//
//  ■ 비밀 값 (Supabase → Edge Functions → Secrets · 파일·문서에 적지 않음)
//     KAKAO_REST_KEY · KAKAO_CLIENT_SECRET · KAKAO_ALERT_KEY (SQL 쪽은 Vault 'kakao_alert_key' 에 같은 값)
//     SUPABASE_URL · SUPABASE_SERVICE_ROLE_KEY 는 Supabase 가 자동으로 넣어 줌
//  ■ 배포할 때 JWT 확인 끔 (verify_jwt = false) — 카카오가 로그인 뒤 돌려보낼 때 키를 못 붙이기 때문. 대신 위의 키로 확인.
// =====================================================================
import { createClient } from 'npm:@supabase/supabase-js@2';

const SELF = 'https://kpsxnpfsnkbrbcqkzett.supabase.co/functions/v1/kakao-alert';
const SITE = 'https://pinolio.github.io/gogo/';
const REST_KEY = Deno.env.get('KAKAO_REST_KEY') ?? '';
const CLIENT_SECRET = Deno.env.get('KAKAO_CLIENT_SECRET') ?? '';
const ALERT_KEY = Deno.env.get('KAKAO_ALERT_KEY') ?? '';
const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });

type Auth = { access_token: string | null; access_expires: string | null; refresh_token: string | null; refresh_expires: string | null; updated_at?: string };

function html(body: string, status = 200) {
  return new Response(`<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>gogo 카톡 알림</title>
<body style="font-family:sans-serif;background:#1D2340;color:#FFE27A;display:flex;align-items:center;justify-content:center;min-height:90vh;text-align:center;font-size:20px;line-height:1.6"><div>${body}</div></body>`,
    { status, headers: { 'Content-Type': 'text/html; charset=utf-8' } });
}
const json = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'Content-Type': 'application/json' } });

// 시간 비교가 같은 길이 문자열이면 일정 시간에 끝나도록
function same(a: string, b: string) {
  if (!a || !b || a.length !== b.length) return false;
  let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}

async function loadAuth(): Promise<Auth | null> {
  const { data } = await sb.from('kakao_auth').select('*').eq('id', 1).maybeSingle();
  return data as Auth | null;
}
async function saveTokens(t: Record<string, unknown>, prev: Auth | null) {
  const now = Date.now();
  const row: Record<string, unknown> = { id: 1, updated_at: new Date().toISOString() };
  row.access_token = t.access_token;
  row.access_expires = new Date(now + (Number(t.expires_in) || 21599) * 1000).toISOString();
  if (t.refresh_token) {   // 새 리프레시 토큰이 온 경우에만 바꿈 (안 오면 예전 것 유지)
    row.refresh_token = t.refresh_token;
    row.refresh_expires = new Date(now + (Number(t.refresh_token_expires_in) || 5183999) * 1000).toISOString();
  } else if (prev) {
    row.refresh_token = prev.refresh_token; row.refresh_expires = prev.refresh_expires;
  }
  const { error } = await sb.from('kakao_auth').upsert(row);
  if (error) throw new Error('토큰 저장 실패: ' + error.message);
  return row as unknown as Auth;
}

async function tokenRequest(params: Record<string, string>) {
  const body = new URLSearchParams({ client_id: REST_KEY, ...params });
  if (CLIENT_SECRET) body.set('client_secret', CLIENT_SECRET);
  const r = await fetch('https://kauth.kakao.com/oauth/token', {
    method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=utf-8' }, body });
  const t = await r.json().catch(() => ({}));
  if (!r.ok || !t.access_token) throw new Error(`카카오 토큰 오류 ${r.status} ${t.error_code ?? ''} ${t.error_description ?? t.error ?? ''}`.trim());
  return t as Record<string, unknown>;
}

// 쓸 수 있는 액세스 토큰 (필요하면 새로 받음)
async function accessToken(force = false): Promise<string> {
  const a = await loadAuth();
  if (!a || !a.refresh_token) throw new Error('카카오 연결 전 (선생님이 연결 주소를 한 번 열어야 함)');
  const left = a.access_expires ? new Date(a.access_expires).getTime() - Date.now() : 0;
  if (!force && a.access_token && left > 10 * 60 * 1000) return a.access_token;
  const t = await tokenRequest({ grant_type: 'refresh_token', refresh_token: a.refresh_token });
  const s = await saveTokens(t, a);
  return s.access_token!;
}

// 카톡 텍스트 템플릿은 200자까지 → 길면 나눠 보냄
function chunks(text: string, n = 195) {
  const out: string[] = []; let cur = '';
  for (const line of text.split('\n')) {
    const add = cur ? cur + '\n' + line : line;
    if (add.length <= n) { cur = add; continue; }
    if (cur) out.push(cur);
    let l = line; while (l.length > n) { out.push(l.slice(0, n)); l = l.slice(n); }
    cur = l;
  }
  if (cur) out.push(cur);
  return out.slice(0, 6);
}

async function sendText(text: string) {
  for (const part of chunks(text)) {
    const tpl = { object_type: 'text', text: part, link: { web_url: SITE, mobile_web_url: SITE }, button_title: 'gogo 열기' };
    let tok = await accessToken();
    for (let attempt = 0; attempt < 2; attempt++) {
      const r = await fetch('https://kapi.kakao.com/v2/api/talk/memo/default/send', {
        method: 'POST',
        headers: { Authorization: 'Bearer ' + tok, 'Content-Type': 'application/x-www-form-urlencoded;charset=utf-8' },
        body: new URLSearchParams({ template_object: JSON.stringify(tpl) }) });
      const res = await r.json().catch(() => ({}));
      if (r.ok && res.result_code === 0) break;
      if (r.status === 401 && attempt === 0) { tok = await accessToken(true); continue; }   // 토큰이 막 끝났으면 한 번 더
      throw new Error(`카톡 보내기 오류 ${r.status} ${res.code ?? ''} ${res.msg ?? ''}`.trim());
    }
  }
}

// 리프레시 토큰이 곧 끝나면 하루 한 번 알림
async function warnIfExpiring() {
  const a = await loadAuth();
  if (!a?.refresh_expires) return;
  const days = (new Date(a.refresh_expires).getTime() - Date.now()) / 86400000;
  if (days > 14) return;
  const { data } = await sb.from('bot_alerts').select('id').eq('send_error', 'expiry-warn')
    .gt('created_at', new Date(Date.now() - 20 * 3600 * 1000).toISOString()).limit(1);
  if (data && data.length) return;
  const msg = `[gogo 카톡 알림] 카카오 연결이 ${Math.max(0, Math.floor(days))}일 뒤 끝나요.\n아래 주소를 열어 카카오 로그인·동의를 한 번 해 주세요.\n${SELF}?start=${ALERT_KEY}`;   // 선생님 나와의 채팅에만 가므로 키를 넣어도 됨
  await sb.from('bot_alerts').insert({ user_id: null, score: 0, reasons: ['연결 끝남 예고'], text: msg, send_error: 'expiry-warn', sent_at: new Date().toISOString() });
  try { await sendText(msg); } catch (_) { /* 이미 끝났으면 못 보냄 */ }
}

async function flush() {
  const { data, error } = await sb.from('bot_alerts').select('id,text,tries')
    .is('sent_at', null).lt('tries', 5).gt('created_at', new Date(Date.now() - 86400000).toISOString())
    .order('created_at').limit(20);
  if (error) throw new Error(error.message);
  let sent = 0;
  for (const a of data ?? []) {
    try {
      await sendText(a.text);
      await sb.from('bot_alerts').update({ sent_at: new Date().toISOString(), send_error: null, tries: a.tries + 1 }).eq('id', a.id);
      sent++;
    } catch (e) {
      await sb.from('bot_alerts').update({ send_error: String((e as Error).message).slice(0, 300), tries: a.tries + 1 }).eq('id', a.id);
    }
  }
  return sent;
}

Deno.serve(async (req) => {
  const url = new URL(req.url);
  try {
    if (!REST_KEY || !ALERT_KEY) return json({ error: '비밀 값(KAKAO_REST_KEY · KAKAO_ALERT_KEY)이 없어요' }, 500);

    if (req.method === 'GET') {
      // 1-1) 연결 시작
      const start = url.searchParams.get('start');
      if (start !== null) {
        if (!same(start, ALERT_KEY)) return html('연결 키가 맞지 않아요.', 403);
        const go = new URL('https://kauth.kakao.com/oauth/authorize');
        go.searchParams.set('client_id', REST_KEY);
        go.searchParams.set('redirect_uri', SELF);
        go.searchParams.set('response_type', 'code');
        go.searchParams.set('scope', 'talk_message');
        go.searchParams.set('state', ALERT_KEY);
        return Response.redirect(go.toString(), 302);
      }
      // 1-2) 카카오가 돌려보냄
      const code = url.searchParams.get('code');
      if (code) {
        if (!same(url.searchParams.get('state') ?? '', ALERT_KEY)) return html('잘못된 요청이에요.', 403);
        const t = await tokenRequest({ grant_type: 'authorization_code', redirect_uri: SELF, code });
        const scope = String(t.scope ?? '');
        await saveTokens(t, await loadAuth());
        if (scope && !scope.includes('talk_message')) return html('연결은 됐지만 <b>카카오톡 메시지 전송</b>에 동의하지 않으셨어요.<br>다시 열어 동의해 주세요.');
        await sendText('[gogo 카톡 알림] 연결됐어요 ✅\n앞으로 자동 플레이 의심 알림이 이 채팅(나와의 채팅)으로 와요.');
        return html('✅ 카카오톡 연결 완료!<br>카카오톡 「나와의 채팅」에 시험 메시지를 보냈어요.<br>이 창은 닫으셔도 돼요.');
      }
      if (url.searchParams.get('error')) return html('카카오 로그인이 취소됐어요: ' + (url.searchParams.get('error_description') ?? ''), 400);
      return html('gogo 카톡 알림 함수예요.', 200);
    }

    if (req.method === 'POST') {
      if (!same(req.headers.get('x-alert-key') ?? '', ALERT_KEY)) return json({ error: 'forbidden' }, 403);
      const b = await req.json().catch(() => ({}));
      const mode = String(b.mode ?? 'flush');
      if (mode === 'send') {
        const text = String(b.text ?? '').trim().slice(0, 1000);
        if (!text) return json({ error: 'text 가 비었어요' }, 400);
        await sendText(text);
        return json({ ok: true });
      }
      if (mode === 'keepalive') {
        await accessToken(true);
        await warnIfExpiring();
        return json({ ok: true });
      }
      const sent = await flush();
      await warnIfExpiring();
      return json({ ok: true, sent });
    }
    return json({ error: 'method' }, 405);
  } catch (e) {
    const m = String((e as Error).message ?? e);
    console.error(m);
    return req.method === 'GET' ? html('오류: ' + m.replace(/[<>&]/g, ''), 500) : json({ error: m }, 500);
  }
});
