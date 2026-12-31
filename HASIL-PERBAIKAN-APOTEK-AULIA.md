# Hasil Verifikasi Apotek Aulia

## Checkout dan batas kerja

Pengerjaan dilanjutkan pada branch `work/finance-readonly-reconciliation` dari checkout repository lengkap. Tidak ada perubahan ke `main`, merge, deployment, workflow deployment, Rules live, atau database Firebase live. Hosting testing tidak dipakai untuk transaksi karena berbagi database dengan produksi. Seluruh tes yang memakai Firestore berjalan pada project demo emulator dengan data sintetis.

## Hasil pemeriksaan dependency dan build

- `package.json` dan `package-lock.json` awalnya tidak sinkron; `npm ci` gagal karena dependency yang dideklarasikan belum tercatat lengkap di lockfile.
- Lockfile disinkronkan. Percobaan registry dalam sandbox standar macet tanpa hasil; `npm ci` dengan akses registry berhasil kemudian, memasang 270 package.
- `npm run build` berhasil membangun CSS. Hasil CSS terkompilasi dipulihkan setelah pemeriksaan agar perubahan generated tidak bercampur dengan pekerjaan sumber.
- Node syntax checks berhasil untuk `mesinKeuangan.js`, `dashboard.js`, `dashboardKeuangan.js`, dan `trenFinansial.js`.
- Instalasi melaporkan 6 temuan audit dependency (2 moderate, 3 high, 1 critical). Belum ada `npm audit fix` dijalankan. Ada peringatan caniuse-lite/Browserslist usang.
- Tidak ada script `npm test`. Script `lint` hanya placeholder dan tidak menjalankan linter.

## Hasil tes

| Pemeriksaan | Hasil | Catatan |
|---|---|---|
| `npm ci` | Lulus | Lockfile konsisten setelah disinkronkan. |
| `npm run build` | Lulus | Build Tailwind CSS lokal selesai. |
| `npm run test:finance` | Lulus | Assertion sintetik mencakup saldo per media, cutoff tanggal laporan, transfer internal, omzet/HPP/PPN, payroll, belanja aset, pendapatan lain, serta pembayaran pembelian tunai/bank/kredit/sebagian. |
| `npm run test:rules` | Lulus terbatas | Firestore Emulator dijalankan dengan `demo-apotek-aulia-rules`; uji yang tersedia memeriksa akses users, pembatasan eskalasi role, heartbeat, akun nonaktif, dan operasi admin. Penolakan permission pada assertion negatif adalah hasil yang diharapkan. |
| Pemeriksaan browser/regresi UI | Belum lulus / terblokir | Browser in-app tidak dapat mencapai emulator localhost. Tab browser yang berisi akun/sesi pribadi tidak dipakai. Percobaan halaman terisolasi gagal terhubung ke Firestore Emulator; tidak ada transaksi terhadap Firebase live. |

## Audit Rules kandidat

Audit statis menemukan aturan eksplisit untuk banyak koleksi yang dipakai langsung oleh kode, ditambah default deny. Namun ini belum membuktikan seluruh operasi aplikasi kompatibel dengan Rules:

- Uji emulator saat ini berfokus pada `users`; akses baca/tulis `rekeningSaldo`, `mutasiSaldo`, payroll, transaksi, retur, serta semua alur admin belum diuji lengkap lewat matriks role.
- `rekeningSaldo` dan `mutasiSaldo` hanya dapat dibaca role `keuangan`. Dashboard pemilik/PSA yang mencoba membaca keduanya akan ditolak oleh Rules kandidat. Perubahan akses memerlukan tinjauan privasi dan persetujuan terpisah.
- `voidLog` tidak memiliki aturan khusus dan jatuh ke default deny. Kode mengirim log penghapusan secara best-effort dan menangkap kegagalan. Dokumen log berpotensi berisi data pasien; jangan membuka akses umum tanpa desain minimisasi data.
- Validasi `users` hanya mengizinkan field tertentu. Kompatibilitas dengan semua dokumen profil lama belum diverifikasi karena audit ini tidak membaca identitas pribadi.
- Sejumlah koleksi yang dipakai oleh operasi dinamis atau proses lama belum dibuktikan lengkap melalui tes. Pemeriksaan statis harus diteruskan menjadi pengujian operasi/query per halaman dan role.

Rules kandidat belum aman untuk diterapkan hanya berdasarkan tes ini. Tidak ada perubahan pada Rules live.

