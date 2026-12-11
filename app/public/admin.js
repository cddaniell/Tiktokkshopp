/* VetCamp · Centro de comando (painel /admin).
   Só abre para a equipe em admins/<id> (papéis: super, admin, financeiro, suporte, leitura).
   Toda permissão é conferida de novo no servidor (firestore.rules); aqui só se esconde o que não cabe ao papel.
   Não lê dados clínicos: usuários aparecem pelo resumo em contas/<id>. Métricas de base vêm do robô (admin/metricas);
   valores financeiros do período são calculados na hora a partir de pagamentos/ e financeiro/. */
(function(){
'use strict';
const CFG=window.SAMVET_FIREBASE||{},DEMO=String(CFG.projectId||'').startsWith('demo-');
const $=id=>document.getElementById(id),app=$('app');
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const R$=v=>((+v||0)<0?'−':'')+'R$ '+Math.abs(+v||0).toLocaleString('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:2});
const R0=v=>(Math.round(+v||0)<0?'−':'')+'R$ '+Math.abs(Math.round(+v||0)).toLocaleString('pt-BR');
const nIn=v=>{const n=parseFloat(String(v??'').replace(/\s/g,'').replace(/\.(?=\d{3}(\D|$))/g,'').replace(',','.'));return isFinite(n)?n:0};
const DIA=864e5;
const dt=ms=>ms?new Date(ms).toLocaleDateString('pt-BR'):'—';
const dth=ms=>ms?new Date(ms).toLocaleString('pt-BR',{day:'2-digit',month:'2-digit',year:'2-digit',hour:'2-digit',minute:'2-digit'}):'—';
const isoDia=ms=>{const d=new Date(ms);d.setMinutes(d.getMinutes()-d.getTimezoneOffset());return d.toISOString().slice(0,10)};
const deIso=s=>s?new Date(s+'T12:00:00').getTime():0;
const inicioDia=ms=>{const d=new Date(ms);d.setHours(0,0,0,0);return d.getTime()};
const desde=ms=>{if(!ms)return '—';const d=Math.floor((Date.now()-ms)/DIA);return d<=0?'hoje':d===1?'ontem':d+' dias'};
const ini=s=>String(s||'?').trim().split(/\s+/).slice(0,2).map(x=>x[0]||'').join('').toUpperCase()||'?';
const MESES=['jan','fev','mar','abr','mai','jun','jul','ago','set','out','nov','dez'];
let tt;const toast=(t,erro)=>{const e=$('toast');e.textContent=t;e.className='toast on'+(erro?' erro':'');clearTimeout(tt);tt=setTimeout(()=>e.className='toast',3000)};
const falha=e=>toast('Não deu certo: '+(e&&e.code==='permission-denied'?'sem permissão para isso':(e&&e.message)||e),true);
const IC={
 inicio:'<path d="M3 11 12 4l9 7"/><path d="M5 10v10h14V10"/>',usuarios:'<circle cx="9" cy="8" r="3.2"/><path d="M3 20c.5-3.5 3-5.5 6-5.5s5.5 2 6 5.5"/><path d="M16 4.5a3 3 0 0 1 0 6M18 14.5c1.8.8 2.8 2.7 3 5.5"/>',
 assin:'<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 10h18M7 15h4"/>',fin:'<path d="M12 3v18M16.5 7.5c-.6-1.4-2.3-2.3-4.5-2.3-2.6 0-4.3 1.3-4.3 3.2 0 4.4 9 2.4 9 6.9 0 2-1.9 3.4-4.7 3.4-2.3 0-4-1-4.7-2.6"/>',
 menu:'<path d="M4 7h16M4 12h16M4 17h16"/>',planos:'<path d="M4 6h16v12H4z"/><path d="M8 10h8M8 14h5"/>',cupom:'<path d="M3 8a2 2 0 0 0 0 4v4h18v-4a2 2 0 0 0 0-4V4H3z" transform="translate(0 2)"/><path d="M14 6v12"/>',
 teste:'<circle cx="12" cy="13" r="7"/><path d="M12 9v4l2.5 2M9 3h6"/>',cobranca:'<path d="M12 8v5M12 16h.01"/><path d="M10.3 3.9 2.6 17a2 2 0 0 0 1.7 3h15.4a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/>',
 relat:'<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',suporte:'<path d="M21 12a8 8 0 0 1-11.6 7.1L4 21l1.9-5.4A8 8 0 1 1 21 12z"/>',aviso:'<path d="M4 10v4h3l6 4V6L7 10z"/><path d="M17 9a4 4 0 0 1 0 6"/>',
 notif:'<path d="M6 8a6 6 0 1 1 12 0c0 7 3 8 3 8H3s3-1 3-8"/><path d="M10 20a2 2 0 0 0 4 0"/>',equipe:'<path d="M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6z"/><path d="m9 12 2 2 4-4"/>',
 config:'<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
 ia:'<rect x="4.5" y="5" width="12.5" height="16" rx="2.2"/><path d="M8 3.5h5.5v3H8zM7.5 10.5l1.2 1.2 2-2.2M7.5 15.5l1.2 1.2 2-2.2"/><circle cx="18" cy="18" r="4.2"/><path d="M18 16v4M16 18h4"/>',
 audit:'<path d="M9 5H7a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-2"/><rect x="9" y="3" width="6" height="4" rx="1"/><path d="M9 13h6M9 17h4"/>',
 meta:'<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
 ideia:'<path d="M9 18h6M10 21h4"/><path d="M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z"/>',
 loja:'<path d="M4 9l1.5-5h13L20 9"/><path d="M4 9h16v2a2.7 2.7 0 0 1-5.3 0 2.7 2.7 0 0 1-5.4 0A2.7 2.7 0 0 1 4 11z"/><path d="M5 13v7h14v-7"/>',
 livro:'<path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2z"/><path d="M4 19V5M8 7h7"/>',
 mega:'<path d="M3 10v4h3l7 4V6L6 10z"/><path d="M16 9a4 4 0 0 1 0 6M19 6a8 8 0 0 1 0 12"/>',
 graf:'<path d="M4 20V4M4 20h16"/><path d="M8 16l4-5 3 3 5-6"/>'};
const icon=k=>`<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${IC[k]||''}</svg>`;

// ---------- papéis e permissões (espelho das regras do servidor) ----------
const PAPEIS={super:'Superadministrador',admin:'Administrador',financeiro:'Financeiro',suporte:'Suporte',leitura:'Analista (indicadores e relatórios)'};
const PERM={
  super:['*'],
  admin:['ver','usuarios.editar','assin.editar','pag.editar','fin.editar','fin.ver','cupons.editar','planos.editar','suporte.editar','avisos','contas.suspender','contas.servidor','config','auditoria','relatorios','conteudo'],
  financeiro:['ver','assin.editar','pag.editar','fin.editar','fin.ver','cupons.editar','relatorios'],
  suporte:['ver','suporte.editar'],
  leitura:['ver','fin.ver','relatorios']};
let P={papel:'leitura'};const pode=a=>{const l=PERM[P.papel]||[];return l.includes('*')||l.includes(a)};

// ---------- estado ----------
let U=null,db=null,auth=null;
const S={met:null,cfg:{},cat:[],notifs:[],contas:new Map(),equipe:[],periodo:'30d',pIni:'',pFim:'',robo:null};
const CFG_PADRAO={empresa:'VetCamp',testeDias:14,tolerancia:5,bloqueioMin:30,custoConta:10,imposto:6,inicio:'',notif:{usuario:true,assinatura:true,pagamento:true,vencimento:true,cancelamento:true,alerta:true,falha:true},gateway:'nenhum'};

// ---------- início ----------
if(!CFG.apiKey&&!DEMO){app.innerHTML='<div class="centro card"><h1>Configuração pendente</h1><p>Preencha o firebase-config.js.</p></div>';return}
firebase.initializeApp(CFG);
if(CFG.appCheckKey&&firebase.appCheck&&!DEMO){try{firebase.appCheck().activate(new firebase.appCheck.ReCaptchaV3Provider(CFG.appCheckKey),true)}catch(e){}}
auth=firebase.auth();db=firebase.firestore();
if(DEMO){auth.useEmulator('http://'+location.hostname+':9099',{disableWarnings:true});db.useEmulator(location.hostname,8080)}

auth.onAuthStateChanged(async u=>{
  U=u;
  if(!u){fora('<h1>Centro de comando</h1><p>Entre com a sua conta do VetCamp para continuar.</p><div class="btns" style="justify-content:center"><a class="btn pri" href="/app">Entrar no VetCamp</a><button class="btn" data-recarregar>Já entrei, atualizar</button></div>');return}
  // confere o acesso e já carrega a base ao mesmo tempo (uma espera em vez de duas)
  const base=carregarBase();let d=null;try{const s=await db.doc('admins/'+u.uid).get();d=s.exists?s.data():null}catch(e){}
  if(!d||d.ativo===false){fora(`<h1>Acesso restrito</h1><p>Esta área é só da equipe do VetCamp.</p>
    <p class="meta">Se você é o dono do VetCamp, crie o segredo <b>ADMIN_EMAIL</b> no GitHub e rode a ação <b>Administração do VetCamp</b> (veja o LEIA-ME). Seu código:</p><p><code>${esc(u.uid)}</code></p>
    <div class="btns" style="justify-content:center"><button class="btn" data-recarregar>Atualizar</button><a class="btn" href="/app">Voltar ao app</a></div>`);return}
  P={papel:d.papel||'super',nome:d.nome||u.displayName||'',email:u.email||''};
  await base;montarMoldura();rota();vigiarNotifs();sessao();
});
function fora(html){['side','bnav','b_busca','b_notif'].forEach(i=>$(i).hidden=true);app.innerHTML=`<div class="centro card">${html}</div>`;app.querySelectorAll('[data-recarregar]').forEach(b=>b.onclick=()=>location.reload())}

async function carregarBase(){
  const doc=async p=>{try{const s=await db.doc(p).get();return s.exists?s.data():null}catch(e){return null}};
  const [met,cfg,robo,cat]=await Promise.all([doc('admin/metricas'),doc('admin/config'),doc('admin/robo'),db.collection('catalogo').get().catch(()=>null)]);
  S.met=met;S.robo=robo;S.cfg={...CFG_PADRAO,...(cfg||{}),notif:{...CFG_PADRAO.notif,...((cfg&&cfg.notif)||{})}};if(!S.cfg.inicio)S.cfg.inicio=isoDia(Date.now()).slice(0,7);
  try{S.cat=cat.docs.map(d=>({id:d.id,...d.data()})).sort((a,b)=>(a.ordem||0)-(b.ordem||0))}catch(e){S.cat=[]}
}
function auditDoc(acao,alvo,alvoEmail,detalhe,antes,depois){const d={acao:String(acao).slice(0,80),alvo:String(alvo||''),alvoEmail:String(alvoEmail||'').slice(0,200),detalhe:String(detalhe||'').slice(0,1000),por:U.uid,porEmail:U.email||'',papel:P.papel,em:Date.now()};
    if(antes!==undefined)d.antes=antes==null?null:JSON.parse(JSON.stringify(antes));if(depois!==undefined)d.depois=depois==null?null:JSON.parse(JSON.stringify(depois));return d}
async function audit(...a){try{await db.collection('auditoria').add(auditDoc(...a))}catch(e){console.warn('auditoria',e)}}

// ---------- navegação ----------
const MODS=[
  ['Visão geral',[['dashboard','Dashboard','inicio','ver'],['saude','Saúde do negócio','saude','relatorios'],['operacao','Operação e incidentes','operacao','ver'],['crescimento','Metas de crescimento','meta','relatorios']]],
  ['Clientes',[['usuarios','Usuários','usuarios','ver'],['suporte','Suporte','suporte','ver']]],
  ['Comercial',[['planos','Planos','planos','ver'],['assinaturas','Assinaturas','assin','ver'],['testes','Testes grátis','teste','ver'],['cupons','Cupons e promoções','cupom','cupons.editar']]],
  ['Financeiro',[['financeiro','Receitas e despesas','fin','fin.ver'],['cobranca','Cobrança e inadimplência','cobranca','ver'],['relatorios','Relatórios','relat','relatorios']]],
  ['Analytics',[['visitas','Visitas e funil','visitas','relatorios']]],
  ['Utilização',[['uso','Uso da plataforma','uso','relatorios'],['ia','Estagiário IA','ia','relatorios']]],
  ['Plataforma',[['plataforma','Indicadores da plataforma','graf','relatorios'],['sugestoes','Sugestões','ideia','ver'],['mercado','Mercado VetCamp','loja','ver'],['conteudo','Central de Conhecimento','livro','ver'],['publicidade','Publicidade','mega','ver']]],
  ['Comunicação',[['avisos','Avisos aos usuários','aviso','avisos'],['notificacoes','Notificações da equipe','notif','ver']]],
  ['Administração',[['equipe','Equipe e permissões','equipe','ver'],['config','Configurações','config','config'],['auditoria','Auditoria','audit','auditoria']]]];
const BNAV=[['dashboard','Início','inicio'],['usuarios','Usuários','usuarios'],['assinaturas','Assinaturas','assin'],['financeiro','Financeiro','fin'],['menu','Menu','menu']];
function montarMoldura(){
  $('side').hidden=false;$('bnav').hidden=false;$('b_busca').hidden=false;$('b_notif').hidden=false;
  $('side').innerHTML=MODS.map(([g,l])=>{const v=l.filter(m=>pode(m[3]));return v.length?`<h4>${g}</h4>`+v.map(([k,t,i])=>`<button data-ir="${k}">${icon(i)}${t}</button>`).join(''):''}).join('')+
    `<h4>Sua conta</h4><button data-ir="sair">${icon('menu')}Voltar ao app</button><p class="meta" style="padding:4px 10px">${esc(U.email||'')}<br>${esc(PAPEIS[P.papel])}</p>`;
  $('bnav').innerHTML=BNAV.filter(b=>b[0]!=='financeiro'||pode('fin.ver')).map(([k,t,i])=>`<button data-ir="${k}">${icon(i)}<span>${t}</span></button>`).join('');
  document.body.addEventListener('click',e=>{const b=e.target.closest('[data-ir]');if(!b)return;const k=b.dataset.ir;
    if(k==='sair'){location.href='/app';return}if(k==='menu'){abrirMenu();return}ir(k)});
  $('b_busca').onclick=()=>{ir('usuarios');setTimeout(()=>{const i=$('u_q');if(i)i.focus()},80)};
  $('b_notif').onclick=()=>ir('notificacoes');
  addEventListener('hashchange',rota);
}
const ir=k=>{if(location.hash!=='#/'+k)location.hash='#/'+k;else rota()};
function marcar(k){const base=k.split('/')[0];document.querySelectorAll('[data-ir]').forEach(b=>b.toggleAttribute('aria-current',false));
  document.querySelectorAll(`[data-ir="${base}"]`).forEach(b=>b.setAttribute('aria-current','page'));
  if(!document.querySelector(`.bnav [data-ir="${base}"]`)){const m=document.querySelector('.bnav [data-ir="menu"]');if(m)m.setAttribute('aria-current','page')}}
function rota(){const h=(location.hash||'#/dashboard').slice(2)||'dashboard',[k,arg]=h.split('/');marcar(h);scrollTo(0,0);fecharFolha();
  const f={visitas,operacao,saude,uso,ia:iaMod,dashboard,usuarios,usuario:()=>perfil(arg),assinaturas,planos,cupons,testes,financeiro,cobranca,suporte,chamado:()=>verChamado(arg),avisos,notificacoes,relatorios,crescimento,equipe,config,auditoria,plataforma,sugestoes,mercado:mercadoAdm,conteudo,publicidade}[k]||dashboard;
  const m=MODS.flatMap(x=>x[1]).find(x=>x[0]===k);if(m&&!pode(m[3])){app.innerHTML='<div class="centro card"><h1>Sem acesso</h1><p>O seu papel não inclui este módulo.</p></div>';return}
  try{const r=f();if(r&&r.catch)r.catch(e=>{console.error(e);app.innerHTML='<div class="card aviso ruim">Erro ao carregar: '+esc(e.message||e)+'</div>'})}catch(e){console.error(e)}}
function abrirMenu(){folha('Menu',`<div class="mais">${MODS.map(([g,l])=>{const v=l.filter(m=>pode(m[3]));return v.length?`<h4>${g}</h4>`+v.map(([k,t,i])=>`<button data-ir="${k}">${icon(i)}${t}</button>`).join(''):''}).join('')}
  <h4>Sua conta</h4><button data-ir="sair">${icon('menu')}Voltar ao app</button></div><p class="meta" style="margin-top:12px">${esc(U.email||'')} · ${esc(PAPEIS[P.papel])}</p>`)}

// ---------- janelas (folha) ----------
function folha(titulo,html,aoMontar){fecharFolha();const w=document.createElement('div');w.className='folha';w.id='folha';
  w.innerHTML=`<div class="cx" role="dialog" aria-modal="true" aria-label="${esc(titulo)}"><div class="cab2"><h2 style="margin:0">${esc(titulo)}</h2><button class="btn sm" data-fecha>Fechar</button></div>${html}</div>`;
  document.body.appendChild(w);document.body.style.overflow='hidden';w.addEventListener('click',e=>{if(e.target===w||e.target.closest('[data-fecha]'))fecharFolha()});
  const f=w.querySelector('input,select,textarea');if(f&&matchMedia('(min-width:760px)').matches)f.focus();if(aoMontar)aoMontar(w);return w}
function fecharFolha(){const w=$('folha');if(w)w.remove();document.body.style.overflow=''}
addEventListener('keydown',e=>{if(e.key==='Escape')fecharFolha()});
// botão que não deixa enviar duas vezes
async function uma(btn,fn){if(btn.disabled)return;btn.disabled=true;const t=btn.textContent;btn.textContent='Salvando…';try{await fn()}catch(e){falha(e)}finally{if(btn.isConnected){btn.disabled=false;btn.textContent=t}}}
function confirma(msg,frase){if(frase){const t=prompt(msg+'\n\nPara confirmar, digite: '+frase);return t!=null&&t.trim().toLowerCase()===String(frase).toLowerCase()}return confirm(msg)}

// ---------- período ----------
const PERIODOS=[['hoje','Hoje'],['ontem','Ontem'],['7d','7 dias'],['15d','15 dias'],['30d','30 dias'],['90d','90 dias'],['mes','Este mês'],['mesant','Mês anterior'],['ano','Este ano'],['custom','Período…']];
function periodo(){const agora=Date.now(),h=inicioDia(agora),d=new Date();let a,b=agora;
  switch(S.periodo){case 'hoje':a=h;break;case 'ontem':a=h-DIA;b=h-1;break;case '7d':a=h-6*DIA;break;case '15d':a=h-14*DIA;break;case '30d':a=h-29*DIA;break;case '90d':a=h-89*DIA;break;
    case 'mes':a=new Date(d.getFullYear(),d.getMonth(),1).getTime();break;case 'mesant':a=new Date(d.getFullYear(),d.getMonth()-1,1).getTime();b=new Date(d.getFullYear(),d.getMonth(),1).getTime()-1;break;
    case 'ano':a=new Date(d.getFullYear(),0,1).getTime();break;case 'custom':a=S.pIni?deIso(S.pIni)-12*3600e3:h-29*DIA;b=S.pFim?deIso(S.pFim)+12*3600e3-1:agora;break;default:a=h-29*DIA}
  const dias=Math.max(1,Math.round((b-a)/DIA));return{a,b,dias,rot:(PERIODOS.find(p=>p[0]===S.periodo)||[,''])[1]}}
function chipsPeriodo(id){return `<div class="chips" id="${id}">${PERIODOS.map(([k,t])=>`<button class="chip" data-per="${k}" aria-pressed="${S.periodo===k}">${t}</button>`).join('')}</div>
  <div class="fgrid" id="${id}_c" ${S.periodo==='custom'?'':'hidden'}><div class="fld"><label for="${id}_a">De</label><input type="date" id="${id}_a" value="${esc(S.pIni)}"></div><div class="fld"><label for="${id}_b">Até</label><input type="date" id="${id}_b" value="${esc(S.pFim)}"></div></div>`}
function ligarPeriodo(id,re){const c=$(id);if(!c)return;c.onclick=e=>{const b=e.target.closest('[data-per]');if(!b)return;S.periodo=b.dataset.per;re()};
  ['_a','_b'].forEach(s=>{const i=$(id+s);if(i)i.onchange=()=>{S.pIni=$(id+'_a').value;S.pFim=$(id+'_b').value;re()}})}
// série: por dia (até 62 dias) ou por mês
function baldes(a,b){const out=[];if((b-a)/DIA<=62){for(let t=inicioDia(a);t<=b;t+=DIA){const k=isoDia(t);out.push({k,rot:k.slice(8)+'/'+k.slice(5,7),de:k,ate:k})}}
  else{const d=new Date(a);d.setDate(1);while(d.getTime()<=b){const k=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0');out.push({k,rot:MESES[d.getMonth()]+'/'+String(d.getFullYear()).slice(2),de:k+'-01',ate:k+'-31'});d.setMonth(d.getMonth()+1)}}return out}
const noBalde=(bs,iso)=>bs.find(x=>iso>=x.de&&iso<=x.ate);
function somaDias(campo,a,b){const dias=(S.met&&S.met.dias)||{},de=isoDia(a),ate=isoDia(b);let t=0;for(const [k,v] of Object.entries(dias))if(k>=de&&k<=ate)t+=+(v[campo]||0);return t}
function serieDias(bs,campo,modo){const dias=(S.met&&S.met.dias)||{};return bs.map(x=>{const ks=Object.keys(dias).filter(k=>k>=x.de&&k<=x.ate).sort();
  if(modo==='ultimo'){const k=ks[ks.length-1];return k?+(dias[k][campo]||0):null}return ks.reduce((t,k)=>t+(+(dias[k][campo]||0)),0)})}

// ---------- gráficos (SVG, sem biblioteca) ----------
function grafico(bs,series,opt={}){const base=(app.clientWidth||640)-34,W=Math.round(Math.max(330,Math.min(1300,opt.meio&&innerWidth>=760?base/2-24:base))),H=W<520?220:250,pl=46,pr=8,pt=12,pb=26,n=bs.length||1,iw=W-pl-pr,ih=H-pt-pb;
  const vals=series.flatMap(s=>s.v.filter(v=>v!=null));let mx=Math.max(1,...vals.map(v=>Math.abs(v)));if(!opt.fmt&&!opt.curto&&vals.every(v=>Number.isInteger(v)))mx=Math.max(3,Math.ceil(mx/3)*3);const fmt=opt.fmt||(v=>Math.round(v).toLocaleString('pt-BR'));
  const y=v=>pt+ih-(v/mx)*ih,bw=Math.max(2,iw/n*(series.filter(s=>s.tipo!=='linha').length>1?.38:.62));
  let g='';for(let i=0;i<=3;i++){const v=mx*i/3,yy=y(v);g+=`<line class="grade" x1="${pl}" x2="${W-pr}" y1="${yy}" y2="${yy}"/><text x="${pl-6}" y="${yy+3}" text-anchor="end">${esc(opt.curto?opt.curto(v):fmt(v))}</text>`}
  const passo=Math.ceil(n/Math.max(4,Math.floor(W/62)));bs.forEach((x,i)=>{if(i%passo===0)g+=`<text x="${pl+iw/n*(i+.5)}" y="${H-8}" text-anchor="middle">${esc(x.rot)}</text>`});
  let barra=0;series.forEach((s,si)=>{if(s.tipo==='linha'){const pts=s.v.map((v,i)=>v==null?null:[pl+iw/n*(i+.5),y(v)]).filter(Boolean);
      if(pts.length)g+=`<polyline class="${si?'lin2':'lin'}" points="${pts.map(p=>p.join(',')).join(' ')}"/>`+pts.map((p,i)=>`<circle class="ponto" cx="${p[0]}" cy="${p[1]}" r="${n>40?1.6:3}"><title>${esc(bs[i]?bs[i].rot:'')}: ${esc(fmt(s.v[i]))}</title></circle>`).join('')}
    else{const off=(series.filter(z=>z.tipo!=='linha').length>1?(barra===0?-bw/2:bw/2):0);barra++;
      s.v.forEach((v,i)=>{if(!v)return;const x=pl+iw/n*(i+.5)-bw/2+off,yy=y(Math.max(0,v));g+=`<rect class="${s.cls||'bar'}" x="${x}" y="${yy}" width="${bw}" height="${Math.max(1,pt+ih-yy)}" rx="2"><title>${esc(bs[i].rot)} · ${esc(s.nome)}: ${esc(fmt(v))}</title></rect>`})}});
  return `<svg class="graf" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(opt.titulo||'gráfico')}">${g}</svg><div class="leg">${series.map((s,i)=>`<span><i style="background:${s.tipo==='linha'?(i?'var(--info)':'var(--act)'):s.cls==='bar2'?'var(--info)':'var(--act)'}"></i>${esc(s.nome)}</span>`).join('')}</div>`}
const curtoR=v=>v>=1000?'R$'+(v/1000).toFixed(v>=10000?0:1)+'k':'R$'+Math.round(v);
function barrasH(itens,fmt){const mx=Math.max(1,...itens.map(x=>x[1]));return itens.length?`<div class="barras">${itens.map(([n,v])=>`<div class="b"><span>${esc(n)}</span><span class="t"><i style="width:${Math.round(v/mx*100)}%"></i></span><b>${esc(fmt?fmt(v):v)}</b></div>`).join('')}</div>`:'<p class="meta">Sem dados ainda.</p>'}
function kpi(v,l,o={}){const t=o.ir?'button':'div';return `<${t} class="kpi ${o.cls||''}"${o.ir?` data-ir="${o.ir}"`:''}><b>${v}</b><span>${l}</span>${o.var!=null&&isFinite(o.var)?`<span class="var ${o.var>=0?'up':'down'}">${o.var>=0?'▲':'▼'} ${Math.abs(o.var).toFixed(0)}% vs período anterior</span>`:''}</${t}>`}
const semDados=t=>`<p class="meta">${t||'Ainda sem dados suficientes para este indicador.'}</p>`;

// ---------- dados comuns ----------
function situacao(p){if(!p)return 'sem';let st=p.status;
  if(!st)st=p.plano==='cancelado'?'cancelada':p.plano==='teste'?'teste':p.plano==='cortesia'?'cortesia':'ativa';
  if(['ativa','teste','cortesia'].includes(st)&&p.ate&&p.ate<Date.now())st='vencida';return st}
const ST_ASSIN={ativa:['Ativa','t-ok'],teste:['Em teste','t-info'],cortesia:['Cortesia','t-info'],pendente:['Pagamento pendente','t-al'],vencida:['Vencida','t-warn'],cancelada:['Cancelada','t-warn'],suspensa:['Suspensa','t-warn'],sem:['Sem plano','']};
const tagAssin=st=>{const[t,c]=ST_ASSIN[st]||[st,''];return `<span class="tag ${c}">${esc(t)}</span>`};
const ST_PAG={pendente:['Pendente','t-al'],pago:['Pago','t-ok'],recusado:['Recusado','t-warn'],reembolsado:['Reembolsado','t-info'],estornado:['Estornado','t-warn'],cancelado:['Cancelado','']};
const tagPag=(p)=>{let st=p.status;if(st==='pendente'&&p.venc&&p.venc<inicioDia(Date.now()))return `<span class="tag t-warn">Atrasado ${Math.floor((Date.now()-p.venc)/DIA)}d</span>`;const[t,c]=ST_PAG[st]||[st,''];return `<span class="tag ${c}">${esc(t)}</span>`};
const nomePlano=id=>{const c=S.cat.find(x=>x.id===id);return c?c.nome:({pro:'Pro',clinica:'Clínica',teste:'Teste grátis',cortesia:'Cortesia',cancelado:'Cancelado'}[id]||id||'—')};
// contas em lotes de 30 por consulta (uma ida ao banco a cada 30 contas, em vez de uma por conta)
async function contasDe(uids){const falta=[...new Set(uids)].filter(u=>u&&!S.contas.has(u)),ID=firebase.firestore.FieldPath.documentId(),lotes=[];
  for(let i=0;i<falta.length;i+=30)lotes.push(falta.slice(i,i+30));
  await Promise.all(lotes.map(async l=>{try{const s=await db.collection('contas').where(ID,'in',l).get();for(const d of s.docs)S.contas.set(d.id,{id:d.id,...d.data()})}catch(e){}for(const u of l)if(!S.contas.has(u))S.contas.set(u,{id:u})}));
  return uids.map(u=>S.contas.get(u)||{id:u})}
const nomeConta=c=>c?(c.nome||c.email||c.id):'—';
function liConta(c,dir){return `<button class="li" data-conta="${esc(c.id)}"><span class="av">${esc(ini(c.nome||c.email))}</span><span class="tx"><b>${esc(c.nome||'(sem nome)')}</b><span>${esc(c.email||c.id)}${c.tel?' · '+esc(c.tel):''}</span></span><span class="dir">${dir||''}</span></button>`}
function ligarContas(raiz){raiz.querySelectorAll('[data-conta]').forEach(b=>b.onclick=()=>ir('usuario/'+b.dataset.conta))}
async function q(p){return (await p.get()).docs.map(d=>({id:d.id,...d.data()}))}
async function pagsPeriodo(a,b){const [pagos,emitidos]=await Promise.all([q(db.collection('pagamentos').where('pagoEm','>=',a).where('pagoEm','<=',b).limit(3000)).catch(()=>[]),q(db.collection('pagamentos').where('venc','>=',a).where('venc','<=',b).limit(3000)).catch(()=>[])]);return{pagos:pagos.filter(p=>p.status==='pago'),emitidos}}
async function finPeriodo(a,b){if(!pode('fin.ver'))return [];return q(db.collection('financeiro').where('data','>=',isoDia(a)).where('data','<=',isoDia(b)).limit(3000)).catch(()=>[])}

// ======================================================================
// DASHBOARD
// ======================================================================
async function dashboard(){
  const m=S.met,pr=periodo();
  app.innerHTML=`<div class="cab"><div><h1>Visão geral</h1><p class="sub">${m?'Base atualizada '+desde(m.atualizado).replace('hoje','hoje')+' às '+new Date(m.atualizado).toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'})+(m.versao>=2?' · inclui os pagamentos recebidos depois disso':' · valores do período calculados agora'):'As métricas de base ainda não foram calculadas pelo robô'}</p></div></div>
    ${chipsPeriodo('dp')}<div id="dcorpo"><div class="card"><span class="esq"></span><span class="esq"></span><span class="esq"></span></div></div>`;
  ligarPeriodo('dp',dashboard);
  const ant={a:pr.a-(pr.b-pr.a)-1,b:pr.a-1},hojeI=inicioDia(Date.now()),anoI=new Date(new Date().getFullYear(),0,1).getTime(),bs=baldes(pr.a,pr.b),fv=pode('fin.ver');
  let K;
  if(m&&m.versao>=2&&m.dias){
    // rápido: os totais por dia já vêm prontos do robô (admin/metricas); ao vivo só os pagamentos recebidos depois da última atualização
    const novos=(await q(db.collection('pagamentos').where('pagoEm','>',m.atualizado).limit(500)).catch(()=>[])).filter(p=>p.status==='pago');
    const vivo=(a,b)=>novos.filter(p=>p.pagoEm>=a&&p.pagoEm<=b).reduce((t,p)=>t+(+p.valor||0),0);
    const f=m.fin||{},recB=serieDias(bs,'receita').map((v,i)=>(v||0)+(fv?(serieDias(bs,'outrasReceitas')[i]||0):0));
    for(const p of novos){const x=noBalde(bs,isoDia(p.pagoEm));if(x)recB[bs.indexOf(x)]+=+p.valor||0}
    K={rec:somaDias('receita',pr.a,pr.b)+vivo(pr.a,pr.b),rec0:somaDias('receita',ant.a,ant.b)+vivo(ant.a,ant.b),emit:somaDias('emitido',pr.a,pr.b),
      pendPer:Math.max(0,somaDias('aReceber',pr.a,pr.b)-novos.filter(p=>p.venc>=pr.a&&p.venc<=pr.b).reduce((t,p)=>t+(+p.valor||0),0)),
      inad:+f.inadimplencia||0,atrasN:+f.atrasados||0,mrr:+f.mrr||0,ticket:+f.ticket||0,prev30:+f.prev30||0,ativasN:(m.assin||{}).ativas||0,
      recHoje:somaDias('receita',hojeI,Date.now())+vivo(hojeI,Date.now()),recAno:somaDias('receita',anoI,Date.now())+vivo(anoI,Date.now()),
      outras:fv?somaDias('outrasReceitas',pr.a,pr.b):0,desp:fv?somaDias('despesas',pr.a,pr.b):0,recB,despB:serieDias(bs,'despesas').map(v=>v||0)};
  }else K=await dashAoVivo(pr,ant,hojeI,anoI,bs,fv);
  const {rec,rec0,emit,pendPer,inad,mrr,ticket,prev30,recHoje,recAno,outras,desp,recB,despB}=K;
  const us=m&&m.usuarios||{},as=m&&m.assin||{};
  const novos=somaDias('novos',pr.a,pr.b),novos0=somaDias('novos',ant.a,ant.b),testes=somaDias('testes',pr.a,pr.b),conv=somaDias('conversoes',pr.a,pr.b),canc=somaDias('cancel',pr.a,pr.b),novasA=somaDias('novasAssin',pr.a,pr.b);
  const vari=(a,b)=>b?((a-b)/b*100):null;
  const alertas=[];
  if(!m)alertas.push(['info','Para ver usuários, assinaturas e gráficos de crescimento, rode a ação "Administração do VetCamp" no GitHub (ela roda sozinha de hora em hora).']);
  else if(Date.now()-m.atualizado>3*3600e3)alertas.push(['','O robô não atualiza as métricas há '+desde(m.atualizado)+'. Confira a ação "Administração do VetCamp" no GitHub.']);
  if(inad>0)alertas.push(['ruim',`${K.atrasN} pagamento(s) atrasado(s), somando ${R$(inad)}.`]);
  if(as.vencem7)alertas.push(['info',`${as.vencem7} assinatura(s) ou teste(s) vencem nos próximos 7 dias.`]);
  if(S.robo&&S.robo.ok===false)alertas.push(['ruim','Última execução do robô com problema: '+(S.robo.erro||'')]);
  const pp=Object.entries(as.porPlano||{}).map(([k,v])=>[nomePlano(k),v.n]).sort((a,b)=>b[1]-a[1]);
  $('dcorpo').innerHTML=`${alertas.map(([c,t])=>`<div class="aviso ${c}">${esc(t)}</div>`).join('')}
   <div class="sec-t">Financeiro · ${esc(pr.rot)}</div>
   <div class="kpis">${kpi(R0(rec),'Recebido em assinaturas',{var:vari(rec,rec0)})}${kpi(R0(emit),'Faturado (cobranças emitidas)')}${kpi(R0(pendPer),'A receber no período')}${kpi(R0(inad),'Inadimplência (vencido)',{cls:inad?'ruim':'',ir:'cobranca'})}
    ${kpi(R0(mrr),'Receita recorrente mensal (MRR)')}${kpi(R0(mrr*12),'Receita recorrente anual (ARR)')}${kpi(R0(ticket),'Ticket médio')}${kpi(R0(prev30),'Previsão: próximos 30 dias')}
    ${kpi(R0(recHoje),'Recebido hoje')}${kpi(R0(recAno),'Recebido no ano')}${pode('fin.ver')?kpi(R0(rec+outras-desp),'Resultado (recebido − despesas)',{cls:rec+outras-desp<0?'ruim':'ok',ir:'financeiro'})+kpi(R0(desp),'Despesas pagas'):''}</div>
   <div class="card"><h2>Receitas${pode('fin.ver')?' e despesas':''}</h2>${grafico(bs,[{nome:'Recebido',v:recB},...(pode('fin.ver')?[{nome:'Despesas',v:despB,cls:'bar2'}]:[])],{fmt:R$,curto:curtoR,titulo:'Receitas e despesas'})}</div>
   <div id="d_site"></div>
   <div class="sec-t">Usuários</div>
   <div class="kpis">${kpi(us.total??'—','Contas cadastradas',{ir:'usuarios'})}${kpi(novos,'Novos no período',{var:vari(novos,novos0)})}${kpi(us.ativos30??'—','Ativos (30 dias)')}${kpi(us.inativos??'—','Inativos (30+ dias)')}
    ${kpi(us.ativos7??'—','Ativos (7 dias)')}${kpi(as.teste??'—','Em teste grátis',{ir:'testes'})}${kpi((us.bloqueados||0)+(us.desativados||0),'Bloqueados ou desativados',{cls:us.bloqueados?'ruim':''})}${kpi((us.autonomos??'—')+' · '+(us.clinicas??'—'),'Veterinários autônomos · clínicas')}</div>
   <div class="card"><h2>Crescimento de usuários</h2>${m?grafico(bs,[{nome:'Novos cadastros',v:serieDias(bs,'novos')},{nome:'Ativos em 7 dias',v:serieDias(bs,'ativos7','ultimo'),tipo:'linha'}],{titulo:'Crescimento'}):semDados('Aguardando o robô calcular as métricas.')}</div>
   <div class="sec-t">Assinaturas</div>
   <div class="kpis">${kpi(as.ativas??K.ativasN,'Ativas',{ir:'assinaturas'})}${kpi(as.vencidas??'—','Vencidas',{cls:as.vencidas?'ruim':''})}${kpi(as.canceladas??'—','Canceladas')}${kpi(novasA,'Novas no período')}
    ${kpi(testes?Math.min(100,Math.round(conv/testes*100))+'%':'—','Conversão de testes ('+conv+'/'+testes+')')}${kpi(K.ativasN+canc?((canc/(K.ativasN+canc))*100).toFixed(1)+'%':'0%','Cancelamento no período ('+canc+')',{cls:canc&&canc/(K.ativasN+canc)>.05?'ruim':''})}${kpi(as.pendentes??'—','Com pagamento pendente')}${kpi(as.vencem7??'—','Vencem em 7 dias')}</div>
   <div class="grid g2"><div class="card"><h2>Novas assinaturas × cancelamentos</h2>${m?grafico(bs,[{nome:'Novas',v:serieDias(bs,'novasAssin')},{nome:'Cancelamentos',v:serieDias(bs,'cancel'),cls:'bar2'}],{titulo:'Assinaturas',meio:true}):semDados()}</div>
    <div class="card"><h2>Distribuição por plano</h2>${barrasH(pp)}</div></div>
   <div class="card"><h2>Inadimplência ao longo do tempo</h2>${m?grafico(bs,[{nome:'Valor vencido',v:serieDias(bs,'inadimplencia','ultimo'),tipo:'linha'}],{fmt:R$,curto:curtoR,titulo:'Inadimplência'}):semDados()}<p class="meta">Guardado uma vez por dia pelo robô a partir de hoje.</p></div>`;
  if(pode('relatorios'))dashSite(pr,ant).catch(()=>{});
}

// cálculo completo no navegador (só enquanto o robô ainda não gravou as métricas novas)
async function dashAoVivo(pr,ant,hojeI,anoI,bs,fv){
  const [P1,P0,F1,ativas,pend]=await Promise.all([pagsPeriodo(pr.a,pr.b),pagsPeriodo(ant.a,ant.b),finPeriodo(pr.a,pr.b),
    q(db.collection('planos').where('status','==','ativa').limit(3000)).catch(()=>[]),q(db.collection('pagamentos').where('status','==','pendente').limit(3000)).catch(()=>[])]);
  const rec=P1.pagos.reduce((t,p)=>t+(+p.valor||0),0),rec0=P0.pagos.reduce((t,p)=>t+(+p.valor||0),0);
  const outras=F1.filter(f=>f.tipo==='receita'&&f.status==='pago').reduce((t,f)=>t+(+f.valor||0),0),desp=F1.filter(f=>f.tipo==='despesa'&&f.status==='pago').reduce((t,f)=>t+(+f.valor||0),0);
  const emit=P1.emitidos.filter(p=>p.status!=='cancelado').reduce((t,p)=>t+(+p.valor||0),0);
  const atras=pend.filter(p=>p.venc&&p.venc<hojeI),inad=atras.reduce((t,p)=>t+(+p.valor||0),0),pendPer=P1.emitidos.filter(p=>p.status==='pendente').reduce((t,p)=>t+(+p.valor||0),0);
  const ativasOk=ativas.filter(p=>situacao(p)==='ativa'),mrr=ativasOk.reduce((t,p)=>t+(+p.valor||0),0),ticket=ativasOk.length?mrr/ativasOk.length:0;
  const prev30=ativasOk.filter(p=>p.ate&&p.ate<=Date.now()+30*DIA).reduce((t,p)=>t+(+p.valor||0),0)+pend.filter(p=>p.venc&&p.venc>=hojeI&&p.venc<=Date.now()+30*DIA).reduce((t,p)=>t+(+p.valor||0),0);
  const [hoje,ano]=await Promise.all([pagsPeriodo(hojeI,Date.now()),pagsPeriodo(anoI,Date.now())]);
  const recB=bs.map(()=>0),despB=bs.map(()=>0);for(const p of P1.pagos){const x=noBalde(bs,isoDia(p.pagoEm));if(x)recB[bs.indexOf(x)]+=+p.valor||0}
  for(const f of F1){if(f.status!=='pago')continue;const x=noBalde(bs,f.data);if(!x)continue;if(f.tipo==='despesa')despB[bs.indexOf(x)]+=+f.valor||0;else recB[bs.indexOf(x)]+=+f.valor||0}
  return{rec,rec0,emit,pendPer,inad,atrasN:atras.length,mrr,ticket,prev30,ativasN:ativasOk.length,recHoje:hoje.pagos.reduce((t,p)=>t+(+p.valor||0),0),recAno:ano.pagos.reduce((t,p)=>t+(+p.valor||0),0),outras,desp,recB,despB}}

// site no Dashboard: só números reais da medição própria (Visitas e funil)
async function dashSite(pr,ant){const el=$('d_site');if(!el)return;
  const [D1,D0,on]=await Promise.all([analyticsDias(pr.a,pr.b),analyticsDias(ant.a,ant.b),q(db.collection('online').where('em','>=',Date.now()-3*60e3).limit(500)).catch(()=>[])]);
  if(!$('d_site'))return;
  if(!D1.length&&!D0.length&&!on.length){el.innerHTML=`<div class="sec-t">Site · ${esc(pr.rot)}</div><div class="card">${semDados('Ainda sem visitas medidas neste período. A medição começa quando a função vetcampEvento é publicada.')}</div>`;return}
  const u1=somaA(D1,'unicos'),u0=somaA(D0,'unicos'),v1=somaA(D1,'funil.visita'),c1=somaA(D1,'funil.cadFim'),a1=somaA(D1,'funil.assinFim');
  const tx=(n,d)=>d?(n/d*100).toFixed(1).replace('.',',')+'%':'—',vr=(a,b)=>b?((a-b)/b*100):null;
  el.innerHTML=`<div class="sec-t">Site · ${esc(pr.rot)}</div><div class="kpis">${kpi(on.length,'Pessoas no site agora',{ir:'visitas'})}${kpi(u1,'Visitantes únicos',{var:vr(u1,u0),ir:'visitas'})}${kpi(somaA(D1,'pv'),'Páginas vistas')}${kpi(tx(c1,v1),'Visita → cadastro ('+c1+')',{ir:'visitas'})}${kpi(tx(a1,v1),'Visita → assinatura ('+a1+')',{ir:'visitas'})}${kpi(somaA(D1,'funil.planos'),'Viram os planos')}</div>`}

// ======================================================================
// USUÁRIOS
// ======================================================================
const UF={q:'',st:'',pl:'',de:'',ate:'',ord:'cadastro',cursor:null,lista:[],fim:false};
async function usuarios(){
  app.innerHTML=`<div class="cab"><div><h1>Usuários</h1><p class="sub">Contas do VetCamp. Toque numa conta para ver o perfil completo.</p></div><div class="btns">${pode('ver')?'<button class="btn sm" id="u_csv">Exportar CSV</button>':''}</div></div>
   <div class="busca"><input class="inp" id="u_q" type="search" placeholder="Buscar por nome, e-mail ou telefone" value="${esc(UF.q)}" aria-label="Buscar usuário"><button class="btn" id="u_ir">Buscar</button></div>
   <div class="chips" id="u_st">${[['','Todas'],['ativa','Assinantes'],['teste','Em teste'],['pendente','Pendentes'],['vencida','Vencidas'],['cancelada','Canceladas'],['sem','Sem plano'],['susp','Suspensas']].map(([k,t])=>`<button class="chip" data-st="${k}" aria-pressed="${UF.st===k}">${t}</button>`).join('')}</div>
   <details class="card" style="padding:10px 14px"><summary style="cursor:pointer;font-weight:700">Mais filtros e ordem</summary><div class="fgrid" style="margin-top:10px">
     <div class="fld"><label for="u_pl">Plano</label><select id="u_pl"><option value="">Todos</option>${[...new Set([...S.cat.map(c=>c.id),'pro','clinica','cortesia'])].map(k=>`<option value="${esc(k)}"${UF.pl===k?' selected':''}>${esc(nomePlano(k))}</option>`).join('')}</select></div>
     <div class="fld"><label for="u_ord">Ordenar por</label><select id="u_ord">${[['cadastro','Mais recentes'],['authUltimo','Último acesso'],['nome','Nome (A–Z)']].map(([k,t])=>`<option value="${k}"${UF.ord===k?' selected':''}>${t}</option>`).join('')}</select></div>
     <div class="fld"><label for="u_de">Cadastro desde</label><input type="date" id="u_de" value="${esc(UF.de)}"></div><div class="fld"><label for="u_ate">Cadastro até</label><input type="date" id="u_ate" value="${esc(UF.ate)}"></div></div></details>
   <div id="u_lista" class="lista"><div class="vazio">Carregando…</div></div><div id="u_mais" style="margin-top:10px"></div>`;
  const re=()=>{UF.cursor=null;UF.lista=[];UF.fim=false;buscarUsuarios(true)};
  $('u_ir').onclick=()=>{UF.q=$('u_q').value.trim();re()};$('u_q').onkeydown=e=>{if(e.key==='Enter'){UF.q=e.target.value.trim();re()}};
  $('u_st').onclick=e=>{const b=e.target.closest('[data-st]');if(!b)return;UF.st=b.dataset.st;$('u_st').querySelectorAll('.chip').forEach(c=>c.setAttribute('aria-pressed',c===b));re()};
  ['u_pl','u_ord','u_de','u_ate'].forEach(i=>$(i).onchange=()=>{UF.pl=$('u_pl').value;UF.ord=$('u_ord').value;UF.de=$('u_de').value;UF.ate=$('u_ate').value;re()});
  if($('u_csv'))$('u_csv').onclick=e=>uma(e.target,exportarUsuarios);
  if(UF.lista.length&&Date.now()-(UF.em||0)<120e3)pintarUsuarios();else re();
}
async function buscarUsuarios(limpar){
  const L=$('u_lista');if(!L)return;if(limpar)L.innerHTML='<div class="vazio">Carregando…</div>';
  let res=[];const col=db.collection('contas');
  try{
    if(UF.q){const t=UF.q.toLowerCase(),cap=UF.q.charAt(0).toUpperCase()+UF.q.slice(1),dig=UF.q.replace(/\D/g,'');
      const qs=[col.orderBy('email').startAt(t).endAt(t+'').limit(30),col.orderBy('nome').startAt(cap).endAt(cap+'').limit(30),col.orderBy('nome').startAt(UF.q).endAt(UF.q+'').limit(30)];
      if(dig.length>=4)qs.push(col.orderBy('tel').startAt(UF.q).endAt(UF.q+'').limit(30));
      const r=await Promise.all(qs.map(x=>q(x).catch(()=>[])));const vis=new Set();for(const l of r)for(const c of l)if(!vis.has(c.id)){vis.add(c.id);res.push(c)}UF.fim=true}
    else if(UF.st==='susp'){const bl=await q(db.collection('bloqueios').limit(500));res=await contasDe(bl.map(b=>b.id));UF.fim=true}
    else if(UF.st||UF.pl){let x=col;if(UF.st)x=x.where('st','==',UF.st);if(UF.pl)x=x.where('pl','==',UF.pl);res=await q(x.limit(500));UF.fim=true;
      res.sort((a,b)=>UF.ord==='nome'?String(a.nome||'').localeCompare(String(b.nome||'')):(b[UF.ord]||0)-(a[UF.ord]||0))}
    else{let x=col.orderBy(UF.ord,UF.ord==='nome'?'asc':'desc');
      if(UF.ord==='cadastro'){if(UF.de)x=x.where('cadastro','>=',deIso(UF.de)-12*3600e3);if(UF.ate)x=x.where('cadastro','<=',deIso(UF.ate)+12*3600e3)}
      if(UF.cursor)x=x.startAfter(UF.cursor);const s=await x.limit(40).get();res=s.docs.map(d=>({id:d.id,...d.data()}));UF.cursor=s.docs[s.docs.length-1]||UF.cursor;UF.fim=s.docs.length<40;
      // contas criadas há pouco ainda não têm a data de cadastro do servidor (o robô completa em até 1 hora): entram no topo
      if(limpar&&UF.ord==='cadastro'&&!UF.de&&!UF.ate){const novas=(await q(col.orderBy('criado','desc').limit(15)).catch(()=>[])).filter(c=>!c.cadastro);res=[...novas,...res.filter(c=>!novas.some(n=>n.id===c.id))]}
      if(limpar&&!res.length&&!UF.de&&!UF.ate){res=await q(col.limit(40));UF.fim=true}}
  }catch(e){L.innerHTML='<div class="vazio">Não foi possível carregar: '+esc(e.message)+'</div>';return}
  if((UF.de||UF.ate)&&(UF.q||UF.st||UF.pl))res=res.filter(c=>(!UF.de||(c.cadastro||0)>=deIso(UF.de)-12*3600e3)&&(!UF.ate||(c.cadastro||0)<=deIso(UF.ate)+12*3600e3));
  for(const c of res)S.contas.set(c.id,c);
  UF.lista=limpar?res:[...UF.lista,...res];UF.em=Date.now();pintarUsuarios();
}
function pintarUsuarios(){const L=$('u_lista');if(!L)return;
  L.innerHTML=UF.lista.length?UF.lista.map(c=>liConta(c,`${tagAssin(c.st||'sem')}<span class="meta" style="display:block">${c.pl?esc(nomePlano(c.pl)):''}</span><span class="meta" style="display:block">${esc(desde(Math.max(c.ultimo||0,c.authUltimo||0)))}</span>`)).join(''):'<div class="vazio">Nenhuma conta encontrada.</div>';
  ligarContas(L);
  $('u_mais').innerHTML=UF.fim?`<p class="meta">${UF.lista.length} conta(s)</p>`:`<button class="btn" id="u_carr" style="width:100%">Carregar mais</button>`;
  if($('u_carr'))$('u_carr').onclick=()=>buscarUsuarios(false);
}
async function exportarUsuarios(){let todas=[],cur=null;for(let i=0;i<50;i++){let x=db.collection('contas').orderBy('cadastro','desc').limit(500);if(cur)x=x.startAfter(cur);const s=await x.get();todas.push(...s.docs.map(d=>({id:d.id,...d.data()})));cur=s.docs[s.docs.length-1];if(s.docs.length<500)break}
  if(!todas.length)todas=await q(db.collection('contas').limit(5000));
  baixarCSV('vetcamp-usuarios',['id','nome','email','telefone','cidade','uf','crmv','tipo','plano','situacao','cadastro','ultimo_acesso','animais','clientes','consultas'],
    todas.map(c=>[c.id,c.nome,c.email,c.tel,c.cidade,c.uf,c.crmv,c.tipo,nomePlano(c.pl),(ST_ASSIN[c.st||'sem']||[''])[0],dt(c.cadastro||c.authCriado),dt(Math.max(c.ultimo||0,c.authUltimo||0)),c.nPac||0,c.nCli||0,c.nCons||0]));
  audit('exportou usuários (CSV)','','',todas.length+' contas')}
function baixarCSV(nome,cab,linhas){const csv=[cab,...linhas].map(r=>r.map(v=>{let s=String(v??'');if(/^[=+\-@]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"'}).join(';')).join('\r\n');
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['﻿'+csv],{type:'text/csv;charset=utf-8'}));a.download=nome+'-'+isoDia(Date.now())+'.csv';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),3000);toast('Planilha baixada')}

// ---------- perfil do usuário ----------
async function perfil(uid){
  if(!uid){ir('usuarios');return}
  app.innerHTML='<div class="card"><span class="esq"></span><span class="esq"></span><span class="esq"></span></div>';
  const doc=async p=>{try{const s=await db.doc(p).get();return s.exists?s.data():null}catch(e){return null}};
  let dados;if(S.perfLocal&&S.perfLocal.uid===uid&&Date.now()-S.perfLocal.em<15e3){dados=S.perfLocal.dados;S.perfLocal=null}
  else dados=await Promise.all([doc('contas/'+uid),doc('planos/'+uid),doc('bloqueios/'+uid),
    q(db.collection('planos/'+uid+'/hist').orderBy('em','desc').limit(50)).catch(()=>[]),q(db.collection('pagamentos').where('uid','==',uid).limit(200)).catch(()=>[]),
    q(db.collection('chamados').where('uid','==',uid).limit(50)).catch(()=>[]),pode('auditoria')?q(db.collection('auditoria').where('alvo','==',uid).limit(50)).catch(()=>[]):Promise.resolve(null)]);
  S.perfUlt={uid,dados};const [c,pl,bl,hist,pags,cham,aud]=dados;
  const C={id:uid,...(c||{})};S.contas.set(uid,C);const st=situacao(pl);pags.sort((a,b)=>(b.venc||b.criado||0)-(a.venc||a.criado||0));
  const pago=pags.filter(p=>p.status==='pago').reduce((t,p)=>t+(+p.valor||0),0),hojeI=inicioDia(Date.now()),atr=pags.filter(p=>p.status==='pendente'&&p.venc&&p.venc<hojeI),aberto=pags.filter(p=>p.status==='pendente').reduce((t,p)=>t+(+p.valor||0),0);
  const ult=Math.max(C.ultimo||0,C.authUltimo||0),mods=Object.entries(C.usoMods||{}).filter(x=>x[1]>0).sort((a,b)=>b[1]-a[1]);
  const MODN={consultas:'Consultas',meds:'Medicação',vacinas:'Vacinas',exames:'Exames',agenda:'Agenda',financeiro:'Financeiro',docs:'Documentos',repro:'Reprodução',casco:'Casco',odonto:'Odonto',evolucao:'Internação',orcamentos:'Orçamentos',estoque:'Estoque',despesas:'Despesas'};
  const ae=pode('assin.editar');
  app.innerHTML=`<div class="cab"><div style="display:flex;gap:12px;align-items:center"><span class="av" style="width:52px;height:52px;border-radius:50%;background:var(--panel);display:grid;place-items:center;font-weight:800;font-size:18px;color:var(--brand)">${esc(ini(C.nome||C.email))}</span>
     <div style="min-width:0"><h1>${esc(C.nome||'(sem nome)')}</h1><p class="sub" style="margin:0">${esc(C.email||uid)} ${tagAssin(st)} ${bl?'<span class="tag t-warn">Conta suspensa</span>':''}${C.desativado?' <span class="tag t-warn">Login desativado</span>':''}</p></div></div>
     <button class="btn sm" onclick="history.back()">Voltar</button></div>
   ${ae||pode('contas.suspender')?`<div class="btns" style="margin:0 0 12px">${ae?`<button class="btn pri" data-a="plano">Alterar plano</button><button class="btn" data-a="teste">Conceder teste</button><button class="btn" data-a="estender">Estender</button>`:''}${pode('pag.editar')?'<button class="btn" data-a="pagamento">Registrar pagamento</button>':''}
     ${ae&&!['cancelada','sem'].includes(st)?'<button class="btn" data-a="cancelar">Cancelar assinatura</button>':''}${pode('contas.suspender')?(bl?'<button class="btn" data-a="reativarConta">Reativar conta</button>':'<button class="btn perigo" data-a="suspender">Suspender conta</button>'):''}
     ${pode('contas.servidor')?'<button class="btn ghost" data-a="mais">Mais…</button>':''}</div>`:''}
   ${bl?`<div class="aviso ruim">Conta suspensa em ${dt(bl.em)}${bl.motivo?': '+esc(bl.motivo):''}. O app mostra o aviso e não abre.</div>`:''}
   ${atr.length?`<div class="aviso ruim">${atr.length} pagamento(s) atrasado(s): ${R$(atr.reduce((t,p)=>t+(+p.valor||0),0))}</div>`:''}
   <div class="grid g2">
    <div class="card"><h2>Assinatura</h2>${pl?`<dl class="dl"><dt>Plano</dt><dd>${esc(nomePlano(pl.plano))}</dd><dt>Situação</dt><dd>${tagAssin(st)}</dd><dt>Valor</dt><dd>${R$(pl.valor)}/mês${pl.ciclo==='anual'?' (anual)':''}</dd>
      <dt>Início</dt><dd>${dt(pl.inicio||pl.desde)}</dd><dt>${st==='teste'?'Teste até':'Válida até / próxima cobrança'}</dt><dd>${dt(pl.ate)}</dd><dt>Forma de pagamento</dt><dd>${esc(pl.forma||(pl.gateway?'Asaas':'—'))}</dd>
      ${pl.cupom?`<dt>Cupom</dt><dd>${esc(pl.cupom)}</dd>`:''}${pl.motivoCancel?`<dt>Motivo do cancelamento</dt><dd>${esc(pl.motivoCancel)}</dd>`:''}${pl.nota?`<dt>Anotação</dt><dd>${esc(pl.nota)}</dd>`:''}</dl>`:'<p class="meta">Sem assinatura. Use "Alterar plano" ou "Conceder teste".</p>'}</div>
    <div class="card"><h2>Situação financeira</h2><dl class="dl"><dt>Total pago</dt><dd>${R$(pago)}</dd><dt>Em aberto</dt><dd>${R$(aberto)}</dd><dt>Atrasado</dt><dd class="${atr.length?'down':''}">${R$(atr.reduce((t,p)=>t+(+p.valor||0),0))}</dd><dt>Pagamentos</dt><dd>${pags.length}</dd></dl></div></div>
   <div class="card"><h2>Pagamentos</h2>${pags.length?`<div class="lista">${pags.slice(0,30).map(p=>`<button class="li" data-pag="${esc(p.id)}"><span class="tx"><b>${R$(p.valor)} · ${esc(nomePlano(p.plano))}</b><span>Venc. ${dt(p.venc)}${p.pagoEm?' · pago em '+dt(p.pagoEm):''} · ${esc(p.forma||'')} · ${p.origem==='gateway'?'Asaas':'manual'}</span></span><span class="dir">${tagPag(p)}</span></button>`).join('')}</div>`:'<p class="meta">Nenhum pagamento registrado.</p>'}</div>
   <div class="grid g2"><div class="card"><h2>Informações</h2><dl class="dl"><dt>Nome</dt><dd>${esc(C.nome||'—')}</dd><dt>E-mail</dt><dd>${esc(C.email||'—')}</dd><dt>Telefone</dt><dd>${esc(C.tel||'—')}</dd>
      <dt>Cidade / UF</dt><dd>${esc([C.cidade,C.uf].filter(Boolean).join(' / ')||'—')}</dd><dt>CRMV</dt><dd>${esc(C.crmv||'—')}</dd><dt>Tipo</dt><dd>${C.tipo==='clinica'?'Clínica (equipe)':C.tipo==='autonomo'?'Veterinário autônomo':'—'}</dd>
      <dt>Clínica / serviço</dt><dd>${esc(C.clinica||'—')}</dd><dt>Entrada</dt><dd>${esc(C.provedor==='google.com'?'Google':C.provedor?'E-mail e senha':'—')}</dd><dt>Cadastro</dt><dd>${dt(C.cadastro||C.authCriado||C.criado)}</dd>
      <dt>Último acesso</dt><dd>${ult?dth(ult)+' ('+desde(ult)+')':'—'}</dd><dt>Aparelho</dt><dd>${esc(C.plataforma||'—')}</dd><dt>Código</dt><dd><code>${esc(uid)}</code></dd></dl></div>
    <div class="card"><h2>Atividade na plataforma</h2><dl class="dl" style="margin-bottom:10px"><dt>Animais</dt><dd>${C.nPac||0}</dd><dt>Clientes</dt><dd>${C.nCli||0}</dd><dt>Consultas</dt><dd>${C.nCons||0}</dd></dl>
      <h3>Uso por módulo</h3>${barrasH(mods.slice(0,8).map(([k,v])=>[MODN[k]||k,v]))}
      <h3 style="margin-top:12px">Dias de acesso recentes</h3><p class="meta">${(C.acessos||[]).length?(C.acessos||[]).slice(0,14).map(d=>esc(d.split('-').reverse().slice(0,2).join('/'))).join(' · '):'Ainda sem registro (aparece quando a pessoa abrir o app novo).'}</p></div></div>
   <div class="card" id="p_ia"><h2>Estagiário IA</h2><p class="meta">Carregando…</p></div>
   <div class="card"><h2>Observações internas</h2>${pode('assin.editar')?`<textarea class="inp" id="obsAdm" rows="3" maxlength="2000" style="min-height:80px">${esc(C.obsAdm||'')}</textarea><div class="btns" style="margin-top:8px"><button class="btn sm" id="obsSalvar">Salvar observação</button></div>`:`<p>${esc(C.obsAdm||'—')}</p>`}<p class="meta">Só a equipe vê.</p></div>
   <div class="grid g2"><div class="card"><h2>Histórico da assinatura</h2>${hist.length?hist.map(h=>`<p style="margin:6px 0"><b>${esc(h.acao)}</b> <span class="meta">${dth(h.em)} · ${esc(h.porEmail||h.por||'')}</span><br><span class="meta">${esc(nomePlano(h.de)||h.de||'')} → ${esc(nomePlano(h.para)||h.para||'')}${h.valor!=null?' · '+R$(h.valor):''}${h.obs?' · '+esc(h.obs):''}</span></p>`).join(''):'<p class="meta">Sem alterações registradas.</p>'}</div>
    <div class="card"><h2>Suporte</h2>${cham.length?cham.sort((a,b)=>(b.atualizado||0)-(a.atualizado||0)).map(x=>`<p style="margin:6px 0"><a href="#/chamado/${esc(x.id)}">${esc(x.assunto)}</a> <span class="meta">· ${esc(x.status)} · ${dt(x.criado)}</span></p>`).join(''):'<p class="meta">Nenhum chamado.</p>'}</div></div>
   ${aud?`<div class="card"><h2>Histórico de alterações (auditoria)</h2>${aud.length?aud.sort((a,b)=>b.em-a.em).map(a=>`<p style="margin:6px 0"><b>${esc(a.acao)}</b> <span class="meta">${dth(a.em)} · ${esc(a.porEmail)}</span>${a.detalhe?'<br><span class="meta">'+esc(a.detalhe)+'</span>':''}</p>`).join(''):'<p class="meta">Nenhuma ação registrada.</p>'}</div>`:''}`;
  app.querySelectorAll('[data-pag]').forEach(b=>b.onclick=()=>verPagamento(pags.find(p=>p.id===b.dataset.pag),()=>perfil(uid)));
  if($('obsSalvar'))$('obsSalvar').onclick=e=>uma(e.target,async()=>{const v=$('obsAdm').value.slice(0,2000);await db.doc('contas/'+uid).update({obsAdm:v});await audit('observação interna',uid,C.email,v.slice(0,200));toast('Observação salva')});
  app.querySelectorAll('[data-a]').forEach(b=>b.onclick=()=>acaoConta(b.dataset.a,uid,C,pl,bl));
  const mes=isoDia(Date.now()).slice(0,7);Promise.all([db.doc('iaUso/'+uid+'_'+mes).get().catch(()=>null),db.doc('iaCreditos/'+uid).get().catch(()=>null)]).then(([u,x])=>{const el=$('p_ia');if(!el)return;const us=u&&u.exists?u.data():{},ex=x&&x.exists?x.data():{};
    el.innerHTML=`<h2>Estagiário IA</h2><dl class="dl"><dt>Mensagens no mês</dt><dd>${us.msgs||0}</dd><dt>Áudio no servidor</dt><dd>${Math.round((us.seg||0)/60)} min</dd><dt>Custo no mês</dt><dd>${R$(us.custoBrl||0)}</dd><dt>Créditos extras</dt><dd>${Math.round((ex.saldoSeg||0)/60)} min · ${ex.saldoMsgs||0} mensagens</dd></dl>${pode('assin.editar')?'<button class="btn sm" id="p_iacred" style="margin-top:8px">Liberar créditos de IA</button>':''}`;
    if($('p_iacred'))$('p_iacred').onclick=()=>folha('Liberar créditos de IA',`<div class="fgrid"><div class="fld"><label for="pc_m">Minutos de áudio a mais</label><input id="pc_m" inputmode="numeric" value="0"></div><div class="fld"><label for="pc_n">Mensagens a mais</label><input id="pc_n" inputmode="numeric" value="100"></div></div><div class="fld"><label for="pc_o">Motivo</label><input id="pc_o" maxlength="200"></div><button class="btn pri" id="pc_ok" style="width:100%">Liberar</button>`,()=>{
      $('pc_ok').onclick=e=>uma(e.target,async()=>{const m=Math.max(0,nIn($('pc_m').value)),n=Math.max(0,nIn($('pc_n').value));if(!(m||n)){toast('Informe a quantidade',true);return}await iaLiberar(uid,C.email,m,n,$('pc_o').value);fecharFolha();perfil(uid)})})}).catch(()=>{});
}

// grava a assinatura + histórico + resumo da conta + auditoria (tudo junto)
async function salvarAssin(uid,C,antes,novo,acao,obs){
  const d={...(antes||{}),...novo,atualizado:Date.now(),por:U.uid};for(const k of Object.keys(d))if(d[k]===undefined||d[k]===null)delete d[k];
  if(!d.plano)d.plano='pro';if(d.valor==null)d.valor=0;
  const stA=situacao(antes),stN=situacao(d),em=Date.now();
  // tudo numa ida só ao banco: assinatura, histórico, resumo da conta e auditoria
  const h={acao,de:antes?(antes.status||antes.plano||''):'',para:d.status||'',valor:+d.valor||0,em,por:U.uid,porEmail:U.email||'',obs:String(obs||'').slice(0,300)};
  const hs=[h];if(stA==='teste'&&stN==='ativa')hs.push({acao:'converteu (teste → assinatura)',de:'teste',para:'ativa',valor:+d.valor||0,em:em+1,por:U.uid,porEmail:U.email||''});
  const ad=auditDoc('assinatura: '+acao,uid,C&&C.email,(obs||'')+' ['+stA+' → '+stN+']',antes||null,d);
  const lote=comConta=>{const b=db.batch();b.set(db.doc('planos/'+uid),d);for(const x of hs)b.set(db.collection('planos/'+uid+'/hist').doc(),x);if(comConta)b.update(db.doc('contas/'+uid),{pl:d.plano,st:stN});b.set(db.collection('auditoria').doc(),ad);return b.commit()};
  await lote(true).catch(e=>{if(String(e.code).includes('not-found'))return lote(false);throw e});
  // atualiza o que já está na tela e na lista de usuários
  const cc=S.contas.get(uid);if(cc){cc.pl=d.plano;cc.st=stN}const li=UF.lista.find(x=>x.id===uid);if(li){li.pl=d.plano;li.st=stN}
  if(S.perfUlt&&S.perfUlt.uid===uid){const [c,,bl,hist,pags,cham,aud]=S.perfUlt.dados;S.perfLocal={uid,em:Date.now(),dados:[c?{...c,pl:d.plano,st:stN}:c,d,bl,[...hs.slice().reverse(),...hist],pags,cham,aud?[ad,...aud]:aud]}}
  return d;
}
function opcoesPlanos(sel){const l=S.cat.filter(c=>c.ativo!==false);const base=l.length?l:[{id:'pro',nome:'Pro',mensal:129,anual:1290},{id:'clinica',nome:'Clínica',mensal:399,anual:3990}];
  return base.map(c=>`<option value="${esc(c.id)}" data-m="${+c.mensal||0}" data-a="${+c.anual||0}" data-t="${+c.testeDias||S.cfg.testeDias}"${sel===c.id?' selected':''}>${esc(c.nome)} · ${R0(c.mensal)}/mês</option>`).join('')}
function acaoConta(a,uid,C,pl,bl){
  const hoje=isoDia(Date.now());
  if(a==='plano'){folha('Alterar plano',`<div class="fld"><label for="ap_pl">Plano</label><select id="ap_pl">${opcoesPlanos(pl&&pl.plano)}</select></div>
     <div class="fgrid"><div class="fld"><label for="ap_ci">Cobrança</label><select id="ap_ci"><option value="mensal">Mensal</option><option value="anual"${pl&&pl.ciclo==='anual'?' selected':''}>Anual</option></select></div>
     <div class="fld"><label for="ap_val">Valor por mês (R$)</label><input id="ap_val" inputmode="decimal"></div>
     <div class="fld"><label for="ap_st">Situação</label><select id="ap_st"><option value="ativa">Ativa (pagamento em dia)</option><option value="pendente">Aguardando pagamento</option><option value="cortesia">Cortesia (sem cobrança)</option></select></div>
     <div class="fld"><label for="ap_ate">Válida até / próxima cobrança</label><input type="date" id="ap_ate"></div></div>
     <div class="fld"><label for="ap_forma">Forma de pagamento</label><select id="ap_forma">${['pix','boleto','cartao','transferencia','dinheiro','asaas'].map(f=>`<option${pl&&pl.forma===f?' selected':''}>${f}</option>`).join('')}</select></div>
     <div class="fld"><label for="ap_obs">Observação</label><input id="ap_obs" maxlength="300"></div>
     <p class="meta">Isto só muda a assinatura no VetCamp. Não cria cobrança: para cobrar, use "Registrar pagamento" (ou a cobrança do Asaas, quando ligado).</p><button class="btn pri" id="ap_ok" style="width:100%">Salvar plano</button>`,w=>{
      const pre=()=>{const o=$('ap_pl').selectedOptions[0],anual=$('ap_ci').value==='anual';$('ap_val').value=String(anual&&+o.dataset.a?Math.round(+o.dataset.a/12*100)/100:+o.dataset.m);
        const f=new Date();f.setMonth(f.getMonth()+(anual?12:1));if(!$('ap_ate').value||$('ap_ate').dataset.auto)$('ap_ate').value=isoDia(f.getTime()),$('ap_ate').dataset.auto=1};
      $('ap_pl').onchange=pre;$('ap_ci').onchange=pre;pre();if(pl&&pl.valor){$('ap_val').value=pl.valor}if(pl&&pl.ate&&pl.ate>Date.now()){$('ap_ate').value=isoDia(pl.ate)}
      $('ap_ok').onclick=e=>uma(e.target,async()=>{const st=$('ap_st').value,ate=$('ap_ate').value;
        await salvarAssin(uid,C,pl,{plano:$('ap_pl').value,ciclo:$('ap_ci').value,valor:nIn($('ap_val').value),status:st,ate:ate?deIso(ate)+11*3600e3:undefined,proxCobranca:ate?deIso(ate):undefined,forma:$('ap_forma').value,inicio:(pl&&pl.inicio)||Date.now(),canceladoEm:null,motivoCancel:null},'plano alterado',$('ap_obs').value);
        toast('Plano salvo');fecharFolha();perfil(uid)})})}
  else if(a==='teste'){folha('Conceder teste grátis',`<div class="fld"><label for="at_pl">Plano do teste</label><select id="at_pl">${opcoesPlanos('pro')}</select></div><div class="fld"><label for="at_d">Dias de teste</label><input id="at_d" inputmode="numeric" value="${+S.cfg.testeDias||14}"></div><button class="btn pri" id="at_ok" style="width:100%">Conceder teste</button>`,()=>{
      $('at_ok').onclick=e=>uma(e.target,async()=>{const d=Math.max(1,Math.min(90,nIn($('at_d').value)));const o=$('at_pl').selectedOptions[0];
        await salvarAssin(uid,C,pl,{plano:$('at_pl').value,status:'teste',valor:+o.dataset.m||0,ate:Date.now()+d*DIA,inicio:(pl&&pl.inicio)||undefined},'teste concedido',d+' dias');toast('Teste concedido');fecharFolha();perfil(uid)})})}
  else if(a==='estender'){if(!pl){toast('Esta conta ainda não tem assinatura',true);return}
    folha('Estender assinatura',`<p class="meta">Válida até ${dt(pl.ate)}.</p><div class="chips">${[7,15,30,90,365].map(n=>`<button class="chip" data-d="${n}">+${n} dias</button>`).join('')}</div><div class="fld"><label for="ae_d">Dias a acrescentar</label><input id="ae_d" inputmode="numeric" value="30"></div><div class="fld"><label for="ae_obs">Motivo</label><input id="ae_obs" maxlength="300" placeholder="Ex.: compensação por instabilidade"></div><button class="btn pri" id="ae_ok" style="width:100%">Estender</button>`,w=>{
      w.querySelectorAll('[data-d]').forEach(b=>b.onclick=()=>$('ae_d').value=b.dataset.d);
      $('ae_ok').onclick=e=>uma(e.target,async()=>{const n=Math.max(1,Math.min(730,nIn($('ae_d').value)));const base=Math.max(pl.ate||0,Date.now());const st=situacao(pl);
        await salvarAssin(uid,C,pl,{ate:base+n*DIA,status:st==='vencida'?(pl.status==='teste'?'teste':'ativa'):pl.status||st},'estendida',`+${n} dias. ${$('ae_obs').value}`);toast('Assinatura estendida');fecharFolha();perfil(uid)})})}
  else if(a==='cancelar'){folha('Cancelar assinatura',`<div class="fld"><label for="ac_m">Motivo</label><select id="ac_m">${['Preço','Não usa mais','Foi para outro sistema','Problemas técnicos','Encerrou a atividade','Inadimplência','Outro'].map(x=>`<option>${x}</option>`).join('')}</select></div><div class="fld"><label for="ac_obs">Detalhe</label><input id="ac_obs" maxlength="250"></div><p class="meta">A assinatura fica como cancelada. Não há estorno automático: se precisar devolver dinheiro, registre o reembolso no pagamento.</p><button class="btn perigo" id="ac_ok" style="width:100%">Confirmar cancelamento</button>`,()=>{
      $('ac_ok').onclick=e=>{if(!confirma('Cancelar a assinatura de '+nomeConta(C)+'?'))return;uma(e.target,async()=>{await salvarAssin(uid,C,pl,{status:'cancelada',canceladoEm:Date.now(),motivoCancel:($('ac_m').value+' '+$('ac_obs').value).trim().slice(0,300)},'cancelada',$('ac_m').value);toast('Assinatura cancelada');fecharFolha();perfil(uid)})}})}
  else if(a==='pagamento')registrarPagamento(uid,C,pl,()=>perfil(uid));
  else if(a==='suspender'){folha('Suspender conta',`<p>A conta fica bloqueada na hora: o app mostra "Conta suspensa" e não abre. Os dados continuam guardados.</p><div class="fld"><label for="as_m">Motivo (aparece para a pessoa)</label><input id="as_m" maxlength="500" placeholder="Ex.: pagamento pendente desde 10/12"></div><button class="btn perigo" id="as_ok" style="width:100%">Suspender agora</button>`,()=>{
      $('as_ok').onclick=e=>{if(!confirma('Suspender o acesso de '+nomeConta(C)+'?'))return;uma(e.target,async()=>{const d={motivo:$('as_m').value.trim().slice(0,500),em:Date.now(),por:U.uid};await db.doc('bloqueios/'+uid).set(d);await audit('conta suspensa',uid,C.email,d.motivo);toast('Conta suspensa');fecharFolha();perfil(uid)})}})}
  else if(a==='reativarConta'){if(!confirma('Reativar o acesso de '+nomeConta(C)+'?'))return;db.doc('bloqueios/'+uid).delete().then(()=>audit('conta reativada',uid,C.email,'')).then(()=>{toast('Conta reativada');perfil(uid)}).catch(falha)}
  else if(a==='mais'){folha('Mais ações',`<div class="mais">${C.desativado?'<button data-s="reativar">Reativar login</button>':'<button data-s="desativar">Desativar login (a pessoa não consegue entrar)</button>'}${pode('*')||P.papel==='super'?'<button data-s="apagar" style="color:var(--warn)">Apagar conta e dados (LGPD)</button>':''}</div><p class="meta" style="margin-top:10px">Feito pelo robô do servidor em até 1 hora. Apagar remove a conta, os animais, fotos e links; a assinatura e os pagamentos ficam para fins fiscais, sem o e-mail.</p>`,w=>{
      w.querySelectorAll('[data-s]').forEach(b=>b.onclick=async()=>{const tipo=b.dataset.s;
        if(tipo==='apagar'){if(!confirma('Isto apaga a conta e TODOS os dados dela, sem volta.',C.email||uid))return}else if(!confirma(tipo==='desativar'?'Desativar o login desta conta?':'Reativar o login desta conta?'))return;
        try{await db.collection('adminAcoes').add({tipo,uid,email:String(C.email||'').slice(0,200),criado:Date.now(),por:U.uid,estado:'pendente'});await audit('pedido ao servidor: '+tipo,uid,C.email,'');toast('Pedido enviado ao robô do servidor');fecharFolha()}catch(e){falha(e)}})})}
}

// ---------- pagamentos manuais (Pix direto, transferência etc.) ----------
function registrarPagamento(uid,C,pl,depois){const hoje=isoDia(Date.now());
  folha('Registrar pagamento',`<p class="meta">Use para cobranças e recebimentos fora do Asaas (Pix direto, transferência, dinheiro). Pagamento do Asaas entra sozinho.</p>
   <div class="fgrid"><div class="fld"><label for="rp_v">Valor (R$)</label><input id="rp_v" inputmode="decimal" value="${esc(pl&&pl.valor?pl.valor:'')}"></div><div class="fld"><label for="rp_ven">Vencimento</label><input type="date" id="rp_ven" value="${hoje}"></div>
   <div class="fld"><label for="rp_f">Forma</label><select id="rp_f">${['pix','transferencia','boleto','cartao','dinheiro'].map(f=>`<option>${f}</option>`).join('')}</select></div>
   <div class="fld"><label for="rp_st">Situação</label><select id="rp_st"><option value="pendente">A receber (cobrança em aberto)</option><option value="pago">Recebido (o dinheiro já entrou)</option></select></div></div>
   <label class="chk" id="rp_renl" hidden><input type="checkbox" id="rp_ren" checked> Renovar a assinatura por mais um ${pl&&pl.ciclo==='anual'?'ano':'mês'}</label>
   <div class="fld"><label for="rp_obs">Observação</label><input id="rp_obs" maxlength="300" placeholder="Ex.: Pix recebido no Banco X, ID E1234..."></div>
   <button class="btn pri" id="rp_ok" style="width:100%">Registrar</button>`,()=>{
    $('rp_st').onchange=()=>$('rp_renl').hidden=!(pl&&$('rp_st').value==='pago');
    $('rp_ok').onclick=e=>{const st=$('rp_st').value,v=nIn($('rp_v').value);if(!(v>0)){toast('Informe o valor',true);return}
      if(st==='pago'&&!confirma('Confirma que '+R$(v)+' já entraram na conta da empresa? (fica registrado em seu nome)'))return;
      uma(e.target,async()=>{const venc=deIso($('rp_ven').value||hoje);
        // evita registrar duas vezes a mesma cobrança
        const exist=(await q(db.collection('pagamentos').where('uid','==',uid).limit(200))).find(p=>p.status!=='cancelado'&&p.venc&&isoDia(p.venc)===isoDia(venc)&&Math.abs((+p.valor||0)-v)<.01);
        if(exist&&!confirma('Já existe um pagamento de '+R$(v)+' com vencimento '+dt(venc)+' para esta conta. Registrar outro mesmo assim?'))return;
        const id='m-'+uid.slice(0,16)+'-'+isoDia(venc).replace(/-/g,'')+'-'+Math.random().toString(36).slice(2,7);
        const d={uid,email:String(C.email||'').slice(0,200),valor:v,venc,status:st,forma:$('rp_f').value,origem:'manual',plano:(pl&&pl.plano)||'',obs:$('rp_obs').value.slice(0,500),criado:Date.now(),criadoPor:U.uid,atualizado:Date.now()};
        if(st==='pago'){d.pagoEm=Date.now();d.confirmadoPor=U.uid}
        await db.doc('pagamentos/'+id).set(d);await audit('pagamento registrado ('+st+')',uid,C.email,R$(v)+' · '+d.forma+(d.obs?' · '+d.obs:''),null,d);
        if(st==='pago'&&pl&&$('rp_ren').checked){const base=Math.max(pl.ate||0,Date.now()),f=new Date(base);f.setMonth(f.getMonth()+(pl.ciclo==='anual'?12:1));
          await salvarAssin(uid,C,pl,{status:'ativa',ate:f.getTime(),proxCobranca:f.getTime(),inicio:pl.inicio||Date.now()},'renovada (pagamento recebido)',R$(v))}
        toast('Pagamento registrado');fecharFolha();if(depois)depois()})}})}
function verPagamento(p,depois){if(!p)return;const C=S.contas.get(p.uid)||{id:p.uid,email:p.email};const ed=pode('pag.editar')&&p.origem==='manual';
  folha('Pagamento',`<dl class="dl"><dt>Conta</dt><dd><a href="#/usuario/${esc(p.uid)}">${esc(nomeConta(C))}</a></dd><dt>Valor</dt><dd>${R$(p.valor)}</dd><dt>Situação</dt><dd>${tagPag(p)}</dd><dt>Vencimento</dt><dd>${dt(p.venc)}</dd>
   <dt>Pago em</dt><dd>${dt(p.pagoEm)}</dd><dt>Forma</dt><dd>${esc(p.forma||'—')}</dd><dt>Origem</dt><dd>${p.origem==='gateway'?'Asaas (automático)':'Manual'}</dd><dt>Plano</dt><dd>${esc(nomePlano(p.plano))}</dd>
   <dt>Próxima tentativa</dt><dd>${dt(p.proxTentativa)}</dd><dt>Observação</dt><dd>${esc(p.obs||p.motivo||'—')}</dd><dt>Registrado</dt><dd>${dth(p.criado)}</dd><dt>Código</dt><dd><code>${esc(p.id)}</code></dd></dl>
   ${ed?`<div class="btns" style="margin-top:14px">${p.status==='pendente'?'<button class="btn pri" data-p="pago">Confirmar recebimento</button><button class="btn" data-p="recusado">Marcar recusado</button><button class="btn" data-p="cancelado">Cancelar cobrança</button>':''}${p.status==='pago'?'<button class="btn" data-p="reembolsado">Registrar reembolso</button><button class="btn perigo" data-p="estornado">Registrar estorno</button>':''}</div>`:p.origem==='gateway'?'<p class="meta" style="margin-top:12px">Pagamento do Asaas: a situação muda sozinha pelos avisos do Asaas. Para reembolsar, faça pelo painel do Asaas.</p>':''}`,w=>{
    w.querySelectorAll('[data-p]').forEach(b=>b.onclick=()=>{const st=b.dataset.p;const msg={pago:'Confirma que '+R$(p.valor)+' entraram na conta da empresa?',recusado:'Marcar como recusado?',cancelado:'Cancelar esta cobrança?',reembolsado:'Registrar reembolso de '+R$(p.valor)+'?',estornado:'Registrar estorno de '+R$(p.valor)+'?'}[st];
      if(!confirma(msg))return;uma(b,async()=>{const d={...p};delete d.id;d.status=st;d.atualizado=Date.now();if(st==='pago'){d.pagoEm=Date.now();d.confirmadoPor=U.uid}
        await db.doc('pagamentos/'+p.id).set(d);await audit('pagamento: '+st,p.uid,p.email,R$(p.valor),{status:p.status},{status:st});toast('Pagamento atualizado');fecharFolha();if(depois)depois()})})})}

// ======================================================================
// ASSINATURAS
// ======================================================================
let ASF='ativa';
async function assinaturas(){
  const m=S.met&&S.met.assin||{};
  app.innerHTML=`<div class="cab"><div><h1>Assinaturas</h1><p class="sub">Situação de cada assinatura. Toque para abrir a conta e agir.</p></div></div>
   <div class="kpis">${kpi(m.ativas??'—','Ativas')}${kpi(m.teste??'—','Em teste')}${kpi(m.vencem7??'—','Vencem em 7 dias')}${kpi(m.pendentes??'—','Pagamento pendente',{cls:m.pendentes?'ruim':''})}</div>
   <div class="chips" id="as_f">${[['ativa','Ativas'],['teste','Em teste'],['vencem','Vencem em 7 dias'],['vencida','Vencidas'],['pendente','Pagamento pendente'],['cancelada','Canceladas'],['suspensa','Suspensas'],['cortesia','Cortesia']].map(([k,t])=>`<button class="chip" data-f="${k}" aria-pressed="${ASF===k}">${t}</button>`).join('')}</div>
   <div id="as_l" class="lista"><div class="vazio">Carregando…</div></div>`;
  $('as_f').onclick=e=>{const b=e.target.closest('[data-f]');if(!b)return;ASF=b.dataset.f;assinaturas()};
  let l=[];const agora=Date.now();
  try{if(ASF==='vencem')l=(await q(db.collection('planos').where('ate','>=',agora).where('ate','<=',agora+7*DIA).limit(500))).filter(p=>['ativa','teste'].includes(situacao(p)));
    else if(ASF==='vencida'){l=(await Promise.all([q(db.collection('planos').where('status','==','vencida').limit(500)),q(db.collection('planos').where('ate','<',agora).limit(500))])).flat();const v=new Set();l=l.filter(p=>!v.has(p.id)&&v.add(p.id)&&situacao(p)==='vencida')}
    else l=(await q(db.collection('planos').where('status','==',ASF).limit(500))).filter(p=>situacao(p)===ASF||ASF==='cancelada');
    // assinaturas antigas sem situação gravada: o robô corrige de hora em hora; só procura se ele estiver parado
    if(ASF==='ativa'&&!(S.met&&Date.now()-S.met.atualizado<3*3600e3)){const v1=await q(db.collection('planos').where('plano','in',['pro','clinica']).limit(500)).catch(()=>[]);for(const p of v1)if(!p.status&&situacao(p)==='ativa'&&!l.some(x=>x.id===p.id))l.push(p)}
  }catch(e){$('as_l').innerHTML='<div class="vazio">Erro: '+esc(e.message)+'</div>';return}
  l.sort((a,b)=>(a.ate||9e15)-(b.ate||9e15));
  // mostra 50 por vez: os dados da conta (nome, e-mail) só são buscados para o que aparece na tela
  let n=0;const mais=async()=>{const fat=l.slice(n,n+50);const cs=await contasDe(fat.map(p=>p.id));const el=$('as_l');if(!el)return;if(!n)el.innerHTML='';
    el.insertAdjacentHTML('beforeend',fat.map((p,i)=>liConta(cs[i],`<b>${R$(p.valor)}</b>${esc(nomePlano(p.plano))}<span class="meta" style="display:block">${situacao(p)==='teste'?'teste até':'até'} ${dt(p.ate)}</span>`)).join(''));n+=fat.length;
    const b=$('as_mais');if(b)b.remove();if(n<l.length)el.insertAdjacentHTML('afterend',`<button class="btn" id="as_mais" style="width:100%;margin-top:8px">Mostrar mais (${l.length-n})</button>`);
    if($('as_mais'))$('as_mais').onclick=e=>uma(e.target,mais);ligarContas(el)};
  if(!l.length){$('as_l').innerHTML='<div class="vazio">Nenhuma assinatura nesta situação.</div>';return}
  await mais();
}

// ======================================================================
// PLANOS (catálogo)
// ======================================================================
const RECURSOS=['Prontuário completo','Agenda e lembretes','Fotos do atendimento','Documentos e receitas','Financeiro e cobrança','Orçamentos','Estoque','Modo offline','Envio ao proprietário (WhatsApp/PDF)','Equipe com papéis','Relatórios','IA e voz','Suporte prioritário'];
async function planos(){const ed=pode('planos.editar');
  app.innerHTML=`<div class="cab"><div><h1>Planos</h1><p class="sub">Planos à venda: crie, edite e desative sem mexer no código.</p></div>${ed?'<button class="btn pri" id="pl_novo">+ Novo plano</button>':''}</div>
   ${ed?`<div class="aviso info">${S.cat.length?'':'Nenhum plano cadastrado ainda. '}Modelo recomendado (sem plano gratuito; 14 dias grátis no Essencial e no Pro, ao assinar): Essencial R$ 59,90/mês ou R$ 599/ano, Pro R$ 79,90/mês ou R$ 799/ano, Clínica R$ 299,90/mês ou R$ 2.999/ano (5 veterinários + 5 auxiliares; extra R$ 39,90 e R$ 9,90). <button class="btn sm" id="pl_seed">${S.cat.length?'Aplicar os preços recomendados':'Criar os planos recomendados'}</button></div>`:''}
   <div class="grid g3">${S.cat.map(c=>`<div class="card"><div class="cab" style="margin:0 0 6px"><h2 style="margin:0">${esc(c.nome)}</h2>${c.ativo===false?'<span class="tag t-warn">Fora de venda</span>':'<span class="tag t-ok">À venda</span>'}</div>
     <p style="margin:0 0 6px"><b style="font-size:22px">${R$(c.mensal)}</b>/mês · ${R$(c.anual)}/ano</p><p class="meta">${esc(c.descricao||'')}</p>
     <dl class="dl"><dt>Teste grátis</dt><dd>${+c.testeDias||0} dias</dd><dt>Usuários</dt><dd>${c.limUsuarios?esc(c.limUsuarios):'sem limite'}</dd><dt>Animais</dt><dd>${c.limAnimais?esc(c.limAnimais):'sem limite'}</dd><dt>Armazenamento</dt><dd>${c.limArmazenamentoMb?esc(c.limArmazenamentoMb)+' MB':'sem limite'}</dd></dl>
     ${ed?`<div class="btns" style="margin-top:10px"><button class="btn sm" data-ed="${esc(c.id)}">Editar</button><button class="btn sm" data-tg="${esc(c.id)}">${c.ativo===false?'Voltar a vender':'Tirar de venda'}</button></div>`:''}</div>`).join('')}</div>
   ${S.cat.length?`<div class="card"><h2>Comparar planos</h2><div class="tw"><table><tr><th>Recurso</th>${S.cat.map(c=>`<th class="n">${esc(c.nome)}</th>`).join('')}</tr>
     ${RECURSOS.filter(r=>S.cat.some(c=>(c.recursos||[]).includes(r))).map(r=>`<tr><td>${esc(r)}</td>${S.cat.map(c=>`<td class="n">${(c.recursos||[]).includes(r)?'✔':'—'}</td>`).join('')}</tr>`).join('')}
     <tr><td>Restrições</td>${S.cat.map(c=>`<td class="n">${esc(c.restricoes||'—')}</td>`).join('')}</tr></table></div></div>`:''}`;
  if($('pl_novo'))$('pl_novo').onclick=()=>editarPlano(null);
  if($('pl_seed'))$('pl_seed').onclick=e=>uma(e.target,async()=>{const agora=Date.now();
    if(S.cat.length&&!confirma('Substituir preços, limites e recursos pelos recomendados (Essencial, Pro e Clínica, sem plano gratuito)? Quem já assina mantém o valor atual.'))return;
    const sug=[['essencial',{nome:'VetCamp Essencial',descricao:'Para o veterinário autônomo que está começando.',mensal:59.9,anual:599,testeDias:14,limUsuarios:1,limAnimais:0,limArmazenamentoMb:0,vagasVet:1,vagasAux:0,iaMin:0,recursos:RECURSOS.filter(r=>!['Equipe com papéis','Suporte prioritário','Relatórios','IA e voz'].includes(r)),restricoes:'1 veterinário · sem Estagiário IA',ativo:true,ordem:1,atualizado:agora}],
      ['pro',{nome:'VetCamp Pro',descricao:'Para o veterinário de campo com rotina cheia.',mensal:79.9,anual:799,testeDias:14,limUsuarios:1,limAnimais:0,limArmazenamentoMb:0,vagasVet:1,vagasAux:0,iaMin:250,recursos:RECURSOS.filter(r=>!['Equipe com papéis'].includes(r)),restricoes:'1 veterinário · IA ampliada',ativo:true,ordem:2,destaque:true,atualizado:agora}],
      ['clinica',{nome:'VetCamp Clínica',descricao:'Para clínicas, hospitais e equipes de equinos.',mensal:299.9,anual:2999,testeDias:0,limUsuarios:10,limAnimais:0,limArmazenamentoMb:0,vagasVet:5,vagasAux:5,precoVetExtra:39.9,precoAuxExtra:9.9,iaMin:300,recursos:RECURSOS,restricoes:'5 veterinários + 5 auxiliares incluídos',ativo:true,ordem:3,atualizado:agora}],
      ['gratuito',{nome:'VetCamp Gratuito',descricao:'Desativado: não há plano gratuito.',mensal:0,anual:0,testeDias:0,limUsuarios:1,limAnimais:10,limArmazenamentoMb:0,vagasVet:1,vagasAux:0,iaMin:0,recursos:[],restricoes:'',ativo:false,ordem:9,atualizado:agora}]];
    for(const [id,d] of sug)await db.doc('catalogo/'+id).set(d);await audit('modelo comercial aplicado','catalogo','','Essencial R$ 59,90, Pro R$ 79,90, Clínica R$ 299,90 (14 dias grátis no Essencial e no Pro)');await db.doc('admin/ia').set({limites:{sem:{min:0,msgs:0},gratuito:{min:0,msgs:0},teste:{min:0,msgs:0},essencial:{min:0,msgs:0},pro:{min:250,msgs:900},clinica:{min:300,msgs:3000}},alertaPct:70},{merge:true});await carregarBase();planos();toast('Planos aplicados')});
  app.querySelectorAll('[data-ed]').forEach(b=>b.onclick=()=>editarPlano(S.cat.find(c=>c.id===b.dataset.ed)));
  app.querySelectorAll('[data-tg]').forEach(b=>b.onclick=()=>{const c=S.cat.find(x=>x.id===b.dataset.tg);if(!confirma((c.ativo===false?'Voltar a vender':'Tirar de venda')+' o plano '+c.nome+'? (quem já assina continua)'))return;
    uma(b,async()=>{await db.doc('catalogo/'+c.id).update({ativo:c.ativo===false,atualizado:Date.now()});await audit('plano '+(c.ativo===false?'voltou à venda':'tirado de venda'),'catalogo/'+c.id,'',c.nome);await carregarBase();planos()})});
}
function editarPlano(c){const novo=!c;c=c||{recursos:RECURSOS.slice(0,8),testeDias:S.cfg.testeDias,ativo:true};
  folha(novo?'Novo plano':'Editar plano',`<div class="fgrid">${novo?'<div class="fld"><label for="ep_id">Código (sem espaço, ex.: pro-anual)</label><input id="ep_id" maxlength="40"></div>':''}<div class="fld"><label for="ep_n">Nome</label><input id="ep_n" maxlength="60" value="${esc(c.nome||'')}"></div>
   <div class="fld"><label for="ep_m">Valor mensal (R$)</label><input id="ep_m" inputmode="decimal" value="${esc(c.mensal??'')}"></div><div class="fld"><label for="ep_a">Valor anual (R$)</label><input id="ep_a" inputmode="decimal" value="${esc(c.anual??'')}"></div>
   <div class="fld"><label for="ep_t">Teste grátis (dias)</label><input id="ep_t" inputmode="numeric" value="${esc(c.testeDias??14)}"></div><div class="fld"><label for="ep_u">Limite de usuários (0 = sem)</label><input id="ep_u" inputmode="numeric" value="${esc(c.limUsuarios??0)}"></div>
   <div class="fld"><label for="ep_vv">Veterinários incluídos</label><input id="ep_vv" inputmode="numeric" value="${esc(c.vagasVet??1)}"></div><div class="fld"><label for="ep_va">Auxiliares incluídos</label><input id="ep_va" inputmode="numeric" value="${esc(c.vagasAux??0)}"></div><div class="fld"><label for="ep_pv">Veterinário extra (R$/mês)</label><input id="ep_pv" inputmode="decimal" value="${esc(c.precoVetExtra??0)}"></div><div class="fld"><label for="ep_px">Auxiliar extra (R$/mês)</label><input id="ep_px" inputmode="decimal" value="${esc(c.precoAuxExtra??0)}"></div><div class="fld"><label for="ep_ia">Estagiário IA (min/mês)</label><input id="ep_ia" inputmode="numeric" value="${esc(c.iaMin??0)}"></div><div class="fld"><label for="ep_an">Limite de animais (0 = sem)</label><input id="ep_an" inputmode="numeric" value="${esc(c.limAnimais??0)}"></div><div class="fld"><label for="ep_ar">Armazenamento em MB (0 = sem)</label><input id="ep_ar" inputmode="numeric" value="${esc(c.limArmazenamentoMb??0)}"></div></div>
   <div class="fld"><label for="ep_d">Descrição</label><textarea id="ep_d" maxlength="600">${esc(c.descricao||'')}</textarea></div>
   <div class="fld"><label>Recursos incluídos</label>${RECURSOS.map((r,i)=>`<label class="chk"><input type="checkbox" data-rec="${i}"${(c.recursos||[]).includes(r)?' checked':''}> ${esc(r)}</label>`).join('')}</div>
   <div class="fld"><label for="ep_r">Restrições</label><input id="ep_r" maxlength="200" value="${esc(c.restricoes||'')}"></div><label class="chk"><input type="checkbox" id="ep_at"${c.ativo!==false?' checked':''}> À venda</label>
   <p class="meta">Mudar o preço vale para novas assinaturas. Quem já assina mantém o valor até você alterar na conta.</p><button class="btn pri" id="ep_ok" style="width:100%">Salvar plano</button>`,w=>{
    $('ep_ok').onclick=e=>uma(e.target,async()=>{const id=novo?$('ep_id').value.trim().toLowerCase().replace(/[^a-z0-9_-]/g,'-'):c.id;if(!id||!$('ep_n').value.trim()){toast('Preencha código e nome',true);return}
      if(novo&&S.cat.some(x=>x.id===id)){toast('Já existe um plano com esse código',true);return}
      const d={nome:$('ep_n').value.trim().slice(0,60),descricao:$('ep_d').value.slice(0,600),mensal:nIn($('ep_m').value),anual:nIn($('ep_a').value),testeDias:nIn($('ep_t').value),limUsuarios:nIn($('ep_u').value),limAnimais:nIn($('ep_an').value),limArmazenamentoMb:nIn($('ep_ar').value),vagasVet:nIn($('ep_vv').value),vagasAux:nIn($('ep_va').value),precoVetExtra:nIn($('ep_pv').value),precoAuxExtra:nIn($('ep_px').value),iaMin:nIn($('ep_ia').value),
        recursos:[...w.querySelectorAll('[data-rec]:checked')].map(x=>RECURSOS[+x.dataset.rec]),restricoes:$('ep_r').value.slice(0,200),ativo:$('ep_at').checked,ordem:c.ordem||S.cat.length+1,atualizado:Date.now()};
      await db.doc('catalogo/'+id).set(d);await audit(novo?'plano criado':'plano editado','catalogo/'+id,'',d.nome+' '+R$(d.mensal),novo?null:c,d);await carregarBase();toast('Plano salvo');fecharFolha();planos()})})}

// ======================================================================
// CUPONS
// ======================================================================
async function cupons(){let l=[];try{l=await q(db.collection('cupons').limit(300))}catch(e){}
  const hoje=Date.now();
  app.innerHTML=`<div class="cab"><div><h1>Cupons e promoções</h1><p class="sub">Descontos por código. A validação na compra é feita pelo servidor quando o pagamento online estiver ligado.</p></div><button class="btn pri" id="cp_novo">+ Novo cupom</button></div>
   <div class="lista">${l.length?l.map(c=>{const vig=c.ativo!==false&&(!c.inicio||c.inicio<=hoje)&&(!c.fim||c.fim>=hoje)&&(!c.maxUsos||(c.usos||0)<c.maxUsos);
     return `<button class="li" data-cp="${esc(c.id)}"><span class="av">%</span><span class="tx"><b>${esc(c.id)}</b><span>${c.tipo==='pct'?esc(c.valor)+'% de desconto':R$(c.valor)+' de desconto'} · ${(c.planos||[]).length?esc(c.planos.map(nomePlano).join(', ')):'todos os planos'}</span></span><span class="dir">${vig?'<span class="tag t-ok">Valendo</span>':'<span class="tag">Fora do ar</span>'}<span class="meta" style="display:block">${c.usos||0}${c.maxUsos?'/'+c.maxUsos:''} usos</span></span></button>`}).join(''):'<div class="vazio">Nenhum cupom criado.</div>'}</div>`;
  $('cp_novo').onclick=()=>editarCupom(null);app.querySelectorAll('[data-cp]').forEach(b=>b.onclick=()=>editarCupom(l.find(c=>c.id===b.dataset.cp)))}
function editarCupom(c){const novo=!c;c=c||{tipo:'pct',ativo:true,planos:[]};
  folha(novo?'Novo cupom':'Cupom '+c.id,`<div class="fgrid">${novo?'<div class="fld"><label for="ec_id">Código (ex.: PROVA2026)</label><input id="ec_id" maxlength="30" style="text-transform:uppercase"></div>':''}
   <div class="fld"><label for="ec_t">Tipo</label><select id="ec_t"><option value="pct">Percentual (%)</option><option value="fixo"${c.tipo==='fixo'?' selected':''}>Valor fixo (R$)</option></select></div><div class="fld"><label for="ec_v">Desconto</label><input id="ec_v" inputmode="decimal" value="${esc(c.valor??'')}"></div>
   <div class="fld"><label for="ec_i">Início</label><input type="date" id="ec_i" value="${c.inicio?isoDia(c.inicio):''}"></div><div class="fld"><label for="ec_f">Fim</label><input type="date" id="ec_f" value="${c.fim?isoDia(c.fim):''}"></div>
   <div class="fld"><label for="ec_m">Máximo de usos (0 = sem limite)</label><input id="ec_m" inputmode="numeric" value="${esc(c.maxUsos??0)}"></div></div>
   <div class="fld"><label>Planos em que vale (nenhum marcado = todos)</label>${(S.cat.length?S.cat:[{id:'pro',nome:'Pro'},{id:'clinica',nome:'Clínica'}]).map(p=>`<label class="chk"><input type="checkbox" data-cpl="${esc(p.id)}"${(c.planos||[]).includes(p.id)?' checked':''}> ${esc(p.nome)}</label>`).join('')}</div>
   <div class="fld"><label for="ec_r">Regras</label><input id="ec_r" maxlength="500" value="${esc(c.regras||'')}" placeholder="Ex.: só na primeira mensalidade"></div><label class="chk"><input type="checkbox" id="ec_a"${c.ativo!==false?' checked':''}> Cupom ativo</label>
   <button class="btn pri" id="ec_ok" style="width:100%">Salvar cupom</button>${!novo?'<button class="btn perigo" id="ec_del" style="width:100%;margin-top:8px">Apagar cupom</button>':''}`,w=>{
    $('ec_ok').onclick=e=>uma(e.target,async()=>{const id=novo?$('ec_id').value.trim().toUpperCase():c.id;if(!/^[A-Z0-9_-]{3,30}$/.test(id)){toast('Código: 3 a 30 letras, números, - ou _',true);return}
      const v=nIn($('ec_v').value),t=$('ec_t').value;if(!(v>0)||(t==='pct'&&v>100)){toast('Desconto inválido',true);return}
      const d={tipo:t,valor:v,inicio:$('ec_i').value?deIso($('ec_i').value)-12*3600e3:0,fim:$('ec_f').value?deIso($('ec_f').value)+12*3600e3:0,maxUsos:nIn($('ec_m').value),usos:c.usos||0,planos:[...w.querySelectorAll('[data-cpl]:checked')].map(x=>x.dataset.cpl),regras:$('ec_r').value.slice(0,500),ativo:$('ec_a').checked,criado:c.criado||Date.now(),atualizado:Date.now()};
      await db.doc('cupons/'+id).set(d);await audit(novo?'cupom criado':'cupom editado','cupons/'+id,'',(t==='pct'?v+'%':R$(v)));toast('Cupom salvo');fecharFolha();cupons()});
    if($('ec_del'))$('ec_del').onclick=e=>{if(!confirma('Apagar o cupom '+c.id+'?'))return;uma(e.target,async()=>{await db.doc('cupons/'+c.id).delete();await audit('cupom apagado','cupons/'+c.id,'','');toast('Cupom apagado');fecharFolha();cupons()})}})}

// ======================================================================
// TESTES GRÁTIS
// ======================================================================
async function testes(){const pr=periodo();let l=[];try{l=(await q(db.collection('planos').where('status','==','teste').limit(500))).filter(p=>situacao(p)==='teste')}catch(e){}
  const t=somaDias('testes',pr.a,pr.b),c=somaDias('conversoes',pr.a,pr.b);
  app.innerHTML=`<div class="cab"><div><h1>Testes grátis</h1><p class="sub">Quem está testando e quanto vira assinatura. Padrão: ${+S.cfg.testeDias||14} dias (mude em Configurações).</p></div></div>${chipsPeriodo('tp')}
   <div class="kpis">${kpi(l.length,'Em teste agora')}${kpi(l.filter(p=>p.ate&&p.ate-Date.now()<=3*DIA).length,'Terminam em 3 dias')}${kpi(t,'Testes iniciados ('+pr.rot+')')}${kpi(t?Math.min(100,Math.round(c/t*100))+'%':'—','Viraram assinatura ('+c+')')}</div>
   ${!S.met?semDados('Testes iniciados e conversões aparecem depois que o robô rodar.'):''}
   <div class="lista" id="ts_l">${l.length?'':'<div class="vazio">Ninguém em teste agora.</div>'}</div>`;
  ligarPeriodo('tp',testes);l.sort((a,b)=>(a.ate||0)-(b.ate||0));const cs=await contasDe(l.map(p=>p.id));
  if(l.length)$('ts_l').innerHTML=l.map((p,i)=>liConta(cs[i],`<b>${Math.max(0,Math.ceil(((p.ate||0)-Date.now())/DIA))} dia(s)</b><span class="meta">até ${dt(p.ate)}</span>`)).join('');ligarContas($('ts_l'))}

// ======================================================================
// FINANCEIRO DA EMPRESA
// ======================================================================
const CAT_DESP=['Hospedagem e servidor','Domínio','Sistemas e ferramentas','Desenvolvimento','Marketing','Publicidade e anúncios','Funcionários e prestadores','Taxas de pagamento','Impostos','Eventos e feiras','Outras despesas'];
const CAT_REC=['Assinaturas (fora do sistema)','Pagamentos avulsos','Serviços adicionais','Outras receitas'];
let FAB='resumo';
async function financeiro(){const pr=periodo();
  app.innerHTML=`<div class="cab"><div><h1>Financeiro da empresa</h1><p class="sub">As finanças do VetCamp (não é o financeiro dos veterinários). Faturado ≠ recebido ≠ lucro.</p></div><div class="btns">${pode('fin.editar')?'<button class="btn" id="fl_fixos">Gastos do VetCamp</button><button class="btn pri" id="fl_novo">+ Lançamento</button>':''}</div></div>
   ${chipsPeriodo('fp')}<div class="chips" id="fa">${[['resumo','Resumo'],['lanc','Lançamentos'],['fluxo','Fluxo de caixa'],['rel','Relatório']].map(([k,t])=>`<button class="chip" data-a="${k}" aria-pressed="${FAB===k}">${t}</button>`).join('')}</div><div id="fcorpo"><div class="card"><span class="esq"></span><span class="esq"></span></div></div>`;
  ligarPeriodo('fp',financeiro);$('fa').onclick=e=>{const b=e.target.closest('[data-a]');if(!b)return;FAB=b.dataset.a;financeiro()};
  if($('fl_novo'))$('fl_novo').onclick=()=>editarLanc(null);if($('fl_fixos'))$('fl_fixos').onclick=gastosFixos;
  const [P1,F]=await Promise.all([pagsPeriodo(pr.a,pr.b),finPeriodo(pr.a,pr.b)]);
  const recA=P1.pagos.reduce((t,p)=>t+(+p.valor||0),0),fat=P1.emitidos.filter(p=>p.status!=='cancelado').reduce((t,p)=>t+(+p.valor||0),0),aRec=P1.emitidos.filter(p=>p.status==='pendente').reduce((t,p)=>t+(+p.valor||0),0);
  const estorn=P1.emitidos.filter(p=>['reembolsado','estornado'].includes(p.status)).reduce((t,p)=>t+(+p.valor||0),0);
  const outR=F.filter(f=>f.tipo==='receita'&&f.status==='pago').reduce((t,f)=>t+(+f.valor||0),0),desp=F.filter(f=>f.tipo==='despesa'&&f.status==='pago').reduce((t,f)=>t+(+f.valor||0),0),aPag=F.filter(f=>f.tipo==='despesa'&&f.status==='pendente').reduce((t,f)=>t+(+f.valor||0),0);
  const recT=recA+outR,lucro=recT-desp,bs=baldes(pr.a,pr.b);
  const C=$('fcorpo');
  if(FAB==='resumo'){const porCat={};for(const f of F)if(f.tipo==='despesa'&&f.status==='pago')porCat[f.categoria||'Outras']=(porCat[f.categoria||'Outras']||0)+(+f.valor||0);
    const porPl={};for(const p of P1.pagos)porPl[nomePlano(p.plano)]=(porPl[nomePlano(p.plano)]||0)+(+p.valor||0);
    const rB=bs.map(()=>0),dB=bs.map(()=>0);for(const p of P1.pagos){const x=noBalde(bs,isoDia(p.pagoEm));if(x)rB[bs.indexOf(x)]+=+p.valor||0}for(const f of F){if(f.status!=='pago')continue;const x=noBalde(bs,f.data);if(x)(f.tipo==='despesa'?dB:rB)[bs.indexOf(x)]+=+f.valor||0}
    C.innerHTML=`<div class="kpis">${kpi(R0(fat),'Faturado (cobranças emitidas)')}${kpi(R0(recA),'Recebido em assinaturas')}${kpi(R0(outR),'Outras receitas recebidas')}${kpi(R0(aRec),'A receber')}
      ${kpi(R0(desp),'Despesas pagas')}${kpi(R0(aPag),'Despesas a pagar')}${kpi(R0(lucro),'Lucro operacional',{cls:lucro<0?'ruim':'ok'})}${kpi(recT?Math.round(lucro/recT*100)+'%':'—','Margem')}</div>
      ${estorn?`<div class="aviso">Reembolsos e estornos no período: ${R$(estorn)} (já fora do recebido).</div>`:''}
      <div class="card"><h2>Receitas × despesas</h2>${grafico(bs,[{nome:'Receitas',v:rB},{nome:'Despesas',v:dB,cls:'bar2'}],{fmt:R$,curto:curtoR})}</div>
      <div class="grid g2"><div class="card"><h2>Despesas por categoria</h2>${barrasH(Object.entries(porCat).sort((a,b)=>b[1]-a[1]),R0)}</div><div class="card"><h2>Receitas por plano</h2>${barrasH(Object.entries(porPl).sort((a,b)=>b[1]-a[1]),R0)}</div></div>`}
  else if(FAB==='lanc'){const l=[...F].sort((a,b)=>String(b.data).localeCompare(String(a.data)));
    C.innerHTML=`<div class="lista">${l.length?l.map(f=>`<button class="li" data-lc="${esc(f.id)}"><span class="av" style="color:${f.tipo==='despesa'?'var(--warn)':'var(--ok)'}">${f.tipo==='despesa'?'−':'+'}</span><span class="tx"><b>${esc(f.descricao)}</b><span>${dt(deIso(f.data))} · ${esc(f.categoria)} · ${esc(f.forma||'')}${f.comprovante?' · 📎':''}</span></span><span class="dir"><b class="${f.tipo==='despesa'?'down':'up'}">${R$(f.valor)}</b>${f.status!=='pago'?`<span class="tag ${f.status==='pendente'?'t-al':''}">${esc(f.status)}</span>`:''}</span></button>`).join(''):'<div class="vazio">Nenhum lançamento no período.</div>'}</div>
      <div class="btns" style="margin-top:10px"><button class="btn sm" id="f_csv">Exportar CSV</button></div>`;
    C.querySelectorAll('[data-lc]').forEach(b=>b.onclick=()=>editarLanc(F.find(f=>f.id===b.dataset.lc)));
    $('f_csv').onclick=()=>{baixarCSV('vetcamp-financeiro',['data','tipo','categoria','descricao','valor','forma','situacao','obs'],[...l.map(f=>[f.data,f.tipo,f.categoria,f.descricao,String(f.valor).replace('.',','),f.forma,f.status,f.obs]),...P1.pagos.map(p=>[isoDia(p.pagoEm),'receita','Assinaturas',(p.email||p.uid)+' · '+nomePlano(p.plano),String(p.valor).replace('.',','),p.forma,'pago',p.origem])]);audit('exportou financeiro (CSV)','','',pr.rot)}}
  else if(FAB==='fluxo'){const ent=bs.map(()=>0),sai=bs.map(()=>0);for(const p of P1.pagos){const x=noBalde(bs,isoDia(p.pagoEm));if(x)ent[bs.indexOf(x)]+=+p.valor||0}for(const f of F){if(f.status!=='pago')continue;const x=noBalde(bs,f.data);if(x)(f.tipo==='despesa'?sai:ent)[bs.indexOf(x)]+=+f.valor||0}
    let saldo=0;const linhas=bs.map((x,i)=>{saldo+=ent[i]-sai[i];return [x.rot,ent[i],sai[i],ent[i]-sai[i],saldo]}).filter(r=>r[1]||r[2]);
    C.innerHTML=`<div class="card"><h2>Saldo acumulado no período</h2>${grafico(bs,[{nome:'Saldo acumulado',v:(()=>{let s=0;return bs.map((x,i)=>s+=ent[i]-sai[i])})(),tipo:'linha'}],{fmt:R$,curto:curtoR})}</div>
      <div class="card"><h2>Entradas e saídas</h2><div class="tw"><table><tr><th>Período</th><th class="n">Entradas</th><th class="n">Saídas</th><th class="n">Resultado</th><th class="n">Acumulado</th></tr>${linhas.map(r=>`<tr><td>${esc(r[0])}</td><td class="n">${R$(r[1])}</td><td class="n">${R$(r[2])}</td><td class="n ${r[3]<0?'down':''}">${R$(r[3])}</td><td class="n">${R$(r[4])}</td></tr>`).join('')||'<tr><td colspan="5" class="meta">Sem movimento no período.</td></tr>'}</table></div><p class="meta">Só valores efetivamente recebidos e pagos (regime de caixa).</p></div>`}
  else{C.innerHTML=`<div class="card"><h2>Relatório financeiro · ${esc(pr.rot)}</h2><dl class="dl"><dt>Faturado (emitido)</dt><dd>${R$(fat)}</dd><dt>Recebido (assinaturas)</dt><dd>${R$(recA)}</dd><dt>Outras receitas</dt><dd>${R$(outR)}</dd><dt>Receitas totais</dt><dd><b>${R$(recT)}</b></dd>
      <dt>Despesas totais (pagas)</dt><dd><b>${R$(desp)}</b></dd><dt>Lucro operacional</dt><dd><b class="${lucro<0?'down':'up'}">${R$(lucro)}</b></dd><dt>A receber</dt><dd>${R$(aRec)}</dd><dt>A pagar</dt><dd>${R$(aPag)}</dd><dt>Reembolsos e estornos</dt><dd>${R$(estorn)}</dd></dl>
      <div class="btns" style="margin-top:12px"><button class="btn pri" id="f_pdf">Baixar PDF</button><button class="btn" id="f_csv2">Baixar CSV</button></div></div>`;
    $('f_csv2').onclick=()=>baixarCSV('vetcamp-resultado',['item','valor'],[['Faturado',fat],['Recebido assinaturas',recA],['Outras receitas',outR],['Despesas',desp],['Lucro operacional',lucro],['A receber',aRec],['A pagar',aPag]].map(r=>[r[0],String(r[1].toFixed(2)).replace('.',',')]));
    $('f_pdf').onclick=e=>uma(e.target,async()=>{await carregarJsPdf();const {jsPDF}=window.jspdf;const d=new jsPDF();d.setFontSize(16);d.text((S.cfg.empresa||'VetCamp')+' · Relatório financeiro',14,18);d.setFontSize(10);d.text(pr.rot+' · '+dt(pr.a)+' a '+dt(pr.b)+' · gerado em '+dth(Date.now()),14,25);
      d.autoTable({startY:32,head:[['Item','Valor']],body:[['Faturado (emitido)',R$(fat)],['Recebido em assinaturas',R$(recA)],['Outras receitas',R$(outR)],['Receitas totais',R$(recT)],['Despesas pagas',R$(desp)],['Lucro operacional',R$(lucro)],['A receber',R$(aRec)],['A pagar',R$(aPag)],['Reembolsos e estornos',R$(estorn)]]});
      const porCat={};for(const f of F)if(f.tipo==='despesa'&&f.status==='pago')porCat[f.categoria]=(porCat[f.categoria]||0)+(+f.valor||0);
      d.autoTable({startY:d.lastAutoTable.finalY+8,head:[['Despesas por categoria','Valor']],body:Object.entries(porCat).map(([k,v])=>[k,R$(v)])});d.save('vetcamp-relatorio-financeiro-'+isoDia(Date.now())+'.pdf');audit('exportou relatório financeiro (PDF)','','',pr.rot)})}
}
function carregarJsPdf(){if(window.jspdf&&window.jspdf.jsPDF&&window.jspdf.jsPDF.API.autoTable)return Promise.resolve();
  const s=src=>new Promise((ok,erro)=>{const x=document.createElement('script');x.src=src;x.onload=ok;x.onerror=()=>erro(new Error('não carregou '+src));document.head.appendChild(x)});
  return s('lib/jspdf.umd.min.js').then(()=>s('lib/jspdf.plugin.autotable.min.js'))}
// gastos de infraestrutura do VetCamp: lança vários de uma vez (só os que tiverem valor)
const GASTOS_FIXOS=[['Firebase (plano Blaze) · pré-pagamento Google Cloud','Hospedagem e servidor',170,'cartao'],['Domínio vetcamp.com.br (Registro.br)','Domínio','','pix'],['Hospedagem CloudPG (vetcamp.com.br)','Hospedagem e servidor','','pix']];
function gastosFixos(){const hoje=isoDia(Date.now());
  folha('Gastos do VetCamp',`<p class="sub">Confira os valores e a data. Só entram as linhas com valor. Ficam como despesas pagas em Lançamentos.</p>
   ${GASTOS_FIXOS.map(([d,c,v,fo],i)=>`<div class="card" style="padding:10px 12px"><div class="fld"><label for="gf_d${i}">Descrição</label><input id="gf_d${i}" maxlength="200" value="${esc(d)}"></div>
    <div class="fgrid"><div class="fld"><label for="gf_v${i}">Valor (R$)</label><input id="gf_v${i}" inputmode="decimal" value="${esc(v)}" placeholder="0,00"></div><div class="fld"><label for="gf_dt${i}">Data</label><input type="date" id="gf_dt${i}" value="${hoje}"></div>
    <div class="fld"><label for="gf_f${i}">Forma</label><select id="gf_f${i}">${['pix','cartao','boleto','transferencia','debito automatico'].map(x=>`<option${fo===x?' selected':''}>${x}</option>`).join('')}</select></div><div class="fld"><label>Categoria</label><input value="${esc(c)}" disabled></div></div></div>`).join('')}
   <button class="btn pri" id="gf_ok" style="width:100%">Lançar gastos</button>`,()=>{
    $('gf_ok').onclick=e=>uma(e.target,async()=>{let n=0,tot=0;
      for(let i=0;i<GASTOS_FIXOS.length;i++){const v=nIn($('gf_v'+i).value),desc=$('gf_d'+i).value.trim().slice(0,200),dt=$('gf_dt'+i).value;if(!(v>0)||!desc||!dt)continue;
        const id='f-'+Date.now().toString(36)+i+Math.random().toString(36).slice(2,6);
        await db.doc('financeiro/'+id).set({tipo:'despesa',categoria:GASTOS_FIXOS[i][1],descricao:desc,valor:v,data:dt,forma:$('gf_f'+i).value,status:'pago',obs:'',criado:Date.now(),por:U.uid,atualizado:Date.now()});
        await audit('lançamento criado','financeiro/'+id,'','despesa '+R$(v)+' · '+desc,null,{valor:v,status:'pago'});n++;tot+=v}
      if(!n){toast('Preencha o valor de pelo menos um gasto',true);return}
      toast(n+(n>1?' gastos lançados':' gasto lançado')+' · '+R$(tot));fecharFolha();financeiro()})})}
function editarLanc(f){if(f&&!pode('fin.editar')){folha('Lançamento',`<dl class="dl"><dt>Descrição</dt><dd>${esc(f.descricao)}</dd><dt>Valor</dt><dd>${R$(f.valor)}</dd><dt>Data</dt><dd>${esc(f.data)}</dd><dt>Categoria</dt><dd>${esc(f.categoria)}</dd></dl>`);return}
  const novo=!f;f=f||{tipo:'despesa',status:'pago',data:isoDia(Date.now())};
  folha(novo?'Novo lançamento':'Editar lançamento',`<div class="chips" id="el_t"><button class="chip" data-t="despesa" aria-pressed="${f.tipo==='despesa'}">Despesa</button><button class="chip" data-t="receita" aria-pressed="${f.tipo==='receita'}">Receita</button></div>
   <div class="fld"><label for="el_d">Descrição</label><input id="el_d" maxlength="200" value="${esc(f.descricao||'')}"></div>
   <div class="fgrid"><div class="fld"><label for="el_v">Valor (R$)</label><input id="el_v" inputmode="decimal" value="${esc(f.valor??'')}"></div><div class="fld"><label for="el_dt">Data</label><input type="date" id="el_dt" value="${esc(f.data)}"></div>
   <div class="fld"><label for="el_c">Categoria</label><select id="el_c"></select></div><div class="fld"><label for="el_f">Forma de pagamento</label><select id="el_f">${['pix','cartao','boleto','transferencia','dinheiro','debito automatico'].map(x=>`<option${f.forma===x?' selected':''}>${x}</option>`).join('')}</select></div>
   <div class="fld"><label for="el_s">Situação</label><select id="el_s"><option value="pago">Pago / recebido</option><option value="pendente"${f.status==='pendente'?' selected':''}>Pendente</option><option value="cancelado"${f.status==='cancelado'?' selected':''}>Cancelado</option></select></div>
   <div class="fld"><label for="el_comp">Comprovante (foto ou PDF até 650 KB)</label><input type="file" id="el_comp" accept="image/*,application/pdf"></div></div>
   ${f.comprovante?`<p><a href="#" id="el_ver">Ver comprovante anexado</a></p>`:''}
   <div class="fld"><label for="el_o">Observações</label><input id="el_o" maxlength="1000" value="${esc(f.obs||'')}"></div>
   <button class="btn pri" id="el_ok" style="width:100%">Salvar</button>${!novo&&pode('fin.editar')&&P.papel!=='financeiro'?'<button class="btn perigo" id="el_del" style="width:100%;margin-top:8px">Apagar lançamento</button>':''}`,w=>{
    let tipo=f.tipo,comp=f.comprovante||'',compNome=f.compNome||'';
    const cats=()=>{$('el_c').innerHTML=(tipo==='despesa'?CAT_DESP:CAT_REC).map(c=>`<option${f.categoria===c?' selected':''}>${c}</option>`).join('')};cats();
    $('el_t').onclick=e=>{const b=e.target.closest('[data-t]');if(!b)return;tipo=b.dataset.t;$('el_t').querySelectorAll('.chip').forEach(c=>c.setAttribute('aria-pressed',c===b));cats()};
    if($('el_ver'))$('el_ver').onclick=e=>{e.preventDefault();const a=document.createElement('a');a.href=f.comprovante;a.download=f.compNome||'comprovante';a.click()};
    $('el_comp').onchange=async e=>{const fl=e.target.files[0];if(!fl)return;try{comp=await arquivoDataUrl(fl);compNome=fl.name.slice(0,80);toast('Comprovante pronto para salvar')}catch(x){comp=f.comprovante||'';e.target.value='';toast(x.message,true)}};
    $('el_ok').onclick=e=>uma(e.target,async()=>{const v=nIn($('el_v').value);if(!$('el_d').value.trim()||!(v>=0)||!$('el_dt').value){toast('Preencha descrição, valor e data',true);return}
      const id=novo?'f-'+Date.now().toString(36)+Math.random().toString(36).slice(2,6):f.id;
      const d={tipo,categoria:$('el_c').value,descricao:$('el_d').value.trim().slice(0,200),valor:v,data:$('el_dt').value,forma:$('el_f').value,status:$('el_s').value,obs:$('el_o').value.slice(0,1000),criado:f.criado||Date.now(),por:U.uid,atualizado:Date.now()};
      if(comp){d.comprovante=comp;d.compNome=compNome}
      await db.doc('financeiro/'+id).set(d);await audit(novo?'lançamento criado':'lançamento editado','financeiro/'+id,'',tipo+' '+R$(v)+' · '+d.descricao,novo?null:{valor:f.valor,status:f.status},{valor:v,status:d.status});
      toast('Lançamento salvo');fecharFolha();if((location.hash||'').startsWith('#/financeiro'))financeiro()});
    if($('el_del'))$('el_del').onclick=e=>{if(!confirma('Apagar o lançamento "'+f.descricao+'"?'))return;uma(e.target,async()=>{await db.doc('financeiro/'+f.id).delete();await audit('lançamento apagado','financeiro/'+f.id,'',f.descricao+' '+R$(f.valor),{valor:f.valor,tipo:f.tipo},null);toast('Lançamento apagado');fecharFolha();financeiro()})}})}
function arquivoDataUrl(fl){return new Promise((ok,erro)=>{if(!/^(image\/|application\/pdf)/.test(fl.type)){erro(new Error('Use foto ou PDF'));return}
  if(fl.type==='application/pdf'){if(fl.size>650*1024){erro(new Error('PDF maior que 650 KB'));return}const r=new FileReader();r.onload=()=>ok(r.result);r.onerror=()=>erro(new Error('não leu o arquivo'));r.readAsDataURL(fl);return}
  const u=URL.createObjectURL(fl),im=new Image();im.onload=()=>{const k=Math.min(1,1600/Math.max(im.width,im.height)),c=document.createElement('canvas');c.width=Math.round(im.width*k);c.height=Math.round(im.height*k);c.getContext('2d').drawImage(im,0,0,c.width,c.height);URL.revokeObjectURL(u);
    let q2=.8,d=c.toDataURL('image/jpeg',q2);while(d.length>850000&&q2>.3){q2-=.15;d=c.toDataURL('image/jpeg',q2)}d.length>880000?erro(new Error('Imagem muito grande')):ok(d)};im.onerror=()=>erro(new Error('Imagem inválida'));im.src=u})}

// ======================================================================
// COBRANÇA E INADIMPLÊNCIA
// ======================================================================
let CBF='atrasados';
async function cobranca(){
  app.innerHTML=`<div class="cab"><div><h1>Cobrança e inadimplência</h1><p class="sub">Pagamentos das assinaturas. Nada aparece como pago antes da confirmação (do Asaas ou sua, manualmente).</p></div></div>
   <div id="cb_k"></div><div class="chips" id="cb_f">${[['atrasados','Atrasados'],['pendente','Pendentes'],['pago','Pagos'],['recusado','Recusados'],['reemb','Reembolsos e estornos'],['cancelado','Cancelados']].map(([k,t])=>`<button class="chip" data-f="${k}" aria-pressed="${CBF===k}">${t}</button>`).join('')}</div>
   <div id="cb_l" class="lista"><div class="vazio">Carregando…</div></div>`;
  $('cb_f').onclick=e=>{const b=e.target.closest('[data-f]');if(!b)return;CBF=b.dataset.f;cobranca()};
  const hojeI=inicioDia(Date.now());let l=[];
  try{const pend=await q(db.collection('pagamentos').where('status','==','pendente').limit(2000));const atr=pend.filter(p=>p.venc&&p.venc<hojeI);
    $('cb_k').innerHTML=`<div class="kpis">${kpi(R0(atr.reduce((t,p)=>t+(+p.valor||0),0)),'Total atrasado',{cls:atr.length?'ruim':''})}${kpi(atr.length,'Pagamentos atrasados')}${kpi(atr.length?Math.max(...atr.map(p=>Math.floor((Date.now()-p.venc)/DIA)))+' dias':'—','Maior atraso')}${kpi(R0(pend.filter(p=>!p.venc||p.venc>=hojeI).reduce((t,p)=>t+(+p.valor||0),0)),'A vencer')}</div>`;
    if(CBF==='atrasados')l=atr.sort((a,b)=>a.venc-b.venc);else if(CBF==='pendente')l=pend.sort((a,b)=>(a.venc||0)-(b.venc||0));
    else if(CBF==='reemb')l=(await Promise.all(['reembolsado','estornado'].map(s=>q(db.collection('pagamentos').where('status','==',s).limit(300))))).flat();
    else l=await q(db.collection('pagamentos').where('status','==',CBF).limit(300));
    if(!['atrasados','pendente'].includes(CBF))l.sort((a,b)=>(b.pagoEm||b.atualizado||0)-(a.pagoEm||a.atualizado||0));
  }catch(e){$('cb_l').innerHTML='<div class="vazio">Erro: '+esc(e.message)+'</div>';return}
  if(!l.length){$('cb_l').innerHTML='<div class="vazio">Nada aqui.</div>';return}
  // 50 por vez: os dados da conta só são buscados para o que aparece na tela
  let n=0;const mais=async()=>{const fat=l.slice(n,n+50);const cs=await contasDe(fat.map(p=>p.uid));const el=$('cb_l');if(!el)return;if(!n)el.innerHTML='';
    el.insertAdjacentHTML('beforeend',fat.map((p,i)=>`<button class="li" data-pg="${esc(p.id)}"><span class="av">${esc(ini(cs[i].nome||cs[i].email||p.email))}</span><span class="tx"><b>${esc(nomeConta(cs[i])||p.email)}</b><span>${esc(nomePlano(p.plano))} · venc. ${dt(p.venc)}${p.pagoEm?' · pago '+dt(p.pagoEm):''} · ${p.origem==='gateway'?'Asaas':'manual'}</span></span><span class="dir"><b>${R$(p.valor)}</b>${tagPag(p)}</span></button>`).join(''));n+=fat.length;
    const bt=$('cb_mais');if(bt)bt.remove();if(n<l.length)el.insertAdjacentHTML('afterend',`<button class="btn" id="cb_mais" style="width:100%;margin-top:8px">Mostrar mais (${l.length-n})</button>`);
    if($('cb_mais'))$('cb_mais').onclick=e=>uma(e.target,mais);
    el.querySelectorAll('[data-pg]').forEach(b=>b.onclick=()=>verPagamento(l.find(p=>p.id===b.dataset.pg),cobranca))};
  await mais();
}

// ======================================================================
// SUPORTE
// ======================================================================
const CAT_SUP={tecnico:'Problema técnico',pagamento:'Pagamento',assinatura:'Assinatura',uso:'Dificuldade de uso',sugestao:'Sugestão',outro:'Outro'};
const ST_SUP={aberto:['Aberto','t-al'],andamento:['Em andamento','t-info'],aguardando:['Aguardando usuário',''],resolvido:['Resolvido','t-ok'],fechado:['Fechado','']};
const PRI={baixa:'Baixa',normal:'Normal',alta:'Alta',urgente:'Urgente'};
let SPF='abertos';
async function suporte(){let l=[];try{l=await q(db.collection('chamados').orderBy('atualizado','desc').limit(300))}catch(e){try{l=await q(db.collection('chamados').limit(300))}catch(x){}}
  // suporte prioritário (Pro e Clínica): chamados de quem tem esses planos ativos vêm primeiro e levam a etiqueta
  const PRIO={};try{(await q(db.collection('planos').where('status','in',['ativa','teste','cortesia']).limit(3000))).forEach(p=>{if(['pro','clinica'].includes(p.plano)&&(!p.ate||+p.ate>Date.now()-5*DIA))PRIO[p.id]=p.plano})}catch(e){}
  const ab=l.filter(c=>['aberto','andamento','aguardando'].includes(c.status));
  app.innerHTML=`<div class="cab"><div><h1>Suporte</h1><p class="sub">Chamados abertos pelos usuários em Conta › Ajuda e suporte.</p></div></div>
   <div class="kpis">${kpi(l.filter(c=>c.status==='aberto').length,'Esperando resposta',{cls:l.some(c=>c.status==='aberto')?'ruim':''})}${kpi(ab.length,'Em aberto (todos)')}${kpi(l.filter(c=>['alta','urgente'].includes(c.prioridade)&&ab.includes(c)).length,'Alta prioridade')}${kpi(ab.filter(c=>PRIO[c.uid]).length,'Prioritários (Pro e Clínica)')}${kpi(l.filter(c=>c.status==='resolvido').length,'Resolvidos')}</div>
   <div class="chips" id="sp_f">${[['abertos','Em aberto'],['aberto','Sem resposta'],['meus','Comigo'],['resolvido','Resolvidos'],['todos','Todos']].map(([k,t])=>`<button class="chip" data-f="${k}" aria-pressed="${SPF===k}">${t}</button>`).join('')}</div>
   <div class="lista" id="sp_l"></div>`;
  $('sp_f').onclick=e=>{const b=e.target.closest('[data-f]');if(!b)return;SPF=b.dataset.f;suporte()};
  const f=l.filter(c=>SPF==='todos'||(SPF==='abertos'&&ab.includes(c))||(SPF==='meus'&&c.responsavel===U.uid)||c.status===SPF).sort((a,b)=>(PRIO[b.uid]?1:0)-(PRIO[a.uid]?1:0)||(PRI_ORD[b.prioridade]||0)-(PRI_ORD[a.prioridade]||0)||(b.atualizado||0)-(a.atualizado||0));
  $('sp_l').innerHTML=f.length?f.map(c=>`<button class="li" data-ch="${esc(c.id)}"><span class="av">${esc(ini(c.nome||c.email))}</span><span class="tx"><b>${esc(c.assunto)}</b><span>${esc(c.nome||c.email)} · ${esc(CAT_SUP[c.categoria]||c.categoria)} · ${dth(c.criado)}</span></span><span class="dir">${PRIO[c.uid]?`<span class="tag t-info" style="display:block;margin-bottom:4px">Prioritário · ${PRIO[c.uid]==='pro'?'Pro':'Clínica'}</span>`:''}${tagSup(c.status)}${['alta','urgente'].includes(c.prioridade)?`<span class="tag t-warn" style="display:block;margin-top:3px">${esc(PRI[c.prioridade])}</span>`:''}${c.ultimaDe==='usuario'&&ab.includes(c)?'<span class="meta" style="display:block">nova mensagem</span>':''}</span></button>`).join(''):'<div class="vazio">Nenhum chamado aqui.</div>';
  $('sp_l').querySelectorAll('[data-ch]').forEach(b=>b.onclick=()=>ir('chamado/'+b.dataset.ch))}
const PRI_ORD={urgente:4,alta:3,normal:2,baixa:1};
const tagSup=s=>{const[t,c]=ST_SUP[s]||[s,''];return `<span class="tag ${c}">${esc(t)}</span>`};
async function verChamado(id){if(!id){ir('suporte');return}
  app.innerHTML='<div class="card"><span class="esq"></span><span class="esq"></span></div>';
  let c=null,ms=[],ns=[];try{const s=await db.doc('chamados/'+id).get();c=s.exists?{id,...s.data()}:null;ms=await q(db.collection('chamados/'+id+'/msgs').orderBy('em').limit(300));ns=await q(db.collection('chamados/'+id+'/notas').orderBy('em').limit(200))}catch(e){}
  if(!c){app.innerHTML='<div class="card">Chamado não encontrado.</div>';return}
  if(!S.equipe.length)try{S.equipe=await q(db.collection('admins'))}catch(e){}
  const ed=pode('suporte.editar');
  app.innerHTML=`<div class="cab"><div><h1>${esc(c.assunto)}</h1><p class="sub" style="margin:0"><a href="#/usuario/${esc(c.uid)}">${esc(c.nome||c.email)}</a> · ${esc(CAT_SUP[c.categoria]||'')} · aberto em ${dth(c.criado)} ${tagSup(c.status)}</p></div><button class="btn sm" onclick="history.back()">Voltar</button></div>
   ${ed?`<div class="card"><div class="fgrid"><div class="fld"><label for="ch_st">Situação</label><select id="ch_st">${Object.entries(ST_SUP).map(([k,[t]])=>`<option value="${k}"${c.status===k?' selected':''}>${t}</option>`).join('')}</select></div>
     <div class="fld"><label for="ch_pr">Prioridade</label><select id="ch_pr">${Object.entries(PRI).map(([k,t])=>`<option value="${k}"${c.prioridade===k?' selected':''}>${t}</option>`).join('')}</select></div>
     <div class="fld"><label for="ch_rs">Responsável</label><select id="ch_rs"><option value="">— ninguém —</option>${S.equipe.filter(a=>a.ativo!==false&&['super','admin','suporte'].includes(a.papel||'super')).map(a=>`<option value="${esc(a.id)}"${c.responsavel===a.id?' selected':''}>${esc(a.nome||a.email||a.id)}</option>`).join('')}</select></div>
     <div class="fld"><label for="ch_cat">Categoria</label><select id="ch_cat">${Object.entries(CAT_SUP).map(([k,t])=>`<option value="${k}"${c.categoria===k?' selected':''}>${t}</option>`).join('')}</select></div></div></div>`:''}
   <div class="card"><h2>Conversa</h2><div class="msgs">${ms.map(m=>`<div class="msg ${m.de==='equipe'?'eq':''}"><b>${m.de==='equipe'?'Equipe · '+esc(m.autorNome||''):esc(c.nome||'Usuário')}</b> <span class="meta">${dth(m.em)}</span><p>${esc(m.texto)}</p></div>`).join('')||'<p class="meta">Sem mensagens.</p>'}</div>
    ${ed?`<div class="fld"><label for="ch_resp">Responder ao usuário</label><textarea id="ch_resp" maxlength="4000"></textarea></div><div class="btns"><button class="btn pri" id="ch_env">Enviar resposta</button><label class="chk"><input type="checkbox" id="ch_res"> marcar como resolvido</label></div>`:''}</div>
   <div class="card"><h2>Anotações internas</h2><p class="meta">Só a equipe vê.</p><div class="msgs">${ns.map(n=>`<div class="msg nota"><b>${esc(n.autorNome||'')}</b> <span class="meta">${dth(n.em)}</span><p>${esc(n.texto)}</p></div>`).join('')}</div>
    ${ed?`<div class="fld"><textarea id="ch_nota" maxlength="4000" placeholder="Ex.: verifiquei o pagamento no Asaas, aguardando compensação"></textarea></div><button class="btn sm" id="ch_nok">Salvar anotação</button>`:''}</div>`;
  if(!ed)return;
  const nomeEu=P.nome||U.email||'';
  const atualizar=async(m)=>{const d={status:$('ch_st').value,prioridade:$('ch_pr').value,responsavel:$('ch_rs').value,respNome:($('ch_rs').selectedOptions[0]||{}).textContent||'',categoria:$('ch_cat').value,atualizado:Date.now(),...m};
    await db.doc('chamados/'+id).update(d);return d};
  ['ch_st','ch_pr','ch_rs','ch_cat'].forEach(i=>$(i).onchange=()=>atualizar({}).then(d=>{audit('chamado atualizado',c.uid,c.email,c.assunto+' → '+d.status+' / '+d.prioridade);toast('Chamado atualizado')}).catch(falha));
  $('ch_env').onclick=e=>{const t=$('ch_resp').value.trim();if(!t)return;uma(e.target,async()=>{await db.collection('chamados/'+id+'/msgs').add({texto:t.slice(0,4000),de:'equipe',autor:U.uid,autorNome:nomeEu.slice(0,120),em:Date.now()});
    if($('ch_res').checked)$('ch_st').value='resolvido';else if($('ch_st').value==='aberto')$('ch_st').value='aguardando';await atualizar({ultimaDe:'equipe'});await audit('respondeu chamado',c.uid,c.email,c.assunto);toast('Resposta enviada');verChamado(id)})};
  $('ch_nok').onclick=e=>{const t=$('ch_nota').value.trim();if(!t)return;uma(e.target,async()=>{await db.collection('chamados/'+id+'/notas').add({texto:t.slice(0,4000),autor:U.uid,autorNome:nomeEu.slice(0,120),em:Date.now()});toast('Anotação salva');verChamado(id)})};
}

// ======================================================================
// AVISOS AOS USUÁRIOS
// ======================================================================
async function avisos(){let a={};try{const s=await db.doc('avisos/geral').get();a=s.exists?s.data():{}}catch(e){}
  app.innerHTML=`<div class="cab"><div><h1>Avisos aos usuários</h1><p class="sub">Faixa no topo do app de todas as contas, até a pessoa tocar em "Entendi" ou até a data final.</p></div></div>
   <div class="card"><p>Situação: ${a.ativo&&a.texto?'<span class="tag t-ok">No ar</span>'+(a.ate?' até '+dt(a.ate):''):'<span class="tag">Desligado</span>'}</p>
    <div class="fld"><label for="av_t">Texto</label><textarea id="av_t" maxlength="600" placeholder="Ex.: Novidade: agora dá para ver as fotos no histórico do animal!">${esc(a.texto||'')}</textarea></div>
    <div class="fgrid"><div class="fld"><label for="av_tp">Tipo</label><select id="av_tp"><option value="info">Novidade / informação</option><option value="alerta"${a.tipo==='alerta'?' selected':''}>Alerta (faixa vermelha)</option></select></div>
    <div class="fld"><label for="av_ate">Mostrar até (opcional)</label><input type="date" id="av_ate" value="${a.ate?isoDia(a.ate):''}"></div></div>
    <div class="fld"><label for="av_l">Link "Saiba mais" (opcional, https://)</label><input id="av_l" maxlength="300" value="${esc(a.link||'')}"></div>
    <div class="btns"><button class="btn pri" id="av_ok">Publicar para todos</button>${a.ativo?'<button class="btn" id="av_off">Tirar do ar</button>':''}</div></div>`;
  $('av_ok').onclick=e=>{const t=$('av_t').value.trim();if(!t){toast('Escreva o texto',true);return}const l=$('av_l').value.trim();if(l&&!/^https:\/\//.test(l)){toast('O link precisa começar com https://',true);return}
    if(!confirma('Publicar este aviso para TODOS os usuários agora?'))return;uma(e.target,async()=>{const d={id:String(Date.now()),texto:t.slice(0,600),tipo:$('av_tp').value,ativo:true,link:l,criado:Date.now()};if($('av_ate').value)d.ate=deIso($('av_ate').value)+11*3600e3;
      await db.doc('avisos/geral').set(d);await audit('aviso publicado','avisos/geral','',d.texto.slice(0,200));toast('Aviso publicado');avisos()})};
  if($('av_off'))$('av_off').onclick=e=>uma(e.target,async()=>{await db.doc('avisos/geral').set({...a,ativo:false});await audit('aviso tirado do ar','avisos/geral','','');toast('Aviso tirado do ar');avisos()})}

// ======================================================================
// NOTIFICAÇÕES DA EQUIPE
// ======================================================================
function vigiarNotifs(){try{db.collection('notifAdmin').orderBy('em','desc').limit(60).onSnapshot(s=>{S.notifs=s.docs.map(d=>({id:d.id,...d.data()}));const n=S.notifs.filter(x=>!(x.lidas||{})[U.uid]).length;
  const b=$('n_notif');b.hidden=!n;b.textContent=n>99?'99+':String(n);if((location.hash||'').startsWith('#/notificacoes'))notificacoes()},()=>{})}catch(e){}}
const TIPO_N={usuario:['Nova conta','usuarios'],assinatura:['Assinatura','assin'],pagamento:['Pagamento','fin'],vencimento:['Vencimento','teste'],cancelamento:['Cancelamento','cobranca'],alerta:['Alerta','cobranca'],falha:['Falha do sistema','cobranca']};
function notificacoes(){const l=S.notifs;
  app.innerHTML=`<div class="cab"><div><h1>Notificações</h1><p class="sub">Eventos importantes, criados pelo robô de hora em hora. E-mail e push ficam para quando o envio estiver ligado.</p></div>${l.some(x=>!(x.lidas||{})[U.uid])?'<button class="btn sm" id="nt_todas">Marcar todas como lidas</button>':''}</div>
   <div class="lista">${l.length?l.map(n=>{const[t,ic]=TIPO_N[n.tipo]||[n.tipo,'notif'];return `<button class="notif ${(n.lidas||{})[U.uid]?'':'nova'}" data-n="${esc(n.id)}"><span class="pt"></span><span style="flex:1;min-width:0"><b>${esc(t)}</b> <span class="meta">${dth(n.em)}</span><br>${esc(n.texto)}</span></button>`}).join(''):'<div class="vazio">Nenhuma notificação ainda.</div>'}</div>`;
  const ler=n=>db.doc('notifAdmin/'+n.id).update({['lidas.'+U.uid]:true}).catch(()=>{});
  if($('nt_todas'))$('nt_todas').onclick=e=>uma(e.target,async()=>{const nl=l.filter(n=>!(n.lidas||{})[U.uid]);for(let i=0;i<nl.length;i+=400){const bt=db.batch();nl.slice(i,i+400).forEach(n=>bt.update(db.doc('notifAdmin/'+n.id),{['lidas.'+U.uid]:true}));await bt.commit()}toast('Tudo marcado como lido')});
  app.querySelectorAll('[data-n]').forEach(b=>b.onclick=async()=>{const n=l.find(x=>x.id===b.dataset.n);await ler(n);const r=String(n.ref||'');
    if(r.startsWith('conta:'))ir('usuario/'+r.slice(6));else if(r.startsWith('pagamento:')){try{const s=await db.doc('pagamentos/'+r.slice(10)).get();if(s.exists){await contasDe([s.data().uid]);verPagamento({id:s.id,...s.data()})}}catch(e){}}
    else if(['usuarios','cobranca'].includes(r))ir(r);else if(r==='sistema')ir('config')})}

// ======================================================================
// RELATÓRIOS
// ======================================================================
async function relatorios(){const m=S.met,pr=periodo(),bs=baldes(pr.a,pr.b);
  if(!m){app.innerHTML=`<div class="cab"><div><h1>Relatórios</h1></div></div><div class="aviso info">Os relatórios usam as métricas calculadas pelo robô do servidor. Rode a ação "Administração do VetCamp" no GitHub (ela também roda sozinha de hora em hora).</div>`;return}
  const novos=serieDias(bs,'novos');let acum=(m.usuarios.total||0)-novos.reduce((t,v)=>t+v,0);const acumS=novos.map(v=>acum+=v);
  const t=somaDias('testes',pr.a,pr.b),cv=somaDias('conversoes',pr.a,pr.b),cn=somaDias('cancel',pr.a,pr.b),at=m.assin.ativas||0;
  const MODN={consultas:'Consultas',meds:'Medicação',vacinas:'Vacinas',exames:'Exames',agenda:'Agenda',financeiro:'Financeiro do animal',docs:'Documentos',repro:'Reprodução',casco:'Casco',odonto:'Odonto',evolucao:'Internação',orcamentos:'Orçamentos',estoque:'Estoque',despesas:'Despesas'};
  app.innerHTML=`<div class="cab"><div><h1>Relatórios</h1><p class="sub">Como o VetCamp está evoluindo. Atualizado ${desde(m.atualizado)}.</p></div><button class="btn sm" id="rl_csv">Exportar CSV</button></div>${chipsPeriodo('rp')}
   <div class="card"><h2>Crescimento da base de usuários</h2>${grafico(bs,[{nome:'Novos cadastros',v:novos},{nome:'Total de contas',v:acumS,tipo:'linha'}])}</div>
   <div class="kpis">${kpi(t?Math.min(100,Math.round(cv/t*100))+'%':'—','Conversão de testes ('+cv+' de '+t+')')}${kpi(at+cn?(cn/(at+cn)*100).toFixed(1)+'%':'—','Cancelamento no período')}${kpi(m.usuarios.total?Math.round(m.usuarios.ativos30/m.usuarios.total*100)+'%':'—','Retenção (ativos em 30 dias)')}${kpi(R0(m.fin.ticket),'Ticket médio')}</div>
   <div class="card"><h2>Receita recorrente (MRR)</h2>${grafico(bs,[{nome:'MRR',v:serieDias(bs,'mrr','ultimo'),tipo:'linha'}],{fmt:R$,curto:curtoR})}<p class="meta">Registrado uma vez por dia a partir de quando o robô começou a rodar.</p></div>
   <div class="grid g2"><div class="card"><h2>Planos mais contratados</h2>${barrasH(Object.entries(m.assin.porPlano||{}).map(([k,v])=>[nomePlano(k),v.n]).sort((a,b)=>b[1]-a[1]))}</div>
    <div class="card"><h2>Distribuição geográfica</h2>${Object.keys(m.geo||{}).length?barrasH(Object.entries(m.geo).sort((a,b)=>b[1]-a[1]).slice(0,15)):semDados('A UF vem da "Cidade / UF" que cada veterinário preenche em Conta. Ainda sem dados.')}</div></div>
   <div class="grid g2"><div class="card"><h2>Funcionalidades mais usadas</h2>${Object.keys(m.mods||{}).length?barrasH(Object.entries(m.mods).map(([k,v])=>[MODN[k]||k,v.contas]).sort((a,b)=>b[1]-a[1]),v=>v+' contas'):semDados('Aparece quando as contas abrirem o app novo.')}</div>
    <div class="card"><h2>Cancelamentos ao longo do tempo</h2>${grafico(bs,[{nome:'Cancelamentos',v:serieDias(bs,'cancel'),cls:'bar2'}],{meio:true})}</div></div>
   <div class="card"><h2>Conversão de visitantes em usuários</h2><p class="meta">Visitas, origem do tráfego e o funil completo (visita → planos → cadastro → assinatura) ficam em <button class="btn sm" data-ir="visitas">Visitas e funil</button></p></div>`;
  ligarPeriodo('rp',relatorios);
  $('rl_csv').onclick=()=>{const dias=m.dias||{};baixarCSV('vetcamp-metricas-diarias',['dia','novos','receita','despesas','novas_assinaturas','cancelamentos','testes','conversoes','ativos7','inadimplencia','mrr'],Object.keys(dias).sort().map(k=>{const v=dias[k];return [k,v.novos||0,v.receita||0,v.despesas||0,v.novasAssin||0,v.cancel||0,v.testes||0,v.conversoes||0,v.ativos7??'',v.inadimplencia??'',v.mrr??'']}))}}

// ---------- metas de crescimento (plano das 1.000 simulações) ----------
const METAS_PADRAO=[[15,3000],[25,4500],[40,7000],[60,11000],[85,15500],[110,20000],[130,24000],[165,30000],[200,37000],[230,42000],[250,46000],[275,50000],[290,53000]];
const CANAIS=[['instagram','Instagram orgânico (4–5 posts por semana)'],['anuncios','Anúncios no Instagram'],['whatsapp','Grupos de WhatsApp de veterinários'],['associacoes','Associações de raça (ABQM, ABCCMM, ABCCC)'],['eventos','Provas, leilões, exposições e congressos'],['indicacao','Programa de indicação'],['faculdades','Faculdades e residentes']];
async function crescimento(){const doc=async p=>{try{const s=await db.doc(p).get();return s.exists?s.data():{}}catch(e){return {}}};
  const [metas,canais,funil]=await Promise.all([doc('admin/metas'),doc('admin/canais'),doc('admin/funil')]);const dias=(S.met&&S.met.dias)||{};
  const mesAt=isoDia(Date.now()).slice(0,7),i0=S.cfg.inicio||mesAt,meses=[];{const[a,b]=i0.split('-').map(Number);for(let i=0;i<13;i++){const d=new Date(a,b-1+i,1);meses.push(d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0'))}}
  const real=mm=>{const ks=Object.keys(dias).filter(k=>k.startsWith(mm)).sort();const k=ks[ks.length-1];return k?{assin:dias[k].assinAtivas,mrr:dias[k].mrr}:null};const ed=pode('config');
  app.innerHTML=`<div class="cab"><div><h1>Metas de crescimento</h1><p class="sub">Rumo a R$ 50 mil por mês (plano das 1.000 simulações). Início em ${esc(i0)} (mude em Configurações).</p></div></div>
   <div class="card"><h2>Metas × real</h2><div class="tw"><table><tr><th>Mês</th><th class="n">Meta assinantes</th><th class="n">Real</th><th class="n">Meta MRR</th><th class="n">Real</th><th>Situação</th></tr>
    ${meses.map((mm,i)=>{const p=METAS_PADRAO[i],e=metas[mm]||{},mc=e.clientes??p[0],mr=e.mrr??p[1],r=real(mm),fut=mm>mesAt;
      return `<tr${mm===mesAt?' style="background:var(--panel)"':''}><td>${i+1} · ${MESES[+mm.slice(5)-1]}/${mm.slice(2,4)}</td><td class="n">${ed?`<input class="cel" data-m="${mm}" data-k="clientes" value="${mc}" inputmode="numeric" aria-label="meta assinantes">`:mc}</td><td class="n">${r&&r.assin!=null?r.assin:'—'}</td>
       <td class="n">${ed?`<input class="cel" data-m="${mm}" data-k="mrr" value="${mr}" inputmode="numeric" aria-label="meta MRR">`:R0(mr)}</td><td class="n">${r&&r.mrr!=null?R0(r.mrr):'—'}</td><td>${fut?'<span class="meta">a vir</span>':!r?'<span class="meta">sem dados</span>':r.mrr>=mr?'<span class="tag t-ok">bateu</span>':r.mrr>=mr*.7?'<span class="tag t-al">perto</span>':'<span class="tag t-warn">abaixo</span>'}</td></tr>`}).join('')}</table></div></div>
   <div class="card"><h2>Canais de divulgação</h2><div class="lista">${CANAIS.map(([k,t])=>{const c=canais[k]||{};return `<div class="li" style="cursor:default;flex-wrap:wrap"><span class="tx"><b>${esc(t)}</b></span>${ed?`<select class="inp" style="width:auto;min-height:38px" data-c="${k}" data-k="estado">${['Não começou','Testando','Rodando','Pausado'].map(e=>`<option${c.estado===e?' selected':''}>${e}</option>`).join('')}</select><input class="cel" data-c="${k}" data-k="custo" value="${esc(c.custo??'')}" placeholder="R$/mês" inputmode="decimal" aria-label="custo">`:`<span class="tag">${esc(c.estado||'Não começou')}</span>`}</div>`}).join('')}</div></div>
   <div class="card"><h2>Funil do mês</h2><p class="meta">Interessados → testes → assinaturas e quanto gastou com divulgação.</p><div class="tw"><table><tr><th>Mês</th><th class="n">Interessados</th><th class="n">Testes</th><th class="n">Assinaturas</th><th class="n">Gasto</th><th class="n">Custo/cliente</th></tr>
    ${meses.filter(mm=>mm<=mesAt).reverse().map(mm=>{const f=funil[mm]||{};return `<tr><td>${MESES[+mm.slice(5)-1]}/${mm.slice(2,4)}</td>${['leads','testes','assinaturas','gasto'].map(k=>`<td class="n">${ed?`<input class="cel" data-f="${mm}" data-k="${k}" value="${esc(f[k]??'')}" inputmode="decimal" aria-label="${k}">`:esc(f[k]??'—')}</td>`).join('')}<td class="n">${f.assinaturas?R0((+f.gasto||0)/f.assinaturas):'—'}</td></tr>`}).join('')}</table></div></div>`;
  const salvar=(p,o)=>db.doc(p).set(o,{merge:true}).then(()=>toast('Salvo')).catch(falha);
  app.querySelectorAll('[data-m]').forEach(i=>i.onchange=()=>{const mm=i.dataset.m;salvar('admin/metas',{[mm]:{...(metas[mm]||{}),[i.dataset.k]:nIn(i.value)}}).then(()=>{metas[mm]={...(metas[mm]||{}),[i.dataset.k]:nIn(i.value)}})});
  app.querySelectorAll('[data-c]').forEach(i=>i.onchange=()=>{const k=i.dataset.c;canais[k]={...(canais[k]||{}),[i.dataset.k]:i.dataset.k==='custo'?nIn(i.value):i.value};salvar('admin/canais',{[k]:canais[k]})});
  app.querySelectorAll('[data-f]').forEach(i=>i.onchange=()=>{const mm=i.dataset.f;funil[mm]={...(funil[mm]||{}),[i.dataset.k]:nIn(i.value)};salvar('admin/funil',{[mm]:funil[mm]})})}

// ======================================================================
// EQUIPE E PERMISSÕES
// ======================================================================
const DESC_PAPEL={super:'Tudo, inclusive a equipe e apagar contas.',admin:'Tudo, menos mexer na equipe e apagar contas.',financeiro:'Assinaturas, pagamentos, financeiro da empresa e cupons. Lê usuários.',suporte:'Responde chamados e consulta usuários e assinaturas.',leitura:'Analista: indicadores, relatórios, visitas e financeiro só para consulta. Não muda nada.'};
async function equipe(){try{S.equipe=await q(db.collection('admins'))}catch(e){S.equipe=[]}const sup=P.papel==='super';
  app.innerHTML=`<div class="cab"><div><h1>Equipe e permissões</h1><p class="sub">Quem acessa o centro de comando e o que cada um pode fazer. Conferido no servidor.</p></div>${sup?'<button class="btn pri" id="eq_novo">+ Adicionar pessoa</button>':''}</div>
   <div class="lista">${S.equipe.map(a=>`<div class="li" style="cursor:default"><span class="av">${esc(ini(a.nome||a.email))}</span><span class="tx"><b>${esc(a.nome||a.email||a.id)}${a.id===U.uid?' (você)':''}</b><span>${esc(a.email||a.id)}</span></span><span class="dir"><span class="tag ${a.ativo===false?'t-warn':''}">${esc(PAPEIS[a.papel||'super'])}${a.ativo===false?' · inativo':''}</span>${sup&&a.id!==U.uid?`<button class="btn sm" data-eq="${esc(a.id)}" style="display:block;margin-top:4px">Editar</button>`:''}</span></div>`).join('')}</div>
   <div class="card" style="margin-top:12px"><h2>O que cada papel pode fazer</h2><dl class="dl">${Object.entries(DESC_PAPEL).map(([k,t])=>`<dt>${PAPEIS[k]}</dt><dd>${t}</dd>`).join('')}</dl><p class="meta">Usuários comuns do VetCamp nunca acessam esta área.</p></div>`;
  if($('eq_novo'))$('eq_novo').onclick=()=>editarMembro(null);app.querySelectorAll('[data-eq]').forEach(b=>b.onclick=()=>editarMembro(S.equipe.find(a=>a.id===b.dataset.eq)))}
function editarMembro(a){const novo=!a;a=a||{papel:'suporte',ativo:true};
  folha(novo?'Adicionar à equipe':'Editar membro',`${novo?'<div class="fld"><label for="em_e">E-mail da conta no VetCamp</label><input id="em_e" type="email" autocomplete="off"></div><p class="meta">A pessoa precisa ter criado a conta no VetCamp antes.</p>':`<p><b>${esc(a.nome||a.email)}</b><br><span class="meta">${esc(a.email||a.id)}</span></p>`}
   <div class="fld"><label for="em_n">Nome</label><input id="em_n" maxlength="120" value="${esc(a.nome||'')}"></div>
   <div class="fld"><label for="em_p">Papel</label><select id="em_p">${Object.entries(PAPEIS).map(([k,t])=>`<option value="${k}"${(a.papel||'super')===k?' selected':''}>${t}</option>`).join('')}</select></div><p class="meta" id="em_d"></p>
   <label class="chk"><input type="checkbox" id="em_a"${a.ativo!==false?' checked':''}> Acesso ativo</label>
   <button class="btn pri" id="em_ok" style="width:100%">Salvar</button>${!novo?'<button class="btn perigo" id="em_del" style="width:100%;margin-top:8px">Tirar da equipe</button>':''}`,()=>{
    const desc=()=>$('em_d').textContent=DESC_PAPEL[$('em_p').value];$('em_p').onchange=desc;desc();
    $('em_ok').onclick=e=>uma(e.target,async()=>{let uid=a.id,email=a.email||'';
      if(novo){email=$('em_e').value.trim().toLowerCase();const r=await q(db.collection('contas').where('email','==',email).limit(1));if(!r.length){toast('Nenhuma conta com esse e-mail',true);return}uid=r[0].id;if(uid===U.uid){toast('Você já está na equipe',true);return}}
      const papel=$('em_p').value;if(papel==='super'&&!confirma('Dar acesso TOTAL (superadministrador) para '+email+'?'))return;
      const d={papel,nome:$('em_n').value.trim().slice(0,120),email:email.slice(0,200),ativo:$('em_a').checked,desde:a.desde||Date.now(),por:U.uid};
      await db.doc('admins/'+uid).set(d);await audit(novo?'membro da equipe adicionado':'membro da equipe alterado',uid,email,PAPEIS[papel]+(d.ativo?'':' (inativo)'),novo?null:{papel:a.papel,ativo:a.ativo},{papel,ativo:d.ativo});toast('Equipe atualizada');fecharFolha();equipe()});
    if($('em_del'))$('em_del').onclick=e=>{if(!confirma('Tirar '+(a.email||a.id)+' da equipe? A pessoa perde o acesso ao painel na hora.'))return;uma(e.target,async()=>{await db.doc('admins/'+a.id).delete();await audit('membro removido da equipe',a.id,a.email,PAPEIS[a.papel]);toast('Removido da equipe');fecharFolha();equipe()})}})}

// ======================================================================
// CONFIGURAÇÕES
// ======================================================================
// ======================================================================
// INTELIGÊNCIA ARTIFICIAL (VetCamp IA): ligar, modelos, preços, limites, custos, falhas e créditos
// A chave do provedor (OPENAI_API_KEY) nunca passa por aqui: fica só nos segredos do servidor.
// ======================================================================
const IA_PADRAO={ativo:false,provedor:'openai',provedorTexto:'auto',modeloGemini:'gemini-flash-latest',precoGeminiEntradaM:0.3,precoGeminiSaidaM:2.5,modeloTranscricao:'gpt-transcribe',modeloTexto:'gpt-4o-mini',precoTranscricaoMin:0.003,precoEntradaM:0.15,precoSaidaM:0.6,dolar:5.5,maxSegAudio:180,porMinuto:8,alertaPct:70,modoAudio:'aparelho',audioReserva:true,compraCreditos:false,limites:{sem:{min:0,msgs:0},teste:{min:0,msgs:0},essencial:{min:0,msgs:0},pro:{min:250,msgs:900},clinica:{min:300,msgs:3000}}};
async function iaMod(){const doc=async p=>{try{const s=await db.doc(p).get();return s.exists?s.data():null}catch(e){return null}};
  const mes=isoDia(Date.now()).slice(0,7);
  const [cfg0,st,usos,dias,falhas,extras]=await Promise.all([doc('admin/ia'),doc('admin/iaStatus'),q(db.collection('iaUso').where('mes','==',mes).limit(2000)).catch(()=>[]),
    q(db.collection('iaDia').where('dia','>=',isoDia(Date.now()-29*DIA)).limit(40)).catch(()=>[]),q(db.collection('iaFalhas').orderBy('em','desc').limit(30)).catch(()=>[]),
    pode('fin.ver')?q(db.collection('pagamentos').where('plano','==','creditos-ia').where('status','==','pago').limit(500)).catch(()=>[]):Promise.resolve([])]);
  const c={...IA_PADRAO,...(cfg0||{}),limites:{...IA_PADRAO.limites,...((cfg0&&cfg0.limites)||{})}},ed=pode('config');
  const tot=k=>usos.reduce((t,u)=>t+(+u[k]||0),0),custo=tot('custoBrl'),nU=usos.length,dolar=+c.dolar||0;
  const porPl={};for(const u of usos){const k=nomePlano(u.plano==='sem'?'':u.plano)||'Sem plano';porPl[k]=(porPl[k]||0)+(+u.custoBrl||0)}
  const recAd=extras.filter(p=>String(isoDia(p.pagoEm||0)).startsWith(mes)).reduce((t,p)=>t+(+p.valor||0),0),mrr=(S.met&&S.met.fin&&S.met.fin.mrr)||0;
  const bs=baldes(Date.now()-29*DIA,Date.now()),dmap=Object.fromEntries(dias.map(d=>[d.dia,d]));
  const top=[...usos].sort((a,b)=>(b.custoUsd||0)-(a.custoUsd||0)).slice(0,15),cs=await contasDe(top.map(u=>u.uid));
  const planosLim=[...new Set(['sem','teste',...S.cat.map(x=>x.id),...Object.keys(c.limites)])];
  app.innerHTML=`<div class="cab"><div><h1>Estagiário IA</h1><p class="sub">Gestão da inteligência artificial: o auxiliar por voz e texto que organiza o atendimento. Custos calculados com os preços configurados abaixo.</p></div></div>
   <div class="card"><h2>Situação</h2><dl class="dl"><dt>IA no app</dt><dd>${c.ativo?'<span class="tag t-ok">Ligada</span>':'<span class="tag t-warn">Desligada</span>'}</dd>
    <dt>Chave do provedor no servidor</dt><dd>${st&&st.temChave?'<span class="tag t-ok">configurada</span>':'<span class="tag t-al">ainda não usada</span> <span class="meta">(segredo OPENAI_API_KEY no GitHub; o painel nunca mostra a chave)</span>'}</dd>
    <dt>Último uso</dt><dd>${st&&st.ultimoUso?dth(st.ultimoUso):'—'}</dd><dt>Último erro</dt><dd>${st&&st.ultimoErro?esc(st.ultimoErro)+' · '+dth(st.emErro):'—'}</dd>
    <dt>Voz</dt><dd>${c.modoAudio==='servidor'?'Áudio transcrito no servidor (pago por minuto)':'Transcrita no próprio celular (grátis)'+(c.audioReserva?'; servidor só quando o aparelho não transcreve':'')}</dd></dl></div>
   <div class="sec-t">Consumo de ${esc(MESES[+mes.slice(5)-1]+'/'+mes.slice(2,4))}</div>
   <div class="kpis">${kpi(R$(custo),'Custo total da IA')}${kpi(nU?R$(custo/nU):'—','Custo médio por usuário')}${kpi(Math.round(tot('seg')/60)+' min','Áudio no servidor')}${kpi(tot('msgs'),'Mensagens processadas')}
    ${kpi(nU,'Usuários que usaram')}${kpi(Math.round((tot('tokIn')+tot('tokOut'))/1000)+' mil','Tokens (entrada + saída)')}${kpi(pode('fin.ver')?R$(recAd):'—','Receita com créditos extras')}${kpi(mrr?((custo/mrr)*100).toFixed(1)+'%':'—','Custo da IA sobre o MRR',{cls:mrr&&custo/mrr>.15?'ruim':''})}</div>
   ${pode('fin.ver')?`<p class="meta">Margem da IA no mês (receita com créditos − custo): <b>${R$(recAd-custo)}</b>. Custo em dólar: US$ ${tot('custoUsd').toFixed(4)} (transcrição US$ ${tot('custoTransUsd').toFixed(4)} · texto US$ ${tot('custoTextoUsd').toFixed(4)}).</p>`:''}
   <div class="card"><h2>Consumo diário (30 dias)</h2>${dias.length?grafico(bs,[{nome:'Custo (R$)',v:bs.map(x=>+((dmap[x.k]||{}).custoBrl||0))},{nome:'Mensagens',v:bs.map(x=>+((dmap[x.k]||{}).msgs||0)),tipo:'linha'}],{fmt:v=>(+v).toLocaleString('pt-BR',{maximumFractionDigits:2})}):semDados('Ainda não houve uso da IA.')}</div>
   <div class="grid g2"><div class="card"><h2>Custo por plano</h2>${barrasH(Object.entries(porPl).sort((a,b)=>b[1]-a[1]),R$)}</div>
    <div class="card"><h2>Quem mais usa</h2>${top.length?`<div class="lista">${top.map((u,i)=>liConta(cs[i],`<b>${R$(u.custoBrl)}</b><span class="meta" style="display:block">${u.msgs||0} msg · ${Math.round((u.seg||0)/60)} min</span>`)).join('')}</div>`:semDados('Ninguém usou ainda neste mês.')}</div></div>
   <div class="card"><h2>Falhas de processamento</h2>${falhas.length?falhas.map(f=>`<p style="margin:6px 0"><b>${esc(f.etapa)}</b> <span class="meta">${dth(f.em)}</span><br><span class="meta">${esc(f.erro)}</span></p>`).join(''):'<p class="meta">Nenhuma falha registrada.</p>'}<p class="meta">Falha antes de transcrever não é cobrada do usuário.</p></div>
   ${pode('assin.editar')?`<div class="card"><h2>Liberar créditos extras</h2><div class="fgrid"><div class="fld"><label for="ic_e">E-mail da conta</label><input id="ic_e" type="email" autocomplete="off"></div><div class="fld"><label for="ic_m">Minutos de áudio a mais</label><input id="ic_m" inputmode="numeric" value="0"></div><div class="fld"><label for="ic_n">Mensagens a mais</label><input id="ic_n" inputmode="numeric" value="100"></div><div class="fld"><label for="ic_o">Motivo</label><input id="ic_o" maxlength="200"></div></div><button class="btn" id="ic_ok">Liberar créditos</button><p class="meta">Os extras são usados depois que a franquia do mês do plano acaba, e não vencem na virada do mês.</p></div>`:''}
   <div class="card"><h2>Configuração</h2>${ed?'':'<p class="meta">Só a administração altera.</p>'}
    <label class="chk"><input type="checkbox" id="ia_at"${c.ativo?' checked':''}${ed?'':' disabled'}> Estagiário IA ligado para os usuários</label>
    <div class="fgrid"><div class="fld"><label for="ia_ma">Voz</label><select id="ia_ma"${ed?'':' disabled'}><option value="aparelho">Transcrever no celular (grátis, recomendado)</option><option value="servidor"${c.modoAudio==='servidor'?' selected':''}>Gravar e transcrever no servidor (pago)</option></select></div>
     <div class="fld"><label for="ia_pv">Quem interpreta o texto</label><select id="ia_pv"${ed?'':' disabled'}>${[['auto','Automático (Claude › Gemini › OpenAI, o que tiver chave)'],['gemini','Google Gemini primeiro'],['claude','Claude primeiro'],['openai','OpenAI primeiro']].map(([v,l])=>`<option value="${v}"${(c.provedorTexto||'auto')===v?' selected':''}>${l}</option>`).join('')}</select></div>
     <div class="fld"><label for="ia_mg">Modelo Gemini</label><input id="ia_mg" value="${esc(c.modeloGemini||'gemini-flash-latest')}"${ed?'':' disabled'}></div><div class="fld"><label for="ia_pge">Gemini: entrada (US$ por milhão de tokens)</label><input id="ia_pge" inputmode="decimal" value="${esc(c.precoGeminiEntradaM??0.3)}"${ed?'':' disabled'}></div><div class="fld"><label for="ia_pgs">Gemini: saída (US$ por milhão de tokens)</label><input id="ia_pgs" inputmode="decimal" value="${esc(c.precoGeminiSaidaM??2.5)}"${ed?'':' disabled'}></div>
     <div class="fld"><label for="ia_mt">Modelo de texto (OpenAI)</label><input id="ia_mt" value="${esc(c.modeloTexto)}"${ed?'':' disabled'}></div><div class="fld"><label for="ia_mtr">Modelo de transcrição</label><input id="ia_mtr" value="${esc(c.modeloTranscricao)}"${ed?'':' disabled'}></div>
     <div class="fld"><label for="ia_pt">Transcrição (US$ por minuto)</label><input id="ia_pt" inputmode="decimal" value="${esc(c.precoTranscricaoMin)}"${ed?'':' disabled'}></div><div class="fld"><label for="ia_pe">Entrada (US$ por milhão de tokens)</label><input id="ia_pe" inputmode="decimal" value="${esc(c.precoEntradaM)}"${ed?'':' disabled'}></div><div class="fld"><label for="ia_ps">Saída (US$ por milhão de tokens)</label><input id="ia_ps" inputmode="decimal" value="${esc(c.precoSaidaM)}"${ed?'':' disabled'}></div>
     <div class="fld"><label for="ia_do">Dólar (R$)</label><input id="ia_do" inputmode="decimal" value="${esc(c.dolar)}"${ed?'':' disabled'}></div><div class="fld"><label for="ia_mx">Duração máxima de um áudio (segundos)</label><input id="ia_mx" inputmode="numeric" value="${esc(c.maxSegAudio)}"${ed?'':' disabled'}></div>
     <div class="fld"><label for="ia_pm">Pedidos por minuto (por usuário)</label><input id="ia_pm" inputmode="numeric" value="${esc(c.porMinuto)}"${ed?'':' disabled'}></div><div class="fld"><label for="ia_al">Avisar ao atingir (%)</label><input id="ia_al" inputmode="numeric" value="${esc(c.alertaPct)}"${ed?'':' disabled'}></div></div>
    <label class="chk"><input type="checkbox" id="ia_res"${c.audioReserva?' checked':''}${ed?'':' disabled'}> Usar o servidor quando o celular não transcrever (custa por minuto)</label>
    <label class="chk"><input type="checkbox" id="ia_cc"${c.compraCreditos?' checked':''}${ed?'':' disabled'}> Mostrar aos usuários que dá para comprar créditos extras (pelo suporte)</label>
    <h3 style="margin-top:14px">Limites por plano (por mês)</h3><div class="tw"><table><tr><th>Plano</th><th class="n">Minutos de áudio (servidor)</th><th class="n">Mensagens</th></tr>${planosLim.map(k=>{const l=c.limites[k]||{min:0,msgs:0};return `<tr><td>${esc(k==='sem'?'Sem plano (fase de testes)':k==='teste'?'Teste grátis':nomePlano(k))}</td><td class="n"><input class="cel" data-lim="${esc(k)}" data-k="min" value="${esc(l.min)}" inputmode="numeric"${ed?'':' disabled'} aria-label="minutos"></td><td class="n"><input class="cel" data-lim="${esc(k)}" data-k="msgs" value="${esc(l.msgs)}" inputmode="numeric"${ed?'':' disabled'} aria-label="mensagens"></td></tr>`}).join('')}</table></div>
    <p class="meta">Retenção: o áudio é processado em memória e descartado no servidor; no aparelho, fica guardado só até o envio dar certo. Pedidos ficam 2 dias (para reenvio sem cobrar de novo) e as falhas 90 dias.</p>
    ${ed?'<button class="btn pri" id="ia_ok" style="width:100%;margin-top:8px">Salvar configuração da IA</button>':''}</div>`;
  ligarContas(app);
  if($('ia_ok'))$('ia_ok').onclick=e=>{const lig=$('ia_at').checked;if(lig&&!c.ativo&&!confirma('Ligar o Estagiário IA para todos os usuários? O uso passa a gerar custo com o provedor.'))return;
    uma(e.target,async()=>{const lim={};app.querySelectorAll('[data-lim]').forEach(i=>{lim[i.dataset.lim]=lim[i.dataset.lim]||{};lim[i.dataset.lim][i.dataset.k]=Math.max(0,nIn(i.value))});
      const d={...(cfg0||{}),ativo:lig,provedor:'openai',provedorTexto:$('ia_pv').value,modeloGemini:$('ia_mg').value.trim().slice(0,60)||'gemini-flash-latest',precoGeminiEntradaM:nIn($('ia_pge').value),precoGeminiSaidaM:nIn($('ia_pgs').value),modoAudio:$('ia_ma').value,audioReserva:$('ia_res').checked,compraCreditos:$('ia_cc').checked,modeloTexto:$('ia_mt').value.trim().slice(0,60)||IA_PADRAO.modeloTexto,modeloTranscricao:$('ia_mtr').value.trim().slice(0,60)||IA_PADRAO.modeloTranscricao,
        precoTranscricaoMin:nIn($('ia_pt').value),precoEntradaM:nIn($('ia_pe').value),precoSaidaM:nIn($('ia_ps').value),dolar:nIn($('ia_do').value),maxSegAudio:Math.max(10,Math.min(600,nIn($('ia_mx').value))),porMinuto:Math.max(1,Math.min(60,nIn($('ia_pm').value))),alertaPct:Math.max(10,Math.min(100,nIn($('ia_al').value))),limites:lim,atualizado:Date.now()};
      await db.doc('admin/ia').set(d);await audit('configuração da IA alterada','admin/ia','',(d.ativo?'ligada':'desligada')+' · '+d.modeloTexto+' · voz '+d.modoAudio,cfg0||null,d);toast('Configuração do Estagiário IA salva');iaMod()})};
  if($('ic_ok'))$('ic_ok').onclick=e=>uma(e.target,async()=>{const em=$('ic_e').value.trim().toLowerCase(),m=Math.max(0,nIn($('ic_m').value)),n=Math.max(0,nIn($('ic_n').value));if(!em||!(m||n)){toast('Informe o e-mail e a quantidade',true);return}
    const r=await q(db.collection('contas').where('email','==',em).limit(1));if(!r.length){toast('Nenhuma conta com esse e-mail',true);return}await iaLiberar(r[0].id,em,m,n,$('ic_o').value);iaMod()});
}
async function iaLiberar(uid,email,min,msgs,obs){const ref=db.doc('iaCreditos/'+uid);
  await db.runTransaction(async tx=>{const s=await tx.get(ref),a=s.exists?s.data():{};tx.set(ref,{saldoSeg:Math.min(600000,(+a.saldoSeg||0)+Math.round(min*60)),saldoMsgs:Math.min(100000,(+a.saldoMsgs||0)+Math.round(msgs)),atualizado:Date.now(),por:U.uid,obs:String(obs||'').slice(0,200)})});
  await audit('créditos de IA liberados',uid,email,`+${min} min de áudio, +${msgs} mensagens${obs?' · '+obs:''}`);toast('Créditos liberados')}

function config(){const c=S.cfg,n=c.notif||{};
  app.innerHTML=`<div class="cab"><div><h1>Configurações</h1><p class="sub">Dados da empresa, parâmetros comerciais, notificações, pagamentos e segurança.</p></div></div>
   <div class="card"><h2>Empresa</h2><div class="fgrid"><div class="fld"><label for="cf_emp">Nome da empresa</label><input id="cf_emp" maxlength="120" value="${esc(c.empresa||'')}"></div><div class="fld"><label for="cf_cnpj">CNPJ</label><input id="cf_cnpj" maxlength="20" value="${esc(c.cnpj||'')}"></div>
    <div class="fld"><label for="cf_mail">E-mail de contato</label><input id="cf_mail" type="email" maxlength="200" value="${esc(c.email||'')}"></div><div class="fld"><label for="cf_tel">Telefone / WhatsApp</label><input id="cf_tel" maxlength="30" value="${esc(c.tel||'')}"></div></div>
    <div class="fld"><label for="cf_end">Endereço comercial</label><input id="cf_end" maxlength="200" value="${esc(c.endereco||'')}"></div>
    <div class="fld"><label for="cf_logo">Logotipo (para relatórios)</label><input type="file" id="cf_logo" accept="image/*">${c.logo?`<img src="${esc(c.logo)}" alt="Logotipo" style="max-height:56px;margin-top:6px;border-radius:8px">`:''}</div></div>
   <div class="card"><h2>Parâmetros comerciais</h2><div class="fgrid"><div class="fld"><label for="cf_teste">Teste grátis padrão (dias)</label><input id="cf_teste" inputmode="numeric" value="${esc(c.testeDias)}"></div><div class="fld"><label for="cf_tol">Tolerância de atraso antes de suspender (dias)</label><input id="cf_tol" inputmode="numeric" value="${esc(c.tolerancia)}"></div>
    <div class="fld"><label for="cf_custo">Custo de servidor e IA por conta (R$/mês)</label><input id="cf_custo" inputmode="decimal" value="${esc(c.custoConta)}"></div><div class="fld"><label for="cf_imp">Impostos sobre a receita (%)</label><input id="cf_imp" inputmode="decimal" value="${esc(c.imposto)}"></div>
    <div class="fld"><label for="cf_ini">Início do plano de crescimento</label><input type="month" id="cf_ini" value="${esc(c.inicio)}"></div></div><p class="meta">Os preços ficam em Planos.</p></div>
   <div class="card"><h2>Notificações da equipe</h2>${Object.entries({usuario:'Nova conta',assinatura:'Nova assinatura',pagamento:'Pagamento confirmado ou recusado',vencimento:'Assinatura ou teste perto de vencer',cancelamento:'Cancelamento',alerta:'Inadimplência subindo',falha:'Falha do robô ou integração'}).map(([k,t])=>`<label class="chk"><input type="checkbox" data-nt="${k}"${n[k]!==false?' checked':''}> ${t}</label>`).join('')}<p class="meta">Aparecem no sino do painel. E-mail e push para a equipe ficam prontos para ligar quando o envio de e-mail (Brevo) estiver configurado.</p></div>
   <div class="card"><h2>Pagamentos e integrações</h2><label class="chk"><input type="checkbox" id="cf_cob"${c.cobranca?' checked':''}> Cobrança de planos ligada (aplica o limite do Gratuito a novos cadastros; dados nunca são bloqueados)</label><div class="fld"><label for="cf_gw">Empresa de pagamento</label><select id="cf_gw"><option value="nenhum">Nenhuma (pagamentos registrados à mão)</option><option value="asaas"${c.gateway==='asaas'?' selected':''}>Asaas (Pix, boleto e cartão)</option></select></div>
    <dl class="dl"><dt>Aviso do Asaas (webhook)</dt><dd><code>https://southamerica-east1-${esc(CFG.projectId||'')}.cloudfunctions.net/pagamentoAsaas</code></dd><dt>Robô da administração</dt><dd>${S.robo?(S.robo.ok?'<span class="tag t-ok">ok</span> ':'<span class="tag t-warn">com problema</span> ')+'última execução '+dth(S.robo.ultimaExec):'<span class="tag t-al">ainda não rodou</span>'}</dd></dl>
    <p class="meta">Para ligar o Asaas: plano Blaze no Firebase, conta no Asaas e o segredo ASAAS_WEBHOOK_TOKEN no GitHub (veja o LEIA-ME). As chaves nunca ficam aqui no painel.</p></div>
   <div class="card"><h2>Segurança</h2><div class="fld"><label for="cf_blq">Bloquear o painel após inatividade (minutos)</label><input id="cf_blq" inputmode="numeric" value="${esc(c.bloqueioMin)}"></div><p class="meta">Ações críticas (suspender, cancelar, estornar, apagar, mudar a equipe) sempre pedem confirmação e ficam na auditoria. Recomendado: verificação em 2 etapas na sua conta Google.</p></div>
   <button class="btn pri" id="cf_ok" style="width:100%">Salvar configurações</button>`;
  let logo=c.logo||'';$('cf_logo').onchange=async e=>{const f=e.target.files[0];if(!f)return;try{const d=await arquivoDataUrl(f);if(d.length>200000){toast('Use uma imagem menor (até ~150 KB)',true);return}logo=d;toast('Logotipo pronto para salvar')}catch(x){toast(x.message,true)}};
  $('cf_ok').onclick=e=>uma(e.target,async()=>{const notif={};app.querySelectorAll('[data-nt]').forEach(i=>notif[i.dataset.nt]=i.checked);
    const d={empresa:$('cf_emp').value.slice(0,120),cnpj:$('cf_cnpj').value.slice(0,20),email:$('cf_mail').value.slice(0,200),tel:$('cf_tel').value.slice(0,30),endereco:$('cf_end').value.slice(0,200),logo,
      testeDias:Math.max(1,nIn($('cf_teste').value)),tolerancia:nIn($('cf_tol').value),custoConta:nIn($('cf_custo').value),imposto:nIn($('cf_imp').value),inicio:$('cf_ini').value||S.cfg.inicio,notif,gateway:$('cf_gw').value,bloqueioMin:Math.max(5,nIn($('cf_blq').value)),atualizado:Date.now()};
    d.cobranca=$('cf_cob').checked;await db.doc('publico/comercial').set({cobranca:d.cobranca,tolerancia:+d.tolerancia||5,gateway:d.gateway==='asaas'?'asaas':'nenhum',atualizado:Date.now()});
    await db.doc('admin/config').set(d,{merge:true});await audit('configurações alteradas','admin/config','',Object.keys(d).join(', '));S.cfg={...S.cfg,...d};toast('Configurações salvas');sessao()})}

// ======================================================================
// AUDITORIA
// ======================================================================
let AUDC=null,AUDL=[];
async function auditoria(mais){if(!mais){AUDC=null;AUDL=[]}
  let x=db.collection('auditoria').orderBy('em','desc').limit(60);if(AUDC)x=x.startAfter(AUDC);let s;try{s=await x.get()}catch(e){app.innerHTML='<div class="card">Erro: '+esc(e.message)+'</div>';return}
  AUDL.push(...s.docs.map(d=>({id:d.id,...d.data()})));AUDC=s.docs[s.docs.length-1]||AUDC;
  app.innerHTML=`<div class="cab"><div><h1>Auditoria</h1><p class="sub">Toda ação da equipe fica registrada aqui, com data, hora e responsável. Ninguém consegue mudar nem apagar.</p></div><button class="btn sm" id="ad_csv">Exportar CSV</button></div>
   <div class="busca"><input class="inp" id="ad_q" placeholder="Filtrar por ação, pessoa ou conta"></div><div class="lista" id="ad_l"></div>${s.docs.length===60?'<button class="btn" id="ad_mais" style="width:100%;margin-top:10px">Carregar mais</button>':''}`;
  const pinta=()=>{const t=$('ad_q').value.trim().toLowerCase();const l=AUDL.filter(a=>!t||[a.acao,a.porEmail,a.alvoEmail,a.alvo,a.detalhe].join(' ').toLowerCase().includes(t));
    $('ad_l').innerHTML=l.length?l.map(a=>`<div class="li" style="cursor:default;align-items:flex-start"><span class="tx" style="white-space:normal"><b style="white-space:normal">${esc(a.acao)}</b><span style="white-space:normal">${dth(a.em)} · ${esc(a.porEmail)} (${esc(PAPEIS[a.papel]||a.papel||'')})${a.alvoEmail?' · alvo: '+esc(a.alvoEmail):a.alvo?' · '+esc(a.alvo):''}</span>${a.detalhe?`<span style="white-space:normal">${esc(a.detalhe)}</span>`:''}</span></div>`).join(''):'<div class="vazio">Nada registrado.</div>'};
  $('ad_q').oninput=pinta;pinta();if($('ad_mais'))$('ad_mais').onclick=()=>auditoria(true);
  $('ad_csv').onclick=()=>baixarCSV('vetcamp-auditoria',['quando','acao','por','papel','alvo','detalhe'],AUDL.map(a=>[dth(a.em),a.acao,a.porEmail,a.papel,a.alvoEmail||a.alvo,a.detalhe]))}

// ---------- sessão: bloqueia o painel depois de um tempo parado ----------
let tSess=null;
function sessao(){const min=Math.max(5,+S.cfg.bloqueioMin||30);const reinicia=()=>{clearTimeout(tSess);tSess=setTimeout(bloquear,min*60e3)};
  if(!sessao.lig){sessao.lig=1;['pointerdown','keydown','scroll'].forEach(ev=>addEventListener(ev,()=>{if(!$('bloq'))reinicia()},{passive:true}))}reinicia()}
function bloquear(){if($('bloq'))return;fecharFolha();const w=document.createElement('div');w.className='bloqueio';w.id='bloq';
  w.innerHTML=`<div class="card" style="max-width:420px"><h1>Painel bloqueado</h1><p>Por segurança, o painel foi bloqueado depois de um tempo sem uso.</p><button class="btn pri" id="bl_ok">Continuar</button></div>`;
  document.body.appendChild(w);app.style.visibility='hidden';
  $('bl_ok').onclick=async()=>{try{await auth.currentUser.getIdToken(true);const s=await db.doc('admins/'+auth.currentUser.uid).get();if(!s.exists||s.data().ativo===false){location.reload();return}}catch(e){location.reload();return}
    w.remove();app.style.visibility='';sessao()}}

/* ===== Central de controle ===== */
/* VetCamp · Central de controle: Visitas e funil, Operação, Saúde do negócio e Uso da plataforma.
   Usa os mesmos componentes do painel (admin.js). Tudo vem de dados reais:
   - visitas: contadores gravados pelo servidor (função vetcampEvento) em analytics/<dia> e online/<aba>;
   - operação: verificações reais feitas pelo robô (admin/saude, monitor, incidentes) e erros do app (erros);
   - saúde e uso: métricas calculadas pelo robô (admin/metricas) e pelo servidor da IA (iaDia).
   Quando um dado não existe, a tela diz isso; nada é estimado sem aviso. */
Object.assign(IC, {
  visitas: '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  operacao: '<path d="M3 12h4l3-8 4 16 3-8h4"/>',
  saude: '<path d="M12 21s-7.5-4.6-9.3-9.3C1.4 8.2 3.6 4.5 7.2 4.5c2 0 3.4 1.1 4.8 2.8 1.4-1.7 2.8-2.8 4.8-2.8 3.6 0 5.8 3.7 4.5 7.2C19.5 16.4 12 21 12 21z"/>',
  uso: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>'
});
const PAG_N = { inicio: 'Página inicial', planos: 'Planos', cadastro: 'Cadastro', login: 'Login', app: 'Dentro do app', pagamento: 'Pagamento', privacidade: 'Privacidade', portal: 'Link do proprietário' };
const FONTE_N = { google: 'Google', instagram: 'Instagram', facebook: 'Facebook', whatsapp: 'WhatsApp', buscadores: 'Outros buscadores', links: 'Links de outros sites', direto: 'Acesso direto', campanha: 'Campanhas (UTM)' };
const DISP_N = { celular: 'Celular', computador: 'Computador', tablet: 'Tablet' };
const ETAPA_N = [['visita', 'Visitaram o site'], ['planos', 'Viram os planos'], ['cadClique', 'Clicaram em cadastrar'], ['cadInicio', 'Começaram o cadastro'], ['cadFim', 'Concluíram o cadastro'], ['assinInicio', 'Iniciaram a assinatura'], ['assinFim', 'Assinaram (pagamento ou teste)']];
const pct = (a, b) => b ? Math.round(a / b * 1000) / 10 : null;
const fmtPct = v => v == null ? '—' : v.toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + '%';
const dur = ms => { if (!ms) return '—'; const s = Math.round(ms / 1000); return s < 60 ? s + ' s' : Math.floor(s / 60) + ' min ' + String(s % 60).padStart(2, '0') + ' s'; };
const vari = (a, b) => b ? ((a - b) / b * 100) : null;
const docD = async p => { try { const s = await db.doc(p).get(); return s.exists ? s.data() : null; } catch (e) { return null; } };
async function analyticsDias(a, b) {
  const FP = firebase.firestore.FieldPath.documentId();
  return q(db.collection('analytics').where(FP, '>=', isoDia(a)).where(FP, '<=', isoDia(b)).limit(400));
}
// soma um campo (com pontos: "funil.cadFim") em vários dias
const somaA = (l, campo) => l.reduce((t, d) => t + (+campo.split('.').reduce((o, k) => o && o[k], d) || 0), 0);
// junta mapas de contagem (fonte, disp, pag...) de vários dias
function juntar(l, campo) { const r = {}; for (const d of l) for (const [k, v] of Object.entries(d[campo] || {})) { if (typeof v === 'number') r[k] = (r[k] || 0) + v; else if (v && typeof v === 'object') { r[k] = r[k] || {}; for (const [k2, v2] of Object.entries(v)) r[k][k2] = (r[k][k2] || 0) + (+v2 || 0); } } return r; }
const serieA = (bs, l, campo) => bs.map(x => l.filter(d => d.id >= x.de && d.id <= x.ate).reduce((t, d) => t + (+campo.split('.').reduce((o, k) => o && o[k], d) || 0), 0));
const linhaLista = (t, d, dir) => `<div class="li sem"><span class="tx"><b>${t}</b><span class="meta">${d || ''}</span></span>${dir ? `<span class="dir">${dir}</span>` : ''}</div>`;

// ======================================================================
// VISITAS E FUNIL
// ======================================================================
let VIS_T = null;
addEventListener('hashchange', () => { if (!/^#\/visitas/.test(location.hash)) { clearInterval(VIS_T); VIS_T = null; } });
async function visitas() {
  clearInterval(VIS_T);
  const pr = periodo(), ant = { a: pr.a - (pr.b - pr.a) - 1, b: pr.a - 1 };
  app.innerHTML = `<div class="cab"><div><h1>Visitas e funil</h1><p class="sub" id="vs_ini">Carregando…</p></div><button class="btn sm" id="vs_csv">Exportar CSV</button></div>
    <div class="card vsag"><div class="vsn"><b id="vs_on">—</b><span>pessoas no site agora</span></div><div id="vs_onl"></div>
     <p class="meta">Atualiza sozinho a cada 20 segundos. Conta as abas com atividade nos últimos 3 minutos. Visitantes anônimos não têm nome, e-mail nem IP guardados.</p></div>
    ${chipsPeriodo('vp')}<div id="vcorpo"><div class="card"><span class="esq"></span><span class="esq"></span></div></div>`;
  ligarPeriodo('vp', visitas);
  const agora = async () => {
    if (!$('vs_on')) { clearInterval(VIS_T); return; }
    let l = [];
    try { l = await q(db.collection('online').where('em', '>=', Date.now() - 3 * 60e3).limit(500)); } catch (e) { $('vs_onl').innerHTML = semDados('Sem permissão para ver os visitantes agora.'); return; }
    if (!$('vs_on')) return;
    const log = l.filter(x => x.logado).length;
    $('vs_on').textContent = l.length;
    const porPag = {}; l.forEach(x => { const k = PAG_N[x.p] || x.p; porPag[k] = (porPag[k] || 0) + 1; });
    $('vs_onl').innerHTML = l.length ? `<p class="meta"><b>${l.length - log}</b> visitante(s) anônimo(s) · <b>${log}</b> usuário(s) logado(s)</p>${barrasH(Object.entries(porPag).sort((a, b) => b[1] - a[1]))}
      <details class="vsdet"><summary>Ver cada acesso</summary><div class="lista">${l.sort((a, b) => b.em - a.em).slice(0, 40).map(x => linhaLista(esc(PAG_N[x.p] || x.p), esc((DISP_N[x.disp] || x.disp || '') + ' · ' + (FONTE_N[x.fonte] || x.fonte || '') + ' · ' + (x.logado ? 'usuário logado' : 'visitante')), 'há ' + Math.max(0, Math.round((Date.now() - x.em) / 1000)) + ' s')).join('')}</div></details>`
      : '<p class="meta">Ninguém no site neste momento.</p>';
  };
  agora(); VIS_T = setInterval(agora, 20000);
  const [ini, L1, L0] = await Promise.all([docD('admin/analytics'), analyticsDias(pr.a, pr.b).catch(() => null), analyticsDias(ant.a, ant.b).catch(() => [])]);
  if (!$('vcorpo')) return;
  $('vs_ini').textContent = ini && ini.inicio ? 'Coleta própria desde ' + dth(ini.inicio) + '. Antes dessa data não existem dados de visitas (nada é estimado).' : 'A coleta ainda não começou: os números aparecem a partir da primeira visita ao site publicado.';
  if (!L1) { $('vcorpo').innerHTML = '<div class="aviso ruim">Sem permissão para ver as visitas.</div>'; return; }
  const s = c => somaA(L1, c), s0 = c => somaA(L0, c), bs = baldes(pr.a, pr.b);
  const pag = juntar(L1, 'pag'), tempo = juntar(L1, 'tempo'), saida = juntar(L1, 'saida');
  const fun = ETAPA_N.map(([k, t]) => [k, t, s('funil.' + k)]);
  let pior = null; for (let i = 1; i < fun.length; i++) { const a = fun[i - 1][2], b = fun[i][2]; if (a > 0) { const p = (a - b) / a; if (!pior || p > pior.p) pior = { p, de: fun[i - 1][1], para: fun[i][1] }; } }
  const pags = Object.entries(pag).map(([k, v]) => { const t = tempo[k] || {}; return { k, n: v, tm: t.n ? t.ms / t.n : 0, sai: saida[k] || 0 }; }).sort((a, b) => b.n - a.n);
  const maisTempo = pags.filter(p => p.tm && p.n >= 3).sort((a, b) => b.tm - a.tm)[0], maisSai = pags.filter(p => p.n >= 3).sort((a, b) => b.sai / b.n - a.sai / a.n)[0];
  const horas = Array.from({ length: 24 }, (_, h) => String(h).padStart(2, '0')), hj = juntar(L1, 'hora');
  const novosCad = serieDias(bs, 'novos');
  $('vcorpo').innerHTML = `${!L1.length ? '<div class="aviso info">Nenhuma visita registrada neste período.</div>' : ''}
   <div class="sec-t">Tráfego · ${esc(pr.rot)}</div>
   <div class="kpis">${kpi(s('visitas'), 'Visitas (sessões)', { var: vari(s('visitas'), s0('visitas')) })}${kpi(s('unicos'), 'Visitantes únicos', { var: vari(s('unicos'), s0('unicos')) })}${kpi(s('pv'), 'Páginas vistas', { var: vari(s('pv'), s0('pv')) })}${kpi(s('visitas') ? (s('pv') / s('visitas')).toFixed(1) : '—', 'Páginas por visita')}
    ${kpi(s('novos'), 'Visitantes novos')}${kpi(s('recorrentes'), 'Visitantes que voltaram')}${kpi(s('pag.planos') + s('funil.planos'), 'Visualizações dos planos')}${kpi(s('pag.pagamento'), 'Viram a página de pagamento')}</div>
   <div class="card"><h2>Evolução do tráfego</h2>${grafico(bs, [{ nome: 'Visitas', v: serieA(bs, L1, 'visitas') }, { nome: 'Visitantes únicos', v: serieA(bs, L1, 'unicos'), cls: 'bar2' }, { nome: 'Páginas vistas', v: serieA(bs, L1, 'pv'), tipo: 'linha' }], { titulo: 'Tráfego' })}</div>
   <div class="card"><h2>Cadastros e conversões</h2>${grafico(bs, [{ nome: 'Cadastros concluídos (site)', v: serieA(bs, L1, 'funil.cadFim') }, { nome: 'Assinaturas (site)', v: serieA(bs, L1, 'funil.assinFim'), cls: 'bar2' }, { nome: 'Contas novas (todas)', v: novosCad, tipo: 'linha' }], { titulo: 'Conversões' })}
    <p class="meta">"Contas novas" vem do cadastro real de contas (inclui quem se cadastrou antes da medição começar ou com bloqueador de medição).</p></div>
   <div class="sec-t">Funil de conversão</div>
   <div class="card"><div class="funil">${fun.map(([k, t, n], i) => { const p0 = pct(n, fun[0][2]), pa = i ? pct(n, fun[i - 1][2]) : null;
      return `<div class="fe"><div class="fet"><b>${esc(t)}</b><span>${n.toLocaleString('pt-BR')} pessoa(s)${i ? ' · ' + fmtPct(pa) + ' da etapa anterior' : ''}</span></div><div class="feb"><i style="width:${Math.max(n ? 2 : 0, p0 || 0)}%"></i></div></div>`; }).join('')}</div>
    ${pior && pior.p > 0 ? `<p class="aviso ${pior.p > .7 ? 'ruim' : ''}">Maior perda: de "${esc(pior.de)}" para "${esc(pior.para)}" (${fmtPct(pior.p * 100)} não seguiram).</p>` : ''}
    <p class="meta">Cada pessoa conta uma vez por etapa por dia. As duas últimas etapas acontecem dentro do app (contratação pela página de planos).</p></div>
   <div class="sec-t">De onde vêm e como acessam</div>
   <div class="grid g2"><div class="card"><h2>Origem das visitas</h2>${barrasH(Object.entries(juntar(L1, 'fonte')).map(([k, v]) => [FONTE_N[k] || k, v]).sort((a, b) => b[1] - a[1]))}<p class="meta">Pelo site de onde a pessoa veio ou pelo parâmetro utm_source do link. Links do WhatsApp e do Instagram nem sempre informam a origem e podem aparecer como acesso direto.</p></div>
    <div class="card"><h2>Dispositivos</h2>${barrasH(Object.entries(juntar(L1, 'disp')).map(([k, v]) => [DISP_N[k] || k, v]).sort((a, b) => b[1] - a[1]))}</div></div>
   <div class="grid g2"><div class="card"><h2>Navegadores</h2>${barrasH(Object.entries(juntar(L1, 'nav')).map(([k, v]) => [k.replace(/_/g, ' '), v]).sort((a, b) => b[1] - a[1]))}</div>
    <div class="card"><h2>Sistemas</h2>${barrasH(Object.entries(juntar(L1, 'so')).sort((a, b) => b[1] - a[1]))}</div></div>
   <div class="card"><h2>Páginas</h2>${pags.length ? `<div class="lista">${pags.map(p => linhaLista(esc(PAG_N[p.k] || p.k), 'Tempo médio ' + dur(p.tm) + ' · saíram por aqui ' + fmtPct(pct(p.sai, p.n)), '<b>' + p.n.toLocaleString('pt-BR') + '</b> vistas')).join('')}</div>
     ${maisTempo ? `<p class="meta">Mais tempo de permanência: <b>${esc(PAG_N[maisTempo.k] || maisTempo.k)}</b> (${dur(maisTempo.tm)}).</p>` : ''}${maisSai ? `<p class="meta">Maior abandono: <b>${esc(PAG_N[maisSai.k] || maisSai.k)}</b> (${fmtPct(pct(maisSai.sai, maisSai.n))} das visitas terminaram aqui).</p>` : ''}` : semDados('Sem páginas vistas no período.')}</div>
   <div class="card"><h2>Horários de acesso</h2>${grafico(horas.map(h => ({ rot: h + 'h' })), [{ nome: 'Páginas vistas', v: horas.map(h => hj[h] || 0) }], { titulo: 'Horários' })}<p class="meta">Horário de Brasília.</p></div>
   <div class="card"><h2>Como a medição funciona</h2><p class="meta">Medição própria do VetCamp, sem Google Analytics: o navegador envia só a página, a etapa do funil, o tipo de aparelho e a origem. Não guarda IP, nome, e-mail nem o que a pessoa digita. Localização não é coletada (exigiria guardar o IP ou um serviço de geolocalização). Robôs de busca são ignorados.</p></div>`;
  $('vs_csv').onclick = () => baixarCSV('vetcamp-visitas', ['dia', 'visitas', 'unicos', 'paginas_vistas', 'novos', 'recorrentes', ...ETAPA_N.map(e => 'funil_' + e[0])],
    L1.sort((a, b) => a.id.localeCompare(b.id)).map(d => [d.id, d.visitas || 0, d.unicos || 0, d.pv || 0, d.novos || 0, d.recorrentes || 0, ...ETAPA_N.map(e => (d.funil || {})[e[0]] || 0)]));
}

// ======================================================================
// OPERAÇÃO: disponibilidade, incidentes, erros e integrações
// ======================================================================
const GRAV = { critica: ['Crítica', 't-warn'], alta: ['Alta', 't-warn'], media: ['Média', 't-al'], baixa: ['Baixa', 't-info'] };
async function operacao() {
  app.innerHTML = `<div class="cab"><div><h1>Operação</h1><p class="sub">Disponibilidade, incidentes, erros e integrações</p></div></div><div id="ocorpo"><div class="card"><span class="esq"></span><span class="esq"></span></div></div>`;
  const [sd, robo, inc, erros, mon, iaS, com, an] = await Promise.all([docD('admin/saude'), docD('admin/robo'),
    q(db.collection('incidentes').orderBy('em', 'desc').limit(80)).catch(() => []), q(db.collection('erros').orderBy('ultimo', 'desc').limit(40)).catch(() => []),
    q(db.collection('monitor').orderBy('em', 'desc').limit(24 * 30)).catch(() => []), docD('admin/iaStatus'), docD('publico/comercial'), docD('admin/analytics')]);
  if (!$('ocorpo')) return;
  const ab = inc.filter(i => i.status === 'aberto'), checks = (sd && sd.checks) || [];
  const disp = {}; for (const m of mon) for (const c of m.checks || []) { disp[c.chave] = disp[c.chave] || { ok: 0, n: 0, ms: 0 }; disp[c.chave].n++; if (c.ok) { disp[c.chave].ok++; disp[c.chave].ms += c.ms || 0; } }
  const site = [...mon].reverse().map(m => (m.checks || []).find(c => c.chave === 'site')).filter(Boolean);
  const velho = sd && Date.now() - sd.em > 3 * 3600e3;
  const ed = pode('config');
  $('ocorpo').innerHTML = `${!sd ? '<div class="aviso info">O robô ainda não fez a primeira verificação. Ela acontece na próxima execução da ação "Administração do VetCamp" (de hora em hora).</div>' : velho ? `<div class="aviso">Última verificação ${desde(sd.em)} (${dth(sd.em)}). O robô roda pelo GitHub Actions e pode atrasar.</div>` : ''}
   ${ab.length ? `<div class="aviso ruim">${ab.length} incidente(s) em aberto.</div>` : sd ? '<div class="aviso ok">Tudo funcionando na última verificação.</div>' : ''}
   <div class="sec-t">Disponibilidade${sd ? ' · verificado ' + dth(sd.em) : ''}</div>
   <div class="kpis">${checks.map(c => c.ausente ? kpi('Não publicado', `${esc(c.nome)}<br><small>Função ainda não publicada no servidor (precisa de uma chave cadastrada no GitHub e do plano Blaze).</small>`) : kpi(c.ok ? 'No ar' : 'Falha', `${esc(c.nome)}<br><small>${c.ok ? (c.ms + ' ms') : esc(c.erro || 'código ' + c.status)}${disp[c.chave] ? ' · ' + fmtPct(pct(disp[c.chave].ok, disp[c.chave].n)) + ' no ar (30 dias)' : ''}</small>`, { cls: c.ok ? 'ok' : 'ruim' })).join('') || semDados('Sem verificações ainda.')}</div>
   ${site.length > 1 ? `<div class="card"><h2>Tempo de resposta do site</h2>${grafico(site.map((c, i) => ({ rot: i % 6 ? '' : String(i) })), [{ nome: 'Milissegundos', v: site.map(c => c.ok ? c.ms : 0), tipo: 'linha' }], { titulo: 'Tempo de resposta' })}<p class="meta">Últimas ${site.length} verificações (uma por execução do robô).</p></div>` : ''}
   <div class="sec-t">Incidentes</div>
   <div class="card">${ed ? '<div class="btns"><button class="btn sm" id="op_novo">Registrar incidente</button></div>' : ''}
    ${inc.length ? `<div class="lista">${inc.map(i => { const [gt, gc] = GRAV[i.gravidade] || [i.gravidade, ''];
      return `<div class="li sem"><span class="tx"><b>${esc(i.area || i.tipo)}</b> <span class="tag ${gc}">${gt}</span> ${i.status === 'aberto' ? '<span class="tag t-warn">Aberto</span>' : '<span class="tag t-ok">Resolvido</span>'}<span class="meta" style="display:block">${esc(i.descricao || '')}</span>
       <span class="meta" style="display:block">${dth(i.em)}${i.origem === 'robo' ? ' · detectado automaticamente' : ' · registrado ' + esc(i.porEmail || '')}${i.resolvidoEm ? ' · resolvido ' + dth(i.resolvidoEm) : ''}${i.nota ? ' · ' + esc(i.nota) : ''}</span></span>
       ${ed && i.status === 'aberto' ? `<span class="dir"><button class="btn sm" data-resolver="${esc(i.id)}">Resolver</button></span>` : ''}</div>`; }).join('')}</div>` : '<p class="meta">Nenhum incidente registrado.</p>'}</div>
   <div class="sec-t">Erros do aplicativo (navegador dos usuários)</div>
   <div class="card">${erros.length ? `<div class="lista">${erros.map(e => linhaLista(esc(e.msg), esc((PAG_N[e.pag] || e.pag || '') + ' · último ' + dth(e.ultimo)), '<b>' + (e.n || 0) + '</b>×')).join('')}</div>` : '<p class="meta">Nenhum erro registrado.' + (an && an.inicio ? '' : ' A coleta começa junto com a medição de visitas.') + '</p>'}
    <p class="meta">Mensagens sem links e sem e-mails. Repetidas são agrupadas.</p></div>
   <div class="sec-t">Integrações</div>
   <div class="card"><dl class="dl">
    <dt>Pagamentos (Asaas)</dt><dd>${com && com.gateway === 'asaas' ? '<span class="tag t-ok">Contratação online ligada</span>' : '<span class="tag t-al">Contratação online desligada</span>'} ${(checks.find(c => c.chave === 'webhook') || {}).ok ? '<span class="meta">webhook respondendo</span>' : ''}</dd>
    <dt>Estagiário IA</dt><dd>${iaS && iaS.temChave ? '<span class="tag t-ok">Chave configurada</span>' : '<span class="tag t-al">Ainda sem uso registrado</span>'}${iaS && iaS.ultimoUso ? ' <span class="meta">último uso ' + dth(iaS.ultimoUso) + '</span>' : ''}${iaS && iaS.ultimoErro ? '<br><span class="meta">Último erro: ' + esc(iaS.ultimoErro) + ' · ' + dth(iaS.emErro) + '</span>' : ''}${sd ? '<br><span class="meta">Falhas nas últimas 24 h: ' + (sd.iaFalhas24h || 0) + '</span>' : ''}</dd>
    <dt>Medição de visitas</dt><dd>${an && an.inicio ? '<span class="tag t-ok">Coletando desde ' + dt(an.inicio) + '</span>' : '<span class="tag t-al">Aguardando a primeira visita</span>'}</dd>
    <dt>E-mail de boas-vindas (Brevo)</dt><dd><span class="meta">Sem verificação automática: o resultado de cada envio fica no registro da função no Firebase.</span></dd>
    <dt>Robô da administração</dt><dd>${robo ? (robo.ok ? '<span class="tag t-ok">OK</span>' : '<span class="tag t-warn">Com problema</span> <span class="meta">' + esc(robo.erro || '') + '</span>') + ' <span class="meta">última execução ' + dth(robo.ultimaExec) + '</span>' : '<span class="tag t-al">Ainda não rodou</span>'}</dd></dl>
    <p class="meta">Chaves e senhas ficam só nos segredos do GitHub e no servidor. O painel nunca as recebe nem mostra.</p></div>`;
  ligarContas($('ocorpo'));
  if ($('op_novo')) $('op_novo').onclick = () => folha('Registrar incidente', `<div class="fgrid"><div class="fld"><label for="in_a">Área afetada</label><input id="in_a" maxlength="60" placeholder="Ex.: Pagamentos"></div>
    <div class="fld"><label for="in_g">Gravidade</label><select id="in_g"><option value="baixa">Baixa</option><option value="media" selected>Média</option><option value="alta">Alta</option><option value="critica">Crítica</option></select></div></div>
    <div class="fld"><label for="in_d">O que aconteceu</label><textarea id="in_d" maxlength="1000" rows="4"></textarea></div><div class="btns"><button class="btn pri" id="in_ok">Registrar</button></div>`, () => {
    $('in_ok').onclick = () => uma($('in_ok'), async () => {
      const area = $('in_a').value.trim(), d = $('in_d').value.trim(); if (!area || !d) { toast('Preencha a área e a descrição', true); return; }
      const reg = { tipo: 'manual', area, gravidade: $('in_g').value, descricao: d, status: 'aberto', em: Date.now(), por: U.uid, porEmail: U.email || '', origem: 'manual' };
      await db.collection('incidentes').add(reg); await audit('incidente registrado', '', '', area + ': ' + d.slice(0, 200), null, reg.gravidade);
      toast('Incidente registrado'); fecharFolha(); operacao(); });
  });
  $('ocorpo').querySelectorAll('[data-resolver]').forEach(b => b.onclick = () => {
    const i = inc.find(x => x.id === b.dataset.resolver);
    folha('Resolver incidente', `<p>${esc(i.area)}: ${esc(i.descricao)}</p><div class="fld"><label for="rs_n">O que foi feito</label><textarea id="rs_n" maxlength="1000" rows="3"></textarea></div><div class="btns"><button class="btn pri" id="rs_ok">Marcar como resolvido</button></div>`, () => {
      $('rs_ok').onclick = () => uma($('rs_ok'), async () => {
        await db.doc('incidentes/' + i.id).update({ status: 'resolvido', resolvidoEm: Date.now(), nota: $('rs_n').value.trim().slice(0, 1000), porRes: U.uid });
        await audit('incidente resolvido', '', '', i.area, 'aberto', 'resolvido'); toast('Incidente resolvido'); fecharFolha(); operacao(); });
    });
  });
}

// ======================================================================
// SAÚDE DO NEGÓCIO
// ======================================================================
async function saude() {
  const m = S.met, pr = periodo(), ant = { a: pr.a - (pr.b - pr.a) - 1, b: pr.a - 1 };
  app.innerHTML = `<div class="cab"><div><h1>Saúde do negócio</h1><p class="sub">${m ? 'Métricas da base atualizadas ' + desde(m.atualizado) + '.' : 'As métricas ainda não foram calculadas pelo robô.'}</p></div></div>${chipsPeriodo('sp')}<div id="scorpo"><div class="card"><span class="esq"></span></div></div>`;
  ligarPeriodo('sp', saude);
  if (!m) { $('scorpo').innerHTML = '<div class="aviso info">A saúde do negócio usa as métricas calculadas pelo robô (ação "Administração do VetCamp" no GitHub, de hora em hora).</div>'; return; }
  const [A1, A0, ia1, ia0] = await Promise.all([analyticsDias(pr.a, pr.b).catch(() => []), analyticsDias(ant.a, ant.b).catch(() => []),
    q(db.collection('iaDia').where('dia', '>=', isoDia(pr.a)).where('dia', '<=', isoDia(pr.b)).limit(400)).catch(() => []), q(db.collection('iaDia').where('dia', '>=', isoDia(ant.a)).where('dia', '<=', isoDia(ant.b)).limit(400)).catch(() => [])]);
  if (!$('scorpo')) return;
  const sd = c => somaDias(c, pr.a, pr.b), sd0 = c => somaDias(c, ant.a, ant.b);
  const ultimo = (c, ate) => { const d = m.dias || {}; const k = Object.keys(d).filter(x => x <= isoDia(ate) && d[x][c] != null).sort().pop(); return k ? +d[k][c] : null; };
  const assinIni = ultimo('assinAtivas', pr.a - DIA), assinFim = m.assin.ativas || 0;
  const rec = sd('receita'), rec0 = sd0('receita'), desp = sd('despesas'), desp0 = sd0('despesas'), iaC = ia1.reduce((t, d) => t + (+d.custoBrl || 0), 0), iaC0 = ia0.reduce((t, d) => t + (+d.custoBrl || 0), 0);
  const canc = sd('cancel'), novasA = sd('novasAssin'), base = (assinIni != null ? assinIni : assinFim) + novasA;
  const vis = somaA(A1, 'funil.visita'), cad = somaA(A1, 'funil.cadFim'), vis0 = somaA(A0, 'funil.visita'), cad0 = somaA(A0, 'funil.cadFim');
  const testes = sd('testes'), conv = sd('conversoes'), ativos30 = m.usuarios.ativos30 || 0, total = m.usuarios.total || 0;
  const ativos7I = ultimo('ativos7', pr.a - DIA), ativos7 = m.usuarios.ativos7 || 0;
  // cada indicador: valor, comparação, situação (bom / atenção / problema / sem dados) e se é calculado ou estimativa
  const I = [];
  const add = (nome, valor, comp, sit, nota, tipo) => I.push({ nome, valor, comp, sit, nota, tipo: tipo || 'calculado' });
  const tend = (a, b, inv) => { if (b == null || (!a && !b)) return 'sem'; const v = vari(a, b); if (v == null) return a > 0 ? (inv ? 'atencao' : 'bom') : 'sem'; return (inv ? -v : v) >= 5 ? 'bom' : (inv ? -v : v) <= -15 ? 'problema' : 'atencao'; };
  const cmp = (a, b, f) => b == null ? 'sem base de comparação' : (f || (x => x))(b) + ' no período anterior' + (vari(a, b) != null ? ` (${vari(a, b) >= 0 ? '+' : ''}${vari(a, b).toFixed(0)}%)` : '');
  add('Crescimento de usuários', sd('novos') + ' contas novas', cmp(sd('novos'), sd0('novos')), tend(sd('novos'), sd0('novos')));
  add('Assinantes pagantes', assinFim + ' ativos', assinIni == null ? 'sem foto do início do período' : assinIni + ' no início do período', assinIni == null ? 'sem' : assinFim > assinIni ? 'bom' : assinFim === assinIni ? 'atencao' : 'problema');
  add('Faturamento recebido', R$(rec), cmp(rec, rec0, R$), tend(rec, rec0));
  add('Receita recorrente (MRR)', R$(m.fin.mrr || 0), 'ARR projetado ' + R$((m.fin.mrr || 0) * 12), (m.fin.mrr || 0) > 0 ? 'bom' : 'sem', 'ARR = MRR × 12', 'estimativa');
  add('Retenção (ativos nos últimos 30 dias)', fmtPct(pct(ativos30, total)), ativos30 + ' de ' + total + ' contas', !total ? 'sem' : ativos30 / total >= .5 ? 'bom' : ativos30 / total >= .3 ? 'atencao' : 'problema');
  add('Usuários ativos (7 dias)', ativos7, ativos7I == null ? 'sem foto do início do período' : ativos7I + ' no início do período', ativos7I == null ? 'sem' : ativos7 >= ativos7I ? 'bom' : ativos7 >= ativos7I * .85 ? 'atencao' : 'problema');
  add('Taxa de cancelamento', base ? fmtPct(pct(canc, base)) : '—', canc + ' cancelamento(s) no período', !base ? 'sem' : canc / base <= .03 ? 'bom' : canc / base <= .08 ? 'atencao' : 'problema');
  add('Conversão de visitantes em cadastro', vis ? fmtPct(pct(cad, vis)) : '—', vis0 ? fmtPct(pct(cad0, vis0)) + ' no período anterior' : 'sem base de comparação', !vis ? 'sem' : vis < 30 ? 'sem' : cad / vis >= .03 ? 'bom' : cad / vis >= .01 ? 'atencao' : 'problema', vis && vis < 30 ? 'Menos de 30 visitantes: amostra pequena demais para avaliar.' : '');
  add('Conversão de testes grátis', testes ? fmtPct(pct(conv, testes)) : '—', conv + ' de ' + testes + ' teste(s)', testes < 5 ? 'sem' : conv / testes >= .25 ? 'bom' : conv / testes >= .1 ? 'atencao' : 'problema', testes && testes < 5 ? 'Menos de 5 testes no período: amostra pequena.' : '');
  add('Inadimplência', R$(m.fin.inadimplencia || 0), (m.fin.atrasados || 0) + ' pagamento(s) atrasado(s)', !(m.fin.mrr || 0) && !(m.fin.inadimplencia || 0) ? 'sem' : (m.fin.inadimplencia || 0) <= (m.fin.mrr || 0) * .05 ? 'bom' : (m.fin.inadimplencia || 0) <= (m.fin.mrr || 0) * .15 ? 'atencao' : 'problema');
  add('Custo operacional (despesas pagas)', R$(desp), cmp(desp, desp0, R$), desp0 ? tend(desp, desp0, true) : 'sem', 'Lançadas em Financeiro › Receitas e despesas.');
  add('Custo da inteligência artificial', R$(iaC), cmp(iaC, iaC0, R$), iaC0 ? tend(iaC, iaC0, true) : 'sem', 'Calculado pelo servidor com os preços configurados em Estagiário IA.');
  add('Margem operacional', rec > 0 ? fmtPct(pct(rec - desp - iaC, rec)) : '—', rec > 0 ? R$(rec - desp - iaC) + ' (receita − despesas − IA)' : 'sem receita no período', rec <= 0 ? 'sem' : rec - desp - iaC > 0 ? 'bom' : 'problema', 'Sem impostos e taxas do gateway que não foram lançados.', 'estimativa');
  const grupos = { bom: ['Indo bem', 'ok'], atencao: ['Pontos de atenção', ''], problema: ['Precisa de intervenção', 'ruim'], sem: ['Sem dados suficientes', 'info'] };
  const SIT = { bom: ['Bom', 't-ok'], atencao: ['Atenção', 't-al'], problema: ['Problema', 't-warn'], sem: ['Sem dados', ''] };
  $('scorpo').innerHTML = `<div class="grid g3">${['bom', 'atencao', 'problema'].map(k => `<div class="card"><h2>${grupos[k][0]}</h2>${I.filter(x => x.sit === k).map(x => `<p class="saude-it ${k}">${esc(x.nome)}: <b>${esc(String(x.valor))}</b></p>`).join('') || '<p class="meta">Nenhum.</p>'}</div>`).join('')}</div>
   <div class="card"><h2>Indicadores · ${esc(pr.rot)}</h2><div class="lista">${I.map(x => { const [t, c] = SIT[x.sit]; return `<div class="li sem"><span class="tx"><b>${esc(x.nome)}</b> <span class="tag ${c}">${t}</span>${x.tipo === 'estimativa' ? ' <span class="tag">Estimativa</span>' : ''}<span class="meta" style="display:block">${esc(x.comp)}${x.nota ? ' · ' + esc(x.nota) : ''}</span></span><span class="dir"><b>${esc(String(x.valor))}</b></span></div>`; }).join('')}</div>
    <p class="meta">"Sem dados" aparece quando não há base suficiente para julgar; nenhum diagnóstico é dado sem números. Critérios: crescimento ≥ 5% é bom e queda de 15% ou mais é problema; cancelamento até 3% é bom e acima de 8% é problema; inadimplência até 5% do MRR é boa e acima de 15% é problema.</p></div>`;
}

// ======================================================================
// USO DA PLATAFORMA (contagens agregadas: nenhum conteúdo clínico)
// ======================================================================
const MOD_N = { consultas: 'Consultas', meds: 'Medicação', vacinas: 'Vacinas e vermífugos', exames: 'Exames', agenda: 'Agenda', financeiro: 'Financeiro do animal', docs: 'Documentos', repro: 'Reprodução', casco: 'Casco', odonto: 'Odontologia', evolucao: 'Internação e evolução', orcamentos: 'Orçamentos', estoque: 'Estoque', despesas: 'Despesas' };
async function uso() {
  const m = S.met;
  app.innerHTML = `<div class="cab"><div><h1>Uso da plataforma</h1><p class="sub">${m ? 'Contagens agregadas por conta, atualizadas ' + desde(m.atualizado) + '. Nenhum conteúdo de prontuário aparece aqui.' : 'Aguardando o robô calcular as métricas.'}</p></div>${m ? '<button class="btn sm" id="us_csv">Exportar CSV</button>' : ''}</div><div id="ucorpo"></div>`;
  if (!m) return;
  const mods = Object.entries(m.mods || {}).map(([k, v]) => ({ k, n: MOD_N[k] || k, contas: v.contas || 0, reg: v.registros || 0 })).sort((a, b) => b.reg - a.reg);
  const total = m.usuarios.total || 0, comUso = m.usoContas || 0;
  const pl = m.modsPlano || {}, top = m.topUso || [];
  const cs = top.length ? await contasDe(top.map(t => t.id)) : [];
  if (!$('ucorpo')) return;
  const menos = [...mods].filter(x => x.contas > 0).sort((a, b) => a.contas - b.contas).slice(0, 4);
  $('ucorpo').innerHTML = `<div class="kpis">${kpi(total, 'Contas')}${kpi(comUso, 'Contas com algum registro')}${kpi(mods.reduce((t, x) => t + x.reg, 0).toLocaleString('pt-BR'), 'Registros no total')}${kpi(m.usuarios.ativos7 ?? '—', 'Ativas nos últimos 7 dias')}</div>
   ${mods.length ? `<div class="grid g2"><div class="card"><h2>Funcionalidades mais usadas</h2>${barrasH(mods.map(x => [x.n, x.reg]), v => v.toLocaleString('pt-BR') + ' reg.')}</div>
    <div class="card"><h2>Quantas contas usam cada uma</h2>${barrasH([...mods].sort((a, b) => b.contas - a.contas).map(x => [x.n, x.contas]), v => v + ' (' + fmtPct(pct(v, total)) + ')')}</div></div>
    <div class="card"><h2>Menos usadas</h2>${menos.length ? `<p class="meta">Podem precisar de melhoria ou de divulgação dentro do app:</p>${menos.map(x => `<p>${esc(x.n)}: <b>${x.contas}</b> conta(s) · ${x.reg} registro(s)</p>`).join('')}` : semDados()}
     ${mods.filter(x => !x.contas).length ? `<p class="meta">Nenhuma conta usou ainda: ${mods.filter(x => !x.contas).map(x => esc(x.n)).join(', ')}.</p>` : ''}</div>` : '<div class="aviso info">Os contadores de uso aparecem quando as contas abrem a versão atual do app (cada conta envia só os totais por módulo).</div>'}
   ${Object.keys(pl).length ? `<div class="card"><h2>Uso por plano</h2><div class="lista">${Object.entries(pl).sort((a, b) => b[1].registros - a[1].registros).map(([k, v]) => linhaLista(esc(k === 'sem' ? 'Sem plano' : nomePlano(k)), v.contas + ' conta(s) · ' + (v.contas ? Math.round(v.registros / v.contas) : 0) + ' registros por conta', '<b>' + v.registros.toLocaleString('pt-BR') + '</b> reg.')).join('')}</div></div>` : ''}
   ${top.length ? `<div class="card"><h2>Contas mais ativas</h2><div class="lista">${top.map((t, i) => liConta(cs[i] || { id: t.id, email: t.email }, `<b>${t.total.toLocaleString('pt-BR')}</b><span class="meta" style="display:block">registros</span>`)).join('')}</div></div>` : ''}
   <div class="card"><h2>Estagiário IA</h2><p class="meta">Consumo, custos, falhas e uso por plano ficam em <button class="btn sm" data-ir="ia">Estagiário IA</button></p></div>
   <p class="meta">Horário de uso por funcionalidade não é medido (o app só envia totais). Os horários de acesso ao site estão em Visitas e funil.</p>`;
  ligarContas($('ucorpo'));
  if ($('us_csv')) $('us_csv').onclick = () => baixarCSV('vetcamp-uso', ['funcionalidade', 'contas', 'registros'], mods.map(x => [x.n, x.contas, x.reg]));
}

// ======================================================================
// PLATAFORMA: sugestões, Mercado VetCamp, Central de Conhecimento, publicidade e indicadores
// Tudo lido/gravado direto no Firestore; as regras do servidor conferem cada papel de novo.
// ======================================================================
const SG_CAT={funcionalidade:'Nova funcionalidade',melhoria:'Melhoria',ia:'Inteligência artificial',problema:'Problema / erro',experiencia:'Experiência de uso',outros:'Outros'};
const SG_ST={nova:['Nova',''],analise:['Em análise','t-at'],aprovada:['Aprovada','t-ok'],implementada:['Implementada','t-ok'],recusada:['Recusada','t-ruim']};
const MK_CAT={medicamentos:'Medicamentos veterinários',equipamentos:'Equipamentos veterinários',suplementos:'Suplementos para cavalos',casqueamento:'Materiais de casqueamento',manejo:'Produtos de manejo',campo:'Equipamentos de campo',cursos:'Cursos e especializações',servicos:'Serviços especializados'};
const MK_TIPO={afiliado:'Link de afiliado',parceiro:'Parceiro',patrocinado:'Patrocinado'};
const AR_CAT={'doencas-equinas':'Doenças equinas',vacinacao:'Guias de vacinação','calendario-sanitario':'Calendário sanitário',manejo:'Dicas de manejo',reproducao:'Reprodução equina',nutricao:'Nutrição',casqueamento:'Casqueamento','primeiros-cuidados':'Primeiros cuidados','medicina-preventiva':'Medicina preventiva',mercado:'Notícias do mercado veterinário'};
const CV_ST={pendente:['Pendente (aguardando o parceiro)','t-at'],confirmada:['Confirmada (a receber)','t-ok'],paga:['Paga (recebida)','t-ok'],cancelada:['Cancelada','t-ruim']};
const urlOkA=u=>!u||/^https:\/\/[^\s"'<>]+$/.test(u);
const opts=(o,sel)=>Object.entries(o).map(([k,v])=>`<option value="${k}"${k===sel?' selected':''}>${esc(Array.isArray(v)?v[0]:v)}</option>`).join('');
const novoId=()=>db.collection('x').doc().id;
const dtLocal=ms=>{if(!ms)return '';const d=new Date(ms);d.setMinutes(d.getMinutes()-d.getTimezoneOffset());return d.toISOString().slice(0,16)};
const deLocal=s=>s?new Date(s).getTime():0;
async function porDias(col,dias){const ini=isoDia(Date.now()-(dias-1)*DIA);
  try{return await q(db.collection(col).where(firebase.firestore.FieldPath.documentId(),'>=',ini).limit(400))}catch(e){return []}}

// ---------- SUGESTÕES ----------
let SGF={cat:'',st:'',ord:'recentes'};
async function sugestoes(){let l=[];try{l=await q(db.collection('sugestoes').orderBy('criado','desc').limit(500))}catch(e){app.innerHTML='<div class="card aviso ruim">Não foi possível ler as sugestões: '+esc(e.message||e)+'</div>';return}
  const filhos={};l.forEach(s=>{if(s.igualA)filhos[s.igualA]=(filhos[s.igualA]||0)+1});
  const peso=s=>1+(+s.pedidos||0)+(filhos[s.id]||0);
  let v=l.filter(s=>!s.igualA&&(!SGF.cat||s.categoria===SGF.cat)&&(!SGF.st||s.status===SGF.st));
  if(SGF.ord==='pedidas')v.sort((a,b)=>peso(b)-peso(a)||b.criado-a.criado);
  const cont=k=>l.filter(s=>(s.status||'nova')===k).length;
  app.innerHTML=`<div class="cab"><div><h1>Sugestões dos usuários</h1><p class="sub">Enviadas pelo app em "Ajude a melhorar o VetCamp". Junte as repetidas para ver o que é mais pedido. A resposta aparece para quem enviou.</p></div>${l.length?'<button class="btn" id="sg_csv">Baixar CSV</button>':''}</div>
   <div class="kpis">${kpi(l.length,'Total recebidas')}${kpi(cont('nova'),'Novas')}${kpi(cont('analise'),'Em análise')}${kpi(cont('aprovada'),'Aprovadas')}${kpi(cont('implementada'),'Implementadas')}</div>
   <div class="card"><div class="fgrid"><div class="fld"><label for="sg_c">Categoria</label><select id="sg_c"><option value="">Todas</option>${opts(SG_CAT,SGF.cat)}</select></div>
    <div class="fld"><label for="sg_s">Situação</label><select id="sg_s"><option value="">Todas</option>${opts(SG_ST,SGF.st)}</select></div>
    <div class="fld"><label for="sg_o">Ordem</label><select id="sg_o"><option value="recentes">Mais recentes</option><option value="pedidas"${SGF.ord==='pedidas'?' selected':''}>Mais solicitadas</option></select></div></div></div>
   <div class="lista">${v.length?v.map(s=>{const st=SG_ST[s.status||'nova']||SG_ST.nova,p=peso(s);
     return `<button class="li" data-sg="${esc(s.id)}"><span class="av">${p>1?p:'💡'}</span><span class="tx"><b>${esc(s.titulo)}</b><span>${esc(SG_CAT[s.categoria]||s.categoria)} · ${esc(s.nome||s.email||'usuário')} · ${dt(s.criado)}${p>1?' · pedida por '+p+' pessoas':''}</span></span><span class="dir"><span class="tag ${st[1]}">${st[0]}</span>${s.resposta?'<span class="meta" style="display:block">respondida</span>':''}</span></button>`}).join(''):'<div class="card vazio">Nenhuma sugestão com esses filtros.</div>'}</div>`;
  $('sg_c').onchange=e=>{SGF.cat=e.target.value;sugestoes()};$('sg_s').onchange=e=>{SGF.st=e.target.value;sugestoes()};$('sg_o').onchange=e=>{SGF.ord=e.target.value;sugestoes()};
  if($('sg_csv'))$('sg_csv').onclick=()=>baixarCSV('vetcamp-sugestoes',['data','categoria','titulo','descricao','situacao','pedidos','email','resposta'],l.map(s=>[dt(s.criado),SG_CAT[s.categoria]||s.categoria,s.titulo,s.descricao,(SG_ST[s.status]||SG_ST.nova)[0],peso(s),s.email||'',s.resposta||'']));
  app.querySelectorAll('[data-sg]').forEach(b=>b.onclick=()=>verSugestao(l.find(s=>s.id===b.dataset.sg),l,peso))}
function verSugestao(s,l,peso){const ed=pode('suporte.editar'),outras=l.filter(x=>x.id!==s.id&&!x.igualA&&x.categoria===s.categoria),junt=l.filter(x=>x.igualA===s.id);
  folha('Sugestão',`<p><span class="tag">${esc(SG_CAT[s.categoria]||s.categoria)}</span> <span class="meta">${dth(s.criado)} · ${esc(s.nome||'')} ${esc(s.email||'')}</span></p>
   <h3 style="margin:8px 0">${esc(s.titulo)}</h3><p style="white-space:pre-wrap">${esc(s.descricao)}</p>
   ${s.anexo&&/^data:image\/(jpeg|png|webp);base64,/.test(s.anexo)?`<img src="${s.anexo}" alt="Imagem anexada" style="max-width:100%;border-radius:10px;margin:8px 0">`:''}
   <p class="meta">Pedida por ${peso(s)} pessoa(s)${junt.length?' · '+junt.length+' sugestão(ões) iguais juntadas aqui':''}</p>
   ${ed?`<div class="fld"><label for="vs_st">Situação</label><select id="vs_st">${opts(SG_ST,s.status||'nova')}</select></div>
   <div class="fld"><label for="vs_r">Resposta para o usuário (aparece no app)</label><textarea id="vs_r" maxlength="2000">${esc(s.resposta||'')}</textarea></div>
   <button class="btn pri" id="vs_ok" style="width:100%">Salvar</button>
   ${outras.length?`<div class="fld" style="margin-top:14px"><label for="vs_ig">É igual a outra sugestão? Junte para somar os pedidos</label><select id="vs_ig"><option value="">Escolha a sugestão principal…</option>${outras.slice(0,200).map(x=>`<option value="${esc(x.id)}">${esc(x.titulo.slice(0,80))}</option>`).join('')}</select></div><button class="btn" id="vs_jn" style="width:100%">Juntar a esta</button>`:''}
   <button class="btn" id="vs_mais" style="width:100%;margin-top:8px">+1 pedido (alguém pediu isto por outro canal)</button>`:'<p class="meta">O seu papel só permite ver.</p>'}`,()=>{
    if(!ed)return;
    $('vs_ok').onclick=e=>uma(e.target,async()=>{const st=$('vs_st').value,r=$('vs_r').value.trim().slice(0,2000),d={status:st,atualizado:Date.now()};
      if(r!==(s.resposta||'')){d.resposta=r;d.respondidoEm=Date.now();d.respPor=U.uid}
      await db.doc('sugestoes/'+s.id).update(d);await audit('sugestão atualizada','sugestoes/'+s.id,s.email||'',(SG_ST[st]||[st])[0]+(d.resposta?' · respondida':''));toast('Sugestão salva');fecharFolha();sugestoes()});
    $('vs_mais').onclick=e=>uma(e.target,async()=>{await db.doc('sugestoes/'+s.id).update({pedidos:(+s.pedidos||0)+1,status:s.status||'nova',atualizado:Date.now()});toast('Pedido somado');fecharFolha();sugestoes()});
    if($('vs_jn'))$('vs_jn').onclick=e=>{const alvo=$('vs_ig').value;if(!alvo){toast('Escolha a sugestão principal',true);return}
      uma(e.target,async()=>{await db.doc('sugestoes/'+s.id).update({igualA:alvo,status:s.status||'nova',atualizado:Date.now()});await audit('sugestão juntada','sugestoes/'+s.id,'','igual a '+alvo);toast('Sugestões juntadas');fecharFolha();sugestoes()})}})}

// ---------- MERCADO VETCAMP ----------
let MKA='produtos';
async function mercadoAdm(){const ed=pode('conteudo'),vf=pode('fin.ver');
  const [prod,parc,conv,cd]=await Promise.all([q(db.collection('mercado').limit(500)).catch(()=>[]),q(db.collection('parceiros').limit(300)).catch(()=>[]),vf?q(db.collection('conversoes').orderBy('data','desc').limit(500)).catch(()=>[]):[],porDias('cliquesDia',30)]);
  prod.sort((a,b)=>(a.ordem||0)-(b.ordem||0)||String(a.nome).localeCompare(b.nome));
  const cl30={};cd.forEach(d=>Object.entries(d.produtos||{}).forEach(([k,n])=>cl30[k]=(cl30[k]||0)+(+n||0)));
  const tot30=Object.values(cl30).reduce((a,b)=>a+b,0),soma=st=>conv.filter(c=>c.status===st).reduce((a,c)=>a+(+c.comissao||0),0);
  const abas=[['produtos','Produtos ('+prod.length+')'],['parceiros','Parceiros ('+parc.length+')']].concat(vf?[['conversoes','Conversões e comissões']]:[]);
  let corpo='';
  if(MKA==='produtos')corpo=`${ed?'<div class="btns"><button class="btn pri" id="mk_novo">+ Novo produto</button></div>':''}<div class="lista">${prod.length?prod.map(p=>`<button class="li" data-mk="${esc(p.id)}"><span class="av">${p.imagem&&urlOkA(p.imagem)?`<img src="${esc(p.imagem)}" alt="" style="width:100%;height:100%;object-fit:cover;border-radius:inherit">`:'🛒'}</span><span class="tx"><b>${esc(p.nome)}</b><span>${esc(MK_CAT[p.categoria]||p.categoria)} · ${esc(MK_TIPO[p.tipo]||p.tipo)}${p.empresa?' · '+esc(p.empresa):''}</span></span><span class="dir">${p.ativo!==false?'<span class="tag t-ok">No ar</span>':'<span class="tag">Fora do ar</span>'}<span class="meta" style="display:block">${cl30[p.id]||0} cliques/30d · ${p.cliques||0} no total</span></span></button>`).join(''):'<div class="card vazio">Nenhum produto cadastrado. A vitrine do app só aparece com produtos ativos.</div>'}</div>`;
  else if(MKA==='parceiros')corpo=`${ed?'<div class="btns"><button class="btn pri" id="pa_novo">+ Novo parceiro</button></div>':''}<div class="lista">${parc.length?parc.map(p=>`<button class="li" data-pa="${esc(p.id)}"><span class="av">🤝</span><span class="tx"><b>${esc(p.nome)}</b><span>${p.tipo==='acordo'?'Acordo direto':'Programa de afiliados'}${p.programa?' · '+esc(p.programa):''}${p.comissao?' · comissão '+esc(p.comissao):''}</span></span><span class="dir">${p.ativo!==false?'<span class="tag t-ok">Ativo</span>':'<span class="tag">Inativo</span>'}<span class="meta" style="display:block">${prod.filter(x=>x.parceiro===p.id).length} produto(s)</span></span></button>`).join(''):'<div class="card vazio">Nenhum parceiro cadastrado.</div>'}</div>`;
  else corpo=`<div class="card aviso"><p>Só lance aqui vendas <b>informadas pelo parceiro</b> (relatório do programa de afiliados ou acordo). O VetCamp conta cliques, mas não sabe se houve compra: clique não é venda.</p></div>
   <div class="kpis">${kpi(R$(soma('paga')),'Comissões recebidas',{cls:'ok'})}${kpi(R$(soma('confirmada')),'Confirmadas, a receber')}${kpi(R$(soma('pendente')),'Pendentes (podem não se confirmar)')}${kpi(conv.filter(c=>c.status!=='cancelada').length,'Vendas informadas')}</div>
   ${pode('fin.editar')?'<div class="btns"><button class="btn pri" id="cv_novo">+ Lançar venda informada</button>'+(conv.length?'<button class="btn" id="cv_csv">Baixar CSV</button>':'')+'</div>':''}
   <div class="lista">${conv.length?conv.map(c=>{const p=prod.find(x=>x.id===c.produto),pa=parc.find(x=>x.id===c.parceiro),st=CV_ST[c.status]||CV_ST.pendente;return `<button class="li" data-cv="${esc(c.id)}"><span class="av">R$</span><span class="tx"><b>${R$(c.comissao)}</b><span>${dt(c.data)} · ${esc(p?p.nome:(c.produto||'—'))} · ${esc(pa?pa.nome:'')}</span></span><span class="dir"><span class="tag ${st[1]}">${st[0]}</span></span></button>`}).join(''):'<div class="card vazio">Nenhuma venda informada ainda.</div>'}</div>`;
  app.innerHTML=`<div class="cab"><div><h1>Mercado VetCamp</h1><p class="sub">Vitrine de produtos e serviços no app. Os links passam por /ir/p/… para contar cliques reais (robôs não contam). Comissão só entra quando o parceiro confirma.</p></div></div>
   <div class="kpis">${kpi(prod.filter(p=>p.ativo!==false).length,'Produtos no ar')}${kpi(tot30,'Cliques nos últimos 30 dias')}${kpi(parc.filter(p=>p.ativo!==false).length,'Parceiros ativos')}${vf?kpi(R$(soma('paga')),'Comissões recebidas'):''}</div>
   <div class="btns" role="tablist">${abas.map(([k,t])=>`<button class="btn${MKA===k?' pri':''}" data-mka="${k}" role="tab" aria-selected="${MKA===k}">${t}</button>`).join('')}</div>${corpo}`;
  app.querySelectorAll('[data-mka]').forEach(b=>b.onclick=()=>{MKA=b.dataset.mka;mercadoAdm()});
  if($('mk_novo'))$('mk_novo').onclick=()=>editarProduto(null,parc);
  app.querySelectorAll('[data-mk]').forEach(b=>b.onclick=()=>editarProduto(prod.find(x=>x.id===b.dataset.mk),parc,cl30));
  if($('pa_novo'))$('pa_novo').onclick=()=>editarParceiro(null);
  app.querySelectorAll('[data-pa]').forEach(b=>b.onclick=()=>editarParceiro(parc.find(x=>x.id===b.dataset.pa)));
  if($('cv_novo'))$('cv_novo').onclick=()=>editarConversao(null,prod,parc);
  app.querySelectorAll('[data-cv]').forEach(b=>b.onclick=()=>editarConversao(conv.find(x=>x.id===b.dataset.cv),prod,parc));
  if($('cv_csv'))$('cv_csv').onclick=()=>baixarCSV('vetcamp-comissoes',['data','produto','parceiro','valor da venda','comissao','situacao','referencia'],conv.map(c=>[dt(c.data),(prod.find(x=>x.id===c.produto)||{}).nome||c.produto||'',(parc.find(x=>x.id===c.parceiro)||{}).nome||'',c.valorVenda||0,c.comissao||0,(CV_ST[c.status]||CV_ST.pendente)[0],c.ref||'']))}
function editarProduto(p,parc,cl30){const novo=!p,ed=pode('conteudo');p=p||{tipo:'afiliado',categoria:'equipamentos',ativo:true,ordem:0};
  folha(novo?'Novo produto':p.nome,`${!novo?`<p class="meta">${p.cliques||0} cliques no total · ${(cl30||{})[p.id]||0} nos últimos 30 dias${p.ultimoClique?' · último em '+dth(p.ultimoClique):''}</p>`:''}
   <div class="fld"><label for="ep_n">Nome do produto ou serviço</label><input id="ep_n" maxlength="120" value="${esc(p.nome||'')}"></div>
   <div class="fgrid"><div class="fld"><label for="ep_c">Categoria</label><select id="ep_c">${opts(MK_CAT,p.categoria)}</select></div><div class="fld"><label for="ep_t">Tipo de link</label><select id="ep_t">${opts(MK_TIPO,p.tipo)}</select></div>
   <div class="fld"><label for="ep_e">Empresa</label><input id="ep_e" maxlength="120" value="${esc(p.empresa||'')}"></div><div class="fld"><label for="ep_pa">Parceiro</label><select id="ep_pa"><option value="">—</option>${parc.map(x=>`<option value="${esc(x.id)}"${x.id===p.parceiro?' selected':''}>${esc(x.nome)}</option>`).join('')}</select></div></div>
   <div class="fld"><label for="ep_d">Descrição</label><textarea id="ep_d" maxlength="1200">${esc(p.descricao||'')}</textarea></div>
   <div class="fld"><label for="ep_cm">Condição comercial (opcional, ex.: 10% para usuários VetCamp)</label><input id="ep_cm" maxlength="400" value="${esc(p.comercial||'')}"></div>
   <div class="fld"><label for="ep_l">Link de destino (https://, com o seu código de afiliado)</label><input id="ep_l" maxlength="2000" value="${esc(p.link||'')}"></div>
   <div class="fgrid"><div class="fld"><label for="ep_cp">Campanha (vira utm_campaign; opcional)</label><input id="ep_cp" maxlength="60" value="${esc(p.campanha||'')}"></div><div class="fld"><label for="ep_o">Ordem na vitrine</label><input id="ep_o" inputmode="numeric" value="${esc(p.ordem??0)}"></div></div>
   <div class="fld"><label for="ep_i">Imagem (https://, opcional)</label><input id="ep_i" maxlength="2000" value="${esc(p.imagem||'')}"></div>
   <label class="chk"><input type="checkbox" id="ep_dt"${p.destaque?' checked':''}> Destaque</label> <label class="chk"><input type="checkbox" id="ep_a"${p.ativo!==false?' checked':''}> No ar</label>
   ${ed?`<button class="btn pri" id="ep_ok" style="width:100%">Salvar produto</button>${!novo?'<button class="btn perigo" id="ep_del" style="width:100%;margin-top:8px">Apagar produto</button>':''}`:'<p class="meta">O seu papel só permite ver.</p>'}`,()=>{
    if(!ed)return;
    $('ep_ok').onclick=e=>uma(e.target,async()=>{const nome=$('ep_n').value.trim(),link=$('ep_l').value.trim(),img=$('ep_i').value.trim();
      if(nome.length<2){toast('Escreva o nome',true);return}if(!/^https:\/\/[^\s]+$/.test(link)){toast('O link precisa começar com https://',true);return}if(!urlOkA(img)){toast('A imagem precisa começar com https://',true);return}
      const id=novo?novoId():p.id,d={nome:nome.slice(0,120),categoria:$('ep_c').value,tipo:$('ep_t').value,empresa:$('ep_e').value.trim().slice(0,120),parceiro:$('ep_pa').value,descricao:$('ep_d').value.trim().slice(0,1200),comercial:$('ep_cm').value.trim().slice(0,400),link,campanha:$('ep_cp').value.trim().replace(/[^\w-]/g,'').slice(0,60),imagem:img,ordem:nIn($('ep_o').value),destaque:$('ep_dt').checked,ativo:$('ep_a').checked,criado:p.criado||Date.now(),atualizado:Date.now()};
      await db.doc('mercado/'+id).set(d,{merge:true});await audit(novo?'produto criado':'produto editado','mercado/'+id,'',d.nome);toast('Produto salvo');fecharFolha();mercadoAdm()});
    if($('ep_del'))$('ep_del').onclick=e=>{if(!confirma('Apagar o produto "'+p.nome+'"? Os cliques contados nos relatórios diários continuam.'))return;uma(e.target,async()=>{await db.doc('mercado/'+p.id).delete();await audit('produto apagado','mercado/'+p.id,'',p.nome);toast('Produto apagado');fecharFolha();mercadoAdm()})}})}
function editarParceiro(p){const novo=!p,ed=pode('conteudo');p=p||{tipo:'afiliado',ativo:true};
  folha(novo?'Novo parceiro':p.nome,`<div class="fld"><label for="pa_n">Nome</label><input id="pa_n" maxlength="120" value="${esc(p.nome||'')}"></div>
   <div class="fgrid"><div class="fld"><label for="pa_t">Tipo</label><select id="pa_t"><option value="afiliado">Programa de afiliados</option><option value="acordo"${p.tipo==='acordo'?' selected':''}>Acordo direto</option></select></div><div class="fld"><label for="pa_p">Programa / plataforma</label><input id="pa_p" maxlength="120" value="${esc(p.programa||'')}" placeholder="Ex.: Amazon Associados"></div>
   <div class="fld"><label for="pa_c">Comissão combinada</label><input id="pa_c" maxlength="60" value="${esc(p.comissao||'')}" placeholder="Ex.: 8% por venda"></div><div class="fld"><label for="pa_s">Site</label><input id="pa_s" maxlength="300" value="${esc(p.site||'')}"></div></div>
   <div class="fld"><label for="pa_ct">Contato</label><input id="pa_ct" maxlength="200" value="${esc(p.contato||'')}"></div><div class="fld"><label for="pa_no">Anotações internas</label><textarea id="pa_no" maxlength="2000">${esc(p.notas||'')}</textarea></div>
   <label class="chk"><input type="checkbox" id="pa_a"${p.ativo!==false?' checked':''}> Ativo</label>
   ${ed?`<button class="btn pri" id="pa_ok" style="width:100%">Salvar parceiro</button>${!novo?'<button class="btn perigo" id="pa_del" style="width:100%;margin-top:8px">Apagar parceiro</button>':''}`:''}`,()=>{
    if(!ed)return;
    $('pa_ok').onclick=e=>uma(e.target,async()=>{const n=$('pa_n').value.trim();if(n.length<2){toast('Escreva o nome',true);return}const id=novo?novoId():p.id;
      const d={nome:n.slice(0,120),tipo:$('pa_t').value,programa:$('pa_p').value.trim().slice(0,120),comissao:$('pa_c').value.trim().slice(0,60),site:$('pa_s').value.trim().slice(0,300),contato:$('pa_ct').value.trim().slice(0,200),notas:$('pa_no').value.slice(0,2000),ativo:$('pa_a').checked,criado:p.criado||Date.now(),atualizado:Date.now()};
      await db.doc('parceiros/'+id).set(d);await audit(novo?'parceiro criado':'parceiro editado','parceiros/'+id,'',d.nome);toast('Parceiro salvo');fecharFolha();mercadoAdm()});
    if($('pa_del'))$('pa_del').onclick=e=>{if(!confirma('Apagar o parceiro "'+p.nome+'"?'))return;uma(e.target,async()=>{await db.doc('parceiros/'+p.id).delete();await audit('parceiro apagado','parceiros/'+p.id,'',p.nome);toast('Parceiro apagado');fecharFolha();mercadoAdm()})}})}
function editarConversao(c,prod,parc){const novo=!c,ed=pode('fin.editar');c=c||{status:'pendente',data:Date.now()};
  folha(novo?'Lançar venda informada':'Venda informada',`<div class="fgrid"><div class="fld"><label for="cv_d">Data da venda</label><input type="date" id="cv_d" value="${isoDia(c.data||Date.now())}"></div>
   <div class="fld"><label for="cv_s">Situação</label><select id="cv_s">${opts(CV_ST,c.status)}</select></div>
   <div class="fld"><label for="cv_p">Produto</label><select id="cv_p"><option value="">—</option>${prod.map(x=>`<option value="${esc(x.id)}"${x.id===c.produto?' selected':''}>${esc(x.nome)}</option>`).join('')}</select></div>
   <div class="fld"><label for="cv_pa">Parceiro</label><select id="cv_pa"><option value="">—</option>${parc.map(x=>`<option value="${esc(x.id)}"${x.id===c.parceiro?' selected':''}>${esc(x.nome)}</option>`).join('')}</select></div>
   <div class="fld"><label for="cv_v">Valor da venda (R$)</label><input id="cv_v" inputmode="decimal" value="${esc(c.valorVenda??'')}"></div><div class="fld"><label for="cv_c">Comissão (R$)</label><input id="cv_c" inputmode="decimal" value="${esc(c.comissao??'')}"></div></div>
   <div class="fld"><label for="cv_r">Referência no relatório do parceiro</label><input id="cv_r" maxlength="120" value="${esc(c.ref||'')}"></div><div class="fld"><label for="cv_o">Observação</label><input id="cv_o" maxlength="500" value="${esc(c.obs||'')}"></div>
   ${ed?`<button class="btn pri" id="cv_ok" style="width:100%">Salvar</button>${!novo&&pode('conteudo')?'<button class="btn perigo" id="cv_del" style="width:100%;margin-top:8px">Apagar lançamento</button>':''}`:''}`,()=>{
    if(!ed)return;
    $('cv_ok').onclick=e=>uma(e.target,async()=>{const com=nIn($('cv_c').value);if(!(com>=0)){toast('Comissão inválida',true);return}if(!$('cv_d').value){toast('Informe a data',true);return}const id=novo?novoId():c.id;
      const d={data:deIso($('cv_d').value),status:$('cv_s').value,produto:$('cv_p').value,parceiro:$('cv_pa').value,valorVenda:nIn($('cv_v').value),comissao:com,ref:$('cv_r').value.trim().slice(0,120),obs:$('cv_o').value.trim().slice(0,500),criado:c.criado||Date.now(),por:c.por||U.uid};
      await db.doc('conversoes/'+id).set(d);await audit(novo?'venda informada lançada':'venda informada editada','conversoes/'+id,'',R$(com)+' · '+(CV_ST[d.status]||[d.status])[0]);toast('Lançamento salvo');fecharFolha();mercadoAdm()});
    if($('cv_del'))$('cv_del').onclick=e=>{if(!confirma('Apagar este lançamento?'))return;uma(e.target,async()=>{await db.doc('conversoes/'+c.id).delete();await audit('venda informada apagada','conversoes/'+c.id,'',R$(c.comissao));toast('Lançamento apagado');fecharFolha();mercadoAdm()})}})}

// ---------- CENTRAL DE CONHECIMENTO ----------
let ARF='';
const slugDe=t=>String(t||'').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'').slice(0,90).replace(/-+$/,'');
const arSit=a=>a.status==='rascunho'?['Rascunho','']:(a.publicadoEm||0)>Date.now()?['Agendado','t-at']:['Publicado','t-ok'];
async function conteudo(){let l=[];try{l=await q(db.collection('artigos').limit(500))}catch(e){app.innerHTML='<div class="card aviso ruim">Não foi possível ler os artigos: '+esc(e.message||e)+'</div>';return}
  l.sort((a,b)=>(b.atualizado||0)-(a.atualizado||0));const v=ARF?l.filter(a=>a.categoria===ARF):l,pub=l.filter(a=>a.status!=='rascunho'&&(a.publicadoEm||0)<=Date.now());
  app.innerHTML=`<div class="cab"><div><h1>Central de Conhecimento</h1><p class="sub">Artigos públicos em <a href="/conhecimento" target="_blank" rel="noopener">/conhecimento</a>, com endereço próprio, sitemap e dados para o Google. Conteúdo educativo: todo artigo mostra o aviso de que não substitui o veterinário.</p></div>${pode('conteudo')?'<button class="btn pri" id="ar_novo">+ Novo artigo</button>':''}</div>
   <div class="kpis">${kpi(pub.length,'Publicados')}${kpi(l.filter(a=>a.status!=='rascunho'&&(a.publicadoEm||0)>Date.now()).length,'Agendados')}${kpi(l.filter(a=>a.status==='rascunho').length,'Rascunhos')}${kpi(l.reduce((s,a)=>s+(+a.visitas||0),0).toLocaleString('pt-BR'),'Leituras no total')}</div>
   <div class="card"><div class="fld"><label for="ar_f">Categoria</label><select id="ar_f"><option value="">Todas</option>${opts(AR_CAT,ARF)}</select></div></div>
   <div class="lista">${v.length?v.map(a=>{const s=arSit(a);return `<button class="li" data-ar="${esc(a.id)}"><span class="av">📄</span><span class="tx"><b>${esc(a.titulo)}</b><span>${a.status!=='rascunho'&&(a.publicadoEm||0)>Date.now()?'sai em '+dth(a.publicadoEm)+' · ':''}${esc(AR_CAT[a.categoria]||a.categoria)} · /${esc(a.id)}</span></span><span class="dir"><span class="tag ${s[1]}">${s[0]}</span><span class="meta" style="display:block">${(+a.visitas||0).toLocaleString('pt-BR')} leituras</span></span></button>`}).join(''):'<div class="card vazio">Nenhum artigo ainda.</div>'}</div>`;
  $('ar_f').onchange=e=>{ARF=e.target.value;conteudo()};
  if($('ar_novo'))$('ar_novo').onclick=()=>editarArtigo(null);
  app.querySelectorAll('[data-ar]').forEach(b=>b.onclick=()=>editarArtigo(l.find(a=>a.id===b.dataset.ar)))}
function editarArtigo(a){const novo=!a,ed=pode('conteudo');a=a||{status:'rascunho',categoria:'doencas-equinas',autor:P.nome||''};
  folha(novo?'Novo artigo':'Editar artigo',`<div class="fld"><label for="ea_t">Título</label><input id="ea_t" maxlength="160" value="${esc(a.titulo||'')}"></div>
   <div class="fld"><label for="ea_sl">Endereço (só letras minúsculas, números e hífen)${novo?'':' — não muda depois de criado'}</label><input id="ea_sl" maxlength="90" value="${esc(a.id||'')}"${novo?'':' disabled'}></div>
   <div class="fgrid"><div class="fld"><label for="ea_c">Categoria</label><select id="ea_c">${opts(AR_CAT,a.categoria)}</select></div><div class="fld"><label for="ea_st">Situação</label><select id="ea_st"><option value="rascunho">Rascunho (não aparece)</option><option value="publicado"${a.status!=='rascunho'?' selected':''}>Publicar (na data abaixo)</option></select></div>
   <div class="fld"><label for="ea_dt">Data de publicação (no futuro = agendado)</label><input type="datetime-local" id="ea_dt" value="${dtLocal(a.publicadoEm||Date.now())}"></div><div class="fld"><label for="ea_seo">Título para o Google (até 70 letras; opcional)</label><input id="ea_seo" maxlength="70" value="${esc(a.seoTitulo||'')}"></div>
   <div class="fld"><label for="ea_au">Autor</label><input id="ea_au" maxlength="120" value="${esc(a.autor||'')}"></div><div class="fld"><label for="ea_rv">Revisão técnica (opcional, ex.: Dra. Fulana, CRMV-XX 0000)</label><input id="ea_rv" maxlength="160" value="${esc(a.revisor||'')}"></div></div>
   <div class="fld"><label for="ea_r">Resumo (aparece no Google e na lista; até 320 letras)</label><textarea id="ea_r" maxlength="320">${esc(a.resumo||'')}</textarea></div>
   <div class="fgrid"><div class="fld"><label for="ea_cp">Imagem de capa (https://, opcional)</label><input id="ea_cp" maxlength="2000" value="${esc(a.capa||'')}"></div><div class="fld"><label for="ea_ca">Descrição da imagem (acessibilidade)</label><input id="ea_ca" maxlength="200" value="${esc(a.capaAlt||'')}"></div></div>
   <div class="fld"><label for="ea_tx">Texto do artigo</label><textarea id="ea_tx" maxlength="200000" style="min-height:300px;font-family:ui-monospace,monospace">${esc(a.conteudo||'')}</textarea>
    <p class="meta">Formatação: <code>## Seção</code>, <code>### Subseção</code>, <code>**negrito**</code>, <code>*itálico*</code>, <code>- item</code>, <code>1. item</code>, <code>&gt; destaque</code>, <code>[texto](https://…)</code>, <code>![descrição](https://…imagem)</code>. As seções viram o sumário.</p></div>
   <div class="fld"><label for="ea_rf">Referências (uma por linha)</label><textarea id="ea_rf" maxlength="10000">${esc(a.referencias||'')}</textarea></div>
   ${ed?`<button class="btn pri" id="ea_ok" style="width:100%">Salvar</button>${!novo&&a.status!=='rascunho'?`<a class="btn" style="width:100%;margin-top:8px;text-align:center" href="/conhecimento/${esc(a.categoria)}/${esc(a.id)}" target="_blank" rel="noopener">Abrir a página publicada</a>`:''}${!novo?'<button class="btn perigo" id="ea_del" style="width:100%;margin-top:8px">Apagar artigo</button>':''}`:'<p class="meta">O seu papel só permite ver.</p>'}`,()=>{
    if(!ed)return;
    if(novo)$('ea_t').oninput=()=>{if(!$('ea_sl').dataset.mexeu)$('ea_sl').value=slugDe($('ea_t').value)};
    if(novo)$('ea_sl').oninput=()=>{$('ea_sl').dataset.mexeu=1};
    $('ea_ok').onclick=e=>uma(e.target,async()=>{const t=$('ea_t').value.trim(),slug=novo?slugDe($('ea_sl').value):a.id,capa=$('ea_cp').value.trim(),st=$('ea_st').value,quando=deLocal($('ea_dt').value)||Date.now();
      if(t.length<5){toast('Título muito curto',true);return}if(!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug)){toast('Endereço inválido',true);return}if(!urlOkA(capa)){toast('A capa precisa começar com https://',true);return}
      if(st!=='rascunho'&&$('ea_tx').value.trim().length<200){toast('O texto está muito curto para publicar (mínimo 200 letras)',true);return}
      if(novo){let ex=false;try{ex=(await db.doc('artigos/'+slug).get()).exists}catch(x){}if(ex){toast('Já existe um artigo com esse endereço',true);return}}
      const d={titulo:t.slice(0,160),categoria:$('ea_c').value,status:st==='rascunho'?'rascunho':(quando>Date.now()?'agendado':'publicado'),publicadoEm:quando,seoTitulo:$('ea_seo').value.trim().slice(0,70),autor:$('ea_au').value.trim().slice(0,120),revisor:$('ea_rv').value.trim().slice(0,160),
        resumo:$('ea_r').value.trim().slice(0,320),capa,capaAlt:$('ea_ca').value.trim().slice(0,200),conteudo:$('ea_tx').value.slice(0,200000),referencias:$('ea_rf').value.slice(0,10000),criado:a.criado||Date.now(),atualizado:Date.now(),por:U.uid};
      if(d.status!=='rascunho'&&!confirma(d.status==='agendado'?'Agendar este artigo para '+dth(quando)+'? Ele fica público nessa hora.':'Publicar este artigo agora? Ele fica aberto para qualquer pessoa e para o Google.'))return;
      await db.doc('artigos/'+slug).set(d,{merge:true});await audit(novo?'artigo criado':'artigo editado','artigos/'+slug,'',d.status+' · '+d.titulo.slice(0,120));toast(d.status==='rascunho'?'Rascunho salvo':d.status==='agendado'?'Artigo agendado':'Artigo publicado (pode levar até 15 min para aparecer)');fecharFolha();conteudo()});
    if($('ea_del'))$('ea_del').onclick=e=>{if(!confirma('Apagar o artigo "'+a.titulo+'"? O endereço deixa de funcionar.','apagar'))return;uma(e.target,async()=>{await db.doc('artigos/'+a.id).delete();await audit('artigo apagado','artigos/'+a.id,'',a.titulo);toast('Artigo apagado');fecharFolha();conteudo()})}})}

// ---------- PUBLICIDADE ----------
const POS={'conhecimento-meio':'Central: no meio do artigo e nas listas','conhecimento-lateral':'Central: fim do artigo'};
async function publicidade(){const ed=pode('conteudo');let mon={},camp=[];
  try{const s=await db.doc('publico/monetizacao').get();mon=s.exists?s.data():{}}catch(e){}
  try{camp=await q(db.collection('campanhas').limit(200))}catch(e){}
  const pi={ativo:false,mensagens:5,horas:24,maxDia:2,intervaloMin:30,tetoDiario:300,minSegundos:15,adUnitPath:'',...(mon.passeIA||{})},ad={ativo:false,client:'',slotMeio:'',slotLateral:'',...(mon.adsense||{})};
  const agora=Date.now(),vig=c=>c.ativo!==false&&(!c.inicio||c.inicio<=agora)&&(!c.fim||c.fim>=agora);
  app.innerHTML=`<div class="cab"><div><h1>Publicidade</h1><p class="sub">Campanhas diretas (vendidas por você) têm prioridade sobre o Google AdSense nos espaços da Central. Nada de anúncio aparece dentro do prontuário.</p></div></div>
   <h2>Campanhas diretas</h2>${ed?'<div class="btns"><button class="btn pri" id="ca_novo">+ Nova campanha</button></div>':''}
   <div class="lista">${camp.length?camp.map(c=>`<button class="li" data-ca="${esc(c.id)}"><span class="av">📣</span><span class="tx"><b>${esc(c.nome)}</b><span>${[c.anunciante?esc(c.anunciante):'',c.inicio||c.fim?(c.inicio?dt(c.inicio):'já')+' a '+(c.fim?dt(c.fim):'sem fim'):'sem data de fim'].filter(Boolean).join(' · ')} · ${(c.posicoes||[]).map(p=>esc((POS[p]||p).split(':')[1]||p)).join(', ')||'sem espaço'}</span></span><span class="dir">${vig(c)?'<span class="tag t-ok">No ar</span>':'<span class="tag">Fora do ar</span>'}<span class="meta" style="display:block">${c.cliques||0} cliques${c.valor?' · '+R$(c.valor):''}</span></span></button>`).join(''):'<div class="card vazio">Nenhuma campanha direta.</div>'}</div>
   <h2 style="margin-top:22px">Google AdSense na Central</h2>
   <div class="card"><p class="meta">Só funciona depois que o Google aprovar o site no AdSense. Quem visita vê primeiro um aviso de cookies (LGPD); sem permissão, os anúncios não são personalizados. A receita do AdSense é vista no painel do próprio Google.</p>
    <label class="chk"><input type="checkbox" id="ad_a"${ad.ativo?' checked':''}${ed?'':' disabled'}> Ligar AdSense</label>
    <div class="fgrid"><div class="fld"><label for="ad_c">ID do editor (ca-pub-…)</label><input id="ad_c" maxlength="40" value="${esc(ad.client)}"${ed?'':' disabled'}></div><div class="fld"><label for="ad_m">Bloco do meio (número)</label><input id="ad_m" inputmode="numeric" maxlength="20" value="${esc(ad.slotMeio)}"${ed?'':' disabled'}></div><div class="fld"><label for="ad_l">Bloco do fim (número)</label><input id="ad_l" inputmode="numeric" maxlength="20" value="${esc(ad.slotLateral)}"${ed?'':' disabled'}></div></div></div>
   <h2 style="margin-top:22px">Estagiário IA liberado por anúncio</h2>
   <div class="card"><p class="meta">Quem está sem mensagens de IA assiste a um anúncio premiado do Google Ad Manager e ganha algumas mensagens de texto. <b>Limite técnico:</b> no navegador o Google não envia confirmação ao servidor; o VetCamp confere tempo mínimo, código de uso único, limite por dia, intervalo e um teto diário geral. Ligue só depois que o bloco premiado for aprovado no Ad Manager.</p>
    <label class="chk"><input type="checkbox" id="pi_a"${pi.ativo?' checked':''}${ed?'':' disabled'}> Ligar o passe por anúncio</label>
    <div class="fgrid"><div class="fld"><label for="pi_u">Bloco premiado (caminho do Ad Manager, ex.: /1234567/vetcamp_premiado)</label><input id="pi_u" maxlength="200" value="${esc(pi.adUnitPath)}"${ed?'':' disabled'}></div>
     <div class="fld"><label for="pi_m">Mensagens por anúncio</label><input id="pi_m" inputmode="numeric" value="${esc(pi.mensagens)}"${ed?'':' disabled'}></div><div class="fld"><label for="pi_h">Validade (horas)</label><input id="pi_h" inputmode="numeric" value="${esc(pi.horas)}"${ed?'':' disabled'}></div>
     <div class="fld"><label for="pi_d">Anúncios por pessoa por dia</label><input id="pi_d" inputmode="numeric" value="${esc(pi.maxDia)}"${ed?'':' disabled'}></div><div class="fld"><label for="pi_i">Intervalo mínimo (minutos)</label><input id="pi_i" inputmode="numeric" value="${esc(pi.intervaloMin)}"${ed?'':' disabled'}></div>
     <div class="fld"><label for="pi_s">Tempo mínimo do anúncio (segundos)</label><input id="pi_s" inputmode="numeric" value="${esc(pi.minSegundos)}"${ed?'':' disabled'}></div><div class="fld"><label for="pi_t">Teto diário geral (passes/dia na plataforma)</label><input id="pi_t" inputmode="numeric" value="${esc(pi.tetoDiario)}"${ed?'':' disabled'}></div></div></div>
   ${ed?'<button class="btn pri" id="mo_ok" style="width:100%;margin-top:10px">Salvar AdSense e passe por anúncio</button>':''}`;
  if(!ed)return;
  $('ca_novo').onclick=()=>editarCampanha(null);app.querySelectorAll('[data-ca]').forEach(b=>b.onclick=()=>editarCampanha(camp.find(x=>x.id===b.dataset.ca)));
  $('mo_ok').onclick=e=>{const cl=$('ad_c').value.trim(),sm=$('ad_m').value.trim(),sl=$('ad_l').value.trim(),au=$('pi_u').value.trim();
    if($('ad_a').checked&&!/^ca-pub-\d{10,20}$/.test(cl)){toast('ID do editor inválido (ca-pub- seguido de números)',true);return}
    if((sm&&!/^\d{6,20}$/.test(sm))||(sl&&!/^\d{6,20}$/.test(sl))){toast('O bloco do AdSense é só números',true);return}
    if($('pi_a').checked&&!/^\/\d+\/[\w.\-/]+$/.test(au)){toast('Informe o caminho do bloco premiado do Ad Manager',true);return}
    const lim=(id,a,b)=>Math.min(b,Math.max(a,Math.round(nIn($(id).value))));
    const d={adsense:{ativo:$('ad_a').checked,client:cl,slotMeio:sm,slotLateral:sl},passeIA:{ativo:$('pi_a').checked,adUnitPath:au,mensagens:lim('pi_m',1,50),horas:lim('pi_h',1,168),maxDia:lim('pi_d',1,10),intervaloMin:lim('pi_i',0,1440),minSegundos:lim('pi_s',5,120),tetoDiario:lim('pi_t',1,100000)},atualizado:Date.now()};
    if((d.adsense.ativo&&!ad.ativo)||(d.passeIA.ativo&&!pi.ativo)){if(!confirma('Ligar anúncios agora? Confirme que o Google já aprovou a conta/bloco.'))return}
    uma(e.target,async()=>{await db.doc('publico/monetizacao').set(d);await audit('monetização alterada','publico/monetizacao','','AdSense '+(d.adsense.ativo?'ligado':'desligado')+' · passe IA '+(d.passeIA.ativo?'ligado':'desligado'),{adsense:ad,passeIA:pi},{adsense:d.adsense,passeIA:d.passeIA});toast('Configuração salva');publicidade()})}}
function editarCampanha(c){const novo=!c;c=c||{ativo:true,posicoes:['conhecimento-meio']};
  folha(novo?'Nova campanha':c.nome,`${!novo?`<p class="meta">${c.cliques||0} cliques${c.ultimoClique?' · último em '+dth(c.ultimoClique):''}</p>`:''}
   <div class="fgrid"><div class="fld"><label for="ec_n">Nome interno</label><input id="ec_n" maxlength="120" value="${esc(c.nome||'')}"></div><div class="fld"><label for="ec_an">Anunciante (aparece como "Patrocinado · …")</label><input id="ec_an" maxlength="120" value="${esc(c.anunciante||'')}"></div>
   <div class="fld"><label for="ec_i">Início</label><input type="date" id="ec_i" value="${c.inicio?isoDia(c.inicio):''}"></div><div class="fld"><label for="ec_f">Fim</label><input type="date" id="ec_f" value="${c.fim?isoDia(c.fim):''}"></div>
   <div class="fld"><label for="ec_v">Valor contratado (R$, para os indicadores)</label><input id="ec_v" inputmode="decimal" value="${esc(c.valor??'')}"></div></div>
   <div class="fld"><label for="ec_tx">Texto (até 300 letras)</label><input id="ec_tx" maxlength="300" value="${esc(c.texto||'')}"></div>
   <div class="fld"><label for="ec_l">Link de destino (https://)</label><input id="ec_l" maxlength="2000" value="${esc(c.link||'')}"></div><div class="fld"><label for="ec_im">Imagem (https://, opcional)</label><input id="ec_im" maxlength="2000" value="${esc(c.imagem||'')}"></div>
   <div class="fld"><label>Onde aparece</label>${Object.entries(POS).map(([k,t])=>`<label class="chk"><input type="checkbox" data-pos="${k}"${(c.posicoes||[]).includes(k)?' checked':''}> ${esc(t)}</label>`).join('')}</div>
   <label class="chk"><input type="checkbox" id="ec_a"${c.ativo!==false?' checked':''}> Ativa</label>
   <button class="btn pri" id="ec_ok" style="width:100%">Salvar campanha</button>${!novo?'<button class="btn perigo" id="ec_del" style="width:100%;margin-top:8px">Apagar campanha</button>':''}`,w=>{
    $('ec_ok').onclick=e=>uma(e.target,async()=>{const n=$('ec_n').value.trim(),l=$('ec_l').value.trim(),im=$('ec_im').value.trim();if(n.length<2){toast('Escreva o nome',true);return}
      if(!/^https:\/\/[^\s]+$/.test(l)){toast('O link precisa começar com https://',true);return}if(!urlOkA(im)){toast('A imagem precisa começar com https://',true);return}
      const id=novo?novoId():c.id,d={nome:n.slice(0,120),anunciante:$('ec_an').value.trim().slice(0,120),texto:$('ec_tx').value.trim().slice(0,300),link:l,imagem:im,inicio:$('ec_i').value?deIso($('ec_i').value)-12*3600e3:0,fim:$('ec_f').value?deIso($('ec_f').value)+12*3600e3:0,valor:nIn($('ec_v').value),posicoes:[...w.querySelectorAll('[data-pos]:checked')].map(x=>x.dataset.pos),ativo:$('ec_a').checked,criado:c.criado||Date.now(),atualizado:Date.now()};
      await db.doc('campanhas/'+id).set(d,{merge:true});await audit(novo?'campanha criada':'campanha editada','campanhas/'+id,'',d.nome);toast('Campanha salva');fecharFolha();publicidade()});
    if($('ec_del'))$('ec_del').onclick=e=>{if(!confirma('Apagar a campanha "'+c.nome+'"?'))return;uma(e.target,async()=>{await db.doc('campanhas/'+c.id).delete();await audit('campanha apagada','campanhas/'+c.id,'',c.nome);toast('Campanha apagada');fecharFolha();publicidade()})}})}

// ---------- INDICADORES DA PLATAFORMA ----------
async function plataforma(){const vf=pode('fin.ver'),D=30;
  const [cd,kd,pd,sg,art,prod,parc,camp,conv]=await Promise.all([porDias('cliquesDia',D),porDias('conhecimentoDia',D),porDias('iaPasseDia',D),
    q(db.collection('sugestoes').orderBy('criado','desc').limit(500)).catch(()=>[]),q(db.collection('artigos').limit(500)).catch(()=>[]),q(db.collection('mercado').limit(500)).catch(()=>[]),
    q(db.collection('parceiros').limit(300)).catch(()=>[]),q(db.collection('campanhas').limit(200)).catch(()=>[]),vf?q(db.collection('conversoes').limit(1000)).catch(()=>[]):[]]);
  const sum=(l,f)=>l.reduce((a,x)=>a+(+f(x)||0),0),ini=Date.now()-D*DIA;
  const leit=sum(kd,d=>d.total),cliques=sum(cd,d=>d.total),cliP=sum(cd,d=>Object.values(d.produtos||{}).reduce((a,b)=>a+b,0)),cliC=sum(cd,d=>Object.values(d.campanhas||{}).reduce((a,b)=>a+b,0)),passes=sum(pd,d=>d.n);
  const topArt={};kd.forEach(d=>Object.entries(d.art||{}).forEach(([k,n])=>topArt[k]=(topArt[k]||0)+n));
  const topProd={};cd.forEach(d=>Object.entries(d.produtos||{}).forEach(([k,n])=>topProd[k]=(topProd[k]||0)+n));
  const rank=(o,nome)=>Object.entries(o).sort((a,b)=>b[1]-a[1]).slice(0,5).map(([k,n])=>`<li>${esc(nome(k))} — <b>${n.toLocaleString('pt-BR')}</b></li>`).join('')||'<li class="meta">Sem dados no período.</li>';
  const conv30=conv.filter(c=>(c.data||0)>=ini),som=(l,st)=>sum(l.filter(c=>c.status===st),c=>c.comissao);
  const campVig=camp.filter(c=>c.ativo!==false&&(c.inicio||0)<=Date.now()&&(!c.fim||c.fim>=Date.now()));
  app.innerHTML=`<div class="cab"><div><h1>Indicadores da plataforma</h1><p class="sub">Últimos ${D} dias. Contagens reais feitas pelo servidor (robôs não contam). Receita recebida fica separada de valores a receber ou estimados.</p></div></div>
   <h2>Audiência e engajamento</h2>
   <div class="kpis">${kpi(leit.toLocaleString('pt-BR'),'Leituras na Central')}${kpi(art.filter(a=>a.status!=='rascunho'&&(a.publicadoEm||0)<=Date.now()).length,'Artigos publicados')}${kpi(cliP.toLocaleString('pt-BR'),'Cliques em produtos do Mercado')}${kpi(cliC.toLocaleString('pt-BR'),'Cliques em campanhas')}${kpi(passes.toLocaleString('pt-BR'),'Passes de IA por anúncio')}${kpi(sg.filter(s=>(s.criado||0)>=ini).length,'Sugestões recebidas')}</div>
   <div class="fgrid"><div class="card"><h3>Artigos mais lidos</h3><ol>${rank(topArt,k=>(art.find(a=>a.id===k)||{}).titulo||k)}</ol></div>
    <div class="card"><h3>Produtos mais clicados</h3><ol>${rank(topProd,k=>(prod.find(p=>p.id===k)||{}).nome||k)}</ol></div></div>
   <h2 style="margin-top:22px">Parcerias e publicidade</h2>
   <div class="kpis">${kpi(parc.filter(p=>p.ativo!==false).length,'Parceiros ativos')}${kpi(prod.filter(p=>p.ativo!==false).length,'Produtos no ar')}${kpi(campVig.length,'Campanhas no ar')}${vf?kpi(R$(sum(campVig,c=>c.valor)),'Valor das campanhas no ar (contratado)'):''}</div>
   ${vf?`<h2 style="margin-top:22px">Comissões de afiliados</h2>
   <div class="kpis">${kpi(R$(som(conv,'paga')),'Recebidas (total)',{cls:'ok'})}${kpi(R$(som(conv30,'paga')),'Recebidas nos últimos 30 dias')}${kpi(R$(som(conv,'confirmada')),'Confirmadas, a receber')}${kpi(R$(som(conv,'pendente')),'Pendentes (estimativa, podem cair)')}</div>
   <p class="meta">Receita do Google AdSense não entra aqui: consulte o painel do AdSense. Cliques não são vendas; só lançamentos confirmados pelo parceiro contam como receita.</p>`:''}
   <div class="btns" style="margin-top:14px"><button class="btn" id="pl_csv">Baixar CSV diário</button></div>`;
  $('pl_csv').onclick=()=>{const dias=[...new Set([...cd,...kd,...pd].map(d=>d.id))].sort();
    baixarCSV('vetcamp-plataforma',['dia','leituras central','cliques total','cliques produtos','cliques campanhas','passes IA'],dias.map(k=>{const c=cd.find(x=>x.id===k)||{},o=kd.find(x=>x.id===k)||{},p=pd.find(x=>x.id===k)||{};
      return [k,o.total||0,c.total||0,Object.values(c.produtos||{}).reduce((a,b)=>a+b,0),Object.values(c.campanhas||{}).reduce((a,b)=>a+b,0),p.n||0]}))}}

})();
