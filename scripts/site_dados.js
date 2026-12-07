// Lê do próprio app (vetcamp.html) os planos, preços, textos, a comparação completa e as perguntas frequentes,
// e devolve um JSON para o site de apresentação. Assim o site nunca mostra preço ou recurso diferente do app.
// Uso: node scripts/site_dados.js  (imprime o JSON)
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const src = fs.readFileSync(path.join(__dirname, '..', 'vetcamp.html'), 'utf8');
function corte(ini, fim) {
  const a = src.indexOf(ini); if (a < 0) throw new Error('não achei ' + ini);
  const b = src.indexOf(fim, a + ini.length); if (b < 0) throw new Error('não achei o fim ' + fim);
  return src.slice(a, b);
}
const codigo = [
  corte('const PL_PADRAO=', '\nconst plR='),
  corte('const plR=', '\n'),
  corte('const PL_TXT=', '\nconst PL_SELOS='),
  corte('function pvRecursos(){', '\nconst PV_VALOR='),
  corte('const PV_VALOR=', '\nfunction pvComp('),
  // no site não há catálogo do painel: vale o padrão do app (o mesmo que o visitante vê hoje)
  "const planoDe=id=>({...(PL_PADRAO[id]||{})});",
  "OUT={planos:{essencial:planoDe('essencial'),pro:planoDe('pro'),clinica:planoDe('clinica')},txt:PL_TXT,comp:plComp(),faq:PL_FAQ,recursos:pvRecursos(),valor:PV_VALOR};"
].join('\n');
const ctx = { OUT: null }; vm.createContext(ctx); vm.runInContext(codigo, ctx, { timeout: 2000 });
process.stdout.write(JSON.stringify(ctx.OUT));
