// VetCamp: emissão de NFS-e (padrão nacional) por um provedor fiscal, sempre pelo servidor.
// O app nunca vê token, senha ou certificado. A nota só vira "autorizada" quando o emissor confirma.
// Idempotência: cada nota tem um id gerado no app; a referência enviada ao provedor é fixa por espaço + id,
// então repetir o pedido (falha de rede, toque duplo) nunca emite duas notas.
// Configuração (segredos do GitHub → functions/.env na publicação):
//   FISCAL_PROVEDOR   "focus" (Focus NFe). Vazio = emissão desligada ("não configurada" no app).
//   FOCUS_NFE_TOKEN   token da conta no provedor (a empresa do veterinário e o certificado A1 ficam cadastrados lá)
//   FISCAL_AMBIENTE   "homologacao" (padrão) ou "producao"
// Os nomes dos campos do provedor seguem a documentação pública da NFS-e Nacional da Focus NFe (/v2/nfsen) e
// PRECISAM ser validados em homologação antes de ligar a produção (cada município pode exigir campos a mais).
const crypto = require('crypto');
const erroHttp = (st, codigo, msg) => { const e = new Error(msg); e.status = st; e.codigo = codigo; return e; };
const so = s => String(s || '').replace(/\D/g, '');
const dinheiro = v => Math.round((+v || 0) * 100) / 100;
const txt = (v, max) => String(v == null ? '' : v).trim().slice(0, max);
function cpfOk(c) { c = so(c); if (c.length !== 11 || /^(\d)\1+$/.test(c)) return false; const dv = n => { let t = 0; for (let i = 0; i < n; i++) t += +c[i] * (n + 1 - i); const r = (t * 10) % 11; return r === 10 ? 0 : r; }; return dv(9) === +c[9] && dv(10) === +c[10]; }
function cnpjOk(c) { c = so(c); if (c.length !== 14 || /^(\d)\1+$/.test(c)) return false; const dv = n => { const p = n === 12 ? [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2] : [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]; let t = 0; for (let i = 0; i < n; i++) t += +c[i] * p[i]; const r = t % 11; return r < 2 ? 0 : 11 - r; }; return dv(12) === +c[12] && dv(13) === +c[13]; }
const docOk = d => { const s = so(d); return s.length === 11 ? cpfOk(s) : s.length === 14 ? cnpjOk(s) : false; };
const PAPEIS_FIN = ['dono', 'financeiro'];

/* espaço de quem chama: pessoal (data/users/<uid>/samvet) ou clínica (só dono, financeiro ou veterinário com acesso ao financeiro) */
async function espacoDe(db, uid, espaco) {
  const cid = espaco && typeof espaco.cid === 'string' ? espaco.cid : '';
  if (!cid) return { base: `data/users/${uid}/samvet`, chave: 'u' + uid };
  if (!/^[A-Za-z0-9_-]{1,64}$/.test(cid)) throw erroHttp(400, 'espaco', 'Clínica inválida.');
  const m = await db.doc(`clinicas/${cid}/membros/${uid}`).get();
  const d = m.exists ? m.data() : null;
  if (!d || d.ativo === false || d.status === 'suspenso') throw erroHttp(403, 'acesso', 'Você não faz parte desta clínica.');
  if (!(PAPEIS_FIN.includes(d.papel) || (d.papel === 'veterinario' && d.verFinanceiro))) throw erroHttp(403, 'acesso', 'Seu papel na clínica não permite emitir notas.');
  return { base: `clinicas/${cid}/app/samvet`, chave: 'c' + cid };
}
// referência curta e estável para o provedor (letras e números), única por espaço + nota
const refDe = (chave, id) => 'vc' + crypto.createHash('sha256').update(chave + '/' + id).digest('hex').slice(0, 28);

