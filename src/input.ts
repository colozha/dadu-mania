/** Arah lempar di bidang nampan (x = kanan layar, z = bawah layar) dan kekuatannya. */
export interface Throw {
  dirX: number;
  dirZ: number;
  strength: number;
}

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

/**
 * Swipe di area nampan untuk melempar searah usapan; ketukan diteruskan ke `onTap`.
 * Kamera menghadap −Z dari atas, jadi arah layar langsung dipetakan ke (x, z).
 */
export function onSwipe(el: HTMLElement, cb: (t: Throw) => void, onTap?: (x: number, y: number) => void) {
  let start: { x: number; y: number; t: number; id: number } | null = null;

  el.addEventListener('pointerdown', (e) => {
    start = { x: e.clientX, y: e.clientY, t: performance.now(), id: e.pointerId };
  });

  el.addEventListener('pointerup', (e) => {
    if (!start || e.pointerId !== start.id) return;
    const dx = e.clientX - start.x;
    const dy = e.clientY - start.y;
    const ms = performance.now() - start.t;
    start = null;

    const dist = Math.hypot(dx, dy);
    if (dist < 10 && ms < 400) return onTap?.(e.clientX, e.clientY);
    if (dist < 40 || ms > 700) return; // geseran pendek / lambat, bukan lemparan
    const pxPerMs = dist / Math.max(ms, 1);
    cb({ dirX: dx, dirZ: dy, strength: clamp(0.5 + pxPerMs * 0.35, 0.6, 1.4) });
  });

  el.addEventListener('pointercancel', () => (start = null));
}

/**
 * Goyang HP untuk mengocok. `devicemotion` hanya aktif di konteks aman
 * (https / localhost / WebView Capacitor).
 */
export function onShake(cb: (t: Throw) => void) {
  const THRESHOLD = 14; // m/s², tanpa gravitasi
  const COOLDOWN = 1200;
  let hits = 0;
  let firstHit = 0;
  let lastFire = 0;

  window.addEventListener('devicemotion', (e) => {
    let mag: number;
    if (e.acceleration?.x != null) {
      const a = e.acceleration;
      mag = Math.hypot(a.x ?? 0, a.y ?? 0, a.z ?? 0);
    } else {
      const g = e.accelerationIncludingGravity;
      if (!g) return;
      mag = Math.abs(Math.hypot(g.x ?? 0, g.y ?? 0, g.z ?? 0) - 9.81);
    }

    const now = performance.now();
    if (mag < THRESHOLD || now - lastFire < COOLDOWN) return;
    if (now - firstHit > 400) {
      hits = 0;
      firstHit = now;
    }
    // Butuh dua lonjakan dalam waktu singkat agar tidak terpicu saat HP diletakkan.
    if (++hits < 2) return;

    hits = 0;
    lastFire = now;
    const angle = Math.random() * Math.PI * 2;
    cb({ dirX: Math.cos(angle), dirZ: Math.sin(angle), strength: clamp(mag / 20, 0.8, 1.4) });
  });
}
