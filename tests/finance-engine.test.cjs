const assert = require('node:assert/strict');
require('../js/keuangan/mesinKeuangan.js');
const engine = globalThis.MesinKeuangan;

const result = engine.calculate({
  opening: { cash: 1000, qris: 200, bank: 5000 },
  income: [
    { tanggal: '2026-12-01', totalAkhir: 300, metodeBayar: 'tunai' },
    { tanggal: '2026-12-02', jumlah: '400', metodePembayaran: 'qris' },
    { tanggal: '2026-12-03', jumlah: 800, sumberDana: 'transfer' },
    { tanggal: '2026-12-04', jumlah: 999, metodeBayar: 'cash' }
  ],
  expenses: [
    { tanggal: '2026-12-02', jumlah: 100, status: 'approved', akunDebit: 'cash' },
    { tanggal: '2026-12-03', jumlah: 700, status: 'approved', akunDebit: 'bank' },
    { tanggal: '2026-12-03', jumlah: 300, status: 'pending', akunDebit: 'cash' }
  ],
  transfers: [
    { tanggal: '2026-12-03', nominal: 500, dariId: 'cash', keId: 'bank' }
  ],
  startDate: '2026-12-01',
  endDate: '2026-12-03',
  sourcesComplete: true
});
assert.deepEqual(result.balances, { cash: 700, qris: 600, bank: 5600 });
assert.equal(result.total, 6900);
assert.equal(result.verified, true);
assert.equal(result.movementRows, 6);

const unknown = engine.calculate({ sourcesComplete: false, reason: 'missing sources' });
assert.equal(unknown.verified, false);
assert.equal(unknown.total, null);
assert.deepEqual(unknown.balances, { cash: null, qris: null, bank: null });

const opening = engine.openingFromActualSaldoAwal({ kasUtama: 250000, rekeningBank: 750000 });
assert.deepEqual(opening, { cash: 250000, bank: 750000, qris: null });
assert.equal(engine.paymentAccount('QRIS'), 'qris');
assert.equal(engine.paymentAccount('not-mapped'), null);
console.log('finance engine: 4 checks passed');
