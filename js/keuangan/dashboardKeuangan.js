/**
 * js/keuangan/dashboardKeuangan.js
 * Dashboard Keuangan Terpadu — Ringkasan Kas, Pendapatan, Beban, Aset, Hutang & Piutang.
 * Menggabungkan data dari beberapa modul (transaksi, kasKeluar, pembelian, payrollHistory,
 * piutangKaryawan) menjadi satu tampilan ringkas untuk pemilik/keuangan.
 */

window.AppKeuanganDashboardKeuangan = {

    currentMonth: new Date().toISOString().slice(0, 7),
    raw: null,      // hasil query mentah
    activeTab: 'ringkasan',

    // Kategori kode akun aset (dipakai modul Akuntansi & form Pengeluaran)
    ASSET_CODES: {
        '1-1500': 'Perlengkapan & ATK',
        '1-2100': 'Peralatan Medis',
        '1-2200': 'Peralatan Apotek & Furniture'
    },

    render: function() {
        var html = '<div class="page-enter max-w-7xl space-y-5">';

        html += '  <div class="flex flex-col md:flex-row md:items-center md:justify-between gap-3">';
        html += '    <div>';
        html += '      <h2 class="text-2xl font-black text-slate-800 dark:text-white">Dashboard Keuangan</h2>';
        html += '      <p class="text-sm text-slate-500 dark:text-slate-400">Ringkasan lengkap kas, pendapatan, beban, aset, hutang & piutang</p>';
        html += '    </div>';
        html += '    <div class="flex items-center gap-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg p-1 self-start">';
        html += '      <input type="month" id="dk-filter-bulan" value="' + this.currentMonth + '" class="px-3 py-1.5 bg-transparent dark:text-white text-sm rounded-md outline-none">';
        html += '      <button onclick="AppKeuanganDashboardKeuangan.init()" class="bg-primary-600 hover:bg-primary-700 text-white text-sm px-4 py-1.5 rounded-md font-medium flex items-center gap-1.5"><i data-lucide="refresh-cw" class="w-3.5 h-3.5"></i>Tampilkan</button>';
        html += '    </div>';
        html += '  </div>';

        html += '  <div id="dk-saldo-aktual" class="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3"><div class="col-span-full text-xs text-slate-400 py-3">Memuat saldo keseluruhan...</div></div>';
        html += '  <div class="flex gap-1 bg-slate-100 dark:bg-slate-800 rounded-lg p-1 overflow-x-auto" id="dk-tabs">';
        var tabs = [
            { id: 'ringkasan', label: 'Ringkasan', icon: 'layout-dashboard' },
            { id: 'tren', label: 'Tren Kas', icon: 'line-chart' },
            { id: 'beban', label: 'Rincian Beban', icon: 'receipt' },
            { id: 'aset', label: 'Aset', icon: 'package' },
            { id: 'hutangPiutang', label: 'Hutang & Piutang', icon: 'scale' }
        ];
        tabs.forEach(function(t) {
            html += '<button onclick="AppKeuanganDashboardKeuangan.switchTab(\'' + t.id + '\')" id="dk-tab-' + t.id + '" class="dk-tab-btn flex-1 min-w-max py-2 px-4 text-sm rounded-md text-slate-500 font-medium hover:text-primary-600 flex items-center justify-center gap-1.5"><i data-lucide="' + t.icon + '" class="w-3.5 h-3.5"></i>' + t.label + '</button>';
        });
        html += '  </div>';

        html += '  <div id="dk-content"><div class="flex justify-center py-20"><div class="spinner"></div></div></div>';
        html += '</div>';
        return html;
    },

    init: function() {
        var self = this;
        var role = window.currentRole || 'apotek';
        if (role !== 'keuangan') {
            var c = document.getElementById('dk-content') || document.getElementById('app-content');
            if (c) c.innerHTML = '<div class="p-8 text-center text-red-500 font-bold bg-white dark:bg-slate-800 rounded-xl border">Akses Ditolak: Halaman Dashboard Keuangan khusus akun Keuangan.</div>';
            return;
        }

        var monthInput = document.getElementById('dk-filter-bulan');
        if (monthInput) this.currentMonth = monthInput.value;
        var bulan = this.currentMonth;
        var startDate = bulan + '-01';
        var parts = bulan.split('-');
        var y = parseInt(parts[0], 10);
        var m = parseInt(parts[1], 10);
        var lastDay = new Date(y, m, 0).getDate();
        var endDate = parts[0] + '-' + parts[1] + '-' + String(lastDay).padStart(2, '0');

        var container = document.getElementById('dk-content');
        if (container) container.innerHTML = '<div class="flex justify-center py-20"><div class="spinner"></div></div>';

        var pTrx = db.collection('transaksi').where('tanggal', '>=', startDate).where('tanggal', '<=', endDate).get();
        var pKasKeluarBulan = db.collection('kasKeluar').where('status', '==', 'approved').where('tanggal', '>=', startDate).where('tanggal', '<=', endDate).get();
        var pKasKeluarSemua = db.collection('kasKeluar').where('status', '==', 'approved').where('tanggal', '>=', '2027-01-01').where('tanggal', '<=', endDate).get();
        var pKasKeluarPending = db.collection('kasKeluar').where('status', '==', 'pending').get();
        var pBeliStok = db.collection('pembelian').where('tanggal', '>=', startDate).where('tanggal', '<=', endDate).get();
        var pBeliSemua = db.collection('pembelian').where('tanggal', '>=', '2027-01-01').where('tanggal', '<=', endDate).get();
        var pGaji = db.collection('payrollHistory').where('bulan', '==', bulan).get();
        var pPiutang = db.collection('piutangKaryawan').get();
        // INTEGRASI: pendapatan non-operasional (modul Pendapatan Lain - sewa, bunga bank, komisi, dll)
        var pPendapatanLain = db.collection('pendapatanLain').where('tanggal', '>=', startDate).where('tanggal', '<=', endDate).get();
        var pKasMasuk = db.collection('kasMasuk').where('tanggal', '>=', startDate).where('tanggal', '<=', endDate).get();
        var pSaldoAwal = db.collection('saldoAwal').get();
        var pReturHutang = db.collection('retur').where('status', '==', 'dikonfirmasi').where('tanggal', '>=', '2027-01-01').where('tanggal', '<=', endDate).get().catch(function(error) {
            console.warn('[Dashboard Keuangan] Gagal memuat data retur; saldo utang pemasok tidak dapat diverifikasi:', error && (error.message || error));
            return { docs: [], sourceAvailable: false };
        });

        Promise.all([pTrx, pKasKeluarBulan, pKasKeluarSemua, pKasKeluarPending, pBeliStok, pBeliSemua, pGaji, pPiutang, pPendapatanLain, pKasMasuk, pSaldoAwal, pReturHutang])
            .then(function(results) {
                self.raw = {
                    trx: self._toArr(results[0]),
                    kasKeluarBulan: self._toArr(results[1]),
                    kasKeluarSemua: self._toArr(results[2]),
                    kasKeluarPending: self._toArr(results[3]),
                    beliBulan: self._toArr(results[4]),
                    beliSemua: self._toArr(results[5]),
                    gaji: self._toArr(results[6]),
                    piutang: self._toArr(results[7]),
                    pendapatanLain: self._toArr(results[8]),
                    kasMasuk: self._toArr(results[9]),
                    saldoAwal: self._toArr(results[10]),
                    returHutang: self._toArr(results[11]),
                    returHutangAvailable: results[11].sourceAvailable !== false,
                    startDate: startDate,
                    endDate: endDate,
                    bulan: bulan
                };
                self.compute();
                self.switchTab(self.activeTab);
                self._loadSaldoAktual();
            }).catch(function(err) {
                var c = document.getElementById('dk-content');
                if (c) c.innerHTML = '<div class="p-6 text-center text-red-500 bg-white dark:bg-slate-800 rounded-xl border">Gagal memuat data: ' + Utils.escapeHtml(err.message) + '</div>';
            });
    },

    _loadSaldoAktual: function() {
        var el = document.getElementById('dk-saldo-aktual');
        if (!el || (window.currentRole || '') !== 'keuangan') return;

        var self = this;
        el.innerHTML = '<div class="col-span-full text-sm text-slate-500">Memeriksa saldo aktual dari sumber transaksi...</div>';
        function safeRead(query) {
            return query.then(function(snapshot) { return { snapshot: snapshot, ok: true }; })
                .catch(function(error) {
                    console.warn('Sumber saldo dashboard tidak dapat dibaca:', error.message || error);
                    return { snapshot: null, ok: false };
                });
        }
        Promise.all([
            safeRead(db.collection('transaksi').get()),
            safeRead(db.collection('kasKeluar').where('status', '==', 'approved').get()),
            safeRead(db.collection('pendapatanLain').get()),
            safeRead(db.collection('saldoAwal').get()),
            safeRead(db.collection('pembelian').get()),
            safeRead(db.collection('kasMasuk').get()),
            safeRead(db.collection('rekeningSaldo').get()),
            safeRead(db.collection('mutasiSaldo').get())
        ]).then(function(results) {
            function rows(index) {
                var snap = results[index].snapshot;
                return snap && snap.docs ? snap.docs.map(function(doc) {
                    return Object.assign({ id: doc.id }, doc.data() || {});
                }) : [];
            }
            var sales = rows(0);
            var kasKeluar = rows(1);
            var otherIncome = rows(2);
            var openingRows = rows(3);
            var purchases = rows(4);
            var kasMasuk = rows(5);
            var accounts = rows(6).filter(function(a) { return a.id !== 'kas'; });
            var transfers = rows(7);
            var opening = openingRows.find(function(row) {
                return row.id === 'pembukaan-buku-v2' && row.schemaVersion === 2 &&
                    row.jenis === 'pembukaan_buku' && row.status === 'posted';
            }) || null;

            // Kas keluar tertaut adalah bukti arus kas aktual. Kurangi nominalnya dari
            // nilai pembayaran faktur; jangan menghilangkan seluruh faktur hanya karena
            // satu kasKeluar ditemukan (faktur dapat dibayar bertahap).
            var expenses = kasKeluar.slice();
            var purchaseReconciliation = MesinKeuangan.reconcilePurchasePayments(purchases, kasKeluar);
            purchaseReconciliation.forEach(function(payment) {
                if (payment.unlinkedPaidAmount <= 0) return;
                expenses.push({
                    tanggal: payment.date,
                    jumlah: payment.unlinkedPaidAmount,
                    status: 'approved',
                    akunSumberId: payment.accountId || null,
                    referenceId: payment.purchaseId || null,
                    sumberRekonsiliasi: 'sisa_pembayaran_faktur'
                });
            });

            // kasMasuk dari retur supplier adalah arus kas, bukan pendapatan usaha.
            // Hindari duplikasi jika sebuah kas masuk juga direferensikan oleh sumber income lain.
            var knownIncomeIds = {};
            sales.concat(otherIncome).forEach(function(row) {
                if (row.id) knownIncomeIds[String(row.id)] = true;
            });
            var seenCashReceipts = {};
            var approvedCashReceipts = kasMasuk.filter(function(row) {
                if (row.status && row.status !== 'approved') return false;
                var reference = row.referenceId ? String(row.referenceId) : '';
                if (reference && (knownIncomeIds[reference] || seenCashReceipts[reference])) return false;
                if (reference) seenCashReceipts[reference] = true;
                return true;
            });
            var income = sales.concat(otherIncome, approvedCashReceipts);
            var sourcesComplete = results.every(function(item) { return item.ok; }) && !!opening;
            var reason = !opening
                ? 'Saldo belum terverifikasi: pembukaan buku bertanggal efektif belum tersedia.'
                : (!sourcesComplete
                    ? 'Saldo belum terverifikasi: satu atau lebih sumber transaksi tidak dapat dibaca.'
                    : 'Saldo belum terverifikasi: ada transaksi yang belum dapat dipetakan ke kas, QRIS, atau rekening tertentu.');
            var today = MesinKeuangan.dateKey(new Date());
            var selectedEnd = self.raw && self.raw.endDate ? self.raw.endDate : today;
            var args = {
                opening: opening || {},
                income: income,
                expenses: expenses,
                transfers: transfers,
                accounts: accounts,
                sourcesComplete: sourcesComplete,
                reason: reason
            };
            var current = MesinKeuangan.calculateLedgerBalances(Object.assign({}, args, { endDate: today }));
            var historical = MesinKeuangan.calculateLedgerBalances(Object.assign({}, args, { endDate: selectedEnd }));
            function value(summary, key) {
                return summary.verified ? Utils.formatRupiah(Number(summary.balances[key]) || 0) :
                    '<span class="text-amber-600">Belum terverifikasi</span>';
            }
            var bankAccounts = accounts.filter(function(a) { return a.aktif !== false && a.tipe === 'bank'; });
            var html = '';
            html += '<div class="bg-white dark:bg-slate-800 p-4 rounded-xl border"><p class="text-[11px] font-bold uppercase text-slate-400">Tunai</p><p class="text-lg font-bold mt-2">' + value(current, 'cash') + '</p></div>';
            html += '<div class="bg-white dark:bg-slate-800 p-4 rounded-xl border"><p class="text-[11px] font-bold uppercase text-slate-400">QRIS</p><p class="text-lg font-bold mt-2">' + value(current, 'qris') + '</p></div>';
            bankAccounts.forEach(function(account) {
                html += '<div class="bg-white dark:bg-slate-800 p-4 rounded-xl border"><p class="text-[11px] font-bold uppercase text-slate-400">' + Utils.escapeHtml(account.nama || account.bank || 'Rekening') + '</p><p class="text-lg font-bold mt-2">' + value(current, account.id) + '</p></div>';
            });
            html += '<div class="bg-slate-900 text-white p-4 rounded-xl"><p class="text-[11px] font-bold uppercase text-slate-300">Total seluruh saldo saat ini</p><p class="text-lg font-bold text-emerald-300 mt-2">' + (current.verified ? Utils.formatRupiah(current.total) : '<span class="text-amber-300">Belum terverifikasi</span>') + '</p></div>';
            html += '<div class="col-span-full border-t pt-3 mt-2 text-sm font-semibold text-slate-700 dark:text-slate-200">Saldo historis per ' + Utils.escapeHtml(historical.asOf || selectedEnd || '-') + '</div>';
            html += '<div class="bg-slate-50 dark:bg-slate-800/70 p-3 rounded-xl border"><p class="text-xs text-slate-500">Tunai historis</p><p class="font-bold mt-1">' + value(historical, 'cash') + '</p></div>';
            html += '<div class="bg-slate-50 dark:bg-slate-800/70 p-3 rounded-xl border"><p class="text-xs text-slate-500">QRIS historis</p><p class="font-bold mt-1">' + value(historical, 'qris') + '</p></div>';
            bankAccounts.forEach(function(account) {
                html += '<div class="bg-slate-50 dark:bg-slate-800/70 p-3 rounded-xl border"><p class="text-xs text-slate-500">' + Utils.escapeHtml(account.nama || 'Rekening') + ' historis</p><p class="font-bold mt-1">' + value(historical, account.id) + '</p></div>';
            });
            html += '<div class="bg-slate-900 text-white p-3 rounded-xl"><p class="text-xs text-slate-300">Total saldo historis</p><p class="font-bold mt-1">' + (historical.verified ? Utils.formatRupiah(historical.total) : '<span class="text-amber-300">Belum terverifikasi</span>') + '</p></div>';
            if (!current.verified) html += '<div class="col-span-full rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">' + Utils.escapeHtml(current.reason || reason) + '</div>';
            el.innerHTML = html;
        }).catch(function(error) {
            el.innerHTML = '<div class="col-span-full text-sm text-rose-600">Gagal menghitung saldo: ' + Utils.escapeHtml(error.message || 'Kesalahan sumber data') + '</div>';
        });
    },

    _toArr: function(snap) {
        // Mendukung QuerySnapshot Firestore dan fallback { docs: [] } saat query opsional gagal.
        if (!snap) return [];
        var docs = null;
        if (typeof snap.forEach === 'function') {
            docs = [];
            snap.forEach(function(doc) { docs.push(doc); });
        } else if (Array.isArray(snap.docs)) {
            docs = snap.docs;
        } else if (Array.isArray(snap)) {
            docs = snap;
        } else {
            console.warn('[Dashboard Keuangan] Format snapshot tidak dikenali; data dikosongkan.', snap);
            return [];
        }
        return docs.map(function(doc) {
            if (doc && typeof doc.data === 'function') {
                var data = doc.data() || {};
                data.id = doc.id;
                return data;
            }
            return doc && typeof doc === 'object' ? Object.assign({}, doc) : {};
        });
    },

    // Hitung seluruh angka ringkasan dari data mentah
    compute: function() {
        var r = this.raw;
        var self = this;

        var finance = MesinKeuangan.summarizeFinancial({
            sales: r.trx,
            expenses: r.kasKeluarBulan,
            purchases: r.beliBulan,
            payroll: r.gaji,
            otherIncome: r.pendapatanLain,
            cashIncome: r.kasMasuk,
            startDate: r.startDate,
            endDate: r.endDate,
            missingSources: ['kasMasuk', 'retur', 'saldo awal efektif'],
            sourcesComplete: false
        });
        var pendapatan = finance.sales.revenueGross + finance.otherIncome;
        var cashIn = finance.sales.receipts.cash;
        var transferIn = finance.sales.receipts.bank;
        var qrisIn = finance.sales.receipts.qris;
        var pendapatanLainBulan = finance.otherIncome;
        var hppBulan = finance.sales.hpp + finance.sales.actionCost;
        var bebanOperasional = finance.expenses.operating;
        var bayarHutangBulan = finance.expenses.debtPayments;
        var thrBulan = finance.expenses.thrCash + finance.payroll.thrExpense;
        var gajiBulan = finance.payroll.expense;
        var pembelianStok = finance.purchases.total;
        var bebanPerKategori = {};
        var asetDibeliBulanIni = 0;
        r.kasKeluarBulan.forEach(function(k) {
            var normalized = MesinKeuangan.classifyExpense(k);
            if (self.ASSET_CODES.hasOwnProperty(k.akunDebit)) asetDibeliBulanIni += normalized.amount;
            else if (normalized.type === 'operasional') {
                var category = k.kategori || 'Operasional';
                bebanPerKategori[category] = (bebanPerKategori[category] || 0) + normalized.amount;
            }
        });
        var totalBebanBulan = hppBulan + bebanOperasional + gajiBulan + thrBulan;
        var labaRugi = finance.netProfit;

        var kasKeluarPendingTotal = 0;
        r.kasKeluarPending.forEach(function(k) { kasKeluarPendingTotal += (k.jumlah || 0); });

        // Roll-forward hutang: saldo pembukaan + faktur sejak cutoff - pembayaran.
        // Faktur lama tidak ditambahkan lagi karena sudah tercakup di akun 2-1100.
        var openingBook = r.saldoAwal.find(function(row) {
            return row && row.schemaVersion === 2 && row.jenis === 'pembukaan_buku' && row.status === 'posted';
        }) || null;
        var supplierLiability = MesinKeuangan.calculateSupplierLiability({
            opening: openingBook || {},
            purchases: r.beliSemua,
            payments: r.kasKeluarSemua,
            returns: r.returHutang,
            sourcesComplete: r.returHutangAvailable !== false,
            endDate: r.endDate
        });
        var hutangBelumLunas = supplierLiability.verified ? supplierLiability.balance : null;
        var hutangMenunggu = 0, hutangCount = supplierLiability.verified ? supplierLiability.purchaseCount : 0;
        r.beliSemua.forEach(function(b) {
            if (b.statusPelunasan === 'menunggu_approve') hutangMenunggu += (b.totalHarga || b.nominal || 0);
        });
        // Sebelum dokumen pembukaan v2 tersedia, pertahankan ringkasan lama agar
        // dashboard tidak menampilkan nol seolah-olah saldo utang sudah terverifikasi.
        if (!openingBook) {
            hutangCount = 0;
            hutangBelumLunas = 0;
            r.beliSemua.forEach(function(b) {
                var val = b.totalHarga || b.nominal || 0;
                if (b.statusPelunasan !== 'lunas' && b.statusPelunasan !== 'ditolak' && b.statusPelunasan !== 'menunggu_approve') {
                    hutangBelumLunas += val;
                    hutangCount++;
                }
            });
        }

        // Piutang karyawan dihitung sesuai posisi pada akhir periode terpilih.
        var employeeReceivables = MesinKeuangan.summarizeEmployeeReceivables(r.piutang, r.endDate);
        var piutangBelumLunas = employeeReceivables.verified ? employeeReceivables.balance : null;
        var piutangCount = employeeReceivables.verified ? employeeReceivables.count : 0;

        // Aset kumulatif (semua waktu, dari kasKeluar approved dgn akun aset)
        var asetPerKategori = {};
        var asetItems = [];
        var asetTotal = 0;
        r.kasKeluarSemua.forEach(function(k) {
            if (self.ASSET_CODES.hasOwnProperty(k.akunDebit)) {
                var kat = self.ASSET_CODES[k.akunDebit];
                asetPerKategori[kat] = (asetPerKategori[kat] || 0) + (k.jumlah || 0);
                asetTotal += (k.jumlah || 0);
                asetItems.push(k);
            }
        });
        // FIX (LABEL MENYESATKAN): angka ini adalah AKUMULASI SELURUH PEMBELIAN sepanjang waktu,
        // TANPA dikurangi obat yang sudah terjual -- jadi akan terus membesar selamanya dan TIDAK
        // pernah mencerminkan sisa stok yang sebenarnya (bukan "persediaan", tapi "total belanja
        // kotor sepanjang waktu"). Menghitung persediaan riil dari selisih beli-vs-terjual di sini
        // butuh scan SELURUH histori transaksi (mahal & rawan meleset kalau ada retur/opname manual).
        // Sumber yang benar untuk nilai stok riil adalah modul Stock Opname (js/apotek/stockOpname.js).
        // Variabel & label di bawah diubah agar tidak lagi diklaim sebagai "estimasi persediaan".
        var akumulasiBelanjaStokKotor = 0;
        r.beliSemua.forEach(function(b) {
            if (b.statusPelunasan !== 'ditolak') akumulasiBelanjaStokKotor += (b.totalHarga || b.nominal || 0);
        });

        // Kas masuk vs keluar harian (untuk tren)
        var dailyMap = {};
        var d0 = new Date(r.startDate);
        var d1 = new Date(r.endDate);
        var cursor = new Date(d0);
        while (cursor <= d1) {
            var key = Utils.dateStr(cursor);
            dailyMap[key] = { label: String(cursor.getDate()).padStart(2, '0') + '/' + String(cursor.getMonth() + 1).padStart(2, '0'), Pendapatan: 0, Beban: 0 };
            cursor.setDate(cursor.getDate() + 1);
        }
        Object.keys(dailyMap).forEach(function(date) {
            var dailyFinance = MesinKeuangan.summarizeFinancial({
                sales: r.trx,
                expenses: r.kasKeluarBulan,
                purchases: r.beliBulan,
                otherIncome: r.pendapatanLain,
                cashIncome: r.kasMasuk,
                startDate: date,
                endDate: date
            });
            dailyMap[date].Pendapatan = dailyFinance.cashInflow;
            dailyMap[date].Beban = dailyFinance.cashOutflow;
        });
        var trend = Object.keys(dailyMap).sort().map(function(k) { return dailyMap[k]; });

        this.summary = {
            pendapatan: pendapatan, pendapatanLainBulan: pendapatanLainBulan, cashIn: cashIn, transferIn: transferIn, qrisIn: qrisIn,
            bebanOperasional: bebanOperasional, hppBulan: hppBulan, pembelianStok: pembelianStok, gajiBulan: gajiBulan,
            bayarHutangBulan: bayarHutangBulan, thrBulan: thrBulan,
            totalBebanBulan: totalBebanBulan, labaRugi: labaRugi,
            asetDibeliBulanIni: asetDibeliBulanIni, kasKeluarPendingTotal: kasKeluarPendingTotal,
            hutangBelumLunas: hutangBelumLunas, hutangMenunggu: hutangMenunggu, hutangCount: hutangCount,
            piutangBelumLunas: piutangBelumLunas, piutangCount: piutangCount,
            piutangVerified: employeeReceivables.verified,
            hutangVerified: supplierLiability.verified,
            bebanPerKategori: bebanPerKategori,
            asetPerKategori: asetPerKategori, asetTotal: asetTotal, asetItems: asetItems,
            akumulasiBelanjaStokKotor: akumulasiBelanjaStokKotor,
            keuanganTerverifikasi: finance.verified,
            peringatanKeuangan: finance.warnings,
            trend: trend
        };
    },

    switchTab: function(id) {
        this.activeTab = id;
        document.querySelectorAll('.dk-tab-btn').forEach(function(b) {
            b.classList.remove('bg-white', 'dark:bg-slate-900', 'text-primary-600', 'shadow-sm', 'font-semibold');
        });
        var activeBtn = document.getElementById('dk-tab-' + id);
        if (activeBtn) activeBtn.classList.add('bg-white', 'dark:bg-slate-900', 'text-primary-600', 'shadow-sm', 'font-semibold');

        if (!this.summary) return;

        var renderers = {
            ringkasan: this.renderRingkasan,
            tren: this.renderTren,
            beban: this.renderBeban,
            aset: this.renderAset,
            hutangPiutang: this.renderHutangPiutang
        };
        var fn = renderers[id] || this.renderRingkasan;
        var container = document.getElementById('dk-content');
        if (container) container.innerHTML = fn.call(this);
        if (window.lucide) lucide.createIcons();
        if (id === 'tren') this.renderTrenChart();
    },

    _kpiCard: function(icon, label, value, colorClass, sub) {
        return '<div class="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200/80 dark:border-slate-700/80 p-4 flex items-start gap-3 shadow-sm">' +
            '<div class="w-11 h-11 rounded-xl ' + colorClass + ' flex items-center justify-center flex-shrink-0"><i data-lucide="' + icon + '" class="w-5 h-5"></i></div>' +
            '<div class="min-w-0"><p class="text-[11px] font-bold uppercase tracking-wider text-slate-400">' + label + '</p>' +
            '<h3 class="text-lg font-black text-slate-800 dark:text-white truncate">' + value + '</h3>' +
            (sub ? '<p class="text-[11px] text-slate-400 mt-0.5">' + sub + '</p>' : '') +
            '</div></div>';
    },

    renderRingkasan: function() {
        var s = this.summary;
        var bulanLabel = new Date(this.raw.startDate).toLocaleDateString('id-ID', { month: 'long', year: 'numeric' });
        var html = '<div class="space-y-5">';

        html += '<p class="text-xs text-slate-400 -mt-1">Periode: <span class="font-semibold text-slate-600 dark:text-slate-300">' + bulanLabel + '</span></p>';
        if (!s.keuanganTerverifikasi) html += '<div class="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800"><b>Ringkasan estimasi, belum lengkap.</b> Data tidak tersedia atau belum terpetakan: ' + Utils.escapeHtml((s.peringatanKeuangan || []).slice(0, 4).join(' ')) + '</div>';

        html += '<div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">';
        html += this._kpiCard('trending-up', 'Pendapatan Bulan Ini', Utils.formatRupiah(s.pendapatan), 'bg-emerald-500/10 text-emerald-600', 'Cash ' + Utils.formatRupiah(s.cashIn) + ' • Non-tunai ' + Utils.formatRupiah(s.transferIn + s.qrisIn) + (s.pendapatanLainBulan > 0 ? ' • Pendapatan Lain ' + Utils.formatRupiah(s.pendapatanLainBulan) : ''));
        html += this._kpiCard('trending-down', 'Total Beban Bulan Ini', Utils.formatRupiah(s.totalBebanBulan), 'bg-rose-500/10 text-rose-600', 'Ops ' + Utils.formatRupiah(s.bebanOperasional) + ' • HPP Obat Terjual ' + Utils.formatRupiah(s.hppBulan) + ' • Gaji ' + Utils.formatRupiah(s.gajiBulan) + (s.thrBulan > 0 ? ' • THR ' + Utils.formatRupiah(s.thrBulan) : ''));
        html += this._kpiCard('scale', s.labaRugi >= 0 ? 'Laba Bersih Estimasi' : 'Rugi Bersih Estimasi', Utils.formatRupiah(Math.abs(s.labaRugi)), s.labaRugi >= 0 ? 'bg-primary-500/10 text-primary-600' : 'bg-amber-500/10 text-amber-600', 'Pendapatan − Total Beban (HPP obat terjual, bukan nilai beli)');
        html += this._kpiCard('clock', 'Pengeluaran Menunggu Approve', Utils.formatRupiah(s.kasKeluarPendingTotal), 'bg-amber-500/10 text-amber-600', 'Perlu ditinjau oleh Keuangan');
        html += '</div>';

        html += '<div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">';
        html += this._kpiCard('landmark', 'Total Aset (Kumulatif)', Utils.formatRupiah(s.asetTotal), 'bg-indigo-500/10 text-indigo-600', 'Peralatan, ATK & Furniture');
        // FIX: dulu berlabel "Estimasi Persediaan Obat" padahal cuma akumulasi belanja kotor
        // (tidak dikurangi obat yang sudah terjual). Label & sumber angka diluruskan; untuk nilai
        // stok riil arahkan pengguna ke modul Stock Opname.
        html += this._kpiCard('boxes', 'Akumulasi Belanja Stok (Kotor)', Utils.formatRupiah(s.akumulasiBelanjaStokKotor), 'bg-sky-500/10 text-sky-600', 'Bukan sisa stok riil — cek Stock Opname untuk nilai persediaan aktual');
        html += this._kpiCard('file-text', 'Hutang Usaha Belum Lunas', s.hutangVerified ? Utils.formatRupiah(s.hutangBelumLunas) : 'Belum terverifikasi', 'bg-red-500/10 text-red-600', s.hutangVerified ? s.hutangCount + ' faktur dalam buku baru' : 'Tanggal laporan sebelum cutoff / saldo belum tersedia');
        html += this._kpiCard('wallet', 'Piutang Karyawan', s.piutangVerified ? Utils.formatRupiah(s.piutangBelumLunas) : 'Belum terverifikasi', 'bg-purple-500/10 text-purple-600', s.piutangVerified ? s.piutangCount + ' catatan belum lunas' : 'Tanggal kasbon/pelunasan perlu diperiksa');
        html += '</div>';

        html += '<div class="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200/80 dark:border-slate-700/80 p-5 shadow-sm">';
        html += '<h3 class="font-bold text-slate-800 dark:text-white mb-4 flex items-center gap-2"><i data-lucide="pie-chart" class="w-4 h-4 text-primary-600"></i>Komposisi Beban Bulan Ini</h3>';
        // FIX: dulu memakai s.pembelianStok (nilai BELI stok, bukan beban) sebagai salah satu slice
        // "beban" — sekarang pakai s.hppBulan (HPP/modal obat yang TERJUAL bulan ini). THR
        // ditambahkan sbg slice tersendiri (dulu tersembunyi & tercampur di s.bebanOperasional).
        var totalB = s.bebanOperasional + s.hppBulan + s.gajiBulan + s.thrBulan;
        var rows = [
            { label: 'Beban Operasional', val: s.bebanOperasional, color: 'bg-rose-500' },
            { label: 'HPP Obat Terjual (Modal)', val: s.hppBulan, color: 'bg-amber-500' },
            { label: 'Gaji Karyawan', val: s.gajiBulan, color: 'bg-sky-500' },
            { label: 'THR', val: s.thrBulan, color: 'bg-violet-500' }
        ];
        html += '<div class="space-y-3">';
        rows.forEach(function(row) {
            var pct = totalB > 0 ? Math.round((row.val / totalB) * 100) : 0;
            html += '<div>';
            html += '<div class="flex justify-between text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1"><span>' + row.label + '</span><span>' + Utils.formatRupiah(row.val) + ' (' + pct + '%)</span></div>';
            html += '<div class="w-full h-2 bg-slate-100 dark:bg-slate-700 rounded-full overflow-hidden"><div class="h-full ' + row.color + ' rounded-full" style="width:' + pct + '%"></div></div>';
            html += '</div>';
        });
        html += '</div>';
        // INFO TERPISAH (bukan bagian dari Total Beban / Laba Rugi): nilai kas yang keluar untuk
        // beli stok obat bulan ini. Ditampilkan agar tetap terlihat untuk pemantauan arus kas,
        // tapi diberi label jelas supaya tidak disalahartikan sebagai beban P&L.
        html += '<div class="mt-4 pt-3 border-t border-dashed border-slate-200 dark:border-slate-700 space-y-1.5">';
        html += '<div class="flex justify-between text-xs"><span class="text-slate-400">Kas keluar utk beli stok obat bulan ini (arus kas, bukan beban P&L)</span><span class="font-semibold text-slate-500 dark:text-slate-400">' + Utils.formatRupiah(s.pembelianStok) + '</span></div>';
        // FIX: baris baru -- dulu tersembunyi di dalam "Beban Operasional", sekarang tampil
        // eksplisit sebagai arus kas pelunasan hutang (BUKAN beban P&L, biaya obatnya sudah
        // termasuk di HPP Obat Terjual di atas).
        if (s.bayarHutangBulan > 0) {
            html += '<div class="flex justify-between text-xs"><span class="text-slate-400">Kas keluar utk pelunasan hutang usaha bulan ini (arus kas, bukan beban P&L)</span><span class="font-semibold text-slate-500 dark:text-slate-400">' + Utils.formatRupiah(s.bayarHutangBulan) + '</span></div>';
        }
        html += '</div>';
        html += '</div>';

        html += '</div>';
        return html;
    },

    renderTren: function() {
        var html = '<div class="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200/80 dark:border-slate-700/80 p-5 shadow-sm">';
        html += '<h3 class="font-bold text-slate-800 dark:text-white mb-1">Tren Pendapatan vs Beban Harian</h3>';
        html += '<p class="text-xs text-slate-400 mb-4">Perbandingan arus kas masuk (penjualan) dan keluar (pengeluaran disetujui) per hari dalam periode terpilih</p>';
        html += '<div id="dk-trend-chart" style="height:340px" class="w-full"></div>';
        html += '</div>';
        return html;
    },

    renderTrenChart: function() {
        var container = document.getElementById('dk-trend-chart');
        if (!container || !this.summary) return;

        if (!window.React || !window.ReactDOM || !window.Recharts) {
            this._retry = (this._retry || 0) + 1;
            if (this._retry > 30) {
                container.innerHTML = '<div class="flex items-center justify-center h-full text-slate-400 text-sm">Gagal memuat pustaka grafik.</div>';
                return;
            }
            container.innerHTML = '<div class="flex items-center justify-center h-full text-slate-400 text-sm">Memuat pustaka grafik...</div>';
            var self = this;
            setTimeout(function() { self.renderTrenChart(); }, 300);
            return;
        }
        this._retry = 0;

        try {
            var e = React.createElement;
            var Rc = window.Recharts;
            var data = this.summary.trend;

            var chart = e(Rc.ResponsiveContainer, { width: '100%', height: '100%' },
                e(Rc.LineChart, { data: data, margin: { top: 10, right: 20, left: -10, bottom: 0 } },
                    e(Rc.CartesianGrid, { strokeDasharray: '3 3', className: 'stroke-slate-200 dark:stroke-slate-700/50' }),
                    e(Rc.XAxis, { dataKey: 'label', style: { fontSize: '10px', fill: '#94a3b8' } }),
                    e(Rc.YAxis, {
                        tickFormatter: function(v) { if (v >= 1000000) return 'Rp' + (v / 1000000).toFixed(1) + 'jt'; if (v >= 1000) return 'Rp' + (v / 1000).toFixed(0) + 'rb'; return 'Rp' + v; },
                        style: { fontSize: '10px', fill: '#94a3b8' }
                    }),
                    e(Rc.Tooltip, { formatter: function(v, n) { return ['Rp ' + v.toLocaleString('id-ID'), n]; }, contentStyle: { backgroundColor: '#1e293b', border: 'none', borderRadius: '8px', color: '#fff', fontSize: '11px' } }),
                    e(Rc.Legend, { wrapperStyle: { fontSize: '11px' } }),
                    e(Rc.Line, { type: 'monotone', dataKey: 'Pendapatan', stroke: '#10b981', strokeWidth: 2, dot: false }),
                    e(Rc.Line, { type: 'monotone', dataKey: 'Beban', stroke: '#f43f5e', strokeWidth: 2, dot: false })
                )
            );
            var root = ReactDOM.createRoot(container);
            root.render(chart);
        } catch (err) {
            container.innerHTML = '<div class="text-center py-10 text-red-500 text-sm">Gagal merender grafik: ' + err.message + '</div>';
        }
    },

    renderBeban: function() {
        var s = this.summary;
        var html = '<div class="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200/80 dark:border-slate-700/80 p-5 shadow-sm">';
        html += '<div class="flex items-center justify-between mb-4"><h3 class="font-bold text-slate-800 dark:text-white">Rincian Beban per Kategori</h3>';
        html += '<button onclick="navigateTo(\'laporan/pengeluaran\',\'Pengeluaran\')" class="text-xs font-semibold text-primary-600 flex items-center gap-1">Kelola Pengeluaran <i data-lucide="arrow-right" class="w-3.5 h-3.5"></i></button></div>';

        var kats = Object.keys(s.bebanPerKategori);
        if (kats.length === 0) {
            html += '<p class="text-sm text-slate-400 text-center py-8">Belum ada pengeluaran disetujui pada periode ini.</p>';
        } else {
            var total = kats.reduce(function(sum, k) { return sum + s.bebanPerKategori[k]; }, 0);
            kats.sort(function(a, b) { return s.bebanPerKategori[b] - s.bebanPerKategori[a]; });
            html += '<div class="space-y-3">';
            kats.forEach(function(k) {
                var val = s.bebanPerKategori[k];
                var pct = total > 0 ? Math.round((val / total) * 100) : 0;
                html += '<div><div class="flex justify-between text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1"><span>' + Utils.escapeHtml(k) + '</span><span>' + Utils.formatRupiah(val) + ' (' + pct + '%)</span></div>';
                html += '<div class="w-full h-2 bg-slate-100 dark:bg-slate-700 rounded-full overflow-hidden"><div class="h-full bg-primary-500 rounded-full" style="width:' + pct + '%"></div></div></div>';
            });
            html += '</div>';
        }
        html += '</div>';
        return html;
    },

    renderAset: function() {
        var s = this.summary;
        var html = '<div class="space-y-5">';

        html += '<div class="grid grid-cols-1 sm:grid-cols-3 gap-4">';
        Object.keys(this.ASSET_CODES).forEach(function(code) {
            var kat = window.AppKeuanganDashboardKeuangan.ASSET_CODES[code];
            var val = s.asetPerKategori[kat] || 0;
            html += '<div class="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200/80 dark:border-slate-700/80 p-4"><p class="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1">' + kat + '</p><h3 class="text-lg font-black text-slate-800 dark:text-white">' + Utils.formatRupiah(val) + '</h3></div>';
        });
        html += '</div>';

        html += '<div class="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200/80 dark:border-slate-700/80 p-5 shadow-sm">';
        html += '<h3 class="font-bold text-slate-800 dark:text-white mb-1">Register Aset (dari Pengeluaran Disetujui)</h3>';
        html += '<p class="text-xs text-slate-400 mb-4">Total Nilai Aset Kumulatif: <span class="font-bold text-slate-700 dark:text-slate-200">' + Utils.formatRupiah(s.asetTotal) + '</span></p>';

        if (s.asetItems.length === 0) {
            html += '<p class="text-sm text-slate-400 text-center py-8">Belum ada pembelian aset tercatat.</p>';
        } else {
            html += '<div class="overflow-x-auto"><table class="w-full text-sm"><thead><tr class="text-left text-[11px] uppercase tracking-wider text-slate-400 border-b border-slate-100 dark:border-slate-700"><th class="py-2 pr-3">Tanggal</th><th class="py-2 pr-3">Kategori</th><th class="py-2 pr-3">Keterangan</th><th class="py-2 pr-3 text-right">Nilai</th></tr></thead><tbody>';
            s.asetItems.slice(0, 50).forEach(function(item) {
                var tgl = item.tanggal ? new Date(item.tanggal).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }) : '-';
                html += '<tr class="border-b border-slate-50 dark:border-slate-700/50"><td class="py-2 pr-3 text-slate-500 whitespace-nowrap">' + tgl + '</td><td class="py-2 pr-3 text-slate-600 dark:text-slate-300">' + Utils.escapeHtml(item.kategori || '-') + '</td><td class="py-2 pr-3 text-slate-800 dark:text-white font-medium">' + Utils.escapeHtml(item.keterangan || '-') + '</td><td class="py-2 pr-3 text-right font-bold text-slate-700 dark:text-slate-200">' + Utils.formatRupiah(item.jumlah) + '</td></tr>';
            });
            html += '</tbody></table></div>';
        }
        html += '</div></div>';
        return html;
    },

    renderHutangPiutang: function() {
        var s = this.summary;
        var html = '<div class="grid grid-cols-1 lg:grid-cols-2 gap-5">';

        html += '<div class="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200/80 dark:border-slate-700/80 p-5 shadow-sm">';
        html += '<div class="flex items-center justify-between mb-3"><h3 class="font-bold text-slate-800 dark:text-white">Hutang Usaha</h3><button onclick="navigateTo(\'laporan/hutang\',\'Hutang Usaha\')" class="text-xs font-semibold text-primary-600 flex items-center gap-1">Detail <i data-lucide="arrow-right" class="w-3.5 h-3.5"></i></button></div>';
        html += '<div class="space-y-2 text-sm">';
        html += '<div class="flex justify-between"><span class="text-slate-500">Belum Lunas (' + s.hutangCount + ' faktur)</span><span class="font-bold text-red-600">' + Utils.formatRupiah(s.hutangBelumLunas) + '</span></div>';
        html += '<div class="flex justify-between"><span class="text-slate-500">Menunggu Approval</span><span class="font-bold text-amber-600">' + Utils.formatRupiah(s.hutangMenunggu) + '</span></div>';
        html += '</div></div>';

        html += '<div class="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200/80 dark:border-slate-700/80 p-5 shadow-sm">';
        html += '<div class="flex items-center justify-between mb-3"><h3 class="font-bold text-slate-800 dark:text-white">Piutang Karyawan</h3><button onclick="navigateTo(\'laporan/piutang\',\'Piutang Karyawan\')" class="text-xs font-semibold text-primary-600 flex items-center gap-1">Detail <i data-lucide="arrow-right" class="w-3.5 h-3.5"></i></button></div>';
        html += '<div class="space-y-2 text-sm">';
        html += '<div class="flex justify-between"><span class="text-slate-500">Belum Lunas (' + s.piutangCount + ' catatan)</span><span class="font-bold text-purple-600">' + Utils.formatRupiah(s.piutangBelumLunas) + '</span></div>';
        html += '</div></div>';

        html += '</div>';
        return html;
    }
};

