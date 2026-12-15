import './style.css';
import { Capacitor } from '@capacitor/core';
import { App } from '@capacitor/app';
import { Stage } from './scene';
import { Physics } from './physics';
import { MAX_DICE, MIN_DICE, Roller } from './roller';
import { setDiceTheme } from './dice';
import { closeSheet, Hud, openHistory, openSettings, sheetOpen } from './ui';
import { Sfx } from './audio';
import { onShake, onSwipe, type Throw } from './input';
import { impactHaptic, resultHaptic, setHaptics, throwHaptic } from './haptics';
import { clearHistory, recordRoll, save, store, type Settings } from './storage';

const settings = store.settings;
const canvas = document.getElementById('scene') as HTMLCanvasElement;
const stage = new Stage(canvas);
const physics = new Physics();
const roller = new Roller(physics, stage.scene);
const sfx = new Sfx();

let dirty = true;

/* ---------- Pengaturan ---------- */

function apply<K extends keyof Settings>(key: K) {
  switch (key) {
    case 'dice': setDiceTheme(settings.dice); break;
    case 'tray': stage.setTrayTheme(settings.tray); break;
    case 'sound': sfx.enabled = settings.sound; break;
    case 'haptics': setHaptics(settings.haptics); break;
    case 'bigNumbers': document.body.classList.toggle('big', settings.bigNumbers); break;
    case 'lowQuality': stage.setLowQuality(settings.lowQuality); resize(); break;
  }
  dirty = true;
  kick();
}

function set<K extends keyof Settings>(key: K, value: Settings[K]) {
  settings[key] = value;
  save();
  apply(key);
}

/* ---------- Aksi ---------- */

function roll(t?: Throw) {
  if (roller.rolling || sheetOpen()) return;
  sfx.unlock();
  if (!roller.roll(t?.dirX, t?.dirZ, t?.strength)) {
    hud.showHint('Semua dadu ditahan. Ketuk dadu untuk melepas.');
    return;
  }
  throwHaptic();
  hud.setRolling(true);
  kick();
}

function toggleHold(i: number) {
  if (!roller.toggleHold(i)) return;
  hud.showResult(roller.values(), roller.held, false);
  dirty = true;
  kick();
}

const hud = new Hud({
  onRoll: () => roll(),
  onCount: (delta) => {
    if (roller.rolling) return;
    const n = Math.max(MIN_DICE, Math.min(MAX_DICE, settings.count + delta));
    if (n === settings.count) return;
    set('count', n);
    roller.setCount(n);
    hud.setCount(n);
    hud.showHint();
  },
  onToggleHold: toggleHold,
  onOpenSettings: () => openSettings(settings, set),
  onOpenHistory: () => openHistory(store.history, store.stats, clearHistory),
});

roller.onResult = (values, held) => {
  recordRoll(values, held);
  hud.setRolling(false);
  hud.showResult(values, held);
  resultHaptic();
};

roller.onImpact = (speed, withDie) => {
  sfx.impact(speed, withDie);
  impactHaptic(speed);
};

onSwipe(canvas, roll, (x, y) => {
  const r = canvas.getBoundingClientRect();
  const hit = stage.pick(x - r.left, y - r.top, roller.dice.map((d) => d.mesh));
  const i = roller.dice.findIndex((d) => d.mesh === hit);
  if (i >= 0) toggleHold(i);
});
onShake((t) => settings.shake && roll(t));
// Audio baru boleh dibuat setelah interaksi pertama pengguna.
window.addEventListener('pointerdown', () => sfx.unlock(), { once: true });

// Tombol Back Android: tutup panel dulu, baru keluar aplikasi.
if (Capacitor.isNativePlatform()) {
  void App.addListener('backButton', () => {
    if (sheetOpen()) closeSheet();
    else void App.exitApp();
  });
}

/* ---------- Layout & render ---------- */

const landscape = window.matchMedia('(orientation: landscape)');

function resize() {
  const insets = landscape.matches
    ? { bottom: 0, right: hud.el.offsetWidth }
    : { bottom: hud.el.offsetHeight, right: 0 };
  // Kanvas bisa lebih kecil dari jendela (safe-area status bar / notch).
  const bounds = stage.resize(canvas.clientWidth, canvas.clientHeight, insets);
  physics.setBounds(bounds);
  roller.setBounds(bounds);
  dirty = true;
  kick();
}

// Render loop hanya berjalan saat ada yang berubah (hemat baterai).
let running = false;
let last = 0;

function frame(now: number) {
  const dt = Math.min((now - last) / 1000, 0.1);
  last = now;
  const moving = roller.update(dt);
  if (moving || dirty) {
    stage.render();
    dirty = false;
  }
  if (roller.rolling || dirty) {
    requestAnimationFrame(frame);
  } else {
    running = false;
  }
}

function kick() {
  if (running) return;
  running = true;
  last = performance.now();
  requestAnimationFrame(frame);
}

/* ---------- Mulai ---------- */

(['dice', 'tray', 'sound', 'haptics', 'bigNumbers', 'lowQuality'] as const).forEach(apply);
resize(); // batas nampan harus ada sebelum dadu dibuat
roller.setCount(settings.count);
hud.setCount(settings.count);
window.addEventListener('resize', resize);
// Tinggi panel berubah saat mode angka besar / hasil muncul → hitung ulang nampan.
new ResizeObserver(resize).observe(hud.el);

if (import.meta.env.DEV) Object.assign(window, { __dm: { stage, physics, roller, sfx, store } });
