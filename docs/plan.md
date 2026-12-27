# Laptop Twin: rencana satu halaman

Tujuan: belajar digital twin dengan benda asli, yaitu baterai laptop sendiri.
Berhasil jika: tebakan sisa baterai 1 jam ke depan meleset paling banyak 5 poin persen, dibuktikan dengan data yang tercatat.
Batasan: gratis, satu laptop (MacBook Air M1), satu pengguna. Data tidak keluar dari laptop, kecuali potongan rekaman
yang sengaja dipilih untuk demo.
Hanya membaca. Kembaran ini tidak pernah mengatur laptop.

## Istilah
- Benda asli: baterai laptop.
- Keadaan: angka yang menggambarkan baterai pada satu waktu (isi, arus, dicas atau tidak).
- Model: rumus yang menebak keadaan berikutnya dari keadaan sekarang.
- Kalibrasi: memperbaiki model dari selisih tebakan dan kenyataan.
- Skenario: menjalankan model dengan kondisi yang diandaikan.

## Alur
laptop -> pencatat (1x per menit) -> database -> model -> website

## Fakta yang sudah diukur (27 Desember 2026)
- Angka baterai dari macOS berubah tiap 60 detik. Mencatat lebih sering tidak menambah informasi.
- Persen yang tampil bukan persen mentah: tertulis 97%, padahal 3.211 dari 3.502 mAh (92%).
  Model memakai mAh. Persen hanya untuk ditampilkan.
  Angka utama di halaman mengikuti menu bar. Grafik dan nilai memakai persen mentah, karena angka
  menu bar pernah diam di 95% selama lebih dari satu jam padahal isinya turun 5 poin (28 Des).
- Kapasitas penuh 3.502 mAh, saat baru 4.382 mAh.
- Arus (Amperage) minus saat baterai dipakai. Di sebagian alat, angka minus muncul sebagai angka raksasa.
- Suhu tidak ditemukan di data baterai.
- Isi baterai dalam mAh adalah perkiraan, bukan ukuran pasti. Saat dipakai pun bisa naik sedikit:
  3.151 lalu 3.157 mAh semenit kemudian, dan kapasitas penuhnya ikut berubah 3.494 ke 3.503.
  Satu angka tidak cukup untuk menilai arah, perlu beberapa menit.
- Angka pertama sesudah laptop bangun belum bisa dipercaya: arusnya 0 mA padahal baterai dipakai.
  Semenit kemudian baru benar (-506 mA). Pencatat tetap menyimpannya, tapi model harus melewatinya.
- Saat tidur, laptop bangun sendiri beberapa detik, kira-kira tiap 11 sampai 17 menit. Jadi satu malam tidur
  bisa berisi beberapa catatan yang berjauhan, bukan satu jeda panjang.

## Aturan mencatat
- Bertanya tiap 30 detik, menyimpan tiap pengukuran sekali. Waktu ukur jadi kunci utama di tabel.
- Jeda dihitung dari catatan, tidak disimpan sebagai baris palsu.
- Jeda disebut "laptop tidur" kalau pencatatnya sama sebelum dan sesudah, dan "pencatat mati" kalau berbeda.

## Model versi 1
- isi berikutnya = isi sekarang + arus x waktu, dengan arus rata-rata dari catatan belakangan ini.
- Hanya untuk saat memakai baterai. Pengisian melambat saat hampir penuh, jadi butuh rumus lain.
- Catatan pertama sesudah jeda atau sesudah charger berubah tidak dipakai.
  Buktinya 28 Desember 04.46.16: charger sudah lepas, arus masih tertulis +609 mA.
- Dua tebakan berjalan bersama, dari 5 dan 60 menit terakhir. Pemenangnya ditentukan data, bukan selera.
- Tebakan tidak disimpan. Karena catatannya lengkap, model bisa diputar ulang dari jam berapa pun di masa lalu,
  jadi model baru pun bisa langsung dinilai dengan data lama.

## Cara menilai model
- Model diputar ulang dari setiap saat di masa lalu, hanya dengan catatan sampai saat itu.
- Dinilai kalau satu jam berikutnya penuh memakai baterai. Yang terpotong tidur atau charger dilewati.
- Selalu ada pembanding "isinya tidak berubah". Pemakaian santai hanya sekitar 6,5 poin per jam,
  jadi target 5 poin saja belum membuktikan modelnya bagus. Ia juga harus jauh mengalahkan pembanding.
- Saat yang dinilai berjarak semenit dan saling tumpang tindih, jadi 60 saat bukan 60 bukti terpisah.

