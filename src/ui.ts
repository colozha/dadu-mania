import { MAX_DICE, MIN_DICE } from './roller';
import { DICE_THEMES } from './dice';
import { TRAY_THEMES } from './scene';
import type { DiceTheme, HistoryEntry, Settings, Stats, TrayTheme } from './storage';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

/** Pembuat elemen kecil: h('div', { className: 'x' }, child1, 'teks'). */
function h<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  props: Partial<HTMLElementTagNameMap[K]> & Record<string, unknown> = {},
  ...children: (Node | string)[]
): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  Object.assign(el, props);
  el.append(...children);
  return el;
}

const sum = (v: number[]) => v.reduce((a, b) => a + b, 0);

const HINT = 'Tekan KOCOK, usap layar, atau goyang HP';

export class Hud {
  readonly el = $('hud');
  private result = $('result');
  private label = $('count-label');
  private minus = $<HTMLButtonElement>('minus');
  private plus = $<HTMLButtonElement>('plus');
  private rollBtn = $<HTMLButtonElement>('roll');
  private count = 1;

  constructor(
    private handlers: {
      onRoll: () => void;
      onCount: (delta: number) => void;
      onToggleHold: (i: number) => void;
      onOpenSettings: () => void;
      onOpenHistory: () => void;
    },
  ) {
    this.rollBtn.addEventListener('click', handlers.onRoll);
    this.minus.addEventListener('click', () => handlers.onCount(-1));
    this.plus.addEventListener('click', () => handlers.onCount(1));
    $('open-settings').addEventListener('click', handlers.onOpenSettings);
    $('open-history').addEventListener('click', handlers.onOpenHistory);
    this.showHint();
  }

  setCount(n: number) {
    this.count = n;
    this.label.textContent = `${n} dadu`;
    this.setRolling(false);
  }

  setRolling(rolling: boolean) {
    this.rollBtn.disabled = rolling;
    this.minus.disabled = rolling || this.count <= MIN_DICE;
    this.plus.disabled = rolling || this.count >= MAX_DICE;
    if (rolling) this.showHint('Mengocok…');
  }

  showHint(text = HINT) {
    this.result.replaceChildren(h('span', { className: 'hint' }, text));
  }

  /** Tampilkan hasil; chip bisa diketuk untuk menahan dadu. */
  showResult(values: number[], held: boolean[], animate = true) {
    const pop = animate ? ' pop' : '';
    this.result.replaceChildren(
      ...values.map((v, i) => {
        const chip = h(
          'button',
          {
            className: `chip${held[i] ? ' held' : ''}${pop}`,
            ariaLabel: `Dadu ${i + 1}: ${v}${held[i] ? ', ditahan' : ''}`,
            ariaPressed: String(held[i]),
          },
          String(v),
        );
        chip.style.animationDelay = `${i * 60}ms`;
        chip.addEventListener('click', () => this.handlers.onToggleHold(i));
        return chip;
      }),
    );
    if (values.length > 1) {
      const total = h('span', { className: `total${pop}` }, `= ${sum(values)}`);
      total.style.animationDelay = `${values.length * 60}ms`;
      this.result.append(total);
    }
  }
}

/* ---------------- Sheet ---------------- */

const sheet = $('sheet');
const sheetTitle = $('sheet-title');
const sheetBody = $('sheet-body');

function openSheet(title: string, ...content: Node[]) {
  sheetTitle.textContent = title;
  sheetBody.replaceChildren(...content);
  sheet.hidden = false;
}

export function closeSheet() {
  if (sheet.hidden) return;
  sheet.hidden = true;
}

export const sheetOpen = () => !sheet.hidden;

$('sheet-close').addEventListener('click', closeSheet);
sheet.addEventListener('click', (e) => e.target === sheet && closeSheet());
document.addEventListener('keydown', (e) => e.key === 'Escape' && closeSheet());

/* ---------------- Pengaturan ---------------- */

const DICE_LABELS: Record<DiceTheme, string> = { putih: 'Putih', merah: 'Merah', hitam: 'Hitam', kaca: 'Kaca' };

function swatches<T extends string>(
  options: Record<T, { swatch: string; label: string }>,
  current: T,
  pick: (v: T) => void,
) {
  const wrap = h('div', { className: 'swatches' });
  const render = (sel: T) =>
    wrap.replaceChildren(
      ...(Object.keys(options) as T[]).map((key) => {
        const b = h('button', { className: 'swatch', ariaPressed: String(key === sel) }, h('i'), options[key].label);
        (b.firstChild as HTMLElement).style.background = options[key].swatch;
        b.addEventListener('click', () => {
          pick(key);
          render(key);
        });
        return b;
      }),
    );
  render(current);
  return wrap;
}

