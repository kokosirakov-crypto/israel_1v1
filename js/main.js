import * as THREE from './vendor/three.module.min.js';
import { buildMap, SPAWNS } from './map.js';
import { Sky } from './sky.js';
import { Character, buildViewmodel, TEAM, cadence } from './models.js';
import { makeBody, moveBody, eyeY, dirOf, rayMap, rayPlayer, rayDome, losClear, headAt } from './physics.js';
import { WEAPONS, LIFE, ARMOR, damageOf, spreadOf } from './weapons.js';
import { FX } from './fx.js';
import { SKINS } from './bibi.js';
import { Dome, Rocket, DOME_T, BLAST, KILLS } from './abilities.js';
import * as snd from './audio.js';
import { Link, Remote, newCode, inClaude } from './net.js';
import { Bot } from './bot.js';
import { S, save, FIELDS } from './settings.js';
import { rude } from './words.js';

const SHARE_URL = '';   // адресът на страницата, когато е отворена като артефакт
const $ = id => document.getElementById(id), V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = THREE.MathUtils.clamp, now = () => performance.now();
const PRE = 4000, LIVE = 100000, END = 4200, DAYS = [['Day', 11], ['Sunset', 18.4], ['Night', 22.5], ['Sunrise', 7]];

/* ---------- сцена ---------- */
const canvas = $('view');
let gl;
try { gl = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); }
catch (e) { $('load').lastElementChild.textContent = 'This browser can’t start 3D graphics (WebGL). Turn on hardware acceleration and reload.'; throw e; }
gl.toneMapping = THREE.NeutralToneMapping; gl.autoClear = false; gl.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(70, 1, .05, 400); cam.rotation.order = 'YXZ';
const vmScene = new THREE.Scene(), vmCam = new THREE.PerspectiveCamera(54, 1, .01, 5);
const map = buildMap(); scene.add(map);
const sky = new Sky(scene, vmScene), fx = new FX(scene, vmScene);
const heroes = [new Character(0), new Character(1)]; heroes.forEach(h => scene.add(h.root));
const vms = [buildViewmodel(0), buildViewmodel(1)]; vms.forEach(v => { vmScene.add(v.root); v.root.visible = false; });
const domes = [new Dome(scene, true), new Dome(scene, false)], rockets = [new Rocket(scene, fx), new Rocket(scene, fx)];   // 0 = мой, 1 = на противника

function setHour(h, share) { S.hour = h; map.userData.setLamps(sky.set(h), S.quality); if (share) link?.emit('day', h); }
function applyQuality() {
  const q = S.quality, pr = devicePixelRatio || 1; gl.setPixelRatio(q === 'low' ? Math.min(pr, 1) * .75 : q === 'mid' ? Math.min(pr, 1.25) : Math.min(pr, 2));
  const sh = q !== 'low', size = q === 'high' ? 2048 : 1024;
  if (gl.shadowMap.enabled !== sh) { gl.shadowMap.enabled = sh; sky.sun.castShadow = sh; scene.traverse(o => { if (o.material) o.material.needsUpdate = true; }); }
  if (sky.sun.shadow.mapSize.x !== size) { sky.sun.shadow.mapSize.set(size, size); sky.sun.shadow.map?.dispose(); sky.sun.shadow.map = null; }
  map.userData.setLamps(sky.lamps ?? 0, q); resize();
}
function resize() { const w = innerWidth, h = innerHeight; gl.setSize(w, h, false); cam.aspect = vmCam.aspect = w / h; vmCam.updateProjectionMatrix(); cam.updateProjectionMatrix(); }
addEventListener('resize', resize);

/* ---------- състояние ---------- */
let mode = 'menu', kind = null, link = null, opp = null, active = false, code = null, isHost = true;
const me = { team: 0, body: makeBody(), yaw: 0, pitch: 0, hp: LIFE, arm: ARMOR, dome: 0, z: true, ult: 0, shake: 0, alive: true, deadRid: 0, w: 0, prev: 2, mag: [], res: [], cool: 0, draw: 0, rel: 0, relDur: 1, relStage: 0, ads: 0, adsOn: false, heat: 0, kp: 0, ky: 0, tag: 0, stride: .5, tele: 0, k: 0, d: 0, swing: 0, bob: 0, swx: 0, swy: 0, kz: 0, noisy: 0 };
const M = { phase: 'idle', rid: 0, round: 0, score: [0, 0], end: 0, winner: -1, target: 5 }, PH = ['idle', 'pre', 'live', 'end', 'over'];
let deathAt = 0, reMe = false, reOpp = false, names = ['Red', 'Blue'], pausedAt = 0, oGround = true, oReload = false, lastBeep = 0, feedDone = 0;
const keys = new Set(), mouse = { l: false, r: false, lp: false, rp: false };
const myName = () => ($('name').value.trim() || 'Player').slice(0, 14);

/* ---------- мач ---------- */
function respawn() {
  const s = SPAWNS[me.team]; me.body = Object.assign(makeBody(), { x: s.x, y: s.y, z: s.z }); me.yaw = s.yaw; me.pitch = 0; me.hp = LIFE; me.arm = ARMOR; me.dome = 0; me.z = true; me.shake = 0; rockets.forEach(r => r.stop()); me.alive = true; me.tele++;
  me.mag = WEAPONS.map(w => w.mag); me.res = WEAPONS.map(w => w.reserve); me.rel = 0; me.cool = 0; me.heat = me.kp = me.ky = me.ads = me.tag = 0; me.adsOn = false; me.draw = .4; if (me.w >= 3) me.w = 0;
  if (kind === 'bot') opp.spawn(SPAWNS[1 - me.team], M.round); fx.clearDecals(); drawGuns();
}
function enter(phase, dur, x = {}) { Object.assign(M, x); M.phase = phase; M.end = now() + dur; onPhase(); }
function startRound(first) { if (first) { M.score = [0, 0]; M.round = 0; me.k = me.d = 0; reMe = reOpp = false; } deathAt = 0; enter('pre', first ? 7000 : PRE, { rid: M.rid + 1, round: M.round + 1, winner: -1 }); }
function onPhase() {
  const p = M.phase; $('chat').classList.toggle('over', p === 'over'); $('round').textContent = 'Round ' + M.round; $('scR').textContent = M.score[0]; $('scB').textContent = M.score[1];
  if (p === 'pre') { $('over').hidden = true; if (M.round === 1) { me.k = me.d = me.ult = 0; reMe = reOpp = false; } respawn(); lastBeep = 0; big('Round ' + M.round, '1–4 weapons,  Z Iron Dome,  X RPG'); }
  if (p === 'live') { snd.beep(true); big('Fight!', '', 900); }
  if (p === 'end') { const w = M.winner; big(w === 2 ? 'Round draw' : w === me.team ? 'Round won' : 'Round lost', `${M.score[0]} : ${M.score[1]}`); if (w !== 2) snd.result(w === me.team); }
  if (p === 'over') { const win = M.score[me.team] > M.score[1 - me.team]; big('', ''); $('oT').textContent = win ? 'Victory' : 'Defeat'; $('oS').textContent = `${names[0]} ${M.score[0]} : ${M.score[1]} ${names[1]}`; $('oD').textContent = `Your kills: ${me.k}, deaths: ${me.d}`; $('bRe').textContent = 'Rematch'; $('bRe').disabled = false; $('pause').hidden = true; $('over').hidden = false; release(); }
}
function finish(w) { if (w < 2) M.score[w]++; enter('end', END, { winner: w }); }
// Паузата е само в тренировката: спира играта и бота, а часовникът на рунда продължава, откъдето е спрял.
function paused(t) {
  const p = mode === 'game' && kind === 'bot' && !$('pause').hidden;
  if (p) pausedAt ||= t; else if (pausedAt) { const d = t - pausedAt; pausedAt = 0; M.end += d; if (deathAt) deathAt += d; }
  return p;
}
function hostTick(t) {
  if (!isHost || M.phase === 'idle' || paused(t)) return;
  if (M.phase === 'pre' && t >= M.end) enter('live', LIVE);
  else if (M.phase === 'live') {
    const md = !me.alive, od = kind === 'bot' ? !opp.alive : opp.deadRid === M.rid;
    if (md || od) { if (!deathAt) deathAt = t; if (md && od) finish(2); else if (t - deathAt > 160) finish(md ? 1 - me.team : me.team); }
    else if (t >= M.end) finish(me.hp + me.arm === opp.hp ? 2 : me.hp + me.arm > opp.hp ? me.team : 1 - me.team);
  } else if (M.phase === 'end' && t >= M.end) { if (Math.max(...M.score) >= M.target) enter('over', 1e9); else startRound(false); }
  else if (M.phase === 'over' && reMe && (reOpp || kind === 'bot')) startRound(true);
}
function guestMatch(m) {
  if (!Array.isArray(m) || m.length < 8 || !m.every(Number.isFinite) || !PH[m[0]]) return; const ch = PH[m[0]] !== M.phase || m[1] !== M.rid;
  Object.assign(M, { phase: PH[m[0]], rid: m[1], round: m[2], score: [m[3], m[4]], end: now() + m[5], winner: m[6], target: m[7] }); if (ch && M.phase !== 'idle') onPhase();
}

