# Syahid Workshop Wonosobo — Bengkel & Simulasi Mesin 3D

![Three.js](https://img.shields.io/badge/Three.js-r160-0f3b49)
![ES Modules](https://img.shields.io/badge/ES%20Modules-Zero%20Build-ffbe0b)
![License](https://img.shields.io/badge/license-MIT-blue)

Website interaktif bengkel **Syahid Workshop Wonosobo** dengan model mesin 3D WebGL prosedural. Membantu pemilik mobil harian, diesel, dan mobil tua memahami kerusakan mesin, cek suara gejala, serta melihat rincian biaya servis dalam rupiah sebelum booking.

## Daftar Isi
- [Fitur Utama](#fitur-utama)
- [Tech Stack & Prasyarat](#tech-stack--prasyarat)
- [Instalasi & Menjalankan](#instalasi--menjalankan)
- [Konfigurasi](#konfigurasi)
- [Contoh Penggunaan](#contoh-penggunaan)
- [Struktur Folder](#struktur-folder)
- [Kontribusi & Lisensi](#kontribusi--lisensi)
- [Kontak & Kredit](#kontak--kredit)

## Fitur Utama
- **Mesin 3D Hero**: Putar mesin 4-silinder (*drag*) dan tahan pedal gas untuk melihat takometer RPM.
- **Simulasi 4 Langkah & Diagram P-V**: Potongan silinder 3D (*Hisap, Kompresi, Usaha, Buang*) sinkron dengan scroll.
- **Daftar Harga & Exploded Parts 3D**: Filter **Bensin / Diesel / Mobil Tua** × **Manual / Matic** dengan rincian harga rupiah dan model 3D komponen (termasuk kopling manual vs *torque converter/ATF* matic).
- **Cek Suara & Odometer Keausan**: Sintesis suara kerusakan via Web Audio API + simulasi jarak tempuh `0–60.000 km`.
- **Booking & Tiket Servis**: Pilihan mobil Indonesia (Avanza, Brio, Innova, Fortuner, Panther, Kijang, Corolla, dll.) dengan validasi pelat nomor & nomor HP.

## Tech Stack & Prasyarat
- **Stack**: HTML5, CSS3, JavaScript ES Modules (tanpa build step), Three.js `r160` (`vendor/three.module.min.js`), WebGL, Web Audio API, Canvas 2D, SVG.
- **Prasyarat**: Browser modern dengan WebGL dan server HTTP lokal (Python 3 / Node.js). *Hindari `file://` karena browser memblokir ES Modules.*

## Instalasi & Menjalankan
Dependensi sudah dibundel lokal (tanpa `npm install` / build):

```bash
git clone <url-repositori> syahid-workshop-wonosobo
cd syahid-workshop-wonosobo
python3 -m http.server 8085
```

Buka `http://localhost:8085` di browser.

## Konfigurasi
Aplikasi bersifat statis tanpa database atau file `.env` wajib:
- `PORT=8085` (opsional, port server lokal saat menjalankan HTTP server).
- `src/data.js`: Pengaturan daftar mobil (`CAR_GROUPS`), paket & rincian tarif rupiah (`SERVICES`), keausan (`WEAR`), dan jam buka (`HOURS` / `Asia/Jakarta`).
- `index.html`: Nama bengkel, alamat, nomor telepon, dan email.

## Contoh Penggunaan
1. Geser mesin 3D pada bagian awal lalu tekan pedal gas.
2. Gulir halaman untuk melihat animasi 4 langkah mesin dan daftar harga.
3. Pilih kategori mesin (**Bensin / Diesel / Mobil Tua**) dan transmisi (**Manual / Matic**), lalu klik **Booking layanan ini**.

```js
// Contoh mengambil tarif dari src/data.js
import { SERVICES, resolveService, fmtRp } from './src/data.js';
const svc = resolveService(SERVICES[6], 'matic', 'diesel');
console.log(svc.name, fmtRp(svc.price));
```

## Struktur Folder
```text
├── index.html          # Markup utama & deteksi fallback file://
├── README.md           # Dokumentasi singkat proyek
├── assets/             # Fallback hero SVG & font .woff2 lokal
├── styles/main.css     # Desain, layout responsif, & mode statis
├── vendor/             # three.module.min.js (Three.js r160)
└── src/                # Modul ES (main, stage, hero-engine, cutaway, parts, data, physics, ui-*)
```

## Kontribusi & Lisensi
- **Kontribusi**: *Fork* repo, buat branch baru, pastikan `node --check src/*.js` lolos dan uji lewat HTTP server lokal, lalu kirim *Pull Request* atau buka *Issue*.
- **Lisensi**: Dirilis di bawah lisensi **MIT**.

## Kontak & Kredit
- **Maintainer**: Syahid Workshop Wonosobo — Jl. Dieng Km. 4, Kalianget, Wonosobo (`bengkel@syahidworkshop.example`).
- **Kredit**: Three.js r160 (MIT) serta font Anybody Variable & Instrument Sans Variable.
# syahid-workshop
