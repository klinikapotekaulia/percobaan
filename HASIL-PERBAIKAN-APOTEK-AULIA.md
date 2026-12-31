# Hasil Perbaikan Apotek Aulia — Tahap Aman Lokal

Branch kerja: `work/finance-readonly-reconciliation` (dibuat dari `main`)  
Project/database produksi: tidak disentuh. Tidak ada deploy atau perubahan Firestore Rules.

## Perubahan yang sudah dibuat

- `js/keuangan/mesinKeuangan.js`: menambahkan kalkulator murni tanpa akses Firestore. Mendukung pemasukan, pengeluaran approved, transfer internal, pemilihan tanggal, bentuk nominal angka/string, pemetaan akun tunai/QRIS/bank, dan validasi input saldo awal.
- `index.html`: memuat kalkulator sebelum modul aplikasi.
- `js/keuangan/dashboardKeuangan.js`: saldo tidak diverifikasi lagi dengan asumsi transfer ke rekening pertama atau semua pengeluaran berasal dari tunai. Kartu saldo sekarang menjelaskan bahwa nilai belum terverifikasi karena tanggal saldo awal, saldo QRIS, sumber penerimaan, serta pemetaan akun historis belum lengkap.
- `tests/finance-engine.test.cjs`: uji unit dengan data sintetis.

## Hasil pengujian

Menjalankan `node tests/finance-engine.test.cjs`: **lulus**, output `finance engine: 4 checks passed`.

Pengujian sintetis mencakup saldo awal, penerimaan tunai/QRIS/transfer, pengeluaran dengan akun sumber berbeda, pengeluaran pending yang dikecualikan, transfer internal, tanggal akhir, dan saldo awal yang tidak lengkap. Tes ini hanya memvalidasi mesin baru, bukan rekonsiliasi data Firestore nyata.

## Belum selesai

- Mesin belum menjadi sumber utama laporan laba rugi, HPP, laporan arus kas, mutasi rekening, serta dashboard owner. Modul-modul tersebut masih memiliki rumus terpisah.
- Belum dapat menyimpulkan saldo aktual/historis karena data saldo awal tidak memiliki tanggal efektif yang terkonfirmasi, saldo QRIS awal tidak tersedia, pemetaan metode transfer ke rekening tujuan belum terverifikasi, dan koleksi sumber keuangan yang dirujuk kode tidak ada dalam inventaris aktual.
- HPP, PPN, retur, hutang, payroll, pembelian persediaan, dan pembagian apotek/klinik belum direkonsiliasi lintas seluruh histori.
- Rules baru dan skenario Emulator belum dibuat atau diuji. Rules live dan rules repository tidak diubah.
- Belum dilakukan build penuh, uji browser, pemeriksaan console, atau regresi seluruh fitur lama.

## Batas lingkungan dan risiko operasional

Mirror workspace saat pengerjaan hanya memiliki laporan audit; folder `sources/` kosong dan read-only. Upaya clone HTTPS gagal karena DNS/network tidak dapat menjangkau `github.com`. Perubahan kode karena itu dibuat melalui GitHub connector langsung pada branch terpisah, bukan pada working tree lokal penuh. Tes unit berjalan pada salinan lokal dari mesin dan test tersebut; full app build tidak dapat dijalankan karena seluruh repo dan dependensinya tidak tersedia lokal.

Aplikasi testing dan aplikasi produksi berbagi Firebase project/database. Tidak ada aksi terhadap keduanya selama tahap ini. Branch ini belum digabung ke `main` dan tidak ada deployment yang dijalankan.

## Langkah berikutnya yang diperlukan

Agar pekerjaan end-to-end dapat dilanjutkan dan diverifikasi, sediakan checkout repo lengkap yang dapat diakses lokal (atau izinkan koneksi jaringan GitHub pada workspace). Setelah itu jalankan suite/build proyek, lanjutkan integrasi mesin pada modul laporan dan mutasi, buat pengujian rules di Emulator terisolasi, dan rekonsiliasi saldo dengan sumber data yang tervalidasi. Data atau aturan produksi tidak boleh dimigrasikan/deploy tanpa persetujuan terpisah.
