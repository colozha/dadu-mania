import * as THREE from 'three';
import type { TrayTheme } from './storage';

export interface TrayBounds {
  halfWidth: number;
  zFar: number;
  zNear: number;
}

/** Area layar yang tertutup panel kontrol (px). */
export interface Insets {
  bottom: number;
  right: number;
}

export const TRAY_THEMES: Record<TrayTheme, { color: string; label: string }> = {
  hijau: { color: '#2b6b48', label: 'Kain hijau' },
  biru: { color: '#22507a', label: 'Kain biru' },
  kayu: { color: '#8a5a33', label: 'Kayu' },
};

function woodTexture(): THREE.CanvasTexture {
  const w = 512;
  const h = 512;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d')!;
  g.fillStyle = '#8a5a33';
  g.fillRect(0, 0, w, h);
  // Serat kayu: garis bergelombang tipis dengan gelap-terang acak.
  // Frekuensi = kelipatan bulat dari 2π/w supaya tekstur menyambung mulus saat diulang.
  for (let i = 0; i < 140; i++) {
    const y0 = Math.random() * h;
    const amp = 2 + Math.random() * 6;
    const freq = ((1 + Math.floor(Math.random() * 3)) * Math.PI * 2) / w;
    g.strokeStyle = Math.random() < 0.5 ? 'rgba(60,32,14,0.25)' : 'rgba(190,140,90,0.18)';
    g.lineWidth = 0.5 + Math.random() * 2;
    g.beginPath();
    for (let x = 0; x <= w; x += 8) g.lineTo(x, y0 + Math.sin(x * freq + i) * amp);
    g.stroke();
  }
  // Sambungan papan.
  g.fillStyle = 'rgba(40,20,8,0.55)';
  for (let y = 0; y < h; y += h / 4) g.fillRect(0, y, w, 3);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  return tex;
}

export class Stage {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(35, 1, 0.1, 100);
  private tray: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshStandardMaterial>;
  private wood: THREE.CanvasTexture | null = null;
  private view = { width: 1, height: 1, bottom: 0 };

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;

    this.scene.background = new THREE.Color(0x10241a);
    this.camera.position.set(0, 18, 10);
    this.camera.lookAt(0, 0, 0.5);

    this.scene.add(new THREE.HemisphereLight(0xffffff, 0x223322, 1.4));
    const sun = new THREE.DirectionalLight(0xffffff, 2.2);
    sun.position.set(4, 14, 6);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    const s = sun.shadow.camera;
    s.left = -10; s.right = 10; s.top = 12; s.bottom = -12; s.near = 1; s.far = 40;
    sun.shadow.bias = -0.0005;
    this.scene.add(sun);

    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(200, 200),
      new THREE.MeshStandardMaterial({ color: 0x10241a, roughness: 1 }),
    );
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.01;
    ground.receiveShadow = true;
    this.scene.add(ground);

    this.tray = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 1),
      new THREE.MeshStandardMaterial({ roughness: 0.95 }),
    );
    this.tray.rotation.x = -Math.PI / 2;
    this.tray.receiveShadow = true;
    this.scene.add(this.tray);
  }

  setTrayTheme(theme: TrayTheme) {
    const m = this.tray.material;
    if (theme === 'kayu') {
      this.wood ??= woodTexture();
      m.map = this.wood;
      m.color.set(0xffffff);
      m.roughness = 0.6;
    } else {
      m.map = null;
      m.color.set(TRAY_THEMES[theme].color);
      m.roughness = 0.95;
    }
    m.needsUpdate = true;
    this.updateWoodRepeat();
  }

  /** Mode hemat untuk HP kelas bawah: tanpa bayangan, resolusi 1x. */
  setLowQuality(on: boolean) {
    this.renderer.shadowMap.enabled = !on;
    this.renderer.setPixelRatio(on ? 1 : Math.min(window.devicePixelRatio, 2));
    // Material perlu dikompilasi ulang setelah bayangan dinyalakan/dimatikan.
    this.scene.traverse((o) => {
      const mat = (o as THREE.Mesh).material;
      if (mat) for (const m of Array.isArray(mat) ? mat : [mat]) m.needsUpdate = true;
    });
  }

  /**
   * Sesuaikan ukuran renderer & kamera. Adegan hanya digambar di area yang
   * tidak tertutup panel, lalu batas nampan dihitung dari area itu.
   */
  resize(width: number, height: number, insets: Insets): TrayBounds {
    this.renderer.setSize(width, height, false);
    const vw = Math.max(1, width - insets.right);
    const vh = Math.max(1, height - insets.bottom);
    this.view = { width: vw, height: vh, bottom: insets.bottom };

    this.camera.aspect = vw / vh;
    this.camera.updateProjectionMatrix();
    this.camera.updateMatrixWorld(); // raycast butuh pose kamera terbaru

    const far = this.groundPoint(0, 0.92);
    const near = this.groundPoint(0, -0.94);
    // Bagian bawah layar paling sempit (paling dekat kamera).
    const corner = this.groundPoint(0.92, -0.94);

    const bounds: TrayBounds = {
      halfWidth: Math.max(1.5, Math.abs(corner.x) - 0.3),
      zFar: far.z + 0.8, // sisi atas dadu di dinding jauh tetap di dalam layar
      zNear: near.z - 0.6, // dadu punya tinggi, beri ruang ekstra
    };

    const w = bounds.halfWidth * 2;
    const d = bounds.zNear - bounds.zFar;
    this.tray.scale.set(w, d, 1);
    this.tray.position.set(0, 0, (bounds.zNear + bounds.zFar) / 2);
    this.updateWoodRepeat();
    return bounds;
  }

  render() {
    const { width, height, bottom } = this.view;
    this.renderer.setViewport(0, bottom, width, height);
    this.renderer.render(this.scene, this.camera);
  }

  /** Objek pertama di bawah titik layar (koordinat CSS px), atau null. */
  pick(clientX: number, clientY: number, objects: THREE.Object3D[]): THREE.Object3D | null {
    const { width, height } = this.view;
    if (clientX > width || clientY > height) return null;
    const ray = new THREE.Raycaster();
    ray.setFromCamera(new THREE.Vector2((clientX / width) * 2 - 1, -(clientY / height) * 2 + 1), this.camera);
    return ray.intersectObjects(objects, false)[0]?.object ?? null;
  }

  private updateWoodRepeat() {
    // Ukuran serat kayu tetap meski nampan berubah ukuran (1 ulangan ≈ 6 satuan).
    this.wood?.repeat.set(this.tray.scale.x / 6, this.tray.scale.y / 6);
  }

  private groundPoint(ndcX: number, ndcY: number): THREE.Vector3 {
    const ray = new THREE.Raycaster();
    ray.setFromCamera(new THREE.Vector2(ndcX, ndcY), this.camera);
    const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    const hit = new THREE.Vector3();
    if (!ray.ray.intersectPlane(plane, hit)) hit.set(0, 0, 0);
    return hit;
  }
}
