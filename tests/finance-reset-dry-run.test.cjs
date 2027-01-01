'use strict';
const assert = require('node:assert/strict');
const dryRun = require('../js/keuangan/financeResetDryRun.js');
const result = dryRun.classify({
  pembelian: [
    {id:'p-open', metodePembayaran:'kredit', statusPelunasan:'belum_lunas', totalHarga:1000},
    {id:'p-paid', metodePembayaran:'kredit', statusPelunasan:'lunas', totalHarga:500},
    {id:'p-paid-clean', metodePembayaran:'kredit', statusPelunasan:'lunas', totalHarga:450},
    {id:'p-partial', metodePembayaran:'kredit', statusPelunasan:'sebagian', totalHarga:700},
    {id:'p-rejected', metodePembayaran:'kredit', statusPelunasan:'ditolak', totalHarga:800},
    {id:'p-cash', metodePembayaran:'tunai', statusPelunasan:'lunas', totalHarga:300},
    {id:'p-unknown', totalHarga:200},
    {id:'p-return', metodePembayaran:'kredit', statusPelunasan:'lunas', totalHarga:400, sumber:'retur_tukar_barang', returId:'r1'}
  ],
  kasKeluar: [
    {id:'ko-paid', referenceId:'p-paid', status:'approved', jumlah:500},
    {id:'ko-paid-pending', referenceId:'p-paid', status:'pending', jumlah:10},
    {id:'ko-paid-clean', referenceId:'p-paid-clean', status:'approved', jumlah:450},
    {id:'ko-open', referenceId:'p-open', status:'approved', jumlah:100},
    {id:'ko-unlinked', status:'approved', jumlah:50}
  ],
  kasMasuk: [{id:'ki-return', referenceId:'r1', status:'approved', jumlah:20}],
  retur: [
    {id:'r1', status:'dikonfirmasi', fakturHutangId:'p-return'},
    {id:'r2', status:'menunggu_konfirmasi'}
  ]
});
const byId = (c,id) => result.decisions[c].find(x => x.id === id);
assert.equal(result.readOnly, true);
assert.equal(byId('pembelian','p-open').category, 'KEEP');
assert.equal(byId('pembelian','p-partial').category, 'KEEP');
assert.equal(byId('pembelian','p-rejected').category, 'REVIEW');
// A pending payment alongside an approved full payment is ambiguous and must be reviewed.
assert.equal(byId('pembelian','p-paid').category, 'REVIEW');
assert.equal(byId('kasKeluar','ko-paid').category, 'REVIEW');
assert.equal(byId('kasKeluar','ko-paid-pending').category, 'REVIEW');
// A clean, fully matched approved payment is an archive candidate.
assert.equal(byId('pembelian','p-paid-clean').category, 'ARCHIVE');
assert.equal(byId('kasKeluar','ko-paid-clean').category, 'ARCHIVE');
assert.equal(byId('pembelian','p-cash').category, 'ARCHIVE');
assert.equal(byId('pembelian','p-unknown').category, 'REVIEW');
assert.equal(byId('pembelian','p-return').category, 'REVIEW');
assert.equal(byId('kasKeluar','ko-open').category, 'KEEP');
assert.equal(byId('kasKeluar','ko-unlinked').category, 'ARCHIVE');
assert.equal(byId('kasMasuk','ki-return').category, 'KEEP');
assert.equal(byId('retur','r1').category, 'KEEP');
assert.equal(byId('retur','r2').category, 'REVIEW');
console.log('finance reset dry-run classifier: all synthetic assertions passed');
