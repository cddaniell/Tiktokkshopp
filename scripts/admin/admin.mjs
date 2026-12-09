// VetCamp: robô do centro de comando. Roda de hora em hora (GitHub Actions) com a conta de serviço do Firebase.
// 1) Libera como superadministrador os e-mails do segredo ADMIN_EMAIL (separados por vírgula) em admins/<id>.
// 2) Executa os pedidos do painel em adminAcoes: desativar ou reativar login e apagar conta com todos os dados.
// 3) Completa contas/<id> com os dados do login (criação, último acesso, login desativado, forma de entrar).
// 4) Mantém as assinaturas em dia (marca as vencidas) e copia plano e situação para contas/<id> (filtros do painel).
// 5) Calcula as métricas reais em admin/metricas (totais e uma série por dia para os filtros de período).
// 6) Cria as notificações da equipe em notifAdmin (novas contas, assinaturas, pagamentos, vencimentos, cancelamentos).
// Nada aqui lê dados clínicos (pacientes, consultas, fotos). SIMULAR=1 só mostra o que faria.
import { initializeApp, applicationDefault } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';

const SIMULAR = process.env.SIMULAR === '1';
initializeApp({ credential: applicationDefault(), projectId: process.env.GCLOUD_PROJECT || process.env.FIREBASE_PROJECT_ID || undefined });
const auth = getAuth(), db = getFirestore();
const AGORA = process.env.AGORA ? Date.parse(process.env.AGORA) : Date.now();
const log = (...a) => console.log(...a);
const ms = t => (t ? Date.parse(t) || 0 : 0);
const dia = t => new Date(t - 3 * 3600e3).toISOString().slice(0, 10); // dia no horário de Brasília
const DIA = 864e5;
const PAGO_ATIVO = ['ativa'];

// situação da assinatura (compatível com as gravadas antes, que só tinham "plano")
export function situacao(p, agora = AGORA) {
  if (!p) return 'sem';
  let st = p.status;
  if (!st) st = p.plano === 'cancelado' ? 'cancelada' : p.plano === 'teste' ? 'teste' : p.plano === 'cortesia' ? 'cortesia' : 'ativa';
  if (['ativa', 'teste', 'cortesia'].includes(st) && p.ate && p.ate < agora) st = st === 'teste' ? 'vencida' : 'vencida';
  return st;
}

async function liberarAdmins() {
  const emails = String(process.env.ADMIN_EMAIL || '').split(',').map(e => e.trim().toLowerCase()).filter(Boolean);
  for (const email of emails) {
    try {
      const u = await auth.getUserByEmail(email);
      const ref = db.doc('admins/' + u.uid);
      const s = await ref.get();
      if (s.exists && s.data().papel === 'super' && s.data().ativo !== false) continue;
      if (!SIMULAR) await ref.set({ papel: 'super', ativo: true, email, nome: u.displayName || '', desde: (s.exists && s.data().desde) || AGORA }, { merge: true });
      log('superadministrador liberado: 1 conta');
    } catch (e) { log('ADMIN_EMAIL: conta não encontrada (crie a conta no VetCamp primeiro)'); }
  }
}

async function apagarConta(uid) {
  for (const p of ['data/users/' + uid, 'usuarios/' + uid]) await db.recursiveDelete(db.doc(p));
  for (const c of ['contas', 'bloqueios', 'notif']) await db.doc(c + '/' + uid).delete().catch(() => {});
  // a assinatura e os pagamentos ficam (obrigação fiscal), mas sem o e-mail da pessoa
  await db.doc('planos/' + uid).set({ status: 'cancelada', nota: 'conta apagada a pedido', atualizado: AGORA }, { merge: true }).catch(() => {});
  const pags = await db.collection('pagamentos').where('uid', '==', uid).get();
  for (const d of pags.docs) await d.ref.update({ email: '(conta apagada)' });
  for (const col of ['portal', 'compart']) { const q = await db.collection(col).where('dono', '==', uid).get(); for (const d of q.docs) await d.ref.delete(); }
  await auth.deleteUser(uid).catch(e => { if (e.code !== 'auth/user-not-found') throw e; });
}

