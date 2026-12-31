# Audit Data Firestore Apotek Aulia

Tanggal audit: 31 Desember 2026
Project: klinikapotekaulia-61641
Database: (default)
Akun sesi: ajizabdul75@gmail.com
Mode: baca-saja

## Ringkasan

- Database bertipe STANDARD / FIRESTORE_NATIVE di asia-southeast2.
- Ditemukan 28 collection tingkat atas dengan total 12.713 dokumen.
- Collection keuangan yang dirujuk kode tetapi tidak ada di inventaris aktual: kasMasuk, pendapatanLain, mutasiSaldo, mutasiRekening, jurnalManual, retur.
- Collection lain yang dirujuk kode tetapi tidak ada: etalasePenjualan, voidLog, thrPembayaranHistory, thrPenyisihan, thrRekonsiliasi.
- Sampel field mask menunjukkan variasi schema historis di transaksi, pembelian, payrollHistory, kasKeluar, dan persediaanSnapshot.
- Tidak ada nilai dokumen, document ID, nama, nomor telepon, rekam medis, password, token, isi chat, nomor rekening, atau nama pemilik rekening yang diekspor.
- Tidak ada perubahan kode, rules, konfigurasi, dokumen Firebase, atau deployment.

## Database metadata

| Properti | Hasil |
|---|---|
| Project | klinikapotekaulia-61641 |
| Database ID | (default) |
| Edition | STANDARD |
| Tipe | FIRESTORE_NATIVE |
| Lokasi | asia-southeast2 |
| Delete protection | disabled |
| Earliest version time | 2026-12-31T01:20:11Z |
| Retention | 3600 detik |

## Metode dan izin

Database metadata dibaca melalui Firebase CLI. Collection IDs dibaca memakai Firestore REST listCollectionIds; jumlah dokumen dihitung memakai runAggregationQuery count. Sampel schema dibaca memakai runQuery dengan field whitelist dan field mask, lalu hasil ditransformasikan menjadi nama field dan tipe saja. Tidak ada token yang dicetak atau disimpan.

