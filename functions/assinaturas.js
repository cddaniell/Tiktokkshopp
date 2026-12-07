// VetCamp: contratação de planos (Gratuito, Pro, Clínica; mensal ou anual) pelo gateway configurado.
// O valor é sempre calculado AQUI, a partir do catálogo (catalogo/<plano>) e das vagas ocupadas da clínica: o app nunca manda preço.
// O plano só vira "ativa" quando o gateway confirma o pagamento (webhook em pagamentos.js). Cartão: página segura do gateway
// (o VetCamp nunca vê número de cartão nem CVV). Segredos: ASAAS_API_KEY e ASAAS_URL (sandbox por padrão).
const DIA = 864e5;
// sem plano gratuito: três planos pagos; só Essencial e Pro têm teste grátis, que começa depois de assinar (primeira cobrança no fim do teste)
const PADRAO = {
  essencial: { nome: 'VetCamp Essencial', mensal: 59.9, anual: 599, limAnimais: 0, vagasVet: 1, vagasAux: 0, iaMin: 0, testeDias: 14 },
  pro: { nome: 'VetCamp Pro', mensal: 79.9, anual: 799, limAnimais: 0, vagasVet: 1, vagasAux: 0, iaMin: 250, testeDias: 14 },
  clinica: { nome: 'VetCamp Clínica', mensal: 299.9, anual: 2999, limAnimais: 0, vagasVet: 5, vagasAux: 5, iaMin: 300, precoVetExtra: 39.9, precoAuxExtra: 9.9, testeDias: 0 }
};
const erroHttp = (st, codigo, msg) => { const e = new Error(msg); e.status = st; e.codigo = codigo; return e; };
const so = s => String(s || '').replace(/\D/g, '');
function cpfOk(c) {
  c = so(c); if (c.length === 14) return true; // CNPJ: o gateway confere os dígitos
  if (c.length !== 11 || /^(\d)\1+$/.test(c)) return false;
  const dv = n => { let t = 0; for (let i = 0; i < n; i++) t += +c[i] * (n + 1 - i); const r = (t * 10) % 11; return r === 10 ? 0 : r; };
  return dv(9) === +c[9] && dv(10) === +c[10];
}
async function plano(db, id) {
  const s = await db.doc('catalogo/' + id).get();
  return { ...(PADRAO[id] || {}), ...(s.exists ? s.data() : {}) };
}
// vagas ocupadas na clínica de quem assina (convites não aceitos não contam)
async function vagas(db, uid) {
  const c = await db.collection('clinicas').where('dono', '==', uid).limit(1).get();
  if (c.empty) return { cid: null, vet: 1, aux: 0 };
  const ms = await db.collection('clinicas/' + c.docs[0].id + '/membros').get();
  let vet = 0, aux = 0;
  for (const m of ms.docs) { const d = m.data(); if (d.ativo === false || d.status === 'suspenso') continue; ['dono', 'veterinario'].includes(d.papel) ? vet++ : aux++; }
  return { cid: c.docs[0].id, vet: Math.max(1, vet), aux };
}
// preço final: base do ciclo + vagas extras (extras cobradas por mês; no anual, × 12)
function calcular(p, ciclo, v) {
  const base = ciclo === 'anual' ? +p.anual || 0 : +p.mensal || 0;
  const exVet = Math.max(0, v.vet - (+p.vagasVet || 1)), exAux = Math.max(0, v.aux - (+p.vagasAux || 0));
  const mult = ciclo === 'anual' ? 12 : 1;
  const extras = Math.round((exVet * (+p.precoVetExtra || 0) + exAux * (+p.precoAuxExtra || 0)) * mult * 100) / 100;
  return { base, exVet, exAux, extras, total: Math.round((base + extras) * 100) / 100 };
}

