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
