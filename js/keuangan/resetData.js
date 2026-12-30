/**
 * js/keuangan/resetData.js
 * Reset data koleksi Firebase yang dipilih. Hanya role Keuangan.
 *
 * Catatan:
 * - Menghapus dokumen Firestore di koleksi yang dipilih (bukan hanya cache UI).
 * - Hanya koleksi yang dipilih pengguna yang diproses.
 * - Hak akses Firestore tetap berlaku; beberapa koleksi mungkin tidak dapat dihapus oleh role Keuangan.
 * - Dokumen pada subkoleksi tidak dihapus oleh penghapusan dokumen induk.
 */
window.AppKeuanganResetData = {
    _busy: false,
    collections: [
        { id: 'absensi', label: 'Absensi', detail: 'Riwayat kehadiran karyawan.', checked: false },
        { id: 'antrian', label: 'Antrian', detail: 'Data antrian pasien.', checked: false },
        { id: 'auditLog', label: 'Audit log', detail: 'Catatan aktivitas pengguna dan sistem.', checked: false },
        { id: 'chatReadStatus', label: 'Status baca chat', detail: 'Status pesan yang sudah dibaca.', checked: false },
        { id: 'etalaseProduk', label: 'Produk etalase', detail: 'Data produk etalase.', checked: false },
        { id: 'groupChat', label: 'Grup chat', detail: 'Data dan riwayat percakapan grup.', checked: false },
        { id: 'karyawan', label: 'Karyawan', detail: 'Data master karyawan.', checked: false },
        { id: 'kasKeluar', label: 'Kas keluar', detail: 'Riwayat pengeluaran kas.', checked: false },
        { id: 'masterTindakan', label: 'Master tindakan', detail: 'Data master tindakan klinik.', checked: false },
        { id: 'obat', label: 'Obat', detail: 'Data obat termasuk stok saat ini.', checked: false },
        { id: 'pasien', label: 'Pasien', detail: 'Data master pasien.', checked: false },
        { id: 'payrollHistory', label: 'Riwayat payroll', detail: 'Riwayat pembayaran gaji.', checked: false },
        { id: 'payrollPeriode', label: 'Periode payroll', detail: 'Data periode penggajian.', checked: false },
        { id: 'pembelian', label: 'Pembelian', detail: 'Riwayat pembelian obat dan data hutang pemasok terkait.', checked: false },
        { id: 'pengaturan', label: 'Pengaturan', detail: 'Konfigurasi aplikasi.', checked: false },
        { id: 'pengaturanGaji', label: 'Pengaturan gaji', detail: 'Konfigurasi penggajian.', checked: false },
        { id: 'pengaturanPembagian', label: 'Pengaturan pembagian', detail: 'Konfigurasi pembagian pendapatan.', checked: false },
        { id: 'pengaturanPembagianHistory', label: 'Riwayat pengaturan pembagian', detail: 'Riwayat perubahan konfigurasi pembagian.', checked: false },
        { id: 'persediaanSnapshot', label: 'Snapshot persediaan', detail: 'Snapshot data persediaan.', checked: false },
        { id: 'piutangKaryawan', label: 'Piutang karyawan', detail: 'Catatan piutang karyawan.', checked: false },
        { id: 'rekamMedis', label: 'Rekam medis', detail: 'Data rekam medis pasien.', checked: false },
        { id: 'rekeningSaldo', label: 'Saldo rekening', detail: 'Saldo rekening yang tersimpan.', checked: false },
        { id: 'saldoAwal', label: 'Saldo awal', detail: 'Saldo awal kas dan rekening.', checked: false },
        { id: 'stockOpnameHistory', label: 'Riwayat stok opname', detail: 'Riwayat pemeriksaan stok.', checked: false },
        { id: 'stockOpnameRequests', label: 'Permintaan stok opname', detail: 'Permintaan pemeriksaan stok.', checked: false },
        { id: 'thrTabungan', label: 'Tabungan THR', detail: 'Data tabungan THR karyawan.', checked: false },
        { id: 'transaksi', label: 'Transaksi', detail: 'Riwayat transaksi penjualan.', checked: false },
        { id: 'users', label: 'Users / akun pengguna', detail: 'Akun login dan hak akses seluruh pengguna.', checked: false }
    ],

    render: function () {
        if ((window.currentRole || '') !== 'keuangan') {
            return '<div class="p-8 text-center text-rose-600 font-semibold">Akses ditolak. Menu ini hanya untuk role Keuangan.</div>';
        }
        var html = '<div class="page-enter max-w-4xl mx-auto space-y-6 pb-12">';
        html += '<div class="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-5">';
        html += '<div class="flex items-center gap-3 mb-2"><div class="p-3 rounded-xl bg-rose-50 text-rose-600"><i data-lucide="database-zap" class="w-6 h-6"></i></div><div><h2 class="text-xl font-bold text-slate-800 dark:text-white">Reset Data</h2><p class="text-xs text-slate-500">Hapus riwayat yang dipilih langsung dari Firebase Firestore.</p></div></div>';
        html += '<div class="mt-4 p-4 rounded-xl bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-300 text-sm"><b>Perhatian:</b> Penghapusan bersifat permanen dan tidak dapat dibatalkan. Pastikan data sudah dicadangkan sebelum melanjutkan.</div>';
        html += '</div>';

        html += '<div class="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-5">';
        html += '<div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4"><div><h3 class="font-bold text-slate-800 dark:text-white">Pilih data yang akan dihapus</h3><p class="text-xs text-slate-500 mt-1">Tidak ada koleksi yang dipilih secara otomatis. Pilih sendiri koleksi yang ingin dihapus.</p></div><button onclick="AppKeuanganResetData.setDefault()" class="text-xs font-semibold text-primary-600 hover:underline">Kembalikan pilihan awal</button></div>';
        html += '<div class="space-y-3">';
        this.collections.forEach(function (item) {
            html += '<label class="flex items-start gap-3 p-3 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700/40 cursor-pointer">';
            html += '<input type="checkbox" class="reset-data-check mt-1 w-4 h-4" value="' + item.id + '"' + (item.checked ? ' checked' : '') + '>';
            html += '<span class="min-w-0"><span class="block text-sm font-semibold text-slate-800 dark:text-white">' + item.label + '</span><span class="block text-xs text-slate-500 mt-0.5">' + item.detail + '</span></span></label>';
        });
        html += '</div>';
        html += '<div class="mt-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"><p id="reset-data-status" class="text-xs text-slate-500">Pilih data, lalu periksa jumlah dokumen sebelum menghapus.</p><div class="flex gap-2"><button onclick="AppKeuanganResetData.preview()" class="px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-600 text-sm font-semibold">Periksa jumlah</button><button onclick="AppKeuanganResetData.confirm()" id="reset-data-btn" class="px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-sm font-bold">Hapus data terpilih</button></div></div>';
        html += '</div>';

        html += '<div class="bg-slate-50 dark:bg-slate-900/50 rounded-2xl border border-slate-200 dark:border-slate-700 p-5"><h3 class="font-bold text-sm text-slate-800 dark:text-white mb-2">Data yang tetap dipertahankan</h3><p class="text-xs leading-relaxed text-slate-600 dark:text-slate-400">Tidak ada koleksi yang dihapus otomatis. Hanya koleksi yang Anda centang yang akan diproses. Koleksi obat berisi data obat dan stok; users berisi akun dan hak akses; pasien dan rekamMedis berisi data pasien. Jangan centang koleksi-koleksi tersebut kecuali memang ingin menghapus datanya.</p><p class="text-xs leading-relaxed text-amber-700 dark:text-amber-400 mt-3">Penting: daftar ini mencakup 28 koleksi yang Anda sebutkan. Aturan keamanan Firebase tetap berlaku, sehingga beberapa koleksi (misalnya absensi, auditLog, stockOpnameHistory, dan konfigurasi yang hanya boleh diubah admin) mungkin ditolak untuk role Keuangan. Penghapusan dokumen induk tidak otomatis menghapus subkoleksi di dalamnya.</p></div>';
        html += '</div>';
        return html;
    },

    init: function () {
        if ((window.currentRole || '') !== 'keuangan') {
            Utils.toast('Akses ditolak. Hanya role Keuangan.', 'error');
            return;
        }
    },

    destroy: function () { this._busy = false; },

    _selected: function () {
        return Array.from(document.querySelectorAll('.reset-data-check:checked')).map(function (el) { return el.value; });
    },

    setDefault: function () {
        document.querySelectorAll('.reset-data-check').forEach(function (el) {
            el.checked = false;
        });
        var status = document.getElementById('reset-data-status');
        if (status) status.textContent = 'Semua pilihan dikosongkan. Silakan pilih koleksi yang akan dihapus.';
    },

    _ensureReady: function () {
        if ((window.currentRole || '') !== 'keuangan') throw new Error('Fitur ini hanya dapat digunakan oleh role Keuangan.');
        if (!navigator.onLine) throw new Error('Koneksi internet tidak tersedia. Reset hanya dapat dilakukan saat online.');
        if (!window.db || !db.collection) throw new Error('Koneksi Firestore belum siap.');
    },

    preview: async function () {
        try {
            this._ensureReady();
            var selected = this._selected();
            if (!selected.length) throw new Error('Pilih minimal satu jenis data.');
            var status = document.getElementById('reset-data-status');
            if (status) status.textContent = 'Sedang menghitung dokumen dari server...';
            var lines = [];
            for (var i = 0; i < selected.length; i++) {
                var snap = await db.collection(selected[i]).get({ source: 'server' });
                lines.push(selected[i] + ': ' + snap.size + ' dokumen');
            }
            if (status) status.textContent = lines.join(' • ');
        } catch (err) {
            Utils.toast(err.message || 'Gagal memeriksa data.', 'error');
            var statusEl = document.getElementById('reset-data-status');
            if (statusEl) statusEl.textContent = 'Pemeriksaan gagal: ' + (err.message || err);
        }
    },

    confirm: function () {
        if (this._busy) return;
        try {
            this._ensureReady();
            var selected = this._selected();
            if (!selected.length) throw new Error('Pilih minimal satu jenis data yang akan dihapus.');
            var names = selected.map(function (id) {
                var item = this.collections.find(function (x) { return x.id === id; });
                return item ? item.label : id;
            }, this);
            var html = '<div class="p-6"><div class="flex items-center gap-2 text-rose-600 mb-3"><i data-lucide="alert-triangle" class="w-6 h-6"></i><h3 class="text-lg font-bold">Konfirmasi penghapusan permanen</h3></div>';
            html += '<p class="text-sm text-slate-600 dark:text-slate-300 mb-3">Data berikut akan dihapus dari Firebase:</p><ul class="list-disc pl-5 text-sm space-y-1 mb-4">' + names.map(function (n) { return '<li>' + n + '</li>'; }).join('') + '</ul>';
            html += '<p class="text-xs text-rose-600 font-semibold mb-3">Tindakan ini tidak dapat dibatalkan. Ketik HAPUS untuk melanjutkan.</p>';
            html += '<input id="reset-data-confirm-word" class="w-full px-3 py-2 border rounded-lg dark:bg-slate-900 dark:border-slate-600 text-sm" placeholder="Ketik HAPUS">';
            html += '<div class="flex justify-end gap-2 mt-5"><button onclick="Utils.closeModal()" class="px-4 py-2 rounded-lg border text-sm">Batal</button><button onclick="AppKeuanganResetData.execute()" class="px-4 py-2 rounded-lg bg-rose-600 text-white text-sm font-bold">Ya, hapus permanen</button></div></div>';
            Utils.openModal(html);
        } catch (err) {
            Utils.toast(err.message || 'Tidak dapat melanjutkan.', 'error');
        }
    },

    execute: async function () {
        if (this._busy) return;
        var word = document.getElementById('reset-data-confirm-word');
        if (!word || word.value.trim() !== 'HAPUS') {
            Utils.toast('Ketik HAPUS dengan benar untuk mengonfirmasi.', 'error');
            return;
        }
        try {
            this._ensureReady();
            var selected = this._selected();
            if (!selected.length) throw new Error('Tidak ada data yang dipilih.');
            this._busy = true;
            var btn = document.querySelector('#global-modal button[onclick*="execute"]');
            if (btn) { btn.disabled = true; btn.textContent = 'Sedang menghapus...'; }
            var totalDeleted = 0;
            var completed = [];
            for (var i = 0; i < selected.length; i++) {
                var collectionName = selected[i];
                var deletedInCollection = 0;
                while (true) {
                    if (!navigator.onLine) throw new Error('Koneksi terputus saat proses berjalan. Proses dihentikan.');
                    var snap = await db.collection(collectionName).limit(400).get({ source: 'server' });
                    if (snap.empty) break;
                    var batch = db.batch();
                    snap.docs.forEach(function (doc) { batch.delete(doc.ref); });
                    await batch.commit();
                    deletedInCollection += snap.size;
                    totalDeleted += snap.size;
                }
                completed.push(collectionName + ' (' + deletedInCollection + ')');
            }
            Utils.closeModal();
            Utils.toast('Reset selesai. ' + totalDeleted + ' dokumen dihapus dari Firebase.', 'success');
            var status = document.getElementById('reset-data-status');
            if (status) status.textContent = 'Selesai: ' + completed.join(' • ');
            document.querySelectorAll('.reset-data-check').forEach(function (el) {
                el.checked = el.value === 'transaksi' || el.value === 'kasKeluar';
            });
        } catch (err) {
            Utils.toast('Proses reset tidak selesai: ' + (err.message || err), 'error');
            var status = document.getElementById('reset-data-status');
            if (status) status.textContent = 'Proses terhenti. Data yang sudah terhapus tidak dipulihkan otomatis. ' + (err.message || err);
        } finally {
            this._busy = false;
        }
    }
};
