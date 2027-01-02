const assert = require('node:assert/strict');
require('../js/keuangan/mesinKeuangan.js');
const engine = globalThis.MesinKeuangan;

// Regression guard: legacy saldoAwal rows must never seed the new accounting ledger.
const fs = require('node:fs');
const accountingSource = fs.readFileSync(require.resolve('../js/keuangan/akuntansi.js'), 'utf8');
assert.doesNotMatch(
 accountingSource,
/this\.dataSaldoAwal\.forEach\(function\(sa\)\s*\{\s*if \(sa\.akunId === akunId\)/
);
assert.match(accountingSource, /openingDate && reportEndDate && openingDate <= reportEndDate/);
const ledgerDetailSource = accountingSource.split('renderBukuBesarDetail: function() {')[1].split('exportBukuBesarExcel: function() {')[0];
assert.match(ledgerDetailSource, /journalDate <= reportEndDate/);
assert.match(ledgerDetailSource, /journalDate >= ledgerStartDate/);
assert.ok(accountingSource.includes('Math.abs(totalAset - totalPasiva) > 0.01'));
assert.ok(accountingSource.includes("monthEnd && monthEnd >= '2027-01-01' ? '2027-01-01' : null"));
assert.ok(accountingSource.includes("(!ledgerStartDate || journalDate >= ledgerStartDate)"));
assert.ok(accountingSource.includes('Pembukaan Buku v2 belum tercatat. Saldo awal belum tersedia; neraca belum lengkap.'));
assert.ok(accountingSource.includes('Saldo awal belum tersedia; buku besar belum lengkap.'));
assert.ok(accountingSource.includes('Per " + new Date(MesinKeuangan.periodEndDate(this.currentMonth)'));
const dashboardSource = fs.readFileSync(require.resolve('../js/keuangan/dashboardKeuangan.js'), 'utf8');
assert.ok(dashboardSource.includes("var pBeliSemua = db.collection('pembelian').get();"));
assert.ok(dashboardSource.includes("var pReturHutang = db.collection('retur').where('status', '==', 'dikonfirmasi').get()"));
assert.ok(dashboardSource.includes("var pGajiSemua = db.collection('payrollHistory').get();"));
assert.ok(dashboardSource.includes('summarizeEmployeeReceivables(r.piutang, r.endDate, r.gajiSemua)'));
assert.ok(dashboardSource.includes("s.hutangVerified ? Utils.formatRupiah(s.hutangBelumLunas) : 'Belum terverifikasi'"));
assert.ok(dashboardSource.includes("s.piutangVerified ? Utils.formatRupiah(s.piutangBelumLunas) : 'Belum terverifikasi'"));
assert.doesNotMatch(dashboardSource, /if \\(!openingBook\\)\\s*\\{/);
const result = engine.calculate({
 opening:{cash:1000,qris:200,bank:5000,effectiveDate:'2027-01-01'},
 income:[
 {tanggal:'2027-01-01',totalAkhir:300,metodeBayar:'tunai'},
 {tanggal:'2027-01-02',jumlah:'400',metodePembayaran:'qris'},
 {tanggal:'2027-01-03',jumlah:800,sumberDana:'transfer'},
 {tanggal:'2027-01-04',jumlah:999,metodeBayar:'cash'}],
 expenses:[
 {tanggal:'2027-01-02',jumlah:100,status:'approved',akunDebit:'cash'},
 {tanggal:'2027-01-03',jumlah:700,status:'approved',akunDebit:'bank'},
 {tanggal:'2027-01-03',jumlah:300,status:'pending',akunDebit:'cash'}],
 transfers:[{tanggal:'2027-01-03',nominal:500,dariId:'cash',keId:'bank'}],
 startDate:'2027-01-01',endDate:'2027-01-04',sourcesComplete:true
});
assert.deepEqual(result.balances,{cash:1699,qris:600,bank:5600});
assert.equal(result.total,7899);
assert.equal(result.verified,true);
assert.equal(result.movementRows,7);
const oldSale=engine.normalizeSale({tanggal:'2026-12-01',tipe:'resep_apotek',totalAkhir:222,items:[{jumlah:2,hargaJual:111,hargaBeli:55,isPPN:false}],tindakanItems:[]});
assert.equal(oldSale.revenueGross,222);
assert.equal(oldSale.hpp,110);
assert.equal(oldSale.outputTax,0);
assert.equal(oldSale.unit,'apotek');
assert.equal(oldSale.rounding,0);
const freeMedicineSale = engine.normalizeSale({
 tanggal:'2027-01-02',
 tipe:'obat_bebas',
 totalAkhir:200,
 items:[{jumlah:2,hargaJual:100,hargaBeli:60,isPPN:false}],
 tindakanItems:[]
});
assert.equal(freeMedicineSale.unit,'apotek');
assert.deepEqual(freeMedicineSale.warnings,[]);
assert.equal(freeMedicineSale.revenueGross,200);
assert.equal(freeMedicineSale.hpp,120);
assert.ok(accountingSource.includes("var pRetur = db.collection('retur').where('tanggal', '>=', startDate).where('tanggal', '<=', endDate).get()"));
const returQueryStart = accountingSource.indexOf('var pRetur =');
const returQueryEnd = accountingSource.indexOf(';', returQueryStart);
assert.ok(!accountingSource.slice(returQueryStart, returQueryEnd).includes("where('status'"));
assert.ok(accountingSource.includes("if (String(r.status || '').toLowerCase() !== 'dikonfirmasi') return;"));
assert.equal(engine.periodEndDate('2026-02'),'2026-02-28');
assert.equal(engine.periodEndDate('2024-02'),'2024-02-29');
assert.equal(engine.periodEndDate('2026-13'),null);
assert.equal(engine.periodEndDate('not-a-month'),null);

const supplierLiability = engine.calculateSupplierLiability({
 opening:{
  tanggalEfektif:'2027-01-01',
  coaBalances:{'2-1100':{debit:0,credit:1000}}
 },
 purchases:[
  {id:'old-invoice',tanggal:'2026-12-20',totalHarga:500,statusPelunasan:'belum_lunas'},
  {id:'new-invoice',tanggal:'2027-01-05',totalHarga:800,statusPelunasan:'belum_lunas'},
  {id:'new-paid',tanggal:'2027-01-10',totalHarga:300,statusPelunasan:'lunas'}
 ],
 payments:[
  {tanggal:'2027-01-12',jumlah:200,status:'approved',kategori:'Hutang Usaha',referenceId:'old-invoice'},
  {tanggal:'2027-01-15',jumlah:300,status:'approved',kategori:'Hutang Usaha',referenceId:'new-invoice'}
 ],
 returns:[{tanggal:'2027-01-20',status:'dikonfirmasi',jenisRetur:'uang',totalNilai:100}],
 endDate:'2027-01-31'
});
assert.equal(supplierLiability.openingBalance,1000);
assert.equal(supplierLiability.newPurchases,1100);
assert.equal(supplierLiability.payments,500);
assert.equal(supplierLiability.unlinkedPayments,300);
assert.equal(supplierLiability.supplierCredits,100);
assert.equal(supplierLiability.balance,1200);
const supplierBeforeOpening = engine.calculateSupplierLiability({
 opening:{tanggalEfektif:'2027-01-01',coaBalances:{'2-1100':{debit:0,credit:5000}}},
 purchases:[],payments:[],returns:[],endDate:'2026-12-31'
});
assert.equal(supplierBeforeOpening.verified,false);
assert.equal(supplierBeforeOpening.balance,null);
const supplierMissingInvoiceDate = engine.calculateSupplierLiability({
 opening:{tanggalEfektif:'2027-01-01',coaBalances:{'2-1100':{debit:0,credit:500}}},
 purchases:[{id:'missing-date',totalHarga:250,statusPelunasan:'belum_lunas'}],
 payments:[],returns:[],endDate:'2027-01-31'
});
assert.equal(supplierMissingInvoiceDate.verified,false);
assert.equal(supplierMissingInvoiceDate.balance,null);
assert.ok(supplierMissingInvoiceDate.warnings.some(w => w.includes('Tanggal faktur')));
const supplierMissingReturnValue = engine.calculateSupplierLiability({
 opening:{tanggalEfektif:'2027-01-01',coaBalances:{'2-1100':{debit:0,credit:500}}},
 purchases:[],payments:[],
 returns:[{tanggal:'2027-01-10',status:'dikonfirmasi',jenisRetur:'uang'}],
 endDate:'2027-01-31'
});
assert.equal(supplierMissingReturnValue.verified,false);
assert.equal(supplierMissingReturnValue.balance,null);
const supplierReturnsUnavailable = engine.calculateSupplierLiability({
 opening:{tanggalEfektif:'2027-01-01',coaBalances:{'2-1100':{debit:0,credit:500}}},
 purchases:[],payments:[],returns:[],sourcesComplete:false,endDate:'2027-01-31'
});
assert.equal(supplierReturnsUnavailable.verified,false);
assert.equal(supplierReturnsUnavailable.balance,null);


const employeeReceivables = engine.summarizeEmployeeReceivables([
 {tanggal:'2026-12-20',jumlah:500,status:'belum_lunas'},
 {tanggal:'2026-12-22',jumlah:300,status:'lunas',tanggalLunas:'2027-01-10'},
 {tanggal:'2026-12-25',jumlah:200,status:'lunas',tanggalLunas:'2026-12-30'},
 {tanggal:'2027-01-05',jumlah:700,status:'belum_lunas'}
], '2026-12-31');
assert.equal(employeeReceivables.verified,true);
assert.equal(employeeReceivables.balance,800);
assert.equal(employeeReceivables.count,2);
const employeeReceivablesMissingDate = engine.summarizeEmployeeReceivables([
 {tanggal:'2026-12-20',jumlah:500,status:'lunas'}
], '2026-12-31');
assert.equal(employeeReceivablesMissingDate.verified,false);
assert.equal(employeeReceivablesMissingDate.balance,null);

const employeeReceivablesPayrollUnlinked = engine.summarizeEmployeeReceivables([
 {tanggal:'2027-01-02',jumlah:500,status:'belum_lunas'}
], '2027-01-31', [
 {tanggalBayar:'2027-01-25',potKasbon:100}
]);
assert.equal(employeeReceivablesPayrollUnlinked.verified,false);
assert.equal(employeeReceivablesPayrollUnlinked.balance,null);
const employeeReceivablesOldPayroll = engine.summarizeEmployeeReceivables([
 {tanggal:'2026-12-20',jumlah:500,status:'belum_lunas'}
], '2026-12-31', [
 {tanggalBayar:'2026-12-25',bulan:'2026-12',potKasbon:100}
]);
assert.equal(employeeReceivablesOldPayroll.verified,true);
assert.equal(employeeReceivablesOldPayroll.balance,500);
// Payroll Desember yang baru dibayar 1 Januari tetap termasuk penyelesaian buku lama.
const employeeReceivablesOldPeriodPaidAfterCutoff = engine.summarizeEmployeeReceivables([], '2027-01-31', [
 {tanggalBayar:'2027-01-01',bulan:'2026-12',potKasbon:825000}
]);
assert.equal(employeeReceivablesOldPeriodPaidAfterCutoff.verified,true);
assert.equal(employeeReceivablesOldPeriodPaidAfterCutoff.balance,0);

const journalPeriod = engine.summarizeJournal([
 {tanggal:'2026-12-31',akunKredit:'4-1100',kredit:900},
 {tanggal:'2027-01-01',akunKredit:'4-1100',kredit:100},
 {tanggal:'2027-01-15',akunDebit:'5-2100',debit:40},
 {tanggal:'2027-02-01',akunKredit:'4-1100',kredit:700}
], {
 '4-1100':{nama:'Pendapatan'},
 '5-2100':{nama:'Beban'}
}, '2027-01-01', '2027-01-31');
assert.deepEqual(journalPeriod, {
 '4-1100':{debit:0,kredit:100},
 '5-2100':{debit:40,kredit:0}
});
const journalCutoffMidMonth = engine.summarizeJournal([
 {tanggal:'2027-01-10',akunKredit:'4-1100',kredit:500},
 {tanggal:'2027-01-16',akunKredit:'4-1100',kredit:200}
], {'4-1100':{nama:'Pendapatan'}}, '2027-01-15', '2027-01-31');
assert.equal(journalCutoffMidMonth['4-1100'].kredit, 200);
assert.equal(engine.effectivePpnRate('2020-03-02'),0.10);
assert.equal(engine.effectivePpnRate('2026-12-01'),0.11);
assert.equal(engine.normalizeSale({tanggal:'2020-03-02',tipe:'obat_bebas',totalAkhir:110,items:[{qty:1,hargaJual:110,hargaBeli:55,isPPN:true}],tindakanItems:[]}).outputTax,10);
assert.equal(engine.normalizeSale({tanggal:'2026-12-01',tipe:'obat_bebas',totalAkhir:230,pembulatan:8,items:[],tindakanItems:[]}).rounding,8);
const newSale=engine.normalizeSale({tanggal:'2026-12-01',tipe:'resep_klinik',totalAkhir:1110,totalPPN:110,items:[{qty:1,hargaJual:1110,hargaBeli:555,isPPN:true}],tindakanItems:[{hargaJual:400,modal:100}]});
assert.equal(newSale.revenueNet,1000);
assert.equal(newSale.outputTax,110);
assert.equal(newSale.hpp,500);
assert.equal(newSale.actionCost,100);
assert.equal(newSale.unit,'klinik');
const returnNew=engine.normalizeReturn({tanggal:'2026-12-03',totalNilaiPersediaanKeluar:111,totalNilaiPersediaanMasuk:0,barangKeluar:[{qty:1,harga:111,isPPN:true}],barangMasuk:[]});
assert.equal(returnNew.verified,true);
assert.equal(returnNew.inventoryOut,111);
assert.equal(returnNew.outputTax,11);
const purchaseNew=engine.normalizePurchase({tanggal:'2026-12-02',totalHarga:1110,totalPPN:110,metodePembayaran:'tunai',statusPelunasan:'lunas',items:[{qty:1,hargaBeli:1110,isPPN:true}]});
assert.equal(purchaseNew.inputTax,110);
assert.equal(purchaseNew.taxableNet,1000);
assert.equal(purchaseNew.paidFromCash,true);
const purchaseOld=engine.normalizePurchase({tanggal:'2020-03-02',totalHarga:222,metodePembayaran:'kredit',items:[{jumlah:2,hargaBeli:111,isPPN:true}]});
assert.equal(purchaseOld.inputTax,20);
assert.equal(purchaseOld.paidFromCash,false);
assert.equal(purchaseOld.paidAmount,0);
assert.equal(purchaseOld.unpaidAmount,222);
const paidBankPurchase=engine.normalizePurchase({tanggal:'2026-12-02',totalHarga:500,metodePembayaran:'transfer',statusPelunasan:'lunas'});
assert.equal(paidBankPurchase.paidAmount,500);
assert.equal(paidBankPurchase.paidAccount,'bank');
const partialPurchase=engine.normalizePurchase({tanggal:'2026-12-02',totalHarga:500,metodePembayaran:'tunai',statusPelunasan:'sebagian'});
assert.equal(partialPurchase.paidAmount,0);
assert.match(partialPurchase.warnings.join(' '),/Nominal pembayaran sebagian/);
assert.equal(engine.normalizePayroll({bulan:'2026-12',totalGaji:900,potKasbon:80,potWisata:20}).grossExpense,1000);
assert.equal(engine.normalizePayroll({bulan:'2026-12',grossPayroll:1200,netPay:1000}).grossExpense,1200);
const summary=engine.summarizeSales([{tanggal:'2026-12-01',tipe:'resep_apotek',totalAkhir:222,items:[{jumlah:2,hargaJual:111,hargaBeli:55,isPPN:false}],tindakanItems:[]}]);
assert.equal(summary.grossProfit,112);
assert.equal(summary.receipts.cash,0);
const unknown=engine.calculate({sourcesComplete:false,reason:'missing sources'});
assert.equal(unknown.verified,false);
assert.equal(unknown.total,null);
assert.deepEqual(unknown.balances,{cash:null,qris:null,bank:null});
assert.equal(engine.calculate({opening:engine.openingFromActualSaldoAwal({kasUtama:10,rekeningBank:20}),sourcesComplete:true}).verified,false);
assert.equal(engine.paymentAccount('QRIS'),'qris');
assert.equal(engine.paymentAccount('not-mapped'),null);
const classified=engine.summarizeFinancial({
 sales:[{tanggal:'2026-12-10',tipe:'resep_klinik',totalAkhir:1110,totalPPN:110,metodeBayar:'qris',items:[{qty:1,hargaJual:1110,hargaBeli:555,isPPN:true}],tindakanItems:[{hargaJual:100,modal:20}]}],
 expenses:[
  {tanggal:'2026-12-10',jumlah:100,status:'approved',kategori:'Operasional',akunKas:'tunai'},
  {tanggal:'2026-12-10',jumlah:60,status:'approved',kategori:'Hutang Usaha',akunKas:'bank'},
  {tanggal:'2026-12-10',jumlah:200,status:'approved',tipeArusKas:'gaji_payroll',akunKas:'tunai'},
  {tanggal:'2026-12-10',jumlah:50,status:'approved',tipeArusKas:'thr_payroll',akunKas:'tunai'},
  {tanggal:'2026-12-10',jumlah:300,status:'approved',akunDebit:'1-2100',akunKas:'bank'}
 ],
 purchases:[{tanggal:'2026-12-10',totalHarga:1110,totalPPN:110,metodePembayaran:'tunai',statusPelunasan:'lunas',items:[{qty:1,hargaBeli:1110,isPPN:true}]}],
 payroll:[{tanggalBayar:'2026-12-10',bulan:'2026-12',grossPayroll:200,netPay:200}],
 otherIncome:[{tanggal:'2026-12-10',jumlah:500}],cashIncome:[
  {tanggal:'2026-12-10',jumlah:30,jenisArusKas:'retur_supplier'},
  {tanggal:'2026-12-10',jumlah:40,jenisArusKas:'pendapatan_lain'},
  {tanggal:'2026-12-10',jumlah:100,status:'pending',jenisArusKas:'pendapatan_lain'}
 ],startDate:'2026-12-01',endDate:'2026-12-31'
});
assert.equal(classified.sales.revenueGross,1110);
assert.equal(classified.sales.hpp,500);
assert.equal(classified.sales.outputTax,110);
assert.equal(classified.expenses.operating,100);
assert.equal(classified.expenses.debtPayments,60);
assert.equal(classified.expenses.assetPurchases,300);
assert.equal(classified.purchases.cash,1110);
assert.equal(classified.purchases.paid,1110);
assert.equal(classified.purchases.unpaid,0);
assert.equal(classified.netProfit,720);
assert.equal(classified.cashIncome,70);
assert.equal(classified.cashIncomeForProfit,40);
assert.equal(classified.cashFlow,-140);
const historical=engine.calculate({
 opening:{cash:1000,qris:200,bank:5000,effectiveDate:'2026-12-01'},
 income:[{tanggal:'2026-12-04',jumlah:100,metodeBayar:'tunai'},{tanggal:'2026-12-06',jumlah:999,metodeBayar:'tunai'}],
 expenses:[{tanggal:'2026-12-05',jumlah:50,status:'approved',akunKas:'tunai'}],
 transfers:[{tanggal:'2026-12-05',nominal:75,dariId:'cash',keId:'bank'}],
 endDate:'2026-12-05',sourcesComplete:true
});
assert.deepEqual(historical.balances,{cash:975,qris:200,bank:5075});
assert.equal(historical.asOf,'2026-12-05');

const openingValid = engine.createOpeningBook({
 effectiveDate:'2027-01-01',cash:1000,qris:250,
 bankAccounts:[{id:'bca-01',amount:4000,coaCode:'1-1210',nama:'BCA'},{id:'mandiri-02',amount:1500,coaCode:'1-1220',nama:'Mandiri'}],
 coaBalances:{
  '1-1100':{debit:1000,credit:0},
  '1-1200':{debit:250,credit:0},
  '1-1210':{debit:4000,credit:0},
  '1-1220':{debit:1500,credit:0},
  '1-1400':{debit:2000,credit:0},
  '2-1100':{debit:0,credit:1750},
  '3-1000':{debit:0,credit:7000}
 }
});
assert.equal(openingValid.valid,true);
assert.equal(engine.createOpeningBook({effectiveDate:'2026-99-99',cash:0,qris:0,bankAccounts:[],coaBalances:{'1-1100':{debit:0},'1-1200':{debit:0}}}).valid,false);
assert.equal(engine.createOpeningBook({effectiveDate:'2026-12-31',cash:0,qris:0,bankAccounts:[],coaBalances:{'1-1100':{debit:0},'1-1200':{debit:0}}}).valid,false);
assert.equal(engine.createOpeningBook({effectiveDate:'2027-01-01',qris:0,bankAccounts:[],coaBalances:{'1-1100':{debit:0},'1-1200':{debit:0}}}).valid,false);

assert.equal(openingValid.record.rekeningBank['bca-01'],4000);
assert.equal(openingValid.record.rekeningBankCoa['bca-01'],'1-1210');
assert.equal(openingValid.record.tanggalEfektif,'2027-01-01');
assert.equal(engine.createOpeningBook({
 effectiveDate:'2027-01-01',cash:1000,qris:250,
 bankAccounts:[{id:'bca-01',amount:4000,coaCode:'1-1210'},{id:'bca-01',amount:1,coaCode:'1-1220'}],
 coaBalances:{'1-1100':{debit:1000},'1-1200':{debit:250},'1-1210':{debit:4000},'1-1220':{debit:1},'3-1000':{credit:5251}}
}).valid,false);
assert.equal(engine.createOpeningBook({
 effectiveDate:'2027-01-01',cash:0.4,qris:0,bankAccounts:[],
 coaBalances:{'1-1100':{debit:0.4},'1-1200':{debit:0},'2-1100':{credit:0.3}}
}).valid,false);
assert.equal(engine.createOpeningBook({
 effectiveDate:'2027-01-01',cash:999,qris:250,
 bankAccounts:[{id:'bca-01',amount:4000,coaCode:'1-1210'}],
 coaBalances:{'1-1100':{debit:1000},'1-1200':{debit:250},'1-1210':{debit:4000},'3-1000':{credit:5250}}
}).valid,false);
const accountLedger=engine.calculateLedgerBalances({
 opening:openingValid.record,
 accounts:[{id:'bca-01',tipe:'bank'},{id:'mandiri-02',tipe:'bank'}],
 income:[{tanggal:'2027-01-02',jumlah:500,akunTujuanId:'bca-01'}],
 expenses:[{tanggal:'2027-01-03',jumlah:200,status:'approved',akunSumberId:'mandiri-02'}],
 transfers:[{tanggal:'2027-01-04',nominal:300,dariId:'bca-01',keId:'qris'}],
 endDate:'2027-01-04',sourcesComplete:true
});
assert.equal(accountLedger.verified,true);
assert.deepEqual(accountLedger.balances,{cash:1000,qris:550,'bca-01':4200,'mandiri-02':1300});
assert.equal(accountLedger.total,7050);

const singleBank = engine.calculateLedgerBalances({
 opening:openingValid.record,accounts:[{id:'bca-01',tipe:'bank',aktif:true},{id:'mandiri-02',tipe:'bank',aktif:false}],
 income:[{tanggal:'2027-01-02',jumlah:100,metodeBayar:'transfer'}],
 endDate:'2027-01-02',sourcesComplete:true
});
assert.equal(singleBank.verified,true);
assert.equal(singleBank.balances['bca-01'],4100);
const ambiguousBank = engine.calculateLedgerBalances({
 opening:openingValid.record,accounts:[{id:'bca-01',tipe:'bank',aktif:true},{id:'mandiri-02',tipe:'bank',aktif:true}],
 income:[{tanggal:'2027-01-02',jumlah:100,metodeBayar:'transfer'}],
 endDate:'2027-01-02',sourcesComplete:true
});
assert.equal(ambiguousBank.verified,false);
assert.match(ambiguousBank.warnings.join(' '),/tidak dapat dipetakan/);
const beforeOpening = engine.calculateLedgerBalances({
 opening:openingValid.record,endDate:'2026-11-30',sourcesComplete:true
});
assert.equal(beforeOpening.verified,false);

const afterCutoff=engine.calculateLedgerBalances({
 opening:openingValid.record,
 income:[{tanggal:'2027-01-05',jumlah:999,akunTujuanId:'bca-01'}],
 endDate:'2027-01-04',sourcesComplete:true
});
assert.equal(afterCutoff.balances['bca-01'],4000);


const rejectedPayment = engine.normalizePurchase({
 tanggal:'2026-12-12',totalHarga:1000,metodePembayaran:'kredit',
 statusPelunasan:'ditolak'
});
assert.equal(rejectedPayment.paidAmount,0);
assert.equal(rejectedPayment.unpaidAmount,1000);
const rejectedWithRecordedPayment = engine.normalizePurchase({
 tanggal:'2026-12-12',totalHarga:1000,metodePembayaran:'transfer',
 statusPelunasan:'ditolak',jumlahDibayar:250
});
assert.equal(rejectedWithRecordedPayment.paidAmount,250);
assert.equal(rejectedWithRecordedPayment.unpaidAmount,750);
const actionCostMissing = engine.normalizeSale({
 tanggal:'2026-12-12',tipe:'resep_klinik',totalAkhir:500,totalTindakan:500,
 items:[],tindakanItems:[]
});
assert.equal(actionCostMissing.actionCostKnown,false);
assert.match(actionCostMissing.warnings.join(' '),/Modal tindakan belum dapat diverifikasi/);
const payrollPaidNextMonth = engine.normalizePayroll({
 bulan:'2026-12',tanggalBayar:'2027-01-02',grossPayroll:1200,netPay:1000
});
assert.equal(payrollPaidNextMonth.period,'2026-12');
const payrollPeriodSummary = engine.summarizeFinancial({
 sales:[],expenses:[],purchases:[],
 payroll:[{bulan:'2026-12',tanggalBayar:'2027-01-02',grossPayroll:1200,netPay:1000}],
 startDate:'2026-12-01',endDate:'2026-12-31'
});
assert.equal(payrollPeriodSummary.payroll.expense,1200);
assert.equal(payrollPeriodSummary.netProfit,-1200);
const transferCashToBank = engine.normalizeTransfer({
 tanggal:'2026-12-15',nominal:750,dariId:'cash',keId:'bca-01',
 dariNama:'Kas Tunai',keNama:'BCA'
}, {'bca-01':'1-1210'});
assert.equal(transferCashToBank.fromCode,'1-1100');
assert.equal(transferCashToBank.toCode,'1-1210');
assert.equal(transferCashToBank.amount,750);
const transferBankToBank = engine.normalizeTransfer({
 tanggal:'2026-12-15',nominal:750,dariId:'bca-01',keId:'mandiri-02',
 dariNama:'BCA',keNama:'Mandiri'
}, {'bca-01':'1-1210','mandiri-02':'1-1220'});
assert.equal(transferBankToBank.fromCode,'1-1210');
assert.equal(transferBankToBank.toCode,'1-1220');
assert.equal(transferBankToBank.fromAccountId,'bca-01');
assert.equal(transferBankToBank.toAccountId,'mandiri-02');
assert.equal(transferBankToBank.fromAccountType,'bank');
assert.equal(engine.normalizeTransfer({tanggal:'2026-12-15',nominal:750,dariId:'bca-01',keId:'qris',dariNama:'BCA',keNama:'QRIS'}).fromCode,null);
assert.equal(engine.normalizeTransfer({tanggal:'2026-12-15',nominal:750,dariId:'1-1210',keId:'qris',dariNama:'BCA',keNama:'QRIS'}).fromCode,'1-1210');
assert.equal(engine.paymentCoaCode({metodeBayar:'qris'},{}),'1-1200');
assert.equal(engine.paymentCoaCode({metodeBayar:'transfer',rekeningId:'bca-01'},{'bca-01':'1-1210'},'incoming'),'1-1210');
assert.equal(engine.paymentCoaCode({metodeBayar:'transfer',rekeningKodeAkun:'1-1220'},{},'incoming'),'1-1220');
assert.equal(engine.paymentCoaCode({metodeBayar:'transfer'},{},'incoming'),null);



const exactAccountMapping = engine.calculateLedgerBalances({
 opening:openingValid.record,
 accounts:[
  {id:'bca-01',nama:'Bank BCA',tipe:'bank',aktif:true},
  {id:'mandiri-02',nama:'Bank Mandiri',tipe:'bank',aktif:true},
  {id:'qris-aulia',nama:'QRIS Aulia',tipe:'qris',aktif:true}
 ],
 income:[
  {id:'return-cash',tanggal:'2027-01-02',jumlah:100,akunTujuanId:'cash'},
  {id:'qris-income',tanggal:'2027-01-02',jumlah:200,akunTujuanId:'qris-aulia'},
  {id:'bca-income',tanggal:'2027-01-02',jumlah:300,sumberKas:'Bank BCA'}
 ],
 expenses:[{tanggal:'2027-01-03',jumlah:50,status:'approved',sumberKas:'Bank Mandiri'}],
 endDate:'2027-01-03',sourcesComplete:true
});
assert.equal(exactAccountMapping.verified,true);
assert.equal(exactAccountMapping.balances.cash,1100);
assert.equal(exactAccountMapping.balances.qris,450);
assert.equal(exactAccountMapping.balances['bca-01'],4300);
assert.equal(exactAccountMapping.balances['mandiri-02'],1450);

const purchasePayments = engine.reconcilePurchasePayments([
 {id:'inv-full',tanggal:'2026-12-01',totalHarga:1000,metodePembayaran:'kredit',statusPelunasan:'lunas'},
 {id:'inv-partial',tanggal:'2026-12-02',totalHarga:1000,metodePembayaran:'tunai',statusPelunasan:'lunas'},
 {id:'inv-cash',tanggal:'2026-12-03',totalHarga:500,metodePembayaran:'tunai',statusPelunasan:'lunas'}
],[
 {referenceId:'inv-full',jumlah:600,status:'approved'},
 {referenceId:'inv-full',jumlah:400,status:'approved'},
 {referenceId:'inv-partial',jumlah:300,status:'approved'},
 {referenceId:'inv-partial',jumlah:500,status:'pending'}
]);
assert.equal(purchasePayments[0].linkedPaymentAmount,1000);
assert.equal(purchasePayments[0].unlinkedPaidAmount,0);
assert.equal(purchasePayments[1].linkedPaymentAmount,300);
assert.equal(purchasePayments[1].unlinkedPaidAmount,700);
assert.equal(purchasePayments[2].unlinkedPaidAmount,500);


const linkedDebtCashFlow = engine.summarizeFinancial({
 sales:[],expenses:[{tanggal:'2026-12-15',jumlah:1000,status:'approved',kategori:'Hutang Usaha',referenceId:'inv-debt'}],
 purchases:[{id:'inv-debt',tanggal:'2026-12-01',totalHarga:1000,totalPPN:0,metodePembayaran:'kredit',statusPelunasan:'lunas'}],
 payroll:[],otherIncome:[],cashIncome:[],startDate:'2026-12-01',endDate:'2026-12-31'
});
assert.equal(linkedDebtCashFlow.purchases.paid,1000);
assert.equal(linkedDebtCashFlow.expenses.debtPayments,1000);
assert.equal(linkedDebtCashFlow.cashOutflow,1000);
assert.equal(linkedDebtCashFlow.cashFlow,-1000);


const returnReceiptDedupe = engine.summarizeFinancial({
 sales:[],expenses:[],purchases:[],payroll:[],
 otherIncome:[{id:'income-record-1',tanggal:'2026-12-20',jumlah:100}],
 cashIncome:[
  {tanggal:'2026-12-20',jumlah:100,referenceId:'income-record-1',jenisArusKas:'pendapatan_lain'},
  {tanggal:'2026-12-20',jumlah:50,referenceId:'retur-123',jenisArusKas:'retur_supplier'},
  {tanggal:'2026-12-20',jumlah:50,referenceId:'retur-123',jenisArusKas:'retur_supplier'}
 ],
 startDate:'2026-12-01',endDate:'2026-12-31'
});
assert.equal(returnReceiptDedupe.otherIncome,100);
assert.equal(returnReceiptDedupe.cashIncome,50);
assert.equal(returnReceiptDedupe.cashIncomeForProfit,0);
assert.equal(returnReceiptDedupe.cashInflow,150);

console.log('finance engine: all synthetic assertions passed');

