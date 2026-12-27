# Laptop Twin

Kembaran digital baterai sebuah MacBook Air M1. Baterai asli dibaca tiap menit, disimpan, ditebak isinya satu jam
ke depan, lalu tebakannya dinilai dengan yang sungguh terjadi. Hasilnya tampil di laptop 3D yang bisa dibongkar.

Demo: https://wintec-yuda.github.io/laptop-twin (memutar rekaman asli, bukan data langsung)

## Yang bisa dicoba di demo
- Geser garis waktu, laptopnya kembali ke saat itu. Tebakannya pun hanya memakai catatan sampai saat itu.
- Klik baterai, papan utama, atau layar untuk mendekat. Tombol Bongkar memisahkan lapisannya.
- Tekan "Pakai laptopku" di Chrome atau Edge, laptop 3D-nya mengikuti bateraimu sendiri. Datanya tidak dikirim ke mana pun.
- Ubah "Bagaimana kalau", misalnya beban 4 kali, lalu lihat arus dan sisa waktunya berubah.

## Cara kerja
```
macOS (ioreg) -> pencatat -> SQLite -> model -> halaman
```
- Pencatat hanya membaca. Waktu yang tidak tercatat ditulis sebagai jeda, tidak dikarang.
- Model dinilai dengan diputar ulang dari setiap saat di masa lalu tanpa melihat masa depan, dan selalu
  dibandingkan dengan tebakan paling sederhana: isinya tidak berubah.
- Laptop 3D dibuat dari kode dengan Three.js, dan tidak menghitung apa pun soal baterai.

Alasan tiap keputusan dan hasil penilaiannya ada di [docs/plan.md](docs/plan.md).

## Menjalankan
Butuh Node 24 ke atas.

```bash
npm install
npm run demo      # rekaman, di komputer apa pun: http://127.0.0.1:3901
```

Untuk laptop sendiri (macOS), jalankan dua ini di terminal terpisah, lalu buka http://127.0.0.1:3900:

```bash
npm run record
npm run dev
```

Catatan laptop disimpan di `data/` dan tidak ikut ke repo.
