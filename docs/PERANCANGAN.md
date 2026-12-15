# Dadu Mania — Dokumen Perancangan

Aplikasi Android pengocok dadu 3D (1–5 dadu) berbasis three.js dengan fisika nyata.

---

## 1. Konsep

Pengguna memilih 1 sampai 5 dadu lalu mengocoknya. Dadu dilempar ke sebuah nampan, memantul, saling bertabrakan, lalu berhenti. Angka dibaca dari sisi yang menghadap ke atas, jadi hasilnya murni dari simulasi fisika dan tidak ditentukan sebelumnya.

Cara mengocok:
- Tombol **KOCOK**
- Swipe di area nampan
- Menggoyang HP (accelerometer)

## 2. Teknologi

| Bagian | Pilihan | Alasan |
|---|---|---|
| Render 3D | three.js | Ringan, matang, dokumentasi lengkap |
| Fisika | cannon-es | Engine fisika JS ringan; punya fitur *sleep* untuk mendeteksi dadu yang sudah diam |
| Bahasa & build | TypeScript + Vite | Build cepat, bundle kecil |
| Pembungkus Android | Capacitor | Web app → APK/AAB asli; plugin haptic, motion, preferences |
| UI | HTML/CSS biasa | Elemen UI sedikit, tidak perlu framework |

Target: APK ±5–8 MB, 100% offline, tanpa izin khusus (selain getar).

## 3. Fitur

### MVP
- Pilih jumlah dadu 1–5 (tombol − / +)
- Tombol **KOCOK** besar di bawah layar
- Kocok dengan swipe dan menggoyang HP
- Animasi fisika: gaya dan putaran acak, memantul di dinding nampan
- Hasil tiap dadu dan **total** muncul setelah semua dadu berhenti
- Haptic saat benturan dan saat hasil keluar
- Suara benturan yang volumenya mengikuti kecepatan tabrakan

### Lanjutan
- **Tahan dadu**: ketuk dadu untuk menguncinya agar tidak ikut dikocok ulang
- **Riwayat** 20 kocokan terakhir
- **Tema**: warna dadu (merah, putih, hitam, transparan), warna nampan (kain hijau, kayu)
- Mode angka besar untuk dilihat dari jauh
- Statistik frekuensi tiap angka
- Opsi kualitas rendah (tanpa bayangan/antialias) untuk HP kelas bawah

## 4. Rancangan Teknis

### 4.1 Dadu
- Geometri: `RoundedBoxGeometry` (sudut membulat).
- Pip digambar dengan **Canvas 2D** menjadi tekstur; tidak perlu file gambar, warna mudah diganti.
- 6 material, satu per sisi. Urutan material three.js untuk box: `+X, −X, +Y, −Y, +Z, −Z`.
- Nilai per sisi mengikuti dadu asli (sisi berseberangan berjumlah 7):

| Sisi lokal | +X | −X | +Y | −Y | +Z | −Z |
|---|---|---|---|---|---|---|
| Nilai | 1 | 6 | 2 | 5 | 3 | 4 |

- Bentuk fisika: `CANNON.Box` dengan ukuran setengah sisi.

### 4.2 Nampan
- Lantai plus 4 dinding tak terlihat (dan langit-langit agar dadu tidak terbang keluar).
- Ukuran nampan **dihitung dari frustum kamera** terhadap rasio layar, jadi dadu selalu terlihat di HP ramping maupun tablet.
- Kamera perspektif, miring sekitar 60° dari atas.

### 4.3 Melempar
Untuk tiap dadu yang tidak ditahan:
1. Posisi awal di tepi bawah nampan, disebar horizontal agar tidak saling menembus.
2. Orientasi acak (Euler acak).
3. Kecepatan linear ke arah atas layar (−Z) dengan sedikit variasi samping.
4. Kecepatan sudut acak besar (±20 rad/s per sumbu).
5. `body.wakeUp()`.

### 4.4 Deteksi berhenti & membaca angka
- Semua dadu dianggap berhenti jika `sleepState === SLEEPING` (atau kecepatan linear & sudut di bawah ambang selama ±0,3 detik).
- Nilai dibaca dengan memutar normal tiap sisi lokal ke ruang dunia lalu memilih yang komponen Y-nya terbesar:

