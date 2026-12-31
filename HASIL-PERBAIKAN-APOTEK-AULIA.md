# Laporan Verifikasi dan Perbaikan Apotek Aulia

## Status dan batas penerapan

Pekerjaan berada pada branch `work/finance-readonly-reconciliation`, terpisah dari `main`. Tidak ada akses tulis ke Firebase aktif, tidak ada transaksi ke hosting testing (database-nya berbagi dengan produksi), tidak ada deployment, dan tidak ada workflow deployment yang dijalankan. Firestore Rules yang diuji adalah kandidat di repository pada Firestore Emulator demo.

**Belum siap produksi.** Saldo aktual/historis per rekening belum dapat diverifikasi dari skema audit. Rules kandidat belum diuji terhadap semua operasi semua modul. Browser sudah menguji login PSA sintetis dan dashboard pada Auth/Firestore Emulator; role lain dan regresi modul belum diuji.

## Pemeriksaan repository

- Checkout aktif: `work/finance-readonly-reconciliation`.
- Basis pekerjaan: commit `8cef355c61b86665169c2c2f147b5078c35d89ea` pada branch yang sama. Tidak dibuat branch baru.
- Perubahan branch dibanding `origin/main`: 17 file (mesin keuangan, beberapa modul keuangan/dashboard, Rules kandidat, package/lock, tes, dan laporan). Tidak ada checkout atau perubahan pada `main`.
- Audit data terdahulu dibaca dari branch `audit/firestore-data-readonly-2026-12-31`; dokumennya belum ada di branch kerja ini. Snapshot tersebut menyebut Firestore Native Standard di `asia-southeast2`, database `(default)`, 28 koleksi top-level, dan 12.713 dokumen pada tanggal audit. Nilai dokumen pribadi tidak digunakan.

## Perbaikan kode pada tahap ini

Mesin `js/keuangan/mesinKeuangan.js` menjadi kontrak agregasi untuk ringkasan penjualan, dashboard pemilik/keuangan, tren, laporan bulanan keuangan, dan sebagian adapter akuntansi. Tahap ini juga mengubah pemetaan pembayaran pada dashboard apotek/tren grafik serta basis laba obat pada payroll supaya membaca normalizer penjualan. Dashboard PSA tidak lagi menjumlah baseline modal investasi dengan arus kas untuk menampilkan saldo aktual; saldo kas/bank diberi status belum terverifikasi.

Rumus yang dipakai mesin:

