/**
 * js/keuangan/akuntansi.js
 * Modul Akuntansi Lengkap (Double-Entry) - SAK Indonesia
 * FIX: End Date dinamis, Pisah Saldo Awal, PPN Masukan neto, Anti double gaji, Ikhtisar L/R.
 */

window.AppKeuanganAkuntansi = {
    COA: {
        '1-1100': { nama: 'Kas', kategori: 'Aset', saldoNormal: 'Debit' },
        '1-1200': { nama: 'QRIS (buku baru); kas/bank gabungan historis sebelum 2027', kategori: 'Aset', saldoNormal: 'Debit' },
        '1-1300': { nama: 'Piutang Usaha', kategori: 'Aset', saldoNormal: 'Debit' },
        '1-1310': { nama: 'Piutang Karyawan (Kasbon)', kategori: 'Aset', saldoNormal: 'Debit' },
        '1-1400': { nama: 'Persediaan Obat (Non-PPN)', kategori: 'Aset', saldoNormal: 'Debit' },
        '1-1410': { nama: 'Persediaan Obat (PPN 11%)', kategori: 'Aset', saldoNormal: 'Debit' },
        '1-1500': { nama: 'Perlengkapan & ATK', kategori: 'Aset', saldoNormal: 'Debit' },
        '1-1600': { nama: 'Dana Disisihkan THR', kategori: 'Aset', saldoNormal: 'Debit' },
        '1-1510': { nama: 'PPN Masukan Dapat Dikreditkan', kategori: 'Aset', saldoNormal: 'Debit' },
        '1-2100': { nama: 'Peralatan Medis', kategori: 'Aset', saldoNormal: 'Debit' },
        '1-2200': { nama: 'Peralatan Apotek & Furniture', kategori: 'Aset', saldoNormal: 'Debit' },
        '1-2900': { nama: 'Akumulasi Penyusutan', kategori: 'Aset', saldoNormal: 'Kredit' },
        '2-1100': { nama: 'Hutang Usaha (Supplier Obat)', kategori: 'Kewajiban', saldoNormal: 'Kredit' },
        '2-1200': { nama: 'Hutang PPN (PPN Keluaran - PPN Masukan)', kategori: 'Kewajiban', saldoNormal: 'Kredit' },
        '2-1300': { nama: 'Hutang Gaji', kategori: 'Kewajiban', saldoNormal: 'Kredit' },
        '2-1400': { nama: 'Kewajiban Lain-lain', kategori: 'Kewajiban', saldoNormal: 'Kredit' },
        '2-1410': { nama: 'Titipan Potongan Karyawan (Wisata)', kategori: 'Kewajiban', saldoNormal: 'Kredit' },
        '2-1500': { nama: 'Hutang THR Karyawan', kategori: 'Kewajiban', saldoNormal: 'Kredit' },
        '3-1000': { nama: 'Modal Pemilik', kategori: 'Ekuitas', saldoNormal: 'Kredit' },
        '3-2000': { nama: 'Prive Pemilik', kategori: 'Ekuitas', saldoNormal: 'Debit' },
        '3-3000': { nama: 'Laba Ditahan', kategori: 'Ekuitas', saldoNormal: 'Kredit' },
        '3-9000': { nama: 'Ikhtisar Laba Rugi', kategori: 'Ekuitas', saldoNormal: 'Kredit' }, // Ditambahkan
        '4-1100': { nama: 'Penjualan Obat Non-PPN (Generik)', kategori: 'Pendapatan', saldoNormal: 'Kredit' },
        '4-1200': { nama: 'Penjualan Obat PPN (OTC & Ethical)', kategori: 'Pendapatan', saldoNormal: 'Kredit' },
        '4-1300': { nama: 'Pendapatan Jasa Tindakan Medis', kategori: 'Pendapatan', saldoNormal: 'Kredit' },
        '4-1400': { nama: 'Pendapatan Jasa Resep / Racik', kategori: 'Pendapatan', saldoNormal: 'Kredit' },
        '4-1500': { nama: 'Pendapatan Lain-lain', kategori: 'Pendapatan', saldoNormal: 'Kredit' },
        '4-1600': { nama: 'Keuntungan Penyesuaian Persediaan', kategori: 'Pendapatan', saldoNormal: 'Kredit' },
        '5-1100': { nama: 'HPP Obat Non-PPN', kategori: 'Beban', saldoNormal: 'Debit' },
        '5-1200': { nama: 'HPP Obat PPN', kategori: 'Beban', saldoNormal: 'Debit' },
        '5-2100': { nama: 'Beban Gaji Karyawan', kategori: 'Beban', saldoNormal: 'Debit' },
        '5-2200': { nama: 'Beban Tunjangan', kategori: 'Beban', saldoNormal: 'Debit' },
        '5-2300': { nama: 'Beban Operasional (Listrik, ATK)', kategori: 'Beban', saldoNormal: 'Debit' },
        '5-2400': { nama: 'Beban Penyusutan Aset', kategori: 'Beban', saldoNormal: 'Debit' },
        '5-2500': { nama: 'Beban PPN Masukan', kategori: 'Beban', saldoNormal: 'Debit' },
        '5-2600': { nama: 'Beban Selisih Persediaan', kategori: 'Beban', saldoNormal: 'Debit' },
        '5-3000': { nama: 'Beban Lain-lain', kategori: 'Beban', saldoNormal: 'Debit' }
    },

    dataJurnal: [],
    dataSaldoAwal: [],
    bankCoaById: {},
    journalWarnings: [],
    currentMonth: new Date().toISOString().slice(0, 7),

    render: function() {
        var html = '<div class="page-enter max-w-7xl">';
        html += '  <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-6">';
        html += '    <div><h2 class="text-xl font-bold text-gray-800 dark:text-white">Akuntansi & Keuangan</h2>';
        html += '    <p class="text-sm text-slate-500 dark:text-slate-400">Sistem pencatatan double-entry standar SAK</p></div>';
        html += '    <div class="flex items-center gap-2 flex-wrap">';
        html += '      <button onclick="AppKeuanganAkuntansi.buatSnapshotPersediaan()" class="bg-emerald-600 text-white text-sm px-3 py-1.5 rounded-md font-medium">Catat Snapshot Stok</button>';
        html += '      <div class="flex items-center gap-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg p-1">';
        html += '      <input type="month" id="filter-bulan-akuntansi" value="' + this.currentMonth + '" class="px-3 py-1.5 bg-transparent dark:text-white text-sm rounded-md outline-none">';
        html += '      <button onclick="AppKeuanganAkuntansi.init()" class="bg-primary-600 text-white text-sm px-4 py-1.5 rounded-md font-medium">Tampilkan</button>';
        html += '      </div>';
        html += '    </div>';
        html += '  </div>';
        
        html += '<div class="flex gap-1 mb-4 bg-slate-100 dark:bg-slate-800 rounded-lg p-1 overflow-x-auto">';
        var tabs = [
            {id:'jurnal', label:'Jurnal Umum'}, {id:'bukuBesar', label:'Buku Besar'}, 
            {id:'neracaSaldo', label:'Neraca Saldo'}, {id:'labaRugi', label:'Laba Rugi'}, 
            {id:'neraca', label:'Neraca'}, {id:'penutup', label:'Jurnal Penutup'}, {id:'saldoAwal', label:'Saldo Awal'}
        ];
        tabs.forEach(function(t) {
            html += '<button onclick="AppKeuanganAkuntansi.switchTab(\'' + t.id + '\')" id="tab-' + t.id + '" class="flex-1 min-w-max py-2 px-4 text-sm rounded-md text-slate-500 font-medium hover:text-primary-600">' + t.label + '</button>';
        });
        html += '</div>';

        html += '  <div id="akuntansi-content"><div class="flex justify-center py-20"><div class="spinner"></div></div></div>';
        html += '</div>';
        return html;
    },

    init: function() {
        var role = window.currentRole || 'apotek';
        if (role !== 'keuangan' && role !== 'psa') {
            var container = document.getElementById('akuntansi-content') || document.getElementById('app-content');
            if (container) {
                container.innerHTML = '<div class="p-8 text-center text-red-500 font-bold bg-white dark:bg-slate-800 rounded-xl border">Akses Ditolak: Halaman Akuntansi khusus Keuangan/PSA.</div>';
            }
            return;
        }

        var self = this;
        var monthInput = document.getElementById('filter-bulan-akuntansi');
        if (!monthInput) return;
        this.currentMonth = monthInput.value;
        var bulan = this.currentMonth;
        // Buku baru dimulai pada cutoff 1 Januari 2027. Neraca dan buku besar
        // perlu seluruh mutasi sejak cutoff sampai akhir bulan laporan.
        var startDate = '2027-01-01';
        
        // FIX #1: Tanggal akhir bulan dinamis
        var parts = bulan.split('-');
        var y = parseInt(parts[0], 10);
        var m = parseInt(parts[1], 10);
        var lastDay = new Date(y, m, 0).getDate();
        var endDate = parts[0] + '-' + parts[1] + '-' + String(lastDay).padStart(2, '0');

        var pTrx = db.collection('transaksi').where('tanggal', '>=', startDate).where('tanggal', '<=', endDate).get();
        var pKasKeluar = db.collection('kasKeluar').where('status', '==', 'approved').where('tanggal', '>=', startDate).where('tanggal', '<=', endDate).get();
        // Hindari composite-index requirement (status + rentang tanggal):
        // query rentang tanggal saja, lalu saring status setelah dokumen terbaca.
        var pRetur = db.collection('retur').where('tanggal', '>=', startDate).where('tanggal', '<=', endDate).get().catch(function(error) {
            console.error('[Akuntansi] Gagal membaca koleksi retur pemasok:', error && error.code, error && error.message);
            return {sourceUnavailable:true, error:error};
        });
        // BUG FIX PENTING: modul Pembelian (js/apotek/pembelian.js) menyimpan datanya ke collection
        // 'pembelian', BUKAN 'pembelianStok'. Sebelumnya query ini SELALU kosong sehingga transaksi
        // pembelian obat tidak pernah tercatat di jurnal akuntansi.
        var pBeliStok = db.collection('pembelian').where('tanggal', '>=', startDate).where('tanggal', '<=', endDate).get();
        // BUG FIX PENTING: modul Payroll (js/keuangan/payroll.js) menyimpan tiap karyawan sebagai
        // dokumen terpisah di collection 'payrollHistory' (field 'bulan'), BUKAN di 'penggajian'
        // dengan struktur array 'dataPenggajian'. Sebelumnya beban gaji TIDAK PERNAH masuk jurnal.
        var pGaji = db.collection('payrollHistory').where('bulan', '>=', '2027-01').where('bulan', '<=', bulan).get();
        var pJurnalManual = db.collection('jurnalManual').where('tanggal', '>=', startDate).where('tanggal', '<=', endDate).get();
        // Schema aktual lama berisi kasUtama/rekeningBank dan tidak memiliki periode.
        // Baca semua dokumen, tetapi jangan mengarang tanggal efektifnya.
        var pSaldoAwal = db.collection('saldoAwal').get();
        // INTEGRASI: pendapatan non-operasional (modul Pendapatan Lain - sewa, bunga bank, komisi, dll)
        // agar ikut dijurnal otomatis ke akun 4-1500 Pendapatan Lain-lain, bukan hanya tersimpan
        // di halamannya sendiri.
        var pPendapatanLain = db.collection('pendapatanLain').where('tanggal', '>=', startDate).where('tanggal', '<=', endDate).get();
        var pMutasi = db.collection('mutasiSaldo').where('tanggal', '>=', startDate).where('tanggal', '<=', endDate).get().catch(function(error) { return {sourceUnavailable:true, error:error}; });
        var pTHRPenyisihan = db.collection('thrPenyisihan').where('tanggal', '>=', startDate).where('tanggal', '<=', endDate).get().catch(function(error) { return {sourceUnavailable:true, error:error}; });
        var pTHRPembayaran = db.collection('thrPembayaranHistory').where('createdAt', '>=', firebase.firestore.Timestamp.fromDate(new Date(startDate + 'T00:00:00'))).where('createdAt', '<=', firebase.firestore.Timestamp.fromDate(new Date(endDate + 'T23:59:59'))).get().catch(function(error) { return {sourceUnavailable:true, error:error}; });
        var pStockOpname = db.collection('stockOpnameHistory').where('tanggal', '>=', startDate).where('tanggal', '<=', endDate).get().catch(function(error) { return {sourceUnavailable:true, error:error}; });
        var pRekeningSaldo = db.collection('rekeningSaldo').get().catch(function(error) { return {sourceUnavailable:true, error:error}; });
        Promise.all([pTrx, pKasKeluar, pBeliStok, pGaji, pJurnalManual, pSaldoAwal, pPendapatanLain, pMutasi, pTHRPembayaran, pTHRPenyisihan, pRetur, pStockOpname, pRekeningSaldo]).then(function(results) {
            self.dataJurnal = [];
            self.dataSaldoAwal = [];
            // MEMO (bukan bagian jurnal resmi): simpan transaksi mentah bulan berjalan supaya
            // Laba Rugi bisa menampilkan estimasi modal/bahan tindakan sebagai catatan kaki --
            // lihat penjelasan di renderLabaRugi().
            self.dataTransaksiBulanIni = [];
            results[0].forEach(function(doc) { var d = doc.data(); if (String(d.tanggal || '').slice(0, 7) === bulan) self.dataTransaksiBulanIni.push(d); });

            // FIX #2: Saldo Awal dipisah, tidak masuk dataJurnal
            results[5].forEach(function(doc) {
                var d = doc.data(); d.id = doc.id;
                self.dataSaldoAwal.push(d);
            });
            self.journalWarnings = [];
            [
                ['retur pemasok', results[10]], ['mutasi saldo', results[7]],
                ['pembayaran THR', results[8]], ['penyisihan THR', results[9]],
                ['stock opname', results[11]]
            ].forEach(function(source) {
                if (source[1] && source[1].sourceUnavailable) {
                    var sourceErrorCode = source[1].error && source[1].error.code;
                    self.journalWarnings.push('Sumber ' + source[0] + ' gagal dibaca; cakupan jurnal belum lengkap.' + (sourceErrorCode ? ' Kode: ' + sourceErrorCode + '.' : ''));
                }
            });
            var openingBook = self.dataSaldoAwal.find(function(row) { return row && row.schemaVersion === 2 && row.jenis === 'pembukaan_buku' && row.status === 'posted'; });
            self.bankCoaById = openingBook && openingBook.rekeningBankCoa ? openingBook.rekeningBankCoa : {};
            Object.keys(self.bankCoaById).forEach(function(id) {
                var code = self.bankCoaById[id];
                if (!/^1-12(?:1[0-9]|[2-9][0-9])$/.test(String(code || ''))) return;
                var name = openingBook.rekeningBankNama && openingBook.rekeningBankNama[id] || ('Rekening Bank ' + id);
                self.COA[code] = { nama: name, kategori: 'Aset', saldoNormal: 'Debit' };
            });
            if (results[12] && results[12].sourceUnavailable) self.journalWarnings.push('Daftar rekening bank gagal dibaca; pemetaan COA bank belum lengkap.');
            else if (results[12] && results[12].forEach) results[12].forEach(function(doc) {
                var account = doc.data() || {};
                if (account.tipe !== 'bank') return;
                var code = self.bankCoaById[doc.id] || account.kodeAkun;
                if (!/^1-12(?:1[0-9]|[2-9][0-9])$/.test(String(code || ''))) return;
                self.bankCoaById[doc.id] = code;
                self.COA[code] = { nama: account.nama || account.bank || ('Rekening Bank ' + doc.id), kategori: 'Aset', saldoNormal: 'Debit' };
            });

            // Jurnal Otomatis Transaksi Penjualan
            results[0].forEach(function(doc) {
                var t = doc.data();
                var sale = MesinKeuangan.normalizeSale(t);
                var omzetNonPPN = sale.nontaxableSales;
                var omzetPPNGross = sale.taxableSales;
                var hppNonPPN = sale.nontaxableHpp;
                var hppPPN = sale.taxableHpp;
                var ppnKeluaran = sale.outputTax;
                var omzetPPNNeto = omzetPPNGross - ppnKeluaran;
                var pendapatanJasa = (t.totalTindakan || 0) + (t.totalRacik || 0) + (t.jasaResep || 0);
                var totalKreditSementara = omzetNonPPN + omzetPPNNeto + ppnKeluaran + pendapatanJasa;
                var selisih = (Number(t.totalAkhir) || 0) - totalKreditSementara;
                var pembulatanSumber = Number(t.pembulatan) || 0;
                if (sale.warnings.length || selisih !== pembulatanSumber) {
                    self.journalWarnings.push('Transaksi ' + doc.id + ': item, PPN, atau pembulatan tidak cocok dengan total sumber; jurnal tidak dibuat.');
                    return;
                }
                var kasBank = MesinKeuangan.paymentCoaCode(t, self.bankCoaById, 'incoming');
                if (!kasBank) { self.journalWarnings.push('Transaksi ' + (doc.id || '-') + ': metode transfer tidak memiliki rekening bank tujuan yang terverifikasi; jurnal tidak dibuat.'); return; }

                self.dataJurnal.push({ tanggal: t.tanggal, keterangan: 'Penjualan ' + t.tipe, akunDebit: kasBank, akunKredit: '', debit: t.totalAkhir || 0, kredit: 0, sourceId: doc.id, sourceCollection: 'transaksi', isManual: false, tipeJurnal: 'Otomatis' });
                if (omzetNonPPN > 0) self.dataJurnal.push({ tanggal: t.tanggal, keterangan: 'Penjualan Obat Non-PPN', akunDebit: '', akunKredit: '4-1100', debit: 0, kredit: omzetNonPPN, sourceId: doc.id, sourceCollection: 'transaksi', isManual: false, tipeJurnal: 'Otomatis' });
                if (omzetPPNNeto > 0) self.dataJurnal.push({ tanggal: t.tanggal, keterangan: 'Penjualan Obat PPN', akunDebit: '', akunKredit: '4-1200', debit: 0, kredit: omzetPPNNeto, sourceId: doc.id, sourceCollection: 'transaksi', isManual: false, tipeJurnal: 'Otomatis' });
                if (ppnKeluaran > 0) self.dataJurnal.push({ tanggal: t.tanggal, keterangan: 'PPN Keluaran', akunDebit: '', akunKredit: '2-1200', debit: 0, kredit: ppnKeluaran, sourceId: doc.id, sourceCollection: 'transaksi', isManual: false, tipeJurnal: 'Otomatis' });
                if (pendapatanJasa > 0) {
                    self.dataJurnal.push({ tanggal: t.tanggal, keterangan: 'Pendapatan Tindakan Medis', akunDebit: '', akunKredit: '4-1300', debit: 0, kredit: t.totalTindakan || 0, sourceId: doc.id, sourceCollection: 'transaksi', isManual: false, tipeJurnal: 'Otomatis' });
                    self.dataJurnal.push({ tanggal: t.tanggal, keterangan: 'Pendapatan Jasa Resep/Racik', akunDebit: '', akunKredit: '4-1400', debit: 0, kredit: (t.totalRacik || 0) + (t.jasaResep || 0), sourceId: doc.id, sourceCollection: 'transaksi', isManual: false, tipeJurnal: 'Otomatis' });
                }

                // Pembulatan hanya diposting bila sama persis dengan field pembulatan sumber.
                if (selisih > 0) self.dataJurnal.push({ tanggal: t.tanggal, keterangan: 'Pendapatan Pembulatan', akunDebit: '', akunKredit: '4-1500', debit: 0, kredit: selisih, sourceId: doc.id, sourceCollection: 'transaksi', isManual: false, tipeJurnal: 'Otomatis' });
                else if (selisih < 0) self.dataJurnal.push({ tanggal: t.tanggal, keterangan: 'Beban Pembulatan', akunDebit: '5-3000', akunKredit: '', debit: Math.abs(selisih), kredit: 0, sourceId: doc.id, sourceCollection: 'transaksi', isManual: false, tipeJurnal: 'Otomatis' });

                // Jurnal HPP
                if (hppNonPPN > 0) {
                    self.dataJurnal.push({ tanggal: t.tanggal, keterangan: 'HPP Obat Non-PPN', akunDebit: '5-1100', akunKredit: '', debit: hppNonPPN, kredit: 0, sourceId: doc.id, sourceCollection: 'transaksi', isManual: false, tipeJurnal: 'Otomatis' });
                    self.dataJurnal.push({ tanggal: t.tanggal, keterangan: 'Kredit Persediaan Non-PPN', akunDebit: '', akunKredit: '1-1400', debit: 0, kredit: hppNonPPN, sourceId: doc.id, sourceCollection: 'transaksi', isManual: false, tipeJurnal: 'Otomatis' });
                }
                if (hppPPN > 0) {
                    self.dataJurnal.push({ tanggal: t.tanggal, keterangan: 'HPP Obat PPN', akunDebit: '5-1200', akunKredit: '', debit: hppPPN, kredit: 0, sourceId: doc.id, sourceCollection: 'transaksi', isManual: false, tipeJurnal: 'Otomatis' });
                    self.dataJurnal.push({ tanggal: t.tanggal, keterangan: 'Kredit Persediaan PPN', akunDebit: '', akunKredit: '1-1410', debit: 0, kredit: hppPPN, sourceId: doc.id, sourceCollection: 'transaksi', isManual: false, tipeJurnal: 'Otomatis' });
                }
            });

            // Jurnal Otomatis Retur Supplier.
            // Nilai persediaan yang keluar harus memakai HPP moving-average saat
            // retur benar-benar dikonfirmasi, bukan harga beli/refund supplier.
            if (results[10] && results[10].forEach) {
                results[10].forEach(function(doc) {
                    var r = doc.data();
                    // Hanya retur yang sudah dikonfirmasi yang membentuk jurnal.
                    if (String(r.status || '').toLowerCase() !== 'dikonfirmasi') return;
                    var ketRetur = 'Retur Supplier - ' + (r.namaObat || r.supplier || '-');

                    if (r.jenisRetur === 'uang') {
                        var nominal = parseFloat(r.totalNilai) || 0;
                        if (nominal <= 0) return;

                        var ppnRetur = r.isPPN ? Math.round(nominal - (nominal / 1.11)) : 0;
                        var nilaiPersediaanRetur = r.nilaiPersediaanRetur !== undefined
                            ? (parseFloat(r.nilaiPersediaanRetur) || 0)
                            : (nominal - ppnRetur);

                        // Hak pengurang hutang supplier diakui saat retur dikonfirmasi,
                        // walaupun kas/refund belum benar-benar diterima.
                        self.dataJurnal.push({
                            tanggal: r.tanggal, keterangan: ketRetur,
                            akunDebit: '2-1100', akunKredit: '',
                            debit: nominal, kredit: 0, sourceId: doc.id, sourceCollection: 'transaksi', isManual: false, tipeJurnal: 'Otomatis'
                        });

                        if (nilaiPersediaanRetur > 0) {
                            self.dataJurnal.push({
                                tanggal: r.tanggal, keterangan: ketRetur + ' - Persediaan',
                                akunDebit: '', akunKredit: r.isPPN ? '1-1410' : '1-1400',
                                debit: 0, kredit: nilaiPersediaanRetur, sourceId: doc.id, sourceCollection: 'transaksi', isManual: false, tipeJurnal: 'Otomatis'
                            });
                        }

                        if (ppnRetur > 0) {
                            self.dataJurnal.push({
                                tanggal: r.tanggal, keterangan: ketRetur + ' - PPN Masukan',
                                akunDebit: '', akunKredit: '1-1510',
                                debit: 0, kredit: ppnRetur, sourceId: doc.id, sourceCollection: 'transaksi', isManual: false, tipeJurnal: 'Otomatis'
                            });
                        }

                        // Karena moving average dapat berbeda dari harga faktur yang
                        // direfund supplier, selisih carrying value vs nilai retur
                        // harus terlihat sebagai laba/rugi penyesuaian persediaan.
                        var totalKreditRetur = nilaiPersediaanRetur + ppnRetur;
                        var selisihRetur = nominal - totalKreditRetur;
                        if (selisihRetur > 0) {
                            self.dataJurnal.push({
                                tanggal: r.tanggal, keterangan: ketRetur + ' - Keuntungan Selisih HPP',
                                akunDebit: '', akunKredit: '4-1600',
                                debit: 0, kredit: selisihRetur, sourceId: doc.id, sourceCollection: 'transaksi', isManual: false, tipeJurnal: 'Otomatis'
                            });
                        } else if (selisihRetur < 0) {
                            self.dataJurnal.push({
                                tanggal: r.tanggal, keterangan: ketRetur + ' - Kerugian Selisih HPP',
                                akunDebit: '5-2600', akunKredit: '',
                                debit: Math.abs(selisihRetur), kredit: 0, sourceId: doc.id, sourceCollection: 'transaksi', isManual: false, tipeJurnal: 'Otomatis'
                            });
                        }
                    }
                });
            }

            // Retur tukar barang: catat pembalikan persediaan keluar, PPN,
            // persediaan barang pengganti, dan perubahan hutang supplier.
            if (results[10] && results[10].forEach) {
                results[10].forEach(function(doc) {
                    var r = doc.data();
                    if (r.jenisRetur !== 'barang') return;

                    var ket = 'Retur Tukar Barang - ' + (r.supplier || '-');
                    var normalizedReturn = MesinKeuangan.normalizeReturn(r);
                    var nilaiKeluar = normalizedReturn.inventoryOut;
                    var nilaiMasuk = normalizedReturn.inventoryIn;
                    var ppnKeluar = normalizedReturn.outputTax;
                    var ppnMasuk = normalizedReturn.replacementInputTax;

                    // Klaim atas barang yang dikembalikan mengurangi hutang supplier.
                    var totalKreditPersediaanKeluar = nilaiKeluar + ppnKeluar;
                    if (totalKreditPersediaanKeluar > 0) {
                        self.dataJurnal.push({
                            tanggal: r.tanggal, keterangan: ket + ' - Pengurang Hutang',
                            akunDebit: '2-1100', akunKredit: '', debit: totalKreditPersediaanKeluar,
                            kredit: 0, sourceId: doc.id, sourceCollection: 'transaksi', isManual: false, tipeJurnal: 'Otomatis'
                        });
                    }

                    if (nilaiKeluar > 0) self.dataJurnal.push({
                        tanggal: r.tanggal, keterangan: ket + ' - Persediaan Keluar',
                        akunDebit: '', akunKredit: '1-1400', debit: 0, kredit: nilaiKeluar,
                        sourceId: doc.id, sourceCollection: 'transaksi', isManual: false, tipeJurnal: 'Otomatis'
                    });
                    if (ppnKeluar > 0) self.dataJurnal.push({
                        tanggal: r.tanggal, keterangan: ket + ' - Pembalikan PPN Masukan',
                        akunDebit: '', akunKredit: '1-1510', debit: 0, kredit: ppnKeluar,
                        sourceId: doc.id, sourceCollection: 'transaksi', isManual: false, tipeJurnal: 'Otomatis'
                    });

                    // Barang pengganti diperlakukan sebagai pembelian stok.
                    if (nilaiMasuk > 0) self.dataJurnal.push({
                        tanggal: r.tanggal, keterangan: ket + ' - Persediaan Masuk',
                        akunDebit: '1-1400', akunKredit: '', debit: nilaiMasuk,
                        kredit: 0, sourceId: doc.id, sourceCollection: 'transaksi', isManual: false, tipeJurnal: 'Otomatis'
                    });
                    if (ppnMasuk > 0) self.dataJurnal.push({
                        tanggal: r.tanggal, keterangan: ket + ' - PPN Masukan Barang Pengganti',
                        akunDebit: '1-1510', akunKredit: '', debit: ppnMasuk,
                        kredit: 0, sourceId: doc.id, sourceCollection: 'transaksi', isManual: false, tipeJurnal: 'Otomatis'
                    });

                    // Selisih nilai faktur supplier menjadi perubahan hutang supplier.
                    // Jika nilai barang masuk lebih besar, hutang bertambah; jika lebih kecil,
                    // hutang berkurang. Selisih HPP vs nilai klaim tetap terlihat sebagai
                    // laba/rugi penyesuaian persediaan.
                    var selisihHutang = parseFloat(r.selisih) || 0;
                    var nilaiNetKeluarFaktur = (parseFloat(r.totalNilaiKeluar) || 0) - ppnKeluar;
                    var selisihHPPKeluar = nilaiNetKeluarFaktur - nilaiKeluar;
                    if (selisihHPPKeluar > 0) self.dataJurnal.push({
                        tanggal: r.tanggal, keterangan: ket + ' - Keuntungan Selisih HPP',
                        akunDebit: '', akunKredit: '4-1600', debit: 0, kredit: selisihHPPKeluar,
                        sourceId: doc.id, sourceCollection: 'transaksi', isManual: false, tipeJurnal: 'Otomatis'
                    });
                    else if (selisihHPPKeluar < 0) self.dataJurnal.push({
                        tanggal: r.tanggal, keterangan: ket + ' - Kerugian Selisih HPP',
                        akunDebit: '5-2600', akunKredit: '', debit: Math.abs(selisihHPPKeluar), kredit: 0,
                        sourceId: doc.id, sourceCollection: 'transaksi', isManual: false, tipeJurnal: 'Otomatis'
                    });

                    // Selisih yang dipilih pada retur tetap menjadi hutang/penyelesaian supplier.
                    // Jurnal kas keluar/mutasi hutang akan menangani pembayaran aktual.
                    if (selisihHutang !== 0) {
                        self.dataJurnal.push({
                            tanggal: r.tanggal,
                            keterangan: ket + ' - Selisih Supplier',
                            akunDebit: selisihHutang < 0 ? '2-1100' : '',
                            akunKredit: selisihHutang > 0 ? '2-1100' : '',
                            debit: selisihHutang < 0 ? Math.abs(selisihHutang) : 0,
                            kredit: selisihHutang > 0 ? selisihHutang : 0,
                            sourceId: doc.id, sourceCollection: 'transaksi', isManual: false, tipeJurnal: 'Otomatis'
                        });
                    }
                });
            }

            // Jurnal pembelian hanya diposting bila nilai persediaan, pajak, pembayaran,
            // dan utang dapat direkonsiliasi ke dokumen sumber.
            results[2].forEach(function(doc) {
                var b = Object.assign({id:doc.id}, doc.data());
                // Rincian utang saldo awal hanya subledger; saldo kontrol sudah ada di opening book.
                // Jangan membuat jurnal pembelian/stok kedua kali dari dokumen rincian ini.
                if (b.sumberHutang === 'saldo_awal') return;
                var purchase = MesinKeuangan.normalizePurchase(b);
                var status = String(b.statusPelunasan || b.status || '').toLowerCase();
                if (status === 'menunggu_approve') return;
                var valNonPPN = purchase.nontaxableValue;
                var valPersediaanPPN = purchase.taxableNet;
                var ppnMasukan = purchase.inputTax;
                var totalDebit = valNonPPN + valPersediaanPPN + ppnMasukan;
                var total = purchase.amount;
                if (!purchase.date || total <= 0 || purchase.warnings.length || Math.abs(totalDebit - total) > 0.000001) {
                    self.journalWarnings.push('Pembelian ' + doc.id + ': tanggal, nominal, klasifikasi barang, atau PPN belum cukup untuk membentuk jurnal yang terverifikasi.');
                    return;
                }
                var paidAmount = purchase.isCredit ? 0 : purchase.paidAmount;
                var unpaidAmount = purchase.isCredit ? total : purchase.unpaidAmount;
                if (paidAmount < 0 || unpaidAmount < 0 || paidAmount + unpaidAmount !== total) {
                    self.journalWarnings.push('Pembelian ' + doc.id + ': nominal dibayar dan sisa utang tidak cocok dengan total faktur.');
                    return;
                }
                var paidCode = paidAmount > 0 ? MesinKeuangan.paymentCoaCode(b, self.bankCoaById, 'outgoing') : null;
                if (paidAmount > 0 && !paidCode) {
                    self.journalWarnings.push('Pembelian ' + doc.id + ': rekening sumber pembayaran tidak teridentifikasi; jurnal belum dibuat.');
                    return;
                }
                var debitLines = [];
                if (valNonPPN > 0) debitLines.push({akun:'1-1400', jumlah:valNonPPN, keterangan:'Beli Stok Non-PPN'});
                if (valPersediaanPPN > 0) debitLines.push({akun:'1-1410', jumlah:valPersediaanPPN, keterangan:'Beli Stok PPN'});
                if (ppnMasukan > 0) debitLines.push({akun:'1-1510', jumlah:ppnMasukan, keterangan:'PPN Masukan'});
                var creditLines = [];
                if (paidAmount > 0) creditLines.push({akun:paidCode, jumlah:paidAmount, keterangan:'Pembayaran ke Supplier'});
                if (unpaidAmount > 0) creditLines.push({akun:'2-1100', jumlah:unpaidAmount, keterangan:'Pengakuan Hutang Supplier'});
                var creditTotal = creditLines.reduce(function(sum, line) { return sum + line.jumlah; }, 0);
                if (Math.abs(totalDebit - creditTotal) > 0.000001) {
                    self.journalWarnings.push('Pembelian ' + doc.id + ': jurnal debit-kredit tidak seimbang; jurnal belum dibuat.');
                    return;
                }
                debitLines.forEach(function(line) {
                    self.dataJurnal.push({id:'pembelian:' + doc.id + ':' + line.akun, sourceId:doc.id, sourceCollection:'pembelian', tanggal:purchase.date, keterangan:line.keterangan, akunDebit:line.akun, akunKredit:'', debit:line.jumlah, kredit:0, isManual:false, tipeJurnal:'Otomatis'});
                });
                creditLines.forEach(function(line) {
                    self.dataJurnal.push({id:'pembelian:' + doc.id + ':' + line.akun, sourceId:doc.id, sourceCollection:'pembelian', tanggal:purchase.date, keterangan:line.keterangan, akunDebit:'', akunKredit:line.akun, debit:0, kredit:line.jumlah, isManual:false, tipeJurnal:'Otomatis'});
                });
            });

            // Jurnal otomatis penyesuaian persediaan dari Stock Opname.
            // Nilai selisih memakai HPP tersimpan pada saat opname diajukan.
            if (results[11] && results[11].forEach) {
                results[11].forEach(function(doc) {
                    var req = doc.data();
                    (req.items || []).forEach(function(it) {
                        var nilai = Math.abs(parseFloat(it.nilaiSelisih) || 0);
                        if (nilai <= 0) return;
                        var ket = 'Penyesuaian Persediaan - Stock Opname - ' + (it.namaObat || it.obatId || '-');
                        if ((it.selisih || 0) > 0) {
                            self.dataJurnal.push({ tanggal: req.tanggal, keterangan: ket, akunDebit: (it.isPPN !== false ? '1-1410' : '1-1400'), akunKredit: '', debit: nilai, kredit: 0, isManual: false, tipeJurnal: 'Otomatis' });
                            self.dataJurnal.push({ tanggal: req.tanggal, keterangan: ket, akunDebit: '', akunKredit: '4-1600', debit: 0, kredit: nilai, isManual: false, tipeJurnal: 'Otomatis' });
                        } else {
                            self.dataJurnal.push({ tanggal: req.tanggal, keterangan: ket, akunDebit: '5-2600', akunKredit: '', debit: nilai, kredit: 0, isManual: false, tipeJurnal: 'Otomatis' });
                            self.dataJurnal.push({ tanggal: req.tanggal, keterangan: ket, akunDebit: '', akunKredit: (it.isPPN ? '1-1410' : '1-1400'), debit: 0, kredit: nilai, isManual: false, tipeJurnal: 'Otomatis' });
                        }
                    });
                });
            }

            // Jurnal Pengeluaran Kas: akun sumber wajib eksplisit; saldo tidak boleh
            // diarahkan otomatis ke kas tunai saat metode pembayaran tidak diketahui.
            results[1].forEach(function(doc) {
                var p = Object.assign({id:doc.id}, doc.data());
                if (p.kategori === 'gaji' || p.kategori === 'tunjangan' || p.tipeArusKas === 'thr_payroll' || p.tipeArusKas === 'thr_payroll_dana_thr') return;
                var sourceCode = MesinKeuangan.paymentCoaCode(p, self.bankCoaById, 'outgoing');
                if (!sourceCode) {
                    self.journalWarnings.push('Pengeluaran ' + doc.id + ': sumber kas/QRIS/rekening bank tidak dapat dipetakan; jurnal tidak dibuat.');
                    return;
                }
                if (p.tipeArusKas === 'pelunasan_hutang') {
                    var debtAmount = Number(p.jumlah) || 0;
                    if (!p.tanggal || debtAmount <= 0) {
                        self.journalWarnings.push('Pembayaran utang ' + doc.id + ': tanggal atau nominal tidak valid.');
                        return;
                    }
                    var debtAccount = self.COA[p.akunHutang] ? p.akunHutang : '2-1100';
                    self.dataJurnal.push({ id:'kasKeluar:' + doc.id + ':' + debtAccount, sourceId:doc.id, sourceCollection:'kasKeluar', tanggal:p.tanggal, keterangan:p.keterangan || 'Pelunasan Hutang Supplier', akunDebit:debtAccount, akunKredit:'', debit:debtAmount, kredit:0, isManual:false, tipeJurnal:'Otomatis' });
                    self.dataJurnal.push({ id:'kasKeluar:' + doc.id + ':' + sourceCode, sourceId:doc.id, sourceCollection:'kasKeluar', tanggal:p.tanggal, keterangan:'Kas/Bank Keluar - Pelunasan Hutang', akunDebit:'', akunKredit:sourceCode, debit:0, kredit:debtAmount, isManual:false, tipeJurnal:'Otomatis' });
                    return;
                }
                var expenseAmount = Number(p.jumlah) || 0;
                var expenseAccount = p.akunDebit;
                if (!expenseAccount) {
                    var category = String(p.kategori || '').toLowerCase();
                    if (category.indexOf('operasional') >= 0) expenseAccount = '5-2300';
                    else if (category.indexOf('perlengkapan') >= 0 || category.indexOf('atk') >= 0) expenseAccount = '1-1500';
                    else if (category.indexOf('peralatan medis') >= 0) expenseAccount = '1-2100';
                    else if (category.indexOf('peralatan apotek') >= 0 || category.indexOf('furniture') >= 0) expenseAccount = '1-2200';
                    else if (category.indexOf('lain') >= 0) expenseAccount = '5-3000';
                }
                if (!p.tanggal || expenseAmount <= 0 || !expenseAccount || !self.COA[expenseAccount]) {
                    self.journalWarnings.push('Pengeluaran ' + doc.id + ': tanggal, nominal, atau akun debit tidak lengkap; jurnal tidak dibuat.');
                    return;
                }
                self.dataJurnal.push({ id:'kasKeluar:' + doc.id + ':' + expenseAccount, sourceId:doc.id, sourceCollection:'kasKeluar', tanggal:p.tanggal, keterangan:p.keterangan || 'Pengeluaran', akunDebit:expenseAccount, akunKredit:'', debit:expenseAmount, kredit:0, isManual:false, tipeJurnal:'Otomatis' });
                self.dataJurnal.push({ id:'kasKeluar:' + doc.id + ':' + sourceCode, sourceId:doc.id, sourceCollection:'kasKeluar', tanggal:p.tanggal, keterangan:'Kas Keluar', akunDebit:'', akunKredit:sourceCode, debit:0, kredit:expenseAmount, isManual:false, tipeJurnal:'Otomatis' });
            });

            // Jurnal payroll dikelompokkan menurut periode pada dokumen, bukan
            // menurut bulan yang sedang dipilih. Ini mencegah payroll historis
            // salah ditempatkan di akhir bulan laporan saat cakupan query diperluas.
            var payrollByMonth = {};
            results[3].forEach(function(doc) {
                var g = doc.data();
                var payrollMonth = String(g.bulan || g.periode || bulan).slice(0, 7);
                if (!/^\d{4}-\d{2}$/.test(payrollMonth) || !MesinKeuangan.periodEndDate(payrollMonth)) return;
                var bucket = payrollByMonth[payrollMonth] || (payrollByMonth[payrollMonth] = {
                    gajiPokok: 0, tunjanganJasa: 0, kasPayroll: 0, paymentsByAccount: {}, potKasbon: 0, potWisata: 0, thr: 0, accountMissing: false, sourceIds: []
                });
                bucket.sourceIds.push(doc.id);
                var gajiPokok = g.gajiPokok || 0;
                var normalizedPayroll = MesinKeuangan.normalizePayroll(g);
                bucket.gajiPokok += gajiPokok;
                bucket.tunjanganJasa += Math.max(0, normalizedPayroll.grossExpense - gajiPokok);
                bucket.kasPayroll += normalizedPayroll.cashPaid;
                if (normalizedPayroll.cashPaid > 0) {
                    var payrollAccount = MesinKeuangan.paymentCoaCode(g, self.bankCoaById, 'outgoing');
                    if (!payrollAccount) bucket.accountMissing = true;
                    else bucket.paymentsByAccount[payrollAccount] = (bucket.paymentsByAccount[payrollAccount] || 0) + normalizedPayroll.cashPaid;
                }
                bucket.potKasbon += g.potKasbon || 0;
                bucket.potWisata += g.potWisata || 0;
                bucket.thr += g.thrBulanIni || 0;
            });
            Object.keys(payrollByMonth).sort().forEach(function(payrollMonth) {
                var bucket = payrollByMonth[payrollMonth];
                var tglPenggajian = MesinKeuangan.periodEndDate(payrollMonth);
                if (bucket.accountMissing) {
                    self.journalWarnings.push('Payroll ' + payrollMonth + ': rekening sumber pembayaran tidak dicatat pada dokumen payroll; jurnal tidak dibuat.');
                    return;
                }
                if (bucket.potKasbon > 0) {
                    self.journalWarnings.push('Payroll ' + payrollMonth + ': potongan kasbon belum dapat ditautkan ke piutang yang benar-benar dibentuk; payroll periode ini belum dijurnal.');
                    return;
                }
                if (bucket.gajiPokok > 0) self.dataJurnal.push({ tanggal: tglPenggajian, keterangan: 'Beban Gaji Pokok Karyawan (' + payrollMonth + ')', akunDebit: '5-2100', akunKredit: '', debit: bucket.gajiPokok, kredit: 0, sourceIds: bucket.sourceIds, sourceCollection:'payrollHistory', isManual: false, tipeJurnal: 'Otomatis' });
                if (bucket.tunjanganJasa > 0) self.dataJurnal.push({ tanggal: tglPenggajian, keterangan: 'Beban Tunjangan & Jasa Pembagian Hasil (' + payrollMonth + ')', akunDebit: '5-2200', akunKredit: '', debit: bucket.tunjanganJasa, kredit: 0, sourceIds: bucket.sourceIds, sourceCollection:'payrollHistory', isManual: false, tipeJurnal: 'Otomatis' });
                Object.keys(bucket.paymentsByAccount).forEach(function(code) {
                    self.dataJurnal.push({ tanggal: tglPenggajian, keterangan: 'Pembayaran Payroll Neto (' + payrollMonth + ')', akunDebit: '', akunKredit: code, debit: 0, kredit: bucket.paymentsByAccount[code], sourceIds: bucket.sourceIds, sourceCollection:'payrollHistory', isManual: false, tipeJurnal: 'Otomatis' });
                });
                if (bucket.potWisata > 0) self.dataJurnal.push({ tanggal: tglPenggajian, keterangan: 'Potongan Wisata - Titipan Karyawan (' + payrollMonth + ')', akunDebit: '', akunKredit: '2-1410', debit: 0, kredit: bucket.potWisata, sourceIds: bucket.sourceIds, sourceCollection:'payrollHistory', isManual: false, tipeJurnal: 'Otomatis' });
                if (bucket.thr > 0) self.dataJurnal.push({ tanggal: tglPenggajian, keterangan: 'Pembentukan Kewajiban THR (' + payrollMonth + ')', akunDebit: '5-2200', akunKredit: '2-1500', debit: bucket.thr, kredit: bucket.thr, sourceIds: bucket.sourceIds, sourceCollection:'payrollHistory', isManual: false, tipeJurnal: 'Otomatis' });
            });

            // Mutasi Dana THR: penyisihan menambah aset 1-1600, pembayaran menguranginya.
            // Penyisihan = Debit Dana THR, Kredit Kas/Bank.
            // Pembayaran = Debit Hutang THR, Kredit Dana THR.
            if (results[9] && results[9].forEach) {
                results[9].forEach(function(doc) {
                    var p = doc.data();
                    var nominal = Math.abs(parseFloat(p.jumlah) || 0);
                    if (nominal <= 0) return;
                    var jenis = p.jenis || 'penyisihan';
                    var tgl = p.tanggal || endDate;
                    if (jenis === 'pembayaran' || p.arah === 'keluar') {
                        var ketBayarDana = 'Pembayaran THR dari Dana THR - ' + (p.namaKaryawan || '-');
                        self.dataJurnal.push({ tanggal: tgl, keterangan: ketBayarDana, akunDebit: '2-1500', akunKredit: '', debit: nominal, kredit: 0, isManual: false, tipeJurnal: 'Otomatis' });
                        self.dataJurnal.push({ tanggal: tgl, keterangan: ketBayarDana, akunDebit: '', akunKredit: '1-1600', debit: 0, kredit: nominal, isManual: false, tipeJurnal: 'Otomatis' });
                    } else {
                        var sourceRow = Object.assign({}, p, {akunSumberId:p.akunSumberId || p.rekeningId || p.akunSumber});
                        var akunSumber = MesinKeuangan.paymentCoaCode(sourceRow, self.bankCoaById, 'outgoing');
                        if (!akunSumber) {
                            self.journalWarnings.push('Penyisihan THR ' + doc.id + ': sumber kas/QRIS/rekening bank belum terverifikasi.');
                            return;
                        }
                        var ket = 'Penyisihan Dana THR - ' + (p.keterangan || 'Pemindahan dana THR');
                        self.dataJurnal.push({ sourceId:doc.id, sourceCollection:'thrPenyisihan', tanggal: tgl, keterangan: ket, akunDebit: '1-1600', akunKredit: '', debit: nominal, kredit: 0, isManual: false, tipeJurnal: 'Otomatis' });
                        self.dataJurnal.push({ sourceId:doc.id, sourceCollection:'thrPenyisihan', tanggal: tgl, keterangan: ket, akunDebit: '', akunKredit: akunSumber, debit: 0, kredit: nominal, isManual: false, tipeJurnal: 'Otomatis' });
                    }
                });
            }

            // Histori pembayaran THR dipakai untuk rekonsiliasi. Jurnal pembayaran sudah
            // dibuat dari mutasi thrPenyisihan agar aset Dana THR otomatis berkurang satu kali.
            if (results[8] && results[8].forEach) results[8].forEach(function(doc) {
                var h = doc.data();
                var nominal = h.jumlah || 0;
                if (nominal > 0 && h.sumberDana !== '1-1600') {
                    var tgl = h.tanggalBayar || (h.createdAt && h.createdAt.toDate ? h.createdAt.toDate().toISOString().slice(0, 10) : endDate);
                    var thrSourceRow = Object.assign({}, h, {akunSumberId:h.akunSumberId || h.rekeningId || h.sumberDana});
                    var thrSourceCode = MesinKeuangan.paymentCoaCode(thrSourceRow, self.bankCoaById, 'outgoing');
                    if (!thrSourceCode) {
                        self.journalWarnings.push('Pembayaran THR ' + doc.id + ': sumber rekening tidak teridentifikasi.');
                        return;
                    }
                    self.dataJurnal.push({ sourceId:doc.id, sourceCollection:'thrPembayaranHistory', tanggal: tgl, keterangan: 'Pembayaran THR - ' + (h.namaKaryawan || '-'), akunDebit: '2-1500', akunKredit: '', debit: nominal, kredit: 0, isManual: false, tipeJurnal: 'Otomatis' });
                    self.dataJurnal.push({ sourceId:doc.id, sourceCollection:'thrPembayaranHistory', tanggal: tgl, keterangan: 'Kas Keluar Pembayaran THR', akunDebit: '', akunKredit: thrSourceCode, debit: 0, kredit: nominal, isManual: false, tipeJurnal: 'Otomatis' });
                }
            });

            // INTEGRASI: Jurnal Otomatis Pendapatan Lain (modul Pendapatan Lain - sewa, bunga bank,
            // komisi, dll). Dicatat sebagai Kas masuk (Debit 1-1100) & Kredit 4-1500 Pendapatan Lain-lain,
            // supaya angkanya ikut muncul di Buku Besar, Neraca Saldo, Laba Rugi & Neraca.
            results[6].forEach(function(doc) {
                var p = Object.assign({id:doc.id}, doc.data());
                var amount = Number(p.jumlah) || 0;
                var targetCode = MesinKeuangan.paymentCoaCode(p, self.bankCoaById, 'incoming');
                if (!p.tanggal || amount <= 0 || !targetCode) {
                    self.journalWarnings.push('Pendapatan lain ' + doc.id + ': tanggal, nominal, atau rekening penerimaan belum terverifikasi; jurnal tidak dibuat.');
                    return;
                }
                var ketKategori = self.katLabelPendapatanLain(p.kategori);
                self.dataJurnal.push({ id:'pendapatanLain:' + doc.id + ':' + targetCode, sourceId:doc.id, sourceCollection:'pendapatanLain', tanggal:p.tanggal, keterangan:'Pendapatan Lain: ' + ketKategori + (p.keterangan ? ' - ' + p.keterangan : ''), akunDebit:targetCode, akunKredit:'', debit:amount, kredit:0, isManual:false, tipeJurnal:'Otomatis' });
                self.dataJurnal.push({ id:'pendapatanLain:' + doc.id + ':4-1500', sourceId:doc.id, sourceCollection:'pendapatanLain', tanggal:p.tanggal, keterangan:'Pendapatan Lain: ' + ketKategori, akunDebit:'', akunKredit:'4-1500', debit:0, kredit:amount, isManual:false, tipeJurnal:'Otomatis' });
            });

            // INTEGRASI: Jurnal Otomatis Mutasi Rekening & Kas (Transfer Antar Rekening)
            if (results[7] && results[7].forEach) {
                results[7].forEach(function(doc) {
                    var m = doc.data();
                    var transfer = MesinKeuangan.normalizeTransfer(m, self.bankCoaById);
                    if (transfer.amount <= 0 || !transfer.date || !transfer.fromCode || !transfer.toCode || transfer.fromCode === transfer.toCode) {
                        self.journalWarnings.push('Mutasi ' + (doc.id || '-') + ': tanggal, nominal, atau kode COA akun sumber/tujuan belum dapat diverifikasi; jurnal tidak dibuat.');
                        return;
                    }

                    var ket = 'Mutasi: ' + transfer.fromName + ' -> ' + transfer.toName + (m.keterangan ? ' (' + m.keterangan + ')' : '');
                    self.dataJurnal.push({ tanggal: transfer.date, keterangan: ket, akunDebit: transfer.toCode, akunKredit: '', debit: transfer.amount, kredit: 0, isManual: false, tipeJurnal: 'Otomatis' });
                    self.dataJurnal.push({ tanggal: transfer.date, keterangan: ket, akunDebit: '', akunKredit: transfer.fromCode, debit: 0, kredit: transfer.amount, isManual: false, tipeJurnal: 'Otomatis' });
                });
            }

            // Jurnal Manual
            results[4].forEach(function(doc) {
                var j = doc.data(); j.id = doc.id; j.isManual = true; j.tipeJurnal = j.isJurnalPenutup ? 'Penutup' : 'Manual';
                self.dataJurnal.push(j);
            });

            self.switchTab('jurnal');
        }).catch(function(err) {
            Utils.toast('Gagal memuat data akuntansi: ' + err.message, 'error');
            console.error(err);
        });
    },


    // Snapshot persediaan dibuat hanya atas tindakan eksplisit Keuangan/PSA,
    // bukan sebagai side-effect setiap kali halaman akuntansi dibuka.
    buatSnapshotPersediaan: function() {
        var role = window.currentRole || '';
        if (role !== 'keuangan' && role !== 'psa') {
            Utils.toast('Akses snapshot persediaan hanya untuk Keuangan/PSA.', 'error');
            return;
        }
        var tanggal = Utils.today();
        db.collection('obat').get().then(function(snapshot) {
            var items = [], totalNilai = 0;
            snapshot.forEach(function(doc) {
                var obat = doc.data() || {};
                var stok = parseFloat(obat.stok) || 0;
                var hpp = parseFloat(obat.hpp) || 0;
                var nilai = stok * hpp;
                if (stok !== 0 || hpp !== 0) {
                    items.push({
                        obatId: doc.id, kodeObat: obat.kodeObat || '',
                        namaObat: obat.namaObat || '-', isPPN: obat.isPPN !== false,
                        stok: stok, hpp: hpp, nilaiPersediaan: Math.round(nilai * 100) / 100
                    });
                    totalNilai += nilai;
                }
            });
            var ref = db.collection('persediaanSnapshot').doc(tanggal);
            return db.runTransaction(function(tx) {
                return tx.get(ref).then(function(existing) {
                    if (existing.exists) return false;
                    tx.set(ref, {
                        tanggal: tanggal,
                        totalItem: items.length,
                        totalQty: items.reduce(function(sum, item) { return sum + item.stok; }, 0),
                        totalNilaiPersediaan: Math.round(totalNilai * 100) / 100,
                        metodePenilaian: 'Moving Average Perpetual',
                        sumber: 'Snapshot manual dari master obat oleh Keuangan/PSA',
                        items: items,
                        createdAt: firebase.firestore.FieldValue.serverTimestamp(),
                        createdByUid: firebase.auth().currentUser ? firebase.auth().currentUser.uid : '',
                        createdByNama: window.currentUserName || 'Keuangan'
                    });
                    return true;
                });
            }).then(function(created) {
                if (created) Utils.toast('Snapshot persediaan ' + tanggal + ' berhasil dicatat.', 'success');
                else Utils.toast('Snapshot tanggal ini sudah ada dan tidak ditimpa.', 'info');
            });
        }).catch(function(error) {
            Utils.toast('Gagal mencatat snapshot persediaan: ' + error.message, 'error');
        });
    },

    // INTEGRASI: label kategori pendapatan lain (mirror dari js/laporan/pendapatanLain.js
    // KATEGORI_OPTIONS, karena modul dimuat terpisah & tidak saling berbagi state).
    katLabelPendapatanLain: function(value) {
        var opts = {
            sewa: 'Pendapatan Sewa', jasa_lain: 'Pendapatan Jasa Lain', bunga_bank: 'Bunga Bank',
            jual_aset: 'Penjualan Aset Bekas', komisi: 'Komisi / Kerjasama', lain: 'Lain-lain'
        };
        return opts[value] || 'Lain-lain';
    },

    switchTab: function(tab) {
        var tabs = ['jurnal', 'bukuBesar', 'neracaSaldo', 'labaRugi', 'neraca', 'penutup', 'saldoAwal'];
        var self = this;
        tabs.forEach(function(t) {
            var btn = document.getElementById('tab-' + t);
            if (btn) {
                btn.className = 'flex-1 min-w-max py-2 px-4 text-sm rounded-md text-slate-500 font-medium hover:text-primary-600';
                if (t === tab) btn.className = 'flex-1 min-w-max py-2 px-4 text-sm rounded-md bg-white dark:bg-slate-700 shadow-sm font-semibold text-primary-600';
            }
        });

        if (tab === 'jurnal') this.renderJurnalUmum();
        else if (tab === 'bukuBesar') this.renderBukuBesar();
        else if (tab === 'neracaSaldo') this.renderNeracaSaldo();
        else if (tab === 'labaRugi') this.renderLabaRugi();
        else if (tab === 'neraca') this.renderNeraca();
        else if (tab === 'penutup') this.renderJurnalPenutup();
        else if (tab === 'saldoAwal') this.renderSaldoAwal();
    },

    // ========== TAB 1: JURNAL UMUM ==========
    renderJurnalUmum: function() {
        var container = document.getElementById('akuntansi-content');
        var html = '<div class="flex justify-end mb-4 gap-2">';
        html += '<button onclick="AppKeuanganAkuntansi.openFormJurnal()" class="bg-primary-600 hover:bg-primary-700 text-white text-sm font-semibold px-4 py-2 rounded-lg flex items-center gap-2"><i data-lucide="plus" class="w-4 h-4"></i> Input Jurnal Manual</button>';
        html += '<button onclick="AppKeuanganAkuntansi.exportJurnalExcel()" class="bg-green-600 hover:bg-green-700 text-white text-sm font-semibold px-4 py-2 rounded-lg flex items-center gap-2"><i data-lucide="file-spreadsheet" class="w-4 h-4"></i> Export Excel</button>';
        html += '</div>';
        if (this.journalWarnings && this.journalWarnings.length) {
            html += '<div class="mb-4 rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900"><strong>Jurnal belum lengkap (' + this.journalWarnings.length + ' transaksi)</strong><ul class="list-disc pl-5 mt-2 space-y-1">' + this.journalWarnings.map(function(warning) { return '<li>' + Utils.escapeHtml(warning) + '</li>'; }).join('') + '</ul></div>';
        }

        html += '<div class="bg-white dark:bg-slate-800 rounded-xl border overflow-hidden overflow-x-auto">';
        html += '<table class="w-full text-xs"><thead><tr class="bg-slate-50 dark:bg-slate-900 text-slate-500 uppercase">';
        html += '<th class="px-3 py-3 text-left">Tanggal</th><th class="px-3 py-3 text-left">Keterangan</th><th class="px-3 py-3 text-left">Akun</th><th class="px-3 py-3 text-right">Debit</th><th class="px-3 py-3 text-right">Kredit</th><th class="px-3 py-3 text-center">Aksi</th>';
        html += '</tr></thead><tbody>';

        var sortedJurnal = this.dataJurnal.slice().sort(function(a,b) { return (a.tanggal || '').localeCompare(b.tanggal || ''); });
        sortedJurnal.forEach(function(j) {
            var namaDebit = j.akunDebit ? (AppKeuanganAkuntansi.COA[j.akunDebit] ? AppKeuanganAkuntansi.COA[j.akunDebit].nama : j.akunDebit) : '';
            var namaKredit = j.akunKredit ? (AppKeuanganAkuntansi.COA[j.akunKredit] ? AppKeuanganAkuntansi.COA[j.akunKredit].nama : j.akunKredit) : '';
            var akunDisplay = namaDebit ? '<span class="text-blue-600 font-medium">' + namaDebit + '</span>' : '<span class="text-purple-600 pl-4">' + namaKredit + '</span>';
            var badgeTipe = j.tipeJurnal === 'Penutup' ? '<span class="text-[10px] bg-red-100 text-red-600 px-1 rounded">Penutup</span>' : '';
            
            html += '<tr class="border-t border-slate-100 dark:border-slate-700">';
            html += '<td class="px-3 py-2 text-slate-500 whitespace-nowrap">' + (j.tanggal || '-') + '</td>';
            html += '<td class="px-3 py-2 text-gray-800 dark:text-white">' + Utils.escapeHtml(j.keterangan || '-') + ' ' + badgeTipe + '</td>';
            html += '<td class="px-3 py-2">' + akunDisplay + '</td>';
            html += '<td class="px-3 py-2 text-right text-slate-600">' + (j.debit > 0 ? Utils.formatRupiah(j.debit) : '-') + '</td>';
            html += '<td class="px-3 py-2 text-right text-slate-600">' + (j.kredit > 0 ? Utils.formatRupiah(j.kredit) : '-') + '</td>';
            html += '<td class="px-3 py-2 text-center">' + (j.isManual ? '<button onclick="AppKeuanganAkuntansi.hapusJurnal(\'' + j.id + '\')" class="text-red-500 hover:underline">Hapus</button>' : '-') + '</td>';
            html += '</tr>';
        });

        html += '</tbody></table></div>';
        container.innerHTML = html;
        lucide.createIcons();
    },

    openFormJurnal: function() {
        var optHtml = '';
        for (var key in this.COA) {
            optHtml += '<option value="' + key + '">' + key + ' - ' + this.COA[key].nama + '</option>';
        }
        var html = '<div class="p-6"><div class="flex items-center justify-between mb-5"><h3 class="text-lg font-semibold">Input Jurnal Manual</h3><button onclick="Utils.closeModal()" class="text-slate-400"><i data-lucide="x" class="w-5 h-5"></i></button></div>';
        html += '<form id="form-jurnal" class="space-y-4">';
        html += '<div class="grid grid-cols-2 gap-4"><div><label class="block text-sm font-medium mb-1">Tanggal *</label><input type="date" id="jr-tanggal" required class="w-full px-3 py-2 border dark:bg-slate-700 dark:text-white rounded-lg text-sm" value="' + Utils.today() + '"></div>'; // FIX: pakai tanggal lokal, bukan UTC
        html += '<div><label class="block text-sm font-medium mb-1">Keterangan *</label><input type="text" id="jr-ket" required class="w-full px-3 py-2 border dark:bg-slate-700 dark:text-white rounded-lg text-sm"></div></div>';
        html += '<div class="grid grid-cols-2 gap-4"><div><label class="block text-sm font-medium mb-1">Akun Debit *</label><select id="jr-debit" class="w-full px-3 py-2 border dark:bg-slate-700 dark:text-white rounded-lg text-sm">' + optHtml + '</select></div>';
        html += '<div><label class="block text-sm font-medium mb-1">Akun Kredit *</label><select id="jr-kredit" class="w-full px-3 py-2 border dark:bg-slate-700 dark:text-white rounded-lg text-sm">' + optHtml + '</select></div></div>';
        html += '<div><label class="block text-sm font-medium mb-1">Nominal (Rp) *</label><input type="number" id="jr-nominal" required min="0" class="w-full px-3 py-2 border dark:bg-slate-700 dark:text-white rounded-lg text-sm"></div>';
        html += '<div class="flex justify-end pt-4 border-t"><button type="submit" class="bg-primary-600 text-white font-semibold px-6 py-2 rounded-lg text-sm">Simpan</button></div></form></div>';
        
        Utils.openModal(html);
        lucide.createIcons();
        setTimeout(function() {
            document.getElementById('form-jurnal').addEventListener('submit', function(e) {
                e.preventDefault();
                AppKeuanganAkuntansi.simpanJurnal();
            });
        }, 100);
    },

    simpanJurnal: function() {
        var obj = {
            tanggal: document.getElementById('jr-tanggal').value,
            keterangan: document.getElementById('jr-ket').value.trim(),
            akunDebit: document.getElementById('jr-debit').value,
            akunKredit: document.getElementById('jr-kredit').value,
            debit: parseFloat(document.getElementById('jr-nominal').value) || 0,
            kredit: parseFloat(document.getElementById('jr-nominal').value) || 0,
            isJurnalPenutup: false
        };
        if (obj.debit <= 0 || obj.akunDebit === obj.akunKredit) { Utils.toast('Input tidak valid', 'error'); return; }

        db.collection('jurnalManual').add(obj).then(function(ref) {
            Utils.toast('Jurnal tersimpan!', 'success');
            Utils.closeModal();
            AuditLog.catat({
                aksi: 'tambah', modul: 'Jurnal Manual', koleksi: 'jurnalManual', targetId: ref.id,
                deskripsi: obj.keterangan + ' (' + obj.akunDebit + ' -> ' + obj.akunKredit + ')',
                nominal: obj.debit
            });
            AppKeuanganAkuntansi.init();
        });
    },

    hapusJurnal: function(id) {
        if (!confirm('Hapus jurnal manual ini?')) return;
        var jurnal = this.dataJurnal.find(function(j) { return j.id === id; });
        db.collection('jurnalManual').doc(id).delete().then(function() {
            Utils.toast('Jurnal dihapus.', 'info');
            AuditLog.catat({
                aksi: 'hapus', modul: 'Jurnal Manual', koleksi: 'jurnalManual', targetId: id,
                deskripsi: 'Hapus jurnal: ' + (jurnal ? jurnal.keterangan : id),
                nominal: jurnal ? jurnal.debit : null
            });
            AppKeuanganAkuntansi.init();
        });
    },

    // ========== TAB 2: BUKU BESAR ==========
    renderBukuBesar: function() {
        var container = document.getElementById('akuntansi-content');
        var optHtml = '<option value="">-- Pilih Akun --</option>';
        for (var key in this.COA) {
            optHtml += '<option value="' + key + '">' + key + ' - ' + this.COA[key].nama + '</option>';
        }

        var html = '<div class="bg-white dark:bg-slate-800 p-4 rounded-xl border mb-4 flex gap-4 items-end">';
        html += '<div class="flex-1"><label class="block text-sm font-medium mb-1">Pilih Akun</label><select id="bb-akun" onchange="AppKeuanganAkuntansi.renderBukuBesarDetail()" class="w-full px-3 py-2 border dark:bg-slate-700 dark:text-white rounded-lg text-sm">' + optHtml + '</select></div>';
        html += '<button onclick="AppKeuanganAkuntansi.exportBukuBesarExcel()" class="bg-green-600 hover:bg-green-700 text-white text-sm font-semibold px-4 py-2 rounded-lg flex items-center gap-2 h-fit"><i data-lucide="file-spreadsheet" class="w-4 h-4"></i> Export Excel</button>';
        html += '</div>';
        html += '<div id="bb-detail" class="bg-white dark:bg-slate-800 rounded-xl border overflow-hidden"><p class="text-slate-400 text-sm p-8 text-center">Silakan pilih akun untuk melihat mutasi.</p></div>';
        
        container.innerHTML = html;
    },

    renderBukuBesarDetail: function() {
        var akunId = document.getElementById('bb-akun').value;
        if (!akunId) return;
        var akun = this.COA[akunId];
        var saldo = 0;
        
        // Saldo awal dari pembukaan buku v2 adalah titik awal buku besar.
        var opening = this.dataSaldoAwal.find(function(sa) {
            return sa && sa.schemaVersion === 2 && sa.jenis === 'pembukaan_buku' && sa.status === 'posted';
        });
        var openingDate = opening ? MesinKeuangan.dateKey(opening.tanggalEfektif) : null;
        var reportEndDate = MesinKeuangan.periodEndDate(this.currentMonth);
        var ledgerStartDate = openingDate && reportEndDate && openingDate <= reportEndDate
            ? openingDate : (reportEndDate && reportEndDate >= '2027-01-01' ? '2027-01-01' : null);
        if (opening && openingDate && reportEndDate && openingDate <= reportEndDate &&
            opening.coaBalances && opening.coaBalances[akunId]) {
            var openingRow = opening.coaBalances[akunId];
            saldo = (Number(openingRow.debit) || 0) - (Number(openingRow.credit) || 0);
        }
        // Saldo legacy dan saldo pembukaan yang belum efektif tidak boleh masuk laporan historis.

        var openingWarning = this.currentMonth >= '2027-01' && !opening
            ? '<div class="mb-3 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">Pembukaan Buku v2 belum tercatat. Saldo awal belum tersedia; buku besar belum lengkap.</div>' : '';
        var html = openingWarning + '<table class="w-full text-xs"><thead><tr class="bg-slate-50 dark:bg-slate-900 text-slate-500 uppercase">';
        html += '<th class="px-3 py-3 text-left">Tanggal</th><th class="px-3 py-3 text-left">Keterangan</th><th class="px-3 py-3 text-right">Debit</th><th class="px-3 py-3 text-right">Kredit</th><th class="px-3 py-3 text-right">Saldo</th>';
        html += '</tr></thead><tbody>';
        
        html += '<tr class="border-t font-bold"><td colspan="4" class="px-3 py-2">Saldo Awal</td><td class="px-3 py-2 text-right">' + Utils.formatRupiah(Math.abs(saldo)) + ' (' + (saldo >= 0 ? 'D' : 'K') + ')</td></tr>';

        this.dataJurnal.filter(function(j) {
            var journalDate = MesinKeuangan.dateKey(j.tanggal);
            return (j.akunDebit === akunId || j.akunKredit === akunId) &&
                !!journalDate && !!reportEndDate && journalDate <= reportEndDate &&
                (!ledgerStartDate || journalDate >= ledgerStartDate);
        }).sort(function(a,b){return (a.tanggal||'').localeCompare(b.tanggal||'');}).forEach(function(j) {
            var debit = j.akunDebit === akunId ? (j.debit || 0) : 0;
            var kredit = j.akunKredit === akunId ? (j.kredit || 0) : 0;
            saldo += (debit - kredit);
            
            html += '<tr class="border-t border-slate-100 dark:border-slate-700">';
            html += '<td class="px-3 py-2 text-slate-500">' + (j.tanggal || '-') + '</td>';
            html += '<td class="px-3 py-2 text-gray-800 dark:text-white">' + Utils.escapeHtml(j.keterangan || '-') + '</td>';
            html += '<td class="px-3 py-2 text-right text-blue-600">' + (debit > 0 ? Utils.formatRupiah(debit) : '-') + '</td>';
            html += '<td class="px-3 py-2 text-right text-purple-600">' + (kredit > 0 ? Utils.formatRupiah(kredit) : '-') + '</td>';
            html += '<td class="px-3 py-2 text-right font-medium">' + Utils.formatRupiah(Math.abs(saldo)) + ' (' + (saldo >= 0 ? 'D' : 'K') + ')</td>';
            html += '</tr>';
        });

        html += '</tbody></table>';
        document.getElementById('bb-detail').innerHTML = html;
    },

    // ========== TAB 3: NERACA SALDO ==========
    renderNeracaSaldo: function() {
        var container = document.getElementById('akuntansi-content');
        var saldos = this.hitungSaldoAkun();

        var totalD = 0, totalK = 0;
        var html = '<div class="flex justify-end mb-4"><button onclick="AppKeuanganAkuntansi.exportNeracaSaldoExcel()" class="bg-green-600 hover:bg-green-700 text-white text-sm font-semibold px-4 py-2 rounded-lg flex items-center gap-2"><i data-lucide="file-spreadsheet" class="w-4 h-4"></i> Export Excel</button></div>';
        if (this.currentMonth >= '2027-01' && !this.dataSaldoAwal.some(function(sa) { return sa && sa.schemaVersion === 2 && sa.jenis === 'pembukaan_buku' && sa.status === 'posted'; })) html += '<div class="mb-4 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">Pembukaan Buku v2 belum tercatat. Saldo awal belum tersedia; laporan ini belum lengkap.</div>';
        html += '<div class="bg-white dark:bg-slate-800 rounded-xl border overflow-hidden overflow-x-auto">';
        html += '<table class="w-full text-xs"><thead><tr class="bg-slate-50 dark:bg-slate-900 text-slate-500 uppercase">';
        html += '<th class="px-3 py-3 text-left">Kode</th><th class="px-3 py-3 text-left">Nama Akun</th><th class="px-3 py-3 text-right">Debit</th><th class="px-3 py-3 text-right">Kredit</th>';
        html += '</tr></thead><tbody>';

        for (var k in this.COA) {
            var d = saldos[k].debit;
            var c = saldos[k].kredit;
            if (d === 0 && c === 0) continue; 

            if (this.COA[k].saldoNormal === 'Debit') {
                var balD = d - c; totalD += balD > 0 ? balD : 0; totalK += balD < 0 ? Math.abs(balD) : 0;
                if(balD !== 0) html += '<tr class="border-t border-slate-100 dark:border-slate-700"><td class="px-3 py-2 font-mono">' + k + '</td><td class="px-3 py-2">' + this.COA[k].nama + '</td><td class="px-3 py-2 text-right">' + (balD > 0 ? Utils.formatRupiah(balD) : '-') + '</td><td class="px-3 py-2 text-right">' + (balD < 0 ? Utils.formatRupiah(Math.abs(balD)) : '-') + '</td></tr>';
            } else {
                var balK = c - d; totalK += balK > 0 ? balK : 0; totalD += balK < 0 ? Math.abs(balK) : 0;
                if(balK !== 0) html += '<tr class="border-t border-slate-100 dark:border-slate-700"><td class="px-3 py-2 font-mono">' + k + '</td><td class="px-3 py-2">' + this.COA[k].nama + '</td><td class="px-3 py-2 text-right">' + (balK < 0 ? Utils.formatRupiah(Math.abs(balK)) : '-') + '</td><td class="px-3 py-2 text-right">' + (balK > 0 ? Utils.formatRupiah(balK) : '-') + '</td></tr>';
            }
        }

        var isBalance = totalD === totalK;
        html += '<tr class="font-bold border-t-2 border-slate-200 ' + (isBalance ? 'text-emerald-600' : 'text-red-600') + '"><td colspan="2" class="px-3 py-3">TOTAL</td><td class="px-3 py-3 text-right">' + Utils.formatRupiah(totalD) + '</td><td class="px-3 py-3 text-right">' + Utils.formatRupiah(totalK) + '</td></tr>';
        if (!isBalance) html += '<tr class="bg-red-50 text-red-600 text-center"><td colspan="4" class="py-2 font-semibold">⚠️ Neraca Saldo Tidak Balance! Selisih: ' + Utils.formatRupiah(Math.abs(totalD - totalK)) + '</td></tr>';

        html += '</tbody></table></div>';
        container.innerHTML = html;
    },

    // ========== TAB 4: LAPORAN LABA RUGI ==========
    renderLabaRugi: function() {
        var container = document.getElementById('akuntansi-content');
        var saldos = this.hitungSaldoAkunPeriode();

        var penjNonPPN = saldos['4-1100'].kredit;
        var penjPPN = saldos['4-1200'].kredit;
        var jasaMedis = saldos['4-1300'].kredit;
        var jasaResep = saldos['4-1400'].kredit;
        var pendLain = saldos['4-1500'].kredit;
        
        var totalPendapatan = penjNonPPN + penjPPN + jasaMedis + jasaResep + pendLain;
        
        var hppNonPPN = saldos['5-1100'].debit;
        var hppPPN = saldos['5-1200'].debit;
        var totalHPP = hppNonPPN + hppPPN;
        
        var labaKotor = totalPendapatan - totalHPP;

        var bebanGaji = saldos['5-2100'].debit;
        var bebanTunjangan = saldos['5-2200'].debit;
        var bebanOp = saldos['5-2300'].debit;
        var bebanPenyusutan = saldos['5-2400'].debit;
        var bebanPPNMasuk = saldos['5-2500'].debit;
        var bebanLain = saldos['5-3000'].debit;
        var totalBebanOp = bebanGaji + bebanTunjangan + bebanOp + bebanPenyusutan + bebanPPNMasuk + bebanLain;

        var labaBersih = labaKotor - totalBebanOp;

        // ============================================================
        // MEMO (BUKAN BAGIAN JURNAL RESMI): Estimasi Modal/Bahan Tindakan
        // ============================================================
        // TEMUAN: field `modal` pada setiap tindakan (biaya reagen/strip/bahan habis
        // pakai per tindakan -- sudah ada di Master Tindakan & dipakai payroll.js untuk
        // hitung tuslah staf) SAMPAI SEKARANG TIDAK PERNAH dijurnal sebagai HPP/Beban di
        // sini. Artinya "Pendapatan Jasa Tindakan Medis" di atas dicatat SELURUHNYA
        // sebagai laba, padahal ada biaya bahan riil di baliknya -- LABA KOTOR & LABA
        // BERSIH resmi di atas berpotensi lebih tinggi dari kenyataan.
        //
        // KENAPA TIDAK LANGSUNG DIJURNAL OTOMATIS: kalau modal ini otomatis di-debit
        // sebagai Beban & di-kredit ke Kas (1-1100) setiap kali ada transaksi tindakan,
        // BERISIKO DOBEL HITUNG -- karena pembelian stok bahan/reagen semacam ini
        // kemungkinan sudah situ catat manual lewat menu Laporan > Pengeluaran (kategori
        // "Perlengkapan & ATK" atau "Beban Operasional"). Menambah jurnal otomatis di
        // sini tanpa memastikan itu akan mengurangi saldo Kas DUA KALI untuk beban yang
        // sama, dan bikin modul Mutasi Rekening (rekonsiliasi bank riil) tidak sinkron.
        //
        // REKOMENDASI: cek dulu -- apakah pembelian reagen/bahan tindakan sudah rutin
        // dicatat lewat Pengeluaran? Kalau BELUM PERNAH dicatat sama sekali, angka di
        // bawah ini adalah estimasi biaya riil yang hilang dari laporan & sebaiknya
        // mulai dicatat (baik manual per bulan, atau minta ditambahkan akun HPP Tindakan
        // yang terhubung ke jurnal otomatis). Kalau SUDAH dicatat manual, biarkan seperti
        // sekarang -- jangan tambahkan jurnal otomatis, karena akan dobel.
        var estModalTindakan = 0;
        (this.dataTransaksiBulanIni || []).forEach(function(t) {
            (t.tindakanItems || []).forEach(function(ti) { estModalTindakan += (ti.modal || 0); });
        });
        var estLabaBersihJikaDiperhitungkan = labaBersih - estModalTindakan;

        var html = '<div class="flex justify-end mb-4"><button onclick="AppKeuanganAkuntansi.exportPDF(\'labaRugi\')" class="bg-red-600 hover:bg-red-700 text-white text-sm font-semibold px-4 py-2 rounded-lg flex items-center gap-2"><i data-lucide="file-text" class="w-4 h-4"></i> Export PDF</button></div>';
        if (this.currentMonth >= '2027-01' && !this.dataSaldoAwal.some(function(sa) { return sa && sa.schemaVersion === 2 && sa.jenis === 'pembukaan_buku' && sa.status === 'posted'; })) html += '<div class="mb-4 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">Pembukaan Buku v2 belum tercatat. Saldo awal belum tersedia; neraca belum lengkap.</div>';
        html += '<div class="bg-white dark:bg-slate-800 rounded-xl border p-6 max-w-3xl mx-auto">';
        html += '<h3 class="text-center font-bold text-lg mb-1">Laporan Laba Rugi</h3>';
        html += '<p class="text-center text-sm text-slate-500 mb-6">Periode: ' + this.currentMonth + '</p>';
        html += '<table class="w-full text-sm">';
        html += '<tr><td colspan="2" class="font-bold pb-2 text-slate-600 border-b">PENDAPATAN</td></tr>';
        html += '<tr><td class="py-1 pl-4">Penjualan Obat Non-PPN</td><td class="text-right">' + Utils.formatRupiah(penjNonPPN) + '</td></tr>';
        html += '<tr><td class="py-1 pl-4">Penjualan Obat PPN</td><td class="text-right">' + Utils.formatRupiah(penjPPN) + '</td></tr>';
        html += '<tr><td class="py-1 pl-4">Pendapatan Jasa Tindakan Medis</td><td class="text-right">' + Utils.formatRupiah(jasaMedis) + '</td></tr>';
        html += '<tr><td class="py-1 pl-4">Pendapatan Jasa Resep / Racik</td><td class="text-right">' + Utils.formatRupiah(jasaResep) + '</td></tr>';
        html += '<tr><td class="py-1 pl-4">Pendapatan Lain-lain</td><td class="text-right">' + Utils.formatRupiah(pendLain) + '</td></tr>';
        html += '<tr class="font-bold border-t"><td class="py-2">Total Pendapatan</td><td class="text-right">' + Utils.formatRupiah(totalPendapatan) + '</td></tr>';
        
        html += '<tr><td colspan="2" class="font-bold pt-4 pb-2 text-slate-600 border-b">HARGA POKOK PENJUALAN (HPP)</td></tr>';
        html += '<tr><td class="py-1 pl-4">HPP Obat Non-PPN</td><td class="text-right text-red-500">(-) ' + Utils.formatRupiah(hppNonPPN) + '</td></tr>';
        html += '<tr><td class="py-1 pl-4">HPP Obat PPN</td><td class="text-right text-red-500">(-) ' + Utils.formatRupiah(hppPPN) + '</td></tr>';
        html += '<tr class="font-bold border-t"><td class="py-2">Total HPP</td><td class="text-right text-red-500">(-) ' + Utils.formatRupiah(totalHPP) + '</td></tr>';
        
        html += '<tr class="font-bold text-lg text-primary-600 border-t-2"><td class="py-3">LABA KOTOR</td><td class="text-right">' + Utils.formatRupiah(labaKotor) + '</td></tr>';

        html += '<tr><td colspan="2" class="font-bold pt-4 pb-2 text-slate-600 border-b">BEBAN OPERASIONAL</td></tr>';
        html += '<tr><td class="py-1 pl-4">Beban Gaji Karyawan</td><td class="text-right text-red-500">(-) ' + Utils.formatRupiah(bebanGaji) + '</td></tr>';
        html += '<tr><td class="py-1 pl-4">Beban Tunjangan</td><td class="text-right text-red-500">(-) ' + Utils.formatRupiah(bebanTunjangan) + '</td></tr>';
        html += '<tr><td class="py-1 pl-4">Beban Operasional (Listrik, ATK)</td><td class="text-right text-red-500">(-) ' + Utils.formatRupiah(bebanOp) + '</td></tr>';
        html += '<tr><td class="py-1 pl-4">Beban Penyusutan Aset</td><td class="text-right text-red-500">(-) ' + Utils.formatRupiah(bebanPenyusutan) + '</td></tr>';
        html += '<tr><td class="py-1 pl-4">Beban PPN Masukan</td><td class="text-right text-red-500">(-) ' + Utils.formatRupiah(bebanPPNMasuk) + '</td></tr>';
        html += '<tr><td class="py-1 pl-4">Beban Lain-lain</td><td class="text-right text-red-500">(-) ' + Utils.formatRupiah(bebanLain) + '</td></tr>';
        html += '<tr class="font-bold border-t"><td class="py-2">Total Beban Operasional</td><td class="text-right text-red-500">(-) ' + Utils.formatRupiah(totalBebanOp) + '</td></tr>';

        html += '<tr class="font-bold text-lg ' + (labaBersih >= 0 ? 'text-emerald-600' : 'text-red-600') + ' border-t-2 border-slate-300"><td class="py-3">LABA BERSIH</td><td class="text-right">' + Utils.formatRupiah(labaBersih) + '</td></tr>';
        html += '</table></div>';

        if (estModalTindakan > 0) {
            html += '<div class="mt-5 bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-xl p-4 text-sm">';
            html += '  <p class="font-semibold text-amber-700 dark:text-amber-400 flex items-center gap-2"><i data-lucide="alert-triangle" class="w-4 h-4"></i> Catatan (Belum Termasuk di Atas)</p>';
            html += '  <p class="text-amber-700 dark:text-amber-400 mt-2">Estimasi modal/bahan tindakan (reagen, strip, dll) bulan ini: <strong>' + Utils.formatRupiah(estModalTindakan) + '</strong>. Angka ini <strong>belum dikurangkan</strong> dari Laba Bersih resmi di atas.</p>';
            html += '  <p class="text-amber-600 dark:text-amber-500 mt-2 text-xs">Kalau pembelian bahan tindakan ini <strong>belum pernah</strong> dicatat lewat menu Pengeluaran, maka Laba Bersih sesungguhnya lebih dekat ke <strong>' + Utils.formatRupiah(estLabaBersihJikaDiperhitungkan) + '</strong>. Tapi kalau sudah rutin dicatat manual di sana, JANGAN dikurangkan lagi di sini -- akan dobel hitung. Cek dulu histori Pengeluaran kategori "Perlengkapan & ATK" / "Beban Operasional" sebelum menyimpulkan.</p>';
            html += '</div>';
        }

        container.innerHTML = html;
        lucide.createIcons();
    },

    // ========== TAB 5: NERACA ==========
    renderNeraca: function() {
        var container = document.getElementById('akuntansi-content');
        var saldos = this.hitungSaldoAkun();

        var totalPendapatan = saldos['4-1100'].kredit + saldos['4-1200'].kredit + saldos['4-1300'].kredit + saldos['4-1400'].kredit + saldos['4-1500'].kredit;
        var totalHPP = saldos['5-1100'].debit + saldos['5-1200'].debit;
        var totalBebanOp = saldos['5-2100'].debit + saldos['5-2200'].debit + saldos['5-2300'].debit + saldos['5-2400'].debit + saldos['5-2500'].debit + saldos['5-3000'].debit;
        var labaBersih = totalPendapatan - totalHPP - totalBebanOp;

        var html = '<div class="flex justify-end mb-4"><button onclick="AppKeuanganAkuntansi.exportPDF(\'neraca\')" class="bg-red-600 hover:bg-red-700 text-white text-sm font-semibold px-4 py-2 rounded-lg flex items-center gap-2"><i data-lucide="file-text" class="w-4 h-4"></i> Export PDF</button></div>';
        html += '<div class="bg-white dark:bg-slate-800 rounded-xl border p-6 max-w-4xl mx-auto">';
        html += '<h3 class="text-center font-bold text-lg mb-1">Neraca (Balance Sheet)</h3>';
        html += '<p class="text-center text-sm text-slate-500 mb-6">Per ' + new Date(MesinKeuangan.periodEndDate(this.currentMonth) + 'T00:00:00').toLocaleDateString('id-ID') + '</p>';
        html += '<div class="grid grid-cols-1 md:grid-cols-2 gap-8">';
        
        var totalAset = 0;
        html += '<div><h4 class="font-bold text-slate-600 border-b pb-2 mb-2">ASET</h4><table class="w-full text-sm">';
        for (var k in this.COA) {
            if (this.COA[k].kategori === 'Aset') {
                var bal = saldos[k].debit - saldos[k].kredit;
                if (bal !== 0) {
                    totalAset += bal;
                    html += '<tr><td class="py-1 pl-4">' + this.COA[k].nama + '</td><td class="text-right">' + Utils.formatRupiah(bal) + '</td></tr>';
                }
            }
        }
        html += '<tr class="font-bold border-t-2"><td class="py-2">Total Aset</td><td class="text-right">' + Utils.formatRupiah(totalAset) + '</td></tr></table></div>';

        var totalKewajiban = 0, totalEkuitas = 0;
        html += '<div><h4 class="font-bold text-slate-600 border-b pb-2 mb-2">KEWAJIBAN & EKUITAS</h4><table class="w-full text-sm">';
        html += '<tr><td colspan="2" class="font-semibold text-slate-500 pt-2">Kewajiban</td></tr>';
        for (var k2 in this.COA) {
            if (this.COA[k2].kategori === 'Kewajiban') {
                var balK = saldos[k2].kredit - saldos[k2].debit;
                if (balK !== 0) {
                    totalKewajiban += balK;
                    html += '<tr><td class="py-1 pl-4">' + this.COA[k2].nama + '</td><td class="text-right">' + Utils.formatRupiah(balK) + '</td></tr>';
                }
            }
        }
        
        html += '<tr><td colspan="2" class="font-semibold text-slate-500 pt-4">Ekuitas</td></tr>';
        var modal = saldos['3-1000'].kredit - saldos['3-1000'].debit;
        var prive = saldos['3-2000'].debit - saldos['3-2000'].kredit;
        var labaDitahan = saldos['3-3000'].kredit - saldos['3-3000'].debit;
        
        if(modal !== 0) { html += '<tr><td class="py-1 pl-4">Modal Pemilik</td><td class="text-right">' + Utils.formatRupiah(modal) + '</td></tr>'; totalEkuitas += modal; }
        if(prive !== 0) { html += '<tr><td class="py-1 pl-4">Prive Pemilik</td><td class="text-right text-red-500">(-) ' + Utils.formatRupiah(prive) + '</td></tr>'; totalEkuitas -= prive; }
        if(labaDitahan !== 0) { html += '<tr><td class="py-1 pl-4">Laba Ditahan</td><td class="text-right">' + Utils.formatRupiah(labaDitahan) + '</td></tr>'; totalEkuitas += labaDitahan; }
        
        html += '<tr><td class="py-1 pl-4">Laba Periode Berjalan</td><td class="text-right ' + (labaBersih >= 0 ? 'text-emerald-500' : 'text-red-500') + '">' + Utils.formatRupiah(labaBersih) + '</td></tr>';
        totalEkuitas += labaBersih;

        var totalPasiva = totalKewajiban + totalEkuitas;
        html += '<tr class="font-bold border-t-2"><td class="py-2">Total Kewajiban & Ekuitas</td><td class="text-right">' + Utils.formatRupiah(totalPasiva) + '</td></tr>';
        html += '</table></div>';

        html += '</div>';
        
        if (Math.abs(totalAset - totalPasiva) > 0.01) { 
            html += '<div class="mt-6 bg-red-50 text-red-600 p-4 rounded-lg text-center font-semibold">⚠️ NERACA TIDAK BALANCE! Selisih: ' + Utils.formatRupiah(Math.abs(totalAset - totalPasiva)) + '<br>Aset: ' + Utils.formatRupiah(totalAset) + ' vs Pasiva: ' + Utils.formatRupiah(totalPasiva) + '</div>';
        }

        container.innerHTML = html;
        lucide.createIcons();
    },

    // ========== TAB 6: JURNAL PENUTUP ==========
    renderJurnalPenutup: function() {
        var container = document.getElementById('akuntansi-content');
        var html = '<div class="bg-white dark:bg-slate-800 rounded-xl border p-6 max-w-2xl mx-auto">';
        html += '<h3 class="font-bold text-lg mb-2">Jurnal Penutup Akhir Periode</h3>';
        html += '<p class="text-sm text-slate-500 mb-4">Proses ini akan menutup semua akun nominal (Pendapatan & Beban) ke akun Ikhtisar L/R (3-9000), lalu memindahkan saldonya ke Laba Ditahan (3-3000). Prive (3-2000) ditutup ke Modal (3-1000).</p>';
        
        html += '<div class="bg-amber-50 border border-amber-200 p-4 rounded-lg text-sm text-amber-700 mb-4"><p class="font-semibold">⚠️ Peringatan:</p><p>Pastikan semua transaksi bulan ini sudah diinput. Sistem mencegah double-posting.</p></div>';

        html += '<button onclick="AppKeuanganAkuntansi.postingJurnalPenutup()" class="bg-primary-600 hover:bg-primary-700 text-white font-semibold px-6 py-2.5 rounded-lg text-sm w-full">Posting Jurnal Penutup Periode ' + this.currentMonth + '</button>';
        html += '<button onclick="AppKeuanganAkuntansi.exportJurnalPenutupExcel()" class="mt-2 bg-green-600 hover:bg-green-700 text-white font-semibold px-6 py-2.5 rounded-lg text-sm w-full flex items-center justify-center gap-2"><i data-lucide="file-spreadsheet" class="w-4 h-4"></i> Export Jurnal Penutup Periode Ini</button>';
        html += '</div>';

        container.innerHTML = html;
        lucide.createIcons();
    },

    postingJurnalPenutup: function() {
        var self = this;
        var bulan = this.currentMonth;
        
        db.collection('jurnalManual').where('isJurnalPenutup', '==', true).where('tanggal', '>=', bulan + '-01').where('tanggal', '<=', bulan + '-31').get().then(function(snap) {
            if (!snap.empty) {
                Utils.toast('Jurnal penutup untuk periode ini sudah pernah dibuat!', 'error');
                return;
            }

            var saldos = self.hitungSaldoAkun();
            var batch = db.batch();
            var parts = bulan.split('-');
            var y = parseInt(parts[0], 10);
            var m = parseInt(parts[1], 10);
            var lastDay = new Date(y, m, 0).getDate();
            var tanggalAkhir = parts[0] + '-' + parts[1] + '-' + String(lastDay).padStart(2, '0');

            var totalPendapatan = 0;
            var totalBeban = 0;

            // 1. Tutup Pendapatan (Debit Pendapatan, Kredit Ikhtisar L/R)
            for (var k in self.COA) {
                if (self.COA[k].kategori === 'Pendapatan') {
                    var balK = saldos[k].kredit - saldos[k].debit;
                    if (balK > 0) {
                        totalPendapatan += balK;
                        var ref1 = db.collection('jurnalManual').doc();
                        batch.set(ref1, { tanggal: tanggalAkhir, keterangan: 'Tutup Pendapatan ' + self.COA[k].nama, akunDebit: k, akunKredit: '3-9000', debit: balK, kredit: balK, isJurnalPenutup: true, createdAt: firebase.firestore.FieldValue.serverTimestamp() });
                    }
                }
            }

            // 2. Tutup Beban (Debit Ikhtisar L/R, Kredit Beban)
            for (var k2 in self.COA) {
                if (self.COA[k2].kategori === 'Beban') {
                    var balD = saldos[k2].debit - saldos[k2].kredit;
                    if (balD > 0) {
                        totalBeban += balD;
                        var ref2 = db.collection('jurnalManual').doc();
                        batch.set(ref2, { tanggal: tanggalAkhir, keterangan: 'Tutup Beban ' + self.COA[k2].nama, akunDebit: '3-9000', akunKredit: k2, debit: balD, kredit: balD, isJurnalPenutup: true, createdAt: firebase.firestore.FieldValue.serverTimestamp() });
                    }
                }
            }

            // 3. Tutup Ikhtisar L/R ke Laba Ditahan
            var labaBersih = totalPendapatan - totalBeban;
            if (labaBersih !== 0) {
                var ref3 = db.collection('jurnalManual').doc();
                if (labaBersih > 0) { // Untung
                    batch.set(ref3, { tanggal: tanggalAkhir, keterangan: 'Tutup Ikhtisar L/R (Laba)', akunDebit: '3-9000', akunKredit: '3-3000', debit: labaBersih, kredit: labaBersih, isJurnalPenutup: true, createdAt: firebase.firestore.FieldValue.serverTimestamp() });
                } else { // Rugi
                    batch.set(ref3, { tanggal: tanggalAkhir, keterangan: 'Tutup Ikhtisar L/R (Rugi)', akunDebit: '3-3000', akunKredit: '3-9000', debit: Math.abs(labaBersih), kredit: Math.abs(labaBersih), isJurnalPenutup: true, createdAt: firebase.firestore.FieldValue.serverTimestamp() });
                }
            }

            // 4. Tutup Prive ke Modal
            var priveBal = saldos['3-2000'].debit - saldos['3-2000'].kredit;
            if (priveBal > 0) {
                var ref4 = db.collection('jurnalManual').doc();
                batch.set(ref4, { tanggal: tanggalAkhir, keterangan: 'Tutup Prive ke Modal', akunDebit: '3-1000', akunKredit: '3-2000', debit: priveBal, kredit: priveBal, isJurnalPenutup: true, createdAt: firebase.firestore.FieldValue.serverTimestamp() });
            }

            batch.commit().then(function() {
                Utils.toast('Jurnal penutup berhasil diposting!', 'success');
                self.init();
            }).catch(function(err) {
                Utils.toast('Gagal posting: ' + err.message, 'error');
            });
        });
    },

    // ========== TAB 7: PEMBUKAAN BUKU ==========
    renderSaldoAwal: function() {
        var container = document.getElementById('akuntansi-content');
        var self = this;
        if (window.currentRole !== 'keuangan') {
            var saved = this.dataSaldoAwal.find(function(row) { return row && row.schemaVersion === 2 && row.jenis === 'pembukaan_buku'; });
            container.innerHTML = '<div class="rounded-xl border p-5 max-w-3xl mx-auto"><h3 class="font-bold">Pembukaan Buku</h3><p class="text-sm text-slate-500 mt-2">' + (saved ? 'Pembukaan buku tercatat dengan tanggal efektif ' + Utils.escapeHtml(saved.tanggalEfektif || '-') + '.' : 'Belum ada pembukaan buku yang tercatat.') + '</p><p class="text-xs text-slate-500 mt-2">Akses input dan penyimpanan hanya tersedia untuk role Keuangan.</p></div>';
            return;
        }
        container.innerHTML = '<div class="p-6 text-sm text-slate-500">Memuat rekening untuk pembukaan buku...</div>';
        db.collection('rekeningSaldo').get().then(function(snapshot) {
            var accounts = snapshot.docs.map(function(doc) { return Object.assign({id:doc.id}, doc.data() || {}); })
                .filter(function(account) { return account.id !== 'kas' && account.aktif !== false && account.tipe === 'bank'; });
            accounts.sort(function(a,b) { return String(a.nama || '').localeCompare(String(b.nama || ''), 'id'); });
            self._renderOpeningBookForm(container, accounts);
        }).catch(function(error) {
            container.innerHTML = '<div class="rounded-xl border border-amber-300 bg-amber-50 p-5 text-sm text-amber-900"><strong>Daftar rekening belum dapat dibaca.</strong><p class="mt-1">Pembukaan buku belum dapat dilanjutkan karena rincian rekening bank tidak berhasil dimuat. Tidak ada data yang diubah.</p><p class="text-xs mt-2">' + Utils.escapeHtml(error.message || 'Akses rekening ditolak') + '</p></div>';
        });
    },

    _renderOpeningBookForm: function(container, accounts) {
        var self = this;
        var existing = this.dataSaldoAwal.find(function(row) { return row && row.schemaVersion === 2 && row.jenis === 'pembukaan_buku'; });
        var html = '<div class="bg-white dark:bg-slate-800 rounded-xl border p-5 md:p-6 max-w-4xl mx-auto space-y-5">';
        html += '<div><h3 class="font-bold text-lg">Pembukaan Buku — Saldo Awal</h3><p class="text-sm text-slate-500 mt-1">Catat posisi keuangan setelah pembukuan lama ditutup. Tanggal efektif menjadi batas awal perhitungan saldo historis.</p></div>';
        if (existing) {
            html += '<div class="rounded-lg border border-emerald-300 bg-emerald-50 p-4 text-sm text-emerald-900"><strong>Pembukaan buku sudah tercatat.</strong><p class="mt-1">Tanggal efektif: ' + Utils.escapeHtml(existing.tanggalEfektif || '-') + '. Catatan ini bersifat tetap dan tidak dapat ditimpa. Untuk koreksi, buat jurnal penyesuaian yang dapat diaudit.</p></div>';
            html += '</div>'; container.innerHTML = html; return;
        }
        html += '<div class="rounded-lg border border-blue-200 bg-blue-50 p-4 text-sm text-blue-900"><strong>Petunjuk pengisian</strong><ul class="list-disc pl-5 mt-2 space-y-1"><li>Isi tanggal efektif sesuai tanggal mulai buku baru.</li><li>Isi kas, QRIS, dan setiap rekening bank berdasarkan hasil hitung fisik/rekonsiliasi.</li><li>Isi saldo akun neraca lainnya pada sisi debit atau kredit.</li><li>Total debit wajib sama dengan total kredit; akun kas dan bank/QRIS wajib cocok dengan rincian sumber dana.</li><li>Jangan mengisi perkiraan. Jika belum menutup buku lama, jangan simpan dahulu.</li></ul></div>';
        html += '<form id="form-opening-book" class="space-y-5">';
        html += '<div><label class="block text-sm font-semibold mb-1">Tanggal efektif pembukaan buku</label><input id="ob-date" type="date" value="2027-01-01" readonly required class="w-full max-w-xs px-3 py-2 border rounded-lg bg-slate-100 dark:bg-slate-700"></div><p class="text-xs text-slate-500 mt-1">Tanggal pembukuan baru telah ditetapkan: 1 Januari 2027.</p>';
        html += '<div class="grid grid-cols-1 md:grid-cols-2 gap-3"><div><label class="block text-sm font-semibold mb-1">Saldo kas tunai (Rp)</label><input id="ob-cash" type="number" min="0" step="1" required value="0" class="w-full px-3 py-2 border rounded-lg text-right dark:bg-slate-700"></div><div><label class="block text-sm font-semibold mb-1">Saldo QRIS (Rp)</label><input id="ob-qris" type="number" min="0" step="1" required value="0" class="w-full px-3 py-2 border rounded-lg text-right dark:bg-slate-700"></div></div>';
        html += '<div><h4 class="font-semibold mb-2">Saldo setiap rekening bank</h4>';
        if (!accounts.length) html += '<p class="text-sm text-rose-600">Belum ada rekening bank aktif. Tambahkan rekening terlebih dahulu.</p>';
        accounts.forEach(function(account, accountIndex) {
            var options = [];
            var selectedCode = account.kodeAkun || '';
            options.push('<option value="" disabled ' + (!selectedCode ? 'selected' : '') + '>Pilih akun</option>');
            for (var codeIndex = 1210; codeIndex <= 1290; codeIndex += 10) {
                var code = '1-' + codeIndex;
                options.push('<option value="' + code + '" ' + (selectedCode === code ? 'selected' : '') + '>' + code + '</option>');
            }
            html += '<div class="grid grid-cols-1 md:grid-cols-3 gap-2 items-center border-b py-2"><div><div class="text-sm font-medium">' + Utils.escapeHtml(account.nama || account.bank || account.id) + '</div><div class="text-xs text-slate-500">' + Utils.escapeHtml(account.bank || 'Rekening bank') + ' · ' + Utils.escapeHtml(account.id) + '</div></div><select required data-ob-bank-code="' + Utils.escapeHtml(account.id) + '" class="w-full px-3 py-2 border rounded-lg dark:bg-slate-700" aria-label="Kode COA ' + Utils.escapeHtml(account.nama || account.id) + '">' + options.join('') + '</select><input type="number" min="0" step="1" required value="0" data-ob-bank="' + Utils.escapeHtml(account.id) + '" class="w-full px-3 py-2 border rounded-lg text-right dark:bg-slate-700" aria-label="Saldo ' + Utils.escapeHtml(account.nama || account.id) + '"></div>';
        });
        html += '</div><div><h4 class="font-semibold mb-1">Saldo akun neraca lainnya</h4><p class="text-xs text-slate-500 mb-2">Kas (1-1100), QRIS (1-1200), dan setiap rekening bank akan diisi otomatis dari rincian akun di atas.</p>';
        Object.keys(this.COA).forEach(function(code) {
            var account = self.COA[code];
            if (['1-1100','1-1200','3-9000'].includes(code) || !['Aset','Kewajiban','Ekuitas'].includes(account.kategori)) return;
            html += '<div class="grid grid-cols-1 md:grid-cols-3 gap-2 items-center border-b py-2"><div class="text-sm"><span class="font-mono text-xs text-slate-500">' + code + '</span> ' + Utils.escapeHtml(account.nama) + '</div><input type="number" min="0" step="1" value="0" data-ob-debit="' + code + '" placeholder="Debit" class="px-3 py-2 border rounded-lg text-right dark:bg-slate-700"><input type="number" min="0" step="1" value="0" data-ob-credit="' + code + '" placeholder="Kredit" class="px-3 py-2 border rounded-lg text-right dark:bg-slate-700"></div>';
        });
        html += '</div><div id="ob-errors" class="hidden rounded-lg border border-rose-300 bg-rose-50 p-3 text-sm text-rose-800"></div>';
        html += '<label class="flex items-start gap-2 text-sm"><input id="ob-confirm" type="checkbox" required class="mt-1"><span>Saya sudah menutup buku lama, memeriksa saldo fisik dan rekening, serta memastikan tanggal efektif dan angka yang dimasukkan benar.</span></label>';
        html += '<button type="submit" class="w-full rounded-lg bg-primary-600 text-white font-semibold py-3">Validasi dan Simpan Pembukaan Buku</button></form>';
        html += '<p class="text-xs text-slate-500">Penyimpanan menggunakan satu dokumen tetap yang tidak dapat ditimpa atau dihapus melalui formulir ini. Tidak ada saldo yang diisi otomatis dari data lama.</p></div>';
        container.innerHTML = html;
        document.getElementById('form-opening-book').addEventListener('submit', function(event) {
            event.preventDefault();
            self._saveOpeningBook(accounts);
        });
    },

    _saveOpeningBook: function(accounts) {
        var self = this;
        var coaBalances = {};
        Object.keys(this.COA).forEach(function(code) {
            var debitInput = document.querySelector('[data-ob-debit="' + code + '"]');
            var creditInput = document.querySelector('[data-ob-credit="' + code + '"]');
            if (debitInput || creditInput) {
                coaBalances[code] = {
                    debit: debitInput ? Number(debitInput.value || 0) : 0,
                    credit: creditInput ? Number(creditInput.value || 0) : 0
                };
            }
        });
        var bankInputs = Array.prototype.slice.call(document.querySelectorAll('[data-ob-bank]'));
        var bankCodeInputs = Array.prototype.slice.call(document.querySelectorAll('[data-ob-bank-code]'));
        var bankAccounts = accounts.map(function(account) {
            var input = bankInputs.find(function(node) { return node.getAttribute('data-ob-bank') === account.id; });
            var codeInput = bankCodeInputs.find(function(node) { return node.getAttribute('data-ob-bank-code') === account.id; });
            var coaCode = codeInput ? codeInput.value : account.kodeAkun || '';
            return {id:account.id, amount:input ? Number(input.value || 0) : NaN, coaCode:coaCode, nama:account.nama || account.bank || account.id};
        });
        var cash = Number(document.getElementById('ob-cash').value);
        var qris = Number(document.getElementById('ob-qris').value);
        coaBalances['1-1100'] = {debit:cash,credit:0};
        coaBalances['1-1200'] = {debit:qris,credit:0};
        bankAccounts.forEach(function(account) {
            if (account.coaCode) coaBalances[account.coaCode] = {debit:account.amount,credit:0};
        });
        var result = MesinKeuangan.createOpeningBook({
            effectiveDate:document.getElementById('ob-date').value,
            cash:cash,qris:qris,bankAccounts:bankAccounts,coaBalances:coaBalances
        });
        var errors = document.getElementById('ob-errors');
        if (!result.valid) {
            errors.classList.remove('hidden');
            errors.innerHTML = '<strong>Periksa kembali:</strong><ul class="list-disc pl-5 mt-1">' + result.errors.map(function(message){return '<li>' + Utils.escapeHtml(message) + '</li>';}).join('') + '</ul>';
            return;
        }
        if (!document.getElementById('ob-confirm').checked) return;
        var ref = db.collection('saldoAwal').doc('pembukaan-buku-v2');
        db.runTransaction(function(transaction) {
            return transaction.get(ref).then(function(snapshot) {
                if (snapshot.exists) throw new Error('Pembukaan buku sudah pernah disimpan. Dokumen lama tidak ditimpa.');
                var record = Object.assign({}, result.record, {
                    createdAt:firebase.firestore.FieldValue.serverTimestamp(),
                    createdBy:firebase.auth().currentUser ? firebase.auth().currentUser.uid : null
                });
                delete record.createdAtClient;
                transaction.set(ref, record);
            });
        }).then(function() {
            Utils.toast('Pembukaan buku berhasil disimpan dan dikunci.', 'success');
            self.init();
        }).catch(function(error) {
            Utils.toast('Pembukaan buku tidak tersimpan: ' + error.message, 'error');
        });
    },

    simpanSaldoAwal: function() {
        Utils.toast('Gunakan formulir Pembukaan Buku yang tervalidasi.', 'warning');
        return Promise.resolve(false);
    },

    // ========== HELPER FUNCTIONS ==========
    // FIX #3: hitungSaldoAkun menginclude Saldo Awal
    hitungSaldoAkun: function() {
        var saldos = {};
        for (var key in this.COA) saldos[key] = { debit: 0, kredit: 0 };

        // 1. Saldo pembukaan buku versi 2: satu catatan immutable dengan tanggal efektif.
        var opening = this.dataSaldoAwal.find(function(sa) {
            return sa && sa.schemaVersion === 2 && sa.jenis === 'pembukaan_buku' && sa.status === 'posted';
        });
        var openingDate = opening ? MesinKeuangan.dateKey(opening.tanggalEfektif) : null;
        var monthEnd = MesinKeuangan.periodEndDate(this.currentMonth);
        var openingApplies = !!(opening && openingDate && monthEnd && openingDate <= monthEnd);
        var ledgerStartDate = openingApplies ? openingDate : (monthEnd && monthEnd >= '2027-01-01' ? '2027-01-01' : null);
        if (openingApplies) {
            Object.keys(opening.coaBalances || {}).forEach(function(code) {
                if (!saldos[code]) return;
                var row = opening.coaBalances[code] || {};
                saldos[code].debit += Number(row.debit) || 0;
                saldos[code].kredit += Number(row.credit) || 0;
            });
        }

        // 2. Data saldo awal legacy tidak dicampur dengan opening book baru.
        // 3. Hanya jurnal sampai akhir bulan laporan yang dihitung. Jika buku baru
        //    sudah efektif, abaikan jurnal sebelum tanggal pembukaan agar tidak dobel.
        this.dataJurnal.forEach(function(j) {
            var journalDate = MesinKeuangan.dateKey(j.tanggal);
            if (!journalDate || !monthEnd || journalDate > monthEnd) return;
            if (ledgerStartDate && journalDate < ledgerStartDate) return;
            if (j.akunDebit && saldos[j.akunDebit]) saldos[j.akunDebit].debit += (j.debit || 0);
            if (j.akunKredit && saldos[j.akunKredit]) saldos[j.akunKredit].kredit += (j.kredit || 0);
        });
        return saldos;
    },

    // Laba rugi harus memakai mutasi pada bulan terpilih saja. Neraca dan
    // neraca saldo tetap memakai saldo pembukaan + seluruh jurnal sejak cutoff.
    hitungSaldoAkunPeriode: function() {
        var startDate = this.currentMonth + '-01';
        var endDate = MesinKeuangan.periodEndDate(this.currentMonth);
        var opening = this.dataSaldoAwal.find(function(sa) {
            return sa && sa.schemaVersion === 2 && sa.jenis === 'pembukaan_buku' && sa.status === 'posted';
        });
        var openingDate = opening ? MesinKeuangan.dateKey(opening.tanggalEfektif) : null;
        if (openingDate && openingDate > startDate) startDate = openingDate;
        return MesinKeuangan.summarizeJournal(this.dataJurnal, this.COA, startDate, endDate);
    },

    // FIX #10: Export Excel Jurnal menampilkan Tipe Jurnal
    exportJurnalExcel: function() {
        var data = [['Tanggal', 'Keterangan', 'Akun', 'Debit', 'Kredit', 'Tipe Jurnal']];
        var sortedJurnal = this.dataJurnal.slice().sort(function(a,b) { return (a.tanggal || '').localeCompare(b.tanggal || ''); });
        
        sortedJurnal.forEach(function(j) {
            var namaDebit = j.akunDebit ? (AppKeuanganAkuntansi.COA[j.akunDebit] ? AppKeuanganAkuntansi.COA[j.akunDebit].nama : j.akunDebit) : '';
            var namaKredit = j.akunKredit ? (AppKeuanganAkuntansi.COA[j.akunKredit] ? AppKeuanganAkuntansi.COA[j.akunKredit].nama : j.akunKredit) : '';
            data.push([j.tanggal, j.keterangan, namaDebit || namaKredit, j.debit || 0, j.kredit || 0, j.tipeJurnal || 'Otomatis']);
        });

        var ws = XLSX.utils.aoa_to_sheet(data);
        var wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, "Jurnal Umum");
        XLSX.writeFile(wb, "Jurnal_Umum_" + this.currentMonth + ".xlsx");
        Utils.toast('Excel berhasil diexport!', 'success');
    },

    exportPDF: function(tipe) {
        const { jsPDF } = window.jspdf;
        var doc = new jsPDF();
        var saldos = tipe === 'labaRugi' ? this.hitungSaldoAkunPeriode() : this.hitungSaldoAkun();

        if (tipe === 'labaRugi') {
            doc.text("Laporan Laba Rugi - Aulia Apotek Klinik", 105, 15, { align: 'center' });
            doc.text("Periode: " + this.currentMonth, 105, 22, { align: 'center' });
            
            var totalPendapatan = saldos['4-1100'].kredit + saldos['4-1200'].kredit + saldos['4-1300'].kredit + saldos['4-1400'].kredit + saldos['4-1500'].kredit;
            var totalHPP = saldos['5-1100'].debit + saldos['5-1200'].debit;
            var totalBebanOp = saldos['5-2100'].debit + saldos['5-2200'].debit + saldos['5-2300'].debit + saldos['5-2400'].debit + saldos['5-2500'].debit + saldos['5-3000'].debit;
            var labaBersih = totalPendapatan - totalHPP - totalBebanOp;

            doc.autoTable({
                startY: 30, head: [['Deskripsi', 'Nominal (Rp)']],
                body: [
                    ['PENDAPATAN', ''],
                    ['Penjualan Obat Non-PPN', Utils.formatRupiah(saldos['4-1100'].kredit)],
                    ['Penjualan Obat PPN', Utils.formatRupiah(saldos['4-1200'].kredit)],
                    ['Pendapatan Tindakan Medis', Utils.formatRupiah(saldos['4-1300'].kredit)],
                    ['Pendapatan Jasa Resep/Racik', Utils.formatRupiah(saldos['4-1400'].kredit)],
                    [{ content: 'Total Pendapatan', styles: { fontStyle: 'bold' } }, { content: Utils.formatRupiah(totalPendapatan), styles: { fontStyle: 'bold' } }],
                    ['HPP', ''],
                    ['HPP Obat Non-PPN', '(-) ' + Utils.formatRupiah(saldos['5-1100'].debit)],
                    ['HPP Obat PPN', '(-) ' + Utils.formatRupiah(saldos['5-1200'].debit)],
                    [{ content: 'Total HPP', styles: { fontStyle: 'bold' } }, { content: '(-) ' + Utils.formatRupiah(totalHPP), styles: { fontStyle: 'bold' } }],
                    [{ content: 'LABA KOTOR', styles: { fontStyle: 'bold' } }, { content: Utils.formatRupiah(totalPendapatan - totalHPP), styles: { fontStyle: 'bold' } }],
                    ['BEBAN OPERASIONAL', ''],
                    ['Beban Gaji', '(-) ' + Utils.formatRupiah(saldos['5-2100'].debit)],
                    ['Beban Tunjangan', '(-) ' + Utils.formatRupiah(saldos['5-2200'].debit)],
                    ['Beban Operasional', '(-) ' + Utils.formatRupiah(saldos['5-2300'].debit)],
                    ['Beban Penyusutan', '(-) ' + Utils.formatRupiah(saldos['5-2400'].debit)],
                    ['Beban Lain-lain', '(-) ' + Utils.formatRupiah(saldos['5-3000'].debit)],
                    [{ content: 'Total Beban', styles: { fontStyle: 'bold' } }, { content: '(-) ' + Utils.formatRupiah(totalBebanOp), styles: { fontStyle: 'bold' } }],
                    [{ content: 'LABA BERSIH', styles: { fontStyle: 'bold', fillColor: [22, 163, 74], textColor: 255 } }, { content: Utils.formatRupiah(labaBersih), styles: { fontStyle: 'bold', fillColor: [22, 163, 74], textColor: 255 } }]
                ], theme: 'grid', headStyles: { fillColor: [37, 99, 235] }
            });
            doc.save("Laba_Rugi_" + this.currentMonth + ".pdf");
        } else if (tipe === 'neraca') {
            doc.text("Neraca - Aulia Apotek Klinik", 105, 15, { align: 'center' });
            doc.text("Per " + new Date(MesinKeuangan.periodEndDate(this.currentMonth) + 'T00:00:00').toLocaleDateString('id-ID'), 105, 22, { align: 'center' });

            var totalAset = 0; var bodyAset = [];
            for (var k in this.COA) {
                if (this.COA[k].kategori === 'Aset') {
                    var bal = saldos[k].debit - saldos[k].kredit;
                    if (bal !== 0) { totalAset += bal; bodyAset.push([this.COA[k].nama, Utils.formatRupiah(bal)]); }
                }
            }
            bodyAset.push([{ content: 'Total Aset', styles: { fontStyle: 'bold' } }, { content: Utils.formatRupiah(totalAset), styles: { fontStyle: 'bold' } }]);
            doc.autoTable({ startY: 30, head: [['ASET', 'Nominal (Rp)']], body: bodyAset, theme: 'grid', headStyles: { fillColor: [37, 99, 235] } });

            var totalKewajiban = 0, totalEkuitas = 0; var bodyPasiva = [];
            bodyPasiva.push([{ content: 'KEWAJIBAN', styles: { fontStyle: 'bold' } }, '']);
            for (var k2 in this.COA) {
                if (this.COA[k2].kategori === 'Kewajiban') {
                    var balK = saldos[k2].kredit - saldos[k2].debit;
                    if (balK !== 0) { totalKewajiban += balK; bodyPasiva.push([this.COA[k2].nama, Utils.formatRupiah(balK)]); }
                }
            }
            bodyPasiva.push([{ content: 'EKUITAS', styles: { fontStyle: 'bold' } }, '']);
            var modal = saldos['3-1000'].kredit - saldos['3-1000'].debit;
            var prive = saldos['3-2000'].debit - saldos['3-2000'].kredit;
            var labaDitahan = saldos['3-3000'].kredit - saldos['3-3000'].debit;
            var totalPendapatan2 = saldos['4-1100'].kredit + saldos['4-1200'].kredit + saldos['4-1300'].kredit + saldos['4-1400'].kredit + saldos['4-1500'].kredit;
            var totalHPP2 = saldos['5-1100'].debit + saldos['5-1200'].debit;
            var totalBebanOp2 = saldos['5-2100'].debit + saldos['5-2200'].debit + saldos['5-2300'].debit + saldos['5-2400'].debit + saldos['5-2500'].debit + saldos['5-3000'].debit;
            var labaBersih2 = totalPendapatan2 - totalHPP2 - totalBebanOp2;

            if(modal !== 0) { bodyPasiva.push(['Modal Pemilik', Utils.formatRupiah(modal)]); totalEkuitas += modal; }
            if(prive !== 0) { bodyPasiva.push(['Prive Pemilik', '(-) ' + Utils.formatRupiah(prive)]); totalEkuitas -= prive; }
            if(labaDitahan !== 0) { bodyPasiva.push(['Laba Ditahan', Utils.formatRupiah(labaDitahan)]); totalEkuitas += labaDitahan; }
            bodyPasiva.push(['Laba Periode Berjalan', Utils.formatRupiah(labaBersih2)]); totalEkuitas += labaBersih2;
            bodyPasiva.push([{ content: 'Total Kewajiban & Ekuitas', styles: { fontStyle: 'bold' } }, { content: Utils.formatRupiah(totalKewajiban + totalEkuitas), styles: { fontStyle: 'bold' } }]);
            var selisihNeracaPdf = Math.abs(totalAset - (totalKewajiban + totalEkuitas));
            if (selisihNeracaPdf > 0.01) bodyPasiva.push([{ content: 'PERINGATAN: NERACA TIDAK BALANCE', styles: { textColor: [220, 38, 38], fontStyle: 'bold' } }, { content: 'Selisih ' + Utils.formatRupiah(selisihNeracaPdf), styles: { textColor: [220, 38, 38], fontStyle: 'bold' } }]);
            doc.autoTable({ startY: doc.lastAutoTable.finalY + 10, head: [['KEWAJIBAN & EKUITAS', 'Nominal (Rp)']], body: bodyPasiva, theme: 'grid', headStyles: { fillColor: [37, 99, 235] } });
            doc.save("Neraca_" + this.currentMonth + ".pdf");
        }
        Utils.toast('PDF berhasil diexport!', 'success');
    },

    // FITUR BARU (#8): export setiap struktur laporan akuntansi ke Excel, tidak hanya Jurnal Umum.
    exportBukuBesarExcel: function() {
        var akunId = document.getElementById('bb-akun') ? document.getElementById('bb-akun').value : '';
        if (!akunId) { Utils.toast('Pilih akun terlebih dahulu.', 'error'); return; }
        var akun = this.COA[akunId];
        var saldo = 0;
        var reportEndDate = MesinKeuangan.periodEndDate(this.currentMonth);
        var opening = this.dataSaldoAwal.find(function(sa) {
            return sa && sa.schemaVersion === 2 && sa.jenis === 'pembukaan_buku' && sa.status === 'posted';
        });
        var openingDate = opening ? MesinKeuangan.dateKey(opening.tanggalEfektif) : null;
        var ledgerStartDate = openingDate && reportEndDate && openingDate <= reportEndDate
            ? openingDate : (reportEndDate && reportEndDate >= '2027-01-01' ? '2027-01-01' : null);
        if (opening && openingDate && reportEndDate && openingDate <= reportEndDate && opening.coaBalances && opening.coaBalances[akunId]) {
            var openingRow = opening.coaBalances[akunId];
            saldo = (Number(openingRow.debit) || 0) - (Number(openingRow.credit) || 0);
        }
        // Jangan fallback ke saldoAwal legacy ketika pembukaan buku v2 belum berlaku.

        var data = [['Buku Besar: ' + akunId + ' - ' + akun.nama], ['Periode: ' + this.currentMonth], [], ['Tanggal', 'Keterangan', 'Debit', 'Kredit', 'Saldo']];
        data.push(['', 'Saldo Awal', '', '', (saldo >= 0 ? saldo : -saldo) + ' (' + (saldo >= 0 ? 'D' : 'K') + ')']);

        this.dataJurnal.filter(function(j) {
            var journalDate = MesinKeuangan.dateKey(j.tanggal);
            return (j.akunDebit === akunId || j.akunKredit === akunId) &&
                !!journalDate && !!reportEndDate && journalDate <= reportEndDate &&
                (!ledgerStartDate || journalDate >= ledgerStartDate);
        })
            .sort(function(a, b) { return (a.tanggal || '').localeCompare(b.tanggal || ''); })
            .forEach(function(j) {
                var debit = j.akunDebit === akunId ? (j.debit || 0) : 0;
                var kredit = j.akunKredit === akunId ? (j.kredit || 0) : 0;
                saldo += (debit - kredit);
                data.push([j.tanggal, j.keterangan, debit || '', kredit || '', Math.abs(saldo) + ' (' + (saldo >= 0 ? 'D' : 'K') + ')']);
            });

        var ws = XLSX.utils.aoa_to_sheet(data);
        var wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, "Buku Besar");
        XLSX.writeFile(wb, "Buku_Besar_" + akunId + "_" + this.currentMonth + ".xlsx");
        Utils.toast('Excel berhasil diexport!', 'success');
    },

    exportNeracaSaldoExcel: function() {
        var saldos = this.hitungSaldoAkun();
        var data = [['Neraca Saldo - Periode ' + this.currentMonth], [], ['Kode', 'Nama Akun', 'Debit', 'Kredit']];
        var totalD = 0, totalK = 0;

        for (var k in this.COA) {
            var d = saldos[k].debit, c = saldos[k].kredit;
            if (d === 0 && c === 0) continue;
            if (this.COA[k].saldoNormal === 'Debit') {
                var balD = d - c; totalD += balD > 0 ? balD : 0; totalK += balD < 0 ? Math.abs(balD) : 0;
                if (balD !== 0) data.push([k, this.COA[k].nama, balD > 0 ? balD : '', balD < 0 ? Math.abs(balD) : '']);
            } else {
                var balK = c - d; totalK += balK > 0 ? balK : 0; totalD += balK < 0 ? Math.abs(balK) : 0;
                if (balK !== 0) data.push([k, this.COA[k].nama, balK < 0 ? Math.abs(balK) : '', balK > 0 ? balK : '']);
            }
        }
        data.push(['', 'TOTAL', totalD, totalK]);

        var ws = XLSX.utils.aoa_to_sheet(data);
        var wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, "Neraca Saldo");
        XLSX.writeFile(wb, "Neraca_Saldo_" + this.currentMonth + ".xlsx");
        Utils.toast('Excel berhasil diexport!', 'success');
    },

    exportSaldoAwalExcel: function() {
        var data = [['Saldo Awal Akun'], [], ['Kode', 'Nama Akun', 'Tipe', 'Nominal']];
        var self = this;
        this.dataSaldoAwal.forEach(function(sa) {
            var akun = self.COA[sa.akunId];
            data.push([sa.akunId, akun ? akun.nama : sa.akunId, sa.tipe === 'debit' ? 'Debit' : 'Kredit', sa.nominal || 0]);
        });

        var ws = XLSX.utils.aoa_to_sheet(data);
        var wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, "Saldo Awal");
        XLSX.writeFile(wb, "Saldo_Awal.xlsx");
        Utils.toast('Excel berhasil diexport!', 'success');
    },

    exportJurnalPenutupExcel: function() {
        var data = [['Jurnal Penutup - Periode ' + this.currentMonth], [], ['Tanggal', 'Keterangan', 'Akun Debit', 'Akun Kredit', 'Nominal']];
        var self = this;
        var penutup = this.dataJurnal.filter(function(j) { return j.tipeJurnal === 'Penutup'; });

        if (penutup.length === 0) { Utils.toast('Belum ada jurnal penutup untuk periode ini.', 'error'); return; }

        penutup.forEach(function(j) {
            var namaD = j.akunDebit ? (self.COA[j.akunDebit] ? self.COA[j.akunDebit].nama : j.akunDebit) : '-';
            var namaK = j.akunKredit ? (self.COA[j.akunKredit] ? self.COA[j.akunKredit].nama : j.akunKredit) : '-';
            data.push([j.tanggal, j.keterangan, namaD, namaK, j.debit || j.kredit || 0]);
        });

        var ws = XLSX.utils.aoa_to_sheet(data);
        var wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, "Jurnal Penutup");
        XLSX.writeFile(wb, "Jurnal_Penutup_" + this.currentMonth + ".xlsx");
        Utils.toast('Excel berhasil diexport!', 'success');
    }
};