## Hasil penilaian pertama (28 Desember 2026, laptop ditinggal satu jam)
- Tebakan 1 jam meleset 3,8 poin, terlalu pesimis. Pembanding "tidak berubah" hanya 2,8. Modelnya kalah.
  Baru dari 4 saat yang berdekatan, jadi ini satu kejadian, belum kesimpulan.
- Rumus baterainya benar: dengan arus yang sungguh terjadi, 04.49 sampai 05.52 dihitung turun 116 mAh, tercatat 121.
- Yang salah tebakan arusnya. Pemakaian punya dua keadaan: menganggur sekitar 30 mA dan dipakai sekitar 220 mA.
  Rata-ratanya jatuh di tengah, di angka yang jarang terjadi.
- Belum dikalibrasi. Mengalikan dengan angka koreksi dari satu kejadian hanya akan cocok untuk kejadian itu.

## Skenario "bagaimana kalau"
- Arus = bagian waktu aktif x arus aktif x beban + sisanya x arus menganggur.
- Dua keadaan diukur dari catatan, dipisah di 100 mA. Di 72 catatan pertama tidak ada arus antara 58 dan 135 mA.
- Dicocokkan 28 Desember, 1,2 jam: hitungan 138 mAh, tercatat 160. Jadi sekitar 14% terlalu optimis.
  Belum dikoreksi, karena baru satu kejadian.

## Bagian
| Bagian   | Letak                 | Tugas                                             |
| -------- | --------------------- | ------------------------------------------------- |
| Pembaca  | src/modules/battery   | membaca baterai sekali, mengubahnya jadi data rapi |
| Pencatat | src/collector         | memanggil pembaca tiap menit, menyimpan            |
| Database | src/modules/history   | satu-satunya yang menyentuh SQLite                 |
| Model    | src/modules/model     | fungsi hitung murni, tanpa database dan tampilan   |
| Penyaji  | src/modules/live      | menyiapkan catatan untuk halaman                   |
| Pengunjung | src/modules/visitor | menebak dari data baterai yang diberi browser      |
| Website  | src/app               | menampilkan, bertanya berkala                      |

## Setup
- [x] 1. Rencana dan kerangka. Selesai kalau: halaman pertama terbuka.
- [x] 2. Pembaca. Selesai kalau: angkanya cocok dengan macOS.
- [ ] 3. Pencatat dan database. Selesai kalau: ada baris baru tiap menit, dan waktu tidur tercatat sebagai jeda.
      Barisnya sudah masuk tiap menit. Jeda karena tidur belum dicoba dengan laptop yang benar-benar ditutup.
- [x] 4. Halaman live. Selesai kalau: angkanya berubah sendiri saat charger dicabut.

## Sesudah setup
5. Model menebak 1 jam ke depan. (Selesai, belum dinilai.)
6. Grafik tebakan dan kenyataan (selesai), lalu model versi 2 yang mengenal keadaan menganggur dan aktif.
   Menunggu data saat laptop dipakai biasa. Versi 2 harus mengalahkan versi 1 dan "tidak berubah" pada data yang sama.
7. Skenario "bagaimana kalau". (Selesai, dikerjakan sebelum model versi 2 sambil menunggu data.)
8. Laptop 3D. (Selesai.) Dibuat dari kode, hanya menggambar data jadi, tidak menghitung soal baterai.
   Versi live digambar 30 kali per detik dan berhenti saat tidak terlihat, karena ia memakai baterai yang sedang diukur.
9. Demo untuk portfolio. Memutar rekaman 28 Desember, 04.37 sampai 06.16, tanpa server. Halaman dan modelnya sama
   dengan versi live, yang berbeda cuma asal catatannya.
   Tiap saat di garis waktu dihitung hanya dari catatan sampai saat itu, jadi memutar ulang tidak mengintip masa depan.

10. Tombol "Pakai laptopku" di demo. Laptop 3D mengikuti baterai pengunjung, dibaca di browsernya sendiri dan tidak dikirim.
   Browser hanya memberi persen, status charger, dan kadang perkiraan sisa waktu dari sistem. Arus, watt, dan kapasitas
   tidak ada, jadi tidak ditampilkan. Safari dan Firefox tidak memberi apa pun.
   Persennya berubah per 1, jadi tebakan sendiri dihitung dari jarak antar penurunan, sesudah turun dua kali.
   Sebelum itu dipakai perkiraan sistem kalau ada, dan ditulis asalnya. Belum dinilai dengan kenyataan.

## Belum sekarang
Suhu, disk, peringatan otomatis, data langsung di internet.

## Belum pasti
- Apakah riwayat seminggu dari log macOS cukup rapi untuk dipakai? Isinya persen yang tampil, bukan mAh.
