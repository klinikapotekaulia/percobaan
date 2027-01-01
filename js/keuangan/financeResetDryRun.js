'use strict';

/**
 * Pure, read-only classifier for a finance-reset dry-run.
 * Input documents are plain objects with an "id" field. This module never
 * imports Firebase and never performs reads or writes.
 */
function rows(value) {
  return Array.isArray(value) ? value.filter(Boolean).map(function (row) {
    return Object.assign({}, row);
  }) : [];
}
function statusOf(row) {
  return String(row && (row.statusPelunasan || row.status) || '').trim().toLowerCase();
}
function idOf(row) { return String(row && row.id || ''); }
function refOf(row) { return String(row && row.referenceId || ''); }
function amountOf(row) {
  var n = Number(row && (row.totalHarga != null ? row.totalHarga : row.nominal != null ? row.nominal : row.jumlah));
  return Number.isFinite(n) && n >= 0 ? n : null;
}
function classify(input) {
  input = input || {};
  var purchases = rows(input.pembelian);
  var returns = rows(input.retur);
  var cashOut = rows(input.kasKeluar);
  var cashIn = rows(input.kasMasuk);
  var purchaseById = new Map(purchases.map(function (x) { return [idOf(x), x]; }));
  var returnById = new Map(returns.map(function (x) { return [idOf(x), x]; }));
  var decisions = {};
  function put(collection, row, category, reason, groupId) {
    if (!decisions[collection]) decisions[collection] = [];
    decisions[collection].push({
      id: idOf(row), category: category, reason: reason,
      groupId: groupId || idOf(row), amount: amountOf(row)
    });
  }

  purchases.forEach(function (p) {
    var id = idOf(p), status = statusOf(p), method = String(p.metodePembayaran || p.metodeBayar || '').toLowerCase();
    var linkedOut = cashOut.filter(function (x) { return refOf(x) === id; });
    var linkedReturns = returns.filter(function (x) {
      return String(x.fakturHutangId || '') === id;
    });
    var hasReturnAdjustment = (p.totalHargaAwal != null && Number(p.totalHarga) !== Number(p.totalHargaAwal)) ||
      (Array.isArray(p.riwayatPenyesuaian) && p.riwayatPenyesuaian.length > 0) ||
      p.sumber === 'retur_tukar_barang' || !!p.returId;
    if (['belum_lunas', 'belum', 'menunggu_approve', 'kredit', 'sebagian'].indexOf(status) >= 0) {
      put('pembelian', p, 'KEEP', 'Faktur masih berstatus belum lunas/menunggu/sebagian; pertahankan seluruh bukti.', id);
    } else if (status === 'ditolak') {
      put('pembelian', p, 'REVIEW', 'Pengajuan ditolak tidak membuktikan faktur lunas; verifikasi kewajiban dan riwayatnya.', id);
    } else if (status === 'lunas' && method && (method === 'kredit' || method.indexOf('kredit') >= 0)) {
      var approved = linkedOut.filter(function (x) { return String(x.status || '').toLowerCase() === 'approved'; });
      var total = amountOf(p);
      var paid = approved.reduce(function (sum, x) { return sum + (amountOf(x) || 0); }, 0);
      var nonApprovedLinked = linkedOut.some(function (x) { return String(x.status || '').toLowerCase() !== 'approved'; });
      if (hasReturnAdjustment || linkedReturns.length || total === null || !approved.length || nonApprovedLinked || paid !== total) {
        put('pembelian', p, 'REVIEW', 'Faktur kredit lunas memiliki penyesuaian/retur atau bukti pembayaran yang belum cocok; rekonsiliasi manual.', id);
      } else {
        put('pembelian', p, 'ARCHIVE', 'Faktur kredit berstatus lunas dan nominal kas keluar approved yang terhubung mencukupi total faktur.', id);
      }
    } else if (status === 'lunas' && method && method !== 'kredit') {
      if (hasReturnAdjustment || linkedReturns.length) {
        put('pembelian', p, 'REVIEW', 'Pembelian lunas terkait retur/penyesuaian; perlu rekonsiliasi stok dan nilai hutang.', id);
      } else {
        put('pembelian', p, 'ARCHIVE', 'Faktur tunai/non-kredit berstatus lunas; arsipkan dokumen tanpa menjalankan rollback stok.', id);
      }
    } else {
      put('pembelian', p, 'REVIEW', 'Status atau metode pembayaran tidak cukup jelas untuk klasifikasi otomatis.', id);
    }
  });

  returns.forEach(function (r) {
    var id = idOf(r), status = String(r.status || '').toLowerCase();
    if (status === 'dikonfirmasi') {
      put('retur', r, 'KEEP', 'Retur terkonfirmasi dapat memengaruhi stok, HPP, hutang, atau kas; pertahankan sebagai bukti.', id);
    } else {
      put('retur', r, 'REVIEW', 'Retur belum terkonfirmasi/berstatus lain; jangan arsipkan otomatis sebelum status dan dampaknya diverifikasi.', id);
    }
  });

  function classifyCash(collection, docs) {
    docs.forEach(function (row) {
      var ref = refOf(row), status = String(row.status || '').toLowerCase();
      var p = purchaseById.get(ref), r = returnById.get(ref);
      if (p) {
        var pd = (decisions.pembelian || []).find(function (x) { return x.id === ref; });
        if (pd && pd.category === 'KEEP') put(collection, row, 'KEEP', 'Bukti pembayaran terkait faktur supplier yang dipertahankan.', ref);
        else if (pd && pd.category === 'ARCHIVE' && status === 'approved') put(collection, row, 'ARCHIVE', 'Bukti pembayaran approved diarsipkan bersama faktur lunas.', ref);
        else put(collection, row, 'REVIEW', 'Pembayaran terkait faktur yang belum dapat dipastikan status akhirnya.', ref);
      } else if (r) {
        var rd = (decisions.retur || []).find(function (x) { return x.id === ref; });
        if (rd && rd.category === 'KEEP') put(collection, row, 'KEEP', 'Catatan kas terkait retur terkonfirmasi; pertahankan bersama dokumen retur.', ref);
        else put(collection, row, 'REVIEW', 'Catatan kas terkait retur yang belum terkonfirmasi.', ref);
      } else if (ref) {
        put(collection, row, 'REVIEW', 'Memiliki referenceId yang tidak cocok dengan faktur/retur dalam input dry-run.', ref);
      } else if (status === 'approved' && collection === 'kasKeluar') {
        put(collection, row, 'ARCHIVE', 'Pengeluaran approved tanpa relasi faktur/retur yang teridentifikasi.', idOf(row));
      } else if (status === 'approved' && collection === 'kasMasuk') {
        put(collection, row, 'ARCHIVE', 'Kas masuk approved tanpa relasi retur yang teridentifikasi.', idOf(row));
      } else {
        put(collection, row, 'REVIEW', 'Status atau relasi kas belum cukup jelas untuk arsip otomatis.', idOf(row));
      }
    });
  }
  classifyCash('kasKeluar', cashOut);
  classifyCash('kasMasuk', cashIn);

  var summary = {};
  Object.keys(decisions).forEach(function (name) {
    summary[name] = { KEEP: 0, ARCHIVE: 0, REVIEW: 0 };
    decisions[name].forEach(function (d) { summary[name][d.category]++; });
  });
  return { readOnly: true, decisions: decisions, summary: summary };
}

if (typeof module !== 'undefined' && module.exports) module.exports = { classify: classify };
