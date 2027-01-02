/* 땅 그리는 일꾼 (gwork.js 가 부름): 화면과 따로 돌면서 natcity.js·korvil.js 의 paint 로 마을 땅을 그려 띠로 나누어 돌려줌 */
'use strict';
self.window = self;
importScripts(...['groundkit', 'vground', 'harbor', 'natcity', 'korvil', 'realtown', 'realmap'].map(n => n + '.js' + self.location.search));
const KIT = self.GoRPGGroundKit, TS = 32, IM = {}, BAND = 256;
const mk = (w, h) => { const c = new OffscreenCanvas(Math.max(1, w), Math.max(1, h)), x = c.getContext('2d'); x.imageSmoothingEnabled = false; return [c, x]; };
const img79 = n => IM[n] || null, CW = KIT.cityWall(img79, mk);
let job = null;
function band() {
  if (!job) return; const { id, c, y } = job, h = Math.min(BAND, c.height - y), last = y + h >= c.height; job.y += h;
  createImageBitmap(c, 0, y, c.width, h).then(bm => { self.postMessage({ id, y, bm, last }, [bm]); if (last && job && job.id === id) { c.width = c.height = 1; job = null; } }).catch(e => self.postMessage({ err: String(e) }));
}
self.onmessage = async ({ data: d }) => {
  if (d.k === 'next') { if (d.stop) job = null; else if (job && job.id === d.id) band(); return; }
  try {
    await Promise.all(Object.keys(d.im).map(async n => { const r = await fetch(d.im[n]); if (!r.ok) throw new Error('그림을 못 받음 ' + n); const b = await createImageBitmap(await r.blob()); b.naturalWidth = b.width; b.naturalHeight = b.height; IM[n] = b; }));
    const map = d.map, { w, h, t } = map; map.at = (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? 2 : t[y * w + x]); map.set = () => {};
    self.GoRPGAsia = { LOOK: d.look };
    const T = { TS, mk, ground: mk, img79, seeded: KIT.seeded, shade: KIT.shade, noise2: KIT.noise2, cityWall: CW.paintCityWall, wallImgs: CW.wallImgs, paddy: (x, f, S) => KIT.paddy(x, f, S, d.season), steleSprite: () => ({ width: 0, height: 0 }), DUNGEON: d.dg };
    if (d.kind === 'rl') { const [c, x] = mk(Math.round(w * TS * map.q), Math.round(h * TS * map.q)); x.scale(map.q, map.q); self.GoRPGReal.field(map, x, T); job = { id: d.id, c, y: 0 }; band(); return; }
    if (d.kind === 'rt') { const [c, x] = mk(w * TS, h * TS); self.GoRPGRealTown.ground(map, x, T); if (map.cityWall && map.cityWall.inner) CW.paintCityWall(map, x, 'g'); job = { id: d.id, c, y: 0 }; band(); return; }
    job = { id: d.id, c: (d.kind === 'kor' ? self.GoRPGKorVil : self.GoRPGNatCity).paint(map, T), y: 0 }; band();
  } catch (e) { job = null; self.postMessage({ err: String(e && e.stack || e) }); }
};