## Rekonsiliasi dan integrasi mesin keuangan

`MesinKeuangan` kini menjadi sumber normalisasi untuk banyak jalur penjualan, ringkasan dashboard, tren bulanan, beberapa adapter akuntansi, serta penghitungan saldo. Penghitungan arus kas di mesin juga mengurangi pembelian yang tercatat lunas melalui media yang dikenali; pembelian kredit tetap menunggu transaksi pelunasan agar tidak dihitung dua kali. Pembelian sebagian tanpa nominal dibayar menghasilkan peringatan dan tidak diasumsikan lunas.

Integrasi belum seragam di seluruh aplikasi:

- `laporanKeuangan.js` masih memiliki agregasi lokal untuk sebagian pembelian tunai/kredit, kas keluar, payroll, dan total kas keluar walau memanggil normalizer mesin untuk beberapa nilai. Angkanya belum dijamin setara dengan `summarizeFinancial`.
- Modul laporan HPP/arus kas yang tersebar dan alur retur belum seluruhnya dibuktikan memakai ringkasan tunggal. Retur belum dimasukkan ke semua hasil laba-rugi dan kas.
- Pembayaran QRIS/rekening pada pembelian dapat dikenali sebagai kategori umum bank, tetapi tidak dipecah ke setiap rekening bank. Model saldo mesin masih mengelompokkan bank sebagai satu bucket.
- `saldoAwal` hanya memberi field historis kas/rekening tanpa tanggal efektif yang dapat dipastikan; saldo QRIS awal dan pemetaan rekening tidak terverifikasi. Karena itu saldo historis akhir periode dan saldo aktual per rekening tetap tidak dapat dinyatakan benar dari kode/data yang tersedia.
- PPN dihitung hanya jika nilai/klasifikasi yang diperlukan ada. Perlakuan retur, pajak historis, stok/HPP, pembelian kredit, serta payroll belum direkonsiliasi dengan bukti transaksi dan kebijakan usaha. Angka laba-rugi masih bersyarat pada kelengkapan sumber.

Tes keuangan adalah unit test terhadap mesin dan data sintetis; belum merupakan tes integrasi penuh lintas halaman/aplikasi. Tidak ada rekonsiliasi terhadap data produksi atau data pasien.

## Pemeriksaan penulisan saat membuka halaman

Pemeriksaan statis terhadap modul laporan/dashboard menemukan pembacaan/listener Firestore saat `init`. Penulisan yang terlihat di file terkait berada pada handler tindakan eksplisit, seperti menyimpan konfigurasi dashboard, menambah rekening/mutasi, menambah jurnal, atau menutup periode. Penghapusan penulisan snapshot otomatis dari inisialisasi akuntansi tetap berlaku. Browser terisolasi gagal tersambung sehingga klaim ini belum dikonfirmasi dengan pemantauan jaringan/runtime UI.

## Pekerjaan yang masih harus dituntaskan

1. Selesaikan migrasi agregasi `laporanKeuangan.js`, laporan HPP/arus kas, retur, akuntansi, dashboard pemilik, dan tren ke kontrak `MesinKeuangan` yang sama; hilangkan hitung ulang lokal.
2. Tentukan skema saldo awal bertanggal dan pemetaan QRIS/rekening dari sumber pembukuan yang disetujui, lalu tambah tes rekonsiliasi per rekening serta transfer antar rekening.
3. Lengkapi sumber dan aturan pengakuan untuk kas masuk, retur, pembelian/pelunasan, payroll/THR, PPN, dan HPP sebelum menyatakan laba-rugi final.
4. Buat matriks tes Rules untuk operasi Firestore nyata per role dan koleksi, lalu uji semua halaman memakai emulator. Tinjau PII, khususnya `voidLog`, `karyawan`, pasien, dan rekam medis.
5. Jalankan pemeriksaan browser, console, dan regresi UI memakai browser yang bisa mencapai server/emulator yang sama, tanpa memakai hosting testing yang terhubung ke database produksi.
6. Tinjau 6 temuan dependency audit dan perbarui caniuse-lite setelah perubahan dependency ditinjau.

**Status:** tahap ini belum menyelesaikan seluruh verifikasi/re-konsiliasi dan aplikasi belum dapat dinyatakan selesai. Build dan tes sintetik yang disebut lulus tidak memvalidasi data produksi, semua Rules, atau seluruh alur UI.
