// VetCamp: medição de visitas do site (primeira parte, sem serviço de terceiros e sem dados pessoais).
// O navegador manda eventos curtos (página vista, etapa do funil, tempo na página, erro do app).
// Aqui viram contadores por dia em analytics/<AAAA-MM-DD>, presença em online/<sessão> (visitantes agora)
// e erros agrupados em erros/<código>. Não guarda IP, nome, e-mail nem nada digitado pela pessoa.
// Os números só existem a partir do primeiro evento recebido (admin/analytics.inicio): nada é preenchido para trás.

const PAGINAS = ['inicio', 'planos', 'cadastro', 'login', 'app', 'pagamento', 'privacidade', 'portal'];
const ETAPAS = ['visita', 'planos', 'cadClique', 'cadInicio', 'cadFim', 'assinInicio', 'assinFim'];
const FONTES = ['google', 'instagram', 'facebook', 'whatsapp', 'buscadores', 'links', 'direto', 'campanha'];
const TIPOS = ['pv', 'ev', 'hb', 'sair', 'erro'];
const DIA = 864e5;

// dia e hora no horário de Brasília
const diaBR = t => new Date(t - 3 * 3600e3).toISOString().slice(0, 10);
const horaBR = t => new Date(t - 3 * 3600e3).toISOString().slice(11, 13);
const id = s => (typeof s === 'string' && /^[A-Za-z0-9_-]{8,40}$/.test(s) ? s : null);
const um = (v, lista) => (lista.includes(v) ? v : null);

// aparelho, navegador e sistema a partir do User-Agent (só a categoria, nunca a versão completa)
function aparelho(ua) {
  ua = String(ua || '');
  const disp = /iPad|Tablet|PlayBook|Silk|(Android(?!.*Mobile))/i.test(ua) ? 'tablet' : /Mobi|iPhone|iPod|Android/i.test(ua) ? 'celular' : 'computador';
  const nav = /Edg\//.test(ua) ? 'Edge' : /OPR\/|Opera/.test(ua) ? 'Opera' : /SamsungBrowser/.test(ua) ? 'Samsung Internet' : /Firefox|FxiOS/.test(ua) ? 'Firefox'
    : /Chrome|CriOS/.test(ua) ? 'Chrome' : /Safari/.test(ua) ? 'Safari' : 'Outro';
  const so = /Windows/.test(ua) ? 'Windows' : /Android/.test(ua) ? 'Android' : /iPhone|iPad|iPod/.test(ua) ? 'iOS' : /Mac OS X|Macintosh/.test(ua) ? 'macOS' : /Linux|CrOS/.test(ua) ? 'Linux' : 'Outro';
  const robo = /bot|crawl|spider|slurp|headless|lighthouse|preview|facebookexternalhit|WhatsApp\//i.test(ua);
  return { disp, nav, so, robo };
}

// limite simples por endereço (por instância): evita que alguém infle os números ou gaste o servidor
const JANELA = new Map();
function limite(chave, max, agora) {
  const j = JANELA.get(chave);
  if (!j || agora - j.t > 60e3) { JANELA.set(chave, { t: agora, n: 1 }); if (JANELA.size > 5000) JANELA.clear(); return true; }
  return ++j.n <= max;
}

function validar(c) {
  if (!c || typeof c !== 'object') return null;
  const tipo = um(c.t, TIPOS), vid = id(c.v), sid = id(c.s);
  if (!tipo || !vid || !sid) return null;
  const e = { tipo, vid, sid, pag: um(c.p, PAGINAS), fonte: um(c.f, FONTES) || 'direto', novo: c.nv === 1, sessaoNova: c.ns === 1, logado: c.l === 1 };
  if (tipo === 'pv' && !e.pag) return null;
  if (tipo === 'ev') { e.etapa = um(c.e, ETAPAS); if (!e.etapa) return null; }
  if (tipo === 'pv' || tipo === 'sair') { e.ant = um(c.a, PAGINAS); e.dur = Math.max(0, Math.min(30 * 60e3, Math.round(+c.d || 0))); }
  if (tipo === 'sair') e.ant = e.pag;
  if (tipo === 'erro') { e.msg = String(c.m || '').replace(/[\u0000-\u001f]/g, ' ').replace(/https?:\/\/\S+/g, '(link)').replace(/[\w.+-]+@[\w-]+\.[\w.]+/g, '(e-mail)').slice(0, 180); if (!e.msg) return null; }
  return e;
}

