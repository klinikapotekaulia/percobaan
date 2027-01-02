/**
 * Saldo Awal Rinci: subledger pihak untuk utang dan piutang per 01-01-2027.
 * Utang disimpan sebagai dokumen pembelian khusus tanpa menambah stok.
 * Piutang pelanggan disimpan terpisah; penerimaan mengurangi piutang lewat jurnal.
 */
window.AppKeuanganSaldoAwalRinci = {
  payables: [],
  receivables: [],
  bankAccounts: [],
  openingBook: null,

  render: function () {
    return '<div class="page-enter max-w-6xl space-y-6">' +
      '<div><h2 class="text-2xl font-black text-slate-800 dark:text-white">Rincian Saldo Awal Utang & Piutang</h2>' +
      '<p class="text-sm text-slate-500 mt-1">Rincian per pihak per 1 Januari 2027. Data ini menjadi subledger, bukan transaksi pembelian atau penjualan baru.</p></div>' +
      '<div class="grid md:grid-cols-2 gap-4">' +
      '<section class="bg-white dark:bg-slate-800 rounded-2xl border p-4 space-y-3"><div class="flex items-center justify-between"><h3 class="font-bold">Utang Awal</h3><button onclick="AppKeuanganSaldoAwalRinci.openForm(\'payable\')" class="px-3 py-2 rounded-lg bg-emerald-600 text-white text-xs font-bold">+ Tambah Utang</button></div><div id="opening-payables" class="space-y-2 text-sm">Memuat...</div></section>' +
      '<section class="bg-white dark:bg-slate-800 rounded-2xl border p-4 space-y-3"><div class="flex items-center justify-between"><h3 class="font-bold">Piutang Pelanggan Awal</h3><button onclick="AppKeuanganSaldoAwalRinci.openForm(\'receivable\')" class="px-3 py-2 rounded-lg bg-primary-600 text-white text-xs font-bold">+ Tambah Piutang</button></div><div id="opening-receivables" class="space-y-2 text-sm">Memuat...</div></section>' +
      '</div><div id="opening-reconciliation" class="rounded-xl border p-4 text-sm">Memeriksa kecocokan saldo kontrol...</div><div id="opening-party-modal"></div>' +
      '<div class="rounded-xl border border-amber-200 bg-amber-50 dark:bg-amber-950/20 p-4 text-xs text-amber-900 dark:text-amber-200"><strong>Penting:</strong> Total rincian harus sama dengan saldo akun kontrol pada Pembukaan Buku: 2-1100 untuk utang pemasok, 2-1400 untuk kewajiban lain, dan 1-1300 untuk piutang usaha. Jangan memasukkan pembelian ulang atau menambah stok. Pastikan saldo kontrol sudah dicatat satu kali di Pembukaan Buku.</div></div>';
  },

  init: function () {
    var self = this;
    Promise.all([
      db.collection('pembelian').get(),
      db.collection('piutangUsaha').get(),
      db.collection('rekeningSaldo').where('aktif', '==', true).get(),
      db.collection('saldoAwal').doc('pembukaan-buku-v2').get(),
      db.collection('kasKeluar').where('tipeArusKas', '==', 'pelunasan_hutang').get()
    ]).then(function (snapshots) {
      self.payables = [];
      snapshots[0].forEach(function (doc) {
        var item = Object.assign({ id: doc.id }, doc.data());
        var date = String(item.tanggal || '').slice(0, 10);
        var openingRecord = item.sumberHutang === 'saldo_awal' || (date && date < '2027-01-01');
        // Hanya faktur kredit historis yang menjadi subledger utang. Tetap tampilkan
        // faktur yang sudah lunas setelah 01-01-2027 agar rekonsiliasi dapat
        // mengembalikan saldo awalnya (sisa kini + pembayaran setelah cutoff).
        var payableStatus = String(item.statusPelunasan || item.status || '').toLowerCase();
        var cancelled = ['ditolak', 'dibatalkan', 'void', 'cancelled', 'canceled'].indexOf(payableStatus) !== -1;
        if (openingRecord && !cancelled && (item.sumberHutang === 'saldo_awal' || item.metodePembayaran === 'kredit')) self.payables.push(item);
      });
      self.receivables = [];
      snapshots[1].forEach(function (doc) { self.receivables.push(Object.assign({ id: doc.id }, doc.data())); });
      self.bankAccounts = [];
      snapshots[2].forEach(function (doc) { var a = Object.assign({ id: doc.id }, doc.data()); if (a.tipe === 'bank') self.bankAccounts.push(a); });
      self.openingBook = snapshots[3].exists ? snapshots[3].data() : null;
      self.debtPaymentsAfterOpening = [];
      snapshots[4].forEach(function (doc) { var payment = Object.assign({ id: doc.id }, doc.data()); if (String(payment.tanggal || '') >= '2027-01-01') self.debtPaymentsAfterOpening.push(payment); });
      self.renderLists();
    }).catch(function (error) {
      Utils.toast('Gagal memuat rincian saldo awal: ' + error.message, 'error');
    });
  },

  renderLists: function () {
    var p = document.getElementById('opening-payables');
    var r = document.getElementById('opening-receivables');
    if (!p || !r) return;
    var sumP = 0, sumR = 0;
    p.innerHTML = this.payables.length ? this.payables.map(function (x) {
      var total = Number(x.totalHarga || x.nominal || 0), paid = Number(x.jumlahDibayar || 0);
      var left = String(x.statusPelunasan || x.status || '').toLowerCase() === 'lunas' ? 0 : Math.max(0, total - paid);
      sumP += left;
      return '<div class="border rounded-lg p-3"><div class="flex justify-between gap-2"><strong>' + Utils.escapeHtml(x.supplier || '-') + '</strong><strong>' + Utils.formatRupiah(left) + '</strong></div><p class="text-xs text-slate-500">' + Utils.escapeHtml(x.noFaktur || '-') + ' · Akun ' + Utils.escapeHtml(x.akunHutang || '2-1100') + '</p><p class="text-xs mt-1">' + Utils.escapeHtml(x.catatan || 'Saldo utang pembukaan') + '</p><div class="flex items-center justify-between mt-2"><span class="text-[10px] font-bold text-amber-600">' + (left <= 0 ? 'LUNAS' : 'BELUM LUNAS') + '</span><button onclick="AppKeuanganSaldoAwalRinci.openEditAccount(\'' + x.id + '\')" class="text-xs border rounded-lg px-3 py-1.5">Ubah akun</button></div></div>';
    }).join('') : '<p class="text-slate-400 italic">Belum ada rincian utang awal.</p>';
    r.innerHTML = this.receivables.length ? this.receivables.map(function (x) {
      var left = Math.max(0, Number(x.jumlahAwal || 0) - Number(x.jumlahDiterima || 0));
      sumR += left;
      return '<div class="border rounded-lg p-3"><div class="flex justify-between gap-2"><strong>' + Utils.escapeHtml(x.namaPelanggan || '-') + '</strong><strong>' + Utils.formatRupiah(left) + '</strong></div><p class="text-xs text-slate-500">' + Utils.escapeHtml(x.referensi || 'Piutang pembukaan') + '</p><p class="text-xs mt-1">' + Utils.escapeHtml(x.keterangan || '-') + '</p><div class="flex items-center justify-between mt-2"><span class="text-[10px] font-bold ' + (left <= 0 ? 'text-emerald-600' : 'text-amber-600') + '">' + (left <= 0 ? 'LUNAS' : 'BELUM LUNAS') + '</span>' + (left > 0 ? '<button onclick="AppKeuanganSaldoAwalRinci.openReceive(\'' + x.id + '\')" class="text-xs bg-primary-600 text-white rounded-lg px-3 py-1.5">Terima Pembayaran</button>' : '') + '</div></div>';
    }).join('') : '<p class="text-slate-400 italic">Belum ada rincian piutang pelanggan.</p>';
    p.insertAdjacentHTML('beforeend', '<p class="border-t pt-2 font-bold flex justify-between"><span>Total sisa utang</span><span>' + Utils.formatRupiah(sumP) + '</span></p>');
    r.insertAdjacentHTML('beforeend', '<p class="border-t pt-2 font-bold flex justify-between"><span>Total sisa piutang</span><span>' + Utils.formatRupiah(sumR) + '</span></p>');
    var byAccount = {'2-1100':0,'2-1400':0};
    var paidAfterOpening = {};
    (this.debtPaymentsAfterOpening || []).forEach(function (payment) { var ref = String(payment.referenceId || ''); paidAfterOpening[ref] = (paidAfterOpening[ref] || 0) + Number(payment.jumlah || 0); });
    this.payables.forEach(function (x) {
      var code = x.akunHutang === '2-1400' ? '2-1400' : '2-1100';
      var currentRemaining = String(x.statusPelunasan || x.status || '').toLowerCase() === 'lunas' ? 0 : Math.max(0, Number(x.totalHarga || x.nominal || 0) - Number(x.jumlahDibayar || 0));
      byAccount[code] += currentRemaining + (paidAfterOpening[x.id] || 0);
    });
    var arOpening = this.receivables.reduce(function (sum, x) { return sum + Number(x.jumlahAwal || 0); }, 0);
    var balances = this.openingBook && this.openingBook.coaBalances || {};
    function creditBalance(code) { var row = balances[code] || {}; return Number(row.credit || 0) - Number(row.debit || 0); }
    function debitBalance(code) { var row = balances[code] || {}; return Number(row.debit || 0) - Number(row.credit || 0); }
    var checks = [
      ['Utang Usaha 2-1100', byAccount['2-1100'], creditBalance('2-1100')],
      ['Kewajiban Lain 2-1400', byAccount['2-1400'], creditBalance('2-1400')],
      ['Piutang Usaha 1-1300', arOpening, debitBalance('1-1300')]
    ];
    var rec = document.getElementById('opening-reconciliation');
    if (rec) {
      if (!this.openingBook) rec.innerHTML = '<strong>Saldo kontrol belum tersimpan.</strong><p class="text-xs mt-1">Rincian bisa disiapkan sekarang. Setelah Pembukaan Buku disimpan, total rincian harus sama dengan saldo akun kontrol.</p>';
      else rec.innerHTML = '<strong>Pencocokan rincian dengan Pembukaan Buku</strong><div class="mt-2 space-y-1">' + checks.map(function (c) { var diff = c[1] - c[2]; return '<div class="flex justify-between gap-3"><span>' + c[0] + '</span><span class="font-semibold ' + (Math.abs(diff) < 0.01 ? 'text-emerald-600' : 'text-rose-600') + '">' + Utils.formatRupiah(c[1]) + ' / ' + Utils.formatRupiah(c[2]) + (Math.abs(diff) < 0.01 ? ' ✓' : ' · Selisih ' + Utils.formatRupiah(diff)) + '</span></div>'; }).join('') + '</div><p class="text-xs text-slate-500 mt-2">Format: rincian / saldo akun kontrol. Cocokkan nominal awal, bukan sisa setelah pembayaran.</p>';
    }
  },

  openEditAccount: function (id) {
    var item = this.payables.find(function (x) { return x.id === id; });
    if (!item) return Utils.toast('Rincian utang tidak ditemukan.', 'error');
    var currentAccount = item.akunHutang === '2-1400' ? '2-1400' : '2-1100';
    var html = '<div class="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4 overflow-y-auto"><div class="bg-white dark:bg-slate-800 rounded-2xl p-5 w-full max-w-md space-y-4">' +
      '<div class="flex justify-between"><h3 class="font-bold text-lg">Ubah Akun Utang</h3><button onclick="AppKeuanganSaldoAwalRinci.closeModal()">✕</button></div>' +
      '<p class="text-sm font-semibold">' + Utils.escapeHtml(item.supplier || '-') + '</p><p class="text-xs text-slate-500">' + Utils.escapeHtml(item.noFaktur || '-') + ' · Nominal ' + Utils.formatRupiah(Number(item.totalHarga || item.nominal || 0)) + '</p>' +
      '<label class="block text-xs font-semibold">Akun kontrol<select id="opening-edit-account" class="mt-1 w-full border rounded-lg p-2 bg-transparent"><option value="2-1100"' + (currentAccount === '2-1100' ? ' selected' : '') + '>2-1100 · Utang Usaha (Supplier Obat)</option><option value="2-1400"' + (currentAccount === '2-1400' ? ' selected' : '') + '>2-1400 · Kewajiban Lain-lain</option></select></label>' +
      '<p class="text-xs text-amber-700 bg-amber-50 rounded-lg p-3">Perubahan ini hanya mengubah klasifikasi akun. Nominal, tanggal, referensi, dan status pelunasan tidak diubah serta tidak membuat transaksi atau jurnal baru.</p>' +
      '<div class="flex justify-end gap-2"><button onclick="AppKeuanganSaldoAwalRinci.closeModal()" class="px-4 py-2 rounded-lg border">Batal</button><button onclick="AppKeuanganSaldoAwalRinci.saveEditAccount(\'' + id + '\')" class="px-4 py-2 rounded-lg bg-primary-600 text-white font-bold">Simpan Perubahan</button></div></div></div>';
    document.getElementById('opening-party-modal').innerHTML = html;
  },

  saveEditAccount: function (id) {
    var item = this.payables.find(function (x) { return x.id === id; });
    var select = document.getElementById('opening-edit-account');
    if (!item || !select) return Utils.toast('Rincian utang tidak ditemukan.', 'error');
    var nextAccount = select.value;
    if (nextAccount !== '2-1100' && nextAccount !== '2-1400') return Utils.toast('Akun kontrol tidak valid.', 'error');
    var previousAccount = item.akunHutang === '2-1400' ? '2-1400' : '2-1100';
    if (nextAccount === previousAccount) {
      this.closeModal();
      return Utils.toast('Tidak ada perubahan akun.', 'info');
    }
    var actor = window.currentUserName || 'Keuangan';
    var ref = db.collection('pembelian').doc(id);
    ref.update({
      akunHutang: nextAccount,
      updatedAt: firebase.firestore.FieldValue.serverTimestamp(),
      updatedBy: actor
    }).then(function () {
      if (window.AuditLog) AuditLog.catat({
        aksi: 'ubah_akun_saldo_awal_hutang',
        modul: 'Saldo Awal Rinci',
        koleksi: 'pembelian',
        targetId: id,
        deskripsi: 'Perubahan akun utang ' + (item.supplier || '-') + ' (' + (item.noFaktur || '-') + '): ' + previousAccount + ' menjadi ' + nextAccount,
        nominal: Number(item.totalHarga || item.nominal || 0)
      });
      Utils.toast('Klasifikasi akun utang berhasil diperbarui.', 'success');
      AppKeuanganSaldoAwalRinci.closeModal();
      AppKeuanganSaldoAwalRinci.init();
    }).catch(function (error) {
      Utils.toast('Gagal mengubah akun utang: ' + error.message, 'error');
    });
  },

  openForm: function (kind) {
    var isPayable = kind === 'payable';
    var html = '<div class="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4 overflow-y-auto"><div class="bg-white dark:bg-slate-800 rounded-2xl p-5 w-full max-w-lg space-y-4">' +
      '<div class="flex justify-between"><h3 class="font-bold text-lg">' + (isPayable ? 'Tambah Rincian Utang Awal' : 'Tambah Rincian Piutang Awal') + '</h3><button onclick="AppKeuanganSaldoAwalRinci.closeModal()">✕</button></div>' +
      '<p class="text-xs text-slate-500">Tanggal efektif 01-01-2027. Ini hanya mencatat saldo pihak; tidak membuat transaksi pembelian/penjualan baru.</p>' +
      (isPayable ? '<label class="block text-xs font-semibold">Nama kreditur / pemasok<input id="opening-party-name" class="mt-1 w-full border rounded-lg p-2 bg-transparent" maxlength="120" required></label><label class="block text-xs font-semibold">Nomor faktur / referensi<input id="opening-party-ref" class="mt-1 w-full border rounded-lg p-2 bg-transparent" maxlength="100"></label><label class="block text-xs font-semibold">Akun kontrol<select id="opening-party-account" class="mt-1 w-full border rounded-lg p-2 bg-transparent"><option value="2-1100">2-1100 · Utang Usaha (Supplier Obat)</option><option value="2-1400">2-1400 · Kewajiban Lain-lain</option></select></label><label class="block text-xs font-semibold">Kategori<select id="opening-party-category" class="mt-1 w-full border rounded-lg p-2 bg-transparent"><option>Hutang Obat & Alkes</option><option>Operasional Klinik</option><option>Peralatan Apotek & Furniture</option><option>Lain-Lain</option></select></label>' : '<label class="block text-xs font-semibold">Nama pelanggan / pihak yang berutang<input id="opening-party-name" class="mt-1 w-full border rounded-lg p-2 bg-transparent" maxlength="120" required></label><label class="block text-xs font-semibold">Nomor referensi<input id="opening-party-ref" class="mt-1 w-full border rounded-lg p-2 bg-transparent" maxlength="100"></label>') +
      '<label class="block text-xs font-semibold">Nominal saldo awal (Rp)<input id="opening-party-amount" type="number" min="1" step="1" class="mt-1 w-full border rounded-lg p-2 bg-transparent" required></label>' +
      '<label class="block text-xs font-semibold">Keterangan<textarea id="opening-party-note" rows="2" class="mt-1 w-full border rounded-lg p-2 bg-transparent" maxlength="500"></textarea></label>' +
      '<div class="flex justify-end gap-2"><button onclick="AppKeuanganSaldoAwalRinci.closeModal()" class="px-4 py-2 rounded-lg border">Batal</button><button onclick="AppKeuanganSaldoAwalRinci.saveOpening(\'' + kind + '\')" class="px-4 py-2 rounded-lg bg-primary-600 text-white font-bold">Simpan Rincian</button></div></div></div>';
    document.getElementById('opening-party-modal').innerHTML = html;
  },

  saveOpening: function (kind) {
    var name = (document.getElementById('opening-party-name').value || '').trim();
    var reference = (document.getElementById('opening-party-ref').value || '').trim();
    var amount = Number(document.getElementById('opening-party-amount').value || 0);
    var note = (document.getElementById('opening-party-note').value || '').trim();
    if (!name || !Number.isSafeInteger(amount) || amount <= 0) return Utils.toast('Nama pihak dan nominal rupiah bulat wajib diisi.', 'error');
    var actor = window.currentUserName || 'Keuangan';
    var actorUid = firebase.auth().currentUser ? firebase.auth().currentUser.uid : null;
    if (kind === 'payable') {
      if (reference && this.payables.some(function (x) { return String(x.noFaktur || '').toLowerCase() === reference.toLowerCase(); })) return Utils.toast('Nomor faktur/referensi tersebut sudah ada di rincian saldo awal.', 'error');
      var account = document.getElementById('opening-party-account').value;
      var category = document.getElementById('opening-party-category').value;
      var ref = db.collection('pembelian').doc();
      var payload = {
        supplier: name, noFaktur: reference || ('SALDO-AWAL-' + ref.id.slice(0, 8).toUpperCase()),
        kategori: category, metodePembayaran: 'kredit', statusPelunasan: 'belum_lunas',
        tanggal: '2026-12-31', jatuhTempo: null, totalHarga: amount, jumlahDibayar: 0,
        nilaiBersih: amount, items: [], sumberHutang: 'saldo_awal', akunHutang: account,
        akunDebitHutang: null, catatan: note || 'Saldo utang per 01-01-2027; bukan pembelian baru.',
        tanggalEfektifSaldoAwal: '2027-01-01', inputOleh: actor, inputRole: window.currentRole || 'keuangan',
        createdAt: firebase.firestore.FieldValue.serverTimestamp()
      };
      ref.set(payload).then(function () {
        Utils.toast('Rincian utang awal tersimpan dan akan tampil di Laporan Hutang.', 'success');
        AppKeuanganSaldoAwalRinci.closeModal(); AppKeuanganSaldoAwalRinci.init();
        if (window.AuditLog) AuditLog.catat({aksi:'buat_saldo_awal_hutang',modul:'Saldo Awal Rinci',koleksi:'pembelian',targetId:ref.id,deskripsi:'Rincian utang pembukaan '+name,nominal:amount});
      }).catch(function (e) { Utils.toast('Gagal menyimpan: ' + e.message, 'error'); });
    } else {
      var refDoc = db.collection('piutangUsaha').doc();
      refDoc.set({
        namaPelanggan: name, referensi: reference, jumlahAwal: amount, jumlahDiterima: 0,
        sisa: amount, status: 'belum_lunas', tanggalEfektif: '2027-01-01',
        keterangan: note || 'Saldo piutang per 01-01-2027.', sumber: 'saldo_awal',
        inputOleh: actor, inputOlehUid: actorUid,
        createdAt: firebase.firestore.FieldValue.serverTimestamp()
      }).then(function () {
        Utils.toast('Rincian piutang awal tersimpan.', 'success');
        AppKeuanganSaldoAwalRinci.closeModal(); AppKeuanganSaldoAwalRinci.init();
        if (window.AuditLog) AuditLog.catat({aksi:'buat_saldo_awal_piutang',modul:'Saldo Awal Rinci',koleksi:'piutangUsaha',targetId:refDoc.id,deskripsi:'Rincian piutang pembukaan '+name,nominal:amount});
      }).catch(function (e) { Utils.toast('Gagal menyimpan: ' + e.message, 'error'); });
    }
  },

  openReceive: function (id) {
    var item = this.receivables.find(function (x) { return x.id === id; });
    if (!item) return;
    var options = '<option value="cash">Kas Tunai</option><option value="qris">QRIS</option>';
    this.bankAccounts.forEach(function (a) { options += '<option value="' + Utils.escapeHtml(a.id) + '">' + Utils.escapeHtml(a.nama || a.bank || 'Rekening Bank') + '</option>'; });
    var left = Math.max(0, Number(item.jumlahAwal || 0) - Number(item.jumlahDiterima || 0));
    var html = '<div class="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4 overflow-y-auto"><div class="bg-white dark:bg-slate-800 rounded-2xl p-5 w-full max-w-md space-y-4">' +
      '<h3 class="font-bold text-lg">Terima Pembayaran Piutang</h3><p class="text-sm">' + Utils.escapeHtml(item.namaPelanggan) + ' · Sisa ' + Utils.formatRupiah(left) + '</p>' +
      '<label class="block text-xs font-semibold">Nominal diterima<input id="opening-receive-amount" type="number" min="1" max="' + left + '" step="1" class="mt-1 w-full border rounded-lg p-2 bg-transparent"></label>' +
      '<label class="block text-xs font-semibold">Masuk ke akun<select id="opening-receive-account" class="mt-1 w-full border rounded-lg p-2 bg-transparent">' + options + '</select></label>' +
      '<label class="block text-xs font-semibold">Tanggal penerimaan<input id="opening-receive-date" type="date" value="' + Utils.today() + '" class="mt-1 w-full border rounded-lg p-2 bg-transparent"></label>' +
      '<div class="flex justify-end gap-2"><button onclick="AppKeuanganSaldoAwalRinci.closeModal()" class="px-4 py-2 rounded-lg border">Batal</button><button onclick="AppKeuanganSaldoAwalRinci.receive(\'' + id + '\')" class="px-4 py-2 rounded-lg bg-primary-600 text-white font-bold">Catat Penerimaan</button></div></div></div>';
    document.getElementById('opening-party-modal').innerHTML = html;
  },

  receive: function (id) {
    var self = this;
    var amount = Number(document.getElementById('opening-receive-amount').value || 0);
    var accountId = document.getElementById('opening-receive-account').value;
    var date = document.getElementById('opening-receive-date').value;
    var item = this.receivables.find(function (x) { return x.id === id; });
    if (!item) return;
    var left = Math.max(0, Number(item.jumlahAwal || 0) - Number(item.jumlahDiterima || 0));
    if (!Number.isSafeInteger(amount) || amount <= 0 || amount > left || !date) return Utils.toast('Nominal atau tanggal penerimaan tidak valid.', 'error');
    var accountCode = accountId === 'cash' ? '1-1100' : (accountId === 'qris' ? '1-1200' : (this.bankAccounts.find(function (a) { return a.id === accountId; }) || {}).kodeAkun);
    if (!accountCode) return Utils.toast('Kode akun rekening bank belum tersedia. Lengkapi pemetaan COA rekening terlebih dahulu.', 'error');
    var journalRef = db.collection('jurnalManual').doc();
    var paymentRef = db.collection('pembayaranPiutangUsaha').doc();
    var receivableRef = db.collection('piutangUsaha').doc(id);
    var actor = window.currentUserName || 'Keuangan';
    db.runTransaction(function (tx) {
      return tx.get(receivableRef).then(function (snap) {
        if (!snap.exists) throw new Error('Data piutang tidak ditemukan.');
        var current = snap.data();
        var paid = Number(current.jumlahDiterima || 0);
        var remaining = Math.max(0, Number(current.jumlahAwal || 0) - paid);
        if (amount > remaining) throw new Error('Nominal melebihi sisa piutang.');
        var nextPaid = paid + amount;
        tx.update(receivableRef, {jumlahDiterima:nextPaid, sisa:remaining-amount, status:nextPaid >= Number(current.jumlahAwal || 0) ? 'lunas' : 'belum_lunas', updatedAt:firebase.firestore.FieldValue.serverTimestamp()});
        tx.set(paymentRef, {piutangId:id, namaPelanggan:current.namaPelanggan, jumlah:amount, tanggal:date, akunTujuanId:accountId, akunTujuanKodeAkun:accountCode, createdBy:actor, createdAt:firebase.firestore.FieldValue.serverTimestamp()});
        tx.set(journalRef, {tanggal:date, keterangan:'Penerimaan piutang pembukaan - '+current.namaPelanggan, akunDebit:accountCode, akunKredit:'1-1300', debit:amount, kredit:amount, isManual:true, tipeJurnal:'Manual', sourceCollection:'pembayaranPiutangUsaha', sourceId:paymentRef.id, createdAt:firebase.firestore.FieldValue.serverTimestamp(), inputOleh:actor});
      });
    }).then(function () {
      Utils.toast('Penerimaan piutang dan jurnalnya berhasil dicatat.', 'success');
      self.closeModal(); self.init();
      if (window.AuditLog) AuditLog.catat({aksi:'terima_piutang_usaha',modul:'Piutang Usaha',koleksi:'piutangUsaha',targetId:id,deskripsi:'Penerimaan piutang '+item.namaPelanggan,nominal:amount});
    }).catch(function (e) { Utils.toast('Gagal mencatat penerimaan: ' + e.message, 'error'); });
  },

  closeModal: function () {
    var node = document.getElementById('opening-party-modal');
    if (node) node.innerHTML = '';
  }
};