async function executarPedidos() {
  const s = await db.collection('adminAcoes').where('estado', '==', 'pendente').get();
  for (const doc of s.docs) {
    const a = doc.data(), uid = String(a.uid || '');
    const quem = a.por ? await db.doc('admins/' + a.por).get() : null;
    const papel = quem && quem.exists && quem.data().ativo !== false ? (quem.data().papel || 'super') : '';
    const pode = ['super', 'admin'].includes(papel) && (a.tipo !== 'apagar' || papel === 'super');
    if (!pode || !/^[A-Za-z0-9_-]{1,128}$/.test(uid)) { if (!SIMULAR) await doc.ref.update({ estado: 'recusado' }); continue; }
    try {
      if (SIMULAR) { log('faria:', a.tipo); continue; }
      if (a.tipo === 'desativar') { await auth.updateUser(uid, { disabled: true }); await db.doc('contas/' + uid).set({ desativado: true }, { merge: true }); }
      else if (a.tipo === 'reativar') { await auth.updateUser(uid, { disabled: false }); await db.doc('contas/' + uid).set({ desativado: false }, { merge: true }); }
      else if (a.tipo === 'apagar') await apagarConta(uid);
      await doc.ref.update({ estado: 'feito', feitoEm: Date.now() });
      await db.collection('auditoria').add({ acao: 'servidor: ' + a.tipo, alvo: uid, alvoEmail: a.email || '', por: a.por, porEmail: 'robô (pedido do painel)', papel, em: Date.now() });
      log('pedido feito:', a.tipo);
    } catch (e) { log('pedido com erro:', a.tipo, e.code || e.message); await doc.ref.update({ estado: 'erro', erro: String(e.code || e.message).slice(0, 200) }); }
  }
}

async function emLotes(itens, fn) { let b = db.batch(), n = 0; for (const it of itens) { fn(b, it); if (++n >= 400) { await b.commit(); b = db.batch(); n = 0; } } if (n) await b.commit(); }

async function sincronizarContas() {
  const usuarios = []; let token;
  do { const r = await auth.listUsers(1000, token); usuarios.push(...r.users); token = r.pageToken; } while (token);
  if (!SIMULAR) await emLotes(usuarios, (b, u) => {
    const d = { authCriado: ms(u.metadata.creationTime), authUltimo: ms(u.metadata.lastSignInTime), desativado: !!u.disabled,
      provedor: (u.providerData[0] && u.providerData[0].providerId) || 'senha', cadastro: ms(u.metadata.creationTime) };
    if (u.email) d.email = u.email.toLowerCase();
    b.set(db.doc('contas/' + u.uid), d, { merge: true });
  });
  log('contas sincronizadas:', usuarios.length);
}

async function manterAssinaturas(planos) {
  const mud = [];
  for (const p of planos) {
    const st = situacao(p);
    if (p.status !== st && !SIMULAR) mud.push(p);
  }
  await emLotes(mud, (b, p) => {
    const st = situacao(p);
    b.set(db.doc('planos/' + p.id), { status: st, atualizado: AGORA }, { merge: true });
    b.set(db.doc('planos/' + p.id + '/hist/robo-' + AGORA + '-' + p.id.slice(0, 6)), { acao: 'situação automática', de: p.status || p.plano || '', para: st, em: AGORA, por: 'robo', porEmail: 'robô' });
  });
  if (mud.length) log('assinaturas atualizadas:', mud.length);
  // plano e situação resumidos em contas/<id> (para filtrar a lista sem cruzar coleções)
  if (!SIMULAR) await emLotes(planos, (b, p) => b.set(db.doc('contas/' + p.id), { pl: p.plano || '', st: situacao(p) }, { merge: true }));
}

function somaDia(dias, d, k, v = 1) { (dias[d] = dias[d] || {})[k] = Math.round(((dias[d][k] || 0) + v) * 100) / 100; }

