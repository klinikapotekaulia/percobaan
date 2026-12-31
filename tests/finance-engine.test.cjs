const assert = require('node:assert/strict');
require('../js/keuangan/mesinKeuangan.js');
const engine = globalThis.MesinKeuangan;
const result = engine.calculate({
 opening:{cash:1000,qris:200,bank:5000,effectiveDate:'2026-12-01'},
 income:[
 {tanggal:'2026-12-01',totalAkhir:300,metodeBayar:'tunai'},
 {tanggal:'2026-12-02',jumlah:'400',metodePembayaran:'qris'},
 {tanggal:'2026-12-03',jumlah:800,sumberDana:'transfer'},
 {tanggal:'2026-12-04',jumlah:999,metodeBayar:'cash'}],
 expenses:[
 {tanggal:'2026-12-02',jumlah:100,status:'approved',akunDebit:'cash'},
 {tanggal:'2026-12-03',jumlah:700,status:'approved',akunDebit:'bank'},
 {tanggal:'2026-12-03',jumlah:300,status:'pending',akunDebit:'cash'}],
 transfers:[{tanggal:'2026-12-03',nominal:500,dariId:'cash',keId:'bank'}],
 startDate:'2026-12-01',endDate:'2026-12-03',sourcesComplete:true
});
assert.deepEqual(result.balances,{cash:700,qris:600,bank:5600});
assert.equal(result.total,6900);
assert.equal(result.verified,true);
assert.equal(result.movementRows,6);
const oldSale=engine.normalizeSale({tanggal:'2026-12-01',tipe:'resep_apotek',totalAkhir:222,items:[{jumlah:2,hargaJual:111,hargaBeli:55,isPPN:false}],tindakanItems:[]});
assert.equal(oldSale.revenueGross,222);
assert.equal(oldSale.hpp,110);
assert.equal(oldSale.outputTax,0);
assert.equal(oldSale.unit,'apotek');
const newSale=engine.normalizeSale({tanggal:'2026-12-01',tipe:'resep_klinik',totalAkhir:1110,totalPPN:110,items:[{qty:1,hargaJual:1110,hargaBeli:555,isPPN:true}],tindakanItems:[{hargaJual:400,modal:100}]});
assert.equal(newSale.revenueNet,1000);
assert.equal(newSale.outputTax,110);
assert.equal(newSale.hpp,500);
assert.equal(newSale.actionCost,100);
assert.equal(newSale.unit,'klinik');
const purchaseNew=engine.normalizePurchase({tanggal:'2026-12-02',totalHarga:1110,totalPPN:110,metodePembayaran:'tunai',statusPelunasan:'lunas',items:[{qty:1,hargaBeli:1110,isPPN:true}]});
assert.equal(purchaseNew.inputTax,110);
assert.equal(purchaseNew.taxableNet,1000);
assert.equal(purchaseNew.paidFromCash,true);
const purchaseOld=engine.normalizePurchase({tanggal:'2020-03-02',totalHarga:222,metodePembayaran:'kredit',items:[{jumlah:2,hargaBeli:111,isPPN:true}]});
assert.equal(purchaseOld.inputTax,22);
assert.equal(purchaseOld.paidFromCash,false);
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
console.log('finance engine: all synthetic assertions passed');

