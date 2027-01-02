const fs = require('node:fs');
const {
  initializeTestEnvironment,
  assertFails,
  assertSucceeds
} = require('@firebase/rules-unit-testing');
const {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  deleteDoc,
  Timestamp
} = require('firebase/firestore');

async function expectPermissionDenied(operationFactory, label) {
  try {
    await operationFactory();
    throw new Error(label + ' unexpectedly succeeded');
  } catch (error) {
    if (error && error.message === label + ' unexpectedly succeeded') throw error;
    if (!error || !(String(error.code || '').endsWith('permission-denied') || String(error).includes('PERMISSION_DENIED'))) throw error;
  }
}

async function main() {
  const env = await initializeTestEnvironment({
    projectId: 'demo-apotek-aulia-rules',
    firestore: { rules: fs.readFileSync('firestore.rules', 'utf8') }
  });
  try {
    const now = Timestamp.fromDate(new Date('2026-01-01T00:00:00Z'));
    await env.withSecurityRulesDisabled(async function(ctx) {
      const db = ctx.firestore();
      await setDoc(doc(db, 'users/admin'), {
        nama: 'Admin Sintetis', email: 'admin@example.invalid', role: 'admin',
        status: 'aktif', tema: 'default', createdAt: now
      });
      await setDoc(doc(db, 'users/alice'), {
        nama: 'Pengguna Sintetis', email: 'alice@example.invalid', role: 'apotek',
        status: 'aktif', tema: 'default', createdAt: now
      });
      await setDoc(doc(db, 'users/inactive'), {
        nama: 'Nonaktif Sintetis', email: 'inactive@example.invalid', role: 'apotek',
        status: 'nonaktif', tema: 'default', createdAt: now
      });
      await setDoc(doc(db, 'users/finance'), {
        nama: 'Keuangan Sintetis', email: 'finance@example.invalid', role: 'keuangan',
        status: 'aktif', tema: 'default', createdAt: now
      });
      await setDoc(doc(db, 'users/psa'), {
        nama: 'Pemilik Sintetis', email: 'psa@example.invalid', role: 'psa',
        status: 'aktif', tema: 'default', createdAt: now
      });
      await setDoc(doc(db, 'users/clinic'), {
        nama: 'Klinik Sintetis', email: 'clinic@example.invalid', role: 'klinik',
        status: 'aktif', tema: 'default', createdAt: now
      });
      await setDoc(doc(db, 'users/doctor'), {
        nama: 'Dokter Sintetis', email: 'doctor@example.invalid', role: 'dokter',
        status: 'aktif', tema: 'default', createdAt: now
      });
      await setDoc(doc(db, 'users/developer'), {
        nama: 'Developer Sintetis', email: 'developer@example.invalid', role: 'developer',
        status: 'aktif', tema: 'default', createdAt: now
      });
      await setDoc(doc(db, 'saldoAwal/saldo-legacy'), { kasUtama: 100, rekeningBank: 200 });
      await setDoc(doc(db, 'rekeningSaldo/rekening-demo'), { nama: 'Rekening Sintetis', tipe: 'bank', saldoAwal: 1000, aktif: true });
      await setDoc(doc(db, 'mutasiSaldo/mutasi-demo'), { tipe: 'transfer_internal', dariId: 'kas', keId: 'rekening-demo', nominal: 25, tanggal: '2026-01-01' });
      await setDoc(doc(db, 'pasien/pasien-demo'), { label: 'Pasien Sintetis' });
      await setDoc(doc(db, 'rekamMedis/rekam-demo'), { label: 'Rekam Sintetis' });
      await setDoc(doc(db, 'obat/obat-demo'), { namaObat: 'Obat Sintetis', stok: 1 });
      await setDoc(doc(db, 'transaksi/transaksi-demo'), { label: 'Transaksi sintetis' });
      await setDoc(doc(db, 'pembelian/pembelian-demo'), { label: 'Pembelian sintetis' });
      await setDoc(doc(db, 'kasKeluar/kas-demo'), { label: 'Kas sintetis' });
      await setDoc(doc(db, 'payrollHistory/payroll-demo'), { label: 'Payroll sintetis' });
      await setDoc(doc(db, 'jurnalManual/jurnal-demo'), { tanggal: '2026-01-01', keterangan: 'Jurnal sintetis' });
      await setDoc(doc(db, 'kasMasuk/kasmasuk-demo'), { tanggal: '2026-01-01', jumlah: 100, status: 'approved' });
      await setDoc(doc(db, 'mutasiRekening/mutasi-rekening-demo'), { tanggal: '2026-01-01', nominal: 100 });
      await setDoc(doc(db, 'auditLog/audit-demo'), { label: 'Audit sintetis' });
      await setDoc(doc(db, 'groupChat/chat-demo'), { label: 'Chat sintetis', senderId: 'alice' });
      await setDoc(doc(db, 'pengaturanGaji/settings-demo'), { label: 'Pengaturan sintetis' });
    });

    const unauth = env.unauthenticatedContext().firestore();
    await assertFails(getDoc(doc(unauth, 'users/admin')));
    await assertFails(getDocs(collection(unauth, 'users')));

    const alice = env.authenticatedContext('alice').firestore();
    await assertSucceeds(getDoc(doc(alice, 'users/alice')));
    await assertFails(getDoc(doc(alice, 'users/admin')));
    await assertFails(getDocs(getDocsQuery(alice)));
    await assertFails(getDoc(doc(alice, 'rekeningSaldo/rekening-demo')));
    await assertFails(getDoc(doc(alice, 'mutasiSaldo/mutasi-demo')));
    await assertFails(setDoc(doc(alice, 'users/alice-new'), {
      nama: 'Escalation', email: 'alice@example.invalid', role: 'keuangan',
      status: 'aktif', tema: 'default', createdAt: now
    }));
    await assertFails(setDoc(doc(alice, 'users/alice'), {
      nama: 'Pengguna Sintetis', email: 'alice@example.invalid', role: 'keuangan',
      status: 'aktif', tema: 'default', createdAt: now
    }));
    await assertFails(updateDoc(doc(alice, 'users/alice'), { role: 'keuangan' }));
    await assertSucceeds(updateDoc(doc(alice, 'users/alice'), { lastActive: serverTimestamp() }));
    await assertFails(getDoc(doc(env.authenticatedContext('inactive').firestore(), 'transaksi/demo')));
    await assertFails(getDoc(doc(env.authenticatedContext('inactive').firestore(), 'rekeningSaldo/rekening-demo')));
    await assertFails(getDoc(doc(env.authenticatedContext('missing-profile').firestore(), 'transaksi/demo')));
    await assertFails(getDoc(doc(env.authenticatedContext('missing-profile').firestore(), 'obat/obat-demo')));
    await assertSucceeds(getDoc(doc(alice, 'obat/obat-demo')));

    const finance = env.authenticatedContext('finance').firestore();
    const openingRecord = {
      schemaVersion: 2, jenis: 'pembukaan_buku', status: 'posted',
      tanggalEfektif: '2026-01-01', kas: 100, qris: 50,
      rekeningBank: { 'rekening-demo': 200 },
      rekeningBankCoa: { 'rekening-demo': '1-1210' },
      rekeningBankNama: { 'rekening-demo': 'Rekening Sintetis' },
      coaBalances: { '1-1100': { debit: 100, credit: 0 }, '1-1200': { debit: 50, credit: 0 }, '1-1210': { debit: 200, credit: 0 }, '3-1000': { debit: 0, credit: 350 } },
      totalDebit: 350, totalKredit: 350, createdAt: now, createdBy: 'finance'
    };
    await assertSucceeds(getDoc(doc(finance, 'saldoAwal/saldo-legacy')));
    await assertSucceeds(setDoc(doc(finance, 'saldoAwal/pembukaan-buku-v2'), openingRecord));
    await assertFails(updateDoc(doc(finance, 'saldoAwal/pembukaan-buku-v2'), { kas: 999 }));
    await assertFails(deleteDoc(doc(finance, 'saldoAwal/pembukaan-buku-v2')));
    await expectPermissionDenied(() => setDoc(doc(finance, 'saldoAwal/pembukaan-duplikat'), openingRecord), 'duplicate opening book');
    await assertFails(setDoc(doc(finance, 'saldoAwal/pembukaan-invalid-date'), {
      ...openingRecord, tanggalEfektif: '2026-99-99'
    }));
    await assertFails(setDoc(doc(finance, 'saldoAwal/pembukaan-invalid-coa'), {
      ...openingRecord, coaBalances: { ...openingRecord.coaBalances, '9-9999': { debit: 1, credit: 0 } }
    }));
    await assertFails(setDoc(doc(finance, 'saldoAwal/pembukaan-bank-coa-mismatch'), {
      ...openingRecord, rekeningBankCoa: { 'rekening-demo': '1-1300' }
    }));
    await assertFails(setDoc(doc(finance, 'saldoAwal/pembukaan-bank-key-mismatch'), {
      ...openingRecord, rekeningBankNama: { 'rekening-lain': 'Rekening Sintetis' }
    }));

    const snapshotRecord = {
      tanggal: '2026-01-02', totalItem: 1, totalQty: 5,
      totalNilaiPersediaan: 500, metodePenilaian: 'Moving Average Perpetual',
      sumber: 'Snapshot manual dari master obat oleh Keuangan/PSA',
      items: [{ obatId: 'obat-demo', stok: 5, hpp: 100, nilaiPersediaan: 500 }],
      createdAt: now, createdByUid: 'finance', createdByNama: 'Keuangan Sintetis'
    };
    await assertSucceeds(setDoc(doc(finance, 'persediaanSnapshot/2026-01-02'), snapshotRecord));
    await assertFails(updateDoc(doc(finance, 'persediaanSnapshot/2026-01-02'), { totalNilaiPersediaan: 1 }));
    await assertFails(deleteDoc(doc(finance, 'persediaanSnapshot/2026-01-02')));
    await assertFails(setDoc(doc(finance, 'persediaanSnapshot/2026-01-03'), {
      ...snapshotRecord, tanggal: '2026-01-03', createdByUid: 'alice'
    }));
    await assertFails(setDoc(doc(finance, 'persediaanSnapshot/not-a-date'), {
      ...snapshotRecord, tanggal: '2026-99-99'
    }));
    await assertFails(setDoc(doc(finance, 'persediaanSnapshot/2026-01-02'), snapshotRecord));

    await assertSucceeds(getDoc(doc(finance, 'rekeningSaldo/rekening-demo')));
    await assertSucceeds(getDoc(doc(finance, 'mutasiSaldo/mutasi-demo')));
    await assertSucceeds(getDoc(doc(finance, 'jurnalManual/jurnal-demo')));
    await assertSucceeds(getDoc(doc(finance, 'kasMasuk/kasmasuk-demo')));
    await assertSucceeds(setDoc(doc(finance, 'kasMasuk/kasmasuk-finance'), { tanggal: '2026-01-02', jumlah: 100, status: 'approved' }));
    await assertFails(updateDoc(doc(finance, 'kasMasuk/kasmasuk-demo'), { jumlah: 200 }));
    await assertFails(deleteDoc(doc(finance, 'kasMasuk/kasmasuk-demo')));
    await assertSucceeds(setDoc(doc(finance, 'jurnalManual/jurnal-finance'), { tanggal: '2026-01-02', keterangan: 'Jurnal keuangan' }));
    const mutationRecord = {
      tipe: 'transfer_internal', dariId: 'kas', dariNama: 'Kas', keId: 'rekening-demo',
      keNama: 'Rekening Sintetis', nominal: 10, tanggal: '2026-01-02',
      keterangan: 'Transfer sintetis', dibuatOlehUid: 'finance',
      dibuatOlehNama: 'Keuangan Sintetis', dibuatPada: now
    };
    await assertSucceeds(setDoc(doc(finance, 'mutasiSaldo/mutasi-created'), mutationRecord));
    await assertFails(setDoc(doc(finance, 'mutasiSaldo/mutasi-metadata-missing'), {
      tipe: 'transfer_internal', dariId: 'kas', keId: 'rekening-demo', nominal: 10, tanggal: '2026-01-02'
    }));
    await assertFails(setDoc(doc(finance, 'mutasiSaldo/mutasi-spoofed'), {
      ...mutationRecord, dibuatOlehUid: 'alice'
    }));
    await assertFails(updateDoc(doc(finance, 'mutasiSaldo/mutasi-demo'), { nominal: 50 }));
    await assertSucceeds(setDoc(doc(finance, 'rekeningSaldo/rekening-new'), { nama: 'Bank Sintetis', tipe: 'bank', saldoAwal: 0, aktif: true }));
    await assertFails(updateDoc(doc(finance, 'rekeningSaldo/rekening-demo'), { saldoAwal: 9999 }));
    await assertFails(setDoc(doc(finance, 'rekeningSaldo/rekening-invalid'), { nama: 'Tidak valid', tipe: 'bank', saldoAwal: 'seribu', aktif: true }));

    const psa = env.authenticatedContext('psa').firestore();
    await assertSucceeds(getDoc(doc(psa, 'saldoAwal/saldo-legacy')));
    await assertSucceeds(getDoc(doc(psa, 'saldoAwal/pembukaan-buku-v2')));
    await expectPermissionDenied(() => setDoc(doc(psa, 'saldoAwal/pembukaan-psa'), openingRecord), 'PSA opening book create');
    await assertSucceeds(getDoc(doc(psa, 'rekeningSaldo/rekening-demo')));
    await assertSucceeds(getDoc(doc(psa, 'mutasiSaldo/mutasi-demo')));
    await assertSucceeds(getDoc(doc(psa, 'jurnalManual/jurnal-demo')));
    await assertSucceeds(getDoc(doc(psa, 'kasMasuk/kasmasuk-demo')));
    await assertFails(setDoc(doc(psa, 'kasMasuk/kasmasuk-psa'), { tanggal: '2026-01-02', jumlah: 100, status: 'approved' }));
    await assertFails(setDoc(doc(psa, 'jurnalManual/jurnal-psa'), { tanggal: '2026-01-02', keterangan: 'Tidak boleh menulis' }));
    await assertFails(setDoc(doc(psa, 'mutasiSaldo/mutasi-psa'), {
      tipe: 'transfer_internal', dariId: 'kas', keId: 'rekening-demo', nominal: 10, tanggal: '2026-01-02'
    }));

    const developer = env.authenticatedContext('developer').firestore();
    await assertFails(getDoc(doc(developer, 'rekeningSaldo/rekening-demo')));
    await assertFails(getDoc(doc(developer, 'transaksi/demo')));

    const clinic = env.authenticatedContext('clinic').firestore();
    await assertSucceeds(getDoc(doc(clinic, 'pasien/pasien-demo')));
    await assertSucceeds(getDoc(doc(clinic, 'rekamMedis/rekam-demo')));
    await assertFails(getDoc(doc(clinic, 'mutasiSaldo/mutasi-demo')));

    const admin = env.authenticatedContext('admin').firestore();
    await assertSucceeds(getDocs(getDocsQuery(admin)));
    await assertSucceeds(getDoc(doc(admin, 'rekeningSaldo/rekening-demo')));
    await assertSucceeds(getDoc(doc(admin, 'mutasiSaldo/mutasi-demo')));
    await assertSucceeds(setDoc(doc(admin, 'users/bob'), {
      nama: 'Bob Sintetis', email: 'bob@example.invalid', role: 'klinik',
      status: 'aktif', tema: 'default', createdAt: now, karyawanId: 'karyawan-bob'
    }));
    await assertSucceeds(setDoc(doc(finance, 'users/finance-created'), {
      nama: 'Staf Baru', email: 'staf@example.invalid', role: 'apotek',
      status: 'aktif', tema: 'default', createdAt: now, karyawanId: null
    }));
    await assertSucceeds(updateDoc(doc(finance, 'users/alice'), {
      nama: 'Pengguna Diperbarui', role: 'apotek', status: 'aktif', tema: 'default',
      karyawanId: 'karyawan-alice', updatedAt: now
    }));
    await assertFails(setDoc(doc(finance, 'users/finance-cannot-create-admin'), {
      nama: 'Tidak Boleh Admin', email: 'noadmin@example.invalid', role: 'admin',
      status: 'aktif', tema: 'default', createdAt: now
    }));
    await assertFails(setDoc(doc(finance, 'users/finance-cannot-create-psa'), {
      nama: 'Tidak Boleh PSA', email: 'nopsa@example.invalid', role: 'psa',
      status: 'aktif', tema: 'default', createdAt: now
    }));
    await assertFails(updateDoc(doc(finance, 'users/alice'), { role: 'psa' }));
    await assertSucceeds(updateDoc(doc(finance, 'users/psa'), { nama: 'Pemilik Diperbarui', role: 'psa', status: 'aktif', tema: 'default', createdAt: now }));
    await assertSucceeds(setDoc(doc(admin, 'users/psa-created'), {
      nama: 'Pemilik Baru', email: 'owner@example.invalid', role: 'psa',
      status: 'aktif', tema: 'default', createdAt: now
    }));
    await assertFails(setDoc(doc(admin, 'users/invalid'), {
      nama: 'Role Tidak Valid', email: 'bad@example.invalid', role: 'owner',
      status: 'aktif', tema: 'default', createdAt: now
    }));

    // Matrix of read permissions over sensitive and commonly used collections.
    // This table is intentionally synthetic and runs against the candidate rules.
    const readMatrix = {
      transaksi: { admin: true, finance: true, psa: true, alice: true, clinic: true, doctor: true, developer: false },
      pembelian: { admin: true, finance: true, psa: true, alice: true, clinic: false, doctor: false, developer: false },
      pasien: { admin: true, finance: true, psa: true, alice: true, clinic: true, doctor: true, developer: false },
      rekamMedis: { admin: true, finance: true, psa: true, alice: true, clinic: true, doctor: true, developer: false },
      kasKeluar: { admin: true, finance: true, psa: true, alice: true, clinic: false, doctor: false, developer: false },
      payrollHistory: { admin: true, finance: true, psa: true, alice: false, clinic: false, doctor: false, developer: false },
      rekeningSaldo: { admin: true, finance: true, psa: true, alice: false, clinic: false, doctor: false, developer: false },
      mutasiSaldo: { admin: true, finance: true, psa: true, alice: false, clinic: false, doctor: false, developer: false },
      auditLog: { admin: true, finance: true, psa: true, alice: false, clinic: false, doctor: false, developer: false },
      jurnalManual: { admin: true, finance: true, psa: true, alice: false, clinic: false, doctor: false, developer: false },
      kasMasuk: { admin: true, finance: true, psa: true, alice: false, clinic: false, doctor: false, developer: false },
      mutasiRekening: { admin: true, finance: true, psa: true, alice: false, clinic: false, doctor: false, developer: false },
      persediaanSnapshot: { admin: true, finance: true, psa: true, alice: false, clinic: false, doctor: false, developer: false },
      groupChat: { admin: true, finance: true, psa: true, alice: true, clinic: true, doctor: true, developer: false },
      pengaturanGaji: { admin: true, finance: true, psa: true, alice: false, clinic: false, doctor: false, developer: false }
    };
    const syntheticIds = {
      transaksi: 'transaksi-demo', pembelian: 'pembelian-demo', pasien: 'pasien-demo',
      rekamMedis: 'rekam-demo', kasKeluar: 'kas-demo', kasMasuk: 'kasmasuk-demo', payrollHistory: 'payroll-demo',
      rekeningSaldo: 'rekening-demo', mutasiSaldo: 'mutasi-demo', auditLog: 'audit-demo', persediaanSnapshot: '2026-01-02',
      groupChat: 'chat-demo', pengaturanGaji: 'settings-demo', jurnalManual: 'jurnal-demo', mutasiRekening: 'mutasi-rekening-demo'
    };
    for (const [collectionName, allowedByRole] of Object.entries(readMatrix)) {
      for (const [role, allowed] of Object.entries(allowedByRole)) {
        const db = env.authenticatedContext(role).firestore();
        const operation = getDoc(doc(db, `${collectionName}/${syntheticIds[collectionName]}`));
        try {
          if (allowed) await assertSucceeds(operation);
          else await assertFails(operation);
        } catch (error) {
          throw new Error(`read matrix failed: role=${role}, collection=${collectionName}, expected=${allowed ? 'allow' : 'deny'}; ${error.message}`);
        }
      }
    }

    // Representative create/update/delete paths and explicit escalation denies.
    await assertSucceeds(setDoc(doc(alice, 'transaksi/transaksi-created'), { label: 'create sintetis' }));
    await assertFails(updateDoc(doc(alice, 'transaksi/transaksi-demo'), { label: 'ubah terlarang' }));
    await assertSucceeds(updateDoc(doc(admin, 'transaksi/transaksi-demo'), { label: 'ubah admin sintetis' }));
    await assertSucceeds(setDoc(doc(clinic, 'pasien/pasien-created'), { label: 'pasien sintetis' }));
    await assertFails(setDoc(doc(clinic, 'kasKeluar/kas-clinic'), { jumlah: 100 }));
    await assertSucceeds(setDoc(doc(finance, 'payrollHistory/payroll-created'), { label: 'payroll sintetis' }));
    await assertFails(setDoc(doc(psa, 'rekeningSaldo/rekening-psa'), { nama: 'Dilarang', tipe: 'bank', saldoAwal: 1, aktif: true }));
    await assertFails(updateDoc(doc(finance, 'mutasiSaldo/mutasi-demo'), { nominal: 30 }));
    await assertFails(setDoc(doc(finance, 'mutasiRekening/mutasi-rekening-new'), { tanggal: '2026-01-02', nominal: 50 }));
    await assertFails(updateDoc(doc(psa, 'mutasiRekening/mutasi-rekening-demo'), { nominal: 200 }));
    await assertFails(deleteDoc(doc(admin, 'mutasiRekening/mutasi-rekening-demo')));
    await assertFails(updateDoc(doc(developer, 'users/developer'), { role: 'admin' }));
    await assertFails(setDoc(doc(env.authenticatedContext('missing-profile').firestore(), 'transaksi/missing'), { label: 'tanpa profil' }));

    console.log('firestore rules: role read matrix and representative write assertions passed');
  } finally {
    await env.cleanup();
  }
}

function getDocsQuery(db) {
  return query(collection(db, 'users'), limit(1));
}

main().catch(function(err) {
  console.error(err);
  process.exitCode = 1;
});


