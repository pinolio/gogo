/*
 * skillcom RPG — 물리 속성 스킬 (선생님 2027-01-01 13:29 「모든 스킬에 원소가 들어갈 필요는 없어. 물리, 화염, 수속성, 바람속성, 땅속성, 빛, 어둠 등등 여러가지 형태로」)
 *  칼·주먹·화살로만 치는 기본 스킬은 원소를 빼고 「물리」로 바꿈. 불·물·바람·땅·번개·빛·어둠이 이름이나 설명에 있는 스킬은 그대로.
 *  물리 스킬: 몬스터의 속성에 막히거나 세지지 않음 · 효과 = 원래 원소의 효과를 이어받음 (느려짐 · 밀어내기 · 기절 · 나머지는 피해 +10% 「강한 타격」)
 *  s.fe = 타고난 기운(원래 원소). 융합은 이 기운으로 하므로 원소 짝 28가지와 이미 만든 융합 스킬은 그대로 (data.js fuBase). Skillcom Fight 도 fe 를 씀 (data.js feOf)
 *  무기마다 처음 있던 원소가 하나씩은 남게 고름 (「물·바람 스킬만 통해요」 같은 던전 때문에)
 *  ELEM 의 phys… 네 가지는 목록에 안 보이게 넣음 → 속성 방어, 장치 등 일곱 원소를 세는 곳은 그대로
 *  wpskill.js · jobfuse.js 다음, jobskill.js · game.js 앞에 부를 것
 */
(function () {
  'use strict';
  const D = window.GoRPGData; if (!D || !D.ELEM || !D.SKILLS) return;
  const LOOK = { name: '물리', color: '#DCE9FF', light: '#FFFFFF' }, FX = { phys: 'blow', physS: 'slow', physP: 'push', physT: 'stun' }, OF = { water: 'physS', wind: 'physP', thunder: 'physT' };
  const KEYS = Object.keys(FX), put = (o, v) => { if (o) KEYS.forEach(k => Object.defineProperty(o, k, { value: typeof v === 'function' ? v(k) : v, enumerable: false })); };
  put(D.ELEM, k => Object.assign({ fx: FX[k], phys: 1 }, LOOK));
  const LIST = `
    cheoldo wax1 wax3 wax4 wax6 wax7 wax8 wax10 wax15 wax16
    bongdol gaebang sorimbong wbo3 wbo5 wbo9 wbo12 wbo16
    pyeonjeon gisa wbw1 wbw2 wbw3 wbw4 wbw5 wbw9
    niten wdb1 wdb2 wdb6 wdb7 wdb9 wdb10 wdb11 wdb17
    talchum wdg2 wdg3 wdg4 wdg5 wdg6 wdg11 wdg12 wdg16
    chwigwon dangrang hyeongui nahan okite subak taekkyeon wfs1 wfs2 wfs5 wfs6 wfs11 wfs13 wfs15
    tanega wgn1 wgn3 wgn5 wgn6 wgn7 wgn8 wgn9 wgn11
    kusari wks2 wks5 wks9 wks10 wks11 wks16 wks17
    paengga wmd1 wmd4 wmd6 wmd9 wmd10 wmd15 wmd16
    muyeo pyeongon wpg6 wpg15
    ami hozoin yangga wonang wsp2 wsp3 wsp4 wsp5 wsp6 wsp9 wsp11 wsp14 wsp15
    makibishi wsr1 wsr6 wsr9 wsr11 wsr12 wsr15 
    iai wsw1 wsw2 wsw3 wsw6 wsw7 wsw9 wsw10 wsw14 wsw16 wsw19`.trim().split(/\s+/);
  LIST.forEach(id => { const s = D.SKILLS[id]; if (!s || s.fe) return; s.fe = s.el; s.el = OF[s.fe] || 'phys'; });
  window.GoRPGAttr = { LIST, KEYS, put, is: e => !!FX[e] };
})();