async function metricas() {
  const [contasS, planosS, pagsS, finS, bloqS, admS, chamS] = await Promise.all(['contas', 'planos', 'pagamentos', 'financeiro', 'bloqueios', 'admin', 'chamados'].map(c => db.collection(c).get()));
  const contas = contasS.docs.map(d => ({ id: d.id, ...d.data() })), planos = planosS.docs.map(d => ({ id: d.id, ...d.data() }));
  const pags = pagsS.docs.map(d => ({ id: d.id, ...d.data() })), fin = finS.docs.map(d => ({ id: d.id, ...d.data() }));
  const bloq = new Set(bloqS.docs.map(d => d.id));
  const anterior = (admS.docs.find(d => d.id === 'metricas') || { data: () => ({}) }).data() || {};
  await manterAssinaturas(planos);

  const ult = c => Math.max(c.ultimo || 0, c.authUltimo || 0), cad = c => c.cadastro || c.authCriado || c.criado || 0;
  const hoje = dia(AGORA), mes = hoje.slice(0, 7);
  const sit = Object.fromEntries(planos.map(p => [p.id, situacao(p)]));
  const ativasL = planos.filter(p => PAGO_ATIVO.includes(sit[p.id]));
  const mrr = ativasL.reduce((t, p) => t + (+p.valor || 0), 0);
  const porPlano = {}; for (const p of ativasL) { const k = p.plano || '?'; porPlano[k] = porPlano[k] || { n: 0, mrr: 0 }; porPlano[k].n++; porPlano[k].mrr += +p.valor || 0; }
  // atrasada = venceu antes de hoje (horário de Brasília), como no painel
  const inicioHoje = Date.parse(dia(AGORA) + 'T00:00:00-03:00');
  const atrasados = pags.filter(p => p.status === 'pendente' && p.venc && p.venc < inicioHoje);
  const geo = {}; for (const c of contas) if (c.uf) geo[c.uf] = (geo[c.uf] || 0) + 1;
  const mods = {}; for (const c of contas) for (const [k, v] of Object.entries(c.usoMods || {})) if (typeof v === 'number') { mods[k] = mods[k] || { contas: 0, registros: 0 }; if (v > 0) mods[k].contas++; mods[k].registros += v; }
  // uso por plano e contas mais ativas (só totais por módulo; nada de conteúdo clínico)
  const plDe = Object.fromEntries(planos.map(p => [p.id, ['ativa', 'teste', 'cortesia'].includes(sit[p.id]) ? (p.plano || '?') : 'sem']));
  const modsPlano = {}, usoTot = [];
  for (const c of contas) {
    const tot = Object.values(c.usoMods || {}).reduce((t, v) => t + (typeof v === 'number' && v > 0 ? v : 0), 0);
    if (!tot) continue;
    const k = plDe[c.id] || 'sem'; modsPlano[k] = modsPlano[k] || { contas: 0, registros: 0 }; modsPlano[k].contas++; modsPlano[k].registros += tot;
    usoTot.push({ id: c.id, email: c.email || '', total: tot });
  }
  const topUso = usoTot.sort((a, b) => b.total - a.total).slice(0, 10);

  // série por dia (o histórico antigo é mantido; os dias recalculáveis são refeitos a partir dos registros)
  const dias = {};
  for (const c of contas) if (cad(c)) somaDia(dias, dia(cad(c)), 'novos');
  for (const p of pags) if (p.status === 'pago' && p.pagoEm) { somaDia(dias, dia(p.pagoEm), 'receita', +p.valor || 0); somaDia(dias, dia(p.pagoEm), 'pagamentos'); }
  // cobranças por vencimento (faturado e ainda a receber): o painel soma o período sem baixar os pagamentos
  for (const p of pags) if (p.venc && p.status !== 'cancelado') { somaDia(dias, dia(p.venc), 'emitido', +p.valor || 0); if (p.status === 'pendente') somaDia(dias, dia(p.venc), 'aReceber', +p.valor || 0); }
  for (const p of pags) if (['reembolsado', 'estornado'].includes(p.status) && p.atualizado) somaDia(dias, dia(p.atualizado), 'estornos', +p.valor || 0);
  for (const f of fin) if (f.status === 'pago' && f.data) { const d = String(f.data).slice(0, 10); somaDia(dias, d, f.tipo === 'despesa' ? 'despesas' : 'outrasReceitas', +f.valor || 0); }
  for (const p of planos) {
    if (p.canceladoEm) somaDia(dias, dia(p.canceladoEm), 'cancel');
    if (p.inicio && ['ativa', 'pendente', 'vencida', 'cancelada'].includes(sit[p.id])) somaDia(dias, dia(p.inicio), 'novasAssin');
  }
  // testes iniciados e conversões vêm do histórico das assinaturas
  const hist = { docs: [] };
  for (const p of planos) { const q = await db.collection('planos/' + p.id + '/hist').where('em', '>=', AGORA - 400 * DIA).get().catch(() => ({ docs: [] })); hist.docs.push(...q.docs); }
  for (const h of hist.docs) { const x = h.data(); if (!x.em) continue; if (x.para === 'teste' && x.de !== 'teste') somaDia(dias, dia(x.em), 'testes'); if (x.de === 'teste' && x.para === 'ativa') somaDia(dias, dia(x.em), 'conversoes'); }
  const fotos = anterior.dias || {};
  // dados que só existem como "foto do dia" (ativos e inadimplência) ficam guardados dia a dia
  for (const [d, v] of Object.entries(fotos)) { if (v.ativos7 != null) (dias[d] = dias[d] || {}).ativos7 = v.ativos7; if (v.inadimplencia != null) (dias[d] = dias[d] || {}).inadimplencia = v.inadimplencia; if (v.assinAtivas != null) (dias[d] = dias[d] || {}).assinAtivas = v.assinAtivas; if (v.mrr != null) (dias[d] = dias[d] || {}).mrr = v.mrr; }
  const ativos7 = contas.filter(c => AGORA - ult(c) <= 7 * DIA).length, inad = atrasados.reduce((t, p) => t + (+p.valor || 0), 0);
  dias[hoje] = { ...(dias[hoje] || {}), ativos7, inadimplencia: Math.round(inad * 100) / 100, assinAtivas: ativasL.length, mrr: Math.round(mrr * 100) / 100 };
  const corte = dia(AGORA - 400 * DIA); for (const d of Object.keys(dias)) if (d < corte) delete dias[d];

  const m = {
    atualizado: AGORA,
    usuarios: { total: contas.length, novosMes: contas.filter(c => cad(c) && dia(cad(c)).slice(0, 7) === mes).length, ativos7, ativos30: contas.filter(c => AGORA - ult(c) <= 30 * DIA).length,
      inativos: contas.filter(c => AGORA - ult(c) > 30 * DIA).length, bloqueados: bloq.size, desativados: contas.filter(c => c.desativado).length,
      autonomos: contas.filter(c => c.tipo === 'autonomo').length, clinicas: contas.filter(c => c.tipo === 'clinica').length },
    assin: { ativas: ativasL.length, teste: planos.filter(p => sit[p.id] === 'teste').length, cortesia: planos.filter(p => sit[p.id] === 'cortesia').length,
      vencidas: planos.filter(p => sit[p.id] === 'vencida').length, canceladas: planos.filter(p => sit[p.id] === 'cancelada').length,
      pendentes: planos.filter(p => sit[p.id] === 'pendente').length, suspensas: planos.filter(p => sit[p.id] === 'suspensa').length,
      vencem7: planos.filter(p => ['ativa', 'teste'].includes(sit[p.id]) && p.ate && p.ate - AGORA <= 7 * DIA && p.ate >= AGORA).length, porPlano },
    fin: { mrr: Math.round(mrr * 100) / 100, arr: Math.round(mrr * 12 * 100) / 100, ticket: ativasL.length ? Math.round(mrr / ativasL.length * 100) / 100 : 0,
      inadimplencia: Math.round(inad * 100) / 100, atrasados: atrasados.length, pendentes: pags.filter(p => p.status === 'pendente').length,
      // previsão dos próximos 30 dias: assinaturas ativas que renovam + cobranças pendentes que vencem
      prev30: Math.round((ativasL.filter(p => p.ate && p.ate <= AGORA + 30 * DIA).reduce((t, p) => t + (+p.valor || 0), 0) + pags.filter(p => p.status === 'pendente' && p.venc && p.venc >= inicioHoje && p.venc <= AGORA + 30 * DIA).reduce((t, p) => t + (+p.valor || 0), 0)) * 100) / 100 },
    versao: 2,
    suporte: { abertos: chamS.docs.filter(d => ['aberto', 'andamento', 'aguardando'].includes(d.data().status)).length },
    geo, mods, modsPlano, topUso, usoContas: usoTot.length, dias
  };
  if (!SIMULAR) await db.doc('admin/metricas').set(m);
  log('métricas calculadas: contas', contas.length, '· assinaturas ativas', ativasL.length);
  return { contas, planos, pags, anterior, m, sit, atrasados };
}