- Penjualan bersih = omzet gross − PPN keluaran.
- Untuk harga gross tanpa field PPN eksplisit, normalizer memakai tarif efektif 10% sebelum 1 April 2022 dan 11% sejak tanggal itu. Untuk barang/jasa non-mewah mulai 2025, DJP menjelaskan tarif 12% dengan DPP 11/12 sehingga nilai efektif tetap 11%; tarif spesifik tetap harus mengikuti nilai PPN/dokumen faktur yang ada. [DJP: kebijakan PPN 2025](https://www.pajak.go.id/id/siaran-pers/ppn-2025-kebijakan-baru-beban-pajak-tetap-ringan-untuk-masyarakat)
- HPP item kena PPN memakai biaya item setelah PPN masukan yang teridentifikasi; item tanpa klasifikasi/field yang diperlukan menghasilkan peringatan.
- Laba kotor = penjualan bersih − HPP obat − modal tindakan.
- Laba bersih = laba kotor − biaya operasional − payroll akrual − THR akrual + pendapatan lain + kas masuk yang termasuk pendapatan. `retur_supplier` hanya masuk arus kas, bukan laba.
- Arus kas bersih = penerimaan penjualan berdasarkan metode yang dikenali + pendapatan lain/kas masuk − pembelian yang terbukti dibayar − pengeluaran operasional/pelunasan utang/payroll/THR/aset yang tercatat.
- Transfer internal tidak termasuk pemasukan atau pengeluaran; `calculateBalances` menerapkan transfer sebagai pengurangan akun asal dan penambahan akun tujuan.
- Pembelian kredit tidak dihitung sebagai arus kas saat faktur dibuat. Pembayaran kredit tetap berasal dari pencatatan kas keluar/pelunasan untuk menghindari penghitungan ganda. Status pembayaran sebagian tanpa nominal yang tercatat memberi peringatan, bukan asumsi lunas.

Rincian penjualan, pembelian, saldo, dan expense pada halaman boleh memakai hasil terklasifikasi yang sama. Perhitungan payroll bayangan tetap merupakan estimasi akrual tersendiri dari payroll yang sudah dibayar; keduanya diberi label berbeda.

### Berkas yang berubah sejak commit awal tahap ini

- `firestore.rules` — pembacaan rekening/ledger untuk admin, PSA/pemilik, dan keuangan; mutasi tetap hanya dibuat keuangan; validasi minimal tipe saldo rekening.
- `tests/run-emulator.cjs`, `tests/browser/`, `playwright.config.cjs` — runner emulator demo dan tes browser dengan Auth/Firestore Emulator serta request cloud diblokir.
- `firebase.json`, `js/app.js` — emulator Auth/Firestore di port lokal terpisah dan mode query loopback khusus tes yang memilih project `demo-*`.
- `js/dashboard.js` — normalisasi arus pembayaran dashboard apotek, ringkasan keuangan, dan grafik.
- `js/keuangan/dashboardKeuangan.js` — ringkasan pusat untuk KPI dan deret kas harian; PPN keluaran tidak lagi dihitung sebagai beban.
- `js/keuangan/laporanKeuangan.js` — omzet, HPP, laba, kas masuk/keluar, pembelian, dan payroll dialihkan ke ringkasan mesin; detail payroll bayangan tetap dipertahankan.
- `js/keuangan/mesinKeuangan.js` — pembelian berbayar per media umum, pembelian kredit/belum dibayar, return cash income, pembelian aset dan agregat kas masuk/keluar.
- `js/keuangan/mutasiRekening.js` — pembayaran pembelian diteruskan ke kalkulator saldo dengan akun/media pembayaran yang tercatat.
- `js/keuangan/payroll.js` — kontribusi laba obat memakai normalizer penjualan bersama.
- `tests/finance-engine.test.cjs`, `tests/firestore-rules.test.cjs` — tambahan skenario sintetis dan uji role Rules.
- `package-lock.json` — hasil pembaruan aman dependency rentan.
- `HASIL-PERBAIKAN-APOTEK-AULIA.md` — laporan ini.

## Pemetaan skema Firestore historis

Temuan di bawah adalah nama field dan tipe yang diamati pada sampel terbatas dalam audit lama, bukan skema lengkap. Dokumen sampel tidak menampilkan nilai atau ID.

| Koleksi | Skema lama/baru yang teramati | Perlakuan kode dan gap |
|---|---|---|
| `transaksi` | `tanggal`, `tipe`, `metodeBayar` string; nilai total integer; `createdAt` timestamp; `totalPPN` tidak ada pada sampel lama tetapi integer pada sampel terbaru | Normalizer menerima beberapa total/kuantitas; PPN dihitung hanya bila tersedia/terklasifikasi. Metode bayar yang tidak dikenal tidak boleh dianggap tunai. |
| `pembelian` | `tanggal`, `metodePembayaran`, `statusPelunasan`, `jatuhTempo` string; `totalHarga` integer; PPN hilang pada sampel lama, integer pada terbaru | Pembelian tunai/kredit dibedakan; biaya persediaan bukan HPP. Nominal pembayaran parsial dan pemetaan rekening tertentu tidak konsisten/terverifikasi. |
| `kasKeluar` | tanggal/kategori/status string, jumlah integer; `akunDebit` ada pada sampel terbaru; `tipeArusKas` tidak ada pada dua sampel | Ada fallback kategori untuk payroll, THR, utang dan aset. Dua sampel tidak cukup untuk membuktikan prevalensi field atau media pembayaran. |
| `kasMasuk` | Tidak ditemukan sebagai koleksi top-level pada snapshot | Jangan diasumsikan sudah ada. Laporan menandai sumber ini belum lengkap; biaya supplier return dan pendapatan harus dibedakan. |
| `saldoAwal` | Satu dokumen memakai `kasUtama` dan `rekeningBank` integer, `updatedBy` string, `updatedAt` timestamp | Tidak ditemukan tanggal efektif maupun saldo QRIS. `updatedAt` bukan otomatis tanggal efektif saldo; hasil harus belum terverifikasi. |
| `rekeningSaldo` | Pada sampel terbatas tampak `saldoAwal`/`saldo`, `tipe`, `aktif`, `dibuatPada` | Dua rekening terinventarisasi. Masing-masing rekening tidak memiliki tanggal efektif terverifikasi pada sampel; nilai saldo awal tidak dipakai sebagai historis tanpa tanggal. |
| `mutasiSaldo` | Tidak ditemukan pada snapshot | Transfer ledger yang baru tidak boleh diproyeksikan ke sejarah sebelum koleksi benar-benar ada dan tanggal/ID asal-tujuan dipetakan. |
| `mutasiRekening` | Tidak ditemukan pada snapshot | Jalur lama tidak membuktikan adanya mutasi historis. |
| `persediaanSnapshot` | tanggal/metode string, total item/qty integer; nilai persediaan integer lama dan double terbaru | Snapshot menunjukkan variasi tipe. Perlu kebijakan presisi dan rekonsiliasi retur/opname; jangan menjumlah pembelian sebagai nilai stok. |
| `payrollHistory` | `bulan`/tanggal/status string; `totalGaji` double lama dan integer baru; `grossPayroll`/`netPay` ada pada sampel terbaru | Normalizer mendukung field lama dan baru; perbedaan payroll akrual vs pembayaran kas tetap perlu validasi sumber. |
| `payrollPeriode` | Koleksi ada, 8 dokumen pada snapshot; field/type tidak disampel demi privasi | Operasi dan skema tidak terverifikasi dari data. |

Audit sebelumnya juga menyebut `retur`, `pendapatanLain`, `mutasiSaldo`, `mutasiRekening`, `jurnalManual`, `etalasePenjualan`, `voidLog`, dan koleksi THR tambahan tidak ada pada inventaris waktu itu. Collection tidak terdaftar dapat berarti belum ada dokumen saat snapshot; ini bukan bukti bahwa operasi kode aman atau tidak pernah berjalan.

### Tabel rekonsiliasi saldo dan cutoff historis

| Sumber data | Field yang dipakai | Aturan perhitungan | Keterbatasan/status |
|---|---|---|---|
| `saldoAwal` | `kasUtama`, `rekeningBank`; `updatedAt` hanya metadata perubahan | Menjadi saldo awal kas dan rekening hanya setelah tanggal efektif disepakati; `updatedAt` tidak dipakai sebagai tanggal efektif | Dokumen audit tidak memiliki `tanggal`, `tanggalEfektif`, atau bukti periode. QRIS awal tidak ada. Saldo awal belum terverifikasi. |
| `rekeningSaldo` | ID dokumen, `saldoAwal`/`saldo`, `tipe`, `aktif`, `dibuatPada` | Saldo dihitung per ID rekening, lalu mutasi hanya dipasang jika akun asal/tujuan merujuk ID tersebut | Snapshot hanya memuat dua dokumen dan tidak membuktikan tanggal efektif/korespondensi rekening bank untuk saldo lama. Nama/nomor rekening tidak disalin ke laporan. |
| `transaksi` | `tanggal`, fallback `createdAt`, `metodeBayar`/`metodePembayaran`, `totalAkhir`/jumlah | `tanggal` dianggap tanggal transaksi; `createdAt` hanya fallback. `tunai/cash` → kas, `qris/qr` → QRIS, `transfer/bank/debit/kartu/edc` → kelompok bank | `transfer` tidak menentukan rekening tujuan; metode yang tidak dikenal tidak dipaksakan ke kas. Transaksi tanpa `tanggal` memakai createdAt hanya sebagai fallback, bukan bukti tanggal bisnis. |
| `pembelian` | `tanggal`, fallback `createdAt`, `metodePembayaran`, `statusPelunasan`, `jumlahDibayar`/`totalDibayar`/`nominalDibayar` | Hanya nominal yang terbukti dibayar masuk arus kas; kredit menunggu pelunasan; saldo sumber harus berasal dari media/akun pada dokumen pembayaran | Metode `transfer` hanya mengidentifikasi kelompok bank, bukan rekening tertentu. Pembayaran sebagian tanpa nominal tidak dihitung sebagai lunas. |
| `kasKeluar` | `tanggal`, fallback `createdAt`, `jumlah`, `status`, `akunKas`/`akunDebit`/metode pembayaran, `tipeArusKas`/`kategori` | Hanya `approved` diproses; media sumber dipakai untuk mengurangi akun. Transfer internal tidak dicatat sebagai expense | Sampel lama tidak menunjukkan konsistensi `akunDebit`/`tipeArusKas`; kode akun akuntansi tidak otomatis merupakan ID rekening/media. Pengeluaran tanpa akun sumber membuat saldo belum terverifikasi. |
| `kasMasuk` / `pendapatanLain` | nominal, tanggal, kategori/jenis, metode atau akun asal | Pendapatan kas hanya dihitung satu kali dan transfer tidak dikategorikan sebagai income | `kasMasuk` tidak ada pada inventaris audit lama; `pendapatanLain` ada di source tetapi tidak tercatat dalam inventaris waktu itu. Cakupan histori belum lengkap. |
| `mutasiSaldo` | `tanggal`, `dariId`, `keId`, `nominal`, `tipe` | Transfer internal mengurangi akun asal dan menambah akun tujuan pada tanggal mutasi; tidak memengaruhi pendapatan/laba | Koleksi tidak ditemukan pada snapshot lama; belum membuktikan riwayat transfer sebelum fitur ledger. Pemetaan ID lama tidak dibuat. |
| Rekonsiliasi akhir periode | tanggal efektif pembukaan + tanggal transaksi/mutasi ≤ tanggal akhir | Saldo akhir = saldo pembukaan bertanggal + pemasukan − pengeluaran ± transfer internal sampai cutoff | Tidak dapat dihitung sah sampai tanggal efektif opening dan kelengkapan transaksi/pemetaan akun tersedia. Semua kartu saldo terkait menampilkan `Belum terverifikasi` dengan alasan, bukan estimasi angka. |

Konfirmasi pemilik yang diperlukan: tanggal efektif dan bukti saldo pada tanggal itu; pemisahan kas/QRIS/bank; saldo QRIS awal dan settlement tertunda; pasangan ID dokumen `rekeningSaldo` dengan rekening bank; akun sumber setiap transfer/pembayaran bank; perlakuan transaksi lama yang tidak mencatat metode/rekening; rentang histori `kasMasuk`, retur, dan pelunasan utang yang belum tercatat. Tidak ada satu pun nilai/tanggal tersebut yang diisi dengan asumsi.

Tidak dibuat migrasi karena tidak ada migrasi yang aman untuk dilakukan tanpa pemetaan data yang disetujui. Tidak ada dokumen produksi yang diubah.

## Matriks akses kandidat Rules

Simbol: **B** baca, **T** tulis, **S** baca/tulis sendiri/terbatas, **—** ditolak/default deny. Role `psa` dipakai aplikasi untuk pemilik. Role `developer` tidak didefinisikan di Rules dan ditolak. Matriks ini merangkum Rules kandidat, bukan rekomendasi deployment.

Pemindaian source menemukan 38 nama koleksi literal yang dipakai melalui `.collection(...)`; 37 memiliki match eksplisit di Rules kandidat. `voidLog` sengaja jatuh ke default deny. Pemindaian ini tidak menangkap path yang dibangun dinamis atau membuktikan bahwa semua query mempunyai filter yang bisa dibuktikan Rules.

| Area/collection | Anonim | Apotek | Klinik/Dokter | Keuangan | PSA/Pemilik | Admin | Developer |
|---|---:|---:|---:|---:|---:|---:|---:|
| `users` | — | S | S | B | B | B/T admin | — kecuali get dokumen sendiri yang terautentikasi |
| `transaksi` | — | B/T create | B/T sesuai role dokter | B/T sesuai aturan | B/T sesuai aturan | B/T | — |
| `obat`, `pembelian`, stock opname | — | B/T terbatas | sesuai aturan koleksi | B/T | B/T untuk beberapa operasi | B/T | — |
| `pasien`, `rekamMedis`, `antrian` | — | B/T terbatas (termasuk akses resep) | B/T terbatas | B/T tertentu | B/T tertentu | B/T | — |
| `kasKeluar`, `pendapatanLain` | — | B/T create | — | B/T | B/T | B/T | — |
| `kasMasuk`, `saldoAwal`, `jurnalManual` | — | — | — | B/T | B/T sesuai koleksi | B/T sesuai koleksi | — |
| `payrollHistory`, `payrollPeriode`, THR, piutang karyawan | — | — | — | B/T | B/T | B/T | — |
| `rekeningSaldo`, `mutasiSaldo` | — | — | — | B/T terbatas | B | B | — |
| `groupChat`, `chatReadStatus`, `auditLog` | — | B/T terbatas | B/T terbatas | B/T terbatas | B/T terbatas | B/T terbatas | — |
| `pengaturan` publik tertentu | B hanya dokumen yang ditentukan | B/T sesuai path | B/T sesuai path | B/T sesuai path | B/T sesuai path | B/T sesuai path | — |
| `voidLog` dan koleksi lain tanpa match | — | — | — | — | — | — | — |

Uji emulator mencakup matriks baca sintetis untuk 11 koleksi keuangan/operasional dengan role Admin, Keuangan, PSA, Apotek, Klinik, Dokter, dan Developer, beserta create/update/delete representatif untuk transaksi, pasien, payroll, rekening, ledger, dan profil. Ini belum menguji seluruh 38 collection literal, setiap kombinasi operasi, semua payload aktual, batch/query yang digunakan setiap halaman, atau seluruh transisi lifecycle. `users` mempunyai update self terbatas ke `lastActive`; profil role/status aktif menjadi dasar fungsi akses lain. Akun login tanpa profil dan akun nonaktif ditolak pada koleksi terproteksi. `karyawan` masih terbaca oleh semua role staff aktif sesuai Rules kandidat dan perlu pemeriksaan privasi/field yang lebih ketat. `pasien` dan `rekamMedis` dapat dibaca role Apotek/Klinik sesuai operasi resep saat ini; akses tersebut harus ditinjau terhadap field sensitif dan kebutuhan minimum. `voidLog` jatuh ke default deny karena log berpotensi memuat informasi pasien.

Rules kandidat belum diterapkan ke Firebase live. Rules di repository mungkin berbeda dari Rules aktif; perbandingan Rules live tidak dilakukan pada tahap ini.

## Dependency dan konfigurasi

- Lockfile awal tidak sinkron; setelah sinkronisasi, `npm ci` berhasil. `npm audit fix` tanpa `--force` memperbarui dependency dalam rentang kompatibel.
- `npm audit --audit-level=moderate` sekarang melaporkan **0 vulnerabilities**. Registry masih mengeluarkan peringatan install script Firebase util/protobufjs belum disetujui oleh kebijakan npm lokal; tidak ada kredensial yang ditambahkan.
- `firebase.json`, `.firebaserc`, dan `js/app.js` memakai project `klinikapotekaulia-61641`; hosting target bernama `aulia-testing` berada dalam project yang sama. Maka website testing bukan lingkungan database terisolasi.
- Workflow `.github/workflows/deploy-firebase-percobaan.yml` hanya memiliki trigger push `main` dan manual dispatch; manual dispatch menerima branch pilihan dan mendeploy Rules ke `klinikapotekaulia-61641`. Jangan jalankan workflow itu untuk tes. Tidak ada deployment dilakukan.
- Belum ada script migrasi, dry-run rekonsiliasi live, atau rollback Rules karena belum disetujui/aman untuk dijalankan.

## Hasil pengujian yang dijalankan

| Tes | Hasil | Batas |
|---|---|---|
| `npm ci` | Lulus | Memasang 272 package setelah registry npm dapat diakses; memasang Playwright untuk UI. Audit saat install 0 vulnerability. |
| `npm run build` | Lulus | Tailwind selesai; peringatan caniuse-lite usang tetap ada. |
| `npm run test:finance` | Lulus | Data sintetis: saldo media, cutoff tanggal, transfer, PPN, HPP, retur, payroll, pembelian tunai/kredit/sebagian, kas masuk, aset, pendapatan lain. Belum tes integrasi semua halaman atau setiap rekening riil. |
| `npm run test:rules` | Assertions lulus pada Firestore Emulator demo `demo-apotek-aulia-rules` | Matriks read untuk 11 koleksi dan tujuh role; operasi tulis representatif, profil hilang/nonaktif, role developer tidak valid, eskalasi role, serta mutasi immutable. Inner test exit 0; Firebase CLI Windows mengeluarkan error cleanup sesudah emulator berhenti dan status luarnya 2, runner menampilkan kondisi itu secara eksplisit. Belum cakupan penuh semua operasi/query halaman. Permission denied yang tercatat adalah assertion negatif. |
| `npm run test:browser` | Lulus pada Auth + Firestore Emulator demo `demo-apotek-aulia-browser` | Chromium membuat akun PSA sintetis, login lewat UI, membaca profil sintetis, dan membuka dashboard. SDK menggunakan endpoint emulator loopback dengan project ID demo; request ke layanan cloud lain diblokir. Satu smoke test ini belum mencakup role lain, filter laporan, rincian transaksi, pembelian, payroll, pengaturan, atau regresi semua fitur lama. Firebase CLI juga melaporkan cleanup status 2 setelah runner Playwright exit 0; runner mencatat dan mempertahankan hasil tes inner process. |
| `npm audit --audit-level=moderate` | Lulus saat `npm ci` | Clean install mengaudit 272 package dan melaporkan 0 vulnerability. Audit terpisah sempat gagal saat DNS npm tidak tersedia. |
| `node --check` semua file `.js` di `js/` | Lulus | Pemeriksaan sintaks, bukan test fungsi semua modul. |
| JSON `package.json`, lockfile, `firebase.json`, `.firebaserc` | Lulus | Valid JSON. |
| `git diff --check` | Lulus | Tidak ada whitespace error. |
| Lint | Belum tersedia | Script `lint` masih placeholder; tidak diklaim sebagai lulus. |
| Browser, console, viewport dan regresi fitur lama | Sebagian | Login PSA sintetis dan dashboard pada satu viewport lulus tanpa JavaScript page error. Dashboard role lain, console saat penggunaan modul, filter/detail laporan, transaksi, payroll, pembelian, pengaturan, dan regresi fitur lama belum diuji. Tidak ada browser dengan sesi pengguna pribadi yang dibuka. |

Tidak ada transaksi sintetik yang dikirim ke Firebase produksi/testing. Tes Rules menggunakan project ID demo `demo-apotek-aulia-rules`; koneksi layanan Firebase non-emulator untuk project demo gagal secara aman.

### Pembacaan halaman dan fitur reset

Pemeriksaan source menunjukkan halaman dashboard/laporan memuat data lewat `get()`/listener. Penulisan yang terlihat di modul terkait adalah handler tindakan terpisah seperti simpan konfigurasi, tambah rekening/mutasi, jurnal manual, dan tutup periode. Tidak ditemukan penulisan snapshot stok otomatis pada inisialisasi akuntansi. Pemeriksaan ini statis; smoke browser sengaja memblokir semua layanan cloud dan tidak mengklaim bukti runtime baca/tulis per halaman. Menu Reset Data tidak diubah dan tidak pernah dijalankan; preview, konfirmasi, serta perilaku subkoleksi belum diuji ulang pada browser.

## Masalah dan risiko tersisa

1. `saldoAwal` aktual tidak memiliki tanggal efektif yang terbukti; saldo awal QRIS tidak tersedia. Saldo historis per media masih belum terverifikasi.
2. `rekeningSaldo` hanya punya dua rekening pada audit lama dan belum ada tanggal/pemetaan historis yang cukup. Mesin saldo umum masih mengelompokkan bank; saldo spesifik rekening tidak boleh dipublikasikan sebagai aktual sampai penerimaan/pengeluaran historis dapat dipetakan.
3. `laporanKeuangan` menggunakan ringkasan pusat untuk total keuangan utama, tetapi rincian payroll bayangan dan rincian pembukuan jurnal tetap mempunyai perhitungan domain masing-masing. `akuntansi.js` menghasilkan laba dari saldo akun buku besar; kesetaraan angka dengan laporan operasional belum dibuktikan memakai data lengkap.
4. Retur tidak ada pada inventaris lama. Normalizer retur tersedia, tetapi dampak retur penjualan/pembelian ke omzet, HPP, persediaan, PPN, dan kas belum lengkap/terverifikasi di semua laporan.
5. Data transaksi lama dengan metode bayar tidak dikenal atau total item tidak lengkap memicu ketidakpastian. Pelunasan utang yang terkait dengan faktur dan akun sumber masih perlu rekonsiliasi silang.
6. Filter dashboard pemilik masih berbasis periode berjalan dan belum semua widget menyediakan filter akhir periode maupun drill-down sumber. Dashboard pemilik belum memenuhi seluruh daftar tampilan final.
7. Rules candidate belum diuji dengan semua fitur/role, dan beberapa operasi koleksi yang tidak ada di snapshot belum dapat dibuktikan. Perlindungan PII `karyawan`, `pasien`, `rekamMedis`, serta `voidLog` memerlukan review operasi dan field yang lebih rinci.
8. Uji browser hanya mencakup login PSA sintetis dan dashboard awal; filter, rincian transaksi, laporan, stok, payroll, pengaturan, role lain, dan fitur lama belum diuji end-to-end.

## Panduan penerapan dan pemulihan

Jangan menerapkan perubahan ke Firebase project saat ini: target testing berbagi database produksi dan workflow deploy Rules menargetkan project tersebut. Sebelum uji penerapan, siapkan Firebase project/database/hosting terpisah, set konfigurasi eksplisit untuk lingkungan itu, isi data sintetis, verifikasi target CLI, jalankan emulator serta regresi UI, dan lakukan review Rules. Deployment memerlukan persetujuan eksplisit dan prosedur terpisah.

Rollback perubahan source branch: gunakan `git revert <commit-yang-berisi-perubahan>` pada branch kerja lalu jalankan tes ulang. Jangan `reset --hard`, force-push, merge ke `main`, atau deploy Rules rollback ke project aktif. Karena belum ada deployment, tidak ada state live yang harus dipulihkan.

## File/dokumen sumber audit

Audit data lama berada di branch `audit/firestore-data-readonly-2026-12-31` (`AUDIT-DATA-FIRESTORE.md`), bukan pada branch kerja. Ringkasan schema di laporan ini hanya mencantumkan field/type sampel yang telah dianonimkan; data pasien/karyawan tidak disalin.
