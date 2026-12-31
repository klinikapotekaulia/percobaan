# Hasil Pengerjaan Perbaikan Apotek Aulia

## Cakupan perubahan pada branch kerja

Perubahan ini melanjutkan branch `work/finance-readonly-reconciliation` dan memakai `js/keuangan/mesinKeuangan.js` sebagai tempat normalisasi dan perhitungan keuangan bersama. Tidak ada perubahan ke database produksi, Rules live, hosting, atau branch `main`.

### Integrasi mesin keuangan

- Laporan keuangan menormalisasi penjualan, HPP, PPN penjualan, dan pembelian melalui mesin bersama.
- Dashboard keuangan dan dashboard pemilik memakai normalisasi penjualan/payroll dan ringkasan laba yang sama.
- Rangkuman bulanan mengonsumsi baris penjualan yang dinormalisasi.
- Akuntansi memetakan penjualan, retur, pembelian, dan payroll melalui adapter bersama.
- Mutasi rekening memakai kalkulasi saldo terpusat. Saldo tidak ditampilkan sebagai angka aktual bila tanggal saldo awal, saldo QRIS, atau pemetaan rekening tidak tersedia.
- Penginisialisasian halaman akuntansi tidak lagi membuat/menulis `persediaanSnapshot` otomatis.
- Pembuatan otomatis profil pengguna pertama dengan role `keuangan` di sisi klien dihapus; akun tanpa profil diminta menghubungi administrator.

### Perlakuan data historis dan batas kepastian

Adapter menerima beberapa nama field lama dan baru, termasuk `items`/`jumlah`, `qty`, `totalAkhir`, `totalHarga`, `totalPPN`, skema payroll lama, dan penanda pembayaran. Field yang tidak diketahui tidak diberi nilai pengganti buatan. Pajak historis hanya dihitung jika nilai PPN atau klasifikasi item tersedia. Baris yang tidak lengkap menghasilkan peringatan.

Saldo awal aktual yang ditemukan dalam skema kode berupa `kasUtama` dan `rekeningBank`; skema tersebut tidak memastikan tanggal efektif maupun pemetaan rekening. Karena itu saldo kas, QRIS, dan bank tidak dinyatakan terverifikasi dari data tersebut. Saldo awal, transfer internal, pemasukan, dan pengeluaran harus direkonsiliasi berdasarkan tanggal serta akun yang eksplisit sebelum angka dapat dinyatakan final.

Sumber `kasMasuk`, `pendapatanLain`, dan retur belum dapat dipastikan lengkap/tercakup oleh audit sebelumnya. Ringkasan yang bergantung pada sumber tersebut tetap diberi status estimasi dan tidak dianggap laporan final.

### Firestore Rules dan uji

`firestore.rules` di branch ini merupakan kandidat Rules untuk peninjauan, dengan akses `users` yang dibatasi, validasi role/status, saldo awal dan ledger mutasi yang aksesnya eksplisit, serta penolakan default. Berkas Rules tersebut tidak diterapkan ke project Firebase live. Perubahan ini perlu ditinjau terhadap seluruh operasi aplikasi dan skema profil yang benar-benar dipakai sebelum deployment.

Pengujian aturan disiapkan memakai Firestore Emulator dan data sintetis saja. Uji mencakup pembacaan profil sendiri/lain, eskalasi role, heartbeat, akun nonaktif, dan operasi admin. Tidak ada data produksi digunakan oleh uji.

## Verifikasi yang dilakukan

- `node --check` untuk mesin dan modul JavaScript yang diubah: berhasil.
- Parse JSON untuk `package.json` dan `firebase.json`: berhasil.
- `npm run test:finance`: berhasil dengan data sintetis.
- `npm run build`: belum berhasil dijalankan sampai selesai karena dependency lokal belum terpasang (`tailwindcss` tidak ditemukan).
- `npm run test:rules`: terblokir karena Java tidak tersedia di PATH, sehingga Firestore Emulator tidak dapat dijalankan. Pengujian Rules belum dapat dinyatakan lulus.
- Pemeriksaan browser, console, dan regresi fitur lama belum dilakukan. Hosting testing menggunakan project/database yang sama dengan produksi; browser tidak diarahkan menjalankan transaksi atau mengubah data.

## Yang masih perlu dituntaskan

1. Pasang dependency dari lockfile/repository lengkap, jalankan build dan seluruh tes.
2. Jalankan uji Rules pada Firestore Emulator terisolasi dengan Java tersedia, kemudian tinjau kegagalan/izin yang dibutuhkan.
3. Review semua pemanggil Firestore yang mungkin ditolak Rules kandidat, khususnya profil `users`, rekening, payroll, dan koleksi keuangan tambahan.
4. Lengkapi field mapping berdasarkan sampel skema historis yang sudah dianonimkan dan disetujui, tanpa mengambil data pribadi.
5. Dapatkan tanggal efektif saldo awal dan pemetaan rekening/QRIS yang benar dari konfigurasi/bukti pembukuan; jangan menyimpulkannya dari urutan dokumen.
6. Rekonsiliasi PPN, retur, pembelian kredit/pelunasan utang, payroll, transfer, dan laba-rugi terhadap kebijakan serta bukti transaksi.
7. Jalankan browser/console/regresi hanya pada data sintetis atau lingkungan test yang terisolasi dari database produksi.

Belum ada deployment, perubahan Rules live, perubahan data Firebase, atau merge ke `main` pada pengerjaan ini.

