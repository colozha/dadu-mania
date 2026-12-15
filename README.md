<p align="center">
  <img src="assets/icon-only.png" width="96" alt="Ikon Dadu Mania" />
</p>

<h1 align="center">Dadu Mania</h1>

<p align="center">
  Aplikasi Android untuk mengocok 1–5 dadu 3D dengan fisika sungguhan.<br />
  Dibuat dengan <b>three.js</b>, <b>cannon-es</b>, dan <b>Capacitor</b>.
</p>

<p align="center">
  <img src="docs/screenshots/mengocok.png" width="220" alt="Dadu sedang dikocok" />
  <img src="docs/screenshots/tahan.png" width="220" alt="Dua dadu ditahan dengan cincin kuning" />
  <img src="docs/screenshots/riwayat.png" width="220" alt="Riwayat dan statistik kocokan" />
</p>

## Fitur

- **Dadu 3D dengan fisika nyata.** Dadu dilempar, memantul, dan saling bertabrakan. Angka dibaca dari sisi yang menghadap ke atas, jadi hasilnya tidak diatur sebelumnya.
- **Tiga cara mengocok:** tombol **KOCOK**, usap layar ke arah mana pun, atau goyang HP.
- **Tahan dadu:** ketuk dadu (atau angkanya) supaya tidak ikut dikocok ulang. Cocok untuk permainan seperti Yahtzee.
- **Suara dan getar** saat dadu beradu. Suaranya dibuat langsung oleh aplikasi, tanpa file audio.
- **Riwayat** 20 kocokan terakhir dan **statistik** frekuensi tiap angka, untuk membuktikan dadunya adil.
- **Tema:** dadu putih, merah, hitam, atau kaca; alas kain hijau, kain biru, atau kayu.
- **Angka besar** agar hasil mudah dibaca dari jauh, dan **mode hemat** untuk HP kelas bawah.
- Mendukung **portrait dan landscape**, 100% offline, tanpa iklan, tanpa izin khusus.

<p align="center">
  <img src="docs/screenshots/pengaturan.png" width="220" alt="Pengaturan tema dan opsi" />
  <img src="docs/screenshots/landscape.png" width="460" alt="Tampilan landscape dengan dadu merah di alas kayu" />
</p>

## Menjalankan

Butuh **Node.js 24** (Capacitor CLI 9 mensyaratkan Node ≥ 24).

```bash
npm install
npm run dev        # buka http://localhost:5173 di browser
```

Bisa juga dicoba dari HP lewat `http://<IP-laptop>:5173`. Fitur goyang HP hanya aktif lewat HTTPS, localhost, atau di dalam aplikasi Android.

## Build Android

Butuh JDK 21 dan Android SDK (cara termudah: pasang Android Studio).

```bash
npm run apk:debug     # → android/app/build/outputs/apk/debug/app-debug.apk
npm run android:open  # buka proyek di Android Studio
```

Pasang ke HP lewat USB: `adb install -r android/app/build/outputs/apk/debug/app-debug.apk`

### Build rilis

Build rilis butuh kunci sendiri. Kunci **tidak** disimpan di repo ini.

1. Buat keystore:
   ```bash
   keytool -genkeypair -v -keystore android/dadu-mania.jks -alias dadumania \
     -keyalg RSA -keysize 2048 -validity 10000
   ```
2. Buat `android/keystore.properties`:
   ```properties
   storeFile=dadu-mania.jks
   storePassword=...
   keyAlias=dadumania
   keyPassword=...
   ```
3. Jalankan `npm run apk:release`. Hasilnya:
   - `android/app/build/outputs/apk/release/app-release.apk` (untuk dipasang langsung)
   - `android/app/build/outputs/bundle/release/app-release.aab` (untuk Play Store)

## Struktur proyek

```
src/
├── main.ts       # titik masuk: menyambungkan semua bagian, render loop
├── scene.ts      # renderer, kamera, lampu, nampan, tema alas
├── physics.ts    # dunia fisika cannon-es dan dinding nampan
├── dice.ts       # dadu: geometri, tekstur pip, tema, baca sisi atas
├── roller.ts     # lempar, deteksi dadu berhenti, tahan dadu
├── input.ts      # swipe, ketuk, dan goyang HP
├── audio.ts      # suara benturan (Web Audio)
├── haptics.ts    # getar (plugin Haptics / Vibration API)
├── storage.ts    # pengaturan, riwayat, statistik (localStorage)
├── ui.ts         # panel hasil, pengaturan, riwayat
└── style.css
android/          # proyek Android (Capacitor)
assets/           # sumber ikon dan splash screen
docs/             # dokumen perancangan dan screenshot
```

Rancangan lengkapnya ada di [docs/PERANCANGAN.md](docs/PERANCANGAN.md).

## Teknologi

[three.js](https://threejs.org) · [cannon-es](https://github.com/pmndrs/cannon-es) · [Capacitor](https://capacitorjs.com) · [Vite](https://vite.dev) · TypeScript
