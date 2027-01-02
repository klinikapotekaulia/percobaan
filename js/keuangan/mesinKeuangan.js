/* Central pure finance model. No Firestore reads or writes occur here. */
(function (root) {
  'use strict';

  function amount(value) {
    if (typeof value === 'number') return Number.isFinite(value) ? value : 0;
    if (typeof value === 'string' && value.trim() !== '') {
      var n = Number(value);
      return Number.isFinite(n) ? n : 0;
    }
    return 0;
  }
  function hasValue(object, key) {
    return !!object && Object.prototype.hasOwnProperty.call(object, key) && object[key] !== null && object[key] !== '';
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
  function periodEndDate(period) {
    var match = String(period || '').match(/^(\d{4})-(\d{2})$/);
    if (!match) return null;
    var year = Number(match[1]), month = Number(match[2]);
    if (month < 1 || month > 12) return null;
    return match[1] + '-' + match[2] + '-' + String(new Date(year, month, 0).getDate()).padStart(2, '0');
  }
  function inRange(value, startDate, endDate) {
    var key = dateKey(value);
    return !!key && (!startDate || key >= startDate) && (!endDate || key <= endDate);
  }
  // Ringkas jurnal hanya untuk satu periode laporan. Saldo pembukaan tidak
  // dimasukkan ke laba rugi; fungsi ini hanya menjumlahkan mutasi jurnal periode.
  function summarizeJournal(rows, chart, startDate, endDate) {
    var balances = {};
    Object.keys(chart || {}).forEach(function (code) {
      balances[code] = { debit: 0, kredit: 0 };
    });
    safeArray(rows).forEach(function (row) {
      if (!inRange(row && row.tanggal, startDate, endDate)) return;
      if (row.akunDebit && balances[row.akunDebit]) balances[row.akunDebit].debit += amount(row.debit);
      if (row.akunKredit && balances[row.akunKredit]) balances[row.akunKredit].kredit += amount(row.kredit);
    });
    return balances;
  }
  function paymentAccount(value) {
    var method = String(value || '').trim().toLowerCase();
    if (['cash', 'tunai', 'kontan', 'kas', '1-1100'].includes(method)) return 'cash';
    if (['qris', 'qr', '1-1200'].includes(method)) return 'qris';
    if (['transfer', 'bank', 'debit', 'kartu', 'edc'].includes(method)) return 'bank';
    if (/^1-12(?:1[0-9]|[2-9][0-9])$/.test(method)) return 'bank';
    return null;
  }
  function paymentCoaCode(row, accountCodeById, direction) {
    row = row || {};
    var method = paymentAccount(row.metodeBayar || row.metodePembayaran || row.metode || row.sumberDana);
    var rawAccountId = direction === 'incoming'
      ? (row.akunTujuanId || row.rekeningTujuanId || row.rekeningId || row.accountId || row.bankAccountId)
      : (row.akunSumberId || row.rekeningSumberId || row.rekeningId || row.accountId || row.bankAccountId);
    if (['cash','kas','tunai'].includes(String(rawAccountId || '').toLowerCase())) return '1-1100';
    if (['qris','qr'].includes(String(rawAccountId || '').toLowerCase())) return '1-1200';
    if (rawAccountId && /^1-12(?:1[0-9]|[2-9][0-9])$/.test(String(rawAccountId))) return String(rawAccountId);
    if (method === 'cash') return '1-1100';
    if (method === 'qris') return '1-1200';
    if (method !== 'bank') {
      var explicitCode = String(row.akunKas || row.akunDebit || row.akunKredit || '').trim();
      if (explicitCode === '1-1100' || explicitCode === '1-1200' || /^1-12(?:1[0-9]|[2-9][0-9])$/.test(explicitCode)) return explicitCode;
      return null;
    }
    var accountId = direction === 'incoming'
      ? (row.akunTujuanId || row.rekeningTujuanId || row.rekeningId || row.accountId || row.bankAccountId)
      : (row.akunSumberId || row.rekeningSumberId || row.rekeningId || row.accountId || row.bankAccountId);
    var explicit = row.rekeningKodeAkun || (direction === 'incoming' ? row.akunTujuanKodeAkun : row.akunSumberKodeAkun) ||
      (direction === 'incoming' ? row.akunTujuan : row.akunSumber);
    if (explicit && (/^1-12(?:1[0-9]|[2-9][0-9])$/.test(String(explicit)) || explicit === '1-1200')) return String(explicit);
    return accountId && accountCodeById && accountCodeById[accountId] || null;
  }
  function firstAmount(row, keys) {
    for (var i = 0; i < keys.length; i++) if (hasValue(row, keys[i])) return amount(row[keys[i]]);
    return 0;
  }
  function safeArray(value) { return Array.isArray(value) ? value : []; }
  function effectivePpnRate(date) {
    var key = dateKey(date);
    return key && key < '2022-04-01' ? 0.10 : 0.11;
  }
  function includedPpn(gross, date) {
    return Math.round(gross - (gross / (1 + effectivePpnRate(date))));
  }

  function normalizeSale(row) {
    row = row || {};
    var saleDate = dateKey(row.tanggal || row.createdAt);
    var warnings = [];
    var taxableSales = 0, nontaxableSales = 0, taxableHpp = 0, nontaxableHpp = 0;
    var lines = safeArray(row.items).map(function (item) {
      var qtyPresent = hasValue(item, 'jumlah') || hasValue(item, 'qty');
      var qty = firstAmount(item, ['jumlah', 'qty']);
      var unitSalePresent = hasValue(item, 'hargaJual');
      var unitCostPresent = hasValue(item, 'hargaBeli') || hasValue(item, 'hpp');
      var unitSale = firstAmount(item, ['hargaJual']);
      var unitCostGross = firstAmount(item, ['hargaBeli', 'hpp']);
      var ppnKnown = typeof item.isPPN === 'boolean';
      var taxable = item.isPPN === true;
      if (taxable && !saleDate && !hasValue(row, 'totalPPN')) warnings.push('Tanggal transaksi tidak tersedia untuk tarif PPN historis.');
      var outputTax = taxable ? includedPpn(qty * unitSale, saleDate) : 0;
      var inputTax = taxable ? includedPpn(qty * unitCostGross, saleDate) : 0;
      if (taxable) { taxableSales += qty * unitSale; taxableHpp += qty * unitCostGross - inputTax; }
      else { nontaxableSales += qty * unitSale; nontaxableHpp += qty * unitCostGross; }
      if (!qtyPresent || !unitSalePresent || !unitCostPresent) warnings.push('Item transaksi tidak lengkap untuk omzet/HPP.');
      if (!ppnKnown) warnings.push('Skema PPN item transaksi tidak diketahui.');
      return {
        obatId: item.obatId || null,
        namaObat: item.namaObat || '-',
        quantity: qty,
        unitSale: unitSale,
        unitCostGross: unitCostGross,
        salesGross: qty * unitSale,
        inputCostGross: qty * unitCostGross,
        hpp: taxable ? qty * unitCostGross - inputTax : qty * unitCostGross,
        outputTax: outputTax,
        inputTax: inputTax,
        ppnKnown: ppnKnown,
        validForHpp: qtyPresent && unitCostPresent && ppnKnown
      };
    });
    var outputTax;
    if (hasValue(row, 'totalPPN')) outputTax = amount(row.totalPPN);
    else if (lines.every(function (item) { return item.ppnKnown; })) outputTax = lines.reduce(function (sum, item) { return sum + item.outputTax; }, 0);
    else { outputTax = 0; warnings.push('PPN keluaran historis belum dapat dihitung dengan pasti.'); }
    var revenue = hasValue(row, 'totalAkhir')
      ? amount(row.totalAkhir)
      : firstAmount(row, ['totalObat']) + firstAmount(row, ['totalRacik']) + firstAmount(row, ['totalTindakan']) + firstAmount(row, ['jasaResep']) + firstAmount(row, ['pembulatan']);
    var hpp = lines.reduce(function (sum, item) { return sum + item.hpp; }, 0);
    var itemHppKnown = lines.every(function (item) { return item.validForHpp; });
    var actions = safeArray(row.tindakanItems);
    var actionRevenue = hasValue(row, 'totalTindakan') ? amount(row.totalTindakan) : actions.reduce(function (sum, item) { return sum + amount(item.hargaJual); }, 0);
    var actionCostKnown = actionRevenue <= 0 || (actions.length > 0 && actions.every(function (item) { return hasValue(item, 'modal'); }));
    var actionCost = actions.reduce(function (sum, item) { return sum + amount(item.modal); }, 0);
    if (actionRevenue > 0 && !actionCostKnown) warnings.push('Modal tindakan belum dapat diverifikasi: rincian tindakan atau nilai modal belum tersedia.');
    var unit = String(row.unitUsaha || row.departemen || row.tipe || '').toLowerCase();
    var unitKey = unit.replace(/[\\s-]+/g, '_');
    var clinic = unit.indexOf('klinik') >= 0 || unit.indexOf('tindakan') >= 0;
    // Penjualan obat bebas tetap merupakan aktivitas apotek meskipun tipe
    // transaksinya tidak memakai awalan "apotek_" atau "resep_".
    var apotek = unit.indexOf('apotek') >= 0 || unit.indexOf('resep_') >= 0 ||
      unitKey === 'obat_bebas' || unitKey === 'penjualan_obat' || unitKey === 'obat';
    if (!clinic && !apotek) warnings.push('Unit usaha transaksi belum dapat ditentukan.');
    return {
      date: dateKey(row.tanggal || row.createdAt),
      revenueGross: revenue,
      itemsRevenue: lines.reduce(function (sum, item) { return sum + item.salesGross; }, 0),
      lines: lines,
      taxableSales: taxableSales,
      nontaxableSales: nontaxableSales,
      taxableHpp: taxableHpp,
      nontaxableHpp: nontaxableHpp,
      outputTax: outputTax,
      revenueNet: revenue - outputTax,
      payment: paymentAccount(row.metodeBayar || row.metodePembayaran),
      hpp: hpp,
      itemHppKnown: itemHppKnown,
      actionRevenue: actionRevenue,
      actionCost: actionCost,
      actionCostKnown: actionCostKnown,
      unit: clinic ? 'klinik' : (apotek ? 'apotek' : null),
      rounding: firstAmount(row, ['pembulatan']),
      warnings: warnings
    };
  }

  function summarizeSales(rows, options) {
    options = options || {};
    var result = {
      count: 0, revenueGross: 0, revenueNet: 0, outputTax: 0, hpp: 0,
      actionRevenue: 0, actionCost: 0, rounding: 0,
      receipts: { cash: 0, qris: 0, bank: 0, unknown: 0 },
      byUnit: { apotek: 0, klinik: 0, unknown: 0 },
      verifiedHpp: true, verifiedTax: true, warnings: []
    };
    safeArray(rows).forEach(function (row) {
      var sale = normalizeSale(row);
      if (options.startDate || options.endDate) {
        if (!inRange(row.tanggal || row.createdAt, options.startDate, options.endDate)) return;
      }
      result.count++;
      result.revenueGross += sale.revenueGross;
      result.outputTax += sale.outputTax;
      result.revenueNet += sale.revenueNet;
      result.hpp += sale.hpp;
      result.taxableSales += sale.taxableSales;
      result.nontaxableSales += sale.nontaxableSales;
      result.taxableHpp += sale.taxableHpp;
      result.nontaxableHpp += sale.nontaxableHpp;
      result.actionRevenue += sale.actionRevenue;
      result.actionCost += sale.actionCost;
      result.rounding += sale.rounding;
      if (sale.payment) result.receipts[sale.payment] += sale.revenueGross;
      else result.receipts.unknown += sale.revenueGross;
      result.byUnit[sale.unit || 'unknown'] += sale.revenueGross;
      if (!sale.itemHppKnown || !sale.actionCostKnown) result.verifiedHpp = false;
      if (sale.warnings.some(function (warning) { return warning.indexOf('PPN') >= 0; })) result.verifiedTax = false;
      Array.prototype.push.apply(result.warnings, sale.warnings);
    });
    result.grossProfit = result.revenueNet - result.hpp - result.actionCost;
    result.netBeforeExpenses = result.grossProfit;
    return result;
  }

  function classifyExpense(row) {
    row = row || {};
    var type = row.tipeArusKas;
    if (!type) {
      var category = String(row.kategori || '').toLowerCase();
      type = ['1-1500', '1-2100', '1-2200'].indexOf(String(row.akunDebit || '')) >= 0 ? 'asset_purchase'
        : (category === 'hutang usaha' ? 'pelunasan_hutang'
        : (category === 'gaji' ? 'gaji_payroll'
          : (category.indexOf('thr') >= 0 ? 'thr_payroll' : 'operasional')));
    }
    var source = row.akunKas || row.akunDebit || row.metodeBayar || row.metodePembayaran || row.sumberDana;
    return {
      date: dateKey(row.tanggal || row.createdAt),
      amount: firstAmount(row, ['jumlah', 'nominal']),
      status: String(row.status || '').toLowerCase(),
      type: type,
      account: paymentAccount(source),
      accountId: source || null
    };
  }

  function normalizePurchase(row) {
    row = row || {};
    var purchaseDate = row.tanggal || row.createdAt;
    var lines = safeArray(row.items), warnings = [];
    var inputTax = hasValue(row, 'totalPPN') ? amount(row.totalPPN) : 0;
    var taxKnown = hasValue(row, 'totalPPN');
    var taxableGross = 0, nontaxableValue = 0;
    var classificationsKnown = lines.every(function (item) { return typeof item.isPPN === 'boolean'; });
    if (!purchaseDate && !hasValue(row, 'totalPPN') && lines.some(function (item) { return item.isPPN === true; })) warnings.push('Tanggal pembelian tidak tersedia untuk tarif PPN historis.');
    if (lines.length && classificationsKnown) {
      lines.forEach(function (item) {
        var qty = firstAmount(item, ['qty', 'jumlah']);
        var gross = qty * firstAmount(item, ['hargaBeli', 'harga']);
        if (item.isPPN === true) {
          taxableGross += gross;
          if (!hasValue(row, 'totalPPN')) inputTax += includedPpn(gross, purchaseDate);
        } else nontaxableValue += gross;
      });
    } else if (lines.length) warnings.push('Klasifikasi PPN item pembelian historis belum lengkap.');
    if (!taxKnown) {
      taxKnown = classificationsKnown && lines.length > 0;
      if (!taxKnown) warnings.push('PPN masukan pembelian historis belum lengkap.');
    }
    var payment = paymentAccount(row.metodePembayaran || row.metodeBayar);
    var paymentMethod = String(row.metodePembayaran || row.metodeBayar || '').trim().toLowerCase();
    var status = String(row.statusPelunasan || row.status || '').toLowerCase();
    var unpaid = status !== 'lunas' && (['belum_lunas', 'belum', 'menunggu_approve', 'kredit'].indexOf(status) >= 0 || payment === null || status === 'ditolak');
    var paidAmountKnown = ['jumlahDibayar', 'totalDibayar', 'nominalDibayar'].some(function (key) { return hasValue(row, key); });
    // Ditolak adalah status permintaan pembayaran, bukan pelunasan faktur.
    // Jika nominal pembayaran aktual tercatat, tetap akui hanya sebesar nominal tersebut.
    var paidAmount = paidAmountKnown ? Math.min(firstAmount(row, ['jumlahDibayar', 'totalDibayar', 'nominalDibayar']), firstAmount(row, ['totalHarga', 'nominal'])) : (unpaid || status === 'sebagian' ? 0 : firstAmount(row, ['totalHarga', 'nominal']));
    if (status === 'sebagian' && !paidAmountKnown) warnings.push('Nominal pembayaran sebagian pembelian historis tidak tersedia.');
    return {
      date: dateKey(row.tanggal || row.createdAt),
      amount: firstAmount(row, ['totalHarga', 'nominal']),
      taxableGross: taxableGross,
      taxableNet: taxableGross - inputTax,
      nontaxableValue: nontaxableValue,
      inputTax: inputTax,
      taxKnown: taxKnown,
      payment: payment,
      paymentMethod: paymentMethod,
      isCredit: paymentMethod.indexOf('kredit') >= 0 || status === 'kredit',
      paidFromCash: payment === 'cash' && paidAmount > 0,
      paidAmount: paidAmount,
      paidAccount: paidAmount > 0 ? payment : null,
      // Prefer an explicit cash/rekening ID; generic methods are only fallback hints.
      paidAccountId: paidAmount > 0 ? (row.akunSumberId || row.rekeningId || row.accountId || row.sumberKas || row.akunKas || payment) : null,
      unpaidAmount: status === 'lunas' ? 0 : Math.max(0, firstAmount(row, ['totalHarga', 'nominal']) - paidAmount),
      liabilityStatus: status,
      warnings: warnings
    };
  }


  // Rekonsiliasi pembayaran pembelian dengan arus kas keluar yang tertaut ke ID faktur.
  // Kas keluar tertaut tetap dihitung pada tanggal dan akun pembayaran aktual; hanya
  // selisih pembayaran yang belum tercatat di kasKeluar yang ditambahkan dari faktur.
  function reconcilePurchasePayments(purchases, cashOutflows) {
    var linked = {};
    safeArray(cashOutflows).forEach(function (row) {
      if (row.status && row.status !== 'approved') return;
      var id = row.referenceId || row.pembelianId || row.purchaseId || row.fakturId;
      if (!id) return;
      linked[String(id)] = (linked[String(id)] || 0) + firstAmount(row, ['jumlah', 'nominal', 'total']);
    });
    return safeArray(purchases).map(function (row) {
      var normalized = normalizePurchase(row);
      var linkedAmount = linked[String(row.id || row.purchaseId || '')] || 0;
      var unlinkedAmount = Math.max(0, normalized.paidAmount - linkedAmount);
      return {
        purchaseId: row.id || row.purchaseId || null,
        date: normalized.date,
        paidAmount: normalized.paidAmount,
        linkedPaymentAmount: linkedAmount,
        unlinkedPaidAmount: unlinkedAmount,
        accountId: normalized.paidAccountId,
        warnings: normalized.warnings.slice()
      };
    });
  }

  function normalizePayroll(row) {
    row = row || {};
    var grossKnown = hasValue(row, 'grossPayroll') || hasValue(row, 'totalGaji');
    var gross = hasValue(row, 'grossPayroll') ? amount(row.grossPayroll) : firstAmount(row, ['totalGaji']) + firstAmount(row, ['potKasbon']) + firstAmount(row, ['potWisata']);
    var cash = hasValue(row, 'netPay') ? amount(row.netPay) : firstAmount(row, ['totalGaji']);
    return {
      // Periode bulan menentukan beban akrual; tanggalBayar tetap disimpan terpisah
      // untuk arus kas dan rekonsiliasi pembayaran.
      date: dateKey(row.tanggalBayar || row.tanggal || row.createdAt),
      period: row.bulan || row.periode || null,
      expenseDate: (row.bulan || row.periode) ? String(row.bulan || row.periode).slice(0, 7) + '-01' : dateKey(row.tanggalBayar || row.tanggal || row.createdAt),
      grossExpense: gross,
      cashPaid: cash,
      grossKnown: grossKnown,
      warning: hasValue(row, 'grossPayroll') ? null : 'Payroll memakai field historis totalGaji sebagai fallback.'
    };
  }


  function normalizeTransfer(row, accountCodeById) {
    row = row || {};
    function code(id, name, explicitCode) {
      var key = String(id || '').toLowerCase();
      var label = String(name || '').toLowerCase();
      if (['cash', 'kas', 'tunai'].indexOf(key) >= 0 || label.indexOf('kas') >= 0 || label.indexOf('tunai') >= 0) return '1-1100';
      if (['qris', 'qr'].indexOf(key) >= 0 || label.indexOf('qris') >= 0) return '1-1200';
      if (/^1-12(?:1[0-9]|[2-9][0-9])$/.test(String(id || ''))) return String(id);
      if (explicitCode && (/^1-12(?:1[0-9]|[2-9][0-9])$/.test(String(explicitCode)) || explicitCode === '1-1200')) return String(explicitCode);
      return id && accountCodeById && accountCodeById[id] || null;
    }
    var fromId = row.dariId || row.dari || row.akunAsal || row.akunSumberId || null;
    var toId = row.keId || row.ke || row.akunTujuan || row.akunTujuanId || null;
    function type(id, name) {
      var key = String(id || '').toLowerCase();
      var label = String(name || '').toLowerCase();
      if (['cash', 'kas', 'tunai'].indexOf(key) >= 0 || label.indexOf('kas') >= 0 || label.indexOf('tunai') >= 0) return 'cash';
      if (['qris', 'qr'].indexOf(key) >= 0 || label.indexOf('qris') >= 0) return 'qris';
      if (key || label) return 'bank';
      return null;
    }
    var fromName = row.dariNama || row.dariAkun || fromId || 'Kas/Bank';
    var toName = row.keNama || row.keAkun || toId || 'Kas/Bank';
    return {
      date: dateKey(row.tanggal || row.createdAt),
      amount: firstAmount(row, ['nominal', 'jumlah']),
      fromAccountId: fromId,
      toAccountId: toId,
      fromAccountType: type(fromId, fromName),
      toAccountType: type(toId, toName),
      fromCode: code(fromId, fromName, row.dariKodeAkun || row.fromCode),
      toCode: code(toId, toName, row.keKodeAkun || row.toCode),
      fromName: fromName,
      toName: toName
    };
  }

  function normalizeReturn(row) {
    row = row || {};
    var returnDate = row.tanggal || row.createdAt;
    var out = hasValue(row, 'totalNilaiPersediaanKeluar');
    var incoming = hasValue(row, 'totalNilaiPersediaanMasuk');
    var returnPpn = 0, replacementPpn = 0;
    var returnTaxKnown = safeArray(row.barangKeluar).every(function (item) { return typeof item.isPPN === 'boolean'; });
    if (!returnDate && safeArray(row.barangKeluar).some(function (item) { return item.isPPN === true; })) returnTaxKnown = false;
    if (returnTaxKnown) safeArray(row.barangKeluar).forEach(function (item) {
      if (item.isPPN !== true) return;
      var gross = firstAmount(item, ['qty']) * firstAmount(item, ['harga']);
      returnPpn += includedPpn(gross, returnDate);
    });
    safeArray(row.barangMasuk).forEach(function (item) { replacementPpn += firstAmount(item, ['ppnMasuk']); });
    return {
      date: dateKey(row.tanggal || row.createdAt),
      inventoryOut: firstAmount(row, ['totalNilaiPersediaanKeluar']),
      inventoryIn: firstAmount(row, ['totalNilaiPersediaanMasuk']),
      outputTax: returnPpn,
      replacementInputTax: replacementPpn,
      verified: out && incoming && returnTaxKnown,
      warning: out && incoming && returnTaxKnown ? null : 'Nilai/PPN retur historis belum cukup untuk mengakui dampak persediaan.'
    };
  }

  function summarizeFinancial(input) {
    input = input || {};
    var sales = summarizeSales(input.sales || [], { startDate: input.startDate, endDate: input.endDate });
    var purchases = safeArray(input.purchases).map(normalizePurchase).filter(function (row) {
      return (!input.startDate && !input.endDate || inRange(row.date, input.startDate, input.endDate));
    });
    var expenses = safeArray(input.expenses).map(classifyExpense).filter(function (row) {
      return (!row.status || row.status === 'approved') && ((!input.startDate && !input.endDate) || inRange(row.date, input.startDate, input.endDate));
    });
    var payroll = safeArray(input.payroll).map(normalizePayroll).filter(function (row) {
      return (!input.startDate && !input.endDate) || (row.period ? String(row.period).slice(0, 7) === String(input.startDate || '').slice(0, 7) : inRange(row.date, input.startDate, input.endDate));
    });
    var otherIncomeRows = safeArray(input.otherIncome);
    var otherIncomeIds = {};
    otherIncomeRows.forEach(function (row) {
      if (row.id) otherIncomeIds[String(row.id)] = true;
      if (row.referenceId) otherIncomeIds[String(row.referenceId)] = true;
    });
    var otherIncome = otherIncomeRows.reduce(function (sum, row) {
      return sum + ((!input.startDate && !input.endDate || inRange(row.tanggal || row.createdAt, input.startDate, input.endDate)) ? firstAmount(row, ['jumlah', 'nominal', 'totalAkhir']) : 0);
    }, 0);
    // A supplier return can be represented by a return document and its linked cash
    // receipt. Only the cash receipt belongs in cash flow; never turn it into income.
    // De-duplicate cash receipts by referenceId and against already-listed income IDs.
    var seenCashReferences = {};
    var cashIncomeRows = safeArray(input.cashIncome).filter(function (row) {
      if (row.status && String(row.status).toLowerCase() !== 'approved') return false;
      var reference = row.referenceId ? String(row.referenceId) : '';
      if (reference && (otherIncomeIds[reference] || seenCashReferences[reference])) return false;
      if (reference) seenCashReferences[reference] = true;
      return true;
    });
    var cashIncome = cashIncomeRows.reduce(function (sum, row) {
      var inPeriod = !input.startDate && !input.endDate || inRange(row.tanggal || row.createdAt, input.startDate, input.endDate);
      return sum + (inPeriod ? firstAmount(row, ['jumlah', 'nominal', 'totalAkhir']) : 0);
    }, 0);
    var cashIncomeForProfit = cashIncomeRows.reduce(function (sum, row) {
      var included = row.jenisArusKas !== 'retur_supplier' && (!input.startDate && !input.endDate || inRange(row.tanggal || row.createdAt, input.startDate, input.endDate));
      return sum + (included ? firstAmount(row, ['jumlah', 'nominal', 'totalAkhir']) : 0);
    }, 0);
    var operationalExpense = 0, debtPayments = 0, payrollCash = 0, thrCash = 0, assetPurchases = 0;
    expenses.forEach(function (row) {
      if (row.type === 'pelunasan_hutang') debtPayments += row.amount;
      else if (row.type === 'gaji_payroll') payrollCash += row.amount;
      else if (row.type === 'thr_payroll' || row.type === 'thr_payroll_dana_thr') thrCash += row.amount;
      else if (row.type === 'asset_purchase') assetPurchases += row.amount;
      else operationalExpense += row.amount;
    });
    var payrollExpense = payroll.reduce(function (sum, row) { return sum + row.grossExpense; }, 0);
    var thrExpense = payroll.reduce(function (sum, row) { return sum + firstAmount(row, ['thrBulanIni']); }, 0);
    var purchaseRows = purchases.reduce(function (sum, row) { return sum + row.amount; }, 0);
    var purchasePaymentReconciliation = reconcilePurchasePayments(input.purchases || [], input.expenses || []);
    var unlinkedPaidPurchases = 0, cashPurchases = 0, qrisPurchases = 0, bankPurchases = 0;
    purchasePaymentReconciliation.forEach(function (payment, index) {
      var residual = payment.unlinkedPaidAmount;
      var normalized = purchases[index];
      unlinkedPaidPurchases += residual;
      if (normalized && normalized.paidAccount === 'cash') cashPurchases += residual;
      else if (normalized && normalized.paidAccount === 'qris') qrisPurchases += residual;
      else if (normalized && normalized.paidAccount === 'bank') bankPurchases += residual;
    });
    var creditPurchases = purchases.filter(function (row) { return row.isCredit; }).reduce(function (sum, row) { return sum + row.amount; }, 0);
    // Invoice paid total remains the full amount; cash flow uses only the part not
    // already represented by linked approved kasKeluar documents.
    var paidPurchases = purchases.reduce(function (sum, row) { return sum + row.paidAmount; }, 0);
    var grossProfit = sales.revenueNet - sales.hpp - sales.actionCost;
    var cashInflow = sales.receipts.cash + sales.receipts.qris + sales.receipts.bank + cashIncome + otherIncome;
    var warnings = sales.warnings.concat(purchases.reduce(function (list, row) { return list.concat(row.warnings); }, []), payroll.filter(function (row) { return row.warning; }).map(function (row) { return row.warning; }));
    safeArray(input.missingSources).forEach(function (source) { warnings.push('Sumber belum tersedia dalam cakupan: ' + source + '.'); });
    return {
      sales: sales,
      purchases: { total: purchaseRows, paid: paidPurchases, cash: cashPurchases, qris: qrisPurchases, bank: bankPurchases, credit: creditPurchases, unpaid: purchases.reduce(function (sum, row) { return sum + row.unpaidAmount; }, 0), inputTax: purchases.reduce(function (sum, row) { return sum + row.inputTax; }, 0), taxVerified: purchases.every(function (row) { return row.taxKnown; }) },
      expenses: { operating: operationalExpense, debtPayments: debtPayments, payrollCash: payrollCash, thrCash: thrCash, assetPurchases: assetPurchases },
      payroll: { expense: payrollExpense, cashRecordedInKasKeluar: payrollCash, thrExpense: thrExpense, verified: payroll.every(function (row) { return row.grossKnown; }) },
      otherIncome: otherIncome,
      cashIncome: cashIncome,
      cashIncomeForProfit: cashIncomeForProfit,
      grossProfit: grossProfit,
      netProfit: grossProfit - operationalExpense - payrollExpense - thrExpense + otherIncome + cashIncomeForProfit,
      cashInflow: cashInflow,
      cashOutflow: unlinkedPaidPurchases + operationalExpense + debtPayments + payrollCash + thrCash + assetPurchases,
      cashFlow: cashInflow - unlinkedPaidPurchases - operationalExpense - debtPayments - payrollCash - thrCash - assetPurchases,
      verified: input.sourcesComplete === true && warnings.length === 0 && sales.verifiedHpp && sales.verifiedTax && purchases.every(function (row) { return row.taxKnown; }) && payroll.every(function (row) { return row.grossKnown; }),
      warnings: warnings
    };
  }

  function openingFromActualSaldoAwal(row) {
    row = row || {};
    return {
      cash: hasValue(row, 'kasUtama') ? amount(row.kasUtama) : null,
      bank: hasValue(row, 'rekeningBank') ? amount(row.rekeningBank) : null,
      qris: null,
      effectiveDate: dateKey(row.tanggal || row.tanggalEfektif || row.periode)
    };
  }

  // Immutable book-opening contract. Account IDs are preserved exactly so
  // every bank account can be reconciled independently (not collapsed to "bank").
  function createOpeningBook(input) {
    input = input || {};
    var date = dateKey(input.effectiveDate);
    var errors = [];
    var parsedDate = date ? new Date(date + 'T00:00:00Z') : null;
    if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date) || !parsedDate || !Number.isFinite(parsedDate.getTime()) || parsedDate.toISOString().slice(0,10) !== date) errors.push('Tanggal efektif wajib diisi dengan tanggal kalender yang valid.');
    else if (date !== '2027-01-01') errors.push('Tanggal efektif pembukuan baru Apotek Aulia harus 1 Januari 2027.');
    var cash = Number(input.cash);
    var qris = Number(input.qris);
    if (!hasValue(input, 'cash') || !Number.isFinite(cash) || cash < 0) errors.push('Saldo kas harus berupa angka nol atau lebih.');
    if (!hasValue(input, 'qris') || !Number.isFinite(qris) || qris < 0) errors.push('Saldo QRIS harus berupa angka nol atau lebih.');
    var accounts = safeArray(input.bankAccounts);
    var accountBalances = {};
    var accountCodes = {};
    var accountNames = {};
    var usedCodes = {};
    accounts.forEach(function (account) {
      if (!account || typeof account.id !== 'string' || !account.id.trim()) { errors.push('Setiap rekening bank wajib memiliki ID.'); return; }
      if (Object.prototype.hasOwnProperty.call(accountBalances, account.id)) { errors.push('Rekening bank duplikat: ' + account.id); return; }
      var value = Number(account.amount);
      if (!Number.isFinite(value) || value < 0) errors.push('Saldo rekening ' + account.id + ' harus nol atau lebih.');
      var code = String(account.coaCode || account.kodeAkun || '').trim();
      if (!/^1-12(?:1[0-9]|[2-9][0-9])$/.test(code)) errors.push('Kode COA rekening ' + account.id + ' harus berupa akun bank mulai 1-1210.');
      if (code && usedCodes[code]) errors.push('Kode COA rekening bank duplikat: ' + code);
      if (code) usedCodes[code] = true;
      accountBalances[account.id] = Number.isFinite(value) ? value : 0;
      accountCodes[account.id] = code || null;
      accountNames[account.id] = String(account.nama || account.bank || account.id);
    });
    var coa = {};
    var totalDebit = 0, totalCredit = 0;
    Object.keys(input.coaBalances || {}).forEach(function (code) {
      var row = input.coaBalances[code] || {};
      var debit = Number(row.debit || 0), credit = Number(row.credit || 0);
      if (!Number.isFinite(debit) || !Number.isFinite(credit) || debit < 0 || credit < 0 || (debit > 0 && credit > 0)) {
        errors.push('Saldo akun ' + code + ' harus diisi pada satu sisi debit atau kredit.');
        return;
      }
      coa[code] = { debit: debit, credit: credit };
      totalDebit += debit; totalCredit += credit;
    });
    if (!Object.keys(coa).length) errors.push('Saldo akun neraca belum diisi.');
    if (totalDebit !== totalCredit) errors.push('Saldo pembukaan tidak seimbang: total debit dan kredit harus sama persis.');
    var cashCoa = coa['1-1100'] || { debit: 0, credit: 0 };
    var qrisCoa = coa['1-1200'] || { debit: 0, credit: 0 };
    if (cashCoa.debit - cashCoa.credit !== cash) errors.push('Saldo kas harus sama dengan saldo akun 1-1100.');
    if (qrisCoa.debit - qrisCoa.credit !== qris) errors.push('Saldo QRIS harus sama dengan saldo akun 1-1200.');
    accounts.forEach(function(account) {
      var code = account && accountCodes[account.id];
      var row = code && (coa[code] || {debit:0,credit:0});
      var amountValue = account ? accountBalances[account.id] : 0;
      if (!code || !row || row.debit - row.credit !== amountValue) errors.push('Saldo rekening ' + String(account && account.id || '-') + ' harus sama dengan akun COA bank individualnya.');
    });
    if (errors.length) return { valid: false, errors: errors };
    return {
      valid: true,
      record: {
        schemaVersion: 2,
        jenis: 'pembukaan_buku',
        status: 'posted',
        tanggalEfektif: date,
        kas: cash,
        qris: qris,
        rekeningBank: accountBalances,
        rekeningBankCoa: accountCodes,
        rekeningBankNama: accountNames,
        coaBalances: coa,
        totalDebit: totalDebit,
        totalKredit: totalCredit,
        createdAtClient: new Date().toISOString()
      }
    };
  }

  // Saldo utang pemasok buku baru = utang saat pembukaan + faktur baru - pembayaran
  // setelah cutoff. Pembayaran faktur tertaut dihitung sekali; pembayaran yang sudah
  // tercatat pada faktur tetapi belum punya kasKeluar dihitung sebagai unlinked payment.
  function calculateSupplierLiability(input) {
    input = input || {};
    var opening = input.opening || {};
    var effectiveDate = dateKey(opening.tanggalEfektif || opening.effectiveDate);
    var endDate = dateKey(input.endDate);
    var openingRow = (opening.coaBalances || {})['2-1100'] || {};
    var openingBalance = Math.max(0, amount(openingRow.credit) - amount(openingRow.debit));
    var linked = {};
    var paymentTotal = 0;
    var supplierCredits = 0;
    var newPurchases = 0, unlinkedPayments = 0, purchaseCount = 0;
    var warnings = [];
    var periodValid = !!effectiveDate && !!endDate && endDate >= effectiveDate;
    if (!periodValid) warnings.push('Saldo utang buku baru belum berlaku untuk tanggal laporan ini.');

    safeArray(input.payments).forEach(function(row) {
      var category = String(row.kategori || '').toLowerCase();
      var type = String(row.tipeArusKas || '').toLowerCase();
      if (category !== 'hutang usaha' && type !== 'pelunasan_hutang') return;
      if (row.status && row.status !== 'approved') return;
      var date = dateKey(row.tanggal || row.createdAt);
      if (!date) { warnings.push('Tanggal pembayaran utang pemasok tidak tersedia.'); return; }
      if (!periodValid || !inRange(date, effectiveDate, endDate)) return;
      if (!['jumlah', 'nominal', 'total'].some(function(key) { return hasValue(row, key); })) {
        warnings.push('Nominal pembayaran utang pemasok tidak tersedia.'); return;
      }
      var value = firstAmount(row, ['jumlah', 'nominal', 'total']);
      paymentTotal += value;
      var id = row.referenceId || row.pembelianId || row.purchaseId || row.fakturId;
      if (id) linked[String(id)] = (linked[String(id)] || 0) + value;
    });

    safeArray(input.returns).forEach(function(row) {
      if (String(row.status || '').toLowerCase() !== 'dikonfirmasi') return;
      var date = dateKey(row.tanggal || row.createdAt);
      if (!date) { warnings.push('Tanggal retur pemasok tidak tersedia.'); return; }
      if (!periodValid || !inRange(date, effectiveDate, endDate)) return;
      if (row.jenisRetur === 'uang') {
        if (!['totalNilai', 'jumlah', 'nominal'].some(function(key) { return hasValue(row, key); })) {
          warnings.push('Nominal retur uang pemasok tidak tersedia.'); return;
        }
        supplierCredits += firstAmount(row, ['totalNilai', 'jumlah', 'nominal']);
      } else if (row.jenisRetur === 'barang') {
        var normalizedReturn = normalizeReturn(row);
        if (!normalizedReturn.verified) { warnings.push(normalizedReturn.warning); return; }
        supplierCredits += normalizedReturn.inventoryOut + normalizedReturn.outputTax;
      } else warnings.push('Jenis retur pemasok tidak dikenali.');
    });

    safeArray(input.purchases).forEach(function(row) {
      var normalized = normalizePurchase(row);
      if (!normalized.date) {
        warnings.push('Tanggal faktur pembelian tidak tersedia; saldo utang belum dapat diverifikasi.');
        return;
      }
      if (!periodValid || !inRange(normalized.date, effectiveDate, endDate) || normalized.liabilityStatus === 'ditolak' || normalized.liabilityStatus === 'menunggu_approve') return;
      if (!['totalHarga', 'nominal'].some(function(key) { return hasValue(row, key); })) {
        warnings.push('Nilai faktur pembelian tidak tersedia.'); return;
      }
      newPurchases += normalized.amount;
      purchaseCount++;
      var id = String(row.id || row.purchaseId || '');
      var linkedAmount = linked[id] || 0;
      unlinkedPayments += Math.max(0, normalized.paidAmount - linkedAmount);
    });

    if (input.sourcesComplete === false) warnings.push('Sumber retur pemasok tidak dapat dibaca; saldo utang belum dapat diverifikasi.');
    var balance = openingBalance + newPurchases - paymentTotal - unlinkedPayments - supplierCredits;
    var verified = periodValid && warnings.length === 0;
    return {
      asOf: endDate,
      openingBalance: openingBalance,
      newPurchases: newPurchases,
      payments: paymentTotal,
      unlinkedPayments: unlinkedPayments,
      supplierCredits: supplierCredits,
      purchaseCount: purchaseCount,
      balance: verified ? Math.max(0, balance) : null,
      verified: verified,
      warnings: warnings
    };
  }

  // Saldo piutang karyawan dihitung berdasarkan posisi pada tanggal laporan,
  // bukan hanya status terkini. Pelunasan setelah tanggal laporan tetap dianggap
  // belum lunas pada tanggal historis tersebut.
  function summarizeEmployeeReceivables(rows, endDate, payrollRows) {
    var cutoff = dateKey(endDate);
    var balance = 0, count = 0, warnings = [];
    var openingDate = '2027-01-01';
    if (!cutoff) warnings.push('Tanggal akhir laporan piutang tidak valid.');
    safeArray(payrollRows).forEach(function(row) {
      var deduction = firstAmount(row, ['potKasbon']);
      if (deduction <= 0) return;
      // Potongan pada payroll periode sebelum 2027 adalah penyelesaian kasbon buku lama,
      // meskipun gajinya baru dibayarkan pada 1 Januari 2027 atau sesudahnya.
      // Jangan bawa potongan historis itu sebagai piutang buku baru.
      var payrollPeriod = String(row && (row.bulan || row.periode) || '').slice(0, 7);
      if (/^\d{4}-\d{2}$/.test(payrollPeriod) && payrollPeriod < '2027-01') return;
      var payrollDate = dateKey(row && (row.tanggalBayar || row.tanggal || row.createdAt));
      if (!payrollDate) {
        warnings.push('Tanggal potongan kasbon payroll tidak tersedia; saldo piutang belum dapat diverifikasi.');
        return;
      }
      if (cutoff && payrollDate >= openingDate && payrollDate <= cutoff) {
        warnings.push('Potongan kasbon payroll periode buku baru belum tertaut ke catatan piutang individual; saldo piutang belum dapat diverifikasi.');
      }
    });
    safeArray(rows).forEach(function(row) {
      var createdDate = dateKey(row && (row.tanggal || row.createdAt));
      if (!createdDate) {
        warnings.push('Tanggal kasbon tidak tersedia; saldo piutang tidak dapat diverifikasi.');
        return;
      }
      if (!cutoff || createdDate > cutoff) return;
      if (String(row.status || '').toLowerCase() === 'lunas') {
        var paidDate = dateKey(row.tanggalLunas);
        if (!paidDate) {
          warnings.push('Tanggal pelunasan kasbon tidak tersedia; saldo historis tidak dapat diverifikasi.');
          return;
        }
        if (paidDate <= cutoff) return;
      }
      balance += firstAmount(row, ['jumlah', 'nominal']);
      count++;
    });
    return { asOf: cutoff, balance: warnings.length ? null : balance, count: count, verified: warnings.length === 0, warnings: warnings };
  }

  function calculateLedgerBalances(input) {
    input = input || {};
    var opening = input.opening || {};
    var effectiveDate = dateKey(opening.tanggalEfektif || opening.effectiveDate);
    var endDate = dateKey(input.endDate);
    var balances = {};
    var warnings = [];
    if (!effectiveDate) warnings.push('Tanggal efektif pembukaan buku tidak tersedia.');
    if (!endDate) warnings.push('Tanggal akhir perhitungan tidak tersedia.');
    if (effectiveDate && endDate && endDate < effectiveDate) warnings.push('Tanggal akhir laporan mendahului tanggal efektif pembukaan buku.');
    var openingAccounts = opening.rekeningBank || opening.bankAccounts || {};
    balances.cash = Number(opening.kas !== undefined ? opening.kas : opening.cash);
    balances.qris = Number(opening.qris);
    if (!Number.isFinite(balances.cash) || balances.cash < 0) warnings.push('Saldo awal kas tidak valid.');
    if (!Number.isFinite(balances.qris) || balances.qris < 0) warnings.push('Saldo awal QRIS tidak valid.');
    Object.keys(openingAccounts).forEach(function (id) {
      var value = Number(openingAccounts[id]);
      if (!Number.isFinite(value) || value < 0) warnings.push('Saldo awal rekening ' + id + ' tidak valid.');
      balances[id] = Number.isFinite(value) ? value : 0;
    });
    var accounts = safeArray(input.accounts);
    function resolve(value) {
      if (value === 'cash' || value === 'kas' || value === 'tunai') return 'cash';
      if (value === 'qris' || value === 'qr') return 'qris';
      if (Object.prototype.hasOwnProperty.call(balances, value)) return value;
      var row = accounts.find(function (account) { return account && account.id === value; });
      if (row) {
        var type = String(row.tipe || '').toLowerCase();
        if (type === 'kas') return 'cash';
        if (type === 'qris') return 'qris';
        if (type === 'bank' && Object.prototype.hasOwnProperty.call(balances, row.id)) return row.id;
      }
      // Resolve a human-readable source label only on an exact, unique account-name match.
      // Never guess which bank account a generic 'transfer' or 'Bank' label means.
      var label = String(value || '').trim().toLowerCase();
      var named = accounts.filter(function (account) {
        return account && account.aktif !== false &&
          String(account.nama || account.bank || '').trim().toLowerCase() === label &&
          Object.prototype.hasOwnProperty.call(balances, account.id);
      });
      if (named.length === 1) return named[0].id;
      if (named.length > 1) return null;
      var category = paymentAccount(value);
      if (category === 'bank') {
        var activeBanks = accounts.filter(function (account) { return account && account.tipe === 'bank' && account.aktif !== false && Object.prototype.hasOwnProperty.call(balances, account.id); });
        if (activeBanks.length === 1) return activeBanks[0].id;
      }
      return null;
    }
    var movementRows = 0;
    function apply(rows, sign, kind) {
      safeArray(rows).forEach(function (row) {
        var date = row.tanggal || row.date || row.createdAt;
        if (!inRange(date, effectiveDate, endDate)) return;
        var rawAccount = kind === 'income'
          ? (row.akunTujuanId || row.rekeningId || row.accountId || row.sumberKas || row.akunKas || row.metodeBayar || row.metodePembayaran || row.sumberDana)
          : (row.akunSumberId || row.rekeningId || row.accountId || row.sumberKas || row.akunKas || row.akunDebit || row.sumberDana);
        var key = resolve(rawAccount);
        if (!key) { warnings.push('Akun ' + kind + ' tidak dapat dipetakan: ' + String(rawAccount || 'kosong')); return; }
        var value = firstAmount(row, ['jumlah', 'nominal', 'totalAkhir', 'total']);
        if (value < 0) { warnings.push('Nominal mutasi tidak boleh negatif.'); return; }
        balances[key] += sign * value;
        movementRows++;
      });
    }
    apply(input.income, 1, 'income');
    safeArray(input.expenses).forEach(function (row) {
      if (row.status && row.status !== 'approved') return;
      if (row.tipe === 'transfer_internal' || row.jenis === 'transfer_internal') return;
      apply([row], -1, 'expense');
    });
    safeArray(input.transfers).forEach(function (row) {
      if (!inRange(row.tanggal || row.createdAt, effectiveDate, endDate)) return;
      var from = resolve(row.dariId || row.dari || row.akunAsal);
      var to = resolve(row.keId || row.ke || row.akunTujuan);
      var value = firstAmount(row, ['nominal', 'jumlah']);
      if (!from || !to || from === to || value <= 0) { warnings.push('Transfer internal tidak valid atau akun asal/tujuan tidak dikenal.'); return; }
      balances[from] -= value;
      balances[to] += value;
      movementRows++;
    });
    var complete = input.sourcesComplete === true && warnings.length === 0;
    return {
      asOf: endDate,
      balances: complete ? balances : null,
      total: complete ? Object.keys(balances).reduce(function (sum, key) { return sum + balances[key]; }, 0) : null,
      verified: complete,
      movementRows: movementRows,
      warnings: warnings,
      reason: complete ? null : (input.reason || 'Saldo belum terverifikasi: tanggal, sumber, atau pemetaan akun belum lengkap.')
    };
  }

  function calculateBalances(input) {
    input = input || {};
    var opening = input.opening || {};
    var balances = { cash: amount(opening.cash), qris: amount(opening.qris), bank: amount(opening.bank) };
    var warnings = [];
    ['cash', 'qris', 'bank'].forEach(function (key) {
      if (opening[key] === null || opening[key] === undefined || !Number.isFinite(Number(opening[key]))) warnings.push('Saldo awal akun ' + key + ' belum tersedia.');
    });
    if (!opening.effectiveDate) warnings.push('Tanggal efektif saldo awal belum diketahui.');
    var movementRows = 0;
    function resolveAccount(value) {
      var direct = paymentAccount(value);
      if (direct) return direct;
      var accounts = safeArray(input.accounts);
      var account = accounts.find(function (item) { return item && item.id === value; });
      if (!account) return null;
      var type = paymentAccount(account.tipe || account.nama || account.bank);
      return type;
    }
    safeArray(input.income).forEach(function (row) {
      if (!inRange(row.tanggal || row.createdAt, input.startDate || opening.effectiveDate, input.endDate)) return;
      var account = resolveAccount(row.metodeBayar || row.metodePembayaran || row.sumberDana);
      if (!account) { warnings.push('Ada pemasukan yang media pembayarannya tidak dikenali.'); return; }
      balances[account] += firstAmount(row, ['totalAkhir', 'jumlah', 'nominal']);
      movementRows++;
    });
    safeArray(input.expenses).forEach(function (raw) {
      var row = classifyExpense(raw);
      if (row.status && row.status !== 'approved') return;
      if (!inRange(row.date, input.startDate || opening.effectiveDate, input.endDate)) return;
      var account = resolveAccount(row.accountId);
      if (!account) { warnings.push('Ada pengeluaran yang akun sumbernya tidak dikenali.'); return; }
      balances[account] -= row.amount;
      movementRows++;
    });
    safeArray(input.transfers).forEach(function (row) {
      if (!inRange(row.tanggal || row.createdAt, input.startDate || opening.effectiveDate, input.endDate)) return;
      var value = firstAmount(row, ['nominal', 'jumlah']);
      var from = resolveAccount(row.dariId || row.dari || row.akunAsal);
      var to = resolveAccount(row.keId || row.ke || row.akunTujuan);
      if (!from || !to || from === to || value < 0) {
        warnings.push('Transfer internal tidak dapat dipetakan ke media sumber dan tujuan.');
        return;
      }
      balances[from] -= value;
      balances[to] += value;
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
      reason: complete ? null : (input.reason || 'Saldo belum terverifikasi: cakupan sumber, tanggal saldo awal, atau pemetaan akun belum lengkap.')
    };
  }

  root.MesinKeuangan = Object.freeze({
    amount: amount,
    dateKey: dateKey,
    inRange: inRange,
    summarizeJournal: summarizeJournal,
    periodEndDate: periodEndDate,
    paymentAccount: paymentAccount,
    paymentCoaCode: paymentCoaCode,
    normalizeSale: normalizeSale,
    summarizeSales: summarizeSales,
    normalizePurchase: normalizePurchase,
    reconcilePurchasePayments: reconcilePurchasePayments,
    effectivePpnRate: effectivePpnRate,
    normalizePayroll: normalizePayroll,
    normalizeTransfer: normalizeTransfer,
    normalizeReturn: normalizeReturn,
    classifyExpense: classifyExpense,
    summarizeFinancial: summarizeFinancial,
    openingFromActualSaldoAwal: openingFromActualSaldoAwal,
    createOpeningBook: createOpeningBook,
    calculateSupplierLiability: calculateSupplierLiability,
    summarizeEmployeeReceivables: summarizeEmployeeReceivables,
    calculateLedgerBalances: calculateLedgerBalances,
    calculateBalances: calculateBalances,
    calculate: calculateBalances
  });
})(typeof window !== 'undefined' ? window : globalThis);

