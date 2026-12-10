# Converter Koordinat Tambang

PWA converter koordinat untuk **geologist tambang**: konversi titik lapangan antara Decimal Degrees (DD), Derajat-Menit-Detik (DMS), dan UTM WGS84, satu per satu atau ratusan titik sekaligus dari Excel. Bisa dipakai offline di HP setelah dibuka sekali.

## Fitur
- Convert 3 arah: DD → DMS & UTM, DMS → DD & UTM, UTM → DD & DMS
- Zona UTM otomatis dari longitude (bisa diubah manual), contoh Kalimantan Selatan = Zona 50S
- Batch Excel: upload `.xlsx` / `.xls` / `.csv`, 100+ titik sekaligus, preview 5 baris, deteksi kolom otomatis, baris rusak dilewati dan dicatat di log
- Export ke Excel (`.xlsx`) dan CSV (pemisah `;` untuk Excel Indonesia)
- Salin hasil ke clipboard
- Data tabel tersimpan di HP (localStorage), tidak hilang saat refresh
- Offline + bisa di-install sebagai PWA / APK

## Cara Pakai
1. Buka link GitHub Pages: `https://<username>.github.io/Converter-Koordinat-Tambang/`
2. Pilih tab (DD, DMS, atau UTM)
3. Isi koordinat, klik **CONVERT**
4. Klik **TAMBAH KE TABEL** untuk menyimpan titik, lalu **Export Excel / CSV**

## Format Excel yang didukung
Baris pertama = header. Nama kolom yang mengandung `lat`, `lon`, `nama`, `titik`, `easting`, `northing` terdeteksi otomatis; jika tidak, pilih kolom lewat dropdown.

| Nama_Titik | Lat_DD | Lon_DD | Keterangan |
|---|---|---|---|
| TITIK-001 | -2.123456 | 115.123456 | Contoh |
| TITIK-002 | -2.234567 | 115.234567 | Contoh |

Untuk file UTM pilih mode **UTM (Easting / Northing)** lalu isi zona & hemisphere. Angka dengan koma desimal (`-2,5`) juga terbaca.

## Cara Install APK
1. Upload semua file ke repo `Converter-Koordinat-Tambang`, aktifkan GitHub Pages
2. Buka [pwabuilder.com](https://www.pwabuilder.com), masukkan link GitHub Pages
3. Pilih **Package for stores → Android**, download AAB/APK

## Rumus yang dipakai
- Datum **WGS84** (a = 6378137 m, f = 1/298.257223563), skala k0 = 0.9996, false easting 500000, false northing 10000000 (belahan selatan)
- **Transverse Mercator** deret Krüger orde-4 (akurasi < 1 mm dalam zona); jika proj4js termuat, proj4js yang dipakai
- Zona = floor((lon + 180) / 6) + 1
- DD = Derajat + Menit/60 + Detik/3600 (negatif untuk S / W)

Hasil uji: DD (-2.5, 115.0) → Zona 50S, E 277615.18, N 9723503.77. DD (0, 0) → Zona 31N, E 166021.44, N 0.

## Teknologi
HTML, CSS, JavaScript murni · [SheetJS](https://sheetjs.com) 0.18.5 · [proj4js](http://proj4js.org) 2.9.0 · Service Worker

> `screenshot1.png` dan `screenshot2.png` adalah gambar sementara; ganti dengan screenshot asli aplikasi (540×720) sebelum submit ke PWABuilder.