// adaptador do Asaas (trocar de gateway = escrever outro adaptador com as mesmas funções)
function gatewayAsaas(chave, url, fetchFn = fetch) {
  const req = async (met, caminho, corpo) => {
    const r = await fetchFn(url + caminho, { method: met, headers: { access_token: chave, 'Content-Type': 'application/json', 'User-Agent': 'VetCamp' }, body: corpo ? JSON.stringify(corpo) : undefined });
    const t = await r.text(); let j = {}; try { j = JSON.parse(t || '{}'); } catch (e) {}
    if (!r.ok) throw erroHttp(502, 'gateway', 'Pagamento indisponível: ' + ((j.errors && j.errors[0] && j.errors[0].description) || r.status));
    return j;
  };
  return {
    async cliente({ uid, nome, email, cpfCnpj }) {
      const l = await req('GET', '/customers?externalReference=' + encodeURIComponent(uid));
      if (l.data && l.data[0]) return l.data[0].id;
      return (await req('POST', '/customers', { name: nome, email, cpfCnpj, externalReference: uid, notificationDisabled: false })).id;
    },
    async assinatura({ cliente, valor, ciclo, forma, descricao, uid, primeiraCobranca }) {
      const venc = primeiraCobranca || new Date(Date.now() - 3 * 3600e3).toISOString().slice(0, 10);
      const s = await req('POST', '/subscriptions', { customer: cliente, billingType: forma === 'pix' ? 'PIX' : 'CREDIT_CARD', value: valor, nextDueDate: venc, cycle: ciclo === 'anual' ? 'YEARLY' : 'MONTHLY', description: descricao, externalReference: uid });
      const ps = await req('GET', '/subscriptions/' + s.id + '/payments');
      const pg = (ps.data || [])[0] || {};
      let pix = null;
      if (forma === 'pix' && pg.id && !primeiraCobranca) { const q = await req('GET', '/payments/' + pg.id + '/pixQrCode'); pix = { imagem: q.encodedImage || '', copiaCola: q.payload || '', expira: q.expirationDate || '' }; }
      return { assinatura: s.id, pagamento: pg.id || '', link: pg.invoiceUrl || '', vencimento: pg.dueDate || venc, pix };
    },
    async cancelar(id) { await req('DELETE', '/subscriptions/' + encodeURIComponent(id)); },
    // troca de plano: novo valor (e ciclo) nas próximas cobranças; "pendentes" = também a cobrança já gerada e ainda não paga
    async atualizar(id, { valor, ciclo, descricao, pendentes }) {
      await req('POST', '/subscriptions/' + encodeURIComponent(id), { value: valor, ...(ciclo ? { cycle: ciclo === 'anual' ? 'YEARLY' : 'MONTHLY' } : {}), ...(descricao ? { description: descricao } : {}), updatePendingPayments: !!pendentes });
    },
    // cobranças da assinatura (usado na conferência diária, caso algum aviso do Asaas tenha se perdido)
    async pagamentos(id) { return (await req('GET', '/payments?subscription=' + encodeURIComponent(id) + '&limit=20')).data || []; }
  };
}

