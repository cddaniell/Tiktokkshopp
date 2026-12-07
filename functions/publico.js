// VetCamp: área pública (sem login) servida pelo servidor, para o Google conseguir ler e indexar.
//  /conhecimento                     Central de Conhecimento (lista dos artigos publicados)
//  /conhecimento/<categoria>         artigos de uma categoria
//  /conhecimento/<categoria>/<slug>  artigo (HTML pronto, com SEO, Open Graph, JSON-LD e canonical)
//  /sitemap.xml                      mapa do site gerado a partir dos artigos publicados
//  /ir/p/<id> e /ir/c/<id>           saída para produto do Mercado VetCamp e para campanha (conta o clique de verdade)
//  POST /ir/v                        leitura de artigo (contada pelo navegador, porque a página fica no cache da CDN)
// Separação de dados: só lê coleções públicas (artigos, mercado, campanhas, publico/monetizacao). Nunca lê dados de usuários.
const DIA = 864e5;
const diaBR = t => new Date(t - 3 * 3600e3).toISOString().slice(0, 10);
const CATEGORIAS = {
  'doencas-equinas': 'Doenças equinas', 'vacinacao': 'Guias de vacinação', 'calendario-sanitario': 'Calendário sanitário',
  'manejo': 'Dicas de manejo', 'reproducao': 'Reprodução equina', 'nutricao': 'Nutrição', 'casqueamento': 'Casqueamento',
  'primeiros-cuidados': 'Primeiros cuidados', 'medicina-preventiva': 'Medicina preventiva', 'mercado': 'Notícias do mercado veterinário'
};
const slugOk = s => typeof s === 'string' && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(s) && s.length <= 90;
const idOk = s => typeof s === 'string' && /^[A-Za-z0-9_-]{1,64}$/.test(s);
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const urlOk = u => typeof u === 'string' && /^https:\/\/[^\s"'<>]+$/.test(u);
const dataBR = ms => new Date(ms - 3 * 3600e3).toISOString().slice(0, 10).split('-').reverse().join('/');
const iso = ms => new Date(ms).toISOString();

// publicado = status publicado/agendado e data de publicação já chegou (agendamento sem robô: a data decide)
const publicado = (a, agora) => a && ['publicado', 'agendado'].includes(a.status) && +a.publicadoEm > 0 && +a.publicadoEm <= agora;
const minutos = t => Math.max(1, Math.round(String(t || '').split(/\s+/).filter(Boolean).length / 200));

// Markdown simples e seguro: tudo é escapado; só títulos, negrito, itálico, listas, citação, links https ou internos e imagens https.
function inline(t) {
  let s = esc(t);
  s = s.replace(/!\[([^\]]*)\]\((https:\/\/[^\s)]+)\)/g, (m, alt, u) => `<img src="${u}" alt="${alt}" loading="lazy" decoding="async">`);
  s = s.replace(/\[([^\]]+)\]\(((?:https:\/\/|\/)[^\s)]*)\)/g, (m, tx, u) => `<a href="${u}"${u.startsWith('/') ? '' : ' rel="noopener" target="_blank"'}>${tx}</a>`);
  s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>').replace(/(^|[\s(])_([^_]+)_(?=[\s).,;:!?]|$)/g, '$1<em>$2</em>');
  return s;
}
function markdown(md) {
  const L = String(md || '').replace(/\r/g, '').split('\n'), out = [], toc = [];
  let i = 0, par = [];
  const fechaPar = () => { if (par.length) { out.push('<p>' + inline(par.join(' ')) + '</p>'); par = []; } };
  while (i < L.length) {
    const l = L[i];
    let m;
    if (!l.trim()) { fechaPar(); i++; continue; }
    if ((m = l.match(/^(#{2,4})\s+(.+)/))) {
      fechaPar(); const n = m[1].length, tx = m[2].trim(), id = tx.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60);
      if (n === 2) toc.push({ id, tx });
      out.push(`<h${n} id="${id}">${inline(tx)}</h${n}>`); i++; continue;
    }
    if (/^\s*[-*]\s+/.test(l)) { fechaPar(); const it = []; while (i < L.length && /^\s*[-*]\s+/.test(L[i])) it.push('<li>' + inline(L[i++].replace(/^\s*[-*]\s+/, '')) + '</li>'); out.push('<ul>' + it.join('') + '</ul>'); continue; }
    if (/^\s*\d+[.)]\s+/.test(l)) { fechaPar(); const it = []; while (i < L.length && /^\s*\d+[.)]\s+/.test(L[i])) it.push('<li>' + inline(L[i++].replace(/^\s*\d+[.)]\s+/, '')) + '</li>'); out.push('<ol>' + it.join('') + '</ol>'); continue; }
    if (/^>\s?/.test(l)) { fechaPar(); const it = []; while (i < L.length && /^>\s?/.test(L[i])) it.push(L[i++].replace(/^>\s?/, '')); out.push('<blockquote>' + inline(it.join(' ')) + '</blockquote>'); continue; }
    par.push(l.trim()); i++;
  }
  fechaPar();
  return { html: out.join('\n'), toc };
}

