'use strict';
/* Moonline Night Fishing · 霓虹夜钓
   Original offline canvas game. No external assets, no network.
   Loop: hold-release cast -> wait -> bite "!" -> hook -> hold to reel
   (tension sweet-zone) -> leap -> catch card -> log / shop. */

const W = 1280, H = 800, HORIZON = 432;
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const overlay = document.getElementById('overlay');
const startBtn = document.getElementById('startBtn');

/* ---------------- deterministic rng (stars, staging, tests) ---------------- */
function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const params = new URLSearchParams(location.search);
const SHOT = params.get('shot'); // cast | hook | leap | log | null
let rng = mulberry32(SHOT ? 20261213 : (Date.now() % 2147483647));
const rand = (a, b) => a + rng() * (b - a);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;

/* ---------------- species & shop data ---------------- */
const RARITY = {
  common:    { label: 'Common 普通',       color: '#9fd8ff', weight: 62 },
  rare:      { label: 'Rare 稀有',         color: '#4dffc3', weight: 26 },
  epic:      { label: 'Epic 史诗',         color: '#c792ff', weight: 9.5 },
  legendary: { label: 'Legendary 传说',    color: '#ffd75e', weight: 2.5 },
};
const SPECIES = [
  { id: 'bluegill', name: 'Bluegill',        zh: '蓝鳃太阳鱼', rarity: 'common',
    body: '#3fa7d6', belly: '#bfe9ff', fin: '#1d6f9e', size: 0.8, kg: [0.2, 0.9],  perKg: 26, fight: 0.7 },
  { id: 'dace',     name: 'Silver Dace',     zh: '银鲦',       rarity: 'common',
    body: '#aebfd2', belly: '#eef6ff', fin: '#6d8299', size: 0.7, kg: [0.1, 0.6],  perKg: 30, fight: 0.65 },
  { id: 'catfish',  name: 'Midnight Catfish',zh: '夜鲶',       rarity: 'common',
    body: '#55648a', belly: '#93a5c9', fin: '#33405f', size: 1.15, kg: [0.8, 3.4], perKg: 22, fight: 0.95 },
  { id: 'perch',    name: 'Emerald Perch',   zh: '翡翠鲈',     rarity: 'rare',
    body: '#1fc98b', belly: '#c9ffe9', fin: '#0b7a52', size: 0.95, kg: [0.5, 1.8], perKg: 58, fight: 1.05 },
  { id: 'rubykoi',  name: 'Ruby Koi',        zh: '红玉锦鲤',   rarity: 'rare',
    body: '#ff5f7a', belly: '#ffe3e8', fin: '#c92a44', size: 1.05, kg: [0.7, 2.6], perKg: 66, fight: 1.0 },
  { id: 'sturgeon', name: 'Violet Sturgeon', zh: '紫晶鲟',     rarity: 'epic',
    body: '#8b5cf6', belly: '#e4d7ff', fin: '#5b21b6', size: 1.35, kg: [2.0, 6.5], perKg: 95, fight: 1.35 },
  { id: 'goldcarp', name: 'Golden Carp',     zh: '金鳞鲤',     rarity: 'epic',
    body: '#f5a623', belly: '#fff0c9', fin: '#b96f06', size: 1.2, kg: [1.2, 4.2],  perKg: 105, fight: 1.2 },
  { id: 'moonkoi',  name: 'Moon Koi',        zh: '月影锦鲤',   rarity: 'legendary',
    body: '#ffe9a3', belly: '#fffbe8', fin: '#e8b93e', size: 1.45, kg: [2.5, 7.0], perKg: 190, fight: 1.55 },
  { id: 'eel',      name: 'Aurora Eel',      zh: '极光鳗',     rarity: 'legendary',
    body: '#3ef2b0', belly: '#d8fff0', fin: '#0e9f74', size: 1.5, kg: [1.0, 3.8],  perKg: 210, fight: 1.45, long: true },
  { id: 'crucian',  name: 'Crucian Carp',    zh: '鲫鱼',       rarity: 'common',
    body: '#8fae7d', belly: '#e6f0d2', fin: '#5d7d4c', size: 0.78, kg: [0.2, 1.1], perKg: 24, fight: 0.72, pattern: 'scales' },
  { id: 'grasscarp',name: 'Grass Carp',      zh: '草鱼',       rarity: 'common',
    body: '#6f9e6a', belly: '#eef3d8', fin: '#476b43', size: 1.18, kg: [1.0, 4.6], perKg: 20, fight: 0.98, pattern: 'scales' },
  { id: 'bullhead', name: 'Yellow Bullhead', zh: '黄颡鱼',     rarity: 'common',
    body: '#c9a24b', belly: '#f7e7bd', fin: '#8a6a24', size: 0.82, kg: [0.2, 1.3], perKg: 34, fight: 0.8, whiskers: true },
  { id: 'trout',    name: 'Rainbow Trout',   zh: '虹鳟',       rarity: 'rare',
    body: '#7fb6c9', belly: '#ffe9ec', fin: '#4a7d94', size: 1.0, kg: [0.6, 2.8],  perKg: 72, fight: 1.18, pattern: 'speckle' },
  { id: 'mandarin', name: 'Mandarin Fish',   zh: '鳜鱼',       rarity: 'rare',
    body: '#b59a4e', belly: '#f2e4bb', fin: '#6e5620', size: 0.98, kg: [0.5, 2.4], perKg: 78, fight: 1.08, pattern: 'bands' },
  { id: 'bass',     name: 'Black Bass',      zh: '黑鲈',       rarity: 'rare',
    body: '#3e6b4f', belly: '#dcebd2', fin: '#24402f', size: 1.08, kg: [0.7, 3.2], perKg: 64, fight: 1.22, pattern: 'stripe' },
  { id: 'arowana',  name: 'Silver Arowana',  zh: '银龙鱼',     rarity: 'epic',
    body: '#cfd8e6', belly: '#ffffff', fin: '#8fa3bd', size: 1.42, kg: [1.6, 5.4], perKg: 118, fight: 1.38, long: true, pattern: 'scales' },
  { id: 'snakehead',name: 'Giant Snakehead', zh: '巨型乌鳢',   rarity: 'epic',
    body: '#4b4a3a', belly: '#cbc39e', fin: '#2c2b20', size: 1.34, kg: [2.2, 7.2], perKg: 102, fight: 1.48, long: true, pattern: 'bands' },
  { id: 'paddlefish',name: 'Phantom Paddlefish', zh: '幻影匙吻鲟', rarity: 'legendary',
    body: '#a8c8e8', belly: '#f2f9ff', fin: '#5f87ad', size: 1.58, kg: [3.0, 9.0], perKg: 235, fight: 1.62, long: true, pattern: 'speckle' },
];
const BAITS = [
  { name: 'Night Worms 夜蚯蚓',   cost: 0,   bite: 1.0,  luck: 1.0, desc: 'Trusty and free.' },
  { name: 'Glow Grubs 荧光蛆',    cost: 60,  bite: 0.8,  luck: 1.6, desc: 'Bites sooner, rarer fish.' },
  { name: 'Moon Moths 月蛾',      cost: 150, bite: 0.62, luck: 2.5, desc: 'Epic fish come looking.' },
  { name: 'Starlight Lure 星光饵',cost: 320, bite: 0.45, luck: 4.0, desc: 'Legends cannot resist.' },
];
const RODS = [
  { name: 'Pine Rod 松木竿',      cost: 0,   zone: 26, speed: 1.0,  ease: 1.0,  desc: 'Grandpa approved.' },
  { name: 'Bamboo Rod 竹节竿',    cost: 80,  zone: 32, speed: 1.18, ease: 0.88, desc: 'Wider sweet zone.' },
  { name: 'Carbon Rod 碳素竿',    cost: 200, zone: 38, speed: 1.38, ease: 0.76, desc: 'Reels fast, forgives more.' },
  { name: 'Moonline Rod 月线竿',  cost: 420, zone: 46, speed: 1.62, ease: 0.64, desc: 'The line itself glows.' },
];

/* ---------------- state ---------------- */
const S = {
  started: false, paused: false, muted: false, help: false,
  phase: 'idle',           // idle|charging|casting|waiting|bite|reeling|leap|caught|lost
  t: 0, elapsed: 0,
  power: 0, powerDir: 1, castT: 0,
  bobber: { x: 520, y: 470 }, target: { x: 900, y: 548 }, castFrom: { x: 505, y: 405 },
  biteTimer: 0, biteWindow: 0, nibble: 0,
  fish: null,              // hooked / caught fish instance
  tension: 0, progress: 0, zoneC: 52, holding: false,
  pullT: 0, pullNext: 1.6, snapT: 0, slackT: 0, reelClickT: 0,
  leapT: 0, leapFrom: { x: 700, y: 560 }, cardT: 0, lostT: 0, lostMsg: '',
  catches: 0, coins: 0, log: [], bestKg: 0, goalDone: false,
  bait: 0, rod: 0, showLog: false, showShop: false,
  toast: '', toastT: 0, ripples: [], particles: [], buttons: [],
};
const GOAL = 10;
const rodTipBase = { x: 505, y: 405 };
const hands = { x: 348, y: 542 };

/* seeded scenery */
const sceneryRng = mulberry32(987654321);
const stars = Array.from({ length: 170 }, () => ({
  x: sceneryRng() * W, y: sceneryRng() * 400,
  r: 0.6 + sceneryRng() * 1.7, tw: sceneryRng() * 6.28,
}));
const fireflies = Array.from({ length: 26 }, () => ({
  x: 60 + sceneryRng() * 1160, y: 470 + sceneryRng() * 230,
  p: sceneryRng() * 6.28, s: 0.4 + sceneryRng() * 0.9,
}));
const pines = [];
for (let i = 0; i < 46; i++) {
  const side = i < 16 ? 'left' : 'right';
  pines.push({
    x: side === 'left' ? sceneryRng() * 250 - 30 : 1010 + sceneryRng() * 300,
    y: 430 + sceneryRng() * 26, h: 74 + sceneryRng() * 120,
  });
}
pines.sort((a, b) => a.y - b.y);