async function checkout(db, u, corpo, deps) {
  const agora = deps.agora || Date.now();
  const id = String(corpo.plano || ''), ciclo = corpo.ciclo === 'anual' ? 'anual' : 'mensal', forma = corpo.forma === 'cartao' ? 'cartao' : 'pix';
  if (!PADRAO[id]) throw erroHttp(400, 'plano', 'Plano inválido.');
  const com = (await db.doc('publico/comercial').get()).data() || {};
  if (com.gateway !== 'asaas' || !deps.gateway) throw erroHttp(503, 'sem_gateway', 'A contratação online ainda não está ligada. Fale com o suporte.');
  const doc = so(corpo.cpfCnpj), nome = String(corpo.nome || '').trim().slice(0, 120);
  if (!cpfOk(doc)) throw erroHttp(400, 'cpf', 'CPF ou CNPJ inválido.');
  if (nome.length < 3) throw erroHttp(400, 'nome', 'Informe o nome completo.');
  const p = await plano(db, id);
  if (p.ativo === false) throw erroHttp(400, 'plano', 'Este plano não está à venda.');
  const v = id === 'clinica' ? await vagas(db, u.uid) : { vet: 1, aux: 0 };
  const preco = calcular(p, ciclo, v);
  const ref = db.doc('planos/' + u.uid), atual = (await ref.get()).data() || {};
  // idempotência: mesma escolha nas últimas 2 horas e ainda pendente → devolve a mesma cobrança
  if (atual.status === 'pendente' && atual.checkout && atual.checkout.plano === id && atual.checkout.ciclo === ciclo && atual.checkout.forma === forma && agora - atual.checkout.em < 2 * 3600e3 && Math.abs(atual.checkout.total - preco.total) < .01)
    return { ...atual.checkout, repetido: true };
  if (['ativa', 'cortesia'].includes(atual.status) && atual.ate > agora && atual.plano === id && atual.ciclo === ciclo) throw erroHttp(409, 'ja_ativo', 'Você já tem este plano ativo.');
  // nunca abrir uma segunda assinatura no gateway: com assinatura em andamento, a troca é pela ação "trocar"
  if (['ativa', 'teste'].includes(atual.status) && atual.gateway === 'asaas' && atual.gatewayId && atual.ate > agora) throw erroHttp(409, 'trocar', 'Você já tem uma assinatura em andamento. Use "Trocar de plano".');
  // teste grátis: uma vez por conta, só para quem assina; a primeira cobrança fica para o fim do teste
  const dias = id !== 'clinica' ? Math.max(0, Math.min(60, Math.round(+p.testeDias || 0))) : 0; // teste grátis só no Essencial e no Pro
  const temTeste = dias > 0 && !atual.testeUsado && !['ativa', 'cortesia'].includes(atual.status);
  const fimTeste = temTeste ? agora + dias * DIA : 0;
  const primeira = temTeste ? new Date(fimTeste - 3 * 3600e3).toISOString().slice(0, 10) : null;
  const cliente = await deps.gateway.cliente({ uid: u.uid, nome, email: u.email || '', cpfCnpj: doc });
  const r = await deps.gateway.assinatura({ cliente, valor: preco.total, ciclo, forma, descricao: `${p.nome} (${ciclo})`, uid: u.uid, primeiraCobranca: primeira });
  const ck = { plano: id, ciclo, forma, total: preco.total, base: preco.base, extras: preco.extras, exVet: preco.exVet, exAux: preco.exAux, em: agora, link: r.link, vencimento: r.vencimento, pix: r.pix, pagamento: r.pagamento, teste: temTeste, testeDias: temTeste ? dias : 0, primeiraCobranca: primeira };
  // a assinatura continua como estava (ex.: gratuita) até o pagamento confirmar; só guarda a cobrança em aberto
  const novo = { ...atual, checkout: ck, gateway: 'asaas', gatewayId: r.assinatura, atualizado: agora };
  const mensalEq = ciclo === 'anual' ? Math.round(preco.total / 12 * 100) / 100 : preco.total;
  if (temTeste) Object.assign(novo, { status: 'teste', plano: id, ciclo, valor: mensalEq, inicio: agora, ate: fimTeste, proxCobranca: fimTeste, testeUsado: true });
  else if (!atual.status || ['vencida', 'cancelada', 'teste'].includes(atual.status)) { novo.status = 'pendente'; novo.plano = id; novo.valor = mensalEq; novo.ciclo = ciclo; }
  await ref.set(novo);
  await ref.collection('hist').add({ acao: temTeste ? `assinatura com ${dias} dias grátis (1ª cobrança em ${primeira})` : 'contratação iniciada (aguardando pagamento)', de: atual.status || '', para: novo.status || atual.status || '', valor: preco.total, em: agora, por: u.uid, porEmail: u.email || '' });
  return ck;
}

async function cancelar(db, u, deps) {
  const agora = deps.agora || Date.now(), ref = db.doc('planos/' + u.uid), a = (await ref.get()).data();
  if (!a || !['ativa', 'pendente', 'teste'].includes(a.status)) throw erroHttp(400, 'sem_assinatura', 'Não há assinatura para cancelar.');
  if (a.gatewayId && deps.gateway) await deps.gateway.cancelar(a.gatewayId);
  // continua valendo até o fim do período já pago; os dados clínicos nunca são apagados
  await ref.set({ status: 'cancelada', canceladoEm: agora, motivoCancel: String((deps.motivo || 'pelo usuário')).slice(0, 200), checkout: null, atualizado: agora }, { merge: true });
  await ref.collection('hist').add({ acao: 'cancelada pelo usuário', de: a.status, para: 'cancelada', valor: +a.valor || 0, em: agora, por: u.uid, porEmail: u.email || '' });
  return { ok: true, ate: a.ate || null };
}

