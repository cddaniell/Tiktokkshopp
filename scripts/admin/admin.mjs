// VetCamp: robô da administração. Roda de hora em hora (GitHub Actions) com a conta de serviço do Firebase.
// 1) Libera como administrador os e-mails do segredo ADMIN_EMAIL (separados por vírgula) em admins/<id>.
// 2) Completa contas/<id> com os dados do login (criação, último acesso, login desativado, forma de entrar),
//    inclusive de quem ainda não abriu a versão nova do app.
// 3) Executa os pedidos do painel em adminAcoes: desativar ou reativar login e apagar conta com todos os dados.
// SIMULAR=1 só mostra o que faria, sem gravar nada.
import { initializeApp, applicationDefault } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';

const SIMULAR = process.env.SIMULAR === '1';
initializeApp({ credential: applicationDefault() });
const auth = getAuth(), db = getFirestore();
const log = (...a) => console.log(...a);
const ms = t => (t ? Date.parse(t) || 0 : 0);

async function liberarAdmins() {
  const emails = String(process.env.ADMIN_EMAIL || '').split(',').map(e => e.trim().toLowerCase()).filter(Boolean);
  for (const email of emails) {
    try {
      const u = await auth.getUserByEmail(email);
      const ref = db.doc('admins/' + u.uid);
      if ((await ref.get()).exists) continue;
      if (!SIMULAR) await ref.set({ desde: Date.now() });
      log('administrador liberado: 1 conta');
    } catch (e) { log('ADMIN_EMAIL: conta não encontrada (crie a conta no VetCamp primeiro)'); }
  }
}

async function sincronizarContas() {
  let token, total = 0, lote = db.batch(), noLote = 0;
  do {
    const r = await auth.listUsers(1000, token);
    for (const u of r.users) {
      const d = { authCriado: ms(u.metadata.creationTime), authUltimo: ms(u.metadata.lastSignInTime), desativado: !!u.disabled,
        provedor: (u.providerData[0] && u.providerData[0].providerId) || 'senha' };
      if (u.email) d.email = u.email.toLowerCase();
      if (!SIMULAR) { lote.set(db.doc('contas/' + u.uid), d, { merge: true }); noLote++; }
      if (noLote >= 400) { await lote.commit(); lote = db.batch(); noLote = 0; }
      total++;
    }
    token = r.pageToken;
  } while (token);
  if (noLote) await lote.commit();
  log('contas sincronizadas:', total);
}

async function apagarConta(uid) {
  // dados do veterinário (pacientes, fotos, clientes, estoque...) e os registros ligados à conta
  for (const p of ['data/users/' + uid, 'usuarios/' + uid]) await db.recursiveDelete(db.doc(p));
  for (const c of ['contas', 'planos', 'bloqueios', 'notif']) await db.doc(c + '/' + uid).delete().catch(() => {});
  const links = await db.collection('portal').where('dono', '==', uid).get();
  for (const d of links.docs) await d.ref.delete();
  const comp = await db.collection('compart').where('dono', '==', uid).get();
  for (const d of comp.docs) await d.ref.delete();
  await auth.deleteUser(uid).catch(e => { if (e.code !== 'auth/user-not-found') throw e; });
}

async function executarPedidos() {
  const s = await db.collection('adminAcoes').where('estado', '==', 'pendente').get();
  for (const doc of s.docs) {
    const a = doc.data(), uid = String(a.uid || '');
    // só pedidos feitos por um administrador de verdade
    const ok = a.por && (await db.doc('admins/' + a.por).get()).exists;
    if (!ok || !/^[A-Za-z0-9_-]{1,128}$/.test(uid)) { if (!SIMULAR) await doc.ref.update({ estado: 'recusado' }); continue; }
    try {
      if (SIMULAR) { log('faria:', a.tipo); continue; }
      if (a.tipo === 'desativar') { await auth.updateUser(uid, { disabled: true }); await db.doc('contas/' + uid).set({ desativado: true }, { merge: true }); }
      else if (a.tipo === 'reativar') { await auth.updateUser(uid, { disabled: false }); await db.doc('contas/' + uid).set({ desativado: false }, { merge: true }); }
      else if (a.tipo === 'apagar') await apagarConta(uid);
      await doc.ref.update({ estado: 'feito', feitoEm: Date.now() });
      log('pedido feito:', a.tipo);
    } catch (e) { log('pedido com erro:', a.tipo, e.code || e.message); await doc.ref.update({ estado: 'erro', erro: String(e.code || e.message).slice(0, 200) }); }
  }
}

await liberarAdmins();
await executarPedidos();
await sincronizarContas();
log('pronto');
