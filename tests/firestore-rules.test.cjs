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
    });

    const unauth = env.unauthenticatedContext().firestore();
    await assertFails(getDoc(doc(unauth, 'users/admin')));
    await assertFails(getDocs(collection(unauth, 'users')));

    const alice = env.authenticatedContext('alice').firestore();
    await assertSucceeds(getDoc(doc(alice, 'users/alice')));
    await assertFails(getDoc(doc(alice, 'users/admin')));
    await assertFails(getDocs(getDocsQuery(alice)));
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

    const admin = env.authenticatedContext('admin').firestore();
    await assertSucceeds(getDocs(getDocsQuery(admin)));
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


