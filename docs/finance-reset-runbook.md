# Rencana Reset Pembukuan Apotek Aulia

## Tujuan
Memulai pencatatan keuangan baru tanpa mengunci tanggal atau nominal saldo. Pemilik akan memasukkan saldo aktual kas tunai, setiap rekening bank, QRIS, piutang, dan kewajiban yang masih berlaku.

## Batas data

### Dipertahankan aktif
- Dokumen `pasien`.
- Dokumen `obat`, termasuk nilai stok dan HPP saat ini. Reset keuangan tidak boleh menulis atau menghitung ulang stok.
- Dokumen `pembelian` yang masih memiliki hutang supplier: belum lunas atau pembayaran sebagian. Pertahankan faktur, supplier, item, total, pembayaran yang sudah dilakukan, jatuh tempo, status, dan identitas dokumen.
- Catatan pembayaran/pelunasan terkait faktur yang masih berhutang (misalnya `kasKeluar` dengan `referenceId`) sebagai bukti untuk menghitung sisa hutang. Jangan hapus relasi ini sebelum saldo sisa diverifikasi.
- Data pengguna, konfigurasi, master, dan data teknis yang diperlukan aplikasi tetap ada agar aplikasi tidak rusak. `auditLog` juga tidak dihapus.

### Diarsipkan lalu dikeluarkan dari pembukuan aktif
Riwayat penjualan, pembelian yang sudah lunas, jurnal manual, pemasukan/pengeluaran, mutasi dan saldo lama yang telah dipetakan serta disetujui. Arsip harus dapat ditelusuri dan dipulihkan; jangan menghapus data sebelum backup dan daftar ID diverifikasi.

### Dimasukkan kembali berdasarkan kondisi aktual
Saldo kas, masing-masing rekening bank, QRIS, piutang usaha, serta kewajiban lain selain hutang pembelian yang dipertahankan. Nilainya tidak boleh diasumsikan nol atau diambil otomatis dari saldo lama.

## Aturan khusus hutang pembelian
- Status belum lunas dan sebagian dibayar harus dipertahankan.
- Hitung sisa = total faktur - seluruh pembayaran terverifikasi yang terkait faktur.
- Status tidak dikenal, nominal pembayaran tidak lengkap, atau relasi pembayaran ambigu masuk daftar pengecualian untuk pemeriksaan manual; jangan otomatis dikategorikan lunas atau dihapus.
- Pembelian lunas boleh masuk arsip historis, tetapi tidak boleh mengubah stok ketika diarsipkan.
- Dokumen pembelian dan pembayaran yang dipertahankan tidak boleh dijurnal ulang sebagai pembelian baru.

## Tahapan wajib sebelum reset produksi
1. Audit baca-saja seluruh koleksi, skema, status pembayaran, referensi silang, dan jumlah dokumen.
2. Hasilkan dry-run berisi kategori KEEP / ARCHIVE / REVIEW, ID dokumen, jumlah, nilai, dan alasan. Dry-run tidak boleh menulis ke Firestore.
3. Buat dan verifikasi backup ekspor sebelum tindakan apa pun.
4. Jalankan tes pada emulator Firestore terisolasi, termasuk kasus hutang penuh, pembayaran sebagian, status tidak dikenal, dan stok tetap sama.
5. Tampilkan ringkasan final dan daftar pengecualian kepada pemilik.
6. Minta persetujuan eksplisit untuk ruang lingkup dan waktu reset.
7. Baru setelah persetujuan, arsipkan dan reset dengan batch terbatas, log audit, checkpoint, serta prosedur pemulihan yang diuji.

## Larangan
- Jangan gunakan proyek/hosting `aulia-testing` untuk uji data karena database-nya berbagi dengan produksi.
- Jangan menghapus seluruh koleksi `pembelian`.
- Jangan mengubah koleksi `obat` atau stok ketika mereset pembukuan.
- Jangan mengubah Rules produksi, deploy, atau menghapus data produksi sebagai bagian dari dry-run.
- Jangan menetapkan tanggal pembukaan atau saldo awal secara hard-coded.

## Temuan audit kode (2027-01-01)

