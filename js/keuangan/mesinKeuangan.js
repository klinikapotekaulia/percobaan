/* Pure finance calculations. This module never reads or writes Firestore. */
(function (root) {
  'use strict';

  function number(value) {
    if (typeof value === 'number') return Number.isFinite(value) ? value : 0;
    if (typeof value === 'string' && value.trim() !== '') {
      var parsed = Number(value);
      return Number.isFinite(parsed) ? parsed : 0;
    }
    return 0;
  }

  function dateKey(value) {
    if (value && typeof value.toDate === 'function') value = value.toDate();
    if (value instanceof Date && Number.isFinite(value.getTime())) {
      return value.getFullYear() + '-' + String(value.getMonth() + 1).padStart(2, '0') + '-' + String(value.getDate()).padStart(2, '0');
    }
    if (typeof value === 'string') {
      var m = value.match(/^(\d{4}-\d{2}-\d{2})/);
      if (m) return m[1];
    }
    return null;
  }

  function paymentAccount(value) {
    var method = String(value || '').trim().toLowerCase();
    if (['cash', 'tunai', 'kontan'].includes(method)) return 'cash';
    if (['qris', 'qr'].includes(method)) return 'qris';
    if (['transfer', 'bank', 'debit', 'kartu', 'edc'].includes(method)) return 'bank';
    return null;
  }

  function getAmount(row, keys) {
    for (var i = 0; i < keys.length; i++) {
      if (row && row[keys[i]] !== undefined && row[keys[i]] !== null && row[keys[i]] !== '') return number(row[keys[i]]);
    }
    return 0;
  }

  function inRange(date, startDate, endDate) {
    var key = dateKey(date);
    return !!key && (!startDate || key >= startDate) && (!endDate || key <= endDate);
  }

  function calculate(input) {
    input = input || {};
    var balances = {
      cash: number(input.opening && input.opening.cash),
      qris: number(input.opening && input.opening.qris),
      bank: number(input.opening && input.opening.bank)
    };
    var warnings = [];
    var movementRows = 0;

    (input.income || []).forEach(function (row) {
      if (!inRange(row.tanggal || row.createdAt, input.startDate, input.endDate)) return;
      var account = paymentAccount(row.metodeBayar || row.metodePembayaran || row.sumberDana);
      if (!account) { warnings.push('Ada pemasukan dengan media pembayaran yang tidak dikenali.'); return; }
      balances[account] += getAmount(row, ['totalAkhir', 'jumlah', 'nominal']);
      movementRows++;
    });

    (input.expenses || []).forEach(function (row) {
      if (row.status && String(row.status).toLowerCase() !== 'approved') return;
      if (!inRange(row.tanggal || row.createdAt, input.startDate, input.endDate)) return;
      var account = paymentAccount(row.akunKas || row.akunDebit || row.metodeBayar || row.metodePembayaran || row.sumberDana);
      if (!account) { warnings.push('Ada pengeluaran yang akun sumber dananya tidak dikenali.'); return; }
      balances[account] -= getAmount(row, ['jumlah', 'nominal']);
      movementRows++;
    });

    (input.transfers || []).forEach(function (row) {
      if (!inRange(row.tanggal || row.createdAt, input.startDate, input.endDate)) return;
      var amount = getAmount(row, ['nominal', 'jumlah']);
      var from = paymentAccount(row.dariId || row.dari || row.akunAsal);
      var to = paymentAccount(row.keId || row.ke || row.akunTujuan);
      if (!from || !to || from === to || amount < 0) {
        warnings.push('Ada transfer internal yang tidak dapat dipetakan ke akun sumber dan tujuan.');
        return;
      }
      balances[from] -= amount;
      balances[to] += amount;
      movementRows++;
    });

    var complete = input.sourcesComplete === true && warnings.length === 0;
    return {
      asOf: input.endDate || null,
      balances: complete ? balances : { cash: null, qris: null, bank: null },
      total: complete ? balances.cash + balances.qris + balances.bank : null,
      verified: complete,
      movementRows: movementRows,
      warnings: warnings,
      reason: complete ? null : (input.reason || 'Saldo belum terverifikasi: cakupan sumber atau pemetaan akun belum lengkap.')
    };
  }

  function openingFromActualSaldoAwal(row) {
    row = row || {};
    return {
      cash: row.kasUtama === undefined ? null : number(row.kasUtama),
      bank: row.rekeningBank === undefined ? null : number(row.rekeningBank),
      qris: null
    };
  }

  root.MesinKeuangan = Object.freeze({
    calculate: calculate,
    dateKey: dateKey,
    paymentAccount: paymentAccount,
    openingFromActualSaldoAwal: openingFromActualSaldoAwal
  });
})(typeof window !== 'undefined' ? window : globalThis);
