import * as THREE from 'three';
import * as CANNON from 'cannon-es';
import { Die } from './dice';
import type { Physics } from './physics';
import type { TrayBounds } from './scene';

export const MIN_DICE = 1;
export const MAX_DICE = 5;

const FLAT_THRESHOLD = 0.9; // cos ~25°
const MIN_ROLL_TIME = 0.4; // detik, sebelum cek berhenti
const MAX_ROLL_TIME = 6; // detik, setelah itu hasil dipaksa
const MAX_NUDGES = 4;

const rand = (a: number, b: number) => a + Math.random() * (b - a);

type State = 'idle' | 'rolling';

export class Roller {
  readonly dice: Die[] = [];
  private state: State = 'idle';
  private elapsed = 0;
  private nudges = 0;
  private bounds!: TrayBounds;

  onResult: (values: number[], held: boolean[]) => void = () => {};
  /** Tumbukan saat mengocok. `speed` = kecepatan benturan (m/s). */
  onImpact: (speed: number, withDie: boolean) => void = () => {};

  constructor(
    private physics: Physics,
    private scene: THREE.Scene,
  ) {}

  get rolling() {
    return this.state === 'rolling';
  }

  setBounds(b: TrayBounds) {
    this.bounds = b;
    // Jaga dadu yang diam tetap di dalam nampan setelah layar berubah ukuran,
    // tanpa memindahkan dadu yang masih muat.
    if (this.state !== 'idle') return;
    const m = 0.6;
    for (const d of this.dice) {
      const p = d.body.position;
      p.x = Math.max(-b.halfWidth + m, Math.min(b.halfWidth - m, p.x));
      p.z = Math.max(b.zFar + m, Math.min(b.zNear - m, p.z));
      d.sync();
    }
  }

  setCount(n: number) {
    n = Math.max(MIN_DICE, Math.min(MAX_DICE, n));
    while (this.dice.length < n) {
      const d = new Die(this.physics.diceMat);
      d.body.addEventListener('collide', (e: { body: CANNON.Body; contact: CANNON.ContactEquation }) => {
        if (this.state !== 'rolling') return;
        // Tabrakan dadu-dadu terpicu di kedua body; cukup dilaporkan sekali.
        if (e.body.mass > 0 && e.body.id < d.body.id) return;
        const speed = Math.abs(e.contact.getImpactVelocityAlongNormal());
        this.onImpact(speed, e.body.mass > 0);
      });
      this.dice.push(d);
      this.physics.world.addBody(d.body);
      this.scene.add(d.mesh, d.marker);
    }
    while (this.dice.length > n) {
      const d = this.dice.pop()!;
      d.dispose();
      this.physics.world.removeBody(d.body);
      this.scene.remove(d.mesh, d.marker);
    }
    for (const d of this.dice) d.held = false;
    this.state = 'idle';
    this.arrange();
  }

  /** Susun dadu rapi di tengah nampan (sisi atas acak). */
  private arrange() {
    const b = this.bounds;
    const gap = 1.5;
    const cols = Math.max(1, Math.min(this.dice.length, Math.floor((b.halfWidth * 2) / gap)));
    const rows = Math.ceil(this.dice.length / cols);
    const zMid = (b.zFar + b.zNear) / 2;

    this.dice.forEach((d, i) => {
      const r = Math.floor(i / cols);
      const inRow = Math.min(cols, this.dice.length - r * cols);
      const c = i % cols;
      d.body.position.set((c - (inRow - 1) / 2) * gap, 0.5, zMid + (r - (rows - 1) / 2) * gap);
      const q = () => (Math.floor(Math.random() * 4) * Math.PI) / 2;
      d.body.quaternion.setFromEuler(q(), q(), q());
      d.body.velocity.setZero();
      d.body.angularVelocity.setZero();
      d.body.sleep();
      d.sync();
    });
  }

  get held() {
    return this.dice.map((d) => d.held);
  }

  values() {
    return this.dice.map((d) => d.topFace().value);
  }

  /** Tahan / lepas dadu ke-i. Hanya saat dadu diam. */
  toggleHold(i: number): boolean {
    const d = this.dice[i];
    if (!d || this.state === 'rolling') return false;
    d.held = !d.held;
    d.sync();
    return true;
  }