/* ---------- влизане и излизане ---------- */
function begin(k, team) {
  kind = k; mode = 'game'; me.team = team; vms[team].setSkin(S.skin); heroes[1 - team].setSkin(k === 'bot' ? (S.skin + 1 + (Math.random() * 2 | 0)) % 3 : 0); me.w = 0; document.body.classList.remove('menu'); music(); vms.forEach((v, i) => { v.root.visible = i === team; }); setNames();
  heroes[team].root.visible = false; heroes[1 - team].root.visible = true; feed.replaceChildren(); $('note').textContent = ''; $('chat').hidden = k !== 'net'; $('chatLog').replaceChildren(); if (k === 'net') addChat(-1, 'Press Enter to chat');
}
function setNames(o) { names[me.team] = myName(); if (o) names[1 - me.team] = String(o).slice(0, 14) || 'Opponent'; $('nameR').textContent = names[0]; $('nameB').textContent = names[1]; }
function startBot() {
  isHost = true; opp = new Bot(S.bot, { shot: (w, p, m) => remoteShot(w, p, m), hit: (d, z, w) => takeHit(d, z, w), dome: () => domeSound() }); begin('bot', 0); setNames('Bot'); M.target = S.target; opp.spawn(SPAWNS[1], 0); startRound(true); grab();
}
function openLink(role, c) {
  leave(true); $('bIn').hidden = true; code = c; isHost = role === 'host'; opp = new Remote(); try { sessionStorage.setItem(isHost ? 'duel-host' : 'duel-guest', c); } catch { /* без запомняне */ }
  if (location.hash !== '#g-' + c) try { history.replaceState(null, '', '#g-' + c); } catch { location.hash = 'g-' + c; }
  $('pMain').hidden = true; $('pWait').hidden = false; $('wLink').hidden = !isHost; $('wT').textContent = isHost ? 'Send the link to a friend' : 'Joining the game'; $('link').value = shareLink(c);
  $('wCode').replaceChildren('Code:', Object.assign(document.createElement('b'), { textContent: c })); $('wS').textContent = 'Connecting…'; $('bCopy').textContent = 'Copy';
  link = new Link({
    ready: () => { if (mode === 'menu') $('wS').textContent = isHost ? 'Ready. The game starts by itself when your friend joins.' : 'Looking for the host…'; },
    status: t => { $('wS').textContent = t; }, error: t => { $('wS').textContent = t; if (mode === 'game') $('note').textContent = t; },
    up: () => { link.emit('hi', myName(), S.hour, S.skin); if (mode === 'menu') { begin('net', isHost ? 0 : 1); setNames('Opponent'); M.target = S.target; if (isHost) startRound(true); grab(); } $('note').textContent = ''; },
    session: () => { link.emit('hi', myName(), S.hour, S.skin); opp.reset(); if (isHost && M.phase !== 'idle') startRound(true); },
    down: () => { $('note').textContent = 'Lost connection to your opponent. Waiting for them…'; },
    state: (s, t, m) => { opp.push(s, t); if (!isHost) guestMatch(m); },
    event: netEvent,
  });
  link.start(role, c);
}
function leave(quiet) {
  pausedAt = 0; link?.close(); link = null; opp = null; kind = null; M.phase = 'idle'; M.rid = 0; mode = 'menu'; closeChat(); $('chatI').value = ''; $('chat').hidden = true; $('chat').classList.remove('over'); release(); document.body.classList.add('menu'); music(); $('pause').hidden = $('over').hidden = true; $('pMain').hidden = false; $('pWait').hidden = true; vms.forEach(v => { v.root.visible = false; }); heroes.forEach(h => { h.root.visible = true; h.dead = 0; }); $('hurt').style.opacity = $('scope').style.opacity = 0;
  if (!quiet && location.hash) try { history.replaceState(null, '', location.pathname + location.search); } catch { location.hash = ''; }
}
const shareLink = c => (inClaude() && SHARE_URL ? SHARE_URL : location.href.split('#')[0]) + '#g-' + c;
const parseCode = s => (String(s).trim().toLowerCase().match(/(?:g-)?([a-z0-9]{5})$/) || [])[1];

function netEvent(type, a) {
  const num = a.every(v => typeof v === 'string' || Number.isFinite(v)); if (!num) return;
  if (type === 'hi') { setNames(a[0]); heroes[1 - me.team].setSkin(SKINS[a[2]] ? a[2] | 0 : 0); if (!isHost && a[1] >= 0 && a[1] <= 24) setHour(a[1]); }
  else if (type === 'day') { if (a[0] >= 0 && a[0] <= 24) { setHour(a[0]); toast('Your opponent changed the time of day'); } }
  else if (type === 'shot') { if (WEAPONS[a[0]]) remoteShot(a[0], { x: a[1], y: a[2], z: a[3] }, a[4] ? { axis: 'xyz'[a[4] - 1], sign: a[5], mat: a[6] } : null); }
  else if (type === 'dome') { if (mode === 'game') domeSound(); }
  else if (type === 'rkt') { if (mode === 'game' && opp.ready) { const o = V3(a[0], a[1], a[2]); heroes[1 - me.team].kick = 1; rockets[1].fire(o, V3(a[3], a[4], a[5]).normalize(), heroes[1 - me.team].muzzleWorld(V3())); snd.launch(o, muffledAt(o)); } }
  else if (type === 'boom') { if (mode === 'game') { rockets[1].stop(); blast(V3(a[0], a[1], a[2])); } }
  else if (type === 'hit') { if (a[0] === M.rid && WEAPONS[a[3]]) takeHit(clamp(a[1], 0, 200), a[2], a[3]); }
  else if (type === 'die') { if (a[0] === M.rid) killed(a[1], a[2] === 'head'); }
  else if (type === 'msg') { const s = cleanMsg(a[0]); if (s && mode === 'game') { addChat(1 - me.team, s); snd.message(); } }
  else if (type === 're') { reOpp = true; if (M.phase === 'over') $('oD').textContent = 'Your opponent wants a rematch.'; }
}

