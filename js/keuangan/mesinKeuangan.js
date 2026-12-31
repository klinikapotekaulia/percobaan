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
  function inRange(value, startDate, endDate) {
    var key = dateKey(value);
    return !!key && (!startDate || key >= startDate) && (!endDate || key <= endDate);
  }
  function paymentAccount(value) {
    var method = String(value || '').trim().toLowerCase();
    if (['cash', 'tunai', 'kontan', 'kas', '1-1100'].includes(method)) return 'cash';
    if (['qris', 'qr'].includes(method)) return 'qris';
    if (['transfer', 'bank', 'debit', 'kartu', 'edc', '1-1200'].includes(method)) return 'bank';
    return null;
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
    var actionCostKnown = actions.every(function (item) { return hasValue(item, 'modal'); });
    var actionCost = actions.reduce(function (sum, item) { return sum + amount(item.modal); }, 0);
    var unit = String(row.unitUsaha || row.departemen || row.tipe || '').toLowerCase();
    var clinic = unit.indexOf('klinik') >= 0 || unit.indexOf('tindakan') >= 0;
    var apotek = unit.indexOf('apotek') >= 0 || unit.indexOf('resep_') >= 0;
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
    var unpaid = ['ditolak', 'belum_lunas', 'belum', 'menunggu_approve', 'kredit'].indexOf(status) >= 0 || payment === null;
    var paidAmountKnown = ['jumlahDibayar', 'totalDibayar', 'nominalDibayar'].some(function (key) { return hasValue(row, key); });
    var paidAmount = unpaid ? 0 : (paidAmountKnown ? firstAmount(row, ['jumlahDibayar', 'totalDibayar', 'nominalDibayar']) : (status === 'sebagian' ? 0 : firstAmount(row, ['totalHarga', 'nominal'])));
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
      unpaidAmount: status === 'lunas' || status === 'ditolak' ? 0 : Math.max(0, firstAmount(row, ['totalHarga', 'nominal']) - paidAmount),
      liabilityStatus: status,
      warnings: warnings
    };
  }

  function normalizePayroll(row) {
    row = row || {};
    var grossKnown = hasValue(row, 'grossPayroll') || hasValue(row, 'totalGaji');
    var gross = hasValue(row, 'grossPayroll') ? amount(row.grossPayroll) : firstAmount(row, ['totalGaji']) + firstAmount(row, ['potKasbon']) + firstAmount(row, ['potWisata']);
    var cash = hasValue(row, 'netPay') ? amount(row.netPay) : firstAmount(row, ['totalGaji']);
    return {
      date: dateKey(row.tanggalBayar || row.tanggal || row.createdAt),
      period: row.bulan || row.periode || null,
      grossExpense: gross,
      cashPaid: cash,
      grossKnown: grossKnown,
      warning: hasValue(row, 'grossPayroll') ? null : 'Payroll memakai field historis totalGaji sebagai fallback.'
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
      return row.liabilityStatus !== 'ditolak' && (!input.startDate && !input.endDate || inRange(row.date, input.startDate, input.endDate));
    });
    var expenses = safeArray(input.expenses).map(classifyExpense).filter(function (row) {
      return (!row.status || row.status === 'approved') && ((!input.startDate && !input.endDate) || inRange(row.date, input.startDate, input.endDate));
    });
    var payroll = safeArray(input.payroll).map(normalizePayroll).filter(function (row) {
      return (!input.startDate && !input.endDate) || (row.date ? inRange(row.date, input.startDate, input.endDate) : row.period === String(input.startDate || '').slice(0, 7));
    });
    var otherIncome = safeArray(input.otherIncome).reduce(function (sum, row) {
      return sum + ((!input.startDate && !input.endDate || inRange(row.tanggal || row.createdAt, input.startDate, input.endDate)) ? firstAmount(row, ['jumlah', 'nominal', 'totalAkhir']) : 0);
    }, 0);
    var cashIncome = safeArray(input.cashIncome).reduce(function (sum, row) {
      return sum + ((!input.startDate && !input.endDate || inRange(row.tanggal || row.createdAt, input.startDate, input.endDate)) ? firstAmount(row, ['jumlah', 'nominal', 'totalAkhir']) : 0);
    }, 0);
    var cashIncomeForProfit = safeArray(input.cashIncome).reduce(function (sum, row) {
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
    var cashPurchases = purchases.filter(function (row) { return row.paidAccount === 'cash'; }).reduce(function (sum, row) { return sum + row.paidAmount; }, 0);
    var qrisPurchases = purchases.filter(function (row) { return row.paidAccount === 'qris'; }).reduce(function (sum, row) { return sum + row.paidAmount; }, 0);
    var bankPurchases = purchases.filter(function (row) { return row.paidAccount === 'bank'; }).reduce(function (sum, row) { return sum + row.paidAmount; }, 0);
    var creditPurchases = purchases.filter(function (row) { return row.isCredit; }).reduce(function (sum, row) { return sum + row.amount; }, 0);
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
      cashOutflow: paidPurchases + operationalExpense + debtPayments + payrollCash + thrCash + assetPurchases,
      cashFlow: cashInflow - paidPurchases - operationalExpense - debtPayments - payrollCash - thrCash - assetPurchases,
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
    paymentAccount: paymentAccount,
    normalizeSale: normalizeSale,
    summarizeSales: summarizeSales,
    normalizePurchase: normalizePurchase,
    effectivePpnRate: effectivePpnRate,
    normalizePayroll: normalizePayroll,
    normalizeReturn: normalizeReturn,
    classifyExpense: classifyExpense,
    summarizeFinancial: summarizeFinancial,
    openingFromActualSaldoAwal: openingFromActualSaldoAwal,
    calculateBalances: calculateBalances,
    calculate: calculateBalances
  });
})(typeof window !== 'undefined' ? window : globalThis);