  /**
   * Lempar semua dadu yang tidak ditahan. Mengembalikan false jika semua ditahan.
   * @param dirX,dirZ arah lemparan di bidang nampan (default: menjauh dari pemain, −Z)
   * @param strength pengali kekuatan (0.5–1.5); swipe cepat = lebih kuat
   */
  roll(dirX = 0, dirZ = -1, strength = 1): boolean {
    const free = this.dice.filter((d) => !d.held);
    if (this.state === 'rolling' || free.length === 0) return false;
    const b = this.bounds;
    const n = free.length;
    const margin = 0.8;

    const len = Math.hypot(dirX, dirZ) || 1;
    const dx = dirX / len;
    const dz = dirZ / len;
    const px = -dz; // tegak lurus arah lempar, untuk menyebar dadu
    const pz = dx;

    const cx = 0;
    const cz = (b.zFar + b.zNear) / 2;
    const hw = b.halfWidth;
    const hd = (b.zNear - b.zFar) / 2;
    const reach = (ux: number, uz: number) =>
      Math.min(ux ? hw / Math.abs(ux) : Infinity, uz ? hd / Math.abs(uz) : Infinity);

    // Mulai dari sisi nampan yang berlawanan dengan arah lempar.
    const back = reach(dx, dz) - margin;
    const side = Math.min(reach(px, pz) - margin, n * 0.6);
    const speed = back * 2 * rand(0.7, 1.1) * strength;
    const clampX = (x: number) => Math.max(-hw + 0.6, Math.min(hw - 0.6, x));
    const clampZ = (z: number) => Math.max(b.zFar + 0.6, Math.min(b.zNear - 0.6, z));

    free.forEach((d, i) => {
      const t = n === 1 ? 0 : (i / (n - 1)) * 2 - 1;
      const off = t * side + rand(-0.2, 0.2);
      const stagger = (i % 2) * 0.4;
      const x = clampX(cx - dx * (back - stagger) + px * off);
      const z = clampZ(cz - dz * (back - stagger) + pz * off);
      const y = 2 + (i % 2) * 1.4 + rand(0, 0.5); // di atas dadu yang ditahan
      d.body.position.set(x, y, z);
      d.body.quaternion.setFromEuler(rand(0, Math.PI * 2), rand(0, Math.PI * 2), rand(0, Math.PI * 2));
      const wobble = rand(-3, 3);
      d.body.velocity.set(dx * speed + px * wobble, rand(2, 5), dz * speed + pz * wobble);
      d.body.angularVelocity.set(rand(-20, 20), rand(-20, 20), rand(-20, 20));
      d.body.wakeUp();
    });

    this.state = 'rolling';
    this.elapsed = 0;
    this.nudges = 0;
    return true;
  }

  /** Dipanggil tiap frame. Mengembalikan true jika ada yang bergerak (perlu render). */
  update(dt: number): boolean {
    if (this.state !== 'rolling') return false;

    this.physics.step(dt);
    this.elapsed += dt;
    for (const d of this.dice) d.sync();

    if (this.elapsed < MIN_ROLL_TIME) return true;

    const free = this.dice.filter((d) => !d.held);
    const allAsleep = free.every((d) => d.body.sleepState === CANNON.Body.SLEEPING);
    const timedOut = this.elapsed > MAX_ROLL_TIME;
    if (!allAsleep && !timedOut) return true;

    const faces = this.dice.map((d) => d.topFace());
    const cocked = this.dice.filter((d, i) => !d.held && faces[i].flatness < FLAT_THRESHOLD);

    if (cocked.length && this.nudges < MAX_NUDGES && !timedOut) {
      this.nudges++;
      for (const d of cocked) {
        d.body.velocity.set(rand(-1.5, 1.5), rand(4, 6), rand(-1.5, 1.5));
        d.body.angularVelocity.set(rand(-6, 6), rand(-6, 6), rand(-6, 6));
        d.body.wakeUp();
      }
      return true;
    }

    this.state = 'idle';
    for (const d of free) {
      d.body.velocity.setZero();
      d.body.angularVelocity.setZero();
      d.body.sleep();
    }
    this.onResult(faces.map((f) => f.value), this.held);
    return true;
  }
}