// troca de plano com assinatura em andamento (sem criar uma segunda assinatura no gateway):
// subir de plano vale na hora (a próxima cobrança já vem com o valor novo); descer de plano ou trocar o ciclo vale
// a partir da próxima renovação (guardado em proxPlano e aplicado quando o pagamento seguinte é confirmado).
const NIVEL = { essencial: 1, pro: 2, clinica: 3 };
async function trocar(db, u, corpo, deps) {
  const agora = deps.agora || Date.now();
  const id = String(corpo.plano || ''), ciclo = corpo.ciclo === 'anual' ? 'anual' : 'mensal';
  if (!PADRAO[id]) throw erroHttp(400, 'plano', 'Plano inválido.');
  const ref = db.doc('planos/' + u.uid), a = (await ref.get()).data() || {};
  if (!['ativa', 'teste'].includes(a.status) || !a.gatewayId || a.gateway !== 'asaas' || !(a.ate > agora)) throw erroHttp(409, 'sem_assinatura', 'Não há assinatura ativa para trocar. Escolha um plano para contratar.');
  if (a.plano === id && (a.ciclo || 'mensal') === ciclo) throw erroHttp(409, 'ja_ativo', 'Você já tem este plano.');
  if (a.status === 'teste' && (id === 'clinica' || ciclo !== (a.ciclo || 'mensal'))) throw erroHttp(409, 'teste', 'Durante o teste grátis dá para trocar só entre Essencial e Pro. Para a Clínica ou para o plano anual, cancele o teste e contrate o novo plano.');
  if (!deps.gateway) throw erroHttp(503, 'sem_gateway', 'A contratação online ainda não está ligada. Fale com o suporte.');
  const p = await plano(db, id);
  if (p.ativo === false) throw erroHttp(400, 'plano', 'Este plano não está à venda.');
  const v = id === 'clinica' ? await vagas(db, u.uid) : { vet: 1, aux: 0 };
  const preco = calcular(p, ciclo, v), mensalEq = ciclo === 'anual' ? Math.round(preco.total / 12 * 100) / 100 : preco.total;
  const sobe = (NIVEL[id] || 0) > (NIVEL[a.plano] || 0) && ciclo === (a.ciclo || 'mensal');
  await deps.gateway.atualizar(a.gatewayId, { valor: preco.total, ciclo, descricao: `${p.nome} (${ciclo})`, pendentes: sobe });
  if (sobe) await ref.set({ plano: id, valor: mensalEq, proxPlano: null, atualizado: agora }, { merge: true });
  else await ref.set({ proxPlano: { plano: id, ciclo, valor: mensalEq, total: preco.total, em: agora }, atualizado: agora }, { merge: true });
  await ref.collection('hist').add({ acao: sobe ? `mudou para ${p.nome} (vale agora)` : `troca para ${p.nome} (${ciclo}) na próxima renovação`, de: a.plano || '', para: id, valor: preco.total, em: agora, por: u.uid, porEmail: u.email || '' });
  return { ok: true, agora: sobe, plano: id, ciclo, total: preco.total, aPartirDe: sobe ? agora : a.ate };
}

// conferência diária: (1) assinatura vencida além da tolerância vira "vencida"; (2) com o Asaas ligado, relê as cobranças
// de cada assinatura e reaplica pelo mesmo caminho do aviso (idempotente), caso algum aviso tenha se perdido.
const ST_EVENTO = { PENDING: 'PAYMENT_CREATED', OVERDUE: 'PAYMENT_OVERDUE', CONFIRMED: 'PAYMENT_CONFIRMED', RECEIVED: 'PAYMENT_RECEIVED', RECEIVED_IN_CASH: 'PAYMENT_RECEIVED_IN_CASH', REFUNDED: 'PAYMENT_REFUNDED', CHARGEBACK_REQUESTED: 'PAYMENT_CHARGEBACK_REQUESTED' };
async function conciliar(db, deps) {
  const agora = deps.agora || Date.now();
  const com = (await db.doc('publico/comercial').get()).data() || {}, tol = (+com.tolerancia || 5) * DIA;
  const r = { vencidas: 0, conferidas: 0, eventos: 0, erros: 0 };
  const q = await db.collection('planos').where('status', 'in', ['ativa', 'teste', 'pendente']).limit(500).get();
  for (const d of q.docs) {
    const a = d.data();
    if (deps.gateway && a.gateway === 'asaas' && a.gatewayId) {
      try {
        r.conferidas++;
        for (const pg of await deps.gateway.pagamentos(a.gatewayId)) {
          const ev = ST_EVENTO[pg.status]; if (!ev) continue;
          const x = await deps.processar(db, { id: 'rec_' + pg.id + '_' + pg.status, event: ev, payment: { ...pg, externalReference: pg.externalReference || d.id } }, agora);
          if (x && x.motivo === 'processado') r.eventos++;
        }
      } catch (e) { r.erros++; console.error('conciliar', d.id, e.message); }
    }
    const b = (await d.ref.get()).data() || {};
    if (['ativa', 'teste'].includes(b.status) && b.ate && b.ate + tol < agora) {
      await d.ref.set({ status: 'vencida', atualizado: agora }, { merge: true });
      await d.ref.collection('hist').add({ acao: 'vencida (sem pagamento após a tolerância)', de: b.status, para: 'vencida', valor: +b.valor || 0, em: agora, por: 'sistema', porEmail: 'Conferência diária' });
      r.vencidas++;
    }
  }
  await db.doc('admin/conciliacao').set({ ...r, em: agora }, { merge: true });
  return r;
}