/* ---------- бой ---------- */
const oppP = () => ({ x: opp.x, y: opp.y, z: opp.z, yaw: opp.yaw, crouch: opp.crouch });
const oppAlive = () => opp && opp.ready && (kind === 'bot' ? opp.alive : opp.deadRid !== M.rid);
function fire(heavy) {
  const w = WEAPONS[me.w], b = me.body, sp = Math.hypot(b.vx, b.vz), eye = V3(b.x, eyeY(b), b.z);
  if (w.melee) {
    me.cool = 60 / (heavy ? w.heavyRpm : w.rpm); me.swing = 1; me.heavy = heavy; snd.shot(3); link?.emit('shot', 3, 0, 0, 0, 0); let best = null;
    for (const a of [0, -.13, .13, -.26, .26]) { const d = dirOf(me.yaw + a, me.pitch), h = oppAlive() && rayPlayer(eye, d, oppP()), m = rayMap(eye, d, w.range); if (h && h.t < w.range && (!m || h.t < m.t)) { best = d; break; } if (!a && m) fx.impact(eye.clone().addScaledVector(d, m.t), m.axis, m.sign, m.mat); }
    if (best) { const f = dirOf(opp.yaw, 0), back = f.x * best.x + f.z * best.z > .5; deal((heavy ? w.dmg.heavy : w.dmg.light) * (back ? 2 : 1), 'body', eye.clone().addScaledVector(V3(best.x, best.y, best.z), 1)); } return;
  }
  if (w.ult) return launch(eye);
  me.mag[me.w]--; me.cool = 60 / (w.rpm * (me.ads > .5 ? w.adsRate : 1));
  const sr = spreadOf(w, { ads: me.ads > .8, speed: sp, ground: b.ground, crouch: b.crouch, heat: me.heat }) * Math.PI / 180, an = Math.random() * 6.283, r = Math.sqrt(Math.random()) * sr;
  const dir = V3(Math.cos(an) * Math.tan(r), Math.sin(an) * Math.tan(r), -1).normalize().applyEuler(new THREE.Euler(me.pitch + me.kp, me.yaw + me.ky, 0, 'YXZ'));
  me.heat++; const m = rayMap(eye, dir), body = oppAlive() && rayPlayer(eye, dir, oppP()), rd = oppAlive() && opp.shield ? rayDome(eye, dir, opp) : Infinity, dome = rd < (m ? m.t : 80) || (body && opp.shield && (!m || body.t < m.t)), h = body, hit = !dome && h && (!m || h.t < m.t), t = dome ? Math.min(rd, body ? body.t : Infinity) : hit ? h.t : m ? m.t : 80, p = eye.clone().addScaledVector(dir, t);
  if (hit) deal(damageOf(w, h.zone, h.t), h.zone, p); else if (dome) { domes[1].ping(); fx.burst(p, 8, '#9fd0ff', 3); snd.ping(p); } else if (m) fx.impact(p, m.axis, m.sign, m.mat);
  // в scope камерата и точката стоят на място; откатът е само когато стреляш без scope
  if (me.ads < .5) { me.kp += w.kick * Math.PI / 180 * (me.heat < 10 ? 1 : .45); me.ky += (Math.random() - .5) * w.kick * .9 * Math.PI / 180; } me.kz = 1;
  const G = vms[me.team].guns[me.w], q = V3(); G.muzzleObj.getWorldPosition(q); fx.flash(true, q, eye.clone().addScaledVector(dir, 1), me.w > 0);
  if (w.tracer || me.w === 1) { const R = V3(1, 0, 0).applyEuler(cam.rotation); fx.tracer(eye.clone().addScaledVector(dir, .9).addScaledVector(R, .09 * (1 - me.ads)).add(V3(0, -.07, 0)), p, w.tracer); }
  snd.shot(me.w); link?.emit('shot', me.w, +p.x.toFixed(2), +p.y.toFixed(2), +p.z.toFixed(2), !hit && !dome && m ? 'xyz'.indexOf(m.axis) + 1 : 0, m ? m.sign : 0, m ? m.mat : '');
}
// RPG: ракетата лети от моята страна, аз решавам къде е избухнала и колко взима
function launch(eye) {
  const d = V3(0, 0, -1).applyEuler(new THREE.Euler(me.pitch, me.yaw, 0, 'YXZ')), R = V3(1, 0, 0).applyEuler(cam.rotation), from = eye.clone().addScaledVector(d, .8).addScaledVector(R, .14).add(V3(0, -.1, 0));
  me.mag[4] = 0; me.ult = 0; me.cool = .5; me.kz = 2.4; me.kp += .035; rockets[0].fire(eye.clone().addScaledVector(d, .3), d, from); snd.launch(); link?.emit('rkt', ...[eye.x, eye.y, eye.z, d.x, d.y, d.z].map(q => +q.toFixed(3))); me.stow = .45;
}
const muffledAt = p => !losClear({ x: me.body.x, y: eyeY(me.body), z: me.body.z }, p);
function domeSound() { if (opp) snd.dome({ x: opp.x, y: opp.y + 1, z: opp.z }, muffledAt({ x: opp.x, y: opp.y + 1, z: opp.z })); }
function blast(p) { fx.boom(p); const b = me.body, d = Math.hypot(p.x - b.x, p.y - b.y - 1, p.z - b.z); snd.boom(p, d > 3 && muffledAt(p)); me.shake = Math.max(me.shake, clamp(1.3 - d / 13, 0, 1)); }
function rocketTest(p, d, len) {
  const m = rayMap(p, d, len); let t = m && m.t <= len ? m.t : null; if (!oppAlive()) return t;
  const h = opp.shield ? Math.min(rayDome(p, d, opp), rayPlayer(p, d, oppP())?.t ?? Infinity) : rayPlayer(p, d, oppP())?.t ?? Infinity; if (h <= len && (t === null || h < t)) { rockets[0].direct = true; t = h; } return t;
}
function explode(p) {
  const direct = rockets[0].direct; rockets[0].direct = false; blast(p); link?.emit('boom', ...[p.x, p.y, p.z].map(q => +q.toFixed(2))); if (!oppAlive()) return; if (opp.shield) { if (direct) { domes[1].ping(); snd.ping(p); } return; }
  const q = { x: opp.x, y: clamp(p.y, opp.y + .2, opp.y + 1.6), z: opp.z }, d = Math.max(0, p.distanceTo(q) - .3), D = WEAPONS[4].dmg; if (!direct && (d > BLAST || ![.3, 1.1, 1.6].some(y => losClear(p, { x: opp.x, y: opp.y + y, z: opp.z })))) return;
  deal(direct ? D.direct : Math.round(D.near + (D.far - D.near) * d / BLAST), 'body', V3(q.x, q.y, q.z), 4);
}
function castDome() { if (!me.alive || M.phase !== 'live' || !me.z) return; me.z = false; me.dome = DOME_T; snd.dome(); link?.emit('dome'); }
function deal(d, zone, p, w = me.w) {
  fx.burst(p, 12, TEAM[1 - me.team].glow, 3); snd.hitmark(zone === 'head'); const h = $('hit'); h.className = zone === 'head' ? 'head' : ''; hitT = .28;
  if (kind === 'bot') { if (M.phase === 'live' && opp.hurt(d, w)) killed(w, zone === 'head'); } else link.emit('hit', M.rid, d, zone, w);
}
let hitT = 0, hurtT = 0, dirT = 0;
function killed(w, head) { me.k++; if (me.ult < KILLS && ++me.ult === KILLS) { snd.ready(); toast('RPG ready. Press X'); } $('hit').className = 'kill'; hitT = .5; snd.kill(); addFeed(me.team, w, head); }
function takeHit(d, zone, w) {
  if (!me.alive || M.phase !== 'live') return; if (me.dome > 0 && w !== 3) { domes[0].ping(); snd.ping(); return; }
  const a0 = Math.min(me.arm, d); me.arm -= a0; me.hp = Math.max(0, me.hp - (d - a0)); me.tag = .45; hurtT = 1; snd.hurt();
  const a = Math.atan2(-(opp.x - me.body.x), -(opp.z - me.body.z)) - me.yaw; $('dir').style.transform = `rotate(${-a}rad)`; dirT = 1.1;
  if (me.hp <= 0) { me.alive = false; me.deadRid = M.rid; me.d++; me.deadT = 0; me.adsOn = false; link?.emit('die', M.rid, w, zone); addFeed(1 - me.team, w, zone === 'head'); big('Eliminated', ''); }
}
function remoteShot(w, p, m) {
  if (!opp || !opp.ready) return; const mz = heroes[1 - me.team].muzzleWorld(V3()), e = { x: me.body.x, y: eyeY(me.body), z: me.body.z }, muf = !losClear(e, { x: opp.x, y: opp.y + 1.4, z: opp.z }); heroes[1 - me.team].kick = 1; snd.shot(w, mz, muf); if (w === 3) return;
  const P = V3(p.x, p.y, p.z); fx.flash(false, mz, mz, w > 0); if (w < 2) fx.tracer(mz, P, w === 0); if (m && 'xyz'.includes(m.axis)) fx.impact(P, m.axis, m.sign, m.mat);
}
function select(i) { if (i === me.w || !me.alive || !WEAPONS[i]) return; if (i === 4 && me.ult < KILLS) { snd.click(); return toast(`RPG: ${me.ult} of ${KILLS} kills`); } if (me.w !== 4) me.prev = me.w; me.stow = 0; if (i === 4) me.mag[4] = 1; me.w = i; me.draw = WEAPONS[i].draw; me.rel = 0; me.adsOn = false; me.ads = 0; me.heat = 0; me.kp = me.ky = 0; me.swing = 0; snd.reload(2); drawGuns(); }
function startReload() { const w = WEAPONS[me.w]; if (w.melee || w.ult || me.rel > 0 || me.mag[me.w] >= w.mag || me.res[me.w] <= 0 || !me.alive) return; me.rel = me.relDur = w.reload; me.relStage = 0; me.adsOn = false; }

