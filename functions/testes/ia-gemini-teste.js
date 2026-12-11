// Testa o provedor Gemini do Estagiário IA com respostas simuladas (não usa chave real nem internet).
// Rodar: node functions/testes/ia-gemini-teste.js
const ia = require('../ia.js');
const ok = [], er = []; const chk = (n, c, x) => (c ? ok : er).push(n + (c ? '' : ' FALHOU ' + JSON.stringify(x === undefined ? '' : x).slice(0, 300)));
const cfg = { ...ia.CONFIG_PADRAO };
const resposta = (obj, st = 200) => ({ ok: st < 300, status: st, text: async () => JSON.stringify(obj) });
const jsonModelo = { intencao: 'consulta', resposta: 'Ok' };
const respGemini = { candidates: [{ content: { parts: [{ text: JSON.stringify(jsonModelo) }] }, finishReason: 'STOP' }], usageMetadata: { promptTokenCount: 1000, candidatesTokenCount: 200, thoughtsTokenCount: 50 } };
(async () => {
  // 1) caminho feliz: API do Gemini, chave no cabeçalho, JSON pedido
  let chamadas = [];
  let g = ia.provedorGemini('CHAVE-TESTE', async (url, opt) => { chamadas.push({ url, opt }); return resposta(respGemini); });
  let r = await g.interpretar('cavalo com cólica', { hoje: '2026-12-11' }, cfg);
  chk('interpreta e devolve o JSON', r.json.intencao === 'consulta', r);
  chk('usa a API do Gemini com o modelo padrão', /generativelanguage\.googleapis\.com\/v1beta\/models\/gemini-flash-latest:generateContent$/.test(chamadas[0].url), chamadas[0].url);
  chk('chave vai no cabeçalho, nunca no endereço', chamadas[0].opt.headers['x-goog-api-key'] === 'CHAVE-TESTE' && !chamadas[0].url.includes('CHAVE'));
  const corpo = JSON.parse(chamadas[0].opt.body);
  chk('pede resposta em JSON com as instruções do VetCamp', corpo.generationConfig.responseMimeType === 'application/json' && corpo.systemInstruction.parts[0].text.includes('FORMATO DA RESPOSTA'));
  chk('conta tokens (entrada, saída + raciocínio) e preço do Gemini', r.tokIn === 1000 && r.tokOut === 250 && r.precoIn === cfg.precoGeminiEntradaM && r.precoOut === cfg.precoGeminiSaidaM, r);
  // 2) modelo recusado (404) usa o modelo de reserva
  chamadas = [];
  g = ia.provedorGemini('K', async (url, opt) => { chamadas.push(url); return url.includes('gemini-flash-latest') ? resposta({ error: { message: 'not found' } }, 404) : resposta(respGemini); });
  r = await g.interpretar('x', { hoje: '2026-12-11' }, cfg);
  chk('modelo recusado: usa o de reserva', r.json.intencao === 'consulta' && chamadas.some(u => u.includes('gemini-2.5-flash')), chamadas);
  // 3) chave do Vertex AI (modo expresso): a API do Gemini recusa e o Vertex aceita
  chamadas = [];
  g = ia.provedorGemini('K', async (url) => { chamadas.push(url); return url.includes('generativelanguage') ? resposta({ error: { message: 'API key not valid' } }, 400) : resposta(respGemini); });
  r = await g.interpretar('x', { hoje: '2026-12-11' }, cfg);
  chk('chave do Vertex AI também funciona', r.json.intencao === 'consulta' && chamadas.some(u => u.startsWith('https://aiplatform.googleapis.com/v1/publishers/google/models/')), chamadas);
  // e da próxima vez já vai direto no endereço que funcionou
  chamadas = []; await g.interpretar('x', { hoje: '2026-12-11' }, cfg);
  chk('lembra o endereço que funcionou', chamadas.length === 1 && chamadas[0].includes('aiplatform'), chamadas);
  // 4) limite do Google (429) não fica tentando
  chamadas = [];
  g = ia.provedorGemini('K', async (url) => { chamadas.push(url); return resposta({ error: {} }, 429); });
  try { await g.interpretar('x', { hoje: '2026-12-11' }, cfg); chk('429 vira erro', false) } catch (e) { chk('429 vira erro sem insistir', e.status === 429 && chamadas.length === 1, chamadas) }
  // 5) resposta bloqueada vira mensagem educada
  g = ia.provedorGemini('K', async () => resposta({ promptFeedback: { blockReason: 'SAFETY' }, usageMetadata: {} }));
  r = await g.interpretar('x', { hoje: '2026-12-11' }, cfg); chk('resposta bloqueada vira conversa', r.json.intencao === 'conversa');
  // 6) transcrição de áudio
  let corpoAudio;
  g = ia.provedorGemini('K', async (url, opt) => { corpoAudio = JSON.parse(opt.body); return resposta({ candidates: [{ content: { parts: [{ text: ' Cavalo com claudicação no membro anterior direito. ' }] } }] }) });
  r = await g.transcrever(Buffer.from('AUDIO'), 'audio/webm;codecs=opus', cfg);
  chk('transcreve o áudio', r.texto === 'Cavalo com claudicação no membro anterior direito.', r);
  chk('áudio vai em base64 com o tipo certo', corpoAudio.contents[0].parts[1].inline_data.mime_type === 'audio/webm' && corpoAudio.contents[0].parts[1].inline_data.data === Buffer.from('AUDIO').toString('base64'));
  // 7) combinação: só Gemini configurado (texto e áudio)
  const so = ia.provedorCombinado(null, null, { interpretar: async () => ({ json: { intencao: 'g' } }), transcrever: async () => ({ texto: 'g' }) });
  chk('só com o Gemini: interpreta', (await so.interpretar('x', {}, cfg)).json.intencao === 'g');
  chk('só com o Gemini: transcreve', (await so.transcrever(Buffer.from('a'), 'audio/webm', cfg)).texto === 'g');
  // ordem: provedorTexto escolhe; falha passa para o próximo
  const mk = (n, falha) => ({ interpretar: async () => { if (falha) throw new Error(n + ' caiu'); return { json: { intencao: n } } } });
  chk('automático: Claude primeiro', (await ia.provedorCombinado(mk('claude'), mk('openai'), mk('gemini')).interpretar('x', {}, { provedorTexto: 'auto' })).json.intencao === 'claude');
  chk('escolhido "gemini": Gemini primeiro', (await ia.provedorCombinado(mk('claude'), mk('openai'), mk('gemini')).interpretar('x', {}, { provedorTexto: 'gemini' })).json.intencao === 'gemini');
  chk('Gemini falha: usa o próximo', (await ia.provedorCombinado(null, mk('openai'), mk('gemini', 1)).interpretar('x', {}, { provedorTexto: 'gemini' })).json.intencao === 'openai');
  chk('sem nenhuma chave: sem provedor', ia.provedorCombinado(null, null, null) === null);
  console.log('Gemini: ' + ok.length + ' ok'); er.forEach(e => console.log(' ✗ ' + e)); process.exit(er.length ? 1 : 0);
})();
