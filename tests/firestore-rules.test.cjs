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
  Timestamp
} = require('firebase/firestore');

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
      await setDoc(doc(db, 'users/developer'), {
        nama: 'Developer Sintetis', email: 'developer@example.invalid', role: 'developer',
        status: 'aktif', tema: 'default', createdAt: now
      });
      await setDoc(doc(db, 'rekeningSaldo/rekening-demo'), { nama: 'Rekening Sintetis', tipe: 'bank', saldoAwal: 1000, aktif: true });
      await setDoc(doc(db, 'mutasiSaldo/mutasi-demo'), { tipe: 'transfer_internal', dariId: 'kas', keId: 'rekening-demo', nominal: 25, tanggal: '2026-01-01' });
      await setDoc(doc(db, 'pasien/pasien-demo'), { label: 'Pasien Sintetis' });
      await setDoc(doc(db, 'rekamMedis/rekam-demo'), { label: 'Rekam Sintetis' });
      await setDoc(doc(db, 'obat/obat-demo'), { namaObat: 'Obat Sintetis', stok: 1 });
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
    await assertSucceeds(getDoc(doc(finance, 'rekeningSaldo/rekening-demo')));
    await assertSucceeds(getDoc(doc(finance, 'mutasiSaldo/mutasi-demo')));
    await assertSucceeds(setDoc(doc(finance, 'mutasiSaldo/mutasi-created'), {
      tipe: 'transfer_internal', dariId: 'kas', keId: 'rekening-demo', nominal: 10, tanggal: '2026-01-02'
    }));
    await assertFails(updateDoc(doc(finance, 'mutasiSaldo/mutasi-demo'), { nominal: 50 }));
    await assertSucceeds(setDoc(doc(finance, 'rekeningSaldo/rekening-new'), { nama: 'Bank Sintetis', tipe: 'bank', saldoAwal: 0, aktif: true }));
    await assertFails(setDoc(doc(finance, 'rekeningSaldo/rekening-invalid'), { nama: 'Tidak valid', tipe: 'bank', saldoAwal: 'seribu', aktif: true }));

    const psa = env.authenticatedContext('psa').firestore();
    await assertSucceeds(getDoc(doc(psa, 'rekeningSaldo/rekening-demo')));
    await assertSucceeds(getDoc(doc(psa, 'mutasiSaldo/mutasi-demo')));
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
      status: 'aktif', tema: 'default', createdAt: now
    }));
    await assertFails(setDoc(doc(admin, 'users/invalid'), {
      nama: 'Role Tidak Valid', email: 'bad@example.invalid', role: 'owner',
      status: 'aktif', tema: 'default', createdAt: now
    }));

    console.log('firestore rules: all emulator assertions passed');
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


