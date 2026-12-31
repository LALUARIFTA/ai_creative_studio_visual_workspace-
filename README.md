# HEROES — AI Creative Studio

Dibuat oleh [Lalu Arif Trasna Ashari](https://github.com/LALUARIFTA) · [Portofolio](https://porto.laluarif.site/)

Template frontend untuk ruang kerja kreatif: eksplorasi visual, riwayat chat, studio proyek, koleksi, dan pustaka aset. Demo bisa dicoba tanpa akun atau API key.

**[Buka demo](https://laluarifta.github.io/ai_creative_studio_visual_workspace-/)** · **[Buat repo dari template](https://github.com/LALUARIFTA/ai_creative_studio_visual_workspace-/generate)**

[![Preview HEROES: navigasi, komposer visual, dan riwayat chat](docs/preview.png)](https://laluarifta.github.io/ai_creative_studio_visual_workspace-/)

> Chat AI, generasi gambar, input suara, dan perubahan paket disimulasikan. Demo memakai aset contoh dan menyimpan perubahan di browser yang sama, bukan di server.

## Jalankan secara lokal

Gunakan Node.js 22.12+ (seri 22) atau Node.js 24+.

```sh
npm ci
npm run dev
```

Untuk memeriksa build produksi, jalankan `npm run build`, lalu `npm run preview`.

## Struktur proyek

| Lokasi | Isi |
| --- | --- |
| `index.html` | Kerangka aplikasi dan navigasi |
| `src/app.js` | Interaksi workspace, tampilan, grafik, dan penyimpanan lokal |
| `src/data/demo.js` | Profil, proyek, chat, dan data contoh lainnya |
| `src/styles/main.css` | Gaya antarmuka dan lapisan Tailwind |
| `public/images/` | Avatar dan visual yang digunakan dalam demo |
| `docs/preview.png` | Gambar preview README |
| `.github/workflows/pages.yml` | Build dan deploy GitHub Pages |

## Pakai sebagai template

1. Pilih **Use this template** di GitHub, lalu clone repo baru.
2. Ubah data di `src/data/demo.js`, gambar di `public/images/`, warna dan tipografi di `tailwind.config.js`, serta judul dan metadata di `index.html`.
3. Perbarui tautan demo dan gambar preview di README. Di **Settings → Pages**, pilih **GitHub Actions** sebagai sumber, lalu push ke `main` atau jalankan **Deploy GitHub Pages** dari tab **Actions**.

Folder `dist/` hasil build juga bisa diunggah ke hosting statis lain. URL aset relatif, jadi website bisa ditayangkan di root domain maupun di subfolder.