// ---------- molde das páginas ----------
const CSS = `:root{--bg:#fbf7f1;--card:#fff;--ink:#2b1c0e;--mute:#6f5c49;--line:#eadfce;--act:#965a27;--act2:#7a4519;--soft:#f3e8da}
@media (prefers-color-scheme:dark){:root{--bg:#17110c;--card:#211912;--ink:#f2e5d3;--mute:#bba58d;--line:#3a2c20;--act:#d99559;--act2:#e9ad76;--soft:#2a1f16}}
*{box-sizing:border-box}html{-webkit-text-size-adjust:100%}body{margin:0;background:var(--bg);color:var(--ink);font:17px/1.7 Georgia,'Iowan Old Style','Times New Roman',serif}
a{color:var(--act)}a:hover{color:var(--act2)}img{max-width:100%;height:auto;border-radius:10px}
.top{position:sticky;top:0;z-index:5;background:color-mix(in srgb,var(--bg) 92%,transparent);backdrop-filter:blur(6px);border-bottom:1px solid var(--line)}
.top .in{max-width:1120px;margin:0 auto;padding:10px 16px;display:flex;align-items:center;gap:12px;font:600 15px/1.2 system-ui,-apple-system,'Segoe UI',sans-serif}
.top .marca{display:flex;align-items:center;gap:8px;color:var(--ink);text-decoration:none}.top .marca img{width:28px;height:28px;border-radius:7px}
.top nav{margin-left:auto;display:flex;gap:14px;align-items:center}.top nav a{text-decoration:none;color:var(--mute)}.top nav a.cta{color:#fff;background:var(--act);padding:8px 14px;border-radius:999px}
.wrap{max-width:1120px;margin:0 auto;padding:24px 16px 56px}
.sans{font-family:system-ui,-apple-system,'Segoe UI',sans-serif}
.crumb{font:13.5px/1.4 system-ui,sans-serif;color:var(--mute);margin:0 0 14px}.crumb a{color:var(--mute)}
.hero h1{font-size:clamp(30px,5vw,46px);line-height:1.12;margin:0 0 10px;letter-spacing:-.01em}.hero p{color:var(--mute);max-width:680px;margin:0}
.cats{display:flex;flex-wrap:wrap;gap:8px;margin:22px 0 28px}.cats a{font:600 13.5px/1 system-ui,sans-serif;text-decoration:none;color:var(--ink);border:1px solid var(--line);background:var(--card);padding:9px 13px;border-radius:999px}.cats a.on{background:var(--ink);color:var(--bg);border-color:var(--ink)}
.grade{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,300px),1fr));gap:20px}
.card{display:flex;flex-direction:column;background:var(--card);border:1px solid var(--line);border-radius:16px;overflow:hidden;text-decoration:none;color:var(--ink)}
.card .capa{aspect-ratio:16/9;background:var(--soft);object-fit:cover;width:100%;border-radius:0}.card .tx{padding:14px 16px 18px}
.card h2,.card h3{font-size:20px;line-height:1.3;margin:6px 0 6px}.card p{color:var(--mute);font-size:15.5px;margin:0}
.kick{font:700 11.5px/1 system-ui,sans-serif;letter-spacing:.08em;text-transform:uppercase;color:var(--act)}
.meta{font:13.5px/1.5 system-ui,sans-serif;color:var(--mute)}
.art{display:grid;grid-template-columns:minmax(0,1fr) 300px;gap:44px}@media (max-width:960px){.art{grid-template-columns:1fr}.lado{display:none}}
.art h1{font-size:clamp(30px,5vw,44px);line-height:1.15;margin:8px 0 12px;letter-spacing:-.01em}
.art .resumo{font-size:19.5px;color:var(--mute);margin:0 0 16px}
.art .capa{width:100%;aspect-ratio:16/9;object-fit:cover;margin:18px 0 6px}
.corpo{max-width:700px}.corpo h2{font-size:27px;line-height:1.25;margin:36px 0 10px}.corpo h3{font-size:21px;margin:26px 0 8px}
.corpo blockquote{margin:20px 0;padding:6px 18px;border-left:3px solid var(--act);color:var(--mute);font-style:italic}
.corpo li{margin:4px 0}
.aviso{font:14.5px/1.55 system-ui,sans-serif;background:var(--soft);border:1px solid var(--line);border-radius:12px;padding:12px 14px;margin:22px 0}
.refs{font:14.5px/1.55 system-ui,sans-serif;color:var(--mute);border-top:1px solid var(--line);margin-top:34px;padding-top:12px}.refs ol{padding-left:20px}
.autor{display:flex;gap:12px;align-items:center;font:14.5px/1.4 system-ui,sans-serif;border-top:1px solid var(--line);border-bottom:1px solid var(--line);padding:12px 0;margin:16px 0}
.lado{position:relative}.lado .fixo{position:sticky;top:76px;display:flex;flex-direction:column;gap:16px}
.toc{font:14px/1.5 system-ui,sans-serif;border:1px solid var(--line);border-radius:14px;padding:14px 16px;background:var(--card)}.toc b{display:block;margin-bottom:6px}.toc a{display:block;color:var(--mute);text-decoration:none;padding:3px 0}
.pat{display:block;border:1px solid var(--line);border-radius:14px;background:var(--card);padding:12px;text-decoration:none;color:var(--ink);font:14.5px/1.45 system-ui,sans-serif;margin:26px 0}
.pat .rot{display:block;font:700 10.5px/1 system-ui,sans-serif;letter-spacing:.08em;text-transform:uppercase;color:var(--mute);margin-bottom:8px}
.pat img{display:block;width:100%;border-radius:8px;margin-bottom:8px}
.ads{margin:26px 0;min-height:0}.ads .rot{display:block;font:700 10.5px/1 system-ui,sans-serif;letter-spacing:.08em;text-transform:uppercase;color:var(--mute);margin-bottom:6px}
.cta{border-radius:16px;background:var(--ink);color:var(--bg);padding:20px;font:15.5px/1.5 system-ui,sans-serif}.cta b{display:block;font-size:18px;margin-bottom:4px}.cta a{display:inline-block;margin-top:10px;background:var(--act);color:#fff;text-decoration:none;padding:9px 16px;border-radius:999px;font-weight:600}
.rel{margin-top:44px}.rel h2{font-size:24px}
.vazio{border:1px dashed var(--line);border-radius:16px;padding:28px;text-align:center;color:var(--mute);font:15.5px/1.5 system-ui,sans-serif}
footer{border-top:1px solid var(--line);font:13.5px/1.6 system-ui,sans-serif;color:var(--mute)}footer .in{max-width:1120px;margin:0 auto;padding:20px 16px;display:flex;flex-wrap:wrap;gap:8px 18px}footer a{color:var(--mute)}
.lgpd{position:fixed;left:12px;right:12px;bottom:12px;z-index:9;max-width:560px;margin:0 auto;background:var(--card);border:1px solid var(--line);border-radius:14px;padding:14px;font:14px/1.5 system-ui,sans-serif;box-shadow:0 8px 30px rgba(0,0,0,.12)}.lgpd button{font:600 14px system-ui;border-radius:999px;padding:8px 14px;border:1px solid var(--line);background:var(--card);color:var(--ink);margin:8px 8px 0 0;cursor:pointer}.lgpd button.ok{background:var(--act);border-color:var(--act);color:#fff}
@media (max-width:600px){body{font-size:16.5px}.top nav a:not(.cta){display:none}}`;