/* ---------- игра: един кадър ---------- */
function play(dt, t) {
  const b = me.body, w = WEAPONS[me.w], live = M.phase === 'live' || M.phase === 'end', can = active && me.alive;
  let f = 0, s = 0; if (can && live) { f = (keys.has('KeyW') || keys.has('ArrowUp')) - (keys.has('KeyS') || keys.has('ArrowDown')); s = (keys.has('KeyD') || keys.has('ArrowRight')) - (keys.has('KeyA') || keys.has('ArrowLeft')); }
  const crouch = can && (keys.has('ControlLeft') || keys.has('ControlRight') || keys.has('KeyC')), walk = keys.has('ShiftLeft') || keys.has('ShiftRight'), l = Math.hypot(f, s) || 1, cy = Math.cos(me.yaw), sy = Math.sin(me.yaw);
  if (can && !w.melee && !w.ult && (S.adsToggle ? mouse.rp : false)) me.adsOn = !me.adsOn; if (!S.adsToggle) me.adsOn = can && !w.melee && !w.ult && mouse.r; if (me.rel > 0 || me.draw > .12) me.adsOn = false;
  me.ads = clamp(me.ads + (me.adsOn ? dt : -dt) / .13, 0, 1); me.tag = Math.max(0, me.tag - dt);
  const speed = w.speed * (crouch ? .5 : walk ? .54 : 1) * (1 - .24 * me.ads) * (me.tag > 0 ? .7 : 1) * (s && f < 0 ? .95 : 1);
  if (me.alive) moveBody(b, (-sy * f + cy * s) / l, (-cy * f - sy * s) / l, speed, can && live && keys.has('Space'), crouch, dt);
  const v = Math.hypot(b.vx, b.vz); if (b.landed > 5) { snd.land(); me.noisy = .4; }
  const loud = b.ground && v > 3.5 && !walk && !crouch, foot = Math.floor(me.stride); if (b.ground && v > .2) me.stride += dt * cadence(v) / Math.PI;
  if (loud && Math.floor(me.stride) !== foot) snd.step(null, false, b.y > .3, foot & 1); if (loud) { me.noisy = .25; } me.noisy = Math.max(0, me.noisy - dt);

  /* способности */
  me.dome = Math.max(0, me.dome - dt); if (me.stow > 0 && (me.stow -= dt) <= 0 && me.w === 4) select(me.prev === 4 ? 0 : me.prev);
  domes[0].update(me.alive && me.dome > 0, b, dt); domes[1].update(!!opp.ready && oppAlive() && opp.shield, opp, dt);
  rockets[0].update(dt, rocketTest, explode); rockets[1].update(dt, (p, d, len) => { const m = rayMap(p, d, len); return m && m.t <= len ? m.t : null; }, () => {}); me.shake *= Math.exp(-dt * 5);

  /* оръжие */
  me.cool = Math.max(-.02, me.cool - dt); me.draw = Math.max(0, me.draw - dt);
  if (me.rel > 0) { const q = 1 - me.rel / me.relDur; if (me.relStage === 0 && q > .2) { me.relStage = 1; snd.reload(0); } if (me.relStage === 1 && q > .6) { me.relStage = 2; snd.reload(1); } me.rel -= dt; if (me.rel <= 0) { const n = Math.min(w.mag - me.mag[me.w], me.res[me.w]); me.mag[me.w] += n; me.res[me.w] -= n; snd.reload(2); } }
  const trig = can && M.phase === 'live' && me.draw <= 0 && me.cool <= 0;
  if (trig && w.melee) { if (mouse.l || mouse.lp) fire(false); else if (mouse.r || mouse.rp) fire(true); }
  else if (trig && me.rel <= 0 && (w.auto ? mouse.l : mouse.lp)) { if (me.mag[me.w] > 0) { fire(); if (!me.mag[me.w] && me.res[me.w]) setTimeout(() => mode === 'game' && !me.mag[me.w] && startReload(), 250); } else if (!w.ult) { if (mouse.lp) snd.click(); startReload(); } }
  if (me.cool <= 0 && !(w.auto && mouse.l)) me.heat = Math.max(0, me.heat - dt * 14); const rec = Math.exp(-dt * (mouse.l && w.auto ? 2.2 : 9)); me.kp *= rec; me.ky *= rec; mouse.lp = mouse.rp = false;

  /* противник */
  if (kind === 'bot') { opp.update(dt, { x: b.x, y: b.y, z: b.z, yaw: me.yaw, crouch: b.crouch, alive: me.alive, noisy: me.noisy > 0 }, M.phase === 'live'); } else opp.update(dt);
  const H = heroes[1 - me.team], oa = kind === 'bot' ? opp.alive : opp.deadRid !== M.rid; H.root.visible = opp.ready; if (opp.ready) H.update({ x: opp.x, y: opp.y, z: opp.z, yaw: opp.yaw, pitch: opp.pitch, crouch: opp.crouch, weapon: opp.weapon, vx: opp.vx, vz: opp.vz, ground: opp.ground, alive: oa, reload: opp.reload }, dt);
  if (opp.ready && oa) {
    const P = { x: opp.x, y: opp.y + .2, z: opp.z }, ov = Math.hypot(opp.vx, opp.vz), muf = () => !losClear({ x: b.x, y: eyeY(b), z: b.z }, { x: opp.x, y: opp.y + 1.2, z: opp.z });
    if (H.step >= 0 && ov > 3.5 && !opp.walk && opp.crouch < .3) { const q = H.legs[1 - H.step].foot.getWorldPosition(V3()); snd.step(q, muf(), opp.y > .3, H.step); } if (opp.ground && !oGround) snd.land(P, muf()); oGround = opp.ground; if (opp.reload && !oReload) { snd.reload(0, P, muf()); } oReload = opp.reload;
  }

  /* камера */
  let ey = eyeY(b); cam.rotation.set(me.pitch + me.kp, me.yaw + me.ky, 0);
  if (!me.alive) { me.deadT = Math.min(1, me.deadT + dt * 2); const e = me.deadT * me.deadT; ey = ey + (b.y + .3 - ey) * e; cam.rotation.z = e * .5; }
  if (me.shake > .01) { cam.rotation.z += Math.sin(t * .071) * .035 * me.shake; cam.rotation.x += Math.sin(t * .093) * .02 * me.shake; }
  cam.position.set(b.x, ey, b.z); zoomCam();
  viewmodel(dt, v); const fw = dirOf(me.yaw, me.pitch); snd.listener(cam.position, fw);
}
function zoomCam() { const w = WEAPONS[me.w], hf = S.fov * Math.PI / 180, vf = 2 * Math.atan(Math.tan(hf / 2) * 9 / 16), z = 1 + (w.zoom - 1) * ease(me.ads), fov = 2 * Math.atan(Math.tan(vf / 2) / z) * 180 / Math.PI; if (Math.abs(cam.fov - fov) > .01) { cam.fov = fov; cam.updateProjectionMatrix(); } }
const ease = x => x * x * (3 - 2 * x);
function viewmodel(dt, v) {
  const VM = vms[me.team]; VM.root.visible = me.alive; const b = me.body, G = VM.guns[me.w], a = ease(me.ads), i = 1 - a; VM.guns.forEach((g, k) => { g.holder.visible = k === me.w; });
  me.bob = (me.stride - .5) * Math.PI; me.kz *= Math.exp(-dt * 18); const q = Math.min(1, dt * 12); me.swx += (0 - me.swx) * q; me.swy += (0 - me.swy) * q; me.swing = Math.max(0, me.swing - dt * (me.heavy ? 2.2 : 3.6));
  const mv = Math.min(1, v / 5) * i, dr = me.draw / WEAPONS[me.w].draw, r = me.rel > 0 ? Math.sin(Math.min(1, (1 - me.rel / me.relDur) * 1.02) * Math.PI) : 0, rl = Math.min(1, r * 1.8), h = G.holder, [hx, hy, hz] = G.hip, sw = me.swing > 0 ? Math.sin(me.swing * Math.PI) : 0;
  h.position.set(hx * i + (Math.cos(me.bob) * .009 * mv + me.swx) * i, hy * i - G.sight * a + (-Math.abs(Math.sin(me.bob)) * .011 * mv + me.swy - b.vy * .003 - b.crouch * .008) * i - dr * .22 - rl * .055, hz * i - G.dist * a + me.kz * (.035 * i + .012 * a));
  h.rotation.set((me.kz * .05 + me.swy * 1.5) * i - dr * .8 + rl * .28, (me.swx * 1.6 + .03) * i + rl * .18, rl * .42 + me.swx * i);
  if (me.w === 3) { h.rotation.x += .5 - sw * (me.heavy ? .3 : .9); h.rotation.y += .35 + sw * (me.heavy ? 0 : 1); h.rotation.z += -.5; h.position.x -= sw * (me.heavy ? .1 : .16); h.position.z -= sw * (me.heavy ? .24 : .12); }
  if (G.rocket) G.rocket.visible = me.mag[4] > 0; if (G.mag) { const p = me.rel > 0 ? 1 - me.rel / me.relDur : 0, out = p > .18 && p < .62 ? Math.sin((p - .18) / .44 * Math.PI) : 0; G.my ??= G.mag.position.y; G.mag.position.y = G.my - out * .28; if (G.left && me.w !== 2) { G.left.position.set(0, -out * .2, out * .14); } }
}