const ORIGENS = ['https://vetcamp.com.br', 'https://www.vetcamp.com.br', 'https://vetcamp.web.app', 'https://vetcamp-1704e.web.app', 'https://vetcamp-1704e.firebaseapp.com'];
function criarFuncao(functions, admin) {
  return functions.region('southamerica-east1').runWith({ maxInstances: 5, timeoutSeconds: 60 }).https.onRequest(async (req, res) => {
    const o = req.get('origin') || '';
    const extra = String(process.env.SITE_URL || '').replace(/\/$/, ''), www = extra.replace('://', '://www.');
    if (ORIGENS.includes(o) || (extra && (o === extra || o === www)) || /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(o)) { res.set('Access-Control-Allow-Origin', o); res.set('Vary', 'Origin'); res.set('Access-Control-Allow-Headers', 'Authorization, Content-Type'); res.set('Access-Control-Allow-Methods', 'POST, OPTIONS'); }
    if (req.method === 'OPTIONS') { res.status(204).send(''); return; }
    if (req.method !== 'POST') { res.status(405).json({ erro: 'use POST' }); return; }
    const db = admin.firestore();
    try {
      let u; try { u = await admin.auth().verifyIdToken(String(req.get('authorization') || '').replace(/^Bearer\s+/i, ''), true); } catch (e) { throw erroHttp(401, 'login', 'Entre na sua conta.'); }
      if (!u.email_verified && !(u.firebase && u.firebase.sign_in_provider === 'google.com')) throw erroHttp(403, 'email', 'Confirme seu e-mail para assinar.');
      const chave = process.env.ASAAS_API_KEY || '', url = process.env.ASAAS_URL || 'https://api-sandbox.asaas.com/v3';
      const deps = { gateway: chave ? gatewayAsaas(chave, url) : null, motivo: req.body && req.body.motivo };
      const acao = req.body && req.body.acao;
      if (acao === 'checkout') res.json(await checkout(db, u, req.body, deps));
      else if (acao === 'cancelar') res.json(await cancelar(db, u, deps));
      else if (acao === 'trocar') res.json(await trocar(db, u, req.body, deps));
      else if (acao === 'preco') { const id = String(req.body.plano || ''); if (!PADRAO[id]) throw erroHttp(400, 'plano', 'Plano inválido.'); const p = await plano(db, id), v = id === 'clinica' ? await vagas(db, u.uid) : { vet: 1, aux: 0 }, a = (await db.doc('planos/' + u.uid).get()).data() || {}; const dias = id !== 'clinica' ? Math.max(0, Math.round(+p.testeDias || 0)) : 0; res.json({ mensal: calcular(p, 'mensal', v), anual: calcular(p, 'anual', v), vagas: v, testeDias: dias > 0 && !a.testeUsado && !['ativa', 'cortesia'].includes(a.status) ? dias : 0 }); }
      else throw erroHttp(400, 'acao', 'Ação inválida.');
    } catch (e) {
      const st = e.status >= 400 && e.status < 600 ? e.status : 500;
      if (st === 500) console.error('vetcampAssinatura', e.message);
      res.status(st).json({ erro: e.codigo || 'erro', mensagem: st === 500 ? 'Erro inesperado.' : e.message });
    }
  });
}
module.exports = { checkout, cancelar, trocar, conciliar, calcular, vagas, plano, cpfOk, gatewayAsaas, criarFuncao, PADRAO };