/* ---------------- audio (synth, no assets) ---------------- */
let AC = null;
function audio() {
  if (!AC) { try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { AC = null; } }
  if (AC && AC.state === 'suspended') AC.resume();
  return AC;
}
function tone(freq, dur, type, gain, slideTo, delay) {
  if (S.muted || SHOT) return;
  const ac = audio(); if (!ac) return;
  const t0 = ac.currentTime + (delay || 0);
  const o = ac.createOscillator(), g = ac.createGain();
  o.type = type || 'sine'; o.frequency.setValueAtTime(freq, t0);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t0 + dur);
  g.gain.setValueAtTime(gain || 0.12, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g).connect(ac.destination); o.start(t0); o.stop(t0 + dur + 0.02);
}
function splashSound(big) {
  if (S.muted || SHOT) return;
  const ac = audio(); if (!ac) return;
  const dur = big ? 0.5 : 0.28, n = Math.floor(ac.sampleRate * dur);
  const buf = ac.createBuffer(1, n, ac.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
  const src = ac.createBufferSource(); src.buffer = buf;
  const f = ac.createBiquadFilter(); f.type = 'lowpass';
  f.frequency.value = big ? 900 : 1400;
  const g = ac.createGain(); g.gain.value = big ? 0.28 : 0.16;
  src.connect(f).connect(g).connect(ac.destination); src.start();
}
const sfx = {
  cast: () => tone(620, 0.35, 'sine', 0.07, 180),
  plop: () => { splashSound(false); tone(320, 0.18, 'sine', 0.1, 90); },
  bite: () => { tone(1180, 0.12, 'square', 0.06); tone(1560, 0.16, 'square', 0.06, null, 0.1); splashSound(false); },
  hook: () => tone(240, 0.2, 'triangle', 0.16, 720),
  click: () => tone(1900, 0.03, 'square', 0.025),
  snap: () => { tone(1400, 0.25, 'sawtooth', 0.1, 200); splashSound(true); },
  jingle: () => [660, 880, 1108, 1318].forEach((f, i) => tone(f, 0.34, 'triangle', 0.13, null, i * 0.11)),
  coin: () => { tone(1568, 0.14, 'square', 0.07); tone(2093, 0.3, 'square', 0.07, null, 0.09); },
  buy: () => { tone(880, 0.15, 'triangle', 0.12); tone(1320, 0.25, 'triangle', 0.12, null, 0.1); },
  deny: () => tone(196, 0.22, 'square', 0.07, 147),
};

/* ---------------- helpers ---------------- */
function toast(msg, secs) { S.toast = msg; S.toastT = secs || 2.6; }
function unsoldValue() { return S.log.filter(e => !e.sold).reduce((s, e) => s + e.value, 0); }
function rodTip() {
  let bend = 0;
  if (S.phase === 'charging') bend = -S.power * 0.35;
  if (S.phase === 'reeling') bend = S.tension * 0.55;
  if (S.phase === 'casting') bend = Math.sin(S.castT * Math.PI) * -26;
  return { x: rodTipBase.x + bend * 0.55, y: rodTipBase.y + bend };
}
function spawnRipple(x, y, maxR, alpha) {
  S.ripples.push({ x, y, r: 4, maxR: maxR || 64, a: alpha == null ? 0.55 : alpha });
}
function spawnSplash(x, y, count, power) {
  for (let i = 0; i < count; i++) {
    const ang = rand(-Math.PI * 0.85, -Math.PI * 0.15), sp = rand(60, 260) * (power || 1);
    S.particles.push({
      x, y, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp,
      life: rand(0.4, 0.95), t: 0, r: rand(1.4, 3.6),
    });
  }
}
function pickSpecies() {
  const luck = BAITS[S.bait].luck;
  const pool = SPECIES.map(sp => {
    let w = RARITY[sp.rarity].weight;
    if (sp.rarity === 'rare') w *= luck;
    if (sp.rarity === 'epic') w *= luck * 1.25;
    if (sp.rarity === 'legendary') w *= luck * 1.6;
    return { sp, w };
  });
  let total = pool.reduce((s, p) => s + p.w, 0), roll = rng() * total;
  for (const p of pool) { roll -= p.w; if (roll <= 0) return p.sp; }
  return pool[0].sp;
}
function makeFish(sp) {
  const kg = Math.round(rand(sp.kg[0], sp.kg[1]) * 100) / 100;
  return {
    sp, kg, value: Math.max(3, Math.round(kg * sp.perKg * rand(0.9, 1.25))),
    x: S.bobber.x, y: S.bobber.y + 16, angle: 0, splashT: 0,
  };
}

/* ---------------- game actions ---------------- */
function startGame() {
  if (S.started && !S.help) return;
  S.started = true; S.help = false;
  overlay.classList.add('hidden');
  audio();
}
function beginCharge() {
  if (S.phase !== 'idle') return;
  S.phase = 'charging'; S.power = 8; S.powerDir = 1;
}
function cast(power) {
  const p = power == null ? S.power : power;
  S.power = p;
  S.castFrom = rodTip();
  S.target = { x: lerp(640, 1095, p / 100), y: lerp(512, 606, p / 100) + rand(-8, 8) };
  S.phase = 'casting'; S.castT = 0;
  sfx.cast();
}
function landBobber() {
  S.bobber = { ...S.target };
  S.phase = 'waiting';
  S.biteTimer = rand(2.0, 4.6) * BAITS[S.bait].bite;
  spawnRipple(S.bobber.x, S.bobber.y, 78, 0.7);
  spawnRipple(S.bobber.x, S.bobber.y, 46, 0.8);
  spawnSplash(S.bobber.x, S.bobber.y, 16, 0.55);
  sfx.plop();
}
function triggerBite() {
  if (S.phase !== 'waiting') return;
  S.phase = 'bite'; S.biteWindow = 1.15;
  S.fish = makeFish(pickSpecies());
  spawnSplash(S.bobber.x, S.bobber.y, 26, 0.8);
  spawnRipple(S.bobber.x, S.bobber.y, 92, 0.85);
  sfx.bite();
}
function hook() {
  if (S.phase !== 'bite') return false;
  S.phase = 'reeling';
  S.tension = 34; S.progress = 4; S.snapT = 0; S.slackT = 0;
  S.pullT = 0; S.pullNext = rand(1.1, 2.0);
  S.fish.x = S.bobber.x; S.fish.y = S.bobber.y + 14;
  spawnSplash(S.fish.x, S.fish.y - 8, 22, 0.8);
  sfx.hook();
  return true;
}
function loseFish(msg) {
  S.phase = 'lost'; S.lostT = 1.5; S.lostMsg = msg; S.holding = false;
  if (S.fish) spawnSplash(S.fish.x, S.fish.y - 6, 30, 1);
  sfx.snap();
}
function landFish() {
  S.phase = 'leap'; S.leapT = 0; S.holding = false;
  S.leapFrom = { x: S.fish.x, y: S.fish.y - 6 };
  spawnSplash(S.leapFrom.x, S.leapFrom.y, 46, 1.25);
  spawnRipple(S.leapFrom.x, S.leapFrom.y, 120, 0.9);
  sfx.jingle(); splashSound(true);
  S.catches++;
  const entry = {
    name: S.fish.sp.name, zh: S.fish.sp.zh, rarity: S.fish.sp.rarity,
    kg: S.fish.kg, value: S.fish.value, sold: false,
  };
  S.log.push(entry);
  S.fish.isBest = S.fish.kg > S.bestKg;
  if (S.fish.isBest) S.bestKg = S.fish.kg;
  if (S.catches >= GOAL && !S.goalDone) {
    S.goalDone = true;
    toast('Goal complete! 10 fish landed — now hunt the Moon Koi 月影锦鲤', 4);
  }
}
function sellAll() {
  const v = unsoldValue();
  if (v <= 0) { sfx.deny(); toast('Nothing to sell yet — catch something first.'); return 0; }
  S.log.forEach(e => { e.sold = true; });
  S.coins += v; sfx.coin();
  toast('Sold the catch for ' + v + ' coins. 渔获已售出');
  return v;
}
function buyBait() {
  const next = BAITS[S.bait + 1];
  if (!next) { sfx.deny(); toast('Best bait already equipped.'); return false; }
  if (S.coins < next.cost) { sfx.deny(); toast('Need ' + next.cost + ' coins for ' + next.name); return false; }
  S.coins -= next.cost; S.bait++; sfx.buy();
  toast('Bait upgraded: ' + BAITS[S.bait].name);
  return true;
}
function buyRod() {
  const next = RODS[S.rod + 1];
  if (!next) { sfx.deny(); toast('Best rod already equipped.'); return false; }
  if (S.coins < next.cost) { sfx.deny(); toast('Need ' + next.cost + ' coins for ' + next.name); return false; }
  S.coins -= next.cost; S.rod++; sfx.buy();
  toast('Rod upgraded: ' + RODS[S.rod].name);
  return true;
}
function restart() {
  const keepMuted = S.muted;
  Object.assign(S, {
    paused: false, phase: 'idle', elapsed: 0, power: 0, castT: 0,
    fish: null, tension: 0, progress: 0, holding: false,
    catches: 0, coins: 0, log: [], bestKg: 0, goalDone: false,
    bait: 0, rod: 0, showLog: false, showShop: false,
    toast: '', toastT: 0, ripples: [], particles: [],
  });
  S.muted = keepMuted;
  toast('A fresh night on the lake. 新的一夜，重新开钓');
}

/* ---------------- simulation ---------------- */
function update(dt) {
  S.t += dt;
  if (S.toastT > 0) S.toastT -= dt;
  // ripples & particles always breathe (also in shot staging)
  S.ripples = S.ripples.filter(r => {
    if (SHOT) return true; // staged ripples hold for screenshots
    r.r += dt * 46; r.a -= dt * 0.32;
    return r.a > 0 && r.r < r.maxR + 30;
  });
  S.particles = S.particles.filter(p => {
    p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 620 * dt;
    return p.t < p.life;
  });
  if (!S.started || S.paused || SHOT) return;
  S.elapsed += dt;

  switch (S.phase) {
    case 'charging':
      S.power += S.powerDir * dt * 92;
      if (S.power >= 100) { S.power = 100; S.powerDir = -1; }
      if (S.power <= 4) { S.power = 4; S.powerDir = 1; }
      break;
    case 'casting': {
      S.castT += dt / 0.92;
      const t = clamp(S.castT, 0, 1);
      const peakY = Math.min(S.castFrom.y, S.target.y) - 190 - S.power * 0.7;
      S.bobber.x = lerp(S.castFrom.x, S.target.x, t);
      S.bobber.y = (1 - t) * (1 - t) * S.castFrom.y + 2 * (1 - t) * t * peakY + t * t * S.target.y;
      if (S.castT >= 1) landBobber();
      break;
    }
    case 'waiting':
      S.biteTimer -= dt;
      S.nibble = S.biteTimer < 0.55 ? Math.sin(S.t * 26) * 3 : 0;
      if (rng() < dt * 0.55) spawnRipple(S.bobber.x + rand(-46, 46), S.bobber.y + rand(-7, 9), rand(26, 52), 0.32);
      if (S.biteTimer <= 0) triggerBite();
      break;
    case 'bite':
      S.biteWindow -= dt;
      if (rng() < dt * 9) spawnSplash(S.bobber.x + rand(-14, 14), S.bobber.y, 3, 0.5);
      if (S.biteWindow <= 0) {
        S.phase = 'waiting';
        S.biteTimer = rand(1.6, 3.4) * BAITS[S.bait].bite;
        S.fish = null;
        toast('It slipped away… wait for the next bite. 鱼跑了，再等等');
      }
      break;
    case 'reeling': {
      const sp = S.fish.sp, rod = RODS[S.rod];
      S.zoneC = 52 + Math.sin(S.t * 0.75) * 21;
      const inZone = Math.abs(S.tension - S.zoneC) <= rod.zone / 2;
      // fish pull events
      S.pullNext -= dt;
      if (S.pullNext <= 0 && S.pullT <= 0) { S.pullT = rand(0.45, 0.8); S.pullNext = rand(1.3, 2.5); }
      const pulling = S.pullT > 0;
      if (pulling) S.pullT -= dt;

      if (S.holding) {
        S.tension += (30 + sp.fight * 7) * rod.ease * dt;
        S.progress += (inZone ? 17.5 : 8.5) * rod.speed / (0.72 + sp.fight * 0.34) * dt;
        S.reelClickT -= dt;
        if (S.reelClickT <= 0) { sfx.click(); S.reelClickT = 0.09; }
      } else {
        S.tension -= 46 * dt;
        S.progress -= 2.4 * dt;
      }
      if (pulling) {
        S.tension += sp.fight * 21 * dt;
        S.progress -= sp.fight * 3.4 * dt;
        if (rng() < dt * 14) spawnSplash(S.fish.x + rand(-26, 26), S.fish.y - 10, 3, 0.75);
      }
      S.tension = clamp(S.tension, 0, 100);
      S.progress = clamp(S.progress, 0, 100);

      // fish is dragged toward the dock as progress grows
      const fx = lerp(S.target.x, 585, S.progress / 100);
      S.fish.x = fx + Math.sin(S.t * 3.1) * 14;
      S.fish.y = lerp(S.target.y, 588, S.progress / 100) + 12 + Math.sin(S.t * 5.2) * 5;
      S.fish.angle = Math.sin(S.t * 4.3) * 0.34;
      S.bobber.x = S.fish.x; S.bobber.y = S.fish.y - 14;
      if (rng() < dt * 2.2) spawnRipple(S.fish.x, S.fish.y - 6, rand(34, 66), 0.4);

      if (S.tension >= 97) { S.snapT += dt; } else S.snapT = Math.max(0, S.snapT - dt * 2);
      if (S.tension <= 3 && S.progress > 6) { S.slackT += dt; } else S.slackT = Math.max(0, S.slackT - dt * 2);
      if (S.snapT > 0.55) loseFish('The line snapped! Ease off near the red. 线断了！张力太满');
      else if (S.slackT > 1.35) loseFish('Too much slack — it shook the hook. 线太松，鱼脱钩了');
      else if (S.progress >= 100) landFish();
      break;
    }
    case 'leap':
      S.leapT += dt / 1.45;
      if (S.leapT >= 1) {
        S.phase = 'caught'; S.cardT = 0;
        spawnSplash(452, 622, 24, 0.8);
        sfx.plop();
      }
      break;
    case 'caught':
      S.cardT += dt;
      break;
    case 'lost':
      S.lostT -= dt;
      if (S.lostT <= 0) { S.phase = 'idle'; S.fish = null; S.tension = 0; S.progress = 0; }
      break;
  }
}

/* ---------------- input ---------------- */
function press() {
  if (!S.started || S.help) { startGame(); return; }
  if (S.paused) return;
  audio();
  if (S.phase === 'idle') beginCharge();
  else if (S.phase === 'bite') { hook(); S.holding = true; }
  else if (S.phase === 'reeling') S.holding = true;
  else if (S.phase === 'caught' && S.cardT > 0.7) { S.phase = 'idle'; S.fish = null; }
}
function release() {
  if (S.phase === 'charging') cast();
  S.holding = false;
}
function canvasPos(ev) {
  const r = canvas.getBoundingClientRect();
  return {
    x: (ev.clientX - r.left) / r.width * W,
    y: (ev.clientY - r.top) / r.height * H,
  };
}
canvas.addEventListener('pointerdown', ev => {
  const p = canvasPos(ev);
  const btn = S.buttons.find(b => p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h);
  if (btn) { btn.fn(); return; }
  if ((S.showLog && p.x < 392 && p.y > 84 && p.y < 700) ||
      (S.showShop && p.x > 888 && p.y > 84 && p.y < 700)) return;
  press();
});
window.addEventListener('pointerup', () => release());
canvas.addEventListener('pointerleave', () => { if (S.phase === 'reeling') S.holding = false; });

window.addEventListener('keydown', ev => {
  if (ev.repeat) return;
  const k = ev.key.toLowerCase();
  if (k === ' ' || k === 'enter') { ev.preventDefault(); press(); }
  else if (k === 'l') S.showLog = !S.showLog;
  else if (k === 'b') S.showShop = !S.showShop;
  else if (k === 'm') { S.muted = !S.muted; toast(S.muted ? 'Sound off 静音' : 'Sound on 声音开'); }
  else if (k === 'p' && S.started) S.paused = !S.paused;
  else if (k === 'r' && S.started) restart();
  else if (k === 'h') {
    if (S.started) { S.help = !S.help; overlay.classList.toggle('hidden', !S.help); }
  }
});
window.addEventListener('keyup', ev => {
  if (ev.key === ' ' || ev.key === 'Enter') release();
});
startBtn.addEventListener('click', startGame);

/* ---------------- drawing: scenery ---------------- */
function rr(x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
function drawSky() {
  const g = ctx.createLinearGradient(0, 0, 0, HORIZON + 40);
  g.addColorStop(0, '#020818'); g.addColorStop(0.55, '#06203f'); g.addColorStop(1, '#0a3a5c');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, HORIZON + 2);
  for (const s of stars) {
    const a = 0.35 + 0.65 * Math.abs(Math.sin(S.t * 0.7 + s.tw));
    ctx.globalAlpha = a * (s.y > 330 ? 0.4 : 1);
    ctx.fillStyle = '#dff3ff';
    ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, 6.29); ctx.fill();
  }
  ctx.globalAlpha = 1;
  // moon + halo
  const mx = 884, my = 146, mr = 76;
  const halo = ctx.createRadialGradient(mx, my, mr * 0.4, mx, my, mr * 3.4);
  halo.addColorStop(0, 'rgba(255,244,196,0.5)');
  halo.addColorStop(0.35, 'rgba(160,220,255,0.16)');
  halo.addColorStop(1, 'rgba(160,220,255,0)');
  ctx.fillStyle = halo; ctx.fillRect(mx - 270, my - 270, 540, 540);
  const mg = ctx.createRadialGradient(mx - 24, my - 26, 10, mx, my, mr);
  mg.addColorStop(0, '#fffdf2'); mg.addColorStop(0.75, '#fdf3cf'); mg.addColorStop(1, '#ecd9a0');
  ctx.fillStyle = mg;
  ctx.beginPath(); ctx.arc(mx, my, mr, 0, 6.29); ctx.fill();
  ctx.fillStyle = 'rgba(206,186,132,0.35)';
  [[-28, 12, 13], [22, -30, 9], [34, 30, 11], [-6, 44, 7], [8, 4, 6]].forEach(c => {
    ctx.beginPath(); ctx.arc(mx + c[0], my + c[1], c[2], 0, 6.29); ctx.fill();
  });
  // aurora ribbons (the Aurora Eel's namesake) breathing over the ridge
  for (let band = 0; band < 3; band++) {
    const baseY = 92 + band * 34, amp = 26 - band * 5;
    const grad = ctx.createLinearGradient(0, baseY - 46, 0, baseY + 58);
    const hue = ['rgba(94,255,196,', 'rgba(110,220,255,', 'rgba(186,140,255,'][band];
    grad.addColorStop(0, hue + '0)');
    grad.addColorStop(0.45, hue + (0.22 - band * 0.045) + ')');
    grad.addColorStop(1, hue + '0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    for (let x = -20; x <= W + 20; x += 32) {
      const y = baseY + Math.sin(x * 0.0042 + S.t * 0.35 + band * 1.4) * amp
        + Math.sin(x * 0.011 - S.t * 0.22) * 9;
      x === -20 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
    }
    for (let x = W + 20; x >= -20; x -= 32) {
      const y = baseY + 52 + Math.sin(x * 0.0042 + S.t * 0.35 + band * 1.4) * amp;
      ctx.lineTo(x, y);
    }
    ctx.closePath(); ctx.fill();
  }
  // occasional shooting star, deterministic cycle
  const cyc = S.t % 17;
  if (cyc < 1.1) {
    const f = cyc / 1.1, sx = 240 + f * 520, sy = 66 + f * 190;
    const tail = ctx.createLinearGradient(sx, sy, sx - 130, sy - 48);
    tail.addColorStop(0, 'rgba(255,255,255,' + (0.9 * (1 - f)) + ')');
    tail.addColorStop(1, 'rgba(160,220,255,0)');
    ctx.strokeStyle = tail; ctx.lineWidth = 2.6; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx - 130, sy - 48); ctx.stroke();
    ctx.lineCap = 'butt';
  }
  // drifting mist band
  ctx.fillStyle = 'rgba(150,205,240,0.07)';
  for (let i = 0; i < 4; i++) {
    const y = 372 + i * 17, off = Math.sin(S.t * 0.12 + i * 1.7) * 40;
    ctx.beginPath(); ctx.ellipse(640 + off, y, 720, 13, 0, 0, 6.29); ctx.fill();
  }
}
function ridge(points, color) {
  ctx.fillStyle = color;
  ctx.beginPath(); ctx.moveTo(-20, HORIZON + 4);
  points.forEach(p => ctx.lineTo(p[0], p[1]));
  ctx.lineTo(W + 20, HORIZON + 4); ctx.closePath(); ctx.fill();
}
function drawMountains() {
  ridge([[0, 356], [150, 292], [300, 348], [470, 268], [640, 340], [800, 300],
    [960, 356], [1110, 282], [1280, 344]], '#0b2c4a');
  // snow-ish moonlit caps
  ctx.fillStyle = 'rgba(210,238,255,0.5)';
  [[470, 268], [1110, 282], [150, 292]].forEach(p => {
    ctx.beginPath();
    ctx.moveTo(p[0] - 30, p[1] + 26); ctx.lineTo(p[0], p[1]); ctx.lineTo(p[0] + 32, p[1] + 28);
    ctx.lineTo(p[0] + 10, p[1] + 20); ctx.lineTo(p[0] - 4, p[1] + 30); ctx.lineTo(p[0] - 16, p[1] + 18);
    ctx.closePath(); ctx.fill();
  });
  ridge([[0, 402], [210, 348], [420, 398], [660, 352], [880, 404], [1080, 356],
    [1280, 398]], '#061e33');
}
function pine(x, y, h, color) {
  ctx.fillStyle = color;
  ctx.fillRect(x - 2.5, y - h * 0.16, 5, h * 0.16);
  for (let i = 0; i < 4; i++) {
    const wHalf = h * (0.30 - i * 0.055), yy = y - h * (0.10 + i * 0.21);
    ctx.beginPath();
    ctx.moveTo(x - wHalf, yy); ctx.lineTo(x, yy - h * 0.34); ctx.lineTo(x + wHalf, yy);
    ctx.closePath(); ctx.fill();
  }
}
function drawShore() {
  // right pine shore hill
  ctx.fillStyle = '#04182a';
  ctx.beginPath();
  ctx.moveTo(980, HORIZON + 6);
  ctx.quadraticCurveTo(1130, 392, 1280, 414);
  ctx.lineTo(1280, HORIZON + 6); ctx.closePath(); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(0, HORIZON + 6);
  ctx.quadraticCurveTo(120, 404, 268, HORIZON + 6);
  ctx.closePath(); ctx.fill();
  for (const p of pines) pine(p.x, p.y, p.h, p.y > 444 ? '#03121f' : '#052136');
}
function drawLake() {
  const g = ctx.createLinearGradient(0, HORIZON, 0, H);
  g.addColorStop(0, '#0a3a5c'); g.addColorStop(0.25, '#072a47');
  g.addColorStop(0.65, '#041c33'); g.addColorStop(1, '#020f1f');
  ctx.fillStyle = g; ctx.fillRect(0, HORIZON, W, H - HORIZON);
  // moonpath: shimmering dashes widening toward viewer
  const mx = 884;
  for (let i = 0; i < 64; i++) {
    const f = i / 64, y = HORIZON + 8 + f * (H - HORIZON - 26);
    const spread = 26 + f * 190;
    const wob = Math.sin(S.t * 1.7 + i * 1.93) * (4 + f * 26);
    const len = (14 + f * 86) * (0.55 + 0.45 * Math.sin(S.t * 2.3 + i * 2.71) ** 2);
    ctx.globalAlpha = 0.10 + f * 0.5 * (0.5 + 0.5 * Math.sin(S.t * 2.9 + i * 1.37));
    ctx.fillStyle = i % 5 === 0 ? '#fff3c4' : '#bfe6ff';
    rr(mx + wob - len / 2 + Math.sin(i * 12.9) * spread * 0.34, y, len, 2.4 + f * 2.6, 3);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  // ambient sparkle
  ctx.fillStyle = 'rgba(160,220,255,0.5)';
  for (let i = 0; i < 40; i++) {
    const x = (i * 173.3) % W, y = HORIZON + 18 + ((i * 97.7) % 330);
    ctx.globalAlpha = 0.12 + 0.3 * Math.abs(Math.sin(S.t * 1.4 + i * 2.2));
    ctx.fillRect(x, y, 9 + (i % 4) * 5, 1.8);
  }
  ctx.globalAlpha = 1;
  // slow wave bands rolling toward the dock
  for (let i = 0; i < 9; i++) {
    const f = i / 9, y = HORIZON + 26 + f * (H - HORIZON - 60)
      + Math.sin(S.t * 0.8 + i * 1.3) * 3;
    ctx.globalAlpha = 0.05 + f * 0.10;
    ctx.strokeStyle = '#9fd8f4'; ctx.lineWidth = 1.4 + f * 1.6;
    ctx.beginPath();
    for (let x = 0; x <= W; x += 42) {
      const yy = y + Math.sin(x * 0.012 + S.t * 1.1 + i * 2.1) * (2 + f * 4);
      x === 0 ? ctx.moveTo(x, yy) : ctx.lineTo(x, yy);
    }
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  // lily pads with moonlit rims and two night blooms
  [[618, 716, 30], [692, 748, 22], [1096, 700, 34], [1178, 744, 24], [560, 762, 18]]
    .forEach((pad, i) => {
      const bob = Math.sin(S.t * 1.2 + i * 1.9) * 2.2;
      ctx.fillStyle = '#0c3527';
      ctx.beginPath(); ctx.ellipse(pad[0], pad[1] + bob, pad[2], pad[2] * 0.30, 0, 0.35, 5.95);
      ctx.lineTo(pad[0], pad[1] + bob); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(168,230,190,0.45)'; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.ellipse(pad[0], pad[1] + bob, pad[2], pad[2] * 0.30, 0, 3.4, 5.6);
      ctx.stroke();
      if (i % 2 === 0) { // pale lotus bloom
        ctx.fillStyle = '#f6c9dd';
        for (let petal = -1; petal <= 1; petal++) {
          ctx.beginPath();
          ctx.ellipse(pad[0] + petal * 6, pad[1] + bob - 6, 4.6, 8.5, petal * 0.5, 0, 6.29);
          ctx.fill();
        }
        ctx.fillStyle = '#ffe9a3';
        ctx.beginPath(); ctx.arc(pad[0], pad[1] + bob - 5, 3, 0, 6.29); ctx.fill();
      }
    });
  // reed beds framing the foreground corners, swaying
  ctx.lineCap = 'round';
  [[1246, 800], [1218, 800], [1272, 800], [34, 800], [62, 800]].forEach((base, i) => {
    for (let blade = 0; blade < 5; blade++) {
      const sway = Math.sin(S.t * 1.05 + i * 1.7 + blade) * 7;
      const hgt = 96 + ((i * 37 + blade * 53) % 70);
      ctx.strokeStyle = blade % 2 ? '#07281d' : '#0a3527';
      ctx.lineWidth = 3.4;
      ctx.beginPath();
      ctx.moveTo(base[0] + blade * 7 - 14, base[1]);
      ctx.quadraticCurveTo(base[0] + blade * 7 - 14 + sway * 0.4, base[1] - hgt * 0.6,
        base[0] + blade * 7 - 14 + sway, base[1] - hgt);
      ctx.stroke();
      if (blade === 2) { // cattail head
        ctx.fillStyle = '#3a2413';
        ctx.beginPath();
        ctx.ellipse(base[0] + sway, base[1] - hgt + 12, 4.4, 15, sway * 0.01, 0, 6.29);
        ctx.fill();
      }
    }
  });
  ctx.lineCap = 'butt';
  // fireflies
  for (const f of fireflies) {
    const x = f.x + Math.sin(S.t * f.s + f.p) * 26;
    const y = f.y + Math.cos(S.t * f.s * 0.8 + f.p) * 13;
    const a = 0.25 + 0.75 * Math.abs(Math.sin(S.t * 1.1 + f.p * 3));
    ctx.globalAlpha = a;
    ctx.fillStyle = '#d8ffb0';
    ctx.shadowColor = '#b6ff7a'; ctx.shadowBlur = 9;
    ctx.beginPath(); ctx.arc(x, y, 2.1, 0, 6.29); ctx.fill();
    ctx.shadowBlur = 0;
  }
  ctx.globalAlpha = 1;
}
function drawDock() {
  // posts
  ctx.fillStyle = '#1a120b';
  [[86, 668], [250, 664], [420, 656]].forEach(p => ctx.fillRect(p[0], p[1], 17, 132));
  // deck trapezoid
  const deck = ctx.createLinearGradient(0, 640, 0, 800);
  deck.addColorStop(0, '#4a3421'); deck.addColorStop(1, '#241608');
  ctx.fillStyle = deck;
  ctx.beginPath();
  ctx.moveTo(-10, 664); ctx.lineTo(478, 642); ctx.lineTo(548, 800); ctx.lineTo(-10, 800);
  ctx.closePath(); ctx.fill();
  // plank seams + moonlit edge
  ctx.strokeStyle = 'rgba(0,0,0,0.45)'; ctx.lineWidth = 2.4;
  for (let i = 0; i < 7; i++) {
    const y = 662 + i * 21, xr = 478 + i * 10;
    ctx.beginPath(); ctx.moveTo(-10, y + 8); ctx.lineTo(xr, y - 14); ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(255,232,170,0.4)'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(-10, 664); ctx.lineTo(478, 642); ctx.stroke();
  ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 2;
  for (let i = 0; i < 6; i++) {
    ctx.beginPath();
    ctx.moveTo(30 + i * 82, 660 - i * 3); ctx.lineTo(6 + i * 96, 800); ctx.stroke();
  }
  // lantern post + glow
  const lx = 118, ly = 560;
  ctx.fillStyle = '#140d07'; ctx.fillRect(lx - 4, ly, 8, 108);
  const flick = 0.9 + Math.sin(S.t * 9.3) * 0.06 + Math.sin(S.t * 23.7) * 0.04;
  const lg = ctx.createRadialGradient(lx, ly - 14, 4, lx, ly - 14, 130 * flick);
  lg.addColorStop(0, 'rgba(255,196,96,0.55)');
  lg.addColorStop(0.4, 'rgba(255,160,64,0.16)');
  lg.addColorStop(1, 'rgba(255,160,64,0)');
  ctx.fillStyle = lg; ctx.fillRect(lx - 140, ly - 154, 280, 280);
  ctx.fillStyle = '#0d0a06'; rr(lx - 15, ly - 34, 30, 40, 6); ctx.fill();
  ctx.fillStyle = '#ffd98a'; rr(lx - 10, ly - 29, 20, 30, 4); ctx.fill();
  ctx.fillStyle = '#fff6da';
  ctx.beginPath(); ctx.ellipse(lx, ly - 14, 5.5, 10, 0, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#0d0a06';
  ctx.beginPath(); ctx.moveTo(lx - 19, ly - 34); ctx.lineTo(lx, ly - 50); ctx.lineTo(lx + 19, ly - 34);
  ctx.closePath(); ctx.fill();
  // fish bucket: tapered metal pail, rim, side lugs, bail handle, water inside
  const bucketG = ctx.createLinearGradient(424, 0, 482, 0);
  bucketG.addColorStop(0, '#274b63'); bucketG.addColorStop(0.45, '#4d7d99');
  bucketG.addColorStop(1, '#1d3a4f');
  ctx.fillStyle = bucketG;
  ctx.beginPath();
  ctx.moveTo(424, 620); ctx.lineTo(482, 620); ctx.lineTo(474, 658); ctx.lineTo(432, 658);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(8,24,38,0.65)'; ctx.lineWidth = 1.6;
  [632, 645].forEach(y => { // pressed ribs on the pail wall
    ctx.beginPath(); ctx.moveTo(426 + (y - 620) * 0.2, y);
    ctx.lineTo(480 - (y - 620) * 0.2, y); ctx.stroke();
  });
  ctx.fillStyle = '#16303f';
  ctx.beginPath(); ctx.ellipse(453, 620, 29, 6.5, 0, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#7fc4e8'; // moonlit water surface
  ctx.beginPath(); ctx.ellipse(453, 620, 25, 5, 0, 0, 6.29); ctx.fill();
  ctx.fillStyle = 'rgba(255,243,196,0.8)';
  ctx.beginPath(); ctx.ellipse(462, 619, 9, 1.8, 0, 0, 6.29); ctx.fill();
  ctx.strokeStyle = '#b9d9ea'; ctx.lineWidth = 2.6; // rim
  ctx.beginPath(); ctx.ellipse(453, 620, 29, 6.5, 0, 0, 6.29); ctx.stroke();
  ctx.fillStyle = '#d7ecf7'; // handle lugs
  ctx.beginPath(); ctx.arc(424, 626, 3.4, 0, 6.29); ctx.fill();
  ctx.beginPath(); ctx.arc(482, 626, 3.4, 0, 6.29); ctx.fill();
  ctx.strokeStyle = 'rgba(215,236,247,0.9)'; ctx.lineWidth = 2.4; // bail handle
  ctx.beginPath(); ctx.arc(453, 626, 29, Math.PI * 1.02, Math.PI * 1.98); ctx.stroke();
  // tackle box: lidded box with handle, latch and corner rivets (no neon stripe)
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath(); ctx.ellipse(229, 658, 40, 6, 0, 0, 6.29); ctx.fill();
  const boxG = ctx.createLinearGradient(0, 618, 0, 656);
  boxG.addColorStop(0, '#2e5d4b'); boxG.addColorStop(1, '#173a2e');
  ctx.fillStyle = boxG; rr(194, 626, 70, 30, 5); ctx.fill();
  ctx.fillStyle = '#3a7260'; rr(191, 616, 76, 13, 5); ctx.fill(); // lid
  ctx.strokeStyle = 'rgba(6,20,14,0.8)'; ctx.lineWidth = 1.6;
  rr(191, 616, 76, 13, 5); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(194, 632); ctx.lineTo(264, 632); ctx.stroke(); // lid seam
  ctx.strokeStyle = '#c9a24b'; ctx.lineWidth = 3; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.arc(229, 617, 15, Math.PI, 0); ctx.stroke(); // carry handle
  ctx.lineCap = 'butt';
  ctx.fillStyle = '#c9a24b'; rr(222, 626, 14, 12, 2); ctx.fill(); // brass latch
  ctx.fillStyle = '#7a5c1c'; ctx.fillRect(227.5, 629, 3, 6);
  ctx.fillStyle = 'rgba(230,245,238,0.75)'; // rivets
  [[200, 622], [258, 622], [200, 650], [258, 650]].forEach(p => {
    ctx.beginPath(); ctx.arc(p[0], p[1], 1.9, 0, 6.29); ctx.fill();
  });
}
function drawAngler() {
  const x = 300, feetY = 650;
  const lean = S.phase === 'reeling' ? -7 - S.tension * 0.05
    : S.phase === 'charging' ? 5 : Math.sin(S.t * 1.3) * 1.6;
  ctx.save();
  ctx.translate(x, feetY);
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  ctx.beginPath(); ctx.ellipse(6, 4, 62, 10, 0, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#050d18';
  // legs + boots
  ctx.beginPath();
  ctx.moveTo(-16, -96); ctx.lineTo(-4, -96); ctx.lineTo(-8, -8); ctx.lineTo(10, -8);
  ctx.lineTo(12, 0); ctx.lineTo(-20, 0); ctx.closePath(); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(8, -96); ctx.lineTo(22, -94); ctx.lineTo(34, -10); ctx.lineTo(52, -8);
  ctx.lineTo(54, 0); ctx.lineTo(24, 0); ctx.closePath(); ctx.fill();
  // coat body leaning
  ctx.beginPath();
  ctx.moveTo(-24, -92);
  ctx.quadraticCurveTo(-30 + lean, -160, -8 + lean, -196);
  ctx.quadraticCurveTo(14 + lean, -208, 30 + lean, -192);
  ctx.quadraticCurveTo(40 + lean, -140, 30, -90);
  ctx.closePath(); ctx.fill();
  // rim light on coat
  ctx.strokeStyle = 'rgba(126,231,255,0.55)'; ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(30 + lean, -192);
  ctx.quadraticCurveTo(40 + lean, -140, 30, -90);
  ctx.stroke();
  // head + wide hat
  ctx.fillStyle = '#050d18';
  ctx.beginPath(); ctx.arc(12 + lean, -214, 17, 0, 6.29); ctx.fill();
  ctx.beginPath(); ctx.ellipse(14 + lean, -226, 36, 8, -0.06, 0, 6.29); ctx.fill();
  ctx.beginPath(); ctx.ellipse(12 + lean, -234, 19, 13, 0, Math.PI, 0); ctx.fill();
  // faint moonlight on the front brim only (a full gold arc read as a
  // strange crescent floating behind the neck)
  ctx.strokeStyle = 'rgba(255,217,138,0.35)'; ctx.lineWidth = 1.8;
  ctx.beginPath(); ctx.ellipse(14 + lean, -226, 36, 8, -0.06, 0.15, 1.15); ctx.stroke();
  // scarf: a wrap around the neck with a short tail down the chest,
  // so it reads as clothing instead of a glowing bar across the back
  const sway = Math.sin(S.t * 2.2) * 2.2;
  ctx.fillStyle = '#14665a';
  ctx.beginPath(); // neck wrap
  ctx.ellipse(10 + lean, -197, 17, 8.5, -0.08, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#1b8574';
  ctx.beginPath();
  ctx.ellipse(10 + lean, -200, 16, 6.5, -0.08, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#14665a'; // chest tail
  ctx.beginPath();
  ctx.moveTo(2 + lean, -194);
  ctx.quadraticCurveTo(0 + lean + sway, -168, 5 + lean + sway, -146);
  ctx.lineTo(17 + lean + sway, -148);
  ctx.quadraticCurveTo(16 + lean, -172, 18 + lean, -192);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#0d4a41'; ctx.lineWidth = 1.6; // fringe
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    ctx.moveTo(6 + lean + sway + i * 3.4, -147);
    ctx.lineTo(6 + lean + sway + i * 3.4, -140);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(126,231,255,0.35)'; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.ellipse(10 + lean, -200, 16, 6.5, -0.08, 0.2, 2.4); ctx.stroke();
  // arms to rod handle
  ctx.strokeStyle = '#050d18'; ctx.lineWidth = 15; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(24 + lean, -182); ctx.lineTo(52, -118); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(16 + lean, -168); ctx.lineTo(38, -104); ctx.stroke();
  ctx.lineCap = 'butt';
  ctx.restore();
  // rod: a real tapered blank, not a uniform stick. Sampled along the
  // bend curve so width can taper butt->tip; cork grip, reel seat,
  // ferrule joints, guide rings with the line threaded through them,
  // and a blank material per rod tier.
  const tip = rodTip();
  const butt = { x: hands.x - 28, y: hands.y + 24 };
  // bend concentrates toward the tip half under load (reeling), and
  // the whole blank bows back while charging a cast
  const load = S.phase === 'reeling' ? S.tension / 100
    : S.phase === 'charging' ? -S.power / 130 : 0;
  const ctrl = {
    x: (hands.x + tip.x) / 2 + 26 + load * 34,
    y: (hands.y + tip.y) / 2 - 58 + load * 30,
  };
  const rp = t => { // point on the rod curve
    const u = 1 - t;
    return {
      x: u * u * butt.x + 2 * u * t * ctrl.x + t * t * tip.x,
      y: u * u * butt.y + 2 * u * t * ctrl.y + t * t * tip.y,
    };
  };
  const rn = t => { // unit normal (pointing up-left, moon side)
    const a = rp(Math.max(0, t - 0.01)), b = rp(Math.min(1, t + 0.01));
    const dx = b.x - a.x, dy = b.y - a.y, m = Math.hypot(dx, dy) || 1;
    return { x: dy / m, y: -dx / m };
  };
  const seg = (t0, t1, w0, w1, style) => { // tapered stroke along curve
    const n = Math.max(2, Math.round((t1 - t0) * 40));
    ctx.strokeStyle = style; ctx.lineCap = 'round';
    let prev = rp(t0);
    for (let i = 1; i <= n; i++) {
      const t = t0 + (t1 - t0) * i / n, p = rp(t);
      ctx.lineWidth = w0 + (w1 - w0) * (i - 0.5) / n;
      ctx.beginPath(); ctx.moveTo(prev.x, prev.y); ctx.lineTo(p.x, p.y); ctx.stroke();
      prev = p;
    }
    ctx.lineCap = 'butt';
  };
  const BLANK = [
    { body: '#6e4a2c', sheen: 'rgba(255,214,160,0.5)' },   // pine
    { body: '#a8843f', sheen: 'rgba(255,232,170,0.55)' },  // bamboo
    { body: '#1d3247', sheen: 'rgba(140,200,255,0.6)' },   // carbon
    { body: '#14344a', sheen: 'rgba(126,231,255,0.95)' },  // moonline
  ][S.rod];
  // cork grip (butt -> front hand) with wrap rings + butt cap
  seg(0, 0.17, 10.5, 8.6, '#5d4128');
  seg(0.012, 0.16, 7.6, 6.2, '#7d5a36');
  [0.04, 0.075, 0.11, 0.145].forEach(t => {
    const p = rp(t), nrm = rn(t);
    ctx.strokeStyle = 'rgba(30,18,8,0.55)'; ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(p.x - nrm.x * 4.4, p.y - nrm.y * 4.4);
    ctx.lineTo(p.x + nrm.x * 4.4, p.y + nrm.y * 4.4); ctx.stroke();
  });
  const bp = rp(0), bn = rn(0);
  ctx.strokeStyle = '#101c28'; ctx.lineWidth = 5; ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(bp.x - bn.x * 4.6, bp.y - bn.y * 4.6);
  ctx.lineTo(bp.x + bn.x * 4.6, bp.y + bn.y * 4.6); ctx.stroke();
  ctx.strokeStyle = '#c9a24b'; ctx.lineWidth = 2;
  const bp2 = rp(0.022), bn2 = rn(0.022);
  ctx.beginPath();
  ctx.moveTo(bp2.x - bn2.x * 4.8, bp2.y - bn2.y * 4.8);
  ctx.lineTo(bp2.x + bn2.x * 4.8, bp2.y + bn2.y * 4.8); ctx.stroke();
  ctx.lineCap = 'butt';
  // reel seat: dark metal sleeve + silver locking rings
  seg(0.17, 0.225, 8.2, 7.4, '#16242f');
  [0.178, 0.216].forEach(t => {
    const p = rp(t), nrm = rn(t);
    ctx.strokeStyle = '#b9d9ea'; ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(p.x - nrm.x * 4.1, p.y - nrm.y * 4.1);
    ctx.lineTo(p.x + nrm.x * 4.1, p.y + nrm.y * 4.1); ctx.stroke();
  });
  // decorative thread wrap above the seat
  seg(0.225, 0.262, 6.4, 5.9, S.rod >= 3 ? '#1b8574' : '#8a6a2f');
  // blank: thick at the butt, hair-thin at the tip
  if (S.rod >= 3) { ctx.shadowColor = 'rgba(126,231,255,0.8)'; ctx.shadowBlur = 9; }
  seg(0.262, 1, 5.6, 1.1, BLANK.body);
  ctx.shadowBlur = 0;
  // moon sheen riding the top edge of the blank, fading to the tip
  ctx.lineCap = 'round';
  let prevS = null;
  for (let i = 0; i <= 24; i++) {
    const t = 0.27 + 0.72 * i / 24, p = rp(t), nrm = rn(t);
    const w = (5.6 + (1.1 - 5.6) * (t - 0.262) / 0.738) / 2;
    const q = { x: p.x + nrm.x * w * 0.72, y: p.y + nrm.y * w * 0.72 };
    if (prevS) {
      ctx.strokeStyle = BLANK.sheen;
      ctx.lineWidth = Math.max(0.5, 1.7 * (1 - t) + 0.4);
      ctx.beginPath(); ctx.moveTo(prevS.x, prevS.y); ctx.lineTo(q.x, q.y); ctx.stroke();
    }
    prevS = q;
  }
  ctx.lineCap = 'butt';
  // bamboo nodes / ferrule joints: darker band + bright ring
  const joints = S.rod === 1 ? [0.36, 0.5, 0.64, 0.78, 0.9] : [0.52, 0.76];
  joints.forEach(t => {
    const p = rp(t), nrm = rn(t);
    const w = (5.6 + (1.1 - 5.6) * (t - 0.262) / 0.738) / 2 + 0.7;
    ctx.strokeStyle = S.rod === 1 ? 'rgba(70,48,16,0.8)' : 'rgba(10,20,30,0.85)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(p.x - nrm.x * w, p.y - nrm.y * w);
    ctx.lineTo(p.x + nrm.x * w, p.y + nrm.y * w); ctx.stroke();
    ctx.strokeStyle = 'rgba(220,240,255,0.5)'; ctx.lineWidth = 1.1;
    const p2 = rp(t + 0.012), n2 = rn(t + 0.012);
    ctx.beginPath();
    ctx.moveTo(p2.x - n2.x * w, p2.y - n2.y * w);
    ctx.lineTo(p2.x + n2.x * w, p2.y + n2.y * w); ctx.stroke();
  });
  // guide rings hanging under the blank, shrinking toward the tip
  const guides = [[0.36, 5.9], [0.54, 5.0], [0.69, 4.3], [0.82, 3.6], [0.93, 2.9]]
    .map(([t, r]) => {
      const p = rp(t), nrm = rn(t);
      const stem = r + 2.5;
      return { t, r, x: p.x - nrm.x * stem, y: p.y - nrm.y * stem, bx: p.x, by: p.y };
    });
  guides.forEach(g => {
    ctx.strokeStyle = '#2a3d4d'; ctx.lineWidth = 2; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(g.bx, g.by); ctx.lineTo(g.x, g.y); ctx.stroke();
    ctx.lineCap = 'butt';
    ctx.strokeStyle = 'rgba(207,232,247,0.85)'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(g.x, g.y, g.r, 0, 6.29); ctx.stroke();
    ctx.strokeStyle = 'rgba(120,180,220,0.55)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(g.x, g.y, g.r * 0.62, 0, 6.29); ctx.stroke();
  });
  // tip-top guide
  ctx.strokeStyle = '#cfe8f7'; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.arc(tip.x, tip.y + 2.6, 2.7, 0, 6.29); ctx.stroke();
  // spinning reel hung under the seat: foot, spool with wound line, crank
  const seat = rp(0.2), sn = rn(0.2);
  const rx = seat.x - sn.x * 19, ry = seat.y - sn.y * 19;
  ctx.strokeStyle = '#0a1626'; ctx.lineWidth = 4.5; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(seat.x, seat.y); ctx.lineTo(rx, ry - 7); ctx.stroke();
  ctx.lineCap = 'butt';
  ctx.fillStyle = '#12314a';
  ctx.beginPath(); ctx.arc(rx, ry, 11, 0, 6.29); ctx.fill();
  ctx.strokeStyle = '#9fd8ff'; ctx.lineWidth = 1.8;
  ctx.beginPath(); ctx.arc(rx, ry, 11, 0, 6.29); ctx.stroke();
  ctx.strokeStyle = 'rgba(217,255,242,0.55)'; ctx.lineWidth = 1.3; // wound line
  [7.5, 5, 2.6].forEach(r => {
    ctx.beginPath(); ctx.arc(rx, ry, r, 0, 6.29); ctx.stroke();
  });
  ctx.strokeStyle = 'rgba(215,236,247,0.8)'; ctx.lineWidth = 1.8; // bail arm
  ctx.beginPath(); ctx.arc(rx, ry, 13.5, -2.5, 0.6); ctx.stroke();
  const crankA = S.holding ? S.t * 9 : 0.7; // crank arm + knob
  const kx = rx + Math.cos(crankA) * 17, ky = ry + Math.sin(crankA) * 17;
  ctx.strokeStyle = '#d7ecf7'; ctx.lineWidth = 2.6; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(rx, ry); ctx.lineTo(kx, ky); ctx.stroke();
  ctx.lineCap = 'butt';
  ctx.fillStyle = '#c9a24b';
  ctx.beginPath(); ctx.arc(kx, ky, 4.2, 0, 6.29); ctx.fill();
  // line threaded spool -> every guide -> tip (main line continues in
  // drawLineAndFish from the tip to the bobber)
  ctx.strokeStyle = S.rod >= 3 ? 'rgba(160,240,255,0.9)' : 'rgba(220,242,255,0.75)';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(rx + 4, ry - 9);
  guides.forEach(g => ctx.lineTo(g.x, g.y));
  ctx.lineTo(tip.x, tip.y + 2.6);
  ctx.stroke();
  // hands actually gripping: fists wrapped over grip and seat, finger arcs
  [[0.085, 10.5], [0.185, 9.5]].forEach(([t, r]) => {
    const p = rp(t), nrm = rn(t);
    ctx.fillStyle = '#050d18';
    ctx.beginPath(); ctx.ellipse(p.x, p.y, r, r * 0.82, -0.7, 0, 6.29); ctx.fill();
    ctx.strokeStyle = 'rgba(126,231,255,0.4)'; ctx.lineWidth = 1.6;
    for (let i = 0; i < 3; i++) {
      const o = (i - 1) * r * 0.42;
      ctx.beginPath();
      ctx.arc(p.x + nrm.y * o * -1, p.y + nrm.x * o, r * 0.55, 2.4, 4.4);
      ctx.stroke();
    }
  });
}

/* ---------------- drawing: fish, line, effects ---------------- */
function drawFish(x, y, size, sp, angle, flip, alpha) {
  const L = 92 * size * (sp.long ? 1.55 : 1), Hh = 34 * size * (sp.long ? 0.55 : 1);
  ctx.save();
  ctx.translate(x, y); ctx.rotate(angle || 0); ctx.scale(flip ? -1 : 1, 1);
  ctx.globalAlpha = alpha == null ? 1 : alpha;
  if (sp.rarity === 'epic' || sp.rarity === 'legendary') {
    ctx.shadowColor = RARITY[sp.rarity].color; ctx.shadowBlur = 26;
  }
  // tail
  const wag = Math.sin(S.t * 9 + x * 0.02) * 0.16;
  ctx.fillStyle = sp.fin;
  ctx.save(); ctx.translate(-L * 0.46, 0); ctx.rotate(wag);
  ctx.beginPath();
  ctx.moveTo(0, 0); ctx.lineTo(-L * 0.30, -Hh * 0.72);
  ctx.quadraticCurveTo(-L * 0.20, 0, -L * 0.30, Hh * 0.72);
  ctx.closePath(); ctx.fill(); ctx.restore();
  // body
  const g = ctx.createLinearGradient(0, -Hh / 2, 0, Hh / 2);
  g.addColorStop(0, sp.body); g.addColorStop(0.62, sp.body); g.addColorStop(1, sp.belly);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(-L * 0.5, 0);
  ctx.quadraticCurveTo(-L * 0.12, -Hh * 0.62, L * 0.30, -Hh * 0.34);
  ctx.quadraticCurveTo(L * 0.52, -Hh * 0.10, L * 0.52, 0);
  ctx.quadraticCurveTo(L * 0.52, Hh * 0.16, L * 0.28, Hh * 0.40);
  ctx.quadraticCurveTo(-L * 0.14, Hh * 0.60, -L * 0.5, 0);
  ctx.fill();
  ctx.shadowBlur = 0;
  // moonlit rim along the back + soft outline so fish read against dark water
  ctx.strokeStyle = 'rgba(6,20,34,0.55)'; ctx.lineWidth = Math.max(1.2, Hh * 0.045);
  ctx.beginPath();
  ctx.moveTo(-L * 0.5, 0);
  ctx.quadraticCurveTo(-L * 0.12, -Hh * 0.62, L * 0.30, -Hh * 0.34);
  ctx.quadraticCurveTo(L * 0.52, -Hh * 0.10, L * 0.52, 0);
  ctx.quadraticCurveTo(L * 0.52, Hh * 0.16, L * 0.28, Hh * 0.40);
  ctx.quadraticCurveTo(-L * 0.14, Hh * 0.60, -L * 0.5, 0);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(214,242,255,0.75)'; ctx.lineWidth = Math.max(1.4, Hh * 0.06);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-L * 0.44, -Hh * 0.20);
  ctx.quadraticCurveTo(-L * 0.10, -Hh * 0.60, L * 0.30, -Hh * 0.35);
  ctx.stroke();
  ctx.lineCap = 'butt';
  // species markings, clipped to the body silhouette
  if (sp.pattern) {
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(-L * 0.5, 0);
    ctx.quadraticCurveTo(-L * 0.12, -Hh * 0.62, L * 0.30, -Hh * 0.34);
    ctx.quadraticCurveTo(L * 0.52, -Hh * 0.10, L * 0.52, 0);
    ctx.quadraticCurveTo(L * 0.52, Hh * 0.16, L * 0.28, Hh * 0.40);
    ctx.quadraticCurveTo(-L * 0.14, Hh * 0.60, -L * 0.5, 0);
    ctx.clip();
    if (sp.pattern === 'bands') {
      ctx.fillStyle = 'rgba(30,26,12,0.38)';
      for (let i = 0; i < 5; i++) {
        ctx.save();
        ctx.translate(L * (0.28 - i * 0.17), 0); ctx.rotate(0.22);
        ctx.fillRect(-L * 0.035, -Hh * 0.62, L * 0.07, Hh * 1.24);
        ctx.restore();
      }
    } else if (sp.pattern === 'stripe') {
      ctx.fillStyle = 'rgba(18,34,22,0.5)';
      ctx.beginPath(); ctx.ellipse(0, -Hh * 0.02, L * 0.46, Hh * 0.13, 0, 0, 6.29); ctx.fill();
    } else if (sp.pattern === 'speckle') {
      ctx.fillStyle = 'rgba(40,30,60,0.45)';
      for (let i = 0; i < 26; i++) {
        const sx = -L * 0.42 + ((i * 37) % 80) / 80 * L * 0.84;
        const sy = -Hh * 0.34 + ((i * 53) % 60) / 60 * Hh * 0.62;
        ctx.beginPath(); ctx.arc(sx, sy, Math.max(1.4, Hh * 0.045), 0, 6.29); ctx.fill();
      }
      if (sp.id === 'trout') { // rainbow flank band
        const rg = ctx.createLinearGradient(-L * 0.4, 0, L * 0.4, 0);
        rg.addColorStop(0, 'rgba(255,110,150,0)');
        rg.addColorStop(0.5, 'rgba(255,110,150,0.55)');
        rg.addColorStop(1, 'rgba(110,200,255,0)');
        ctx.fillStyle = rg;
        ctx.fillRect(-L * 0.5, -Hh * 0.10, L, Hh * 0.20);
      }
    } else if (sp.pattern === 'scales') {
      ctx.strokeStyle = 'rgba(255,255,255,0.4)'; ctx.lineWidth = 1.4;
      for (let row = 0; row < 3; row++) {
        for (let i = 0; i < 6; i++) {
          ctx.beginPath();
          ctx.arc(L * (0.30 - i * 0.14) + (row % 2) * L * 0.05,
            -Hh * 0.22 + row * Hh * 0.22, Hh * 0.16, 0.15, Math.PI - 0.15);
          ctx.stroke();
        }
      }
    }
    ctx.restore();
  }
  // dorsal + pectoral fins
  ctx.fillStyle = sp.fin;
  ctx.beginPath();
  ctx.moveTo(-L * 0.16, -Hh * 0.44);
  ctx.quadraticCurveTo(L * 0.02, -Hh * 0.95, L * 0.20, -Hh * 0.40);
  ctx.quadraticCurveTo(0, -Hh * 0.30, -L * 0.16, -Hh * 0.44);
  ctx.fill();
  ctx.globalAlpha *= 0.85;
  ctx.beginPath();
  ctx.moveTo(L * 0.08, Hh * 0.18);
  ctx.quadraticCurveTo(-L * 0.06, Hh * 0.62, L * 0.20, Hh * 0.44);
  ctx.closePath(); ctx.fill();
  ctx.globalAlpha = alpha == null ? 1 : alpha;
  // scale arcs + gill
  ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 1.6;
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    ctx.arc(L * (0.16 - i * 0.15), 0, Hh * 0.34, -1.1, 1.1);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(0,20,40,0.4)'; ctx.lineWidth = 2.2;
  ctx.beginPath(); ctx.arc(L * 0.30, 0, Hh * 0.36, -1.25, 1.25); ctx.stroke();
  // eye + mouth (+ catfish whiskers)
  ctx.fillStyle = '#06121f';
  ctx.beginPath(); ctx.arc(L * 0.38, -Hh * 0.13, Math.max(2.6, Hh * 0.10), 0, 6.29); ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.beginPath(); ctx.arc(L * 0.395, -Hh * 0.17, Math.max(1, Hh * 0.04), 0, 6.29); ctx.fill();
  ctx.strokeStyle = 'rgba(0,20,40,0.55)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(L * 0.47, Hh * 0.06, Hh * 0.10, 0.4, 2.2); ctx.stroke();
  if (sp.id === 'catfish' || sp.whiskers) {
    ctx.strokeStyle = 'rgba(220,238,255,0.8)'; ctx.lineWidth = 1.8;
    [-1, 1].forEach(s => {
      ctx.beginPath(); ctx.moveTo(L * 0.48, Hh * 0.05 * s);
      ctx.quadraticCurveTo(L * 0.66, Hh * 0.30 * s, L * 0.78, Hh * 0.18 * s); ctx.stroke();
    });
  }
  ctx.restore();
}
function drawFishShadow(x, y, size, angle, alpha) {
  ctx.save();
  ctx.translate(x, y); ctx.rotate(angle);
  ctx.globalAlpha = alpha;
  ctx.fillStyle = '#010a16';
  const L = 84 * size;
  ctx.beginPath();
  ctx.moveTo(-L * 0.5, 0);
  ctx.quadraticCurveTo(0, -13 * size, L * 0.5, 0);
  ctx.quadraticCurveTo(0, 13 * size, -L * 0.5, 0);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-L * 0.48, 0); ctx.lineTo(-L * 0.72, -11 * size);
  ctx.lineTo(-L * 0.66, 0); ctx.lineTo(-L * 0.72, 11 * size);
  ctx.closePath(); ctx.fill();
  ctx.restore();
}
function ambientShadows() {
  // free-swimming shadows; they gather near the bobber while waiting
  const gather = (S.phase === 'waiting' || S.phase === 'bite');
  for (let i = 0; i < 5; i++) {
    const speed = 0.14 + i * 0.035;
    const cx = gather ? S.bobber.x : 760 + Math.sin(i * 2.4) * 210;
    const cy = gather ? S.bobber.y + 20 : 548 + (i % 3) * 44;
    const rad = gather ? 92 - i * 11 : 190 - i * 18;
    const a = S.t * speed * (i % 2 ? -1 : 1) + i * 1.83;
    const x = cx + Math.cos(a) * rad;
    const y = cy + Math.sin(a) * rad * 0.20;
    const heading = Math.atan2(Math.cos(a) * 0.20 * (i % 2 ? -1 : 1),
      -Math.sin(a) * (i % 2 ? -1 : 1));
    drawFishShadow(x, y, 0.75 + (i % 3) * 0.22, heading, gather ? 0.62 : 0.42);
    if (gather && i < 2) { // faint body tint under the surface
      ctx.globalAlpha = 0.20;
      ctx.fillStyle = '#7ee7ff';
      ctx.beginPath(); ctx.ellipse(x, y, 30, 6, heading, 0, 6.29); ctx.fill();
      ctx.globalAlpha = 1;
    }
  }
}
function drawRipplesParticles() {
  for (const r of S.ripples) {
    ctx.globalAlpha = Math.max(0, r.a);
    ctx.strokeStyle = '#aee6ff'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(r.x, r.y, r.r, r.r * 0.26, 0, 0, 6.29); ctx.stroke();
    ctx.globalAlpha = Math.max(0, r.a * 0.55);
    ctx.beginPath(); ctx.ellipse(r.x, r.y, r.r * 0.66, r.r * 0.17, 0, 0, 6.29); ctx.stroke();
  }
  ctx.globalAlpha = 1;
  for (const p of S.particles) {
    ctx.globalAlpha = 1 - p.t / p.life;
    ctx.fillStyle = '#dff6ff';
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 6.29); ctx.fill();
  }
  ctx.globalAlpha = 1;
}
/* deterministic splash crown (used by staged leap shot) */
function drawSplashCrown(x, y, scale) {
  ctx.save(); ctx.translate(x, y); ctx.scale(scale, scale);
  ctx.strokeStyle = 'rgba(200,240,255,0.9)'; ctx.lineWidth = 3; ctx.lineCap = 'round';
  for (let i = 0; i < 15; i++) {
    const f = i / 14, ang = Math.PI * (1.08 + f * 0.84);
    const len = 34 + 58 * Math.sin(f * Math.PI) + ((i * 37) % 17);
    ctx.beginPath();
    ctx.moveTo(Math.cos(ang) * 12, Math.sin(ang) * 4);
    ctx.quadraticCurveTo(Math.cos(ang) * len * 0.7, Math.sin(ang) * len * 0.95,
      Math.cos(ang) * len, Math.sin(ang) * len * 0.55 + 16);
    ctx.stroke();
    ctx.fillStyle = '#eaf9ff';
    ctx.beginPath();
    ctx.arc(Math.cos(ang) * len, Math.sin(ang) * len * 0.55 + 16, 3.2, 0, 6.29);
    ctx.fill();
  }
  ctx.restore(); ctx.lineCap = 'butt';
}
function neonLine(x1, y1, x2, y2, sag, glow) {
  ctx.save();
  ctx.strokeStyle = 'rgba(77,255,195,0.28)';
  ctx.lineWidth = glow ? 6 : 3.4;
  ctx.shadowColor = '#4dffc3'; ctx.shadowBlur = glow ? 16 : 7;
  ctx.beginPath(); ctx.moveTo(x1, y1);
  ctx.quadraticCurveTo((x1 + x2) / 2, (y1 + y2) / 2 + sag, x2, y2);
  ctx.stroke();
  ctx.strokeStyle = '#d9fff2'; ctx.lineWidth = 1.7; ctx.shadowBlur = 0;
  ctx.beginPath(); ctx.moveTo(x1, y1);
  ctx.quadraticCurveTo((x1 + x2) / 2, (y1 + y2) / 2 + sag, x2, y2);
  ctx.stroke();
  ctx.restore();
}
function drawBobber(x, y, dip) {
  ctx.save(); ctx.translate(x, y + (dip || 0));
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath(); ctx.ellipse(0, 7, 15, 4, 0, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#f4f8ff';
  ctx.beginPath(); ctx.arc(0, 0, 9, 0, Math.PI); ctx.fill();
  ctx.fillStyle = '#ff4757';
  ctx.beginPath(); ctx.arc(0, 0, 9, Math.PI, 0); ctx.fill();
  ctx.fillStyle = '#ffe98a'; ctx.fillRect(-1.6, -20, 3.2, 12);
  ctx.beginPath(); ctx.arc(0, -21, 3.6, 0, 6.29); ctx.fill();
  ctx.restore();
}
function drawLineAndFish() {
  const tip = rodTip();
  const bobY = S.bobber.y + Math.sin(S.t * 2.6) * 2.4 + (S.phase === 'waiting' ? S.nibble : 0);
  switch (S.phase) {
    case 'idle': case 'charging': {
      const sway = Math.sin(S.t * 1.8) * 9;
      const lx = tip.x + 26 + sway, ly = tip.y + 118 + Math.cos(S.t * 1.8) * 5;
      neonLine(tip.x, tip.y, lx, ly, 16, false);
      drawBobber(lx, ly, 0);
      if (S.phase === 'charging') {
        // dotted trajectory preview + power arc
        const tx = lerp(640, 1095, S.power / 100), ty = lerp(512, 606, S.power / 100);
        ctx.fillStyle = 'rgba(126,231,255,0.85)';
        for (let i = 1; i <= 14; i++) {
          const t = i / 15;
          const px = lerp(tip.x, tx, t);
          const py = (1 - t) * (1 - t) * tip.y +
            2 * (1 - t) * t * (Math.min(tip.y, ty) - 190 - S.power * 0.7) + t * t * ty;
          ctx.globalAlpha = 0.25 + t * 0.65;
          ctx.beginPath(); ctx.arc(px, py, 3, 0, 6.29); ctx.fill();
        }
        ctx.globalAlpha = 1;
        ctx.strokeStyle = 'rgba(255,233,138,0.9)'; ctx.lineWidth = 5;
        ctx.beginPath(); ctx.arc(300, 560, 86, -Math.PI * 0.95,
          -Math.PI * 0.95 + (S.power / 100) * Math.PI * 1.05); ctx.stroke();
      }
      break;
    }
    case 'casting':
      neonLine(tip.x, tip.y, S.bobber.x, S.bobber.y, 34 * Math.sin(S.castT * Math.PI), true);
      drawBobber(S.bobber.x, S.bobber.y, 0);
      break;
    case 'waiting':
      neonLine(tip.x, tip.y, S.bobber.x, bobY, 42, false);
      drawBobber(S.bobber.x, bobY, 0);
      break;
    case 'bite': {
      neonLine(tip.x, tip.y, S.bobber.x, bobY + 9, 20, true);
      drawBobber(S.bobber.x, bobY, 9);
      // big "!" bubble
      const bx = S.bobber.x + 34, by = bobY - 74 + Math.sin(S.t * 10) * 4;
      ctx.fillStyle = '#ffe98a';
      ctx.shadowColor = '#ffd75e'; ctx.shadowBlur = 22;
      ctx.beginPath(); ctx.arc(bx, by, 27, 0, 6.29); ctx.fill();
      ctx.shadowBlur = 0;
      ctx.beginPath();
      ctx.moveTo(bx - 8, by + 22); ctx.lineTo(bx - 22, by + 44); ctx.lineTo(bx + 8, by + 24);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#7a4a00';
      ctx.font = '900 40px "Avenir Next", system-ui, sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('!', bx, by + 2);
      break;
    }
    case 'reeling': {
      const f = S.fish;
      // hooked fish visible at the surface, thrashing
      drawFishShadow(f.x, f.y + 8, f.sp.size * 1.15, Math.PI + f.angle * 0.4, 0.55);
      drawFish(f.x, f.y, f.sp.size, f.sp, Math.PI + f.angle, false, 0.96);
      neonLine(tip.x, tip.y, f.x - 34 * f.sp.size, f.y - 6, 3, true);
      drawBobber(f.x - 52, f.y - 22 + Math.sin(S.t * 7) * 4, 0);
      // progress ring around the fish
      ctx.strokeStyle = 'rgba(160,220,255,0.35)'; ctx.lineWidth = 6;
      ctx.beginPath(); ctx.arc(f.x, f.y - 4, 66, 0, 6.29); ctx.stroke();
      ctx.strokeStyle = '#4dffc3'; ctx.lineCap = 'round';
      ctx.shadowColor = '#4dffc3'; ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.arc(f.x, f.y - 4, 66, -Math.PI / 2, -Math.PI / 2 + (S.progress / 100) * 6.283);
      ctx.stroke();
      ctx.shadowBlur = 0; ctx.lineCap = 'butt';
      ctx.fillStyle = '#eafff6';
      ctx.font = '800 19px "Avenir Next", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(Math.round(S.progress) + '%', f.x, f.y - 82);
      break;
    }
    case 'leap': case 'caught': {
      if (!S.fish) break;
      if (SHOT === 'leap') {
        drawFish(772, 322 + Math.sin(S.t * 2) * 5, 1.65, S.fish.sp, -0.42, false, 1);
        drawSplashCrown(772, 566, 1.5);
        neonLine(tip.x, tip.y, 726, 306, 26, true);
      } else if (S.phase === 'leap') {
        const t = clamp(S.leapT, 0, 1);
        const fx = lerp(S.leapFrom.x, 453, t);
        const fy = lerp(S.leapFrom.y, 612, t) - Math.sin(t * Math.PI) * 265;
        const ang = lerp(-0.75, 0.85, t);
        drawFish(fx, fy, S.fish.sp.size * 1.12, S.fish.sp, ang, false, 1);
        neonLine(tip.x, tip.y, fx - 30, fy, 30 * (1 - t), true);
        if (t < 0.25) drawSplashCrown(S.leapFrom.x, S.leapFrom.y + 6, 1.1);
      } else {
        drawFish(453, 606 + Math.sin(S.t * 6) * 2, S.fish.sp.size * 0.8, S.fish.sp, 0.15, false, 1);
      }
      break;
    }
    case 'lost':
      neonLine(tip.x, tip.y, tip.x + 90, tip.y + 60, 30, false);
      break;
  }
}

/* ---------------- drawing: HUD, panels, card ---------------- */
const FONT = '"Avenir Next", "Segoe UI", system-ui, "PingFang SC", "Microsoft YaHei", sans-serif';
function text(str, x, y, size, color, weight, align) {
  ctx.font = (weight || 600) + ' ' + size + 'px ' + FONT;
  ctx.fillStyle = color; ctx.textAlign = align || 'left'; ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}
function pill(x, y, w, h, fill) {
  rr(x, y, w, h, h / 2);
  ctx.fillStyle = fill || 'rgba(3,20,38,0.72)'; ctx.fill();
  ctx.strokeStyle = 'rgba(126,231,255,0.4)'; ctx.lineWidth = 1.4; ctx.stroke();
}
function button(id, x, y, w, h, label, fn, opts) {
  opts = opts || {};
  rr(x, y, w, h, Math.min(14, h / 2));
  ctx.fillStyle = opts.disabled ? 'rgba(40,58,78,0.75)'
    : opts.primary ? 'rgba(24,140,110,0.92)' : 'rgba(8,42,70,0.9)';
  ctx.fill();
  ctx.strokeStyle = opts.disabled ? 'rgba(140,170,200,0.35)' : 'rgba(126,231,255,0.65)';
  ctx.lineWidth = 1.5; ctx.stroke();
  text(label, x + w / 2, y + h / 2 + 1, opts.size || 16,
    opts.disabled ? '#7d97ad' : '#eaf9ff', 800, 'center');
  if (!opts.disabled) S.buttons.push({ id, x, y, w, h, fn });
}
function fmtTime(sec) {
  const m = Math.floor(sec / 60), s = Math.floor(sec % 60);
  return m + ':' + String(s).padStart(2, '0');
}
function drawHUD() {
  // title
  pill(22, 20, 300, 52);
  text('MOONLINE', 44, 38, 20, '#f4fbff', 900);
  text('霓虹夜钓 · NIGHT FISHING', 44, 60, 12.5, '#7ee7ff', 700);
  // stats
  pill(414, 20, 452, 52);
  text('🎣 ' + S.catches + ' / ' + GOAL, 448, 47, 21, '#eaf9ff', 900, 'center');
  text('● ' + S.coins + ' coins', 592, 47, 20, '#ffe98a', 900, 'center');
  const uv = unsoldValue();
  text(uv > 0 ? 'basket +' + uv : fmtTime(S.elapsed), 768, 47, 17,
    uv > 0 ? '#4dffc3' : '#9fc6e4', 800, 'center');
  // buttons
  button('log', 892, 20, 92, 52, 'Log 日志', () => { S.showLog = !S.showLog; });
  button('shop', 994, 20, 92, 52, 'Shop 商店', () => { S.showShop = !S.showShop; });
  button('help', 1096, 20, 76, 52, 'Help', () => {
    S.help = !S.help; overlay.classList.toggle('hidden', !S.help);
  });
  button('sound', 1182, 20, 76, 52, S.muted ? 'Muted' : 'Sound', () => {
    S.muted = !S.muted; toast(S.muted ? 'Sound off 静音' : 'Sound on 声音开');
  });
  if (S.goalDone) text('★ goal done', 448, 88, 13, '#ffe98a', 800, 'center');
}
function promptText() {
  switch (S.phase) {
    case 'idle': return 'Hold click / Space to charge — release to cast  按住蓄力，松开抛竿';
    case 'charging': return 'Release to cast!  Power ' + Math.round(S.power) + '%  松开抛竿！';
    case 'casting': return 'Nice cast…  抛竿中…';
    case 'waiting': return 'Watch the shadows gather…  鱼影正在靠近…';
    case 'bite': return 'BITE! Click / Space to hook!  咬钩了！快提竿！';
    case 'reeling': return S.holding ? 'Keep the needle in the green!' : 'HOLD to reel — release to ease tension';
    case 'leap': return 'It\'s airborne!  鱼跃出水面！';
    case 'caught': return 'Click / Space to cast again  点击再来一竿';
    case 'lost': return S.lostMsg;
    default: return '';
  }
}
function drawPrompt() {
  const msg = promptText();
  if (!msg) return;
  ctx.font = '700 17px ' + FONT;
  const w = ctx.measureText(msg).width + 52;
  const y = S.phase === 'reeling' ? 664 : 726;
  pill(640 - w / 2, y, w, 44, S.phase === 'bite' ? 'rgba(120,74,0,0.85)' : 'rgba(3,20,38,0.78)');
  text(msg, 640, y + 23, 17, S.phase === 'bite' ? '#fff3c4' : '#dff3ff', 700, 'center');
}
function drawTension() {
  if (S.phase !== 'reeling') return;
  const x = 340, y = 722, w = 600, h = 28, rod = RODS[S.rod];
  text('ESCAPE 脱钩', x - 12, y + h / 2, 13, '#8fb8d8', 800, 'right');
  text('SNAP 断线', x + w + 12, y + h / 2, 13, '#ff8fa0', 800, 'left');
  rr(x, y, w, h, 14);
  const g = ctx.createLinearGradient(x, 0, x + w, 0);
  g.addColorStop(0, '#274b6e'); g.addColorStop(0.55, '#1d6f8e');
  g.addColorStop(0.85, '#c9862a'); g.addColorStop(1, '#d63a4e');
  ctx.fillStyle = g; ctx.fill();
  // sweet zone
  const zx = x + (S.zoneC - rod.zone / 2) / 100 * w, zw = rod.zone / 100 * w;
  rr(zx, y + 3, zw, h - 6, 10);
  ctx.fillStyle = 'rgba(77,255,140,0.85)';
  ctx.shadowColor = '#4dff8c'; ctx.shadowBlur = 14; ctx.fill(); ctx.shadowBlur = 0;
  text('SWEET', zx + zw / 2, y + h / 2 + 1, 12, '#05331c', 900, 'center');
  // needle
  const nx = x + S.tension / 100 * w;
  ctx.fillStyle = '#ffffff';
  ctx.shadowColor = '#fff'; ctx.shadowBlur = 10;
  rr(nx - 3.5, y - 7, 7, h + 14, 3.5); ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = 'rgba(190,230,255,0.6)'; ctx.lineWidth = 1.6;
  rr(x, y, w, h, 14); ctx.stroke();
  if (S.snapT > 0.08) text('⚠ EASE OFF!', 640, y - 26, 19, '#ff8fa0', 900, 'center');
  else if (S.slackT > 0.25) text('⚠ TOO SLACK — HOLD!', 640, y - 26, 19, '#ffe98a', 900, 'center');
}
function panel(x, y, w, h, title, sub) {
  rr(x, y, w, h, 20);
  ctx.fillStyle = 'rgba(3,18,34,0.88)'; ctx.fill();
  ctx.strokeStyle = 'rgba(126,231,255,0.55)'; ctx.lineWidth = 1.8; ctx.stroke();
  text(title, x + 26, y + 36, 24, '#f4fbff', 900);
  if (sub) text(sub, x + 26, y + 64, 13.5, '#8fb8d8', 600);
}
function drawLogPanel() {
  if (!S.showLog) return;
  const x = 24, y = 92, w = 368, h = 568;
  panel(x, y, w, h, 'Catch Log 渔获日志',
    S.catches + ' landed · best ' + S.bestKg.toFixed(2) + ' kg · basket +' + unsoldValue());
  button('logClose', x + w - 52, y + 16, 38, 38, '✕', () => { S.showLog = false; });
  const rows = S.log.slice(-9).reverse();
  if (!rows.length) {
    text('No fish yet tonight.', x + 26, y + 128, 16, '#9fc6e4', 600);
    text('Cast into the moonpath…', x + 26, y + 156, 16, '#9fc6e4', 600);
    return;
  }
  rows.forEach((e, i) => {
    const ry = y + 104 + i * 50;
    rr(x + 18, ry - 21, w - 36, 44, 12);
    ctx.fillStyle = e.sold ? 'rgba(20,40,60,0.45)' : 'rgba(10,44,72,0.75)';
    ctx.fill();
    ctx.fillStyle = RARITY[e.rarity].color;
    ctx.beginPath(); ctx.arc(x + 40, ry + 1, 7, 0, 6.29); ctx.fill();
    text(e.name + ' ' + e.zh, x + 58, ry - 6, 16, e.sold ? '#7d97ad' : '#eaf9ff', 800);
    text(RARITY[e.rarity].label + (e.sold ? ' · sold 已售' : ''), x + 58, ry + 14, 12, '#8fb8d8', 600);
    text(e.kg.toFixed(2) + ' kg', x + w - 26, ry - 6, 15, '#dff3ff', 800, 'right');
    text('● ' + e.value, x + w - 26, ry + 14, 13.5, '#ffe98a', 800, 'right');
  });
}
function shopRow(x, y, w, title, cur, next, buyFn, buyId) {
  rr(x, y, w, 128, 16);
  ctx.fillStyle = 'rgba(10,44,72,0.75)'; ctx.fill();
  ctx.strokeStyle = 'rgba(126,231,255,0.3)'; ctx.lineWidth = 1.2; ctx.stroke();
  text(title, x + 20, y + 28, 14, '#7ee7ff', 900);
  text(cur.name, x + 20, y + 54, 18, '#f4fbff', 900);
  text(cur.desc, x + 20, y + 78, 13.5, '#9fc6e4', 600);
  if (next) {
    button(buyId, x + w - 160, y + 66, 140, 44,
      'Upgrade ●' + next.cost, buyFn,
      { primary: S.coins >= next.cost, disabled: S.coins < next.cost, size: 15 });
    text('→ ' + next.name, x + 20, y + 108, 13, '#4dffc3', 700);
  } else {
    text('MAX 已满级 ★', x + w - 20, y + 56, 16, '#ffe98a', 900, 'right');
  }
}
function drawShopPanel() {
  if (!S.showShop) return;
  const x = 888, y = 92, w = 368, h = 568;
  panel(x, y, w, h, 'Night Shop 夜市商店', 'Sell the basket, upgrade the gear.');
  button('shopClose', x + w - 52, y + 16, 38, 38, '✕', () => { S.showShop = false; });
  text('● ' + S.coins + ' coins', x + 26, y + 104, 24, '#ffe98a', 900);
  text('basket value +' + unsoldValue(), x + w - 26, y + 104, 15, '#4dffc3', 800, 'right');
  button('sell', x + 26, y + 126, w - 52, 54,
    unsoldValue() > 0 ? 'Sell All 卖掉全部渔获  ●' + unsoldValue() : 'Sell All (basket empty)',
    sellAll, { primary: unsoldValue() > 0, disabled: unsoldValue() <= 0, size: 17 });
  shopRow(x + 26, y + 202, w - 52, 'BAIT 鱼饵', BAITS[S.bait], BAITS[S.bait + 1], buyBait, 'buyBait');
  shopRow(x + 26, y + 346, w - 52, 'ROD 鱼竿', RODS[S.rod], RODS[S.rod + 1], buyRod, 'buyRod');
  text('Better bait: faster bites, rarer fish.', x + 26, y + 502, 13.5, '#8fb8d8', 600);
  text('Better rod: wider sweet zone, faster reel.', x + 26, y + 526, 13.5, '#8fb8d8', 600);
}
function drawCatchCard() {
  if (!S.fish || (S.phase !== 'caught' && !(SHOT === 'leap'))) return;
  const f = S.fish, x = 902, y = 196, w = 336, h = 322;
  ctx.save();
  ctx.shadowColor = RARITY[f.sp.rarity].color; ctx.shadowBlur = 30;
  rr(x, y, w, h, 22);
  ctx.fillStyle = 'rgba(4,22,40,0.92)'; ctx.fill();
  ctx.restore();
  ctx.strokeStyle = RARITY[f.sp.rarity].color; ctx.lineWidth = 2.2;
  rr(x, y, w, h, 22); ctx.stroke();
  text('CAUGHT! 钓到了', x + w / 2, y + 36, 15, '#7ee7ff', 900, 'center');
  drawFish(x + w / 2, y + 118, f.sp.size * 1.05, f.sp, -0.06, false, 1);
  text(f.sp.name, x + w / 2, y + 186, 27, '#f4fbff', 900, 'center');
  text(f.sp.zh, x + w / 2, y + 216, 17, '#cfeaff', 700, 'center');
  // rarity chip
  const label = RARITY[f.sp.rarity].label;
  ctx.font = '800 14px ' + FONT;
  const cw = ctx.measureText(label).width + 34;
  rr(x + w / 2 - cw / 2, y + 234, cw, 30, 15);
  ctx.fillStyle = RARITY[f.sp.rarity].color; ctx.fill();
  text(label, x + w / 2, y + 250, 14, '#06202b', 900, 'center');
  text(f.kg.toFixed(2) + ' kg', x + 84, y + 292, 20, '#dff3ff', 900, 'center');
  text('● ' + f.value, x + w - 84, y + 292, 20, '#ffe98a', 900, 'center');
  if (f.isBest) text('★ NEW BEST 最重纪录', x + w / 2, y + h + 24, 15, '#ffe98a', 900, 'center');
}
function drawToastPause() {
  if (S.toastT > 0 && S.toast) {
    ctx.font = '700 16px ' + FONT;
    const w = ctx.measureText(S.toast).width + 48;
    pill(640 - w / 2, 86, w, 42, 'rgba(6,46,40,0.88)');
    text(S.toast, 640, 108, 16, '#d9fff2', 700, 'center');
  }
  if (S.paused) {
    ctx.fillStyle = 'rgba(2,8,18,0.55)'; ctx.fillRect(0, 0, W, H);
    text('PAUSED 暂停', 640, 380, 52, '#f4fbff', 900, 'center');
    text('Press P to resume · R to restart', 640, 428, 18, '#9fc6e4', 700, 'center');
  }
}
function drawVignette() {
  const v = ctx.createRadialGradient(W / 2, H * 0.44, H * 0.42, W / 2, H * 0.52, H * 0.98);
  v.addColorStop(0, 'rgba(1,6,16,0)');
  v.addColorStop(1, 'rgba(1,6,16,0.42)');
  ctx.fillStyle = v; ctx.fillRect(0, 0, W, H);
}
function draw() {
  S.buttons = [];
  drawSky();
  drawMountains();
  drawLake();
  drawShore();
  ambientShadows();
  drawRipplesParticles();
  drawDock();
  drawAngler();
  drawLineAndFish();
  drawVignette();
  drawHUD();
  drawLogPanel();
  drawShopPanel();
  drawCatchCard();
  drawPrompt();
  drawTension();
  drawToastPause();
}

/* ---------------- screenshot staging (?shot=cast|hook|leap|log) ----------------
   Deterministic staged scenes rendered by the real game code, no overlay. */
function seedLog(entries) {
  S.log = entries.map(e => {
    const sp = SPECIES.find(s => s.id === e[0]);
    return { name: sp.name, zh: sp.zh, rarity: sp.rarity, kg: e[1], value: e[2], sold: !!e[3] };
  });
  S.catches = S.log.length;
  S.bestKg = Math.max.apply(null, S.log.map(e => e.kg));
}
function stageShot() {
  if (!SHOT) return;
  S.started = true; S.help = false;
  overlay.classList.add('hidden');
  overlay.style.display = 'none'; // staged shots: no fade transition in frame
  S.t = 12.4; S.elapsed = 754;
  if (SHOT === 'cast') {
    S.phase = 'casting'; S.power = 74; S.castT = 0.58;
    S.castFrom = { x: 492, y: 382 };
    S.target = { x: 977, y: 582 };
    const t = S.castT, peakY = Math.min(S.castFrom.y, S.target.y) - 242;
    S.bobber.x = lerp(S.castFrom.x, S.target.x, t);
    S.bobber.y = (1 - t) * (1 - t) * S.castFrom.y + 2 * (1 - t) * t * peakY + t * t * S.target.y;
    S.catches = 3; S.coins = 86;
    seedLog([['bluegill', 0.62, 18, true], ['perch', 1.24, 74, true], ['dace', 0.41, 13, false]]);
    S.coins = 86;
    spawnRipple(S.target.x, S.target.y, 96, 0.75);
    spawnRipple(S.target.x, S.target.y, 60, 0.85);
    spawnRipple(S.target.x, S.target.y, 34, 0.9);
    toast('', 0);
  } else if (SHOT === 'hook') {
    S.phase = 'reeling'; S.holding = true;
    S.target = { x: 968, y: 580 };
    S.bobber = { x: 812, y: 548 };
    const sp = SPECIES.find(s => s.id === 'sturgeon');
    S.fish = { sp, kg: 4.36, value: 438, x: 848, y: 566, angle: 0.18 };
    S.tension = 57; S.zoneC = 55; S.progress = 46;
    seedLog([['bluegill', 0.62, 18, true], ['rubykoi', 1.87, 129, true],
      ['catfish', 2.41, 56, false], ['perch', 1.05, 63, false]]);
    S.coins = 147;
  } else if (SHOT === 'leap') {
    S.phase = 'caught'; S.cardT = 2;
    S.target = { x: 900, y: 570 }; S.bobber = { x: 900, y: 570 };
    const sp = SPECIES.find(s => s.id === 'moonkoi');
    S.fish = { sp, kg: 5.82, value: 1186, x: 772, y: 322, angle: -0.42, isBest: true };
    seedLog([['bluegill', 0.62, 18, true], ['perch', 1.24, 74, true],
      ['rubykoi', 1.87, 129, true], ['catfish', 2.41, 56, true],
      ['goldcarp', 2.96, 318, false], ['dace', 0.41, 13, false],
      ['moonkoi', 5.82, 1186, false]]);
    S.coins = 277;
    spawnRipple(772, 566, 150, 0.9);
    spawnRipple(772, 566, 96, 0.95);
    spawnRipple(772, 566, 52, 1);
  } else if (SHOT === 'log') {
    S.phase = 'waiting';
    S.target = { x: 660, y: 560 }; S.bobber = { x: 660, y: 560 };
    seedLog([['bluegill', 0.62, 18, true], ['dace', 0.41, 13, true],
      ['perch', 1.24, 74, false], ['catfish', 2.41, 56, false],
      ['rubykoi', 1.87, 129, false], ['goldcarp', 2.96, 318, false]]);
    S.coins = 214; S.bait = 1; S.rod = 1;
    S.showLog = true; S.showShop = true;
    spawnRipple(660, 560, 72, 0.6);
    spawnRipple(660, 560, 42, 0.7);
  }
}

/* ---------------- main loop ---------------- */
let lastTs = 0;
function frame(ts) {
  const dt = Math.min(0.05, lastTs ? (ts - lastTs) / 1000 : 0.016);
  lastTs = ts;
  update(dt);
  draw();
  requestAnimationFrame(frame);
}
stageShot();
requestAnimationFrame(frame);

/* ---------------- test / automation surface ---------------- */
window.__game = {
  state: S,
  species: SPECIES, baits: BAITS, rods: RODS,
  start: startGame,
  press, release,
  cast: power => { if (S.phase === 'idle' || S.phase === 'charging') cast(power == null ? 70 : power); },
  forceBite: () => { if (S.phase === 'waiting') triggerBite(); },
  hook,
  setReel: on => { S.holding = !!on; },
  dismiss: () => { if (S.phase === 'caught') { S.phase = 'idle'; S.fish = null; } },
  sellAll, buyBait, buyRod, restart,
  toggleLog: () => { S.showLog = !S.showLog; },
  toggleShop: () => { S.showShop = !S.showShop; },
  step: dt => { update(dt == null ? 1 / 60 : dt); draw(); },
  snapshot: () => ({
    phase: S.phase, catches: S.catches, coins: S.coins,
    unsold: unsoldValue(), tension: Math.round(S.tension),
    progress: Math.round(S.progress), bait: S.bait, rod: S.rod,
    logLength: S.log.length, goalDone: S.goalDone,
    fish: S.fish ? S.fish.sp.name : null,
  }),
};