/* ---------- HUD ---------- */
const feed = $('feed'); let bigTimer;
function big(t, s, ms) { clearTimeout(bigTimer); $('bigT').textContent = t; $('bigS').textContent = s; $('big').classList.toggle('on', !!t); if (ms) bigTimer = setTimeout(() => $('big').classList.remove('on'), ms); }
let toastT; function toast(t) { $('note').textContent = t; clearTimeout(toastT); toastT = setTimeout(() => { if ($('note').textContent === t) $('note').textContent = ''; }, 2500); }
function addFeed(team, w, head) { const d = document.createElement('div'), sp = (c, x) => Object.assign(document.createElement(c ? 'span' : 'em'), { className: c, textContent: x }); d.append(sp(team ? 'b' : 'r', names[team]), sp('', WEAPONS[w].name + (head ? ', headshot' : '')), sp(team ? 'r' : 'b', names[1 - team])); feed.append(d); setTimeout(() => d.remove(), 5000); }
function drawGuns() { $('guns').replaceChildren(...WEAPONS.filter(w => !w.ult).map((w, i) => { const l = document.createElement('li'); l.className = i === me.w ? 'on' : ''; l.append(w.name, Object.assign(document.createElement('b'), { textContent: i + 1 })); return l; })); }
const cache = {}; const txt = (id, v) => { if (cache[id] !== v) { cache[id] = v; $(id).textContent = v; } };
let fN = 0, fT = 0;
function hud(dt, t) {
  const w = WEAPONS[me.w], left = Math.max(0, M.end - t), sec = Math.ceil(left / 1000);
  if (M.phase === 'pre') { txt('time', '0:0' + Math.min(9, sec)); if (sec <= 3 && sec !== lastBeep) { lastBeep = sec; snd.beep(); big(sec, 'Round ' + M.round); } } else if (M.phase === 'live') txt('time', `${sec / 60 | 0}:${String(sec % 60).padStart(2, '0')}`);
  txt('hp', me.hp); txt('arm', me.arm); if (cache.hb !== me.hp) { cache.hb = me.hp; $('hpbar').style.width = me.hp / LIFE * 100 + '%'; } if (cache.ab !== me.arm) { cache.ab = me.arm; $('armbar').style.width = me.arm / ARMOR * 100 + '%'; }
  const zs = me.dome > 0 ? 'on' : me.z ? 'ready' : 'used', xs = me.w === 4 ? 'on' : me.ult >= KILLS ? 'ready' : 'used'; if (cache.zs !== zs) $('abZ').className = cache.zs = zs; if (cache.xs !== xs + me.ult) { cache.xs = xs + me.ult; $('abX').className = xs; [...$('pips').children].forEach((q, i) => { q.className = i < me.ult ? 'lit' : ''; }); }
  txt('zT', me.dome > 0 ? Math.ceil(me.dome) : 'Z');
  txt('mag', w.melee ? '∞' : me.mag[me.w]); txt('res', w.melee || w.ult ? '' : me.rel > 0 ? 'reloading' : me.res[me.w]);
  $('dot').style.display = me.alive && me.ads > .5 ? '' : 'none'; $('cross').style.display = me.alive && me.ads <= .5 ? '' : 'none'; hitT = Math.max(0, hitT - dt); $('hit').style.opacity = Math.min(1, hitT * 5); hurtT = Math.max(0, hurtT - dt * 1.8); $('hurt').style.opacity = me.alive ? Math.max(hurtT * .75, me.hp < 40 ? .28 : 0) : .5; dirT = Math.max(0, dirT - dt); $('dir').style.opacity = me.alive ? Math.min(1, dirT) : 0; $('scope').style.opacity = me.ads;
}
function counters(t) { fN++; if (t - fT > 500) { const f = Math.round(fN * 1000 / (t - fT)); fT = t; fN = 0; txt('fps', S.showFps ? f + ' FPS' : ''); txt('ping', link?.open ? Math.round(link.ping) + ' ms' : ''); } }

