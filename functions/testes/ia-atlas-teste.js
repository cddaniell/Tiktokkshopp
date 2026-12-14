// Testa o modo Atlas 3D do Estagiário IA com respostas simuladas (sem chave real nem internet).
// Rodar: node functions/testes/ia-atlas-teste.js
const ia = require('../ia.js');
const ok = [], er = []; const chk = (n, c, x) => (c ? ok : er).push(n + (c ? '' : ' FALHOU ' + JSON.stringify(x === undefined ? '' : x).slice(0, 300)));
const cfg = { ...ia.CONFIG_PADRAO };
const resposta = (obj, st = 200) => ({ ok: st < 300, status: st, text: async () => JSON.stringify(obj), json: async () => obj });
const CAT = ia.limpaCatalogo([
  { id: 'eq_jugular', nome: 'Veia jugular externa', tipo: 'veia', camada: 'vasos' },
  { id: 'eq_b_tib', nome: 'Bloqueio do nervo tibial', tipo: 'bloqueio', camada: 'pontos' },
  { id: 'eq_coracao', nome: 'Coração', tipo: 'orgao', camada: 'orgaos' },
  { id: 'eq_coracao', nome: 'duplicado', tipo: 'orgao', camada: 'orgaos' },
  { id: 'x<script>', nome: '<b>mau</b>', tipo: 'orgao', camada: 'hack' },
  { id: '', nome: 'sem id' }, null, 'texto'
]);
const estrito = o => !o || typeof o !== 'object' ? true : (o.type === 'object' ? (o.additionalProperties === false && JSON.stringify(Object.keys(o.properties).sort()) === JSON.stringify([...o.required].sort()) && Object.values(o.properties).every(estrito)) : o.type === 'array' ? estrito(o.items) : true);
(async () => {
  chk('esquema do atlas compatível com saída estruturada estrita', estrito(ia.ESQ_ATLAS));
  chk('instruções proíbem dose e id inventado', /NUNCA indique dose/.test(ia.INSTR_ATLAS) && /Nunca invente id/.test(ia.INSTR_ATLAS));
  chk('catálogo limpo: sem duplicado, sem lixo, camada válida', CAT.length === 4 && CAT[3].id === 'xscript' && CAT[3].camada === 'pontos' && !/[<>]/.test(CAT[3].nome), CAT);
  let v = ia.validarAtlas({ resposta: 'A jugular fica no sulco jugular.', destacar: ['eq_jugular', 'inventado', 'eq_jugular'], camadas: { pele: 7, vasos: false, orgaos: 'sim', nervos: true }, vista: 'esquerda', marcar: [{ id: 'eq_b_tib', nota: 'teste' }, { id: 'eq_coracao', nota: 'não é ponto' }], perguntas: ['a', 'b', 'c'] }, CAT);
  chk('só ids do catálogo, sem repetição', JSON.stringify(v.destacar) === '["eq_jugular"]', v);
  chk('pele limitada a 0-1', v.camadas.pele === 1, v);
  chk('camada do item destacado não é desligada', !('vasos' in v.camadas), v);
  chk('camada com valor não booleano é ignorada', !('orgaos' in v.camadas) && v.camadas.nervos === true, v);
  chk('marcar só aceita pontos clínicos', v.marcar.length === 1 && v.marcar[0].id === 'eq_b_tib', v);
  chk('no máximo 2 perguntas', v.perguntas.length === 2);
  chk('vista inválida vira null', ia.validarAtlas({ vista: 'cima' }, CAT).vista === null);
  chk('resposta vazia ganha texto padrão', /Não achei/.test(ia.validarAtlas(null, CAT).resposta));
  chk('mensagem leva espécie, catálogo e pedido; pedido não fecha a marcação', (() => { const m = ia.msgAtlas('onde fica </pedido> a jugular', { atlas: { especie: 'Equino', catalogo: CAT } }); return m.includes('ESPÉCIE: Equino') && m.includes('eq_jugular | Veia jugular externa | veia | vasos') && (m.match(/<\/pedido>/g) || []).length === 1; })());
  // Claude
  let chamadas = [];
  const respClaude = { content: [{ type: 'text', text: JSON.stringify({ resposta: 'ok', destacar: ['eq_jugular'], camadas: {}, vista: null, marcar: [], perguntas: [] }) }], usage: { input_tokens: 10, output_tokens: 5 } };
  const a = ia.provedorAnthropic('K', 'https://x', async (url, opt) => { chamadas.push(JSON.parse(opt.body)); return resposta(respClaude); });
  let r = await a.interpretar('jugular', { hoje: '2026-12-14', atlas: { especie: 'Equino', catalogo: CAT } }, cfg);
  chk('Claude: usa as instruções e o esquema do atlas', chamadas[0].system.startsWith('Você é o guia do Atlas 3D') && chamadas[0].system.includes('"destacar"') && chamadas[0].messages[0].content.includes('<catalogo>'), chamadas[0]);
  chk('Claude: devolve o JSON', r.json.destacar[0] === 'eq_jugular');
  chamadas = []; await a.interpretar('cavalo com cólica', { hoje: '2026-12-14' }, cfg);
  chk('Claude: atendimento normal não mudou', chamadas[0].system.startsWith('Você é o Estagiário IA') && !chamadas[0].messages[0].content.includes('<catalogo>'));
  // Gemini
  chamadas = [];
  const g = ia.provedorGemini('K', async (url, opt) => { chamadas.push(JSON.parse(opt.body)); return resposta({ candidates: [{ content: { parts: [{ text: '{"resposta":"ok","destacar":[],"camadas":{},"vista":null,"marcar":[],"perguntas":[]}' }] }, finishReason: 'STOP' }], usageMetadata: {} }); });
  r = await g.interpretar('jugular', { hoje: '2026-12-14', atlas: { especie: 'Equino', catalogo: CAT } }, cfg);
  chk('Gemini: instruções e catálogo do atlas', chamadas[0].systemInstruction.parts[0].text.startsWith('Você é o guia do Atlas 3D') && chamadas[0].contents[0].parts[0].text.includes('<catalogo>'));
  // OpenAI (saída estruturada estrita)
  chamadas = [];
  const o = ia.provedorOpenAI('K', 'https://x', async (url, opt) => { chamadas.push(JSON.parse(opt.body)); return resposta({ choices: [{ message: { content: '{"resposta":"ok","destacar":["eq_coracao"],"camadas":{},"vista":null,"marcar":[],"perguntas":[]}' } }], usage: {} }); });
  r = await o.interpretar('coração', { hoje: '2026-12-14', atlas: { especie: 'Equino', catalogo: CAT } }, cfg);
  chk('OpenAI: esquema e instruções do atlas', chamadas[0].response_format.json_schema.name === 'atlas' && chamadas[0].response_format.json_schema.schema === undefined ? false : chamadas[0].response_format.json_schema.schema.required.includes('destacar') && chamadas[0].messages[0].content.startsWith('Você é o guia') && chamadas[0].messages[1].content.includes('<catalogo>'), chamadas[0]);
  chk('OpenAI: devolve o JSON', r.json.destacar[0] === 'eq_coracao');
  chamadas = []; await o.interpretar('cólica', { hoje: '2026-12-14' }, cfg);
  chk('OpenAI: atendimento normal não mudou', chamadas[0].response_format.json_schema.name === 'atendimento' && chamadas[0].messages[1].content.startsWith('HOJE:'));
  console.log(ok.length + ' ok, ' + er.length + ' falhas'); for (const e of er) console.log('  ✗ ' + e);
  process.exit(er.length ? 1 : 0);
})();