async function notificar({ contas, planos, pags, anterior, m, sit }) {
  const desde = (anterior && anterior.atualizado) || AGORA - 2 * 3600e3;
  const N = [];
  const add = (id, tipo, texto, ref) => N.push({ id, d: { tipo, texto, ref: ref || '', em: AGORA, lidas: {} } });
  const novos = contas.filter(c => (c.cadastro || c.authCriado || 0) > desde);
  if (novos.length > 10) add('novos-' + dia(AGORA) + '-' + AGORA, 'usuario', novos.length + ' contas novas desde a última verificação', 'usuarios');
  else for (const c of novos) add('novo-' + c.id, 'usuario', 'Nova conta: ' + (c.nome || c.email || c.id), 'conta:' + c.id);
  for (const p of planos) {
    if (p.inicio && p.inicio > desde && sit[p.id] === 'ativa') add('ass-' + p.id + '-' + p.inicio, 'assinatura', 'Nova assinatura (' + (p.plano || '') + ', R$ ' + (+p.valor || 0).toFixed(2) + ')', 'conta:' + p.id);
    if (p.canceladoEm && p.canceladoEm > desde) add('canc-' + p.id + '-' + p.canceladoEm, 'cancelamento', 'Assinatura cancelada' + (p.motivoCancel ? ': ' + p.motivoCancel : ''), 'conta:' + p.id);
    if (['ativa', 'teste'].includes(sit[p.id]) && p.ate && p.ate >= AGORA && p.ate - AGORA <= 7 * DIA) add('venc-' + p.id + '-' + p.ate, 'vencimento', (sit[p.id] === 'teste' ? 'Teste grátis' : 'Assinatura') + ' vence em ' + Math.ceil((p.ate - AGORA) / DIA) + ' dia(s)', 'conta:' + p.id);
  }
  for (const p of pags) {
    if (p.status === 'pago' && p.pagoEm > desde) add('pag-' + p.id + '-pago', 'pagamento', 'Pagamento confirmado: R$ ' + (+p.valor || 0).toFixed(2) + ' · ' + (p.email || ''), 'pagamento:' + p.id);
    if (p.status === 'recusado' && (p.atualizado || 0) > desde) add('pag-' + p.id + '-recusado', 'pagamento', 'Pagamento recusado: R$ ' + (+p.valor || 0).toFixed(2) + ' · ' + (p.email || ''), 'pagamento:' + p.id);
  }
  const inadAntes = anterior && anterior.fin ? anterior.fin.inadimplencia || 0 : 0;
  if (m.fin.inadimplencia > 0 && m.fin.inadimplencia >= inadAntes * 1.2 + 100) add('inad-' + dia(AGORA), 'alerta', 'Inadimplência subiu para R$ ' + m.fin.inadimplencia.toFixed(2) + ' (' + m.fin.atrasados + ' pagamento(s) atrasado(s))', 'cobranca');
  // respeita o que a equipe desligou em Configurações › Notificações da equipe
  let liga = {};
  try { const c = await db.doc('admin/config').get(); liga = (c.exists && c.data().notif) || {}; } catch (e) {}
  const N2 = N.filter(x => liga[x.d.tipo] !== false);
  if (SIMULAR) { log('notificações:', N2.length); return; }
  let n = 0;
  for (const x of N2.slice(0, 60)) { const ref = db.doc('notifAdmin/' + x.id.replace(/[^A-Za-z0-9_-]/g, '_').slice(0, 120)); if (!(await ref.get()).exists) { await ref.set(x.d); n++; } }
  if (n) log('notificações novas:', n);
}