// grava um evento (deps: db, inc, agora, aparelho)
async function registrar(db, e, deps) {
  const agora = deps.agora || Date.now(), d = diaBR(agora), inc = deps.inc, ap = deps.aparelho || { disp: 'computador', nav: 'Outro', so: 'Outro' };
  const ref = db.doc('analytics/' + d);
  // marca o início da coleta uma única vez
  const est = deps.estado || {};
  if (!est.inicioMarcado) { await db.doc('admin/analytics').create({ inicio: agora }).catch(() => {}); est.inicioMarcado = true; }
  // presença (visitantes agora): um documento por aba aberta, atualizado a cada minuto
  if (e.tipo !== 'erro') await db.doc('online/' + e.sid).set({ em: agora, p: e.pag || 'app', disp: ap.disp, fonte: e.fonte, logado: e.logado }, { merge: true });
  if (e.tipo === 'hb') return 'ok';
  const up = { atualizado: agora };
  const soma = (k, n = 1) => { up[k] = inc(n); };
  if (e.tipo === 'erro') {
    const cod = require('crypto').createHash('sha1').update(e.msg).digest('hex').slice(0, 16);
    await db.doc('erros/' + cod).set({ msg: e.msg, pag: e.pag || '', n: inc(1), ultimo: agora, dias: { [d]: inc(1) } }, { merge: true });
    soma('erros');
    await ref.set(expandir(up), { merge: true });
    return 'ok';
  }
  if (e.tipo === 'pv') {
    soma('pv'); soma('pag.' + e.pag); soma('hora.' + horaBR(agora));
    if (e.ant && e.dur) { soma('tempo.' + e.ant + '.ms', e.dur); soma('tempo.' + e.ant + '.n'); }
  }
  if (e.tipo === 'sair') { soma('saida.' + e.pag); if (e.dur) { soma('tempo.' + e.pag + '.ms', e.dur); soma('tempo.' + e.pag + '.n'); } }
  if (e.tipo === 'pv' && e.sessaoNova) { soma('visitas'); soma('fonte.' + e.fonte); soma('disp.' + ap.disp); soma('nav.' + ap.nav.replace(/\W/g, '_')); soma('so.' + ap.so); }
  // visitante único do dia e funil (cada pessoa conta uma vez por etapa por dia)
  const etapa = e.tipo === 'ev' ? e.etapa : e.tipo === 'pv' ? (e.pag === 'planos' ? 'planos' : 'visita') : null;
  if (etapa || e.tipo === 'pv') {
    const vref = db.doc('visitantes/' + d + '_' + e.vid), vs = await vref.get(), v = vs.exists ? vs.data() : null, f = (v && v.f) || {};
    const mud = {};
    if (!v) { soma('unicos'); soma(e.novo ? 'novos' : 'recorrentes'); mud.em = agora; }
    const marcar = k => { if (!f[k]) { soma('funil.' + k); mud['f.' + k] = true; f[k] = true; } };
    if (e.tipo === 'pv') marcar('visita');
    if (etapa && etapa !== 'visita') marcar(etapa);
    if (Object.keys(mud).length) await vref.set({ dia: d, em: (v && v.em) || agora, f }, { merge: true });
  }
  await ref.set(expandir(up), { merge: true });
  return 'ok';
}
// "a.b.c": v  →  { a: { b: { c: v } } } (set com merge não entende caminho com ponto)
function expandir(o) {
  const r = {};
  for (const [k, v] of Object.entries(o)) { const p = k.split('.'); let x = r; p.slice(0, -1).forEach(s => { x = x[s] = x[s] || {}; }); x[p[p.length - 1]] = v; }
  return r;
}

const ORIGENS = ['https://vetcamp.web.app', 'https://vetcamp-1704e.web.app', 'https://vetcamp-1704e.firebaseapp.com', 'https://vetcamp.com.br', 'https://www.vetcamp.com.br'];
function origemOk(o) {
  const extra = String(process.env.SITE_URL || '').replace(/\/$/, '');
  return ORIGENS.includes(o) || (extra && (o === extra || o === extra.replace('://', '://www.'))) || /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(o);
}

function criarHandler(admin, deps = {}) {
  const estado = {}; // guarda só o que vale para a instância inteira (início da coleta já marcado)
  return async (req, res) => {
    const o = req.get('origin') || '';
    if (origemOk(o)) { res.set('Access-Control-Allow-Origin', o); res.set('Vary', 'Origin'); res.set('Access-Control-Allow-Methods', 'POST, OPTIONS'); res.set('Access-Control-Allow-Headers', 'Content-Type'); }
    if (req.method === 'OPTIONS') { res.status(204).send(''); return; }
    if (req.method !== 'POST' || !origemOk(o)) { res.status(204).send(''); return; }
    const agora = Date.now();
    const ip = String(req.get('x-forwarded-for') || req.ip || '').split(',')[0].trim();
    if (!limite(ip, 90, agora)) { res.status(204).send(''); return; }
    let corpo = req.body;
    if (typeof corpo === 'string' || Buffer.isBuffer(corpo)) { const t = String(corpo); if (t.length > 2048) { res.status(204).send(''); return; } try { corpo = JSON.parse(t); } catch (e) { corpo = null; } }
    const lista = Array.isArray(corpo) ? corpo.slice(0, 10) : [corpo];
    const ap = aparelho(req.get('user-agent'));
    if (ap.robo) { res.status(204).send(''); return; }
    const db = (deps.db || admin.firestore());
    const inc = deps.inc || (n => admin.firestore.FieldValue.increment(n));
    try {
      for (const c of lista) { const e = validar(c); if (e) await registrar(db, e, { inc, agora, aparelho: ap, estado }); }
    } catch (e) { console.error('vetcampEvento', e.message); }
    res.status(204).send('');
  };
}
function criarFuncao(functions, admin) {
  return functions.region('southamerica-east1').runWith({ maxInstances: 5, timeoutSeconds: 20, memory: '256MB' }).https.onRequest(criarHandler(admin));
}

module.exports = { criarFuncao, criarHandler, registrar, validar, aparelho, diaBR, expandir, PAGINAS, ETAPAS, FONTES, DIA };