/* validação do pedido: o prestador vem SEMPRE do perfil fiscal salvo no banco, nunca do app */
function montarNota(perfil, nota) {
  const f = perfil || {}, falta = [];
  if (!['pf', 'pj'].includes(f.tipo)) falta.push('tipo de atuação');
  if (!docOk(f.doc) || (f.tipo === 'pj' && so(f.doc).length !== 14) || (f.tipo === 'pf' && so(f.doc).length !== 11)) falta.push('CPF/CNPJ do prestador');
  if (!f.im) falta.push('inscrição municipal');
  if (!/^\d{7}$/.test(so(f.ibge))) falta.push('código IBGE do município');
  if (!f.ctn) falta.push('código de tributação nacional');
  if (!f.regime) falta.push('regime tributário');
  if (falta.length) throw erroHttp(400, 'perfil', 'Complete seus dados fiscais: ' + falta.join(', ') + '.');
  const n = nota || {}, t = n.tomador || {}, s = n.servico || {}, v = n.valores || {};
  const tom = { nome: txt(t.nome, 150), doc: so(t.doc), email: txt(t.email, 120), tel: txt(t.tel, 30), end: txt(t.end, 200), cep: so(t.cep), ibge: so(t.ibge) };
  if (!tom.nome) throw erroHttp(400, 'tomador', 'Informe o nome do cliente.');
  if (!docOk(tom.doc)) throw erroHttp(400, 'tomador', 'CPF ou CNPJ do cliente inválido.');
  if (tom.email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(tom.email)) throw erroHttp(400, 'tomador', 'E-mail do cliente inválido.');
  const serv = { data: /^\d{4}-\d{2}-\d{2}$/.test(s.data) ? s.data : new Date().toISOString().slice(0, 10), tipo: txt(s.tipo, 80), desc: txt(s.desc, 2000) };
  if (!serv.desc) throw erroHttp(400, 'servico', 'Descreva o serviço.');
  const val = { servico: dinheiro(v.servico), desconto: dinheiro(v.desconto), deducoes: dinheiro(v.deducoes) };
  if (!(val.servico > 0) || val.servico > 1e7) throw erroHttp(400, 'valor', 'Valor do serviço inválido.');
  if (val.desconto < 0 || val.desconto >= val.servico) throw erroHttp(400, 'valor', 'Desconto inválido.');
  if (val.deducoes < 0 || val.deducoes > val.servico - val.desconto) throw erroHttp(400, 'valor', 'Deduções inválidas.');
  val.liquido = dinheiro(val.servico - val.desconto);
  const vinc = n.vinc || {}, an = n.animal || {};
  return {
    tomador: tom, servico: serv, valores: val, infoTrib: txt(n.infoTrib, 1000),
    animal: { id: txt(an.id, 64), nome: txt(an.nome, 120) },
    vinc: { pacId: txt(vinc.pacId, 64), finIds: (Array.isArray(vinc.finIds) ? vinc.finIds : []).slice(0, 40).map(x => txt(x, 64)) },
    substitui: txt(n.substitui, 64),
    prestador: { tipo: f.tipo, nome: txt(f.nome, 150), doc: so(f.doc), im: txt(f.im, 30), ibge: so(f.ibge), regime: f.regime, ctn: txt(f.ctn, 20), cmun: txt(f.cmun, 20) }
  };
}