function pagina({ base, titulo, desc, caminho, corpo, og = {}, ld = [], mon = {} }) {
  const url = base + caminho, img = urlOk(og.imagem) ? og.imagem : base + '/icons/icon-512.png';
  const ads = mon.adsense && mon.adsense.ativo && /^ca-pub-\d{10,20}$/.test(mon.adsense.client || '') ? mon.adsense.client : '';
  return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(titulo)}</title><meta name="description" content="${esc(desc)}"><link rel="canonical" href="${esc(url)}">
<meta name="robots" content="index,follow,max-image-preview:large"><meta name="theme-color" content="#965a27">
<meta property="og:type" content="${og.tipo || 'website'}"><meta property="og:site_name" content="VetCamp"><meta property="og:locale" content="pt_BR">
<meta property="og:title" content="${esc(og.titulo || titulo)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:url" content="${esc(url)}"><meta property="og:image" content="${esc(img)}">
${og.publicado ? `<meta property="article:published_time" content="${iso(og.publicado)}">` : ''}${og.atualizado ? `<meta property="article:modified_time" content="${iso(og.atualizado)}">` : ''}
<meta name="twitter:card" content="summary_large_image"><link rel="icon" href="/icons/icon-192.png"><link rel="apple-touch-icon" href="/icons/icon-180.png">
${ld.map(x => `<script type="application/ld+json">${JSON.stringify(x).replace(/</g, '\\u003c')}</script>`).join('')}
<style>${CSS}</style></head><body>
<header class="top"><div class="in"><a class="marca" href="/"><img src="/icons/icon-192.png" alt="" width="28" height="28">VetCamp</a><nav><a href="/conhecimento">Central de Conhecimento</a><a href="/#lp-planos">Planos</a><a class="cta" href="/">Conhecer o VetCamp</a></nav></div></header>
<main class="wrap">${corpo}</main>
<footer><div class="in"><span>© ${new Date().getFullYear()} VetCamp · Prontuário veterinário para grandes animais, principalmente equinos</span><a href="/conhecimento">Central de Conhecimento</a><a href="/privacidade">Privacidade</a><a href="/app?entrar=1">Entrar</a></div></footer>
${ads ? `<div class="lgpd" id="lgpd" hidden><b>Cookies e anúncios</b><br>Usamos anúncios do Google para manter a Central gratuita. Com a sua permissão, eles podem usar cookies para personalização. Seus dados do VetCamp nunca são usados para anúncios. <a href="/privacidade">Saiba mais</a><br><button class="ok" data-c="1">Aceitar</button><button data-c="0">Só anúncios não personalizados</button></div>` : ''}
<script>(function(){var s=document.querySelector('meta[name="vc-art"]');if(s&&navigator.sendBeacon){try{navigator.sendBeacon('/ir/v',new Blob([JSON.stringify({a:s.content})],{type:'application/json'}))}catch(e){}}
${ads ? `var K='vetcamp-consent-ads',c=null;try{c=localStorage.getItem(K)}catch(e){}var box=document.getElementById('lgpd');
function carrega(p){if(!document.querySelector('ins.adsbygoogle'))return;window.adsbygoogle=window.adsbygoogle||[];if(p!=='1')window.adsbygoogle.requestNonPersonalizedAds=1;var x=document.createElement('script');x.async=true;x.crossOrigin='anonymous';x.src='https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${ads}';document.head.appendChild(x);document.querySelectorAll('ins.adsbygoogle').forEach(function(){window.adsbygoogle.push({})})}
if(c===null){box.hidden=false;box.addEventListener('click',function(e){var b=e.target.closest('button');if(!b)return;try{localStorage.setItem(K,b.dataset.c)}catch(x){}box.hidden=true;carrega(b.dataset.c)})}else carrega(c);` : ''}})();</script>
</body></html>`;
}

// espaços publicitários: campanha direta ativa (cadastrada no painel) tem prioridade; senão AdSense (se ligado e configurado)
function espaco(pos, camp, mon) {
  const c = camp.find(x => (x.posicoes || []).includes(pos));
  if (c) return `<a class="pat" href="/ir/c/${esc(c.id)}" rel="sponsored noopener" target="_blank"><span class="rot">Patrocinado${c.anunciante ? ' · ' + esc(c.anunciante) : ''}</span>${urlOk(c.imagem) ? `<img src="${esc(c.imagem)}" alt="${esc(c.nome || '')}" loading="lazy">` : ''}${c.texto ? esc(c.texto) : esc(c.nome || '')}</a>`;
  const a = mon.adsense || {}, slot = pos === 'conhecimento-lateral' ? a.slotLateral : a.slotMeio;
  if (a.ativo && /^ca-pub-\d{10,20}$/.test(a.client || '') && /^\d{6,20}$/.test(slot || '')) return `<div class="ads"><span class="rot">Publicidade</span><ins class="adsbygoogle" style="display:block" data-ad-client="${a.client}" data-ad-slot="${slot}" data-ad-format="auto" data-full-width-responsive="true"></ins></div>`;
  return '';
}

async function dados(db, agora) {
  const [qa, qc, m] = await Promise.all([
    db.collection('artigos').where('status', 'in', ['publicado', 'agendado']).limit(500).get(),
    db.collection('campanhas').where('ativo', '==', true).limit(50).get(),
    db.doc('publico/monetizacao').get()]);
  const artigos = qa.docs.map(d => ({ ...d.data(), slug: d.id })).filter(a => publicado(a, agora) && CATEGORIAS[a.categoria]).sort((a, b) => b.publicadoEm - a.publicadoEm);
  const camp = qc.docs.map(d => ({ ...d.data(), id: d.id })).filter(c => (!c.inicio || c.inicio <= agora) && (!c.fim || c.fim >= agora));
  return { artigos, camp, mon: m.exists ? m.data() : {} };
}

const cartao = a => `<a class="card" href="/conhecimento/${a.categoria}/${a.slug}">${urlOk(a.capa) ? `<img class="capa" src="${esc(a.capa)}" alt="${esc(a.capaAlt || '')}" loading="lazy" decoding="async" width="640" height="360">` : '<div class="capa"></div>'}<div class="tx"><span class="kick">${esc(CATEGORIAS[a.categoria])}</span><h3>${esc(a.titulo)}</h3><p>${esc(a.resumo || '')}</p><p class="meta" style="margin-top:8px">${dataBR(a.publicadoEm)} · ${minutos(a.conteudo)} min de leitura</p></div></a>`;

function lista(base, d, cat) {
  const arts = cat ? d.artigos.filter(a => a.categoria === cat) : d.artigos, nome = cat ? CATEGORIAS[cat] : 'Central de Conhecimento VetCamp';
  const desc = cat ? `Artigos sobre ${nome.toLowerCase()} em medicina veterinária equina: conteúdo educativo revisado, com referências.` : 'Conteúdo educativo sobre medicina veterinária equina: doenças, vacinação, calendário sanitário, manejo, reprodução, nutrição e casqueamento, com referências.';
  const caminho = cat ? '/conhecimento/' + cat : '/conhecimento';
  const corpo = `${cat ? `<p class="crumb"><a href="/conhecimento">Central de Conhecimento</a> › ${esc(nome)}</p>` : ''}<section class="hero"><span class="kick">${cat ? 'Categoria' : 'Medicina veterinária equina'}</span><h1>${esc(nome)}</h1><p>${esc(desc)}</p></section>
  <nav class="cats" aria-label="Categorias"><a href="/conhecimento"${cat ? '' : ' class="on"'}>Todos</a>${Object.entries(CATEGORIAS).map(([k, v]) => `<a href="/conhecimento/${k}"${k === cat ? ' class="on"' : ''}>${esc(v)}</a>`).join('')}</nav>
  ${arts.length ? `<div class="grade">${arts.map(cartao).join('')}</div>` : `<div class="vazio">Ainda não há artigos publicados ${cat ? 'nesta categoria' : 'na Central'}. Volte em breve.</div>`}
  ${espaco('conhecimento-meio', d.camp, d.mon)}
  <div class="cta" style="margin-top:34px"><b>Prontuário de campo para quem atende cavalos</b>Fichas, vacinas, reprodução, agenda e financeiro no celular, mesmo sem sinal.<br><a href="/">Conhecer o VetCamp</a></div>`;
  const ld = [{ '@context': 'https://schema.org', '@type': 'CollectionPage', name: nome, description: desc, url: base + caminho, inLanguage: 'pt-BR' },
    { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [{ '@type': 'ListItem', position: 1, name: 'Central de Conhecimento', item: base + '/conhecimento' }, ...(cat ? [{ '@type': 'ListItem', position: 2, name: nome, item: base + caminho }] : [])] }];
  return pagina({ base, titulo: cat ? `${nome} · Central de Conhecimento VetCamp` : 'Central de Conhecimento VetCamp · medicina veterinária equina', desc, caminho, corpo, ld, mon: d.mon });
}

function artigo(base, d, a) {
  const { html, toc } = markdown(a.conteudo), cat = CATEGORIAS[a.categoria], caminho = `/conhecimento/${a.categoria}/${a.slug}`;
  const refs = String(a.referencias || '').split('\n').map(x => x.trim()).filter(Boolean);
  const rel = d.artigos.filter(x => x.slug !== a.slug).sort((x, y) => (y.categoria === a.categoria) - (x.categoria === a.categoria) || y.publicadoEm - x.publicadoEm).slice(0, 3);
  // espaço publicitário no meio do texto (depois do 2º título), nunca no começo
  const partes = html.split(/(?=<h2 )/), meio = espaco('conhecimento-meio', d.camp, d.mon);
  const corte = partes.length > 3 ? 3 : partes.length > 2 ? 2 : 0;
  const corpoTxt = corte ? partes.slice(0, corte).join('') + meio + partes.slice(corte).join('') : html + meio;
  const desc = String(a.resumo || '').slice(0, 300);
  const corpo = `<meta name="vc-art" content="${esc(a.slug)}"><p class="crumb"><a href="/conhecimento">Central de Conhecimento</a> › <a href="/conhecimento/${a.categoria}">${esc(cat)}</a></p>
  <div class="art"><article><span class="kick">${esc(cat)}</span><h1>${esc(a.titulo)}</h1>${desc ? `<p class="resumo">${esc(desc)}</p>` : ''}
   <div class="autor"><div><b>${esc(a.autor || 'Equipe VetCamp')}</b>${a.revisor ? `<br><span class="meta">Revisão técnica: ${esc(a.revisor)}</span>` : ''}</div><div class="meta" style="margin-left:auto;text-align:right">${dataBR(a.publicadoEm)}${a.atualizado && a.atualizado - a.publicadoEm > DIA ? `<br>Atualizado em ${dataBR(a.atualizado)}` : ''}<br>${minutos(a.conteudo)} min de leitura</div></div>
   ${urlOk(a.capa) ? `<img class="capa" src="${esc(a.capa)}" alt="${esc(a.capaAlt || a.titulo)}" width="1200" height="675" fetchpriority="high">` : ''}
   <div class="corpo">${corpoTxt}
    <p class="aviso"><b>Conteúdo educativo.</b> As informações deste artigo não substituem a avaliação de um médico-veterinário. Diagnóstico, prescrição e conduta dependem do exame do animal.</p>
    ${refs.length ? `<section class="refs"><b>Referências</b><ol>${refs.map(r => `<li>${inline(r)}</li>`).join('')}</ol></section>` : ''}</div>
   ${rel.length ? `<section class="rel"><h2>Leia também</h2><div class="grade">${rel.map(cartao).join('')}</div></section>` : ''}</article>
  <aside class="lado"><div class="fixo">${toc.length > 1 ? `<nav class="toc" aria-label="Neste artigo"><b>Neste artigo</b>${toc.map(t => `<a href="#${t.id}">${esc(t.tx)}</a>`).join('')}</nav>` : ''}
   <div class="cta"><b>Registre tudo isso no campo</b>Vacinas, vermifugação e atendimentos de cada animal no celular, mesmo sem sinal.<a href="/">Conhecer o VetCamp</a></div>${espaco('conhecimento-lateral', d.camp, d.mon)}</div></aside></div>`;
  const ld = [{ '@context': 'https://schema.org', '@type': 'Article', headline: String(a.titulo).slice(0, 110), description: desc, image: urlOk(a.capa) ? [a.capa] : undefined,
      datePublished: iso(a.publicadoEm), dateModified: iso(a.atualizado || a.publicadoEm), inLanguage: 'pt-BR', mainEntityOfPage: base + caminho, articleSection: cat,
      author: { '@type': a.autor ? 'Person' : 'Organization', name: a.autor || 'VetCamp' }, ...(a.revisor ? { reviewedBy: { '@type': 'Person', name: a.revisor } } : {}),
      publisher: { '@type': 'Organization', name: 'VetCamp', logo: { '@type': 'ImageObject', url: base + '/icons/icon-512.png' } } },
    { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [{ '@type': 'ListItem', position: 1, name: 'Central de Conhecimento', item: base + '/conhecimento' }, { '@type': 'ListItem', position: 2, name: cat, item: base + '/conhecimento/' + a.categoria }, { '@type': 'ListItem', position: 3, name: a.titulo, item: base + caminho }] }];
  return pagina({ base, titulo: (a.seoTitulo || a.titulo + ' · VetCamp').slice(0, 70), desc, caminho, corpo, og: { tipo: 'article', titulo: a.titulo, imagem: a.capa, publicado: a.publicadoEm, atualizado: a.atualizado }, ld, mon: d.mon });
}

function sitemap(base, d) {
  const u = (loc, mod, pri) => `<url><loc>${esc(base + loc)}</loc>${mod ? `<lastmod>${iso(mod).slice(0, 10)}</lastmod>` : ''}<priority>${pri}</priority></url>`;
  const cats = [...new Set(d.artigos.map(a => a.categoria))];
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${u('/', 0, '1.0')}${u('/planos', 0, '0.8')}${u('/conhecimento', d.artigos[0] && d.artigos[0].publicadoEm, '0.9')}${u('/privacidade', 0, '0.3')}${cats.map(c => u('/conhecimento/' + c, 0, '0.7')).join('')}${d.artigos.map(a => u(`/conhecimento/${a.categoria}/${a.slug}`, a.atualizado || a.publicadoEm, '0.8')).join('')}</urlset>`;
}

