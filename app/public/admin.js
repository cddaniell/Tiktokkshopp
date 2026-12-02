/* VetCamp · painel de administração (só para quem está em admins/<id> no banco).
   Mostra contas, planos, metas de crescimento, funil, financeiro e avisos.
   Não lê dados clínicos: só o resumo que cada conta grava em contas/<id>.
   As regras do Firestore conferem tudo no servidor: esconder botões aqui não é a proteção. */
(function(){
  'use strict';
  const CFG=window.SAMVET_FIREBASE||{},DEMO=String(CFG.projectId||'').startsWith('demo-');
  const $=id=>document.getElementById(id),app=$('app');
  const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const R$=v=>'R$ '+(+v||0).toLocaleString('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:2});
  const R0=v=>'R$ '+Math.round(+v||0).toLocaleString('pt-BR');
  const num=v=>{const n=parseFloat(String(v??'').replace(/\./g,'').replace(',','.'));return isFinite(n)?n:0};
  const numIn=v=>{const n=parseFloat(String(v??'').replace(',','.'));return isFinite(n)?n:0};
  const dt=ms=>ms?new Date(ms).toLocaleDateString('pt-BR'):'—';
  const diasDesde=ms=>ms?Math.floor((Date.now()-ms)/864e5):9999;
  const mesDe=ms=>{const d=new Date(ms);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')};
  const mesAtual=()=>mesDe(Date.now());
  const somaMes=(m,k)=>{const[a,b]=m.split('-').map(Number);const d=new Date(a,b-1+k,1);return mesDe(d.getTime())};
  const MESES=['jan','fev','mar','abr','mai','jun','jul','ago','set','out','nov','dez'];
  const nomeMes=m=>{const[a,b]=m.split('-').map(Number);return MESES[b-1]+'/'+String(a).slice(2)};
  const toast=t=>{const e=$('toast');e.textContent=t;e.classList.add('on');clearTimeout(toast._t);toast._t=setTimeout(()=>e.classList.remove('on'),2600)};
  const PLANOS={teste:'Teste grátis',pro:'Pro',clinica:'Clínica',cortesia:'Cortesia',cancelado:'Cancelado'};

  // metas do plano de crescimento (simulação: ~275 clientes com ticket médio de R$ 183 = R$ 50 mil por mês)
  const METAS_PADRAO=[[15,3000],[25,4500],[40,7000],[60,11000],[85,15500],[110,20000],[130,24000],[165,30000],[200,37000],[230,42000],[250,46000],[275,50000],[290,53000]];
  const CANAIS=[['instagram','Instagram orgânico (4–5 posts por semana: casos reais, antes e depois, atendimento a campo)'],
    ['anuncios','Anúncios no Instagram (começar com R$ 2–3 mil; subir para R$ 8 mil quando o custo por teste ficar abaixo de R$ 60)'],
    ['whatsapp','Grupos de WhatsApp de veterinários (ajudar de verdade e oferecer o teste quando o assunto surgir)'],
    ['associacoes','Associações de raça (ABQM, ABCCMM, ABCCC): desconto para associados em troca de divulgação'],
    ['eventos','Provas, leilões, exposições e congressos: demonstração ao vivo e cadastro na hora'],
    ['indicacao','Indicação: quem indica ganha 1 mês; o indicado ganha 30 dias de teste'],
    ['faculdades','Faculdades e residentes: plano estudante que vira Pro ao formar']];
  const ESTADOS=['Não começou','Testando','Rodando','Pausado'];

  if(!CFG.apiKey&&!DEMO){app.innerHTML='<div class="centro box"><h2>Configuração pendente</h2><p>Preencha o firebase-config.js.</p></div>';return}
  firebase.initializeApp(CFG);
  if(CFG.appCheckKey&&firebase.appCheck&&!DEMO){try{firebase.appCheck().activate(new firebase.appCheck.ReCaptchaV3Provider(CFG.appCheckKey),true)}catch(e){}}
  const auth=firebase.auth(),db=firebase.firestore();
  if(DEMO){auth.useEmulator('http://'+location.hostname+':9099',{disableWarnings:true});db.useEmulator(location.hostname,8080)}

  let U=null,S={aba:'geral',filtro:'todos',q:'',contas:[],planos:{},bloq:{},acoes:[],cfg:{},metas:{},funil:{},canais:{},custos:{},hist:{},aviso:null};

  auth.onAuthStateChanged(async u=>{
    U=u;
    if(!u){$('tabs').hidden=true;$('quem').textContent='';
      app.innerHTML=`<div class="centro box"><h2>Painel de administração</h2><p>Entre com a sua conta do VetCamp para continuar.</p><div class="btns" style="justify-content:center"><a class="btn pri" href="/">Entrar no VetCamp</a><button class="btn" id="recarregar">Já entrei, atualizar</button></div></div>`;
      $('recarregar').onclick=()=>location.reload();return}
    $('quem').textContent=u.email||'';
    let ehAdmin=false;try{ehAdmin=(await db.doc('admins/'+u.uid).get()).exists}catch(e){}
    if(!ehAdmin){$('tabs').hidden=true;
      app.innerHTML=`<div class="centro box"><h2>Acesso restrito</h2><p>Esta página é só da administração do VetCamp.</p>
      <p class="meta">Se você é o dono do VetCamp, libere esta conta de um destes jeitos:</p>
      <ol style="text-align:left"><li>GitHub › Settings › Secrets › Actions: crie o segredo <b>ADMIN_EMAIL</b> com o seu e-mail e rode a ação <b>Administração do VetCamp</b> em Actions.</li>
      <li>Ou no Console do Firebase › Firestore: crie a coleção <b>admins</b> com um documento cujo ID é o código abaixo.</li></ol>
      <p>Seu código: <code>${esc(u.uid)}</code></p><div class="btns" style="justify-content:center"><button class="btn" id="recarregar">Atualizar</button><a class="btn" href="/">Voltar ao app</a></div></div>`;
      $('recarregar').onclick=()=>location.reload();return}
    await carregar();montar();
  });

  async function carregar(){
    app.innerHTML='<p class="centro">Carregando dados…</p>';
    const pega=async(p)=>{try{return (await db.collection(p).get()).docs.map(d=>({id:d.id,...d.data()}))}catch(e){console.warn(p,e);return []}};
    const doc=async(p)=>{try{const s=await db.doc(p).get();return s.exists?s.data():null}catch(e){return null}};
    const [contas,planos,bloq,acoes,cfg,metas,funil,canais,custos,hist,aviso]=await Promise.all([pega('contas'),pega('planos'),pega('bloqueios'),pega('adminAcoes'),
      doc('admin/config'),doc('admin/metas'),doc('admin/funil'),doc('admin/canais'),doc('admin/custos'),doc('admin/historico'),doc('avisos/geral')]);
    S.contas=contas;S.planos=Object.fromEntries(planos.map(p=>[p.id,p]));S.bloq=Object.fromEntries(bloq.map(b=>[b.id,b]));S.acoes=acoes.sort((a,b)=>(b.criado||0)-(a.criado||0));
    S.cfg={precoPro:129,precoClinica:399,custoConta:10,imposto:6,inicio:mesAtual(),...(cfg||{})};
    S.metas=metas||{};S.funil=funil||{};S.canais=canais||{};S.custos={anuncios:0,eventos:0,associacoes:0,equipe:0,outros:0,...(custos||{})};S.hist=(hist&&hist.meses)||{};S.aviso=aviso;
    // contas que existem só em planos (ainda sem resumo) também entram na lista
    for(const id of Object.keys(S.planos))if(!S.contas.some(c=>c.id===id))S.contas.push({id});
    await fotoMes();
  }
  // guarda a foto do mês (contas, pagantes e receita) para os gráficos de evolução
  async function fotoMes(){const r=resumo(),m=mesAtual();const atual=S.hist[m]||{};
    if(atual.contas===r.contas&&atual.pagantes===r.pagantes&&Math.round(atual.mrr||0)===Math.round(r.mrr))return;
    S.hist[m]={contas:r.contas,pagantes:r.pagantes,mrr:Math.round(r.mrr),ativos30:r.ativos30,em:Date.now()};
    try{await db.doc('admin/historico').set({meses:S.hist},{merge:true})}catch(e){}}

  // ---------- cálculos ----------
  const ultimoAcesso=c=>Math.max(c.ultimo||0,c.authUltimo||0);
  const criadoEm=c=>c.criado||c.authCriado||0;
  function planoDe(id){const p=S.planos[id];if(!p)return null;return p}
  function pagante(id){const p=planoDe(id);if(!p||!['pro','clinica'].includes(p.plano))return false;if(p.ate&&p.ate<Date.now())return false;return true}
  function emTeste(id){const p=planoDe(id);return !!p&&p.plano==='teste'&&(!p.ate||p.ate>=Date.now())}
  function resumo(){
    const cs=S.contas,m=mesAtual();
    const pag=cs.filter(c=>pagante(c.id)),mrr=pag.reduce((t,c)=>t+num(planoDe(c.id).valor),0);
    const canc=Object.values(S.planos).filter(p=>p.plano==='cancelado'&&p.canceladoEm&&mesDe(p.canceladoEm)===m).length;
    return{contas:cs.length,novas30:cs.filter(c=>diasDesde(criadoEm(c))<=30).length,ativos7:cs.filter(c=>diasDesde(ultimoAcesso(c))<=7).length,
      ativos30:cs.filter(c=>diasDesde(ultimoAcesso(c))<=30).length,pagantes:pag.length,teste:cs.filter(c=>emTeste(c.id)).length,mrr,
      ticket:pag.length?mrr/pag.length:0,cancelados:canc,churn:(pag.length+canc)?canc/(pag.length+canc):0,
      pro:pag.filter(c=>planoDe(c.id).plano==='pro').length,clinica:pag.filter(c=>planoDe(c.id).plano==='clinica').length,
      suspensos:cs.filter(c=>S.bloq[c.id]).length,animais:cs.reduce((t,c)=>t+(c.nPac||0),0),consultas:cs.reduce((t,c)=>t+(c.nCons||0),0)}}
  function metaDoMes(m){const ini=S.cfg.inicio||mesAtual();const[a1,b1]=ini.split('-').map(Number),[a2,b2]=m.split('-').map(Number);const i=(a2-a1)*12+(b2-b1);
    if(i<0)return null;const ed=S.metas[m];const p=METAS_PADRAO[Math.min(i,METAS_PADRAO.length-1)];
    return{n:i+1,clientes:ed&&ed.clientes!=null?ed.clientes:p[0],mrr:ed&&ed.mrr!=null?ed.mrr:p[1]}}
  function custosMes(r){const c=S.custos;const infra=r.contas*num(S.cfg.custoConta)+400,imp=r.mrr*num(S.cfg.imposto)/100;
    const fixos=num(c.anuncios)+num(c.eventos)+num(c.associacoes)+num(c.equipe)+num(c.outros);return{infra,imp,fixos,total:infra+imp+fixos,lucro:r.mrr-infra-imp-fixos}}
  function alertas(r){const a=[],mt=metaDoMes(mesAtual());
    if(mt&&mt.n>=6&&r.pagantes<60)a.push('Mês '+mt.n+' do plano com menos de 60 pagantes: corrija antes de gastar mais com anúncio (descubra por que as pessoas não assinam ou saem).');
    if(r.churn>.05)a.push('Cancelamento acima de 5% neste mês ('+(r.churn*100).toFixed(1)+'%). Ligue para quem saiu e veja o motivo.');
    const f=S.funil[mesAtual()]||{};const gasto=num(f.gasto),ass=num(f.assinaturas);
    if(gasto&&ass&&gasto/ass>3*(r.ticket||183))a.push('Custo por cliente novo (R$ '+Math.round(gasto/ass)+') maior que 3 meses de assinatura. Ajuste os anúncios.');
    if(mt&&r.mrr<mt.mrr*.7)a.push('Receita do mês abaixo de 70% da meta ('+R0(r.mrr)+' de '+R0(mt.mrr)+').');
    return a}

  // ---------- tela ----------
  const ABAS=[['geral','Visão geral'],['usuarios','Usuários'],['crescimento','Plano de crescimento'],['financeiro','Financeiro'],['avisos','Avisos'],['config','Configurações']];
  function montar(){const t=$('tabs');t.hidden=false;
    t.innerHTML=ABAS.map(([k,l])=>`<button class="tab" role="tab" data-aba="${k}" aria-selected="${S.aba===k}">${l}</button>`).join('')+`<button class="tab" id="atualizar" title="Buscar os dados de novo">↻ Atualizar</button>`;
    t.onclick=async e=>{const b=e.target.closest('[data-aba]');if(b){S.aba=b.dataset.aba;montar();scrollTo(0,0);return}if(e.target.id==='atualizar'){await carregar();montar();toast('Dados atualizados')}};
    ({geral,usuarios,crescimento,financeiro,avisos,config})[S.aba]()}

  function kpi(v,l,cls){return `<div class="kpi ${cls||''}"><b>${v}</b><span>${l}</span></div>`}
  function barras(meses,val,meta,fmt){const mx=Math.max(1,...meses.map(m=>Math.max(val(m)||0,meta?meta(m)||0:0)));
    return `<div class="barra">${meses.map(m=>{const v=val(m)||0,mt=meta?meta(m):null;return `<div title="${esc(nomeMes(m))}: ${esc(fmt(v))}${mt!=null?' · meta '+esc(fmt(mt)):''}"><small>${v?esc(fmt(v)):''}</small><div style="display:flex;gap:2px;align-items:flex-end;width:100%;justify-content:center;height:120px">${mt!=null?`<i class="meta2" style="height:${Math.round(mt/mx*118)}px;width:40%"></i>`:''}<i style="height:${Math.max(2,Math.round(v/mx*118))}px;width:${mt!=null?'40%':'70%'}"></i></div></div>`}).join('')}</div><div class="legx">${meses.map(m=>`<span>${esc(nomeMes(m))}</span>`).join('')}</div>`}

  function geral(){const r=resumo(),m=mesAtual(),mt=metaDoMes(m),c=custosMes(r),al=alertas(r);
    const meses=Array.from({length:12},(_,i)=>somaMes(m,i-11));
    const novasPor=Object.fromEntries(meses.map(x=>[x,0]));for(const k of S.contas){const cm=mesDe(criadoEm(k)||0);if(cm in novasPor)novasPor[cm]++}
    app.innerHTML=`<h2>Visão geral</h2>
    ${al.map(a=>`<div class="alerta">${esc(a)}</div>`).join('')}
    <div class="kpis">${kpi(R0(r.mrr),'Receita por mês (assinaturas ativas)',mt&&r.mrr>=mt.mrr?'bom':'')}${kpi(r.pagantes,'Clientes pagantes')}${kpi(r.teste,'Em teste grátis')}
      ${kpi(r.contas,'Contas no total')}${kpi(r.novas30,'Contas novas (30 dias)')}${kpi(r.ativos7,'Usaram nos últimos 7 dias')}${kpi(r.ativos30,'Usaram nos últimos 30 dias')}
      ${kpi(R0(r.ticket),'Ticket médio')}${kpi((r.churn*100).toFixed(1)+'%','Cancelamento do mês',r.churn>.05?'ruim':r.churn<=.035?'bom':'')}${kpi(R0(c.lucro),'Lucro estimado do mês',c.lucro<0?'ruim':'bom')}
      ${kpi(r.suspensos,'Contas suspensas',r.suspensos?'ruim':'')}${kpi(r.animais.toLocaleString('pt-BR'),'Animais cadastrados (todas as contas)')}</div>
    ${mt?`<div class="box"><h3>Meta do mês ${mt.n} do plano (${esc(nomeMes(m))})</h3>
      <p style="margin:0 0 6px">Clientes: <b>${r.pagantes}</b> de ${mt.clientes} · Receita: <b>${R0(r.mrr)}</b> de ${R0(mt.mrr)} · Rumo aos <b>R$ 50 mil por mês</b>: ${Math.min(100,Math.round(r.mrr/500))}%</p>
      <div class="prog" title="Meta do mês"><i style="width:${Math.min(100,Math.round(r.mrr/Math.max(1,mt.mrr)*100))}%"></i></div></div>`:''}
    <div class="cols"><div class="box"><h3>Receita por mês (barra cheia) × meta (tracejado)</h3>${barras(meses,x=>(S.hist[x]||{}).mrr||0,x=>{const q=metaDoMes(x);return q?q.mrr:null},R0)}<p class="meta">O painel guarda a receita do mês toda vez que é aberto.</p></div>
      <div class="box"><h3>Contas novas por mês</h3>${barras(meses,x=>novasPor[x],null,v=>String(v))}</div></div>
    <div class="cols"><div class="box"><h3>Planos ativos</h3><table><tr><th>Plano</th><th class="n">Clientes</th><th class="n">Receita</th></tr>
      <tr><td>Pro</td><td class="n">${r.pro}</td><td class="n">${R0(S.contas.filter(k=>pagante(k.id)&&planoDe(k.id).plano==='pro').reduce((t,k)=>t+num(planoDe(k.id).valor),0))}</td></tr>
      <tr><td>Clínica</td><td class="n">${r.clinica}</td><td class="n">${R0(S.contas.filter(k=>pagante(k.id)&&planoDe(k.id).plano==='clinica').reduce((t,k)=>t+num(planoDe(k.id).valor),0))}</td></tr>
      <tr><td>Teste grátis</td><td class="n">${r.teste}</td><td class="n">—</td></tr></table></div>
      <div class="box"><h3>Últimas contas</h3>${tabelaContas([...S.contas].sort((a,b)=>criadoEm(b)-criadoEm(a)).slice(0,8),true)}</div></div>`;
    ligarLinhas()}

  // ---------- usuários ----------
  function statusDe(c){if(S.bloq[c.id])return['Suspensa','susp'];if(c.desativado)return['Login desativado','susp'];const p=planoDe(c.id);
    if(p&&p.plano==='cancelado')return['Cancelado','cancelado'];if(pagante(c.id))return[PLANOS[p.plano],p.plano];if(emTeste(c.id))return['Teste grátis','teste'];
    if(p&&p.ate&&p.ate<Date.now())return['Plano vencido','cancelado'];return['Sem plano','']}
  function tabelaContas(l,curta){if(!l.length)return '<p class="meta">Nenhuma conta aqui.</p>';
    return `<div class="tw"><table><tr><th>Conta</th><th>Situação</th>${curta?'':'<th>Plano</th>'}<th>Criada</th><th>Último uso</th>${curta?'':'<th class="n">Animais</th><th class="n">Consultas</th><th>Aparelho</th>'}</tr>
    ${l.map(c=>{const[st,cl]=statusDe(c),p=planoDe(c.id);return `<tr class="cl" data-conta="${esc(c.id)}"><td><b>${esc(c.nome||'(sem nome)')}</b><br><span class="meta">${esc(c.email||c.id)}</span>${c.clinica?`<br><span class="meta">${esc(c.clinica)}</span>`:''}</td>
      <td><span class="tag ${esc(cl)}">${esc(st)}</span></td>${curta?'':`<td>${p&&pagante(c.id)?R$(p.valor)+'/mês':'—'}</td>`}<td>${dt(criadoEm(c))}</td><td>${ultimoAcesso(c)?dt(ultimoAcesso(c))+` <span class="meta">(${diasDesde(ultimoAcesso(c))}d)</span>`:'—'}</td>
      ${curta?'':`<td class="n">${c.nPac||0}</td><td class="n">${c.nCons||0}</td><td>${esc(c.plataforma||'—')}</td>`}</tr>`}).join('')}</table></div>`}
  function ligarLinhas(){app.querySelectorAll('[data-conta]').forEach(tr=>tr.onclick=()=>abrirConta(tr.dataset.conta))}
  const FILTROS=[['todos','Todas'],['pagantes','Pagantes'],['teste','Em teste'],['semplano','Sem plano'],['inativos','Sem usar há 30 dias'],['suspensas','Suspensas'],['cancelados','Canceladas']];
  function filtrar(){const q=S.q.trim().toLowerCase();return S.contas.filter(c=>{
      if(q&&![c.nome,c.email,c.clinica,c.id].join(' ').toLowerCase().includes(q))return false;const p=planoDe(c.id);
      switch(S.filtro){case 'pagantes':return pagante(c.id);case 'teste':return emTeste(c.id);case 'semplano':return !p;case 'inativos':return diasDesde(ultimoAcesso(c))>30;
        case 'suspensas':return !!S.bloq[c.id]||!!c.desativado;case 'cancelados':return !!p&&p.plano==='cancelado';default:return true}})
    .sort((a,b)=>ultimoAcesso(b)-ultimoAcesso(a))}
  function usuarios(){const l=filtrar();
    app.innerHTML=`<h2>Usuários</h2><div class="filtros"><input id="busca" type="search" placeholder="Buscar por nome, e-mail ou clínica" value="${esc(S.q)}" aria-label="Buscar conta">
      ${FILTROS.map(([k,t])=>`<button class="chip" data-filtro="${k}" aria-pressed="${S.filtro===k}">${t}</button>`).join('')}<button class="btn sm" id="csv">Baixar planilha (CSV)</button></div>
      <p class="meta">${l.length} conta(s). Toque numa conta para ver detalhes, mudar o plano, suspender ou apagar.</p><div class="box" id="lista">${tabelaContas(l)}</div>
      ${S.acoes.length?`<div class="box"><h3>Pedidos ao servidor</h3><p class="meta">O robô executa a cada hora (ou rode a ação "Administração do VetCamp" no GitHub para ser na hora).</p>${S.acoes.slice(0,15).map(a=>`<p style="margin:4px 0">${dt(a.criado)} · <b>${esc(a.tipo)}</b> · ${esc(a.email||a.uid)} · <span class="${a.estado==='feito'?'ok':a.estado==='erro'?'ruim':''}">${esc(a.estado||'')}</span>${a.estado==='pendente'?` <button class="btn sm" data-desfaz="${esc(a.id)}">Cancelar</button>`:''}</p>`).join('')}</div>`:''}`;
    $('busca').oninput=e=>{S.q=e.target.value;$('lista').innerHTML=tabelaContas(filtrar());ligarLinhas()};
    app.querySelectorAll('[data-filtro]').forEach(b=>b.onclick=()=>{S.filtro=b.dataset.filtro;usuarios()});
    app.querySelectorAll('[data-desfaz]').forEach(b=>b.onclick=async()=>{try{await db.doc('adminAcoes/'+b.dataset.desfaz).delete();S.acoes=S.acoes.filter(a=>a.id!==b.dataset.desfaz);usuarios();toast('Pedido cancelado')}catch(e){toast('Não deu: '+e.message)}});
    $('csv').onclick=()=>{const cab=['id','nome','email','clinica','situacao','plano','valor','criada','ultimo_uso','animais','clientes','consultas','aparelho'];
      const lin=filtrar().map(c=>{const p=planoDe(c.id)||{};return [c.id,c.nome||'',c.email||'',c.clinica||'',statusDe(c)[0],PLANOS[p.plano]||'',p.valor||'',dt(criadoEm(c)),dt(ultimoAcesso(c)),c.nPac||0,c.nCli||0,c.nCons||0,c.plataforma||'']});
      const csv=[cab,...lin].map(r=>r.map(v=>{let s=String(v);if(/^[=+\-@]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"'}).join(';')).join('\r\n');
      const a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['﻿'+csv],{type:'text/csv;charset=utf-8'}));a.download='vetcamp-contas-'+new Date().toISOString().slice(0,10)+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000)};
    ligarLinhas()}

  function abrirConta(id){const c=S.contas.find(x=>x.id===id)||{id},p=planoDe(id)||{},b=S.bloq[id],[st,cl]=statusDe(c);
    const hojeISO=new Date().toISOString().slice(0,10),ateISO=p.ate?new Date(p.ate).toISOString().slice(0,10):'';
    const w=document.createElement('div');w.className='lateral';w.innerHTML=`<div role="dialog" aria-label="Conta">
      <div class="btns" style="justify-content:space-between;align-items:center"><h2 style="margin:0">${esc(c.nome||'(sem nome)')}</h2><button class="btn sm" data-fechar>Fechar</button></div>
      <p class="meta" style="margin:4px 0 12px">${esc(c.email||'')} · <span class="tag ${esc(cl)}">${esc(st)}</span></p>
      <div class="box"><h3>Resumo</h3><table>
        <tr><td>Clínica / nome no app</td><td>${esc(c.clinica||'—')}</td></tr><tr><td>Conta criada</td><td>${dt(criadoEm(c))}</td></tr>
        <tr><td>Último uso</td><td>${ultimoAcesso(c)?dt(ultimoAcesso(c))+' ('+diasDesde(ultimoAcesso(c))+' dias)':'—'}</td></tr>
        <tr><td>Animais · clientes · consultas</td><td>${c.nPac||0} · ${c.nCli||0} · ${c.nCons||0}</td></tr>
        <tr><td>Aparelho</td><td>${esc(c.plataforma||'—')}</td></tr><tr><td>Entrada</td><td>${esc(c.provedor||'—')}</td></tr>
        <tr><td>Código da conta</td><td><code>${esc(id)}</code></td></tr></table></div>
      <div class="box"><h3>Plano</h3><div class="grid2">
        <div class="fld"><label for="pl_plano">Plano</label><select id="pl_plano">${Object.entries(PLANOS).map(([k,l])=>`<option value="${k}"${p.plano===k?' selected':''}>${l}</option>`).join('')}</select></div>
        <div class="fld"><label for="pl_valor">Valor por mês (R$)</label><input id="pl_valor" inputmode="decimal" value="${esc(p.valor??'')}"></div>
        <div class="fld"><label for="pl_ciclo">Cobrança</label><select id="pl_ciclo"><option value="mensal"${p.ciclo!=='anual'?' selected':''}>Mensal</option><option value="anual"${p.ciclo==='anual'?' selected':''}>Anual (valor por mês equivalente)</option></select></div>
        <div class="fld"><label for="pl_ate">Válido até</label><input id="pl_ate" type="date" value="${esc(ateISO)}"></div></div>
        <div class="fld"><label for="pl_nota">Anotações (só você vê)</label><textarea id="pl_nota" rows="3" maxlength="1000">${esc(p.nota||'')}</textarea></div>
        <div class="btns"><button class="btn pri" id="pl_salvar">Salvar plano</button><button class="btn sm" data-atalho="teste">Teste 14 dias</button><button class="btn sm" data-atalho="pro">Pro ${R0(S.cfg.precoPro)}</button><button class="btn sm" data-atalho="clinica">Clínica ${R0(S.cfg.precoClinica)}</button></div></div>
      <div class="box"><h3>Suspender acesso</h3>${b?`<p>Suspensa em ${dt(b.em)}. Motivo: ${esc(b.motivo||'—')}</p><button class="btn pri" id="bl_tirar">Reativar acesso</button>`:
        `<div class="fld"><label for="bl_motivo">Motivo (aparece para a pessoa)</label><input id="bl_motivo" maxlength="500" placeholder="Ex.: pagamento pendente desde 10/12"></div><button class="btn perigo" id="bl_por">Suspender agora</button>`}
        <p class="meta">A suspensão vale na hora: o app mostra o aviso e não abre. Os dados continuam guardados.</p></div>
      <div class="box"><h3>Login e exclusão (feito pelo servidor)</h3><div class="btns">
        ${c.desativado?'<button class="btn" data-acao="reativar">Reativar login</button>':'<button class="btn" data-acao="desativar">Desativar login</button>'}<button class="btn perigo" data-acao="apagar">Apagar conta e dados</button></div>
        <p class="meta">Executado pelo robô do GitHub em até 1 hora. Apagar é definitivo (LGPD: use quando a pessoa pedir).</p></div></div>`;
    document.body.appendChild(w);const fechar=()=>w.remove();
    w.onclick=e=>{if(e.target===w||e.target.closest('[data-fechar]'))fechar()};
    w.querySelectorAll('[data-atalho]').forEach(x=>x.onclick=()=>{const k=x.dataset.atalho;$('pl_plano').value=k;
      if(k==='teste'){$('pl_valor').value='0';$('pl_ate').value=new Date(Date.now()+14*864e5).toISOString().slice(0,10)}
      else{$('pl_valor').value=String(k==='pro'?S.cfg.precoPro:S.cfg.precoClinica);$('pl_ate').value=''}});
    $('pl_salvar').onclick=async()=>{const plano=$('pl_plano').value,ate=$('pl_ate').value;
      const d={plano,valor:numIn($('pl_valor').value),ciclo:$('pl_ciclo').value,nota:$('pl_nota').value.slice(0,1000),atualizado:Date.now(),desde:p.desde||Date.now()};
      if(ate)d.ate=new Date(ate+'T23:59:59').getTime();if(plano==='cancelado')d.canceladoEm=p.canceladoEm||Date.now();
      try{await db.doc('planos/'+id).set(d);S.planos[id]={id,...d};toast('Plano salvo');fechar();montar()}catch(e){toast('Não deu: '+e.message)}};
    if($('bl_por'))$('bl_por').onclick=async()=>{if(!confirm('Suspender o acesso desta conta agora?'))return;const d={motivo:$('bl_motivo').value.trim().slice(0,500),em:Date.now(),por:U.uid};
      try{await db.doc('bloqueios/'+id).set(d);S.bloq[id]={id,...d};toast('Conta suspensa');fechar();montar()}catch(e){toast('Não deu: '+e.message)}};
    if($('bl_tirar'))$('bl_tirar').onclick=async()=>{try{await db.doc('bloqueios/'+id).delete();delete S.bloq[id];toast('Acesso reativado');fechar();montar()}catch(e){toast('Não deu: '+e.message)}};
    w.querySelectorAll('[data-acao]').forEach(x=>x.onclick=async()=>{const tipo=x.dataset.acao;
      if(tipo==='apagar'){const t=prompt('Isto apaga a conta e TODOS os dados dela, sem volta.\nPara confirmar, digite o e-mail da conta:');if(!t||t.trim().toLowerCase()!==String(c.email||'').toLowerCase()){toast('Cancelado');return}}
      else if(!confirm(tipo==='desativar'?'Desativar o login desta conta (a pessoa não consegue entrar)?':'Reativar o login desta conta?'))return;
      const d={tipo,uid:id,email:String(c.email||'').slice(0,200),criado:Date.now(),por:U.uid,estado:'pendente'};
      try{const ref=await db.collection('adminAcoes').add(d);S.acoes.unshift({id:ref.id,...d});toast('Pedido enviado ao servidor');fechar();montar()}catch(e){toast('Não deu: '+e.message)}})}

  // ---------- plano de crescimento ----------
  function crescimento(){const ini=S.cfg.inicio||mesAtual(),r=resumo(),agora=mesAtual();
    const meses=Array.from({length:13},(_,i)=>somaMes(ini,i));
    app.innerHTML=`<h2>Plano de crescimento: R$ 50 mil por mês</h2>
    <div class="box"><p style="margin:0">Plano vencedor das 1.000 simulações: <b>Pro ${R0(S.cfg.precoPro)}</b> e <b>Clínica ${R0(S.cfg.precoClinica)}</b>, teste grátis de 14 dias, desconto no anual, cancelamento abaixo de 3,5% ao mês e 6 canais juntos. Meta: <b>cerca de 275 clientes com média de R$ 183</b>.</p></div>
    <div class="box"><h3>Metas mês a mês × real</h3><p class="meta">As metas vêm da simulação; toque num número para ajustar. O real é a foto que o painel guarda a cada mês.</p>
    <div class="tw"><table><tr><th>Mês</th><th class="n">Meta clientes</th><th class="n">Real</th><th class="n">Meta receita</th><th class="n">Real</th><th>Situação</th></tr>
    ${meses.map((m,i)=>{const mt=metaDoMes(m),h=S.hist[m]||(m===agora?{pagantes:r.pagantes,mrr:r.mrr}:null),fut=m>agora;
      const st=fut?'<span class="meta">a vir</span>':!h?'<span class="meta">sem dados</span>':h.mrr>=mt.mrr?'<span class="ok">✔ bateu</span>':h.mrr>=mt.mrr*.7?'<span>perto</span>':'<span class="ruim">abaixo</span>';
      return `<tr${m===agora?' style="background:var(--panel)"':''}><td>${i+1} · ${esc(nomeMes(m))}</td><td class="n"><input class="cel" data-meta="${m}" data-k="clientes" inputmode="numeric" value="${mt.clientes}" aria-label="Meta de clientes ${esc(nomeMes(m))}"></td><td class="n">${h?h.pagantes:'—'}</td>
        <td class="n"><input class="cel" data-meta="${m}" data-k="mrr" inputmode="numeric" value="${mt.mrr}" aria-label="Meta de receita ${esc(nomeMes(m))}"></td><td class="n">${h?R0(h.mrr):'—'}</td><td>${st}</td></tr>`}).join('')}</table></div></div>
    <div class="box"><h3>Canais de divulgação</h3><div class="tw"><table><tr><th>Canal</th><th>Situação</th><th class="n">Custo/mês (R$)</th><th>Anotações</th></tr>
    ${CANAIS.map(([k,l])=>{const c=S.canais[k]||{};return `<tr><td>${esc(l)}</td><td><select data-canal="${k}" data-k="estado" aria-label="Situação">${ESTADOS.map(e=>`<option${c.estado===e?' selected':''}>${e}</option>`).join('')}</select></td>
      <td class="n"><input class="cel" data-canal="${k}" data-k="custo" inputmode="decimal" value="${esc(c.custo??'')}" aria-label="Custo"></td><td><input class="cel txt" data-canal="${k}" data-k="nota" maxlength="300" value="${esc(c.nota||'')}" aria-label="Anotações"></td></tr>`}).join('')}</table></div></div>
    <div class="box"><h3>Funil do mês (preencha você)</h3><p class="meta">Interessados = quem chamou ou clicou; Testes = contas novas em teste; Assinaturas = quem pagou. O painel calcula as conversões e o custo por cliente.</p>
    <div class="tw"><table><tr><th>Mês</th><th class="n">Interessados</th><th class="n">Testes</th><th class="n">Assinaturas</th><th class="n">Gasto divulgação</th><th class="n">Interessado→teste</th><th class="n">Teste→pago</th><th class="n">Custo por cliente</th></tr>
    ${meses.filter(m=>m<=agora).reverse().map(m=>{const f=S.funil[m]||{},l=num(f.leads),t=num(f.testes),a=num(f.assinaturas),g=num(f.gasto);
      return `<tr><td>${esc(nomeMes(m))}</td>${['leads','testes','assinaturas','gasto'].map(k=>`<td class="n"><input class="cel" data-funil="${m}" data-k="${k}" inputmode="decimal" value="${esc(f[k]??'')}" aria-label="${k}"></td>`).join('')}
        <td class="n">${l?Math.round(t/l*100)+'%':'—'}</td><td class="n">${t?Math.round(a/t*100)+'%':'—'}</td><td class="n">${a?R0(g/a):'—'}</td></tr>`}).join('')||'<tr><td colspan="8" class="meta">O plano começa em '+esc(nomeMes(ini))+'.</td></tr>'}</table></div>
    <p class="meta">Referência da simulação: 15–35% dos interessados testam; 10–30% dos testes assinam. Sinal de alerta: no mês 6 com menos de 60 clientes, ou cancelamento acima de 5%.</p></div>
    <div class="box"><h3>Segurar o cancelamento abaixo de 3,5%</h3><ul style="margin:0;padding-left:20px">
      <li>Mensagem no WhatsApp no dia 1, 3 e 7 do teste: "conseguiu cadastrar o primeiro animal?".</li><li>Importar de graça a planilha ou o sistema antigo do cliente.</li>
      <li>Uma novidade por mês, avisada pela aba Avisos deste painel.</li><li>Quem cancelar: perguntar o motivo e ligar para quem saiu por preço.</li></ul></div>`;
    const salvar=async(caminho,obj,msg)=>{try{await db.doc(caminho).set(obj,{merge:true});toast(msg||'Salvo')}catch(e){toast('Não deu: '+e.message)}};
    app.querySelectorAll('[data-meta]').forEach(i=>i.onchange=()=>{const m=i.dataset.meta;S.metas[m]={...(S.metas[m]||{}),[i.dataset.k]:numIn(i.value)};salvar('admin/metas',{[m]:S.metas[m]},'Meta salva')});
    app.querySelectorAll('[data-canal]').forEach(i=>i.onchange=()=>{const k=i.dataset.canal;S.canais[k]={...(S.canais[k]||{}),[i.dataset.k]:i.dataset.k==='custo'?numIn(i.value):i.value.slice(0,300)};salvar('admin/canais',{[k]:S.canais[k]})});
    app.querySelectorAll('[data-funil]').forEach(i=>i.onchange=()=>{const m=i.dataset.funil;S.funil[m]={...(S.funil[m]||{}),[i.dataset.k]:numIn(i.value)};salvar('admin/funil',{[m]:S.funil[m]}).then(crescimento)})}

  // ---------- financeiro ----------
  function financeiro(){const r=resumo(),c=custosMes(r),cu=S.custos;
    const linha=(k,l)=>`<tr><td>${l}</td><td class="n"><input class="cel" data-custo="${k}" inputmode="decimal" value="${esc(cu[k]??0)}" aria-label="${esc(l)}"></td></tr>`;
    app.innerHTML=`<h2>Financeiro do mês</h2>
    <div class="kpis">${kpi(R0(r.mrr),'Receita (assinaturas)')}${kpi(R0(c.total),'Custos do mês')}${kpi(R0(c.lucro),'Lucro estimado',c.lucro<0?'ruim':'bom')}${kpi(r.mrr?Math.round(c.lucro/r.mrr*100)+'%':'—','Margem')}${kpi(R0(r.mrr*12),'Receita no ano (ritmo atual)')}</div>
    <div class="cols"><div class="box"><h3>Custos (você ajusta)</h3><table>${linha('anuncios','Anúncios')}${linha('eventos','Eventos, provas e feiras')}${linha('associacoes','Associações')}${linha('equipe','Equipe (social media, suporte)')}${linha('outros','Outros')}
      <tr><td>Servidor e IA (${r.contas} contas × ${R$(S.cfg.custoConta)} + R$ 400)</td><td class="n">${R0(c.infra)}</td></tr><tr><td>Impostos (${num(S.cfg.imposto)}% da receita)</td><td class="n">${R0(c.imp)}</td></tr>
      <tr><th>Total</th><th class="n">${R0(c.total)}</th></tr></table></div>
      <div class="box"><h3>Receita por plano</h3><table><tr><th>Plano</th><th class="n">Clientes</th><th class="n">Receita</th></tr>
      ${['pro','clinica'].map(k=>{const l=S.contas.filter(x=>pagante(x.id)&&planoDe(x.id).plano===k);return `<tr><td>${PLANOS[k]}</td><td class="n">${l.length}</td><td class="n">${R0(l.reduce((t,x)=>t+num(planoDe(x.id).valor),0))}</td></tr>`}).join('')}
      <tr><th>Total</th><th class="n">${r.pagantes}</th><th class="n">${R0(r.mrr)}</th></tr></table>
      <p class="meta">Para chegar a R$ 50 mil faltam <b>${R0(Math.max(0,50000-r.mrr))}</b> por mês: cerca de <b>${Math.max(0,Math.ceil((50000-r.mrr)/Math.max(1,r.ticket||183)))}</b> clientes com o ticket atual.</p>
      <p class="meta">Os pagamentos ainda são registrados à mão (aba Usuários › Plano). Quando ligar uma empresa de pagamento (Pix e cartão), o robô passa a preencher sozinho.</p></div></div>`;
    app.querySelectorAll('[data-custo]').forEach(i=>i.onchange=async()=>{S.custos[i.dataset.custo]=numIn(i.value);try{await db.doc('admin/custos').set(S.custos,{merge:true});toast('Custo salvo');financeiro()}catch(e){toast('Não deu: '+e.message)}})}

  // ---------- avisos ----------
  function avisos(){const a=S.aviso||{},ateISO=a.ate?new Date(a.ate).toISOString().slice(0,10):'';
    app.innerHTML=`<h2>Aviso para todos os usuários</h2><div class="box"><p class="meta">Aparece como uma faixa no topo do VetCamp para todas as contas, até a pessoa tocar em "Entendi" ou até a data final.</p>
      <div class="fld"><label for="av_txt">Texto</label><textarea id="av_txt" rows="3" maxlength="600" placeholder="Ex.: Novidade: agora dá para ver as fotos no histórico do animal!">${esc(a.texto||'')}</textarea></div>
      <div class="grid2"><div class="fld"><label for="av_tipo">Tipo</label><select id="av_tipo"><option value="info"${a.tipo!=='alerta'?' selected':''}>Novidade / informação</option><option value="alerta"${a.tipo==='alerta'?' selected':''}>Alerta (faixa vermelha)</option></select></div>
      <div class="fld"><label for="av_ate">Mostrar até (opcional)</label><input id="av_ate" type="date" value="${esc(ateISO)}"></div></div>
      <div class="fld"><label for="av_link">Link "Saiba mais" (opcional, https://)</label><input id="av_link" maxlength="300" value="${esc(a.link||'')}" placeholder="https://"></div>
      <p class="meta">Situação: ${a.ativo&&a.texto?'<b class="ok">no ar</b>'+(a.ate?' até '+dt(a.ate):''):'<b>desligado</b>'}</p>
      <div class="btns"><button class="btn pri" id="av_pub">Publicar aviso</button>${a.ativo?'<button class="btn" id="av_off">Tirar do ar</button>':''}</div></div>`;
    $('av_pub').onclick=async()=>{const texto=$('av_txt').value.trim();if(!texto){toast('Escreva o texto do aviso');return}
      const link=$('av_link').value.trim();if(link&&!/^https:\/\//.test(link)){toast('O link precisa começar com https://');return}
      const ate=$('av_ate').value;const d={id:String(Date.now()),texto:texto.slice(0,600),tipo:$('av_tipo').value,ativo:true,link,criado:Date.now()};if(ate)d.ate=new Date(ate+'T23:59:59').getTime();
      try{await db.doc('avisos/geral').set(d);S.aviso=d;toast('Aviso publicado para todos');avisos()}catch(e){toast('Não deu: '+e.message)}};
    if($('av_off'))$('av_off').onclick=async()=>{try{await db.doc('avisos/geral').set({...a,ativo:false});S.aviso={...a,ativo:false};toast('Aviso tirado do ar');avisos()}catch(e){toast('Não deu: '+e.message)}}}

  // ---------- configurações ----------
  function config(){const c=S.cfg;
    app.innerHTML=`<h2>Configurações do painel</h2><div class="box"><div class="grid2">
      <div class="fld"><label for="cf_pro">Preço do plano Pro (R$/mês)</label><input id="cf_pro" inputmode="decimal" value="${esc(c.precoPro)}"></div>
      <div class="fld"><label for="cf_cli">Preço do plano Clínica (R$/mês)</label><input id="cf_cli" inputmode="decimal" value="${esc(c.precoClinica)}"></div>
      <div class="fld"><label for="cf_custo">Custo de servidor e IA por conta (R$/mês)</label><input id="cf_custo" inputmode="decimal" value="${esc(c.custoConta)}"></div>
      <div class="fld"><label for="cf_imp">Impostos (% da receita)</label><input id="cf_imp" inputmode="decimal" value="${esc(c.imposto)}"></div>
      <div class="fld"><label for="cf_ini">Mês de início do plano de crescimento</label><input id="cf_ini" type="month" value="${esc(c.inicio)}"></div></div>
      <button class="btn pri" id="cf_salvar">Salvar</button></div>
      <div class="box"><h3>Sua conta de administrador</h3><p>${esc(U.email||'')} · código <code>${esc(U.uid)}</code></p>
      <p class="meta">Só contas em <b>admins</b> no banco abrem este painel. Para incluir outra pessoa, adicione o e-mail dela no segredo ADMIN_EMAIL (separado por vírgula) e rode a ação "Administração do VetCamp" no GitHub.</p></div>
      <div class="box"><h3>O robô do servidor</h3><p class="meta">Roda a cada hora no GitHub: completa a lista com todas as contas do login (inclusive as antigas), executa os pedidos de desativar, reativar e apagar conta e libera os administradores do segredo ADMIN_EMAIL.</p></div>`;
    $('cf_salvar').onclick=async()=>{const d={precoPro:numIn($('cf_pro').value),precoClinica:numIn($('cf_cli').value),custoConta:numIn($('cf_custo').value),imposto:numIn($('cf_imp').value),inicio:$('cf_ini').value||mesAtual()};
      try{await db.doc('admin/config').set(d,{merge:true});S.cfg={...S.cfg,...d};toast('Configurações salvas')}catch(e){toast('Não deu: '+e.message)}}}
})();
