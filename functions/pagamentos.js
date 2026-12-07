// VetCamp: avisos (webhooks) da empresa de pagamento Asaas -> pagamentos/<id do pagamento> e planos/<conta>.
// Só liga quando ASAAS_WEBHOOK_TOKEN está configurado (segredo do GitHub, vira functions/.env na publicação).
// No Asaas: Integrações › Webhooks › URL = https://southamerica-east1-<projeto>.cloudfunctions.net/pagamentoAsaas,
// token de autenticação = o mesmo valor de ASAAS_WEBHOOK_TOKEN; na cobrança, "externalReference" = id da conta no VetCamp.
// Segurança: confere o token; cada evento é processado uma vez só (eventosPag/<id do evento>);
// um evento atrasado nunca desfaz um pagamento já confirmado; nada é marcado como pago sem a confirmação do Asaas.
const STATUS = {
  PAYMENT_CREATED: 'pendente', PAYMENT_UPDATED: 'pendente', PAYMENT_OVERDUE: 'pendente', PAYMENT_AWAITING_RISK_ANALYSIS: 'pendente',
  PAYMENT_CONFIRMED: 'pago', PAYMENT_RECEIVED: 'pago', PAYMENT_RECEIVED_IN_CASH: 'pago',
  PAYMENT_REPROVED_BY_RISK_ANALYSIS: 'recusado', PAYMENT_CREDIT_CARD_CAPTURE_REFUSED: 'recusado',
  PAYMENT_REFUNDED: 'reembolsado', PAYMENT_PARTIALLY_REFUNDED: 'reembolsado',
  PAYMENT_CHARGEBACK_REQUESTED: 'estornado', PAYMENT_CHARGEBACK_DISPUTE: 'estornado',
  PAYMENT_DELETED: 'cancelado'
};
// quanto "pesa" cada situação: um evento só pode levar o pagamento para uma situação de peso maior ou igual
const PESO = { pendente: 1, recusado: 2, cancelado: 2, pago: 3, reembolsado: 4, estornado: 4 };
const idOk = s => typeof s === 'string' && /^[A-Za-z0-9_-]{1,80}$/.test(s);
const data = s => (s ? Date.parse(s + (String(s).length === 10 ? 'T12:00:00-03:00' : '')) || 0 : 0);

async function processarEvento(db, ev, agora = Date.now()) {
  if (!ev || !idOk(ev.id) || !ev.payment || !idOk(ev.payment.id)) return { ok: false, motivo: 'evento inválido' };
  const novo = STATUS[ev.event];
  if (!novo) return { ok: true, motivo: 'evento ignorado' };
  const p = ev.payment, uid = String(p.externalReference || '');
  const evRef = db.doc('eventosPag/' + ev.id), pagRef = db.doc('pagamentos/' + p.id);
  return db.runTransaction(async tx => {
    if ((await tx.get(evRef)).exists) return { ok: true, motivo: 'duplicado' };
    const atual = await tx.get(pagRef), antes = atual.exists ? atual.data() : null;
    const planoRef = idOk(uid) ? db.doc('planos/' + uid) : null;
    const plano = planoRef ? await tx.get(planoRef) : null;
    tx.set(evRef, { evento: ev.event, pagamento: p.id, em: agora });
    if (antes && (PESO[novo] || 0) < (PESO[antes.status] || 0)) return { ok: true, motivo: 'evento antigo ignorado' };
    const d = { uid, valor: +p.value || 0, venc: data(p.dueDate), status: novo, forma: String(p.billingType || '').toLowerCase().slice(0, 30),
      origem: 'gateway', ref: p.id, atualizado: agora, motivo: ev.event };
    if (!antes) d.criado = agora;
    if (novo === 'pago') d.pagoEm = data(p.clientPaymentDate || p.paymentDate) || agora;
    tx.set(pagRef, d, { merge: true });
    if (planoRef && novo === 'pago' && !(antes && antes.status === 'pago')) {
      const pl = plano && plano.exists ? plano.data() : {};
      const ck = pl.checkout || null, ciclo = ck ? ck.ciclo : (pl.proxPlano && pl.proxPlano.ciclo) || pl.ciclo;
      const meses = ciclo === 'anual' ? 12 : 1, base = Math.max(pl.ate || 0, d.pagoEm), fim = new Date(base);
      fim.setMonth(fim.getMonth() + meses);
      tx.set(planoRef, { status: 'ativa', ate: fim.getTime(), atualizado: agora, gateway: 'asaas', gatewayId: String(p.subscription || p.id).slice(0, 80),
        ...(pl.inicio ? {} : { inicio: d.pagoEm }), ...(ck ? { plano: ck.plano, ciclo: ck.ciclo, valor: ck.ciclo === 'anual' ? Math.round(ck.total / 12 * 100) / 100 : ck.total, forma: ck.forma, checkout: null }
          : pl.proxPlano && pl.proxPlano.plano ? { plano: pl.proxPlano.plano, ciclo: pl.proxPlano.ciclo || pl.ciclo || 'mensal', valor: +pl.proxPlano.valor || pl.valor || d.valor, proxPlano: null }
          : { ...(pl.plano ? {} : { plano: 'pro' }), ...(pl.valor ? {} : { valor: d.valor }) }) }, { merge: true });
      tx.set(db.doc('planos/' + uid + '/hist/asaas-' + ev.id), { acao: 'pagamento confirmado', de: pl.status || '', para: 'ativa', valor: d.valor, em: agora, por: 'asaas', porEmail: 'Asaas' });
    }
    return { ok: true, motivo: 'processado', status: novo };
  });
}

function criarFuncao(functions, admin) {
  return functions.region('southamerica-east1').runWith({ maxInstances: 5, timeoutSeconds: 30 }).https.onRequest(async (req, res) => {
    const token = process.env.ASAAS_WEBHOOK_TOKEN || '';
    if (!token) { res.status(503).send('pagamentos desligados'); return; }
    if (req.method !== 'POST') { res.status(405).send('use POST'); return; }
    if (req.get('asaas-access-token') !== token) { res.status(401).send('token inválido'); return; }
    try { const r = await processarEvento(admin.firestore(), req.body); res.status(r.ok ? 200 : 400).json(r); }
    catch (e) { console.error('pagamentoAsaas', e.message); res.status(500).send('erro'); }
  });
}
module.exports = { processarEvento, criarFuncao, STATUS };
