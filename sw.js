/*
 * gogo?gogo! 서비스 워커 — 앱 설치와 오프라인 플레이를 담당합니다.
 * 파일을 고친 뒤 배포할 때는 VERSION 숫자를 올려 주세요. (설치된 앱이 새 버전을 받습니다)
 */
const VERSION = 'gogogogo-v637';
const SHELL = [
  './', './index.html', './manifest.webmanifest',
  './css/style.css',
  './js/config.js',
  './games/common/shared.js',
  './avatar/avatar.js',
  './avatar/figure.js', './avatar/acc.js', './avatar/pup.js', './avatar/bridge.js', './avatar/pup/parts.json',
  './js/gamehub.js',
  './games/puzzle/blocks/settings.js',
  './games/puzzle/blocks/game.js',
  './games/puzzle/p512/settings.js',
  './games/puzzle/p512/game.js',
  './games/puzzle/ultimate/settings.js',
  './games/puzzle/ultimate/game.js',
  './games/puzzle/battle/settings.js',
  './games/puzzle/battle/game.js',
  './games/puzzle/2048/settings.js',
  './games/puzzle/2048/game.js',
  './games/arcade/snake/settings.js',
  './games/arcade/snake/game.js',
  './games/arcade/snake/snake3d.js',
  './games/arcade/dodge/settings.js',
  './games/arcade/dodge/game.js',
  './games/common/board.js',
  './games/board/baduk/settings.js',
  './games/board/baduk/game.js',
  './games/board/omok/settings.js',
  './games/board/omok/game.js',
  './games/board/janggi/settings.js',
  './games/board/janggi/game.js', './games/board/janggi/j3d.js',
  './games/board/chess/settings.js',
  './games/board/chess/game.js', './games/board/chess/wiz.js',
  './games/board/alkkagi/settings.js',
  './games/board/alkkagi/game.js', './games/board/alkkagi/pond.js',
  './games/board/code/settings.js',
  './games/board/code/game.js',
  './games/sports/sport.js',
  './games/sports/fxkit.js',
  './games/sports/avatar3d.js', './games/sports/sport3d.js', './games/sports/volley/volley3d.js', './games/sports/tennis/tennis3d.js',
  './games/sports/volley/settings.js',
  './games/sports/volley/game.js',
  './games/sports/tennis/settings.js',
  './games/sports/tennis/game.js',
  './games/sports/fight/settings.js',
  './games/sports/fight/game.js',
  './games/sports/soccer/settings.js', './games/sports/soccer/rule.js', './games/sports/soccer/game.js', './games/sports/soccer/soccer3d.js',
  './games/sports/soccer/img/turf.webp', './games/sports/soccer/img/ball.webp', './games/sports/soccer/img/ballb.webp', './games/sports/soccer/img/sky.webp', './games/sports/soccer/img/fans.webp',
  './games/action/mecha/settings.js',
  './games/action/mecha/skills.js',
  './games/action/mecha/skills3d.js',
  './games/action/mecha/game.js',
  './games/action/mecha/mecha3d.js',
  './games/action/mecha/robots3d.js',
  './games/shooting/sky/settings.js',
  './games/shooting/sky/game.js',
  './games/shooting/sky/sky3d.js',
  './games/study/common.js',
  './games/study/wordchain/settings.js',
  './games/study/wordchain/game.js',
  './games/study/typing/settings.js',
  './games/study/typing/game.js',
  './games/study/idiom/data.js',
  './games/study/idiom/settings.js',
  './games/study/idiom/game.js',
  './games/study/quiz.js',
  './games/study/english/data.js',
  './games/study/english/settings.js',
  './games/study/english/game.js',
  './games/study/history/data.js',
  './games/study/history/settings.js',
  './games/study/history/game.js',
  './games/study/gugu/settings.js',
  './games/study/gugu/game.js',
  './games/puzzle/mines/settings.js',
  './games/puzzle/mines/game.js',
  './games/action/rpg/data.js',
  './games/action/rpg/skillbook.js',
  './games/action/rpg/materials.js',
  './games/action/rpg/asia.js',
  './games/action/rpg/asia2.js',
  './games/action/rpg/jurchen.js',
  './games/action/rpg/harbor.js',
  './games/action/rpg/groundkit.js', './games/action/rpg/gwork.js', './games/action/rpg/groundworker.js',
  './games/action/rpg/vground.js',
  './games/action/rpg/natcity.js',
  './games/action/rpg/capital.js',
  './games/action/rpg/gov.js',
  './games/action/rpg/shops.js',
  './games/action/rpg/korvil.js',
  './games/action/rpg/korea.js',
  './games/action/rpg/region.js',
  './games/action/rpg/village.js',
  './games/action/rpg/market.js',
  './games/action/rpg/craft.js',
  './games/action/rpg/gather.js',
  './games/action/rpg/help.js',
  './games/action/rpg/subjob.js',
  './games/action/rpg/subskill.js',
  './games/action/rpg/mainjob.js',
  './games/action/rpg/master60.js',
  './games/action/rpg/villageui.js',
  './games/action/rpg/guild.js',
  './games/action/rpg/folk.js',
  './games/action/rpg/subteach.js',
  './games/action/rpg/king.js',
  './games/action/rpg/bond.js',
  './games/action/rpg/march.js',
  './games/action/rpg/army.js',
  './games/action/rpg/demon.js',
  './games/action/rpg/rift.js',
  './games/action/rpg/siege.js',
  './games/action/rpg/riftui.js',
  './games/action/rpg/life.js',
  './games/action/rpg/mind.js',
  './games/action/rpg/kin.js',
  './games/action/rpg/first.js',
  './games/action/rpg/sunlight.js',
  './games/action/rpg/mood.js',
  './games/action/rpg/land.js',
  './games/action/rpg/folkact.js',
  './games/action/rpg/townsfolk.js',
  './games/action/rpg/alive.js',
  './games/action/rpg/deed.js',
  './games/action/rpg/fest.js',
  './games/action/rpg/rival.js',
  './games/action/rpg/paper.js',
  './games/action/rpg/annal.js',
  './games/action/rpg/sect.js',
  './games/action/rpg/standing.js',
  './games/action/rpg/guildui.js',
  './games/action/rpg/regionboss.js',
  './games/action/rpg/foes.js',
  './games/action/rpg/newdg.js',
  './games/action/rpg/mapname.js',
  './games/action/rpg/sidepath.js',
  './games/action/rpg/bigmap.js',
  './games/action/rpg/mapquest.js',
  './games/action/rpg/uniq.js',
  './games/action/rpg/natgear.js',
  './games/action/rpg/bulk.js',
  './games/action/rpg/jobfuse.js',
  './games/action/rpg/moreskill.js',
  './games/action/rpg/jobskill.js',
  './games/action/rpg/autoskill.js',
  './games/action/rpg/mouse.js',
  './games/action/rpg/roadside.js',
  './games/action/rpg/quest.js',
  './games/action/rpg/settings.js',
  './games/action/rpg/skymap.js',
  './games/action/rpg/realmap.js',
  './games/action/rpg/realtown.js',
  './games/action/rpg/world.js',
  './games/action/rpg/natnpc.js',
  './games/action/rpg/room.js',
  './games/action/rpg/net.js',
  './games/action/rpg/fxreal.js',
  './games/action/rpg/fx.js',
  './games/action/rpg/vfx.js',
  './games/action/rpg/fx3d.js',
  './games/action/rpg/bossfx.js',
  './games/action/rpg/skillsize.js',
  './games/action/rpg/weapons.js', './games/action/rpg/combo.js', './games/action/rpg/skillmove.js', './games/action/rpg/wings.js', './games/action/rpg/wpskill2.js', './games/action/rpg/wpskill.js', './games/action/rpg/seasonfuse_2.js', './games/action/rpg/seasonfuse.js', './games/action/rpg/seasonfuse2.js', './games/action/rpg/seasonfuse2b.js', './games/action/rpg/seasonfuse2c.js', './games/action/rpg/attr.js', './games/action/rpg/cndg.js', './games/action/rpg/wars.js', './games/action/rpg/dgbig.js',
  './games/action/rpg/game.js',
  './games/action/scfight/settings.js',
  './games/action/scfight/sfx.js',
  './games/action/scfight/arena.js',
  './games/action/scfight/game.js',
  './js/filter.js',
  './js/social.js',
  './js/admin.js',
  './js/banner.js',
  './js/presence.js',
  './js/botwatch.js',
  './js/shop.js',
  './js/closet.js',
  './js/furniture.js',
  './js/room.js',
  './js/updates.js',
  './js/fullscreen.js',
  './js/mapedit.js', './js/avstudio.js', './js/testgames.js',
  './js/app.js',
  './js/pwa.js',
  './icons/icon-192.png', './icons/icon-512.png', './icons/apple-touch-icon.png', './icons/favicon-64.png'
];
const MEDIA = /\.(png|jpe?g|gif|webp|svg|mp3|ogg|wav|m4a|mp4|webm|glb|gltf|bin)$/i;   // v283
const FONT_HOSTS = ['fonts.googleapis.com', 'fonts.gstatic.com', 'cdn.jsdelivr.net'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

// v388 그림·소리·영상 저장본은 버전과 따로 보관 → 업데이트를 올려도 학생 기기에 받아 둔 그림을 지우지 않음 (전에는 올릴 때마다 전부 다시 받음)
//   그림 파일을 같은 이름으로 바꿔 올리면: 쓰는 곳의 ?v= 숫자를 올리거나(가장 확실) 아래 MEDIA_CACHE 숫자를 올림. 안 올려도 받은 지 하루가 지나면 뒤에서 새로 받아 그다음부터 새 그림.
const MEDIA_CACHE = 'gogogogo-media-1';
self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys().then(keys => Promise.all(keys.filter(k => k !== VERSION && k !== MEDIA_CACHE).map(async k => {
      try {   // 옛 버전 저장본의 그림·소리는 새 보관함으로 옮긴 뒤 지움 (한 번 더 받지 않게)
        const old = await caches.open(k), media = await caches.open(MEDIA_CACHE);
        for (const req of await old.keys()) { if (MEDIA.test(new URL(req.url).pathname) && !(await media.match(req))) { const res = await old.match(req); if (res) await media.put(req, res); } }
      } catch (er) { /* noop */ }
      return caches.delete(k);
    })))
      .then(() => self.clients.claim())
  );
});
const REVAL = new Set();   // 이번에 뒤에서 새로 확인한 그림 (한 번만)

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // 우리 사이트 파일
  if (url.origin === self.location.origin) {
    // v283 그림·소리·영상처럼 잘 안 바뀌는 큰 파일: 저장본 먼저 (학교에서 여럿이 한꺼번에 접속할 때 GitHub 에 보내는 요청 줄이기)
    if (req.mode !== 'navigate' && MEDIA.test(url.pathname) && !req.headers.has('range')) {
      const save = res => { if (res.ok && res.status !== 206) { const copy = res.clone(); caches.open(MEDIA_CACHE).then(c => c.put(req, copy)).catch(() => {}); } return res; };
      e.respondWith(caches.match(req).then(hit => {
        if (hit) { const age = Date.now() - (Date.parse(hit.headers.get('date') || '') || 0); if (age > 864e5 && !REVAL.has(req.url)) { REVAL.add(req.url); e.waitUntil(fetch(req).then(save).catch(() => {})); } return hit; }   // v388 저장본 먼저 · 받은 지 하루가 넘은 것만 뒤에서 한 번 새로 확인
        return fetch(req).then(save);
      }));
      return;
    }
    // 나머지(html·js·css·txt): 인터넷 우선(항상 최신) → 끊기거나 서버가 거절(429 '요청이 너무 많음'·5xx)하면 저장본
    // v506 저장본은 같은 버전만 씀: 새 화면에 옛 js 가 섞이면 START 가 안 눌림 (버전이 다르면 못 받은 것으로 두고 index.html 이 다시 엶)
    const v = /\.(js|css)$/.test(url.pathname) && url.searchParams.get('v');
    const near = () => (!v ? caches.match(req, { ignoreSearch: true }) : VERSION.endsWith('-v' + v) ? caches.open(VERSION).then(c => c.match(url.origin + url.pathname)) : null);   // 설치 때 받아 둔 같은 버전 파일(?v= 없음)
    const fromCache = res => caches.match(req).then(r => r || near()).then(r => r || res || (req.mode === 'navigate' ? caches.match('./index.html') : Response.error()));
    e.respondWith(
      (req.mode === 'navigate' ? fetch(req.url, { cache: 'no-cache', credentials: 'same-origin' }) : fetch(req)).then(res => {   // v197 첫 화면(html)은 늘 서버에 새 것인지 물어봄
        if (res.status === 429 || res.status >= 500) return fromCache(res);   // v283
        // 배경음악처럼 나눠 받는 파일(206)은 저장하지 않음
        if (res.ok && res.status !== 206 && !req.headers.has('range')) { const copy = res.clone(); caches.open(VERSION).then(c => c.put(req, copy)).catch(() => {}); }
        return res;
      }).catch(() => fromCache(null))   // v283 그림·낱말 파일 자리에 index.html 을 주지 않음 (첫 화면만)
    );
    return;
  }

  // 글꼴·라이브러리: 저장본 우선 (바뀌지 않는 파일)
  if (FONT_HOSTS.includes(url.hostname)) {
    e.respondWith(
      caches.match(req).then(hit => hit || fetch(req).then(res => {
        if (res.ok || res.type === 'opaque') { const copy = res.clone(); caches.open(VERSION).then(c => c.put(req, copy)); }
        return res;
      }))
    );
  }
  // 그 밖(Supabase 등 데이터 요청)은 가로채지 않고 그대로 통과
});
