# Laptop Twin

Proyek belajar. Pemiliknya ingin paham, bukan sekadar jadi.

## Perintah
- Jalankan: npm run dev (http://127.0.0.1:3900)
- Baca baterai sekali: npm run battery
- Catat terus: npm run record (hentikan dengan Ctrl+C). Memakai port 3910 supaya tidak jalan ganda
- Lihat catatan dan jedanya: npm run history
- Versi demo: npm run demo (http://127.0.0.1:3901), dibangun dengan npm run demo:build ke folder out
- Mengganti rekaman demo: npm run demo:record -- <mulai> <selesai>. Hasilnya dilihat umum, jadi minta izin dulu
- Cek sebelum bilang selesai: npm run lint && npm run typecheck && npm test

## Cara kerja
- Satu langkah kecil di docs/plan.md, dijelaskan dulu, lalu dikerjakan, lalu dicoba pemilik. Baru lanjut.
- Jangan menambah paket tanpa bertanya.
- Data yang tidak ada ditulis sebagai jeda. Jangan dikarang atau disambung.

## Keputusan
- Hanya membaca laptop, tidak pernah mengaturnya.
- Server hanya menerima dari 127.0.0.1.
- Halaman hanya membaca database, tidak pernah bertanya ke macOS. Yang bertanya cuma pencatat.
- Berkas berakhiran .live.ts hanya ada di versi live. Demo tidak punya server. Demo hanya membaca baterai
  pengunjung kalau tombolnya ditekan, di browsernya sendiri, dan tidak pernah mengirimnya.
- Laptop 3D (src/app/scene) hanya menerima data jadi. Hitungan tetap di src/modules/model.
- Alamat data memanggil connection() dulu, supaya jawabannya tidak dibekukan saat build.
- Model menghitung dengan mAh, bukan persen yang tampil.
- Kode berbahasa Inggris. Komentar, teks layar, dan dokumen berbahasa Indonesia.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
