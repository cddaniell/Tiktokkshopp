/* VetCamp · versão site próprio.
   Liga o VetCamp ao Firebase (login por e-mail, banco Firestore, arquivos no Storage)
   oferecendo a mesma interface window.claude.use(...) que o app usa dentro do Claude.
   Assim o mesmo vetcamp.html roda nos dois lugares. */
(function(){
  'use strict';
  window.SAMVET_STANDALONE=true;
  const CFG=window.SAMVET_FIREBASE||{};
  const configurado=!!(CFG.apiKey&&CFG.projectId);
  const DEMO=String(CFG.projectId||'').startsWith('demo-');

  /* ---------- medição de visitas (própria e anônima: sem IP, nome, e-mail ou o que a pessoa digita) ---------- */
  const VC=(()=>{const nada={pag(){},ev(){},logado(){},atual:()=>null};
    const URL_=window.SAMVET_EVENTO_URL||(configurado&&!DEMO?'https://southamerica-east1-'+CFG.projectId+'.cloudfunctions.net/vetcampEvento':'');
    if(!URL_||!window.crypto||!crypto.getRandomValues)return nada;
    const rid=()=>Array.from(crypto.getRandomValues(new Uint8Array(12)),b=>(b%36).toString(36)).join('')+Date.now().toString(36);
    const ls=(k,v)=>{try{if(v===undefined)return localStorage.getItem(k);localStorage.setItem(k,v)}catch(e){}},ss=(k,v)=>{try{if(v===undefined)return sessionStorage.getItem(k);sessionStorage.setItem(k,v)}catch(e){}};
    let vid=ls('vetcamp-vid'),nv=ss('vetcamp-nv')==='1';if(!vid){vid=rid();ls('vetcamp-vid',vid);nv=true;ss('vetcamp-nv','1')}
    let sid=ss('vetcamp-sid'),fonte=ss('vetcamp-fonte'),ns=false;
    const calcFonte=()=>{const u=new URLSearchParams(location.search),utm=(u.get('utm_source')||'').toLowerCase();
      if(utm)return /insta/.test(utm)?'instagram':/face|^fb|meta/.test(utm)?'facebook':/whats|^wa/.test(utm)?'whatsapp':/google/.test(utm)?'google':'campanha';
      let h='';try{h=document.referrer?new URL(document.referrer).hostname:''}catch(e){}
      if(!h||h===location.hostname||/vetcamp/.test(h))return 'direto';if(/(^|\.)google\./.test(h))return 'google';if(/instagram/.test(h))return 'instagram';
      if(/facebook|^fb\.|messenger/.test(h))return 'facebook';if(/whatsapp|wa\.me/.test(h))return 'whatsapp';if(/bing|yahoo|duckduckgo|ecosia|yandex|baidu/.test(h))return 'buscadores';return 'links'};
    if(!sid){sid=rid();ns=true;fonte=calcFonte();ss('vetcamp-sid',sid);ss('vetcamp-fonte',fonte)}
    let pag=null,desde=0,log=0,fila=[],tm=0,nErros=0;const feitos=new Set();
    const flush=()=>{clearTimeout(tm);if(!fila.length)return;const b=JSON.stringify(fila.splice(0,10));
      try{if(navigator.sendBeacon&&navigator.sendBeacon(URL_,new Blob([b],{type:'text/plain'})))return}catch(e){}
      try{fetch(URL_,{method:'POST',body:b,keepalive:true,mode:'no-cors',headers:{'Content-Type':'text/plain'}}).catch(()=>{})}catch(e){}};
    const env=(o,ja)=>{o.v=vid;o.s=sid;o.f=fonte;o.l=log;if(nv)o.nv=1;fila.push(o);if(ja||fila.length>=8)flush();else{clearTimeout(tm);tm=setTimeout(flush,500)}};
    const api={pag(p){if(!p||p===pag)return;const agora=Date.now();env({t:'pv',p,a:pag||undefined,d:pag?agora-desde:0,ns:ns?1:undefined});ns=false;pag=p;desde=agora},
      ev(e,umaVez){if(umaVez!==false){if(feitos.has(e))return;feitos.add(e)}env({t:'ev',e,p:pag||undefined})},logado(b){log=b?1:0},atual:()=>pag};
    setInterval(()=>{if(!document.hidden&&pag)env({t:'hb',p:pag},true)},60e3);
    addEventListener('pagehide',()=>{if(pag)env({t:'sair',p:pag,d:Date.now()-desde},true);flush()});
    addEventListener('visibilitychange',()=>{if(document.hidden)flush()});
    addEventListener('error',e=>{if(nErros++>=5||!e||!e.message)return;env({t:'erro',m:String(e.message)+(e.lineno?' (linha '+e.lineno+')':''),p:pag||undefined})});
    addEventListener('unhandledrejection',e=>{if(nErros++>=5)return;const m=e&&e.reason&&(e.reason.message||String(e.reason));if(m&&!/network|Failed to fetch|offline|permission/i.test(m))env({t:'erro',m:'Promessa: '+m,p:pag||undefined})});
    return api})();
  window.vcPagina=p=>VC.pag(p);window.vcEvento=(e,u)=>VC.ev(e,u);

  /* ---------- tela de login ---------- */
  const css=`
  #auth{position:fixed;inset:0;z-index:100;background:var(--bg,#f9eee0);display:flex;align-items:center;justify-content:center;padding:24px max(16px,env(safe-area-inset-left,0px)) 24px max(16px,env(safe-area-inset-right,0px));overflow:auto}
  #auth[hidden]{display:none!important}
  #auth .ab{width:min(420px,100%);display:grid;gap:14px;margin:auto;position:relative}
  #auth{flex-direction:column;justify-content:flex-start;padding:0 0 24px}
  #auth .ab{padding:0 max(16px,env(safe-area-inset-left,0px));box-sizing:border-box;width:min(452px,100%);margin-top:-46px}
  #auth .acena{position:relative;flex:none;width:100%;height:270px;overflow:hidden;background:linear-gradient(color-mix(in srgb,var(--bg,#f9eee0) 28%,transparent),color-mix(in srgb,var(--bg,#f9eee0) 28%,transparent)),#e4c092 url(img/login-campo.webp) 52% 30%/cover no-repeat}
  #auth .acena::after{content:"";position:absolute;inset:auto 0 0 0;height:110px;background:linear-gradient(transparent,var(--bg,#f9eee0))}
  #auth .acena .frase{display:none}
  #auth .ab .alogo{background:var(--card,#fbf5ed);-webkit-mask:none;mask:none;border-radius:50%;width:92px;height:92px;box-shadow:0 4px 14px rgb(37 23 14/.25);display:grid;place-items:center;border:3px solid var(--card,#fbf5ed)}
  #auth .ab .alogo::before{content:"";width:62px;height:62px;background:var(--brand,#4f2d22);-webkit-mask:var(--logo) center/contain no-repeat;mask:var(--logo) center/contain no-repeat}
  @media (min-width:900px){
    #auth{flex-direction:row;padding:0;align-items:stretch}
    #auth .acena{position:fixed;inset:0;width:auto;height:auto;z-index:0;background:var(--bg,#f9eee0) url(img/login-campo.webp) no-repeat;background-size:auto 100%;background-position:calc(46vw - 107vh) center}
    #auth .acena::after{inset:0;height:auto;background:linear-gradient(90deg,color-mix(in srgb,var(--bg,#f9eee0) 30%,transparent) 0%,color-mix(in srgb,var(--bg,#f9eee0) 30%,transparent) 44%,color-mix(in srgb,var(--bg,#f9eee0) 85%,transparent) 60%,var(--bg,#f9eee0) 68%)}
    #auth .acena .frase{z-index:1;right:auto;left:5vw;width:min(30vw,520px)}
    #auth .acena .frase{display:block;position:absolute;left:8%;right:8%;top:9%;color:#2b1a11}
    #auth .acena .frase b{display:block;font:800 clamp(30px,3.2vw,44px)/1.1 Archivo,system-ui,sans-serif;letter-spacing:.01em}
    #auth .acena .frase span{display:block;margin-top:10px;font-size:17px;color:#4f2d22;max-width:30em}
    #auth .acena ul{list-style:none;padding:0;margin:22px 0 0;display:grid;gap:10px}
    #auth .acena li{position:relative;background:rgb(251 245 237/.82);border:1px solid #dfb786;border-radius:12px;padding:10px 14px 10px 40px;font-size:15px;color:#2b1a11;box-shadow:0 2px 8px rgb(37 23 14/.08)}
    #auth .acena li::before{content:"✓";position:absolute;left:12px;top:9px;width:20px;height:20px;border-radius:50%;background:#905c38;color:#fff;font:700 12px/20px system-ui;text-align:center}
    #auth .acena li strong{color:#4f2d22}
    #auth .ab{margin:auto 4vw auto auto;padding:32px 40px;width:min(500px,40%);z-index:1}
    #auth .ab{gap:10px;padding:24px 40px}
    #auth .ab .alogo{width:66px;height:66px}#auth .ab .alogo::before{width:46px;height:46px}
    #auth h1{font-size:30px}
  }
  /* computador: o login não usa o aumento de 10% do app e senha + repetir ficam lado a lado */
  @media (min-width:1000px){#auth{zoom:calc(1/1.1)}}
  @media (min-width:900px){
    #auth form{grid-template-columns:1fr 1fr;column-gap:12px}
    #auth form>*{grid-column:1/-1}
    #auth form:has(#l_senha2:not([hidden])) #l_senha,#auth form:has(#l_senha2:not([hidden])) #l_senha2{grid-column:auto}
  }
  @media (min-width:900px) and (max-height:800px){
    #auth .ab .alogo{display:none}
    #auth .voltalp{position:fixed;top:14px;right:24px;z-index:3}
    #auth .ab{padding-top:14px;padding-bottom:14px}
    #auth input{min-height:40px}
    #auth .ok2,#auth .gbtn{min-height:44px}
    #auth form{padding:12px 16px;gap:6px}
    #auth .ou{margin:0}
  }
  @media (min-width:900px) and (max-height:860px){
    #auth .sub{display:none}
    #auth form{padding:14px 18px;gap:8px}
    #auth input{min-height:42px}
  }
  #auth .alogo{width:96px;height:96px;margin:0 auto;background:var(--brand,#4f2d22);-webkit-mask:var(--logo) center/contain no-repeat;mask:var(--logo) center/contain no-repeat}
  #auth h1{font:800 34px Archivo,system-ui,sans-serif;letter-spacing:.04em;text-align:center;margin:0;color:var(--brand,#4f2d22)}
  #auth .sub{text-align:center;color:var(--mute,#7f4f33);margin:-8px 0 4px}
  #auth .tabs2{display:grid;grid-template-columns:1fr 1fr;background:var(--panel,#f4e0c2);border-radius:12px;padding:4px}
  #auth .tabs2 button{border:0;background:none;min-height:42px;border-radius:9px;font-weight:700;color:var(--mute,#7f4f33)}
  #auth .tabs2 button[aria-pressed=true]{background:var(--card,#fbf5ed);color:var(--ink,#23160e);box-shadow:0 1px 3px rgb(0 0 0/.12)}
  #auth form{display:grid;gap:10px;background:var(--card,#fbf5ed);border:1px solid var(--line,#dfb786);border-radius:16px;padding:18px}
  #auth label{font-size:14px;font-weight:700;display:grid;gap:4px}
  #auth input{min-height:46px;padding:8px 12px;border:1px solid var(--line,#dfb786);border-radius:10px;background:var(--bg,#f9eee0);font-size:16px;color:inherit}
  #auth .ok2{min-height:48px;border:0;border-radius:10px;background:linear-gradient(180deg,#e1b37b 0%,#c8894a 48%,#b77a41 100%);color:#1a110a;font-weight:700;font-size:16px;box-shadow:inset 0 1px 0 rgb(250 244 236/.55),0 2px 8px rgb(26 17 10/.18)}
  #auth .ok2[disabled]{opacity:.6}
  #auth .lnk{border:0;background:none;color:var(--act,#905c38);font-weight:700;text-decoration:underline;padding:4px;justify-self:center}
  #auth .msg{font-size:14px;border-radius:10px;padding:10px 12px;display:none}
  #auth .msg.on{display:block}#auth .msg.err{background:color-mix(in srgb,var(--warn,#b3242c) 12%,transparent);color:var(--warn,#b3242c)}#auth .msg.inf{background:var(--note,#f6e4ca)}
  #auth .gbtn{display:flex;align-items:center;justify-content:center;gap:10px;min-height:48px;border:1px solid var(--line,#dfb786);border-radius:10px;background:#fff;color:#1f1f1f;font-weight:700;font-size:16px}
  #auth .gbtn[disabled]{opacity:.6}
#auth .gbtn{position:relative}
#auth .ebtn{background:var(--card,#fcfaf6);color:var(--ink,#1a110a)}
#auth .ultimo{position:absolute;top:-9px;right:10px;font:700 11px/1 system-ui,sans-serif;font-style:normal;letter-spacing:.02em;padding:4px 8px;border-radius:999px;background:linear-gradient(180deg,#f3ddbb,#c8894a);color:#1a110a;border:1px solid #a8703f;box-shadow:0 2px 6px rgb(26 17 10/.18)}
#auth .troca{margin:2px 0 0;text-align:center;font-size:15px;color:var(--mute,#71452f)}
#auth .troca .lnk{font-weight:700;color:var(--ink,#1a110a);text-decoration:underline;text-underline-offset:3px}
  #auth .ou{display:flex;align-items:center;gap:10px;color:var(--mute,#7f4f33);font-size:13px}#auth .ou::before,#auth .ou::after{content:"";flex:1;height:1px;background:var(--line,#dfb786)}
  #auth .volta{display:grid;gap:10px;background:var(--card,#fbf5ed);border:1px solid var(--line,#dfb786);border-radius:16px;padding:16px;text-align:center}
  #auth .volta img{width:56px;height:56px;border-radius:50%;object-fit:cover;margin:0 auto}
  #auth .volta b{font-size:18px}#auth .volta span{color:var(--mute,#7f4f33);font-size:14px;word-break:break-all}
  #auth.entrando .ab>*:not(.alogo):not(h1):not(#a_carr){display:none!important}
  #auth #a_carr{display:none;text-align:center;color:var(--mute,#7f4f33);font-weight:700}#auth.entrando #a_carr{display:block}
  #auth #a_carr .vcl{color:var(--mute,#7f4f33)}#auth #a_carr .vcl-pts i{animation-name:vclPontoC}@keyframes vclPontoC{0%,30%,100%{background:#dfb786;transform:scale(1);box-shadow:none}12%{background:#905c38;transform:scale(1.35);box-shadow:0 0 10px rgba(144,92,56,.6)}}
  @keyframes agira{to{transform:rotate(360deg)}}
  #auth .rod{font-size:12px;color:var(--mute,#7f4f33);text-align:center}#auth .rod a{color:inherit}
  /* ---------- página de apresentação (antes do login) ---------- */
  #auth.lp-on{display:block;padding:0}
  #auth.lp-on>.acena,#auth.lp-on>.ab{display:none!important}
  #auth:not(.lp-on)>.lp{display:none}
  #auth .lp{color:var(--ink,#23160e);font-size:16px;line-height:1.55}
  .lp a{color:inherit}
  .lp .lpbar{position:sticky;top:0;z-index:5;display:flex;align-items:center;gap:12px;padding:12px max(16px,4vw);background:color-mix(in srgb,var(--bg,#f9eee0) 88%,transparent);backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px);border-bottom:1px solid color-mix(in srgb,var(--line,#dfb786) 60%,transparent)}
  .lp .lpmarca{display:flex;align-items:center;gap:8px;font:800 22px Archivo,system-ui,sans-serif;color:var(--brand,#4f2d22);margin-right:auto;text-decoration:none}
  .lp .lpmarca i{width:34px;height:34px;background:var(--brand,#4f2d22);-webkit-mask:var(--logo) center/contain no-repeat;mask:var(--logo) center/contain no-repeat}
  .lp .lplinks{display:none;gap:22px;margin-right:18px}.lp .lplinks a{text-decoration:none;font-weight:600;color:var(--mute,#7f4f33)}.lp .lplinks a:hover{color:var(--ink,#23160e)}
  .lp .bt{display:inline-flex;align-items:center;justify-content:center;min-height:42px;padding:0 16px;border-radius:10px;font-weight:700;font-size:15px;border:1px solid var(--act,#905c38);cursor:pointer;text-decoration:none;white-space:nowrap}
  .lp .bt.cheio{background:linear-gradient(180deg,#e1b37b 0%,#c8894a 48%,#b77a41 100%);color:#1a110a;border-color:#a8703f}.lp .bt.vazio{background:transparent;color:var(--act,#905c38)}
  .lp .bt.gr{min-height:52px;padding:0 24px;font-size:17px}
  .lp .hero{position:relative;display:flex;align-items:flex-end;background:var(--bg,#f9eee0) url(img/login-campo.webp) 44% top/auto 52vh no-repeat}
  .lp .hero::before{content:"";position:absolute;inset:0;background:linear-gradient(180deg,color-mix(in srgb,var(--bg,#f9eee0) 22%,transparent) 0%,color-mix(in srgb,var(--bg,#f9eee0) 30%,transparent) 36vh,var(--bg,#f9eee0) 52vh)}
  .lp .hero>div{position:relative;z-index:1;padding:40vh max(16px,4vw) 40px;max-width:640px}
  .lp .selo{display:inline-block;font-size:13px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:var(--act,#905c38);margin-bottom:10px}
  .lp h2{font:800 clamp(32px,5.4vw,58px)/1.06 Archivo,system-ui,sans-serif;margin:0;color:var(--brand,#4f2d22);letter-spacing:-.01em}
  .lp .hero p{font-size:clamp(16px,1.6vw,19px);color:var(--ink,#23160e);margin:16px 0 24px;max-width:34em}
  .lp .ctas{display:flex;gap:10px;flex-wrap:wrap}
  .lp section.bl{padding:64px max(16px,4vw);max-width:1180px;margin:0 auto}
  .lp h3{font:800 clamp(26px,3.4vw,38px)/1.15 Archivo,system-ui,sans-serif;margin:0 0 8px;color:var(--brand,#4f2d22)}
  .lp .lead{color:var(--mute,#7f4f33);margin:0 0 32px;max-width:40em}
  .lp .grade{display:grid;gap:16px;grid-template-columns:1fr}
  .lp .card{background:var(--card,#fbf5ed);border:1px solid var(--line,#dfb786);border-radius:16px;padding:22px}
  .lp .card h4{margin:12px 0 6px;font-size:18px;color:var(--ink,#23160e)}.lp .card p{margin:0;color:var(--mute,#7f4f33);font-size:15px}
  .lp .ic{width:44px;height:44px;border-radius:12px;display:grid;place-items:center;background:color-mix(in srgb,var(--act,#905c38) 14%,transparent);color:var(--act,#905c38)}
  .lp .lpcab{display:block;width:26px;height:26px;background:currentColor;-webkit-mask:url(img/cavalo-cabeca.png) center/contain no-repeat;mask:url(img/cavalo-cabeca.png) center/contain no-repeat}
  .lp .ic .lpvac{width:30px;height:30px;color:currentColor}
  .lp .ic svg{width:24px;height:24px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}
  .lp .faixa{position:relative;background:var(--panel,#f4e0c2) center/cover no-repeat}
  .lp .faixa.f1{background-image:url(img/lp-baias.webp);background-position:70% center}.lp .faixa.f2{background-image:url(img/lp-haras.webp);background-position:75% 60%}
  .lp .faixa::before{content:"";position:absolute;inset:0;background:linear-gradient(180deg,var(--bg,#f9eee0) 0%,color-mix(in srgb,var(--bg,#f9eee0) 84%,transparent) 14%,color-mix(in srgb,var(--bg,#f9eee0) 58%,transparent) 50%,color-mix(in srgb,var(--bg,#f9eee0) 70%,transparent) 86%,var(--bg,#f9eee0) 100%)}
  .lp .faixa>section{position:relative}
  .lp .faixa h3,.lp .faixa .lead{text-shadow:0 1px 10px color-mix(in srgb,var(--bg,#f9eee0) 90%,transparent)}
  .lp .hero::after{content:"";position:absolute;left:0;right:0;bottom:0;height:140px;background:linear-gradient(180deg,transparent,var(--bg,#f9eee0));pointer-events:none}
  .lp .publico .card ul{margin:12px 0 0;padding-left:18px;color:var(--mute,#7f4f33);font-size:15px}.lp .publico .card li{margin:4px 0}
  .lp .passos{counter-reset:p}.lp .passos .card{position:relative;padding-top:26px}
  .lp .passos .card::before{counter-increment:p;content:counter(p);display:grid;place-items:center;width:36px;height:36px;border-radius:50%;background:var(--act,#905c38);color:var(--actink,#fff);font-weight:800}
  .lp .final{text-align:center;padding:64px max(16px,4vw);background:var(--brand,#4f2d22);color:#fbf5ed}
  .lp .final h3{color:#fbf5ed}.lp .final p{color:#f4e0c2;margin:0 auto 24px;max-width:34em}
  .lp .final .bt.cheio{background:#fbf5ed;color:#4f2d22;border-color:#fbf5ed}.lp .final .bt.vazio{color:#fbf5ed;border-color:#fbf5ed}
  .lp footer{display:flex;flex-wrap:wrap;gap:8px 20px;justify-content:space-between;padding:22px max(16px,4vw);font-size:14px;color:var(--mute,#7f4f33)}
  .lp .lpbar{overflow:hidden}
  .lp .lpcav{position:absolute;left:0;top:50%;width:69px;height:46px;margin-top:-24px;pointer-events:none;opacity:0;will-change:transform;z-index:2;background:url(img/cavalo-sprite.webp) 0 0/900% 100% no-repeat}
  .lp .lpbar .lpsome{transition:opacity .15s linear}
  @media (prefers-reduced-motion:reduce){.lp .lpcav{display:none}}
  .lp .lpplan{display:inline-flex;align-items:center;min-height:38px;padding:0 12px;border-radius:999px;background:var(--panel,#f4e0c2);font-weight:700;font-size:14px;color:var(--brand,#4f2d22);text-decoration:none;margin-left:auto;white-space:nowrap}
  @media (max-width:440px){.lp .lpmarca>span{display:none}}
  .lp .lpprecos{text-align:center}.lp .lpsub{max-width:36em;margin:0 auto 18px;color:var(--mute,#7f4f33)}
  .lp .lptog{position:relative;display:inline-grid;grid-template-columns:1fr 1fr;border:1px solid var(--line,#dfb786);border-radius:999px;background:var(--card,#fbf5ed);padding:4px;min-width:250px;margin-bottom:22px}
  .lp .lptog button{position:relative;z-index:1;border:0;background:none;font:inherit;font-weight:700;padding:9px 16px;border-radius:999px;cursor:pointer;color:var(--ink,#23160e);transition:color .25s}.lp .lptog button[aria-pressed=true]{color:#fff}.lp .lptog small{font-size:11px;font-weight:600;opacity:.85}
  .lp .lptogbg{position:absolute;top:4px;bottom:4px;left:4px;width:calc(50% - 4px);border-radius:999px;background:var(--act,#905c38);transition:transform .3s cubic-bezier(.4,1.3,.5,1)}.lp .lpprecos.anual .lptogbg{transform:translateX(100%)}
  .lp .lpcards{display:grid;gap:16px;text-align:left;max-width:1080px;margin:0 auto}
  .lp .lpc{position:relative;display:flex;flex-direction:column;gap:8px;background:var(--card,#fbf5ed);border:1px solid var(--line,#dfb786);border-radius:20px;padding:22px 20px;box-shadow:0 2px 10px rgb(42 26 16/.06);transition:transform .2s,box-shadow .2s}
  .lp .lpc:hover{transform:translateY(-4px);box-shadow:0 12px 28px rgb(42 26 16/.14)}.lp .lpc.pop{border:2px solid var(--act,#905c38);box-shadow:0 10px 30px rgb(144 92 56/.22)}
  .lp .lpfita{position:absolute;top:-13px;left:50%;transform:translateX(-50%);background:var(--act,#905c38);color:#fff;font-size:12px;font-weight:800;padding:5px 14px;border-radius:999px;white-space:nowrap}
  .lp .lpc h4{font-family:var(--display,Archivo,sans-serif);font-size:22px;margin:4px 0 0;color:var(--brand,#4f2d22)}.lp .lppub{margin:0;color:var(--mute,#7f4f33);font-size:14px}
  .lp .lppr{display:flex;align-items:baseline;gap:4px;margin-top:6px}.lp .lpval{font-family:var(--display,Archivo,sans-serif);font-size:32px;color:var(--ink,#23160e)}.lp .lppr span{color:var(--mute,#7f4f33);font-weight:600}
  .lp .lpsub2{margin:0;font-size:13.5px;color:var(--mute,#7f4f33)}.lp .lpprecos.anual .lpsub2[data-a]{color:var(--okc,#2d7445);font-weight:700}
  .lp .lpc ul{list-style:none;margin:6px 0 4px;padding:0;display:grid;gap:7px;font-size:14.5px;flex:1}.lp .lpc li{display:grid;grid-template-columns:20px 1fr;gap:6px}.lp .lpc li::before{content:"✓";color:var(--okc,#2d7445);font-weight:900}
  .lp .lpcbt{width:100%;min-height:48px;margin-top:6px}.lp .lpteste{margin:2px 0 0;font-size:13.5px;font-weight:700;color:var(--okc,#2d7445)}.lp .lpnota{margin:18px auto 0;max-width:40em;font-size:14px;color:var(--mute,#7f4f33)}
  @media (min-width:900px){.lp .lpcards{grid-template-columns:repeat(3,minmax(0,1fr));align-items:stretch}.lp .lpc.pop{transform:scale(1.03)}.lp .lpc.pop:hover{transform:scale(1.03) translateY(-4px)}.lp .lpplan{display:none}}
  .lp .lpc{--ouro:212 166 58;--ouroc:245 217 139;transition:transform .28s cubic-bezier(.2,.9,.3,1.25),box-shadow .3s,border-color .3s,background .3s}
  .lp .lpc::before{content:"";position:absolute;inset:0;border-radius:inherit;pointer-events:none;background:linear-gradient(115deg,transparent 30%,rgb(var(--ouroc)/.38) 48%,rgb(255 255 255/.25) 52%,transparent 70%) no-repeat;background-size:260% 100%;background-position:120% 0;opacity:0;transition:opacity .3s}
  .lp .lpc:hover::before,.lp .lpc:focus-within::before{opacity:1;animation:lpbrilho 1.1s ease-out}
  @keyframes lpbrilho{from{background-position:120% 0}to{background-position:-20% 0}}
  .lp .lpc:hover,.lp .lpc:focus-within{transform:translateY(-6px) scale(1.035);border-color:rgb(var(--ouro)/.7);background:linear-gradient(180deg,rgb(var(--ouroc)/.16) 0,transparent 45%),var(--card,#fbf5ed);box-shadow:0 0 0 3px rgb(var(--ouro)/.16),0 16px 38px rgb(var(--ouro)/.22),0 0 26px rgb(var(--ouroc)/.25);z-index:1}
  .lp .lpc:hover .lpfita,.lp .lpc:focus-within .lpfita{background:linear-gradient(135deg,rgb(var(--ouroc)),rgb(var(--ouro)));color:#291910}
  .lp .lpc .lpteste{color:color-mix(in srgb,rgb(var(--ouro)) 55%,var(--ink,#23160e))}.lp .lpteste{align-self:flex-start;background:rgb(var(--ouroc)/.22);border:1px solid rgb(var(--ouro)/.45);padding:4px 11px;border-radius:999px;font-size:13px}
  .lp .lpc li::before{display:grid;place-items:center;width:18px;height:18px;border-radius:50%;font-size:10.5px;color:#291910;background:radial-gradient(circle at 32% 28%,#faf4ec 0,rgb(var(--ouroc)) 35%,rgb(var(--ouro)) 75%,#ae7542 100%);box-shadow:0 1px 3px rgb(118 73 48/.3),inset 0 0 0 1px rgb(255 255 255/.35)}
  .lp .lpc:hover li::before,.lp .lpc:focus-within li::before{animation:lppop .4s ease-out both,lpcint 1.6s ease-in-out .4s infinite}
  .lp .lpc li:nth-child(2)::before{animation-delay:.05s,.45s}.lp .lpc li:nth-child(3)::before{animation-delay:.1s,.5s}.lp .lpc li:nth-child(4)::before{animation-delay:.15s,.55s}.lp .lpc li:nth-child(5)::before{animation-delay:.2s,.6s}
  @keyframes lppop{0%{transform:scale(.4);opacity:0}65%{transform:scale(1.25);opacity:1}100%{transform:scale(1)}}
  @keyframes lpcint{0%,100%{box-shadow:0 1px 3px rgb(118 73 48/.3)}50%{box-shadow:0 1px 3px rgb(118 73 48/.3),0 0 9px 2px rgb(var(--ouroc)/.55)}}
  @media (min-width:900px){.lp .lpc.pop:hover,.lp .lpc.pop:focus-within{transform:scale(1.07) translateY(-6px)}}
  @media (prefers-reduced-motion:reduce){.lp .lpc:hover,.lp .lpc.pop:hover{transform:none}.lp .lpc li::before,.lp .lpc::before{animation:none!important}}
  @media (prefers-reduced-motion:reduce){.lp .lpc,.lp .lptogbg{transition:none}}
  #auth .voltalp{justify-self:start;border:0;background:none;color:var(--act,#905c38);font-weight:700;padding:6px 0;font-size:15px;cursor:pointer}
  /* celular: "Conhecer o VetCamp" no topo, sobre a foto, como um botão de voltar */
  @media (max-width:899px){#auth .voltalp{position:fixed;top:calc(12px + env(safe-area-inset-top,0px));left:12px;z-index:5;padding:8px 14px;border-radius:999px;background:rgb(18 11 6/.55);color:#f7ead7;backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px);box-shadow:0 2px 10px rgb(0 0 0/.25);font-size:14.5px}}
  @media (max-width:420px){.lp .lpbar .bt{padding:0 12px;font-size:14px;min-height:38px}.lp .lpmarca{font-size:19px}.lp .lpmarca i{width:28px;height:28px}}
  @media (min-width:760px){.lp .grade{grid-template-columns:repeat(2,1fr)}}
  @media (min-width:900px){
    .lp .lplinks{display:flex}
    .lp .hero{min-height:min(86vh,720px);align-items:center;background-position:right 30% center;background-size:cover}
    .lp .hero::before{background:linear-gradient(90deg,var(--bg,#f9eee0) 0%,color-mix(in srgb,var(--bg,#f9eee0) 88%,transparent) 34%,color-mix(in srgb,var(--bg,#f9eee0) 20%,transparent) 62%,transparent 80%)}
    .lp .hero>div{padding-top:60px;padding-bottom:60px}
    .lp .grade.tres{grid-template-columns:repeat(3,1fr)}
  }

  /* ---------- nível 3: topo com entrada palavra a palavra, celular em cena (rolagem conta a história) e blocos que surgem ---------- */
  .lp .hero h2 .w{display:inline-block;animation:lpw .8s cubic-bezier(.2,.8,.2,1) backwards;animation-delay:calc(var(--i)*65ms + .1s)}
  @keyframes lpw{from{opacity:0;transform:translateY(.45em) rotate(2deg);filter:blur(6px)}}
  .lp .hero .selo,.lp .hero p,.lp .hero .ctas{animation:lpw .8s cubic-bezier(.2,.8,.2,1) backwards}.lp .hero p{animation-delay:.75s}.lp .hero .ctas{animation-delay:.9s}
  .lp .hero>div{transform:translateY(calc(var(--hp,0) * -70px));opacity:calc(1 - var(--hp,0) * 1.1);will-change:transform,opacity}
  .lp .lpcine{position:relative;background:radial-gradient(110% 50% at 85% 8%,#1e130b 0,transparent 60%),radial-gradient(90% 40% at 0% 60%,#150e07 0,transparent 60%),#0d0704;color:#f5e5cc;--g:#d39f66;--g2:#f3ddbb}
  .lp .lpcine::before{content:"";position:absolute;left:0;right:0;top:-1px;height:90px;background:linear-gradient(180deg,var(--bg,#f9eee0),transparent);pointer-events:none;z-index:0}
  .lp .lpcine .cin{position:relative;max-width:1180px;margin:0 auto;padding:110px max(16px,4vw) 60px;display:grid;grid-template-columns:minmax(0,1fr)}
  .lp .lpcine .cab{text-align:center;max-width:40em;margin:0 auto 18px}
  .lp .lpcine .cab .selo{color:var(--g)}.lp .lpcine .cab h3{color:#f9f1e6}.lp .lpcine .cab p{color:#cd9357;margin:0}
  .lp .lpcine .palco{position:sticky;top:64px;height:min(58vh,540px);display:grid;place-items:center;z-index:1;pointer-events:none;perspective:1200px}
  .lp .lpcine .palco::before{content:"";position:absolute;width:70%;height:70%;border-radius:50%;background:radial-gradient(circle,rgb(211 159 102/.22),transparent 65%);filter:blur(10px);animation:lpluz 6s ease-in-out infinite alternate}
  @keyframes lpluz{to{transform:translate(8%,-6%) scale(1.12)}}
  .lp .lpcine .passos2{position:relative;z-index:2}
  .lp .lpcine .fwrap{flex:1;min-height:0;width:100%;display:grid;place-items:center}
  .lp .lpcine .leg{display:none}
  @media (max-width:899px){
    .lp .lpcine .palco{height:calc(100svh - 76px);display:flex;flex-direction:column;align-items:center;gap:10px;padding:8px 0 14px}
    .lp .lpcine .pts{position:static!important}
    .lp .lpcine .leg{display:block;width:100%;max-width:30em;min-height:128px;background:rgb(14 8 4/.84);border:1px solid rgb(211 159 102/.5);border-radius:18px;padding:14px 18px}
    .lp .lpcine .leg.troca{animation:lpw .5s cubic-bezier(.2,.8,.2,1)}
    .lp .lpcine .leg small{display:inline-block;font-weight:800;letter-spacing:.12em;color:var(--g);font-size:12px}
    .lp .lpcine .leg h4{font:800 20px/1.15 Archivo,system-ui,sans-serif;margin:4px 0;color:#f9f1e6}.lp .lpcine .leg p{margin:0;color:#daac77;font-size:14.5px}
    .lp .lpcine .leg .tag{display:inline-block;margin-top:8px;font-size:12px;font-weight:800;color:#291910;background:linear-gradient(135deg,var(--g2),var(--g));padding:3px 10px;border-radius:999px}
    .lp .lpcine .passos2{margin-top:calc(-1 * (100svh - 76px));z-index:0}
    .lp .lpcine .pc,.lp .lpcine .pc:first-child{min-height:75svh!important;padding:0!important;align-items:flex-start!important}
    .lp .lpcine .pc:last-child{min-height:100svh!important}
    .lp .lpcine .pc>div{opacity:0!important;pointer-events:none}
  }
  .lp .lpcine .pc{min-height:82vh;display:flex;align-items:flex-end;padding-bottom:9vh}
  .lp .lpcine .pc:first-child{min-height:56vh}
  .lp .lpcine .pc>div{background:rgb(14 8 4/.84);-webkit-backdrop-filter:blur(10px);backdrop-filter:blur(10px);border:1px solid rgb(211 159 102/.2);border-radius:18px;padding:18px 20px;max-width:30em;opacity:.3;transform:translateY(18px);transition:opacity .5s,transform .6s cubic-bezier(.2,.8,.2,1),border-color .5s}
  .lp .lpcine .pc.on>div{opacity:1;transform:none;border-color:rgb(211 159 102/.55);box-shadow:0 18px 50px rgb(0 0 0/.35)}
  .lp .lpcine .pc small{display:inline-block;font-weight:800;letter-spacing:.12em;color:var(--g);font-size:12px}
  .lp .lpcine .pc h4{font:800 clamp(21px,2.6vw,30px)/1.15 Archivo,system-ui,sans-serif;margin:6px 0 6px;color:#f9f1e6}
  .lp .lpcine .pc p{margin:0;color:#daac77;font-size:15.5px}
  .lp .lpcine .pc .tag{display:inline-block;margin-top:10px;font-size:12px;font-weight:800;color:#291910;background:linear-gradient(135deg,var(--g2),var(--g));padding:3px 10px;border-radius:999px}
  .lp .fone{position:relative;width:250px;height:510px;border-radius:40px;background:#080402;box-shadow:0 0 0 7px #130c07,0 0 0 8px #47281e,0 40px 80px rgb(0 0 0/.55),0 0 90px rgb(211 159 102/.14);transform:scale(var(--fs,1)) rotateY(calc((var(--cp,.5) - .5) * -18deg)) rotateX(calc((var(--cp,.5) - .5) * 6deg));transition:transform .25s ease-out}
  .lp .fone::after{content:"";position:absolute;top:14px;left:50%;width:74px;height:20px;margin-left:-37px;border-radius:12px;background:#080402;z-index:3}
  .lp .fone .ecra{position:absolute;inset:8px;border-radius:33px;overflow:hidden;background:#f9eee0;color:#23160e;font:12px/1.35 system-ui,-apple-system,sans-serif}
  .lp .fone .ecra::after{content:"";position:absolute;inset:0;background:linear-gradient(165deg,rgb(255 255 255/.09),transparent 30%);pointer-events:none;z-index:2}
  .lp .vtl{position:absolute;inset:0;padding:42px 13px 14px;opacity:0;transform:translateY(22px) scale(.97);transition:opacity .45s,transform .6s cubic-bezier(.2,.8,.2,1);display:flex;flex-direction:column;gap:7px}
  .lp .vtl.on{opacity:1;transform:none}
  .lp .vtl.on .an{animation:lpw .55s cubic-bezier(.2,.8,.2,1) backwards;animation-delay:calc(var(--d,0) * 1ms)}
  .lp .vtl .ah{background:#4f2d22;color:#fbf5ed;margin:-42px -13px 2px;padding:40px 13px 10px}.lp .vtl .ah b{display:block;font-size:16px}.lp .vtl .ah span{font-size:11px;opacity:.85}
  .lp .vtl .chips{display:flex;gap:5px;flex-wrap:wrap}.lp .vtl .chips i{font-style:normal;font-size:10.5px;font-weight:700;padding:3px 8px;border-radius:999px;background:#f4e0c2;color:#4f2d22}.lp .vtl .chips i:first-child{background:#905c38;color:#fff}
  .lp .vtl .it{background:#fff;border:1px solid #efd5b0;border-radius:11px;padding:8px 10px;display:grid;gap:1px}.lp .vtl .it b{font-size:12px}.lp .vtl .it span{color:#7f4f33;font-size:11px}.lp .vtl .it em{font-style:normal;justify-self:start;margin-top:3px;font-size:10px;font-weight:800;color:#2d7445;background:#dff0e3;padding:1px 7px;border-radius:999px}
  .lp .vtl .it.ok{background:#eef6ef;border-color:#bfdcc6}
  .lp .vtl .hora{display:grid;grid-template-columns:44px 1fr;gap:8px;align-items:start}.lp .vtl .hora>b{font-size:12px;color:#905c38;padding-top:9px}
  .lp .vtl .tit{font:800 17px Archivo,system-ui,sans-serif;color:#4f2d22;margin:-4px 0 2px}
  .lp .vtl.ia{background:linear-gradient(180deg,#120b06,#1c120b);color:#f5e5cc}.lp .vtl.ia .tit{color:#f3ddbb}
  .lp .vtl .mic{align-self:center;position:relative;width:56px;height:56px;border-radius:50%;background:linear-gradient(135deg,#f3ddbb,#d39f66);display:grid;place-items:center;margin:4px 0}
  .lp .vtl .mic svg{width:24px;height:24px;fill:none;stroke:#291910;stroke-width:2;stroke-linecap:round}
  .lp .vtl .mic::before,.lp .vtl .mic::after{content:"";position:absolute;inset:0;border-radius:50%;border:2px solid #d39f66;animation:lpanel 1.8s ease-out infinite}.lp .vtl .mic::after{animation-delay:.9s}
  @keyframes lpanel{from{transform:scale(1);opacity:.8}to{transform:scale(1.9);opacity:0}}
  .lp .vtl .onda{display:flex;align-items:center;justify-content:center;gap:3px;height:26px}.lp .vtl .onda i{width:3px;height:100%;border-radius:3px;background:#d39f66;transform:scaleY(.25);animation:lponda .9s ease-in-out infinite alternate}
  .lp .vtl .onda i:nth-child(3n){animation-delay:-.3s}.lp .vtl .onda i:nth-child(3n+1){animation-delay:-.6s}.lp .vtl .onda i:nth-child(4n){animation-duration:.7s}
  @keyframes lponda{to{transform:scaleY(1)}}
  .lp .vtl .fala{background:rgb(255 255 255/.08);border:1px solid rgb(243 221 187/.2);border-radius:12px 12px 12px 3px;padding:8px 10px;font-size:11.5px;color:#f5e5cc}
  .lp .vtl .fala .w2{display:inline-block}.lp .vtl.on .fala .w2{animation:lpw .35s backwards;animation-delay:calc(var(--d,0) * 1ms)}
  .lp .vtl .prev{background:#fbf5ed;color:#23160e;border-radius:12px;padding:9px 10px;display:grid;gap:4px}.lp .vtl .prev b{font-size:12px}.lp .vtl .prev span{font-size:11px;display:flex;gap:6px;align-items:center}.lp .vtl .prev span::before{content:"✓";display:grid;place-items:center;width:14px;height:14px;border-radius:50%;background:#2d7445;color:#fff;font-size:9px;font-weight:900}
  .lp .vtl .prev u{text-decoration:none;text-align:center;margin-top:3px;background:#905c38;color:#fff;font-weight:800;border-radius:8px;padding:6px}
  .lp .vtl.blq{background:radial-gradient(120% 70% at 50% 0%,#4f2d22,#120b06);color:#f9f1e6;align-items:stretch}
  .lp .vtl.blq .rel{text-align:center;font:300 52px/1 system-ui,sans-serif;margin-top:16px}.lp .vtl.blq .dia{text-align:center;font-size:12px;opacity:.8;margin-bottom:14px}
  .lp .vtl .nt{background:rgb(251 247 241/.9);color:#23160e;border-radius:14px;padding:9px 11px;display:grid;grid-template-columns:26px 1fr;gap:3px 9px;box-shadow:0 8px 20px rgb(0 0 0/.25)}
  .lp .vtl .nt i{grid-row:span 2;width:26px;height:26px;border-radius:7px;background:#4f2d22;-webkit-mask:none}.lp .vtl .nt b{font-size:11px}.lp .vtl .nt b small{font-weight:500;opacity:.6;margin-left:4px}.lp .vtl .nt span{font-size:11.5px}
  .lp .vtl.on .nt{animation:lpdesce .7s cubic-bezier(.2,1.2,.3,1) backwards;animation-delay:calc(var(--d,0) * 1ms)}
  @keyframes lpdesce{from{opacity:0;transform:translateY(-40px) scale(.94)}}
  .lp .lpcine .pts{position:absolute;bottom:-4px;left:0;right:0;display:flex;justify-content:center;gap:6px;align-items:center}
  .lp .lpcine .pts i{width:7px;height:7px;border-radius:999px;background:rgb(243 221 187/.3);transition:width .35s,background .35s}.lp .lpcine .pts i.on{width:22px;background:var(--g)}
  .lp .lpcine .pts em{font-style:normal;font-size:11px;color:#ac7341;margin-left:8px}
  .lp.anim section.bl:not(#lp-planos) h3,.lp.anim section.bl:not(#lp-planos) .lead,.lp.anim section.bl:not(#lp-planos) .card{opacity:0;transform:translateY(26px);transition:opacity .7s ease,transform .8s cubic-bezier(.2,.8,.2,1);transition-delay:calc(var(--ri,0) * 90ms)}
  .lp.anim section.bl .vis{opacity:1!important;transform:none!important}
  @media (min-width:900px){
    .lp .lpcine .cin{grid-template-columns:minmax(0,1fr) minmax(0,1fr);column-gap:40px}
    .lp .lpcine .cab{grid-column:1/-1}
    .lp .lpcine .palco{grid-column:2;grid-row:2;align-self:start;top:calc(50vh - 290px);height:580px;display:flex;flex-direction:column}
    .lp .lpcine .passos2{grid-column:1;grid-row:2}
    .lp .lpcine .pc{min-height:92vh;align-items:center;padding-bottom:0}.lp .lpcine .pc:first-child{min-height:80vh}.lp .lpcine .pc:last-child{min-height:calc(50vh + 330px);align-items:flex-start;padding-top:calc(50vh - 200px)}
    .lp .lpcine .pc>div{background:transparent;border-color:transparent;backdrop-filter:none;-webkit-backdrop-filter:none;padding-left:22px;border-left:3px solid rgb(211 159 102/.2);border-radius:0}
    .lp .lpcine .pc.on>div{border-color:transparent;border-left-color:var(--g);box-shadow:none}
    .lp .lpcine .pc p{font-size:17px}
  }
  @media (prefers-reduced-motion:reduce){
    .lp .hero h2 .w,.lp .hero .selo,.lp .hero p,.lp .hero .ctas,.lp .vtl.on .an,.lp .vtl.on .fala .w2,.lp .vtl.on .nt,.lp .lpcine .palco::before,.lp .vtl .mic::before,.lp .vtl .mic::after,.lp .vtl .onda i{animation:none!important}
    .lp .hero>div{transform:none;opacity:1}.lp .vtl,.lp .lpcine .pc>div,.lp .fone{transition:none}.lp .fone{transform:scale(var(--fs,1))}.lp .vtl .onda i{transform:scaleY(.6)}
  }

  /* v2: mais leve no celular (sem desfoques nem giro 3D), centralizado, menos rolagem e transições suaves nos dois sentidos */
  @keyframes lpw{from{opacity:0;transform:translate3d(0,.45em,0)}}
  .lp .lpcine .palco::before{animation:none;filter:none;background:radial-gradient(circle,rgb(211 159 102/.2),transparent 62%)}
  .lp .fone{transform:scale(var(--fs,1));transition:none;box-shadow:0 0 0 7px #130c07,0 0 0 8px #47281e,0 26px 50px rgb(0 0 0/.5);contain:layout paint}
  .lp .fone .ecra{transform:translateZ(0)}
  .lp .vtl{transform:translate3d(0,28px,0) scale(.98);transition:opacity .5s ease,transform .65s cubic-bezier(.22,.8,.24,1)}
  .lp .vtl.antes{transform:translate3d(0,-28px,0) scale(.98)}
  .lp .vtl.on{opacity:1;transform:none}
  .lp .vtl .an,.lp .vtl .fala .w2{opacity:0;transform:translate3d(0,12px,0);transition:opacity .35s ease,transform .45s cubic-bezier(.22,.8,.24,1)}
  .lp .vtl .nt{opacity:0;transform:translate3d(0,-24px,0) scale(.96);transition:opacity .4s ease,transform .55s cubic-bezier(.2,1.2,.3,1)}
  .lp .vtl.antes .an,.lp .vtl.antes .fala .w2{transform:translate3d(0,-12px,0)}
  .lp .vtl.on .an,.lp .vtl.on .fala .w2,.lp .vtl.on .nt{opacity:1;transform:none;animation:none!important;transition-delay:calc(var(--d,0) * .7ms)}
  .lp .lpcine .pts i{transition:width .4s cubic-bezier(.22,.8,.24,1),background .4s}
  .lp .lpcine .fwrap{position:relative;display:block}
  .lp .fone{position:absolute;left:50%;top:50%;margin:-255px 0 0 -125px}
  @keyframes lpleg{from{opacity:0;transform:translate3d(0,10px,0)}}
  @media (min-width:900px){
    .lp .lpcine .pc{min-height:64vh}.lp .lpcine .pc:first-child{min-height:58vh}
    .lp .lpcine .pc>div{transition:opacity .5s ease,transform .6s cubic-bezier(.22,.8,.24,1),border-color .5s}
  }
  @media (min-width:900px) and (hover:hover){.lp .fone{transform:scale(var(--fs,1)) rotateY(calc((var(--cp,.5) - .5) * -10deg));transition:transform .35s ease-out}}
  @media (max-width:899px){
    .lp .lpcine .cin{padding:84px 16px 40px}
    .lp .lpcine .cab{margin-bottom:6px}
    .lp .lpcine .palco{justify-content:center;gap:12px;padding:10px 0 18px}
    .lp .lpcine .fwrap{flex:1 1 0;min-height:0}
    .lp .lpcine .pts{justify-content:center}
    .lp .lpcine .leg{text-align:center;margin:0 auto;max-width:420px;min-height:122px;display:grid;align-content:center;justify-items:center;background:#120b06;-webkit-backdrop-filter:none;backdrop-filter:none;box-shadow:0 10px 30px rgb(0 0 0/.35)}
    .lp .lpcine .leg.troca{animation:lpleg .45s cubic-bezier(.22,.8,.24,1)}
    .lp .lpcine .pc>div{-webkit-backdrop-filter:none!important;backdrop-filter:none!important;transition:none!important}
    .lp .lpcine .pc,.lp .lpcine .pc:first-child{min-height:44svh!important}
    .lp .lpcine .pc:first-child{min-height:30svh!important}
    .lp .lpcine .pc:last-child{min-height:72svh!important}
  }
  @media (prefers-reduced-motion:reduce){.lp .vtl,.lp .vtl .an,.lp .vtl .nt,.lp .vtl .fala .w2{transition:none!important}.lp .lpcine .leg.troca{animation:none}}
  #verifbar{position:sticky;top:0;z-index:6;background:var(--note,#f6e4ca);color:var(--ink,#23160e);font-size:14px;padding:8px max(16px,env(safe-area-inset-left,0px));display:flex;gap:10px;align-items:center;justify-content:center;flex-wrap:wrap}
  #verifbar button{border:1px solid var(--line,#dfb786);background:var(--card,#fbf5ed);border-radius:8px;min-height:34px;padding:0 10px;font-weight:700;color:inherit}`;
  const st=document.createElement('style');st.textContent=css;document.head.appendChild(st);

  const tela=document.createElement('div');tela.id='auth';tela.setAttribute('role','dialog');tela.setAttribute('aria-label','Entrar no VetCamp');
  tela.innerHTML=`<div class="lp" id="lp"><header class="lpbar"><span class="lpcav" aria-hidden="true"></span><a class="lpmarca" href="#lp-topo" data-lptopo><i class="lpsome" aria-hidden="true"></i><span class="lpsome">VetCamp</span></a><nav class="lplinks" aria-label="Seções"><a class="lpsome" href="#lp-recursos">Recursos</a><a class="lpsome" href="#lp-publico">Para quem</a><a class="lpsome" href="#lp-como">Como funciona</a><a class="lpsome" href="#lp-planos">Planos</a></nav><a class="lpplan lpsome" href="#lp-planos">Planos</a><button type="button" class="bt vazio" data-lp="entrar">Entrar</button><button type="button" class="bt cheio" data-lp="criar">Cadastre-se</button></header><div class="hero" id="lp-topo"><div><span class="selo">Prontuário veterinário de campo</span><h2>O cuidado com seus animais, organizado do pasto ao prontuário.</h2><p>O VetCamp reúne atendimentos, vacinas, reprodução, fotos e financeiro de grandes animais, principalmente equinos, em um só lugar, no celular e no computador.</p><div class="ctas"><button type="button" class="bt cheio gr" data-lp="criar">Criar minha conta</button><button type="button" class="bt vazio gr" data-lp="entrar">Já tenho conta</button></div></div></div><section class="lpcine" id="lp-acao" aria-label="O VetCamp em ação"><div class="cin"><div class="cab"><span class="selo">O VetCamp em ação</span><h3>Um dia de trabalho, do pasto ao prontuário</h3><p>Role a página e acompanhe.</p></div><div class="palco"><div class="fwrap" aria-hidden="true"><div class="fone"><div class="ecra"><div class="vtl on" data-t="0"><div class="ah"><b>Estrela</b><span>Égua · Mangalarga Marchador · 6 anos</span></div><div class="chips an" style="--d:80"><i>Atendimentos</i><i>Vacinas</i><i>Reprodução</i><i>Fotos</i></div><div class="it an" style="--d:200"><b>Atendimento</b><span>Claudicação no anterior direito · conduta e retorno</span></div><div class="it an" style="--d:340"><b>Vacina · Influenza</b><span>Reforço já agendado</span><em>em 30 dias</em></div><div class="it an" style="--d:480"><b>Fotos da lesão</b><span>Primeira e última foto lado a lado</span></div><div class="it ok an" style="--d:620"><b>Salvo no aparelho</b><span>Sem internet? Sincroniza quando voltar</span></div></div><div class="vtl" data-t="1"><div class="tit an">Hoje</div><div class="hora an" style="--d:120"><b>07:30</b><div class="it"><b>Haras Boa Vista</b><span>Vacinação do lote · 12 animais</span></div></div><div class="hora an" style="--d:260"><b>10:00</b><div class="it"><b>Fazenda Santa Rita</b><span>Controle folicular · 3 éguas</span></div></div><div class="hora an" style="--d:400"><b>14:30</b><div class="it"><b>Retorno · Estrela</b><span>Reavaliar claudicação</span></div></div><div class="it ok an" style="--d:540"><b>Orçamento enviado</b><span>Pronto para o cliente aprovar</span></div></div><div class="vtl ia" data-t="2"><div class="tit an">Estagiário IA</div><div class="mic an" style="--d:80"><svg viewBox="0 0 24 24"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg></div><div class="onda"><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i></div><div class="fala"><span class="w2" style="--d:300">Égua</span> <span class="w2" style="--d:370">Estrela,</span> <span class="w2" style="--d:440">claudicação</span> <span class="w2" style="--d:510">grau</span> <span class="w2" style="--d:580">dois</span> <span class="w2" style="--d:650">no</span> <span class="w2" style="--d:720">anterior</span> <span class="w2" style="--d:790">direito,</span> <span class="w2" style="--d:860">anti-inflamatório</span> <span class="w2" style="--d:930">por</span> <span class="w2" style="--d:1000">cinco</span> <span class="w2" style="--d:1070">dias</span> <span class="w2" style="--d:1140">e</span> <span class="w2" style="--d:1210">retorno</span> <span class="w2" style="--d:1280">em</span> <span class="w2" style="--d:1350">uma</span> <span class="w2" style="--d:1420">semana.</span></div><div class="prev an" style="--d:1500"><b>Prévia do atendimento</b><span>Anamnese e exame</span><span>Conduta e prescrição</span><span>Retorno em 7 dias</span><u>Conferir e salvar</u></div></div><div class="vtl blq" data-t="3"><div class="rel">07:00</div><div class="dia">segunda-feira</div><div class="nt" style="--d:150"><i></i><b>VetCamp<small>agora</small></b><span>Reforço da vacina de Estrela amanhã.</span></div><div class="nt" style="--d:450"><i></i><b>VetCamp<small>agora</small></b><span>3 visitas na agenda de hoje.</span></div></div></div></div></div><div class="pts" aria-hidden="true"><i class="on"></i><i></i><i></i><i></i><em>telas ilustrativas</em></div><div class="leg" aria-hidden="true"></div></div><div class="passos2"><div class="pc on"><div><small>01</small><h4>Cada animal com a história completa</h4><p>Atendimentos, vacinas, reprodução e fotos numa ficha só, no celular. Funciona até sem internet.</p></div></div><div class="pc"><div><small>02</small><h4>O seu dia organizado</h4><p>Agenda por propriedade, com o que fazer em cada visita, e orçamento pronto para enviar ao cliente.</p></div></div><div class="pc"><div><small>03</small><h4>Você fala, o Estagiário IA organiza</h4><p>Dite o atendimento e ele monta a prévia com anamnese, conduta e retorno. Nada é salvo sem você conferir.</p><span class="tag">Pro e Clínica</span></div></div><div class="pc"><div><small>04</small><h4>Nenhuma data passa em branco</h4><p>Lembretes de vacina, retorno e agenda no celular, até com o aplicativo fechado.</p></div></div></div></div></section><section class="bl" id="lp-recursos"><h3>Tudo o que o atendimento a campo precisa</h3><p class="lead">Ferramentas pensadas para a rotina de quem trabalha com grandes animais, principalmente equinos.</p><div class="grade tres"><div class="card"><span class="ic"><svg viewBox="0 0 24 24"><rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9 3v3h6V3M9 11h6M9 15h4"/></svg></span><h4>Prontuário completo</h4><p>Histórico de cada animal com anamnese, exame clínico, evolução, prescrições e documentos em PDF.</p></div><div class="card"><span class="ic"><i class="icm im-seringa lpvac" aria-hidden="true"></i></span><h4>Vacinas e vermifugação</h4><p>Calendário sanitário com avisos de reforço e controle de carência de medicamentos.</p></div><div class="card"><span class="ic"><svg viewBox="0 0 24 24"><path d="M12 21s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 11c0 5.6-7 10-7 10z"/></svg></span><h4>Reprodução</h4><p>Controle de ciclos, coberturas, diagnóstico de gestação, previsão de parto e exame andrológico.</p></div><div class="card"><span class="ic"><svg viewBox="0 0 24 24"><path d="M4 7h3l2-3h6l2 3h3v12H4z"/><circle cx="12" cy="13" r="3.5"/></svg></span><h4>Fotos do atendimento</h4><p>Registre a evolução de feridas e lesões e compare a primeira com a última foto.</p></div><div class="card"><span class="ic"><svg viewBox="0 0 24 24"><path d="M3 6h18v12H3z"/><circle cx="12" cy="12" r="2.5"/><path d="M6 9v.01M18 15v.01"/></svg></span><h4>Financeiro e orçamentos</h4><p>Orçamentos, faturas, despesas e o custo de cada animal, prontos para enviar ao cliente.</p></div><div class="card"><span class="ic"><svg viewBox="0 0 24 24"><circle cx="9" cy="8" r="3"/><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6"/><circle cx="17" cy="9" r="2.4"/><path d="M16 14c2.8 0 5 2.2 5 5"/></svg></span><h4>Equipe e clínica</h4><p>Trabalhe em conjunto com veterinários, estagiários e equipe financeira. Você define as permissões de cada integrante, e cada um acessa e altera somente o que for autorizado.</p></div></div></section><div class="faixa f1"><section class="bl publico" id="lp-publico"><h3>Feito para quem vive o campo</h3><p class="lead">Um prontuário pensado 100% para o veterinário de grandes animais, principalmente equinos.</p><div class="grade"><div class="card"><span class="ic"><i class="lpcab" aria-hidden="true"></i></span><h4>Veterinários de grandes animais</h4><p>Para atendimentos em haras, fazendas e propriedades.</p><ul><li>Fichas clínicas e receituário</li><li>Agenda e lembretes do dia</li><li>Orçamentos e cobrança por cliente</li></ul></div></div></section></div><section class="bl" id="lp-como"><h3>Como funciona</h3><p class="lead">Comece em poucos minutos.</p><div class="grade tres passos"><div class="card"><h4>Crie sua conta</h4><p>Com e-mail e senha ou com a sua conta Google.</p></div><div class="card"><h4>Configure a sua clínica</h4><p>Seus dados, preços e a sua equipe, se tiver.</p></div><div class="card"><h4>Cadastre os animais</h4><p>E acompanhe tudo no celular, até com o aplicativo fechado recebendo alertas.</p></div></div></section><div class="faixa f2"><section class="bl"><div class="grade tres"><div class="card"><span class="ic"><svg viewBox="0 0 24 24"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg></span><h4>Dados protegidos</h4><p>Cada conta acessa somente os próprios dados, guardados na nuvem com acesso protegido.</p></div><div class="card"><span class="ic"><svg viewBox="0 0 24 24"><rect x="7" y="2" width="10" height="20" rx="2"/><path d="M11 18h2"/></svg></span><h4>No celular e no computador</h4><p>Instale na tela de início do celular e use também no computador, com tudo sincronizado.</p></div><div class="card"><span class="ic"><svg viewBox="0 0 24 24"><path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4zM10 21h4"/></svg></span><h4>Alertas no horário certo</h4><p>Lembretes de atendimentos, vacinas e tarefas do dia direto no seu celular.</p></div></div></section></div><section class="bl lpprecos" id="lp-planos"><h3>Planos</h3><p class="lpsub">Essencial e Pro com <b>14 dias grátis</b>. Carregando os planos…</p></section><div class="final"><h3>Pronto para organizar o seu plantel?</h3><p>Crie sua conta e comece a registrar seus atendimentos hoje mesmo.</p><div class="ctas" style="justify-content:center"><button type="button" class="bt cheio gr" data-lp="criar">Cadastre-se</button><button type="button" class="bt vazio gr" data-lp="entrar">Entrar</button></div></div><footer><span>© VetCamp · Prontuário veterinário</span><a href="privacidade.html" target="_blank" rel="noopener">Política de privacidade</a></footer></div><div class="acena" aria-hidden="true">
<div class="frase"><b>Menos caderno, mais controle no campo.</b><span>Pare de perder informação em anotações soltas, planilhas e mensagens. Com o VetCamp, cada animal tem a história completa na palma da mão.</span><ul><li><strong>Veterinário:</strong> chegue na propriedade sabendo todo o histórico, prescreva e já envie o orçamento.</li><li><strong>Haras e fazenda:</strong> vacinas, reprodução e o custo de cada animal sem depender de planilha.</li><li><strong>Para os dois:</strong> lembretes no celular para nenhuma data passar em branco.</li></ul></div></div><div class="ab"><button type="button" class="voltalp" id="a_voltalp">← Conhecer o VetCamp</button><div class="alogo" aria-hidden="true"></div><h1>VetCamp</h1><p class="sub">Prontuário veterinário · grandes animais, principalmente equinos</p><div id="a_carr" role="status"><div class="vcl"><div class="vcl-pista" aria-hidden="true"><span class="vcl-cav"></span><span class="vcl-grama"></span></div><div class="vcl-pts" aria-hidden="true"><i></i><i></i><i></i><i></i></div><p>Entrando na sua conta…</p></div></div>
   <div class="msg" id="a_msg" role="status"></div>
   <div class="volta" id="a_volta" hidden><img id="a_vfoto" alt=""><b id="a_vnome"></b><span id="a_vmail"></span><button type="button" class="ok2" id="a_vbtn">Continuar</button><button type="button" class="lnk" id="a_outra">Usar outra conta</button></div>
   <button type="button" class="gbtn" id="a_google"><svg viewBox="0 0 48 48" width="20" height="20" aria-hidden="true"><path fill="#F2C07B" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg><span id="a_gtxt">Entrar com Google</span><i class="ultimo" data-ult="google" hidden>Último usado</i></button>
   <div class="ou"><span>ou</span></div>
   <button type="button" class="gbtn ebtn" id="a_ebtn"><svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/></svg><span>Continuar com e-mail</span><i class="ultimo" data-ult="senha" hidden>Último usado</i></button>
   <form id="a_form" novalidate hidden>
    <label id="l_nome" hidden>Seu nome<input id="a_nome" autocomplete="name" placeholder="Como quer ser chamado(a)"></label>
    <label>E-mail<input id="a_email" type="email" autocomplete="email" inputmode="email" required></label>
    <label id="l_senha">Senha<input id="a_senha" type="password" autocomplete="current-password" required minlength="6" maxlength="128"></label>
    <label id="l_senha2" hidden>Repita a senha<input id="a_senha2" type="password" autocomplete="new-password"></label>
    <button class="ok2" id="a_ok">Entrar</button>
    <button type="button" class="lnk" id="a_esq">Esqueci minha senha</button>
   </form>
   <p class="troca" id="a_troca"><span id="a_trtx">Ainda não tem conta?</span> <button type="button" class="lnk" data-m="criar" id="a_trbt">Criar conta</button></p>
   <p class="rod">Ao criar conta você concorda com a <a href="privacidade.html" target="_blank" rel="noopener">política de privacidade</a>.</p></div>`;
  const montar=()=>{document.body.appendChild(tela);
    // usa a mesma logo da barra do app
    const lg=document.querySelector('.top .logo');if(lg){const m=getComputedStyle(lg).webkitMaskImage||getComputedStyle(lg).maskImage;if(m&&m!=='none')tela.style.setProperty('--logo',m)}};
  if(document.body)montar();else document.addEventListener('DOMContentLoaded',montar);
  const $=id=>document.getElementById(id);
  let modo='entrar',recuperar=false;
  const msg=(t,tipo='err')=>{const m=$('a_msg');m.textContent=t||'';m.className='msg'+(t?' on '+tipo:'')};
  const ERROS={'auth/invalid-email':'E-mail inválido. Confira se digitou certo.','auth/missing-email':'Digite seu e-mail.','auth/user-not-found':'E-mail ou senha incorretos.','auth/wrong-password':'E-mail ou senha incorretos.','auth/invalid-credential':'E-mail ou senha incorretos.','auth/invalid-login-credentials':'E-mail ou senha incorretos.',
    'auth/email-already-in-use':'Já existe uma conta com este e-mail. Toque em Entrar.','auth/weak-password':'A senha precisa ter pelo menos 6 caracteres.','auth/too-many-requests':'Muitas tentativas. Espere alguns minutos e tente de novo.','auth/network-request-failed':'Sem internet. Conecte e tente de novo.','auth/missing-password':'Digite sua senha.',
    'auth/operation-not-allowed':'O login com Google ainda não foi ligado no Firebase (Authentication › Método de login › Google).','auth/unauthorized-domain':'O login com Google ainda não foi liberado neste endereço.','auth/firebase-app-check-token-is-invalid':'A verificação de segurança deste endereço ainda não foi liberada.',
    'auth/account-exists-with-different-credential':'Já existe uma conta com este e-mail usando senha. Entre com e-mail e senha.','auth/popup-blocked':'O navegador bloqueou a janela do Google. Tente de novo.','auth/web-storage-unsupported':'Este navegador está bloqueando o login. Desative a navegação privada e tente de novo.'};
  const traduz=e=>ERROS[e&&e.code]||('Não foi possível concluir ('+((e&&e.code)||'erro')+').');
  const vcTela=()=>{if(tela.hidden)return;VC.pag(tela.classList.contains('lp-on')?'inicio':modo==='criar'?'cadastro':'login')};
  function setModo(m){modo=m;recuperar=false;if(m==='criar')VC.ev('cadClique');setTimeout(vcTela,0);
    tela.querySelectorAll('[data-m]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.m===m));
    $('l_nome').hidden=$('l_senha2').hidden=m!=='criar';$('l_senha').hidden=false;$('a_esq').hidden=m!=='entrar';
    $('a_senha').autocomplete=m==='criar'?'new-password':'current-password';$('a_ok').textContent=m==='criar'?'Criar conta':'Entrar';$('a_gtxt').textContent=m==='criar'?'Criar conta com Google':'Entrar com Google';msg('');
    const l=lerL();abrirEmail(m==='criar'||emailAberto||!!(l&&l.prov==='senha'));
    $('a_trtx').textContent=m==='criar'?'Já tem conta?':'Ainda não tem conta?';$('a_trbt').textContent=m==='criar'?'Entrar':'Criar conta';$('a_trbt').dataset.m=m==='criar'?'entrar':'criar'}
  // e-mail e senha ficam guardados atrás de um botão: o caminho principal é o Google
  let emailAberto=false;
  function abrirEmail(on){emailAberto=!!on;$('a_form').hidden=!on;$('a_ebtn').hidden=!!on}
  tela.addEventListener('click',e=>{const b=e.target.closest('[data-m]');if(b)setModo(b.dataset.m)});
  // apresentação: aparece para quem ainda não tem conta lembrada neste aparelho
  const abrirLogin=m=>{tela.classList.remove('lp-on');setModo(m);tela.scrollTop=0;setTimeout(()=>{try{(m==='criar'?$('a_nome'):($('a_email').value?$('a_senha'):$('a_email'))).focus()}catch(e){}},50)};
  const abrirLp=()=>{tela.classList.add('lp-on');tela.scrollTop=0;vcTela()};
  new MutationObserver(vcTela).observe(tela,{attributes:true,attributeFilter:['class','hidden']});
  // quem começa a preencher o cadastro (só marca que começou; nada do que foi digitado sai do aparelho)
  tela.addEventListener('input',e=>{if(modo==='criar'&&e.target.closest('#a_nome,#a_email,#a_senha,#a_senha2'))VC.ev('cadInicio')});
  tela.addEventListener('click',e=>{if(modo==='criar'&&e.target.closest('#a_google'))VC.ev('cadInicio')});
  try{window.vcVitrine&&window.vcVitrine()}catch(e){}

  // nível 3: palavras do título entram uma a uma; blocos surgem ao rolar; o celular em cena troca de tela conforme a rolagem
  try{const h2=tela.querySelector('.lp .hero h2');if(h2&&!h2.querySelector('.w')){h2.innerHTML=h2.textContent.trim().split(/\s+/).map((w,i)=>'<span class="w" style="--i:'+i+'">'+w.replace(/[&<>]/g,'')+'</span>').join(' ')}}catch(e){}
  try{if(window.IntersectionObserver&&!matchMedia('(prefers-reduced-motion: reduce)').matches){const lpEl=tela.querySelector('.lp');lpEl.classList.add('anim');
    const io=new IntersectionObserver(es=>es.forEach(x=>{if(x.isIntersecting){x.target.classList.add('vis');io.unobserve(x.target)}}),{root:tela,threshold:.12});
    tela.querySelectorAll('.lp section.bl:not(#lp-planos) h3,.lp section.bl:not(#lp-planos) .lead,.lp section.bl:not(#lp-planos) .card').forEach(el=>{const irm=[...el.parentElement.children].indexOf(el);el.style.setProperty('--ri',el.classList.contains('card')?irm%3:0);io.observe(el)})}}catch(e){}
  function cine(){const c=tela.querySelector('.lpcine');if(!c||!tela.classList.contains('lp-on'))return;if(!c.dataset.at){c.dataset.at='x'}
    const h=tela.querySelector('.lp .hero');if(h)h.style.setProperty('--hp',Math.min(1,Math.max(0,tela.scrollTop/(h.offsetHeight*.85))).toFixed(3));
    const pcs=[...c.querySelectorAll('.pc')],lim=tela.clientHeight*.62;let at=0;pcs.forEach((p,i)=>{if(p.firstElementChild.getBoundingClientRect().top<lim)at=i});
    if(c.dataset.at!==String(at)){c.dataset.at=at;pcs.forEach((p,i)=>p.classList.toggle('on',i===at));c.querySelectorAll('.vtl').forEach((x,i)=>{x.classList.toggle('on',i===at);x.classList.toggle('antes',i<at)});c.querySelectorAll('.pts i').forEach((x,i)=>x.classList.toggle('on',i===at));const lg=c.querySelector('.leg');if(lg){lg.innerHTML=pcs[at].firstElementChild.innerHTML;lg.classList.remove('troca');void lg.offsetWidth;lg.classList.add('troca')}}
    if(innerWidth>=900){const r=c.getBoundingClientRect(),cp=Math.min(1,Math.max(0,-r.top/Math.max(1,r.height-tela.clientHeight)));c.style.setProperty('--cp',cp.toFixed(2))}
    const pal=c.querySelector('.fwrap'),f=c.querySelector('.fone');if(pal&&f){const fs=Math.max(.5,Math.min(1,(pal.clientHeight-30)/528,(pal.clientWidth-24)/268));if(f.dataset.fs!==fs.toFixed(3)){f.dataset.fs=fs.toFixed(3);f.style.setProperty('--fs',fs.toFixed(3))}}}
  tela.addEventListener('click',e=>{const b=e.target.closest('[data-lp]');if(b){abrirLogin(b.dataset.lp);return}
    if(e.target.closest('#a_voltalp')){if(NO_APP){location.href='/?site=1';return}abrirLp()}
    const cic=e.target.closest('[data-lpciclo]');if(cic){const an=cic.dataset.lpciclo==='anual',sec=cic.closest('.lpprecos');sec.classList.toggle('anual',an);
      sec.querySelectorAll('[data-lpciclo]').forEach(b=>b.setAttribute('aria-pressed',b===cic));sec.querySelectorAll('[data-m][data-a]').forEach(el=>{el.textContent=an?el.dataset.a:el.dataset.m})}
    const a=e.target.closest('.lp a[href^="#lp-"]');if(a){e.preventDefault();const t=document.getElementById(a.getAttribute('href').slice(1));if(t)tela.scrollTo({top:t.offsetTop-(a.hasAttribute('data-lptopo')?t.offsetTop:64),behavior:'smooth'})}});
  // cavalinho na barra da apresentação: anda da esquerda até "Entrar" conforme a página rola (e volta ao subir)
  let cavQ=0,cavX0=null;
  function cavalinho(){cavQ=0;try{cine()}catch(e){}if(!tela.classList.contains('lp-on'))return;
    const bar=tela.querySelector('.lpbar'),cav=tela.querySelector('.lpcav'),alvo=tela.querySelector('.lpbar [data-lp=entrar]');if(!bar||!cav||!alvo)return;
    const max=tela.scrollHeight-tela.clientHeight,p=max>0?Math.min(1,Math.max(0,tela.scrollTop/max)):0;
    const w=cav.offsetWidth,ini=0,fim=Math.max(ini,alvo.offsetLeft-w-10),x=ini+(fim-ini)*p,frente=x+w;
    // indo para a direita olha para a direita; voltando (rolando para cima) vira para a esquerda
    if(cavX0!==null&&Math.abs(x-cavX0)>.5)cav.dataset.dir=x>cavX0?1:-1;cavX0=x;
    cav.style.opacity=p>0?1:0;cav.style.transform=`translateX(${x}px) scaleX(${cav.dataset.dir||1})`;
    bar.querySelectorAll('.lpsome').forEach(el=>{const r=el.getBoundingClientRect(),b0=bar.getBoundingClientRect(),l=r.left-b0.left;
      const o=r.width?1-Math.min(1,Math.max(0,(frente-l)/r.width)):1;el.style.opacity=o;el.style.visibility=o<.02?'hidden':''});
  }
  // no computador a foto da esquerda fica parada (fixa); a rodinha do mouse em cima dela também rola o login
  tela.addEventListener('wheel',e=>{if(tela.classList.contains('lp-on')||!e.target.closest('.acena'))return;tela.scrollTop+=e.deltaMode===1?e.deltaY*16:e.deltaY;e.preventDefault()},{passive:false});
  // galope: enquanto a pessoa rola, as patas trocam de quadro (9 quadros, ~18 por segundo) e param quando a rolagem para
  let galAte=0,galQ=0,galT=0,galOn=false;
  function galope(ts){const cav=tela.querySelector('.lpcav');if(!cav){galOn=false;return}
    if(ts-galT>=55){galT=ts;galQ=(galQ+1)%9;cav.style.backgroundPosition=(galQ*12.5)+'% 0'}
    if(performance.now()<galAte)requestAnimationFrame(galope);else galOn=false}
  tela.addEventListener('scroll',()=>{if(!cavQ)cavQ=requestAnimationFrame(cavalinho);galAte=performance.now()+240;if(!galOn&&tela.classList.contains('lp-on')){galOn=true;requestAnimationFrame(galope)}},{passive:true});
  addEventListener('resize',()=>{if(!cavQ)cavQ=requestAnimationFrame(cavalinho)});
  // ajusta o celular em cena logo ao abrir e sempre que a apresentação aparece
  setTimeout(cavalinho,60);new MutationObserver(()=>{if(!cavQ)cavQ=requestAnimationFrame(cavalinho)}).observe(tela,{attributes:true,attributeFilter:['class']});
  // o site de apresentação fica em / e o app em /app: no app, quem não está logado vai direto para entrar ou criar conta
  const NO_APP=/^\/app(\.html)?\/?$/.test(location.pathname);
  const querLp=()=>{if(NO_APP)return false;const l=lerL();return !(l&&l.email)};
  try{const sp=tela.querySelector('#lp-planos');if(sp&&window.IntersectionObserver){const io=new IntersectionObserver(es=>{if(es.some(x=>x.isIntersecting)&&tela.classList.contains('lp-on')){VC.ev('planos');io.disconnect()}},{threshold:.25});io.observe(sp)}}catch(e){}

  /* ---------- lembrar a conta neste aparelho ---------- */
  // Fica conectado; só pede login de novo depois de 4 dias sem abrir o VetCamp (e-mail e nome continuam salvos).
  const INATIVO=4*24*3600*1000,LK='vetcamp-lembrar';
  const lerL=()=>{try{return JSON.parse(localStorage.getItem(LK)||'null')}catch(e){return null}};
  const gravarL=o=>{try{if(o)localStorage.setItem(LK,JSON.stringify(o));else localStorage.removeItem(LK)}catch(e){}};
  const provDe=u=>(u.providerData||[]).some(p=>p&&p.providerId==='google.com')?'google':'senha';
  function lembrar(u){gravarL({uid:u.uid,email:u.email||'',nome:u.displayName||'',foto:u.photoURL||'',prov:provDe(u),verif:!!u.emailVerified,ultimo:Date.now()})}
  const tocarUso=()=>{const l=lerL();if(l&&usuario&&l.uid===usuario.uid&&l.ultimo){l.ultimo=Date.now();gravarL(l)}};
  function mostrarVolta(){
    const l=lerL(),v=$('a_volta');if(!v)return;
    tela.querySelectorAll('[data-ult]').forEach(t=>t.hidden=!(l&&l.email&&l.prov===t.dataset.ult));
    if(!l||!l.email){v.hidden=true;return}
    v.hidden=false;$('a_vnome').textContent='Olá de novo'+(l.nome?', '+l.nome.split(' ')[0]:'')+'!';$('a_vmail').textContent=l.email;
    const f=$('a_vfoto');if(l.foto&&/^https:/.test(l.foto)){f.src=l.foto;f.hidden=false}else f.hidden=true;
    $('a_vbtn').textContent=l.prov==='google'?'Continuar com Google':'Continuar';
    if(l.prov!=='google'){$('a_email').value=l.email}
  }
  let vigiaEntrando=0;
  const entrando=on=>{tela.classList.toggle('entrando',!!on);clearTimeout(vigiaEntrando);
    if(on)vigiaEntrando=setTimeout(()=>{if(tela.classList.contains('entrando')&&!(usuario&&!usuario.provisorio)){tela.classList.remove('entrando');
      msg('O login com Google não terminou. Toque em "Entrar com Google" de novo ou use "Continuar com e-mail".')}},20000)};
  // voltou da janela do Google sem concluir: para de carregar em poucos segundos
  addEventListener('visibilitychange',()=>{if(document.hidden||!tela.classList.contains('entrando'))return;clearTimeout(vigiaEntrando);
    vigiaEntrando=setTimeout(()=>{if(tela.classList.contains('entrando')&&!(usuario&&!usuario.provisorio)){tela.classList.remove('entrando');
      msg('O login com Google não terminou. Toque em "Entrar com Google" de novo ou use "Continuar com e-mail".')}},6000)});
  // sessão rápida: quem entrou nos últimos 4 dias abre direto, sem ver a tela de login
  const L0=lerL(),rapida=!!(L0&&L0.uid&&L0.ultimo&&Date.now()-L0.ultimo<INATIVO&&configurado);
  let redir=false;try{redir=sessionStorage.getItem('vetcamp-redir')==='1';sessionStorage.removeItem('vetcamp-redir')}catch(e){}
  if(rapida)tela.hidden=true;else if(redir)entrando(true);else if(querLp())tela.classList.add('lp-on');
  // tela de carregamento (cavalinho) da abertura: some quando o login ou o app já está desenhado, sem piscar telas no meio
  {const tira=()=>{const b=document.getElementById('vc-boot');if(!b)return;b.classList.add('sai');setTimeout(()=>b.remove(),200)};
   if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',tira);else tira()}
  // vindo do site: /app?criar=1 abre o cadastro; /app?entrar=1 abre o login
  let MODO0='entrar';try{const qp=new URLSearchParams(location.search);if(!rapida&&!redir&&(qp.has('criar')||qp.has('entrar'))){tela.classList.remove('lp-on');if(qp.has('criar'))MODO0='criar'}}catch(e){}

  /* ---------- Firebase ---------- */
  // links de confirmação e de nova senha trazem a pessoa de volta ao vetcamp.com.br
  const VC_ACS=()=>location.hostname==='vetcamp.com.br'?{url:'https://vetcamp.com.br/'}:undefined;
  let auth=null,fs=null,storage=null;
  let resolverPronto;const pronto=new Promise(r=>resolverPronto=r);
  let usuario=null,appIniciado=false;
  if(rapida){usuario={uid:L0.uid,email:L0.email,displayName:L0.nome,photoURL:L0.foto||null,emailVerified:!!L0.verif,providerData:[{providerId:L0.prov==='google'?'google.com':'password'}],provisorio:true};appIniciado=true}

  function iniciar(){
    if(!configurado){msg('Configuração do Firebase pendente. Preencha o arquivo firebase-config.js.','inf');$('a_ok').disabled=true;return}
    // o login com Google passa pelo próprio endereço (vetcamp.com.br/__/auth/...), sem mostrar outro endereço
    if(['vetcamp.com.br','vetcamp.web.app'].includes(location.hostname))CFG.authDomain=location.hostname;
    firebase.initializeApp(CFG);
    if(CFG.appCheckKey&&firebase.appCheck&&!DEMO){try{firebase.appCheck().activate(new firebase.appCheck.ReCaptchaV3Provider(CFG.appCheckKey),true)}catch(e){}}
    auth=firebase.auth();fs=firebase.firestore();
    if(DEMO){auth.useEmulator('http://'+location.hostname+':9099',{disableWarnings:true});fs.useEmulator(location.hostname,8080)}
    fs.settings({ignoreUndefinedProperties:true,merge:true});
    fs.enablePersistence({synchronizeTabs:true}).catch(()=>{});
    // Storage e Messaging carregam sob demanda (menos JavaScript na abertura do app): ver window.SAMVET_SDK
    auth.languageCode='pt';
    if(rapida)resolverPronto(true); // abre já com a conta guardada; o Firebase confirma a sessão em seguida
    auth.getRedirectResult().catch(err=>{entrando(false);if(err&&err.code)msg(traduz(err))});
    auth.onAuthStateChanged(async u=>{
      const l=lerL();
      if(u&&l&&l.uid===u.uid&&l.ultimo&&Date.now()-l.ultimo>INATIVO){
        // mais de 4 dias sem usar: pede o login de novo, mas mantém e-mail e nome salvos
        l.ultimo=0;gravarL(l);await auth.signOut();return}
      if(u){
        const trocou=appIniciado&&usuario&&usuario.uid!==u.uid;
        usuario=u;lembrar(u);entrando(false);
        if(trocou||(appIniciado&&!tela.hidden&&tela.dataset.reabrir==='1')){location.reload();return}
        tela.hidden=true;if(!window.vcEntrou)window.vcEntrou=Date.now();barraVerificacao();appIniciado=true;resolverPronto(true);VC.logado(true);try{localStorage.setItem('vetcamp-conta','1')}catch(e){}if(!document.getElementById('plpage'))VC.pag('app');
        try{const cr=Date.parse(u.metadata&&u.metadata.creationTime)||0,k='vetcamp-cadfim-'+u.uid;if(cr&&Date.now()-cr<15*60e3&&!localStorage.getItem(k)){localStorage.setItem(k,'1');VC.ev('cadFim',false)}}catch(e){}}
      else{
        usuario=null;entrando(false);VC.logado(false);try{localStorage.removeItem('vetcamp-conta')}catch(e){}
        if(appIniciado){tela.dataset.reabrir='1';const lv=lerL();if(lv){lv.ultimo=0;gravarL(lv)}}
        mostrarVolta();if(!appIniciado&&querLp()&&tela.dataset.reabrir!=='1')abrirLp();tela.hidden=false;if(!tela.classList.contains('lp-on'))setTimeout(()=>{try{($('a_email').value?$('a_senha'):$('a_email')).focus()}catch(e){}},50)}
    });
    addEventListener('visibilitychange',()=>{if(!document.hidden)tocarUso()});setInterval(tocarUso,600000);
  }
  const instalado=()=>matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
  const iosApp=()=>navigator.standalone===true||(instalado()&&/iPhone|iPad|iPod/.test(navigator.userAgent));
  async function entrarGoogle(dica){
    if(!auth)return;const b=$('a_google');b.disabled=true;msg('');
    const prov=new firebase.auth.GoogleAuthProvider();prov.setCustomParameters(dica?{login_hint:dica}:{prompt:'select_account'});
    const redirecionar=async()=>{try{sessionStorage.setItem('vetcamp-redir','1')}catch(e){}entrando(true);await auth.signInWithRedirect(prov)};
    try{
      // app instalado no iPhone/iPad: o redirecionamento abre numa janela do Safari separada do app e o resultado
      // não volta; a janela de login (popup) avisa o app quando termina. O redirecionamento fica só de reserva.
      await auth.signInWithPopup(prov);entrando(true)
    }catch(err){
      if(err&&['auth/popup-blocked','auth/operation-not-supported-in-environment','auth/cancelled-popup-request'].includes(err.code)){try{await redirecionar();return}catch(e2){err=e2}}
      entrando(false);
      if(err&&['auth/unauthorized-domain','auth/firebase-app-check-token-is-invalid','auth/invalid-api-key','auth/app-not-authorized'].includes(err.code))console.warn('Google login bloqueado em',location.hostname,err.code,'› Firebase › Authentication › Configurações › Domínios autorizados');
      if(!err||!['auth/popup-closed-by-user','auth/cancelled-popup-request','auth/user-cancelled'].includes(err.code))msg(traduz(err));
    }finally{b.disabled=false}
  }
  document.addEventListener('click',e=>{
    if(!e.target.closest)return;
    if(e.target.closest('#a_google'))entrarGoogle();
    else if(e.target.closest('#a_ebtn')){abrirEmail(true);try{($('a_email').value?$('a_senha'):$('a_email')).focus()}catch(_){}}
    else if(e.target.closest('#a_vbtn')){const l=lerL();if(l&&l.prov==='google')entrarGoogle(l.email);else{abrirEmail(true);$('a_email').value=(l&&l.email)||'';$('a_senha').focus()}}
    else if(e.target.closest('#a_outra')){gravarL(null);$('a_volta').hidden=true;abrirEmail(true);tela.querySelectorAll('[data-ult]').forEach(t=>t.hidden=true);$('a_email').value='';$('a_senha').value='';$('a_email').focus()}
  });
  let falhas=0,bloqueioAte=0;
  document.addEventListener('submit',async e=>{
    if(e.target.id!=='a_form')return;e.preventDefault();if(!auth)return;
    const email=$('a_email').value.trim(),senha=$('a_senha').value;
    const espera=Math.ceil((bloqueioAte-Date.now())/1000);if(espera>0){msg('Muitas tentativas. Aguarde '+espera+' s e tente de novo.');return}
    $('a_ok').disabled=true;msg('');const txtOk=$('a_ok').textContent;if(!recuperar)$('a_ok').textContent=modo==='criar'?'Criando conta…':'Entrando…';
    try{
      if(recuperar){await auth.sendPasswordResetEmail(email,VC_ACS());msg('Enviamos um link para '+email+' criar uma nova senha. Confira também a caixa de spam.','inf');recuperar=false;$('l_senha').hidden=false;$('a_ok').textContent='Entrar'}
      else if(modo==='criar'){
        const nome=$('a_nome').value.trim();
        if(!nome){msg('Digite seu nome.');return}
        if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)){msg('E-mail inválido. Confira se digitou certo.');return}
        if(senha!==$('a_senha2').value){msg('As senhas não são iguais.');return}
        const fraca=/^(.)\1+$/.test(senha)||/^(?:0?123456789?0?|12345678|87654321|senha\d*|password\d*|qwerty\d*|abc12345|vetcamp\d*)$/i.test(senha)||senha.toLowerCase()===email.toLowerCase().split('@')[0];
        if(senha.length<8||fraca){msg(senha.length<8?'Use uma senha com pelo menos 8 caracteres.':'Essa senha é fácil de adivinhar. Misture letras e números.');return}
        const r=await auth.createUserWithEmailAndPassword(email,senha);
        await r.user.updateProfile({displayName:nome});
        lembrar(r.user);
        try{await r.user.sendEmailVerification(VC_ACS())}catch(_){}
      }else await auth.signInWithEmailAndPassword(email,senha);
      if(!recuperar)entrando(true);
    }catch(err){msg(traduz(err));if(err&&/credential|password|user-not-found/.test(err.code||'')){falhas++;if(falhas>=5){bloqueioAte=Date.now()+30000*Math.min(4,falhas-4);msg('Muitas tentativas erradas. Aguarde '+Math.round((bloqueioAte-Date.now())/1000)+' s. Se esqueceu a senha, use "Esqueci minha senha".')}}}
    finally{$('a_ok').disabled=false;if($('a_ok').textContent.endsWith('…'))$('a_ok').textContent=txtOk}
  });
  document.addEventListener('click',e=>{if(e.target&&e.target.id==='a_esq'){recuperar=true;$('l_senha').hidden=true;$('a_ok').textContent='Enviar link para nova senha';msg('Digite seu e-mail e toque no botão. Você vai receber um link para criar uma nova senha.','inf')}});

  function barraVerificacao(){
    const velho=document.getElementById('verifbar');if(velho){velho._cancel=true;velho.remove()}
    if(!usuario||usuario.emailVerified||DEMO)return;
    const b=document.createElement('div');b.id='verifbar';b.setAttribute('role','region');b.setAttribute('aria-label','Confirmar e-mail');
    b.innerHTML='<span class="nbic" aria-hidden="true">✉️</span><span class="nbtx"><b>Confirme seu e-mail</b><br><span>Enviamos um link para <b></b>. Abra o e-mail e toque no link.</span></span><span class="nbbt"><button type="button" id="vb_re">Reenviar</button><button type="button" id="vb_ok">Já confirmei</button></span><button type="button" id="vb_x" class="nbx" aria-label="Fechar aviso">×</button>';
    const msg=b.querySelector('.nbtx>span');msg.querySelector('b').textContent=usuario.email;
    const fechar=()=>{if(window.vcBalaoFechar)window.vcBalaoFechar(b);else b.remove()};
    if(window.vcBalao)window.vcBalao(b,1);else document.body.prepend(b);
    b.querySelector('#vb_re').onclick=async()=>{try{await usuario.sendEmailVerification(VC_ACS());msg.textContent='Link reenviado. Confira também a caixa de spam.'}catch(e){msg.textContent=traduz(e)}};
    b.querySelector('#vb_ok').onclick=async()=>{await usuario.reload();usuario=auth.currentUser;if(usuario.emailVerified)fechar();else msg.textContent='Ainda não confirmado. Abra o link do e-mail e toque aqui de novo.'};
    b.querySelector('#vb_x').onclick=fechar;
  }

  /* ---------- interface usada pelo VetCamp ---------- */
  const iniciais=n=>{const s=String(n||'?').trim().split(/\s+/);return((s[0]||'?')[0]+((s[1]||'')[0]||'')).toUpperCase()};
  const avatar=n=>'data:image/svg+xml;base64,'+btoa(unescape(encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64"><rect width="64" height="64" rx="32" fill="#905c38"/><text x="32" y="41" font-family="Arial" font-size="26" font-weight="700" fill="#fff" text-anchor="middle">${iniciais(n)}</text></svg>`)));
  const nomeDe=u=>u.displayName||String(u.email||'').split('@')[0];
  const userNs={
    me:async()=>({id:usuario.uid,name:nomeDe(usuario),email:usuario.email,avatarUrl:usuario.photoURL||avatar(nomeDe(usuario)),color:'#905c38'}),
    id:async()=>usuario.uid,isOwner:async()=>true,canEdit:async()=>true,can:async()=>true,
    profiles:async ids=>Object.fromEntries((ids||[]).map(i=>[i,{id:i,name:i===usuario.uid?nomeDe(usuario):'',isMe:i===usuario.uid}]))};
  const nomeArquivo=n=>String(n||'arquivo').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^\w .()-]/g,'-').replace(/\s+/g,' ').trim()||'arquivo';
  const downloadsNs={save:async({filename,data})=>{filename=nomeArquivo(filename);const blob=data instanceof Blob?data:new Blob([data]);const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=filename;a.rel='noopener';a.style.display='none';document.body.appendChild(a);a.click();setTimeout(()=>{a.remove();URL.revokeObjectURL(url)},60000);return{status:'saved'}}};
  const temStorage=()=>!!(CFG.storageBucket&&CFG.storage!==false);
  const garanteStorage=async()=>{if(storage)return storage;await window.SAMVET_SDK('storage');if(!storage){storage=firebase.storage();if(DEMO)storage.useEmulator(location.hostname,9199)}return storage};
  const assetsNs=()=>temStorage()&&{upload:async blob=>{await garanteStorage();const tipo=blob.type||'application/octet-stream';const ext=(tipo.split('/')[1]||'bin').replace(/[^a-z0-9]/gi,'').slice(0,5);
    const ref=storage.ref(`users/${usuario.uid}/arquivos/${Date.now().toString(36)}-${Math.random().toString(36).slice(2,8)}.${ext}`);
    const s=await ref.put(blob,{contentType:tipo});const url=await s.ref.getDownloadURL();return{id:url,url,sizeBytes:blob.size,contentType:tipo}},
    remove:async url=>{if(/^https:\/\/firebasestorage\./.test(String(url)))await (await garanteStorage()).refFromURL(url).delete()}};
  function dictationNs(){
    const SR=window.SpeechRecognition||window.webkitSpeechRecognition;if(!SR)return null;
    let rec=null,cbs={state:[],final:[],partial:[]};const emit=(k,v)=>cbs[k].forEach(f=>{try{f(v)}catch(e){}});
    return{onState:f=>cbs.state.push(f),onFinal:f=>cbs.final.push(f),onPartial:f=>cbs.partial.push(f),
      start:()=>new Promise((ok,erro)=>{try{rec=new SR();rec.lang='pt-BR';rec.continuous=true;rec.interimResults=true;
        rec.onstart=()=>{emit('state',{state:'listening'});ok()};
        rec.onresult=ev=>{for(let i=ev.resultIndex;i<ev.results.length;i++){const t=ev.results[i][0].transcript;emit(ev.results[i].isFinal?'final':'partial',{text:t.trim()})}};
        rec.onerror=ev=>{if(ev.error==='not-allowed'){erro({code:'not_granted'})}};
        rec.onend=()=>emit('state',{state:'idle',reason:'stopped'});rec.start()}catch(e){erro({code:'unavailable'})}}),
      stop:async()=>{try{rec&&rec.stop()}catch(e){}}};
  }
  window.claude={use:async nome=>{
    if(!configurado)return null;await pronto;
    if(nome==='db')return fs;if(nome==='user')return userNs;if(nome==='downloads')return downloadsNs;
    if(nome==='assets')return assetsNs()||null;if(nome==='dictation')return dictationNs();return null}};

  window.SAMVET_AUTH={
    email:()=>usuario&&usuario.email,token:async()=>usuario?usuario.getIdToken():'',projeto:()=>CFG.projectId||'',demo:()=>DEMO,verificado:()=>!!(usuario&&(usuario.emailVerified||DEMO)),
    async sair(){
      if(!navigator.onLine&&!confirm2())return;
      try{await Promise.race([fs.waitForPendingWrites(),new Promise(r=>setTimeout(r,4000))])}catch(e){}
      const pfx='samvet-'+usuario.uid.replace(/[^A-Za-z0-9]/g,'').slice(-10)+'-';
      try{Object.keys(localStorage).filter(k=>k.startsWith(pfx)).forEach(k=>localStorage.removeItem(k))}catch(e){}
      const lv=lerL();if(lv){lv.ultimo=0;gravarL(lv)}
      await auth.signOut();try{await fs.terminate();await fs.clearPersistence()}catch(e){}location.reload()},
    async trocarSenha(){try{await auth.sendPasswordResetEmail(usuario.email,VC_ACS());return 'Enviamos um link para '+usuario.email+' criar uma nova senha.'}catch(e){return traduz(e)}},
    async reenviar(){try{await usuario.sendEmailVerification(VC_ACS());return 'Link de confirmação reenviado para '+usuario.email+'.'}catch(e){return traduz(e)}}};
  function confirm2(){const t=document.getElementById('toast');if(t){t.textContent='Você está sem internet. Conecte antes de sair, para não perder o que ainda não foi enviado.';t.classList.add('on');setTimeout(()=>t.classList.remove('on'),4000)}return false}

  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>{setModo(MODO0);iniciar()});else{setModo(MODO0);iniciar()}

  /* Android: guarda o convite de instalação para o botão "Instalar agora" da aba Conta */
  addEventListener('beforeinstallprompt',e=>{e.preventDefault();window.__instalarApp=e});
  addEventListener('appinstalled',()=>{window.__instalarApp=null});

  /* aplicativo instalável (funciona aberto mesmo com sinal fraco) */
  if('serviceWorker' in navigator&&(location.protocol==='https:'||/^(localhost|127\.0\.0\.1)$/.test(location.hostname))){const reg=()=>setTimeout(()=>navigator.serviceWorker.register('sw.js').catch(()=>{}),300);if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',reg,{once:true});else reg()}
})();