```ts
const FACES = [
  { n: new Vec3( 1, 0, 0), v: 1 }, { n: new Vec3(-1, 0, 0), v: 6 },
  { n: new Vec3( 0, 1, 0), v: 2 }, { n: new Vec3( 0,-1, 0), v: 5 },
  { n: new Vec3( 0, 0, 1), v: 3 }, { n: new Vec3( 0, 0,-1), v: 4 },
];
function readValue(body: Body): number | null {
  let best = { dot: -Infinity, v: 0 };
  for (const f of FACES) {
    const dot = body.quaternion.vmult(f.n).y;
    if (dot > best.dot) best = { dot, v: f.v };
  }
  return best.dot > 0.9 ? best.v : null;
}
```

- Jika `null` (dadu miring bersandar), dadu itu diberi dorongan kecil lalu ditunggu berhenti lagi. Batas waktu total ±6 detik; setelah itu nilai terdekat dipakai.

### 4.5 Goyang HP
- Plugin `@capacitor/motion` (di web: `devicemotion`).
- Lempar jika besar percepatan > ±15 m/s² beberapa frame berturut-turut; cooldown 1 detik.

### 4.6 Performa
- `renderer.setPixelRatio(Math.min(devicePixelRatio, 2))`
- Satu directional light dengan shadow map 1024.
- Fisika dengan step tetap 1/60 detik.
- Render loop **berhenti** saat semua dadu diam dan tidak ada perubahan (hemat baterai), lalu hidup lagi saat ada interaksi atau resize.

## 5. Struktur Proyek

```
dadu-mania/
├── docs/PERANCANGAN.md
├── src/
│   ├── main.ts        # bootstrap, loop utama
│   ├── scene.ts       # renderer, kamera, lampu, lantai nampan
│   ├── dice.ts        # geometri, tekstur pip, body fisika
│   ├── physics.ts     # world cannon-es, dinding, material kontak
│   ├── roller.ts      # lempar, deteksi berhenti, baca angka
│   ├── input.ts       # tombol, swipe, shake
│   ├── ui.ts          # HUD jumlah dadu, hasil, total
│   ├── audio.ts       # suara benturan (tahap 4)
│   ├── storage.ts     # pengaturan & riwayat (tahap 5)
│   └── style.css
├── index.html
├── capacitor.config.ts  # tahap 6
└── android/             # dibuat Capacitor (tahap 6)
```

## 6. Tata Letak Layar

```
┌─────────────────────────┐
│ ⚙️              🕘 Riwayat│
│                         │
│     [ nampan 3D +       │
│       dadu-dadu ]       │
│                         │
│   ⚀ ⚄ ⚂ ⚅ ⚁   = 17      │
│                         │
│    [ − ]  5 dadu  [ + ] │
│   ┌───────────────────┐ │
│   │      KOCOK 🎲      │ │
│   └───────────────────┘ │
└─────────────────────────┘
```

## 7. Tahapan

1. **Setup** — Vite + TS + three.js + cannon-es; satu dadu tampil di nampan.
2. **Fisika & pembacaan angka** — lempar, tunggu diam, baca angka, tangani dadu miring.
3. **Banyak dadu** — pilihan 1–5, hasil per dadu, total.
4. **Input & umpan balik** — swipe, goyang HP, haptic, suara.
5. **Fitur lanjutan** — tahan dadu, riwayat, tema, statistik.
6. **Android** — `npx cap add android`, ikon, splash, build APK, uji di perangkat.

### Status

| Tahap | Status |
|---|---|
| 1–3 | ✅ Selesai |
| 4 | ✅ Selesai (web API; diganti plugin Capacitor di tahap 6 bila perlu) |
| 5 | ✅ Selesai |
| 6 | ✅ APK debug & rilis ter-build; belum diuji di perangkat asli |