/* ---------- provedor: Focus NFe (NFS-e Nacional) ---------- */
const SIMPLES = { simples: 3, presumido: 1, real: 1, autonomo: 1 }; // opção pelo Simples (a confirmar em homologação)
function payloadFocus(x) {
  const p = x.prestador, t = x.tomador;
  const b = {
    data_emissao: new Date().toISOString(),
    data_competencia: x.servico.data,
    codigo_municipio_emissora: p.ibge,
    inscricao_municipal_prestador: p.im,
    codigo_opcao_simples_nacional: SIMPLES[p.regime] || 1,
    razao_social_tomador: t.nome,
    email_tomador: t.email || undefined,
    telefone_tomador: so(t.tel) || undefined,
    codigo_municipio_prestacao: p.ibge,
    codigo_tributacao_nacional_iss: p.ctn,
    codigo_tributacao_municipal_iss: p.cmun || undefined,
    descricao_servico: x.servico.desc,
    valor_servico: x.valores.servico,
    valor_desconto_incondicionado: x.valores.desconto || undefined,
    valor_deducoes: x.valores.deducoes || undefined,
    informacoes_complementares: x.infoTrib || undefined
  };
  if (p.doc.length === 14) b.cnpj_prestador = p.doc; else b.cpf_prestador = p.doc;
  if (t.doc.length === 14) b.cnpj_tomador = t.doc; else b.cpf_tomador = t.doc;
  if (t.cep) b.cep_tomador = t.cep;
  if (t.ibge) b.codigo_municipio_tomador = t.ibge;
  if (t.end) b.logradouro_tomador = t.end;
  return JSON.parse(JSON.stringify(b));
}
// status da Focus → status do VetCamp
function statusFocus(j) {
  const s = String(j && j.status || '');
  if (s === 'autorizado') return 'autorizada';
  if (s === 'cancelado') return 'cancelada';
  if (s === 'erro_autorizacao' || s === 'negado') return 'rejeitada';
  if (s === 'processando_autorizacao') return 'processando';
  return s ? 'processando' : 'erro';
}
function mensagemFocus(j) {
  if (!j) return '';
  if (Array.isArray(j.erros) && j.erros.length) return j.erros.map(e => [e.codigo, e.mensagem].filter(Boolean).join(': ')).join(' | ').slice(0, 900);
  return txt(j.mensagem_sefaz || j.mensagem || '', 900);
}
function provedorFocus(token, ambiente, fetchFn = fetch) {
  const base = ambiente === 'producao' ? 'https://api.focusnfe.com.br' : 'https://homologacao.focusnfe.com.br';
  const auth = 'Basic ' + Buffer.from(token + ':').toString('base64');
  const req = async (met, caminho, corpo) => {
    const ctl = new AbortController(), tm = setTimeout(() => ctl.abort(), 25000);
    try {
      const r = await fetchFn(base + caminho, { method: met, headers: { Authorization: auth, 'Content-Type': 'application/json', 'User-Agent': 'VetCamp' }, body: corpo ? JSON.stringify(corpo) : undefined, signal: ctl.signal });
      const j = await r.json().catch(() => ({}));
      return { http: r.status, j };
    } catch (e) { return { http: 0, j: { mensagem: 'sem resposta do emissor' } }; } finally { clearTimeout(tm); }
  };
  const ler = j => ({ status: statusFocus(j), numero: txt(j.numero, 30), codVerif: txt(j.codigo_verificacao, 60), protocolo: txt(j.numero_dps || j.protocolo || '', 60), dataEmissao: txt(j.data_emissao, 30).slice(0, 10), urlPdf: txt(j.url_danfse || j.url || '', 600), urlXml: txt(j.caminho_xml_nota_fiscal ? (/^https?:/.test(j.caminho_xml_nota_fiscal) ? j.caminho_xml_nota_fiscal : base + j.caminho_xml_nota_fiscal) : '', 600), mensagem: mensagemFocus(j) });
  return {
    nome: 'focus', ambiente,
    async emitir(ref, x) {
      const r = await req('POST', '/v2/nfsen?ref=' + encodeURIComponent(ref), payloadFocus(x));
      if (r.http === 0 || r.http >= 500) return { status: 'erro', mensagem: 'O emissor não respondeu. Tente de novo: a mesma nota não é emitida duas vezes.' };
      // referência já usada (pedido repetido): vale o que o emissor já tem
      if (r.http === 422 && /ja.*(existe|utilizad)|already/i.test(JSON.stringify(r.j))) return this.consultar(ref);
      if (r.http >= 400) return { status: 'rejeitada', mensagem: mensagemFocus(r.j) || 'Pedido recusado pelo emissor (' + r.http + ').' };
      return ler(r.j);
    },
    async consultar(ref) {
      const r = await req('GET', '/v2/nfsen/' + encodeURIComponent(ref));
      if (r.http === 0 || r.http >= 500) return { status: 'erro', mensagem: 'O emissor não respondeu à consulta.' };
      if (r.http === 404) return { status: 'erro', mensagem: 'O emissor não encontrou esta nota.' };
      return ler(r.j);
    },
    async cancelar(ref, justificativa) {
      const r = await req('DELETE', '/v2/nfsen/' + encodeURIComponent(ref), { justificativa });
      if (r.http === 0 || r.http >= 500) return { status: 'cancelamento', mensagem: 'O emissor não respondeu. Consulte a situação mais tarde.' };
      if (r.http >= 400) return { status: 'autorizada', mensagem: 'Cancelamento recusado: ' + (mensagemFocus(r.j) || r.http) };
      const s = statusFocus(r.j); return { status: s === 'cancelada' ? 'cancelada' : 'cancelamento', mensagem: mensagemFocus(r.j) };
    }
  };
}
function provedorDoAmbiente(env = process.env, fetchFn) {
  const p = String(env.FISCAL_PROVEDOR || '').toLowerCase(), amb = env.FISCAL_AMBIENTE === 'producao' ? 'producao' : 'homologacao';
  if (p === 'focus' && env.FOCUS_NFE_TOKEN) return provedorFocus(env.FOCUS_NFE_TOKEN, amb, fetchFn);
  return null;
}

