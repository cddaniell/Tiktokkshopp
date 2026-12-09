// servidor local da função vetcampFiscal (emulador) com o emissor Focus simulado
process.env.FIRESTORE_EMULATOR_HOST='127.0.0.1:8080';process.env.FIREBASE_AUTH_EMULATOR_HOST='127.0.0.1:9099';
process.env.GCLOUD_PROJECT='demo-samvet';
const F=require('path').join(__dirname,'..')+'/';
const admin=require(F+'node_modules/firebase-admin');admin.initializeApp({projectId:'demo-samvet'});
const express=require(F+'node_modules/express');
const fiscal=require(F+'fiscal.js');
// emissor simulado
const notas={},chamadas=[];global.FOCUS={notas,chamadas,falhaUma:{}};
const realFetch=global.fetch;
global.fetch=async(url,op={})=>{
  if(!/focusnfe\.com\.br/.test(url))return realFetch(url,op);
  const u=new URL(url),met=op.method||'GET',auth=(op.headers||{}).Authorization;
  chamadas.push({met,path:u.pathname,ref:u.searchParams.get('ref'),auth,host:u.host});
  const resp=(st,j)=>({status:st,json:async()=>j});
  if(met==='POST'){const ref=u.searchParams.get('ref'),b=JSON.parse(op.body);
    if(notas[ref])return resp(422,{codigo:'already_processed',mensagem:'Nota fiscal já existe com esta referência'});
    if(/FALHA/.test(b.razao_social_tomador)&&!FOCUS.falhaUma[ref]){FOCUS.falhaUma[ref]=1;return resp(503,{});}
    if(/REJEITA/.test(b.razao_social_tomador))return resp(422,{erros:[{codigo:'E0310',mensagem:'Código de tributação inválido para o município'}]});
    notas[ref]={status:'autorizado',numero:String(100+Object.keys(notas).length),codigo_verificacao:'ABC123',data_emissao:'2026-12-09T10:00:00-03:00',url_danfse:'https://homologacao.focusnfe.com.br/danfse/'+ref+'.pdf',caminho_xml_nota_fiscal:'/arquivos/'+ref+'.xml',payload:b};
    return resp(201,notas[ref]);}
  const ref=decodeURIComponent(u.pathname.split('/').pop());
  if(met==='GET')return notas[ref]?resp(200,notas[ref]):resp(404,{});
  if(met==='DELETE'){if(!notas[ref])return resp(404,{});notas[ref].status='cancelado';return resp(200,{status:'cancelado'});}
};
const fakeFn={region:()=>({runWith:()=>({https:{onRequest:h=>h}})})};
const h=fiscal.criarFuncao(fakeFn,admin);
const app=express();app.use(express.json());
app.get('/__focus',(q,r)=>r.json({notas,chamadas}));
app.all('*',(q,r)=>h(q,r));
module.exports=app;
if(require.main===module)app.listen(5199,'127.0.0.1',()=>console.log('fiscal em 5199'));
