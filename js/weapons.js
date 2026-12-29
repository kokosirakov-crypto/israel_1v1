// Всички числа на оръжията са тук. Разсейването (spread) е в градуси.
export const LIFE = 100, ARMOR = 100, HP = LIFE + ARMOR;   // първо пада щитът, после животът
export const WEAPONS = [
  { id: 'rifle', name: 'Assault Rifle', key: 1, auto: true, rpm: 585, mag: 25, reserve: 75, reload: 2.4, draw: 0.75, speed: 5.4,
    dmg: { head: 100, body: 40, legs: 34 }, fall: [], zoom: 1.6, adsRate: 0.92, kick: 0.62, spread: { stand: 0.3, move: 3.2, walk: 1.2, grow: 0.17, max: 1.7 }, tracer: true },
  { id: 'smg', name: 'SMG', key: 2, auto: true, rpm: 800, mag: 30, reserve: 90, reload: 2.1, draw: 0.6, speed: 5.75,
    dmg: { head: 100, body: 27, legs: 22 }, fall: [[12, 0.85], [20, 0.72]], zoom: 1.3, adsRate: 0.9, kick: 0.34, spread: { stand: 0.45, move: 1.7, walk: 0.8, grow: 0.1, max: 1.6 }, tracer: false },
  { id: 'pistol', name: 'Pistol', key: 3, auto: false, rpm: 400, mag: 15, reserve: 45, reload: 1.5, draw: 0.5, speed: 5.75,
    dmg: { head: 100, body: 30, legs: 25 }, fall: [[25, 0.85]], zoom: 1.25, adsRate: 1, kick: 0.75, spread: { stand: 0.3, move: 1.9, walk: 0.8, grow: 0.3, max: 1.8 }, tracer: false },
  { id: 'knife', name: 'Knife', key: 4, melee: true, rpm: 120, heavyRpm: 65, mag: 0, reserve: 0, reload: 0, draw: 0.4, speed: 6.75,
    dmg: { light: 60, heavy: 100 }, range: 2.1, zoom: 1, spread: { stand: 0 } },
  { id: 'rpg', name: 'RPG', key: 'X', ult: true, auto: false, rpm: 60, mag: 1, reserve: 0, reload: 0, draw: 0.8, speed: 4.9, dmg: { direct: 200, near: 170, far: 40 }, zoom: 1, spread: { stand: 0 } },
];
export function damageOf(w, zone, dist) {
  if (zone === 'head') return w.dmg.head;   // изстрел в главата винаги взима 100
  let k = 1; for (const [d, f] of w.fall || []) if (dist > d) k = f;
  return Math.round((w.dmg[zone] || 0) * k);
}
// st: {ads, speed, ground, crouch, heat}. Куршумът винаги тръгва от точката в центъра.
export function spreadOf(w, st) {
  const s = w.spread; if (w.melee) return 0;
  const moving = st.speed > 3.4 ? s.move : st.speed > 0.6 ? s.walk : 0;
  if (!st.ground) return st.ads ? 4 : 7;
  if (st.ads) return moving * 0.35 + Math.max(0, st.heat - 5) * 0.05;
  return (s.stand + Math.min(s.max, st.heat * s.grow)) * (st.crouch > 0.5 ? 0.75 : 1) + moving;
}