// VetCamp IA: retenção (pedidos guardados só 2 dias para reenvio sem cobrar de novo; falhas 90 dias)
async function limparIA() {
  for (const [col, dias] of [['iaReq', 2], ['iaFalhas', 90]]) {
    const velhos = await db.collection(col).where('em', '<', AGORA - dias * DIA).limit(400).get();
    if (velhos.empty || SIMULAR) continue;
    const b = db.batch(); velhos.docs.forEach(d => b.delete(d.ref)); await b.commit();
    log('IA: apagados', velhos.size, 'de', col);
  }
}

// ---------------- operação: disponibilidade, incidentes e limpeza da medição de visitas ----------------
// Verifica de verdade (requisição real) o site, o domínio próprio, o painel, as funções do servidor e o banco.
// Falhou → abre um incidente automático (e avisa a equipe). Voltou → fecha o incidente com o horário.
function alvosMonitor() {
  if (process.env.MONITOR_ALVOS) { try { return JSON.parse(process.env.MONITOR_ALVOS); } catch (e) { return []; } }
  const proj = process.env.GCLOUD_PROJECT || process.env.FIREBASE_PROJECT_ID || 'vetcamp-1704e';
  const fn = n => `https://southamerica-east1-${proj}.cloudfunctions.net/${n}`;
  return [['site', 'Site principal (vetcamp.web.app)', 'https://vetcamp.web.app/', 'GET', 'critica'],
    ['dominio', 'Domínio próprio (vetcamp.com.br)', 'https://vetcamp.com.br/', 'GET', 'alta'],
    ['painel', 'Painel administrativo', 'https://vetcamp.web.app/admin', 'GET', 'media'],
    ['ia', 'Servidor do Estagiário IA', fn('vetcampIA'), 'OPTIONS', 'alta'],
    ['assinatura', 'Servidor de assinaturas', fn('vetcampAssinatura'), 'OPTIONS', 'alta'],
    ['webhook', 'Webhook de pagamentos (Asaas)', fn('pagamentoAsaas'), 'OPTIONS', 'alta'],
    ['eventos', 'Medição de visitas', fn('vetcampEvento'), 'OPTIONS', 'baixa']];
}
async function checar([chave, nome, url, metodo, grav]) {
  const t0 = Date.now();
  try {
    const ctl = new AbortController(), tm = setTimeout(() => ctl.abort(), 15000);
    const r = await fetch(url, { method: metodo, signal: ctl.signal, redirect: 'follow', headers: { Origin: 'https://vetcamp.web.app', 'User-Agent': 'VetCamp-monitor' } });
    clearTimeout(tm);
    // função do servidor que responde 404 ainda não foi publicada: não é queda, mas também não conta como "no ar"
    if (metodo === 'OPTIONS' && r.status === 404) return { chave, nome, grav, ok: true, ausente: true, status: 404, ms: Date.now() - t0 };
    return { chave, nome, grav, ok: r.status < 500, status: r.status, ms: Date.now() - t0 };
  } catch (e) { return { chave, nome, grav, ok: false, status: 0, ms: Date.now() - t0, erro: String(e.name === 'AbortError' ? 'sem resposta em 15 s' : (e.cause && e.cause.code) || e.message).slice(0, 120) }; }
}
async function monitorar() {
  const checks = await Promise.all(alvosMonitor().map(checar));
  const t0 = Date.now();
  try { await db.doc('admin/config').get(); checks.push({ chave: 'banco', nome: 'Banco de dados (Firestore)', grav: 'critica', ok: true, status: 200, ms: Date.now() - t0 }); }
  catch (e) { checks.push({ chave: 'banco', nome: 'Banco de dados (Firestore)', grav: 'critica', ok: false, status: 0, ms: Date.now() - t0, erro: String(e.code || e.message).slice(0, 120) }); }
  // falhas do Estagiário IA nas últimas 24 h (registradas pelo próprio servidor)
  const fIA = await db.collection('iaFalhas').where('em', '>=', AGORA - DIA).get().then(q => q.size).catch(() => 0);
  const erros24 = await db.collection('erros').where('ultimo', '>=', AGORA - DIA).get().then(q => q.docs.reduce((t, d) => t + (((d.data().dias || {})[dia(AGORA)]) || 0), 0)).catch(() => 0);
  if (SIMULAR) { log('monitor:', checks.map(c => c.chave + '=' + (c.ok ? 'ok' : 'FALHA')).join(' ')); return; }
  await db.doc('admin/saude').set({ em: AGORA, checks, iaFalhas24h: fIA, errosApp24h: erros24 });
  await db.doc('monitor/' + AGORA).set({ em: AGORA, checks: checks.filter(c => !c.ausente).map(({ chave, ok, status, ms }) => ({ chave, ok, status, ms })) });
  const abertos = await db.collection('incidentes').where('status', '==', 'aberto').where('origem', '==', 'robo').get();
  const porChave = new Map(abertos.docs.map(d => [d.data().chave, d]));
  const problemas = checks.filter(c => !c.ok).map(c => ({ chave: c.chave, area: c.nome, grav: c.grav, desc: `${c.nome} não respondeu corretamente (${c.status ? 'código ' + c.status : c.erro || 'sem resposta'}, ${c.ms} ms).` }));
  if (fIA >= 10) problemas.push({ chave: 'ia-falhas', area: 'Estagiário IA', grav: 'media', desc: `${fIA} falhas do Estagiário IA nas últimas 24 horas.` });
  if (erros24 >= 50) problemas.push({ chave: 'app-erros', area: 'Aplicativo (navegador)', grav: 'media', desc: `${erros24} erros registrados no aplicativo hoje.` });
  const ativos = new Set(problemas.map(p => p.chave));
  for (const p of problemas) {
    if (porChave.has(p.chave)) { await porChave.get(p.chave).ref.update({ ultimaFalha: AGORA, descricao: p.desc }); continue; }
    await db.collection('incidentes').add({ tipo: p.chave.startsWith('ia') || p.chave.startsWith('app') ? 'falhas' : 'disponibilidade', area: p.area, gravidade: p.grav, descricao: p.desc, status: 'aberto', em: AGORA, ultimaFalha: AGORA, origem: 'robo', chave: p.chave });
    await db.doc('notifAdmin/inc-' + p.chave + '-' + AGORA).set({ tipo: 'falha', texto: 'Incidente: ' + p.desc, ref: 'operacao', em: AGORA, lidas: {} });
  }
  for (const [chave, d] of porChave) if (!ativos.has(chave)) await d.ref.update({ status: 'resolvido', resolvidoEm: AGORA, nota: 'Voltou a funcionar (verificação automática).' });
  log('monitor:', checks.filter(c => c.ok).length + '/' + checks.length, 'ok · incidentes abertos', problemas.length);
}
async function limparMedicao() {
  if (SIMULAR) return;
  // visitantes agora: só interessa a última hora; marcas de visitante único: 120 dias; histórico do monitor: 30 dias
  for (const [ref, campo, corte] of [[db.collection('online'), 'em', AGORA - DIA], [db.collection('visitantes'), 'dia', dia(AGORA - 120 * DIA)], [db.collection('monitor'), 'em', AGORA - 30 * DIA]]) {
    const q = await ref.where(campo, '<', corte).limit(400).get().catch(() => ({ empty: true }));
    if (q.empty) continue;
    const b = db.batch(); q.docs.forEach(d => b.delete(d.ref)); await b.commit();
    log('limpeza:', q.size, 'registros antigos');
  }
}
let falhou = null;
for (const [nome, fn] of [['administradores', liberarAdmins], ['pedidos', executarPedidos], ['contas', sincronizarContas], ['ia', limparIA], ['monitor', monitorar], ['limpeza', limparMedicao]]) {
  try { await fn(); } catch (e) { falhou = nome + ': ' + (e.code || e.message); log('erro em', nome, e.code || e.message); }
}
try { const r = await metricas(); await notificar(r); } catch (e) { falhou = 'métricas: ' + (e.code || e.message); log('erro nas métricas', e.code || e.message); }
const falhaLig = await db.doc('admin/config').get().then(c => !(c.exists && c.data().notif && c.data().notif.falha === false)).catch(() => true);
if (falhou && falhaLig && !SIMULAR) await db.doc('notifAdmin/falha-' + dia(AGORA)).set({ tipo: 'falha', texto: 'O robô da administração teve um problema (' + String(falhou).slice(0, 160) + ')', ref: 'sistema', em: AGORA, lidas: {} }).catch(() => {});
if (!SIMULAR) await db.doc('admin/robo').set({ ultimaExec: AGORA, ok: !falhou, erro: falhou || '' }).catch(() => {});
log(falhou ? 'terminou com aviso' : 'pronto');
if (falhou) process.exitCode = 1;
