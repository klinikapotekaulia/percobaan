# Absensi Barcode & Skema Penghasilan Klinik

Patch ini menambahkan absensi barcode terpusat dan mengubah **perhitungan penghasilan Klinik** menjadi berbasis penghasilan harian.

## Aturan bisnis

- **Apotek:** gaji tetap bulanan. Absensi tidak mengurangi payroll.
- **Klinik:** tidak menggunakan prorata 26 hari dan tidak menggunakan faktor persentase kehadiran bulanan.
- Untuk Klinik, setiap tanggal dihitung sendiri dari transaksi/pool yang terjadi pada tanggal tersebut.
- Jika pegawai Klinik hadir pada tanggal tersebut, bagian penghasilan hari itu masuk ke **kantong penghasilan** pegawai sesuai skema pembagian yang sudah dikonfigurasi.
- Jika pegawai Klinik tidak hadir, hak penghasilan untuk tanggal itu adalah **Rp0** dan tidak dikurangkan dari hari lain.
- Penghasilan hari berikutnya dihitung terpisah dari pekerjaan/pool hari berikutnya.
- Saat payroll dibayar, rincian penghasilan harian disimpan dalam `payrollHistory` sebagai snapshot sehingga perubahan konfigurasi di masa depan tidak mengubah slip yang sudah dibayar.

## Contoh

Jika pegawai Klinik hadir:

- 22 Sep: Rp30.000
- 23 Sep: Rp40.000
- 24 Sep: tidak hadir → Rp0
- 25 Sep: Rp25.000

Maka kantong penghasilan periode tersebut = **Rp95.000**. Tidak ada pengurangan karena tanggal 24; memang tidak ada hak penghasilan pada tanggal tersebut.

## Absensi barcode

- Scan pertama pada hari yang sama = Check-In.
- Scan kedua = Check-Out.
- Scan ketiga ditolak setelah Check-Out.
- Dokumen absensi memakai ID `YYYY-MM-DD_karyawanId`.
- Waktu Check-In/Check-Out memakai `serverTimestamp`.
- Barcode dapat dicetak dari Manajemen → Absensi.

## Data existing

Patch ini tidak menghapus atau memigrasikan data transaksi, pasien, obat, user, atau payroll history yang sudah ada. Payroll history yang sudah dibayar tetap menjadi snapshot lama. Perhitungan skema baru berlaku pada proses payroll yang dihitung setelah patch.

## Catatan penting

Skema harian menggunakan konfigurasi pembagian yang sudah ada (`pengaturanPembagian`). Artinya pool/slot persen yang saat ini dipakai aplikasi dibagi **per tanggal**, lalu hanya pegawai yang memiliki absensi hadir pada tanggal tersebut yang menerima bagian. Bagian pegawai yang tidak hadir tidak otomatis dialihkan ke pegawai lain.

Jika nanti Anda ingin satu pekerjaan/tindakan tertentu benar-benar ditautkan ke **pegawai tertentu** (bukan pool pembagian), maka transaksi perlu ditambah field `karyawanId` pada item pekerjaan tersebut.
