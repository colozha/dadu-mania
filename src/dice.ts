import * as THREE from 'three';
import * as CANNON from 'cannon-es';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { DiceTheme } from './storage';

export const DIE_SIZE = 1;

/**
 * Nilai tiap sisi, mengikuti urutan material box three.js: +X, −X, +Y, −Y, +Z, −Z.
 * Sisi berseberangan berjumlah 7.
 */
export const FACE_VALUES = [1, 6, 2, 5, 3, 4] as const;

const FACE_NORMALS = [
  new CANNON.Vec3(1, 0, 0),
  new CANNON.Vec3(-1, 0, 0),
  new CANNON.Vec3(0, 1, 0),
  new CANNON.Vec3(0, -1, 0),
  new CANNON.Vec3(0, 0, 1),
  new CANNON.Vec3(0, 0, -1),
];

// Posisi pip pada grid 3x3 (0..2).
const PIPS: Record<number, [number, number][]> = {
  1: [[1, 1]],
  2: [[0, 0], [2, 2]],
  3: [[0, 0], [1, 1], [2, 2]],
  4: [[0, 0], [2, 0], [0, 2], [2, 2]],
  5: [[0, 0], [2, 0], [1, 1], [0, 2], [2, 2]],
  6: [[0, 0], [2, 0], [0, 1], [2, 1], [0, 2], [2, 2]],
};

interface Palette {
  body: string;
  pip: string;
  one: string; // warna pip angka 1
  glass?: boolean;
  swatch: string; // warna contoh di pengaturan
}

export const DICE_THEMES: Record<DiceTheme, Palette> = {
  putih: { body: '#fbfaf5', pip: '#1a1a1a', one: '#c8211b', swatch: '#fbfaf5' },
  merah: { body: '#c62828', pip: '#ffffff', one: '#ffffff', swatch: '#c62828' },
  hitam: { body: '#1f1f22', pip: '#f4f1e8', one: '#e0453a', swatch: '#1f1f22' },
  kaca: { body: 'rgba(80,150,235,0.55)', pip: '#ffffff', one: '#ffffff', glass: true, swatch: '#5096eb' },
};

function faceTexture(value: number, p: Palette): THREE.CanvasTexture {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d')!;
  g.fillStyle = p.body;
  g.fillRect(0, 0, size, size);

  const r = value === 1 ? 30 : 22;
  g.fillStyle = value === 1 ? p.one : p.pip;
  for (const [cx, cy] of PIPS[value]) {
    g.beginPath();
    g.arc(size * (0.25 + cx * 0.25), size * (0.25 + cy * 0.25), r, 0, Math.PI * 2);
    g.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

let sharedGeometry: THREE.BufferGeometry | null = null;
let sharedMaterials: THREE.MeshStandardMaterial[] = [];
const allDice = new Set<Die>();

function geometry() {
  sharedGeometry ??= new RoundedBoxGeometry(DIE_SIZE, DIE_SIZE, DIE_SIZE, 4, 0.12);
  return sharedGeometry;
}

/** Ganti tampilan semua dadu (yang sudah ada maupun yang dibuat nanti). */
export function setDiceTheme(theme: DiceTheme) {
  const p = DICE_THEMES[theme];
  for (const m of sharedMaterials) {
    m.map?.dispose();
    m.dispose();
  }
  sharedMaterials = FACE_VALUES.map(
    (v) =>
      new THREE.MeshStandardMaterial({
        map: faceTexture(v, p),
        roughness: p.glass ? 0.1 : 0.35,
        metalness: 0,
        transparent: !!p.glass,
      }),
  );
  for (const d of allDice) d.mesh.material = sharedMaterials;
}

const markerGeometry = new THREE.RingGeometry(0.72, 0.86, 40).rotateX(-Math.PI / 2);
const markerMaterial = new THREE.MeshBasicMaterial({ color: 0xffd34d });

export class Die {
  readonly mesh: THREE.Mesh;
  readonly body: CANNON.Body;
  /** Cincin kuning di lantai sebagai tanda dadu ditahan. */
  readonly marker = new THREE.Mesh(markerGeometry, markerMaterial);
  private _held = false;

  constructor(material: CANNON.Material) {
    this.mesh = new THREE.Mesh(geometry(), sharedMaterials);
    this.mesh.castShadow = true;
    this.mesh.receiveShadow = true;
    this.mesh.userData.die = this;
    this.marker.visible = false;
    allDice.add(this);

    const h = DIE_SIZE / 2;
    this.body = new CANNON.Body({
      mass: 1,
      material,
      shape: new CANNON.Box(new CANNON.Vec3(h, h, h)),
      linearDamping: 0.2,
      angularDamping: 0.25,
      allowSleep: true,
      sleepSpeedLimit: 0.3,
      sleepTimeLimit: 0.25,
    });
  }

  get held() {
    return this._held;
  }

  /**
   * Dadu yang ditahan menjadi KINEMATIC: tidak ikut dilempar dan tidak
   * terdorong, tapi dadu lain tetap memantul darinya.
   */
  set held(on: boolean) {
    this._held = on;
    this.marker.visible = on;
    this.body.type = on ? CANNON.Body.KINEMATIC : CANNON.Body.DYNAMIC;
    this.body.velocity.setZero();
    this.body.angularVelocity.setZero();
  }

  sync() {
    const p = this.body.position;
    const q = this.body.quaternion;
    this.mesh.position.set(p.x, p.y, p.z);
    this.mesh.quaternion.set(q.x, q.y, q.z, q.w);
    this.marker.position.set(p.x, 0.01, p.z);
  }

  dispose() {
    allDice.delete(this);
  }

  /** Sisi atas & seberapa tegak (1 = rata sempurna). */
  topFace(): { value: number; flatness: number } {
    let best = { value: 0, flatness: -Infinity };
    FACE_NORMALS.forEach((n, i) => {
      const up = this.body.quaternion.vmult(n).y;
      if (up > best.flatness) best = { value: FACE_VALUES[i], flatness: up };
    });
    return best;
  }
}