/* ---------- чат ---------- */
const cleanMsg = s => String(s ?? '').replace(/\s+/g, ' ').trim().slice(0, 120), typing = () => document.activeElement === $('chatI');
function addChat(team, s) {   // team: 0 червен, 1 син, -1 съобщение от играта
  const L = $('chatLog'), p = document.createElement('p'); p.className = team < 0 ? 's' : team ? 'b' : 'r'; if (team >= 0) p.append(Object.assign(document.createElement('b'), { textContent: names[team] + ':' })); p.append(s);
  L.append(p); while (L.children.length > 40) L.firstChild.remove(); L.scrollTop = L.scrollHeight; setTimeout(() => { p.classList.add('old'); }, 9000);
}
let jokeT; function joke() { $('joke').hidden = false; clearTimeout(jokeT); jokeT = setTimeout(() => { $('joke').hidden = true; }, 3000); }   // вижда го само авторът; съобщението пак се праща
function openChat() { keys.clear(); mouse.l = mouse.r = false; $('chat').classList.add('open'); $('chatI').focus({ preventScroll: true }); $('chatLog').scrollTop = 1e6; }
function closeChat() { $('chat').classList.remove('open'); if (typing()) { $('chatI').blur(); canvas.focus({ preventScroll: true }); } $('chatLog').scrollTop = 1e6; }
$('chatF').onsubmit = e => {
  e.preventDefault(); const s = cleanMsg($('chatI').value); if (!s) return closeChat(); if (!link?.open) return toast('Not connected. Your message was not sent.');
  if (rude(s)) joke(); link.emit('msg', s); addChat(me.team, s); $('chatI').value = ''; closeChat();
};
$('chatI').onfocus = () => $('chat').classList.add('open'); $('chatI').onblur = () => $('chat').classList.remove('open');

/* ---------- мрежов такт ---------- */
let lastSend = 0;
function net(t) {
  hostTick(t); if (!link || mode !== 'game') return;
  if (t - lastSend >= 27) { lastSend = t; const b = me.body, r = (v, n = 1000) => Math.round(v * n) / n, fl = (b.ground ? 1 : 0) | (me.adsOn ? 2 : 0) | (keys.has('ShiftLeft') || b.crouch > .5 ? 4 : 0) | (me.rel > 0 ? 8 : 0) | (me.dome > 0 ? 16 : 0);
    link.send([r(b.x), r(b.y), r(b.z), r(me.yaw), r(me.pitch), r(b.crouch, 100), fl, me.w, me.hp + me.arm, me.deadRid, me.tele], isHost ? [PH.indexOf(M.phase), M.rid, M.round, M.score[0], M.score[1], Math.round(clamp(M.end - t, 0, 1e6)), M.winner, M.target] : null); }
  if (link.open && link.silent() > 3500) $('note').textContent = 'No signal from your opponent. Waiting for them…'; else if ($('note').textContent.startsWith('No signal')) $('note').textContent = '';
}
setInterval(() => net(now()), 15);

/* ---------- главен цикъл ---------- */
let last = now(), nextR = 0, fence = null;
// V-Sync: включен = по кадър на всяко опресняване на монитора (rAF); изключен = рисува веднага щом видеокартата е готова
const mc = new MessageChannel(); mc.port1.onmessage = () => frame();
function later(t) { if (S.vsync || document.hidden) requestAnimationFrame(frame); else if (S.fps && nextR - t > 7) setTimeout(frame, nextR - t - 5); else mc.port2.postMessage(0); }
function gpuReady() { if (S.vsync || !fence) return true; const g = gl.getContext(), s = g.clientWaitSync(fence, 0, 0); if (s === g.TIMEOUT_EXPIRED) return false; g.deleteSync(fence); fence = null; return true; }
function frame() {
  const t = now(); later(t); if (!gpuReady()) return; if (S.fps) { const g = 1000 / S.fps; if (t < nextR - 1) return; nextR = Math.max(nextR + g, t); if (nextR < t + g * .25) nextR = t + g; else if (nextR > t + g) nextR = t + g; }
  const dt = Math.min(.05, (t - last) / 1000); last = t;
  const stop = paused(t); if (mode === 'game') { if (stop) zoomCam(); else { play(dt, t); hud(dt, t); net(t); } } else menuScene(dt, t);
  fx.update(stop ? 0 : dt); sky.dome.position.copy(cam.position); gl.clear(); gl.render(scene, cam); if (mode === 'game') { gl.clearDepth(); gl.render(vmScene, vmCam); } if (!S.vsync) { const g = gl.getContext(); fence = g.fenceSync(g.SYNC_GPU_COMMANDS_COMPLETE, 0); g.flush(); } counters(t);
}
function menuScene(dt, t) {
  const wide = innerWidth > 900, a = matchMedia('(prefers-reduced-motion:reduce)').matches ? 0 : Math.sin(t / 5200) * .12, cx = -.6 + a * 5, cz = -4.15;
  cam.position.set(cx + 2.75, 1.5, 1.1 + a); cam.lookAt(-10, 1.4, wide ? 1.1 : .7); cam.rotateY(wide ? .27 : 0); if (cam.fov !== 48) { cam.fov = 48; cam.updateProjectionMatrix(); }
  const pose = (h, x, z, yaw, w, i) => h.update({ x, y: 0, z, yaw, pitch: Math.sin(t / 1400 + i) * .02 - .03, crouch: i ? .0 : 0, weapon: w, vx: 0, vz: 0, ground: true, alive: true }, dt);
  heroes[0].setSkin(S.skin); heroes[1].setSkin((S.skin + 1) % SKINS.length);   // отпред е избраният герой
  pose(heroes[0], -1.5, 1.75, -Math.PI / 2 - .12, 0, 0); pose(heroes[1], -1.55, .05, -Math.PI / 2 - .22, 4, 1);
}

