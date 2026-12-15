/**
 * Penyimpanan lokal (localStorage). Di WebView Capacitor data ini tetap
 * tersimpan antar sesi aplikasi.
 */
export type DiceTheme = 'putih' | 'merah' | 'hitam' | 'kaca';
export type TrayTheme = 'hijau' | 'biru' | 'kayu';

export interface Settings {
  count: number;
  dice: DiceTheme;
  tray: TrayTheme;
  sound: boolean;
  haptics: boolean;
  shake: boolean;
  bigNumbers: boolean;
  lowQuality: boolean;
}

export interface HistoryEntry {
  values: number[];
  held: boolean[];
  at: number; // epoch ms
}

export interface Stats {
  rolls: number;
  faces: number[]; // indeks 0..5 = jumlah kemunculan angka 1..6
}

const KEY = 'dadu-mania:v1';
export const HISTORY_LIMIT = 20;

interface Saved {
  settings: Settings;
  history: HistoryEntry[];
  stats: Stats;
}

const defaults = (): Saved => ({
  settings: {
    count: 2,
    dice: 'putih',
    tray: 'hijau',
    sound: true,
    haptics: true,
    shake: true,
    bigNumbers: false,
    lowQuality: false,
  },
  history: [],
  stats: { rolls: 0, faces: [0, 0, 0, 0, 0, 0] },
});

function load(): Saved {
  const base = defaults();
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return base;
    const data = JSON.parse(raw) as Partial<Saved>;
    return {
      settings: { ...base.settings, ...data.settings },
      history: Array.isArray(data.history) ? data.history.slice(0, HISTORY_LIMIT) : base.history,
      stats: data.stats?.faces?.length === 6 ? data.stats : base.stats,
    };
  } catch {
    return base; // data rusak → mulai dari awal
  }
}

export const store = load();

export function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify(store));
  } catch {
    /* penyimpanan penuh / diblokir: abaikan, aplikasi tetap jalan */
  }
}

export function recordRoll(values: number[], held: boolean[]) {
  store.history.unshift({ values, held, at: Date.now() });
  store.history.length = Math.min(store.history.length, HISTORY_LIMIT);
  // Statistik hanya menghitung dadu yang benar-benar dikocok.
  store.stats.rolls++;
  values.forEach((v, i) => {
    if (!held[i]) store.stats.faces[v - 1]++;
  });
  save();
}

export function clearHistory() {
  const fresh = defaults();
  store.history = fresh.history;
  store.stats = fresh.stats;
  save();
}