### Modul reset lama tidak aman untuk rencana ini
File `js/keuangan/resetData.js` adalah alat penghapusan permanen koleksi, bukan mekanisme arsip/reset pembukuan yang aman. Tombol eksekusinya menghapus semua dokumen dari setiap koleksi yang dipilih dalam batch, tanpa klasifikasi KEEP / ARCHIVE / REVIEW, tanpa backup, tanpa arsip, tanpa pemeriksaan relasi, dan tanpa pemulihan otomatis. Daftarnya juga memuat koleksi yang wajib dipertahankan seperti `obat`, `pasien`, `rekamMedis`, `users`, dan `auditLog`. Setelah selesai, pilihan UI otomatis mencentang `transaksi` dan `kasKeluar`. **Jangan gunakan tombol Hapus Data Terpilih atau fungsi execute() modul lama untuk reset ini.** Modul tersebut belum boleh dianggap sebagai implementasi rencana reset.

### Relasi retur supplier yang wajib dipetakan
Koleksi `retur` berpengaruh pada saldo hutang supplier dan persediaan:
- Retur uang yang dikonfirmasi mengakui pengurang hutang supplier; dokumen retur menyimpan supplier, nilai, status, dan nilai persediaan.
- Retur tukar barang dapat membuat faktur hutang baru pada `pembelian` (field `sumber: 'retur_tukar_barang'`, `returId`), menyesuaikan `totalHarga` faktur yang sudah ada dengan `riwayatPenyesuaian`, atau membuat dokumen `kasKeluar` / `kasMasuk` yang mereferensikan ID retur.
- Karena itu, retur yang sudah dikonfirmasi dan seluruh dokumen terkaitnya harus dipertahankan sebagai bukti atau dimasukkan ke perhitungan saldo hutang. Retur yang masih menunggu konfirmasi / ditolak harus tetap dibedakan dan tidak otomatis dianggap sebagai kredit hutang.
- Konfirmasi retur tukar barang mengubah stok dan HPP. Reset pembukuan tidak boleh memanggil ulang konfirmasi, pembatalan, atau fungsi penghapusan retur.

### Koleksi tambahan yang teridentifikasi dari kode akuntansi
Di luar daftar koleksi pada modul reset lama, kode akuntansi membaca koleksi `retur`, `jurnalManual`, `pendapatanLain`, `mutasiRekening`, `thrPenyisihan`, `thrPembayaranHistory`, dan `stockOpnameHistory`. Alur retur juga menulis `kasMasuk`. Daftar ini belum membuktikan seluruh koleksi aplikasi; inventarisasi penuh tetap wajib dilakukan. Jangan menganggap koleksi yang tidak ada di daftar reset lama aman untuk dihapus atau diabaikan.

### Batas kesimpulan pembayaran supplier
Kode penghapusan pembelian memeriksa `kasKeluar.referenceId == purchaseId` dan menolak penghapusan bila ditemukan catatan terkait. Namun audit kode saat ini belum menemukan dan memverifikasi seluruh jalur pembuatan/persetujuan/pelunasan hutang supplier beserta skema nominal pembayaran historis. Oleh sebab itu, classifier belum boleh menghitung sisa hutang secara otomatis hanya dari `statusPelunasan` atau `metodePembayaran`. Semua faktur dengan pembayaran sebagian, relasi kas ambigu, retur/penyesuaian, atau status tidak dikenal wajib masuk REVIEW sampai sumber pembayaran lengkap diverifikasi.

### Invarian wajib pada pengujian
- Hash/snapshot field stok dan HPP seluruh dokumen `obat` sebelum dan sesudah simulasi harus identik.
- Setiap faktur KEEP harus mempertahankan ID, nomor faktur, supplier, item, total, jatuh tempo, status, dan relasi pembayaran/retur/penyesuaian.
- Tidak boleh ada dokumen `kasKeluar` yang dihapus sebelum dipastikan bukan pembayaran faktur KEEP atau transaksi retur yang mendukung saldo supplier.
- Semua operasi dry-run hanya membaca data dan menghasilkan laporan; tidak boleh membuat, memperbarui, atau menghapus dokumen.
- Modul reset lama harus dinonaktifkan atau diganti dengan alur arsip terkontrol sebelum tersedia untuk operator.