/* ---------- вход ---------- */
function grab() {
  snd.initAudio(); active = true; $('pause').hidden = true; if (!canvas.requestPointerLock) return; canvas.focus({ preventScroll: true });
  const again = () => { if (mode !== 'game') return; active = true; };   // без заключена мишка пак се играе, докато курсорът е над играта
  try { const p = canvas.requestPointerLock({ unadjustedMovement: true }); p?.catch?.(e => { if (e.name === 'NotSupportedError') { const q = canvas.requestPointerLock(); q?.catch?.(again); } else if (document.pointerLockElement !== canvas) { active = false; if (mode === 'game' && M.phase !== 'over') openPause(kind === 'bot' ? 'Paused' : 'Click Resume to capture the mouse'); } }); } catch { again(); }
}
function release() { active = false; keys.clear(); mouse.l = mouse.r = false; if (document.pointerLockElement) document.exitPointerLock(); }
function openPause(title) { $('pT').textContent = typeof title === 'string' ? title : mode === 'game' && kind === 'bot' ? 'Paused' : 'Settings'; $('bResume').textContent = mode === 'game' ? 'Resume' : 'Done'; $('bLeave').hidden = mode !== 'game'; drawFields(); $('pause').hidden = false; }
document.addEventListener('pointerlockchange', () => { if (document.pointerLockElement === canvas) { active = true; $('pause').hidden = true; } else if (mode === 'game' && active) { closeChat(); release(); if (M.phase !== 'over') openPause(); } });
canvas.addEventListener('mousedown', e => { if (mode !== 'game') return; e.preventDefault(); snd.initAudio(); if (typing()) return closeChat(); if (!active || (document.pointerLockElement !== canvas && canvas.requestPointerLock)) { if ($('pause').hidden && $('over').hidden) grab(); if (!active) return; } if (e.button === 0) mouse.l = mouse.lp = true; if (e.button === 2) mouse.r = mouse.rp = true; });
addEventListener('mouseup', e => { if (e.button === 0) mouse.l = false; if (e.button === 2) mouse.r = false; });
addEventListener('contextmenu', e => { if (mode === 'game') e.preventDefault(); });
addEventListener('mousemove', e => {
  if (!active || mode !== 'game' || !me.alive) return; if (Math.abs(e.movementX) > 600 || Math.abs(e.movementY) > 600) return;   // единични скокове на мишката от браузъра
  const w = WEAPONS[me.w], k = .07 * Math.PI / 180 * S.sens * (me.ads > .5 ? S.adsSens / w.zoom : 1); me.yaw -= e.movementX * k; me.pitch = clamp(me.pitch - e.movementY * k, -1.5, 1.5); me.yaw = Math.atan2(Math.sin(me.yaw), Math.cos(me.yaw));
  me.swx = clamp(me.swx - e.movementX * .00012, -.03, .03); me.swy = clamp(me.swy + e.movementY * .00012, -.03, .03);
});
addEventListener('wheel', e => { if (active && mode === 'game') select((me.w + (e.deltaY > 0 ? 1 : 3)) % 4); }, { passive: true });
addEventListener('keydown', e => {
  if (mode !== 'game') return; if (typing()) { if (e.code === 'Escape') { e.preventDefault(); closeChat(); } return; }
  if (/^(Numpad)?Enter$/.test(e.code) && !e.repeat && kind === 'net' && (active || (M.phase === 'over' && e.target.tagName !== 'BUTTON'))) { e.preventDefault(); return openChat(); }
  if (e.code === 'Escape' && active && !document.pointerLockElement) { release(); return openPause(); } if (!active) return;
  if (!/^F\d+$/.test(e.code)) e.preventDefault(); if (e.repeat) return; keys.add(e.code);
  const n = ['Digit1', 'Digit2', 'Digit3', 'Digit4'].indexOf(e.code); if (n >= 0) select(n); if (e.code === 'KeyQ') select(me.prev); if (e.code === 'KeyR') startReload(); if (e.code === 'KeyZ') castDome(); if (e.code === 'KeyX') select(me.w === 4 ? me.prev : 4);
  if (e.code === 'KeyN') { const i = DAYS.findIndex(d => Math.abs(d[1] - S.hour) < .6), d = DAYS[(i + 1) % 4]; setHour(d[1], true); save(); toast(d[0]); } if (e.code === 'KeyF') full();
});
addEventListener('keyup', e => keys.delete(e.code));
addEventListener('blur', () => { keys.clear(); mouse.l = mouse.r = false; });
addEventListener('beforeunload', e => { if (mode === 'game' && kind === 'net') { e.preventDefault(); e.returnValue = ''; } });   // пази от случаен Ctrl+W
async function full() { try { if (document.fullscreenElement) await document.exitFullscreen(); else { await document.documentElement.requestFullscreen(); await navigator.keyboard?.lock?.(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyR', 'KeyT', 'KeyN', 'KeyQ', 'KeyF', 'KeyZ', 'KeyX', 'Digit1', 'Digit2', 'Digit3', 'Digit4', 'ControlLeft']); } } catch { toast('The browser did not allow fullscreen'); } }

/* ---------- менюта ---------- */
function seg(el, opts, get, set, sw) { const draw = () => el.replaceChildren(...opts.map(([v, l]) => { const b = document.createElement('button'); b.type = 'button'; b.setAttribute('aria-pressed', get() === v); if (sw) { b.className = 'sw'; b.style.backgroundColor = v; b.setAttribute('aria-label', l); b.title = l; } else b.textContent = l; b.onclick = () => { set(v); save(); draw(); }; return b; })); draw(); return draw; }
function applySetting(k) { if (k === 'quality') applyQuality(); if (k === 'volume') snd.setVolume(S.volume); if (k === 'music' || k === 'musicIn') music(); if (['dot', 'dotColor', 'cross', 'crossW'].includes(k)) { const d = $('dot').style; d.width = d.height = S.dot + 'px'; d.background = S.dotColor; const c = $('cross').style; c.setProperty('--l', S.cross + S.crossW % 2 + 'px'); c.setProperty('--w', S.crossW + 'px'); c.setProperty('--c', S.dotColor); } if (k === 'fps' || k === 'vsync') nextR = 0; }
function drawFields() {
  const F = [...FIELDS]; F.push({ t: 'Map' }, { k: 'hour', l: 'Time', min: 0, max: 24, step: .25, f: hh }, { day: 1 });
  $('fields').replaceChildren(...F.map(f => {
    if (f.t) return Object.assign(document.createElement('h3'), { textContent: f.t }); const d = document.createElement('div'); d.className = 'f'; const l = document.createElement('label'); l.textContent = f.l || ''; d.append(l);
    if (f.day) { const s = document.createElement('div'); s.className = 'seg'; d.append(s); seg(s, DAYS.map(([a, b]) => [b, a]), () => S.hour, v => { setHour(v, true); drawFields(); }); return d; }
    if (f.opts) { const s = document.createElement('div'); s.className = 'seg'; s.setAttribute('role', 'group'); s.setAttribute('aria-label', f.l); d.append(s); seg(s, f.opts, () => S[f.k], v => { S[f.k] = v; applySetting(f.k); }, f.sw); if (f.k !== 'fps') return d; const w = document.createElement('div'); w.append(d, Object.assign(document.createElement('p'), { className: 'hint', textContent: 'With V-Sync on, FPS stops at your monitor’s refresh rate.' })); return w; }
    const i = Object.assign(document.createElement('input'), { type: 'range', id: 's-' + f.k, min: f.min, max: f.max, step: f.step }); i.value = S[f.k]; l.htmlFor = i.id; const o = document.createElement('output'); o.textContent = f.f(S[f.k]); i.oninput = () => { S[f.k] = +i.value; o.textContent = f.f(S[f.k]); if (f.k === 'hour') setHour(S.hour, false); applySetting(f.k); save(); }; if (f.k === 'hour') i.onchange = () => setHour(S.hour, true); d.append(i, o); return d;
  }));
}
function hh(v) { v %= 24; return `${v | 0}:${String(Math.round((v % 1) * 60)).padStart(2, '0')}`; }
// в мача музиката е по-тиха, за да се чуват стъпките
function music() { snd.setMusic(S.musicIn === 'off' || (S.musicIn === 'menu' && mode === 'game') ? 0 : S.music * (mode === 'game' ? .6 : 1)); $('bMus').textContent = S.musicIn === 'off' || !S.music ? 'Music is off' : 'Music is on'; }
$('bMus').onclick = () => { if (S.musicIn === 'off' || !S.music) { S.musicIn = 'all'; S.music ||= .5; } else S.musicIn = 'off'; music(); save(); };
// точка от менюто отваря своя ред и затваря останалите
const items = [...document.querySelectorAll('.mi[aria-controls]')]; for (const m of items) m.onclick = () => { const open = m.getAttribute('aria-expanded') !== 'true'; for (const q of items) { q.setAttribute('aria-expanded', q === m && open); $(q.getAttribute('aria-controls')).hidden = !(q === m && open); } if (open) { const s = $(m.getAttribute('aria-controls')); s.querySelector('input')?.focus(); s.scrollIntoView({ block: 'nearest' }); } };
// браузърът пуска звук чак след първия клик или клавиш
for (const e of ['pointerdown', 'keydown']) addEventListener(e, () => snd.initAudio(), { capture: true });

$('name').value = S.name; $('name').oninput = () => { S.name = $('name').value; save(); };
seg($('target'), [[5, '5'], [10, '10'], [13, '13']], () => S.target, v => { S.target = v; }); seg($('bot'), [[0, 'Easy'], [1, 'Medium'], [2, 'Hard']], () => S.bot, v => { S.bot = v; });
// избор на герой: в менюто и докато чакаш
const picks = [...document.querySelectorAll('.pick')], drawPick = () => picks.forEach(p => [...p.children].forEach((b, i) => b.setAttribute('aria-pressed', i === S.skin)));
for (const p of picks) p.append(...SKINS.map((k, i) => { const b = document.createElement('button'); b.type = 'button'; b.append(Object.assign(new Image(), { src: `img/hero${i}.png`, alt: '' }), Object.assign(document.createElement('span'), { textContent: k.name })); b.onclick = () => { S.skin = i; save(); drawPick(); }; return b; })); S.skin = SKINS[S.skin] ? S.skin : 0; drawPick();
$('bCreate').onclick = () => { snd.initAudio(); openLink('host', newCode()); };
$('joinF').onsubmit = e => { e.preventDefault(); snd.initAudio(); const c = parseCode($('code').value); if (c) openLink('guest', c); else { $('code').value = ''; $('code').placeholder = 'The code has 5 characters'; $('code').focus(); } };
$('bBot').onclick = startBot; $('bSet').onclick = () => openPause(); $('bFull').onclick = $('bFull2').onclick = full; $('bBack').onclick = () => leave();
$('bCopy').onclick = async () => { try { await navigator.clipboard.writeText($('link').value); $('bCopy').textContent = 'Copied'; } catch { $('link').select(); $('bCopy').textContent = 'Ctrl+C'; } };
$('link').onfocus = () => $('link').select();
$('bResume').onclick = () => { if (mode === 'game') grab(); else $('pause').hidden = true; }; $('bLeave').onclick = $('bOut').onclick = () => leave();
$('bRe').onclick = () => { reMe = true; link?.emit('re'); $('bRe').disabled = true; $('bRe').textContent = kind === 'bot' ? 'Rematch' : 'Waiting for opponent…'; grab(); };

function fromHash() { const c = /^#g-[a-z0-9]{5}$/.test(location.hash) && location.hash.slice(3); if (!c || c === code) return; let host = false, was = false; try { host = sessionStorage.getItem('duel-host') === c; was = sessionStorage.getItem('duel-guest') === c; } catch { /* гост */ }
  if (host || was) return openLink(host ? 'host' : 'guest', c);   // след презареждане влиза направо
  leave(true); $('pMain').hidden = true; $('pWait').hidden = false; $('wLink').hidden = true; $('bIn').hidden = false; $('wT').textContent = 'Pick your hero'; $('wCode').replaceChildren(); $('wS').textContent = 'Your friend is waiting for you.'; $('bIn').onclick = () => { snd.initAudio(); openLink('guest', c); };
}
addEventListener('hashchange', fromHash);

applyQuality(); setHour(S.hour); snd.setVolume(S.volume); music(); ['dot', 'dotColor'].forEach(applySetting); drawGuns(); respawn0(); fromHash(); frame(); $('load').remove();
function respawn0() { me.mag = WEAPONS.map(w => w.mag); me.res = WEAPONS.map(w => w.reserve); }
window.__duel = { castDome, rockets, domes, heroes, takeHit, music: snd.musicInfo, me, M, get opp() { return opp; }, get link() { return link; }, cam, S, setHour, select, scene, gl, get mode() { return mode; } };   // за тестове