const evento = (ev, obs) => ({ t: new Date().toISOString(), ev, ...(obs ? { obs: String(obs).slice(0, 600) } : {}) });
const FINAIS_OK = ['autorizada', 'processando', 'cancelamento', 'cancelada'];

/* ações */
async function emitir(db, admin, u, corpo, prov) {
  if (!prov) throw erroHttp(409, 'nao-configurado', 'Emissão fiscal ainda não configurada. Configure sua integração para começar a emitir notas.');
  const id = String(corpo.id || '');
  if (!/^[A-Za-z0-9_-]{6,64}$/.test(id)) throw erroHttp(400, 'id', 'Pedido inválido.');
  const esp = await espacoDe(db, u.uid, corpo.espaco);
  const perfil = (await db.doc(esp.base + '/config/fiscal').get()).data();
  const x = montarNota(perfil, corpo.nota);
  const ref = db.doc(esp.base + '/notas/' + id), refProv = refDe(esp.chave, id);
  // trava: só um pedido por nota por vez; nota já autorizada ou em processamento não é reenviada
  const ja = await db.runTransaction(async tr => {
    const s = await tr.get(ref);
    if (s.exists) {
      const d = s.data();
      if (FINAIS_OK.includes(d.status)) return d;
      if (d.status === 'aguardando' && Date.now() - Date.parse(d.atualizadoEm || 0) < 60000) return d;
      tr.update(ref, { ...x, status: 'aguardando', atualizadoEm: new Date().toISOString(), eventos: admin.firestore.FieldValue.arrayUnion(evento('reenvio solicitado')) });
      return null;
    }
    tr.set(ref, { ...x, status: 'aguardando', ref: refProv, provedor: prov.nome, ambiente: prov.ambiente, por: u.uid, criado: new Date().toISOString(), atualizadoEm: new Date().toISOString(), eventos: [evento('pedido de emissão recebido')] });
    return null;
  });
  if (ja) return { id, status: ja.status, numero: ja.numero || '' };
  const r = await prov.emitir(refProv, x);
  const upd = { status: r.status, atualizadoEm: new Date().toISOString(), eventos: admin.firestore.FieldValue.arrayUnion(evento(r.status === 'autorizada' ? 'autorizada pelo emissor' : r.status === 'rejeitada' ? 'rejeitada' : r.status === 'erro' ? 'erro de comunicação' : 'em processamento', r.mensagem)) };
  for (const k of ['numero', 'codVerif', 'protocolo', 'dataEmissao', 'urlPdf', 'urlXml', 'mensagem']) if (r[k]) upd[k] = r[k];
  await ref.update(upd);
  if (r.status === 'autorizada' && x.substitui) await db.doc(esp.base + '/notas/' + x.substitui).update({ substituidaPor: id, eventos: admin.firestore.FieldValue.arrayUnion(evento('reemitida como nova nota', id)) }).catch(() => {});
  return { id, status: r.status, numero: r.numero || '', mensagem: r.mensagem || '' };
}
async function consultar(db, admin, u, corpo, prov) {
  if (!prov) throw erroHttp(409, 'nao-configurado', 'Emissão fiscal ainda não configurada.');
  const esp = await espacoDe(db, u.uid, corpo.espaco), id = String(corpo.id || '');
  if (!/^[A-Za-z0-9_-]{6,64}$/.test(id)) throw erroHttp(400, 'id', 'Pedido inválido.');
  const ref = db.doc(esp.base + '/notas/' + id), s = await ref.get();
  if (!s.exists) throw erroHttp(404, 'nota', 'Nota não encontrada.');
  const d = s.data(), r = await prov.consultar(d.ref);
  if (r.status === 'erro') return { id, status: d.status, mensagem: r.mensagem };
  const upd = { status: r.status, atualizadoEm: new Date().toISOString() };
  for (const k of ['numero', 'codVerif', 'protocolo', 'dataEmissao', 'urlPdf', 'urlXml', 'mensagem']) if (r[k]) upd[k] = r[k];
  if (r.status !== d.status) upd.eventos = admin.firestore.FieldValue.arrayUnion(evento('situação: ' + r.status, r.mensagem));
  await ref.update(upd);
  return { id, status: r.status, numero: r.numero || d.numero || '' };
}
async function cancelar(db, admin, u, corpo, prov) {
  if (!prov) throw erroHttp(409, 'nao-configurado', 'Emissão fiscal ainda não configurada.');
  const esp = await espacoDe(db, u.uid, corpo.espaco), id = String(corpo.id || ''), just = txt(corpo.justificativa, 255);
  if (!/^[A-Za-z0-9_-]{6,64}$/.test(id)) throw erroHttp(400, 'id', 'Pedido inválido.');
  if (just.length < 15) throw erroHttp(400, 'justificativa', 'A justificativa precisa de pelo menos 15 caracteres.');
  const ref = db.doc(esp.base + '/notas/' + id), s = await ref.get();
  if (!s.exists) throw erroHttp(404, 'nota', 'Nota não encontrada.');
  if (s.data().status !== 'autorizada') throw erroHttp(409, 'status', 'Só nota autorizada pode ser cancelada.');
  await ref.update({ status: 'cancelamento', eventos: admin.firestore.FieldValue.arrayUnion(evento('cancelamento solicitado', just)) });
  const r = await prov.cancelar(s.data().ref, just);
  await ref.update({ status: r.status, atualizadoEm: new Date().toISOString(), ...(r.mensagem ? { mensagem: r.mensagem } : {}), eventos: admin.firestore.FieldValue.arrayUnion(evento(r.status === 'cancelada' ? 'cancelada pelo emissor' : r.status === 'autorizada' ? 'cancelamento recusado' : 'cancelamento em análise', r.mensagem)) });
  return { id, status: r.status, mensagem: r.mensagem || '' };
}