// link de saída com identificador de campanha (utm) quando o produto tem campanha cadastrada
function comCampanha(link, campanha) {
  if (!campanha) return link;
  try { const u = new URL(link); if (!u.searchParams.has('utm_source')) u.searchParams.set('utm_source', 'vetcamp'); if (!u.searchParams.has('utm_medium')) u.searchParams.set('utm_medium', 'mercado'); if (!u.searchParams.has('utm_campaign')) u.searchParams.set('utm_campaign', String(campanha).slice(0, 60)); return u.toString(); } catch (e) { return link; }
}

const robo = ua => /bot|crawl|spider|slurp|headless|lighthouse|preview|facebookexternalhit|WhatsApp\//i.test(String(ua || ''));
async function contarClique(db, FV, tipo, id, agora) {
  const dia = diaBR(agora);
  await db.doc('cliquesDia/' + dia).set({ dia, total: FV.increment(1), [tipo === 'p' ? 'produtos' : 'campanhas']: { [id]: FV.increment(1) } }, { merge: true });
  await db.doc((tipo === 'p' ? 'mercado/' : 'campanhas/') + id).set({ cliques: FV.increment(1), ultimoClique: agora }, { merge: true });
}

function criarHandler(admin, opts = {}) {
  return async (req, res) => {
    const db = admin.firestore(), FV = admin.firestore.FieldValue, agora = opts.agora ? opts.agora() : Date.now();
    const base = String(process.env.SITE_URL || 'https://vetcamp.com.br').replace(/\/$/, '');
    const p = String(req.path || req.url || '/').split('?')[0].replace(/\/+$/, '') || '/';
    try {
      // leitura de artigo (beacon)
      if (p === '/ir/v') {
        if (req.method !== 'POST') { res.status(405).end(); return; }
        let b = req.body; if (typeof b === 'string') { try { b = JSON.parse(b); } catch (e) { b = {}; } } if (Buffer.isBuffer(b)) { try { b = JSON.parse(b.toString()); } catch (e) { b = {}; } }
        const slug = b && b.a;
        if (slugOk(slug) && !robo(req.get('user-agent'))) {
          const a = await db.doc('artigos/' + slug).get();
          if (a.exists && publicado(a.data(), agora)) {
            const dia = diaBR(agora);
            await db.doc('conhecimentoDia/' + dia).set({ dia, total: FV.increment(1), art: { [slug]: FV.increment(1) } }, { merge: true });
            await db.doc('artigos/' + slug).set({ visitas: FV.increment(1) }, { merge: true });
          }
        }
        res.status(204).end(); return;
      }
      // saídas comerciais
      let m = p.match(/^\/ir\/(p|c)\/([A-Za-z0-9_-]{1,64})$/);
      if (m) {
        const [, tipo, id] = m, d = await db.doc((tipo === 'p' ? 'mercado/' : 'campanhas/') + id).get(), x = d.exists ? d.data() : null;
        if (!x || x.ativo === false || !urlOk(x.link)) { res.set('Cache-Control', 'no-store'); res.redirect(302, tipo === 'p' ? '/' : '/conhecimento'); return; }
        if (!robo(req.get('user-agent'))) await contarClique(db, FV, tipo, id, agora);
        res.set('Cache-Control', 'no-store'); res.set('X-Robots-Tag', 'noindex'); res.redirect(302, comCampanha(x.link, x.campanha)); return;
      }
      if (req.method !== 'GET' && req.method !== 'HEAD') { res.status(405).end(); return; }
      const d = await dados(db, agora);
      if (p === '/sitemap.xml') { res.set('Content-Type', 'application/xml; charset=utf-8'); res.set('Cache-Control', 'public, max-age=600, s-maxage=1800'); res.send(sitemap(base, d)); return; }
      res.set('Content-Type', 'text/html; charset=utf-8');
      if (p === '/conhecimento') { res.set('Cache-Control', 'public, max-age=300, s-maxage=900'); res.send(lista(base, d)); return; }
      m = p.match(/^\/conhecimento\/([a-z0-9-]+)(?:\/([a-z0-9-]+))?$/);
      if (m && CATEGORIAS[m[1]]) {
        if (!m[2]) { res.set('Cache-Control', 'public, max-age=300, s-maxage=900'); res.send(lista(base, d, m[1])); return; }
        const a = d.artigos.find(x => x.slug === m[2]);
        if (a && a.categoria === m[1]) { res.set('Cache-Control', 'public, max-age=300, s-maxage=900'); res.send(artigo(base, d, a)); return; }
        const outro = d.artigos.find(x => x.slug === m[2]); // artigo mudou de categoria: endereço novo
        if (outro) { res.redirect(301, `/conhecimento/${outro.categoria}/${outro.slug}`); return; }
      }
      res.set('Cache-Control', 'public, max-age=60'); res.status(404).send(pagina({ base, titulo: 'Página não encontrada · VetCamp', desc: 'Página não encontrada.', caminho: p, corpo: '<div class="vazio"><h1 style="margin:0 0 8px">Página não encontrada</h1>Talvez o artigo tenha mudado de endereço. <a href="/conhecimento">Ver a Central de Conhecimento</a></div>', mon: {} }).replace('index,follow', 'noindex'));
    } catch (e) {
      console.error('vetcampPublico', e.message);
      res.set('Cache-Control', 'no-store'); res.status(500).send('Erro temporário. Tente de novo em instantes.');
    }
  };
}

function criarFuncao(functions, admin) {
  return functions.region('southamerica-east1').runWith({ maxInstances: 10, timeoutSeconds: 20, memory: '256MB' }).https.onRequest(criarHandler(admin));
}
module.exports = { criarFuncao, criarHandler, markdown, publicado, CATEGORIAS, sitemap, comCampanha };