function toggle(label: string, note: string, checked: boolean, change: (on: boolean) => void) {
  const input = h('input', { type: 'checkbox', checked });
  input.addEventListener('change', () => change(input.checked));
  const text = h('span', {}, label);
  if (note) text.append(h('small', {}, note));
  return h('label', { className: 'toggle' }, text, input);
}

export function openSettings(s: Settings, set: <K extends keyof Settings>(key: K, value: Settings[K]) => void) {
  const diceOpts = Object.fromEntries(
    (Object.keys(DICE_THEMES) as DiceTheme[]).map((k) => [k, { swatch: DICE_THEMES[k].swatch, label: DICE_LABELS[k] }]),
  ) as Record<DiceTheme, { swatch: string; label: string }>;
  const trayOpts = Object.fromEntries(
    (Object.keys(TRAY_THEMES) as TrayTheme[]).map((k) => [
      k,
      { swatch: k === 'kayu' ? 'repeating-linear-gradient(0deg,#8a5a33 0 6px,#7a4e2c 6px 8px)' : TRAY_THEMES[k].color, label: TRAY_THEMES[k].label },
    ]),
  ) as Record<TrayTheme, { swatch: string; label: string }>;

  openSheet(
    'Pengaturan',
    h('h3', {}, 'Warna dadu'),
    swatches(diceOpts, s.dice, (v) => set('dice', v)),
    h('h3', {}, 'Alas nampan'),
    swatches(trayOpts, s.tray, (v) => set('tray', v)),
    h('h3', {}, 'Lainnya'),
    toggle('Suara', '', s.sound, (v) => set('sound', v)),
    toggle('Getar', '', s.haptics, (v) => set('haptics', v)),
    toggle('Goyang HP untuk mengocok', '', s.shake, (v) => set('shake', v)),
    toggle('Angka besar', 'Hasil mudah dibaca dari jauh', s.bigNumbers, (v) => set('bigNumbers', v)),
    toggle('Mode hemat', 'Tanpa bayangan, untuk HP kelas bawah', s.lowQuality, (v) => set('lowQuality', v)),
  );
}

/* ---------------- Riwayat & statistik ---------------- */

function statsView(stats: Stats) {
  const dice = sum(stats.faces);
  if (!dice) return h('p', { className: 'empty' }, 'Belum ada data. Kocok dulu!');

  const max = Math.max(...stats.faces);
  const expected = 100 / 6;
  // Skala batang: yang terbanyak = 100%, tapi tidak lebih kecil dari ~1/4 agar garis acuan tetap kelihatan.
  const scale = Math.max(max / dice, 0.25);
  const bars = stats.faces.map((n, i) => {
    const pct = (n / dice) * 100;
    const track = h('div', { className: 'bar-track' }, h('div', { className: 'bar-fill' }));
    track.style.setProperty('--expected', `${expected / scale}%`);
    (track.firstChild as HTMLElement).style.width = `${pct / scale}%`;
    return h('div', { className: 'bar' }, h('b', {}, String(i + 1)), track, h('span', {}, `${n} · ${pct.toFixed(1)}%`));
  });

  return h(
    'div',
    {},
    h('p', { className: 'stat-summary' }, `${stats.rolls} kocokan · ${dice} dadu dikocok`),
    h('div', { className: 'bars' }, ...bars),
    h('p', { className: 'legend' }, h('i'), 'garis kuning = 16,7% (dadu adil)'),
  );
}

function historyView(history: HistoryEntry[]) {
  if (!history.length) return h('p', { className: 'empty' }, 'Belum ada kocokan.');
  const fmt = new Intl.DateTimeFormat('id-ID', { hour: '2-digit', minute: '2-digit' });
  return h(
    'ul',
    { className: 'history' },
    ...history.map((e) =>
      h(
        'li',
        {},
        ...e.values.map((v, i) => h('span', { className: `chip${e.held[i] ? ' held' : ''}` }, String(v))),
        ...(e.values.length > 1 ? [h('span', { className: 'total' }, `= ${sum(e.values)}`)] : []),
        h('time', { dateTime: new Date(e.at).toISOString() }, fmt.format(e.at)),
      ),
    ),
  );
}

export function openHistory(history: HistoryEntry[], stats: Stats, clear: () => void) {
  const reset = h('button', { className: 'danger' }, 'Hapus riwayat & statistik');
  reset.addEventListener('click', () => {
    if (!confirm('Hapus semua riwayat dan statistik?')) return;
    clear();
    openHistory([], { rolls: 0, faces: [0, 0, 0, 0, 0, 0] }, clear);
  });
  openSheet(
    'Riwayat & Statistik',
    h('h3', {}, 'Statistik'),
    statsView(stats),
    h('h3', {}, `${history.length ? history.length + ' ' : ''}Kocokan terakhir`),
    historyView(history),
    ...(history.length ? [reset] : []),
  );
}