const ORIGENS = ['https://vetcamp.web.app', 'https://vetcamp-1704e.web.app', 'https://vetcamp-1704e.firebaseapp.com', 'https://vetcamp.com.br', 'https://www.vetcamp.com.br'];
function criarFuncao(functions, admin) {
  return functions.region('southamerica-east1').runWith({ maxInstances: 5, timeoutSeconds: 60 }).https.onRequest(async (req, res) => {
    const o = req.get('origin') || '';
    if (ORIGENS.includes(o) || /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(o)) { res.set('Access-Control-Allow-Origin', o); res.set('Vary', 'Origin'); res.set('Access-Control-Allow-Headers', 'Authorization, Content-Type'); res.set('Access-Control-Allow-Methods', 'POST, OPTIONS'); }
    if (req.method === 'OPTIONS') { res.status(204).send(''); return; }
    if (req.method !== 'POST') { res.status(405).json({ erro: 'use POST' }); return; }
    const db = admin.firestore();
    try {
      let u; try { u = await admin.auth().verifyIdToken(String(req.get('authorization') || '').replace(/^Bearer\s+/i, ''), true); } catch (e) { throw erroHttp(401, 'login', 'Entre na sua conta.'); }
      const prov = provedorDoAmbiente();
      const b = req.body || {}, acao = b.acao;
      if (acao === 'status') res.json({ configurado: !!prov, ambiente: prov ? prov.ambiente : null });
      else if (acao === 'emitir') { if (!u.email_verified && !(u.firebase && u.firebase.sign_in_provider === 'google.com')) throw erroHttp(403, 'email', 'Confirme seu e-mail para emitir notas.'); res.json(await emitir(db, admin, u, b, prov)); }
      else if (acao === 'consultar') res.json(await consultar(db, admin, u, b, prov));
      else if (acao === 'cancelar') res.json(await cancelar(db, admin, u, b, prov));
      else throw erroHttp(400, 'acao', 'Ação inválida.');
    } catch (e) {
      const st = e.status >= 400 && e.status < 600 ? e.status : 500;
      if (st === 500) console.error('vetcampFiscal', e.message);
      res.status(st).json({ erro: e.codigo || 'erro', mensagem: st === 500 ? 'Erro inesperado. Nada foi emitido em dobro: tente de novo.' : e.message });
    }
  });
}
module.exports = { criarFuncao, emitir, consultar, cancelar, montarNota, payloadFocus, statusFocus, provedorFocus, provedorDoAmbiente, espacoDe, refDe, docOk };