Catatan tahap 4:
- Suara disintesis Web Audio (`src/audio.ts`), tanpa file audio. Kain = "tuk" redam, dadu↔dadu = "klik".
- Getar memakai `navigator.vibrate` (`src/haptics.ts`), dibatasi maks. 1 getar per 90 ms.
- Swipe: jarak ≥ 40 px dan durasi ≤ 700 ms; kecepatan usapan menentukan kekuatan (0,6–1,4×).
- Goyang: dua lonjakan ≥ 14 m/s² dalam 400 ms, cooldown 1,2 s.
- `devicemotion` hanya aktif di konteks aman (https/localhost/WebView). Saat dites lewat `http://<IP-laptop>:5173` di HP, goyang **tidak** akan berfungsi; fitur lainnya tetap jalan.

Catatan tahap 5:
- **Tahan dadu**: ketuk dadu di nampan atau chip hasilnya. Dadu yang ditahan menjadi body KINEMATIC (tidak bergerak, tapi dadu lain memantul darinya) dan diberi cincin kuning. Jika semua ditahan, kocokan ditolak dengan pesan. Mengubah jumlah dadu melepas semua tahanan.
- **Riwayat** 20 kocokan terakhir + **statistik** frekuensi angka (hanya dadu yang benar-benar dikocok), dengan garis acuan 16,7%.
- **Pengaturan** (tersimpan di `localStorage`, `src/storage.ts`): warna dadu (putih/merah/hitam/kaca), alas (kain hijau/kain biru/kayu), suara, getar, goyang, angka besar, mode hemat (tanpa bayangan, pixel ratio 1).
- **Layout**: adegan 3D hanya digambar di area yang tidak tertutup panel (`renderer.setViewport`). Di landscape panel pindah ke kanan sehingga nampan mendapat tinggi penuh.

Catatan tahap 6:
- Capacitor 9 (`com.dadumania.app`, minSdk 26 / Android 8, target SDK 37). **CLI Capacitor butuh Node ≥ 24.**
- Plugin: `@capacitor/haptics` (getar native; di web jatuh ke `navigator.vibrate`) dan `@capacitor/app` (tombol Back menutup panel dulu, lalu keluar).
- Edge-to-edge via `SystemBars` (`insetsHandling: native`, ikon status bar terang). Kanvas 3D dimulai di bawah `env(safe-area-inset-top/left)` agar dadu tidak tertutup status bar / notch.
- Ikon & splash: sumber di `assets/` (dibuat dari SVG), di-generate dengan `npx capacitor-assets generate --android`.

## 8. Build Android

```bash
# Node 24 untuk CLI Capacitor (Vite jalan di Node 22 maupun 24)
nvm use 24

npm run apk:debug      # → android/app/build/outputs/apk/debug/app-debug.apk
npm run android:open   # buka di Android Studio (jalankan ke HP/emulator dari sana)
```

Pasang ke HP via USB (USB debugging aktif): `adb install -r android/app/build/outputs/apk/debug/app-debug.apk`

### Rilis (Play Store)
1. Buat kunci sekali saja, simpan baik-baik (kehilangan kunci = tidak bisa update aplikasi):
   ```bash
   keytool -genkeypair -v -keystore android/dadu-mania.jks -alias dadumania -keyalg RSA -keysize 2048 -validity 10000
   ```
2. Buat `android/keystore.properties` (sudah di-*gitignore*):
   ```
   storeFile=dadu-mania.jks
   storePassword=...
   keyAlias=dadumania
   keyPassword=...
   ```
3. `npm run apk:release` → `android/app/build/outputs/bundle/release/app-release.aab` (untuk Play Store) dan APK rilis.
4. Naikkan `versionCode` / `versionName` di `android/app/build.gradle` setiap rilis.

## 9. Risiko & Catatan

- **Keadilan**: lemparan fisika dengan gaya acak sudah adil secara praktis; fitur statistik dipakai untuk membuktikan.
- **Dadu menumpuk/menembus**: posisi awal disebar; step fisika tetap dengan beberapa substep.
- **HP kelas bawah**: sediakan mode kualitas rendah.
- **Dadu nyangkut miring**: ditangani dengan dorongan ulang + batas waktu.
