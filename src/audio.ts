/**
 * Suara benturan disintesis dengan Web Audio (tanpa file audio):
 * - dadu ↔ dadu: "klik" tajam (noise band-pass frekuensi tinggi)
 * - dadu ↔ nampan: "tuk" redam di atas kain (noise low-pass + nada rendah)
 */
export class Sfx {
  private ctx: AudioContext | null = null;
  private noise: AudioBuffer | null = null;
  private lastAt = 0;
  enabled = true;

  /** Browser hanya mengizinkan audio setelah interaksi pengguna. */
  unlock() {
    if (!this.ctx) {
      this.ctx = new AudioContext();
      const len = Math.floor(this.ctx.sampleRate * 0.15);
      this.noise = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = this.noise.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume();
  }

  impact(speed: number, withDie: boolean) {
    const ctx = this.ctx;
    if (!this.enabled || !ctx || !this.noise || speed < 0.8) return;
    // Batasi kepadatan suara agar tidak pecah saat banyak benturan sekaligus.
    const now = ctx.currentTime;
    if (now - this.lastAt < 0.025) return;
    this.lastAt = now;

    const vol = Math.min(1, (speed / 12) ** 1.3) * (withDie ? 0.7 : 0.9);
    const out = ctx.createGain();
    out.connect(ctx.destination);

    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    src.playbackRate.value = 0.9 + Math.random() * 0.2;
    const filter = ctx.createBiquadFilter();
    src.connect(filter).connect(out);

    if (withDie) {
      filter.type = 'bandpass';
      filter.frequency.value = 2800 + Math.random() * 1200;
      filter.Q.value = 2;
      out.gain.setValueAtTime(vol, now);
      out.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
      src.start(now);
      src.stop(now + 0.06);
    } else {
      filter.type = 'lowpass';
      filter.frequency.value = 700 + speed * 40;
      out.gain.setValueAtTime(vol, now);
      out.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
      src.start(now);
      src.stop(now + 0.1);

      const body = ctx.createOscillator();
      const bodyGain = ctx.createGain();
      body.frequency.setValueAtTime(140, now);
      body.frequency.exponentialRampToValueAtTime(70, now + 0.08);
      bodyGain.gain.setValueAtTime(vol * 0.5, now);
      bodyGain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
      body.connect(bodyGain).connect(ctx.destination);
      body.start(now);
      body.stop(now + 0.09);
    }
  }
}