Node.js lokal tidak memiliki firebase-admin, @google-cloud/firestore, atau google-auth-library. Firebase CLI global 16.0.1 sudah terpasang dan akun Firebase terhubung. REST API memakai OAuth dari sesi CLI yang ada, bukan service account key. Server client dan REST API menggunakan IAM; Firestore Rules tidak menjadi lapisan pembatas untuk request ini. Lihat [Firestore IAM](https://firebase.google.com/docs/firestore/security/iam) dan [Admin SDK/server client](https://firebase.google.com/docs/firestore/security/get-started).

Akses efektif akun cukup untuk metadata, list collection, count, dan field whitelist. Role IAM persis yang diberikan pada akun tidak diperiksa. Tidak diperlukan grant IAM tambahan untuk audit ini. Bila akses sementara dibutuhkan di masa depan, roles/datastore.viewer adalah role baca-saja yang luas. Pilihan least privilege adalah custom IAM role sementara dengan database metadata/list dan datastore.entities.get/list saja; hapus binding setelah audit. Jangan membuat atau membagikan service account private key. IAM read tetap bisa membaca seluruh data, maka gunakan field mask, jangan simpan nilai, dan ikuti batas PII.

## Inventaris collection tingkat atas

| Collection | Dokumen |
|---|---:|
| absensi | 583 |
| antrian | 1.331 |
| auditLog | 663 |
| chatReadStatus | 8 |
| etalaseProduk | 1 |
| groupChat | 75 |
| karyawan | 8 |
| kasKeluar | 259 |
| masterTindakan | 11 |
| obat | 2.278 |
| pasien | 1.146 |
| payrollHistory | 36 |
| payrollPeriode | 8 |
| pembelian | 202 |
| pengaturan | 5 |
| pengaturanGaji | 1 |
| pengaturanPembagian | 1 |
| pengaturanPembagianHistory | 34 |
| persediaanSnapshot | 11 |
| piutangKaryawan | 7 |
| rekamMedis | 1.324 |
| rekeningSaldo | 2 |
| saldoAwal | 1 |
| stockOpnameHistory | 224 |
| stockOpnameRequests | 245 |
| thrTabungan | 5 |
| transaksi | 4.237 |
| users | 7 |
| **Total** | **12.713** |

Collection kosong tidak terdaftar sebagai collection tingkat atas di Firestore. Collection yang tidak muncul tidak memiliki dokumen top-level pada saat audit; ini tidak membuktikan bahwa aplikasi tidak pernah mencoba menulis ke nama tersebut.

## Sampel field dan tipe, tanpa nilai

Sampel transaksi berurutan menurut tanggal. Label terlama/terbaru menunjukkan posisi dalam collection, bukan nilai tanggal. Hanya field whitelist yang diminta; tidak ada document ID yang dipakai sebagai output.

| Collection dan sampel | Field/type teramati |
|---|---|
| transaksi, terlama | tanggal string; tipe string; metodeBayar string; totalAkhir, totalObat, totalRacik, totalTindakan, jasaResep, pembulatan integer; createdAt timestamp; totalPPN tidak ada |
| transaksi, terbaru | Field di atas dan totalPPN integer |
| kasKeluar, terlama | tanggal/kategori/status string; jumlah integer; createdAt timestamp |
| kasKeluar, terbaru | Field di atas dan akunDebit string; tipeArusKas tidak ada pada kedua sampel |
| pembelian, terlama | tanggal/metodePembayaran/statusPelunasan/jatuhTempo string; totalHarga integer; createdAt timestamp; totalPPN tidak ada |
| pembelian, terbaru | totalPPN integer; jatuhTempo null; field inti lain tetap ada |
| payrollHistory, terlama | bulan/tanggal/tanggalBayar/status string; createdAt timestamp; totalGaji number/double |
| payrollHistory, terbaru | grossPayroll dan netPay integer tersedia; totalGaji integer |
| rekeningSaldo, satu sampel bertopeng | dibuatPada timestamp; saldoAwal/saldo integer; tipe string; aktif boolean |
| saldoAwal, satu dokumen; schema saja | kasUtama/rekeningBank integer; updatedBy string; updatedAt timestamp. Nilai updatedBy tidak dibaca/dicetak |
| persediaanSnapshot, terlama | tanggal/metodePenilaian string; totalItem/totalQty/totalNilaiPersediaan integer; updatedAt timestamp |
| persediaanSnapshot, terbaru | totalNilaiPersediaan number/double; field ringkasan lain memiliki tipe yang sama |
| obat, satu sampel bertopeng | kodeObat/namaObat/kategori/satuan string; hpp/hargaJual/stok/stokMinimum integer; isPPN boolean; updatedAt timestamp |
| etalaseProduk, satu sampel bertopeng | nama string; harga integer; aktif boolean; createdAt/updatedAt timestamp |
| masterTindakan, satu sampel bertopeng | nama/kategori string; hargaJual/modal integer; aktif boolean; updatedAt timestamp |

## Implikasi schema historis

1. totalPPN tidak ada pada sampel transaksi dan pembelian lama, tetapi ada pada sampel terbaru. Kode laporan perlu mempertahankan fallback berdasarkan keberadaan field.
2. jatuhTempo pada pembelian tersimpan sebagai string atau null.
3. payrollHistory berubah: grossPayroll/netPay muncul pada sampel terbaru. totalGaji juga berubah dari number/double ke integer. Normalisasi perlu dibuat sebelum agregasi historis.
4. totalNilaiPersediaan berubah dari integer ke number/double, sehingga aturan pembulatan harus eksplisit.
5. Dokumen saldoAwal aktual memakai kasUtama, rekeningBank, updatedBy, updatedAt. Kode yang diaudit sebelumnya menulis akunId/nominal/tipe/periode dan kalkulator lain mencari kodeAkun/akun/accountCode plus saldo/nilai/jumlah. Schema aktual ini tidak cocok dengan jalur pembacaan saldo awal saat ini.
6. Dua sampel kasKeluar tidak cukup untuk menyimpulkan prevalensi tipeArusKas. Field tersebut tidak ada pada sampel yang dipilih, tetapi mungkin ada pada dokumen lain. Verifikasi prevalensi dengan aggregation atau sampel masked sebelum migrasi.
7. Perbedaan sampel bukan schema lengkap. Hasil ini hanya bukti field/type pada dokumen terbatas.

## Batas privasi

pasien, rekamMedis, antrian, users, karyawan, absensi, chatReadStatus, groupChat, auditLog, payrollPeriode, piutangKaryawan, dan thrTabungan hanya dihitung. Tidak ada isi dokumen dari collection tersebut yang diambil. pengaturan juga hanya dihitung karena dokumen dapat memuat konfigurasi integrasi atau credential.

Firestore tidak menyediakan endpoint schema-only yang mengeluarkan semua field/type tanpa membaca dokumen. Untuk collection sensitif, tipe aktual tidak diverifikasi dari data; gunakan field yang tampak di source code atau schema yang disetujui. Jika schema data aktual perlu diperiksa, lakukan query dengan whitelist non-PII dan field mask, jangan ambil semua field lalu redaksi setelahnya.

## Dokumentasi

- [Database listing, ID, dan edition](https://firebase.google.com/docs/firestore/manage-databases)
- [IAM Firestore roles](https://firebase.google.com/docs/firestore/security/iam)
- [Server libraries dan Admin SDK](https://firebase.google.com/docs/firestore/security/get-started)
- [Aggregation queries](https://firebase.google.com/docs/firestore/query-data/aggregation-queries)
