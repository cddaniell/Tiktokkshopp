/* VetCamp: motor do Atlas 3D.
   Empacotado por scripts/build_atlas.sh em app/public/atlas/atlas3d.js (expõe window.VCAtlas).
   Coordenadas anatômicas: o animal olha para +X (cranial), +Y é dorsal e o lado ESQUERDO do animal fica em -Z.
   u: 0 = ponta caudal, 1 = focinho; v: 0 = chão, 1 = ponto mais alto; c: -1 = direito, +1 = esquerdo (profundidade). */
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { clone as clonarComOssos } from 'three/examples/jsm/utils/SkeletonUtils.js';

const L = 2; // comprimento normalizado do animal (unidades da cena)
const COR_TIPO = { orgao: 0xc98f5a, arteria: 0xa33a2a, veia: 0x46557a, nervo: 0xe8c463, osso: 0xf2e6cc, linfo: 0x8fae6b };
const COR_PONTO = { bloqueio: 0xd1a450, auscultacao: 0x6f9fd8, percussao: 0x8fb7e8, venopuncao: 0x46557a, aplicacao: 0xb98236, palpacao: 0xf2d7a4, colheita: 0xc0623a, cirurgia: 0xa66b2e, outro: 0xfff5e1 };

let suporteWebGL = null;
function temWebGL() {
  if (suporteWebGL != null) return suporteWebGL;
  try { const c = document.createElement('canvas'); suporteWebGL = !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl'))); }
  catch (e) { suporteWebGL = false; }
  return suporteWebGL;
}

function liberar(obj) {
  obj.traverse(o => {
    if (o.geometry) o.geometry.dispose();
    const ms = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : [];
    for (const m of ms) { for (const k in m) { const v = m[k]; if (v && v.isTexture) v.dispose(); } m.dispose(); }
  });
}

function criar(el, opt = {}) {
  if (!temWebGL()) throw new Error('sem_webgl');
  const base = opt.base || 'atlas/';
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.4;
  renderer.localClippingEnabled = true;
  el.appendChild(renderer.domElement);
  renderer.domElement.className = 'atl-canvas';
  renderer.domElement.setAttribute('aria-label', 'Modelo 3D do animal. Arraste para girar, pince ou role para aproximar.');
  const rotulos = document.createElement('div'); rotulos.className = 'atl-rotulos'; el.appendChild(rotulos);

  const cena = new THREE.Scene();
  const fundo = new THREE.Color(opt.fundo || 0x13223a); cena.background = fundo;
  const camera = new THREE.PerspectiveCamera(35, 1, 0.01, 100);
  camera.position.set(0.3, 1.1, -4.2);
  const ctl = new OrbitControls(camera, renderer.domElement);
  ctl.enableDamping = true; ctl.dampingFactor = 0.12; ctl.minDistance = 0.25; ctl.maxDistance = 9; ctl.target.set(0, 0.55, 0);
  ctl.zoomToCursor = true;

  // luz de estúdio: chave quente, preenchimento frio, contraluz dourada
  cena.add(new THREE.HemisphereLight(0xfaf4ec, 0x6b5a48, 1.9));
  const chave = new THREE.DirectionalLight(0xfff2dc, 2.8); chave.position.set(2, 4, -3); cena.add(chave);
  const preench = new THREE.DirectionalLight(0xdfe8ff, 1.3); preench.position.set(-3, 2, 3); cena.add(preench);
  const contra = new THREE.DirectionalLight(0xc8894a, 1.0); contra.position.set(-1, 3, 4); cena.add(contra);
  // luz que acompanha a câmera: o lado que o veterinário está vendo fica sempre iluminado
  const frente = new THREE.DirectionalLight(0xfff6ea, 1.5); frente.position.set(0, 0.6, 1); camera.add(frente); camera.add(frente.target); frente.target.position.set(0, 0, -1); cena.add(camera);
  // chão de grama bem transparente (desenhada no próprio aparelho, sem baixar nada), some suave nas bordas
  const GRAMA_REP = 5;
  function texGrama() {
    const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
    let sem = 7; const rnd = () => (sem = (sem * 16807) % 2147483647) / 2147483647;
    g.fillStyle = 'rgba(70,110,52,.55)'; g.fillRect(0, 0, 256, 256);
    const verdes = ['#4f7a3a', '#5f8c44', '#3f6a30', '#7a9e55', '#6b8f4a'];
    for (let i = 0; i < 1400; i++) {
      const x = rnd() * 256, y = rnd() * 256, h = 4 + rnd() * 9, inc = (rnd() - 0.5) * 5;
      g.strokeStyle = verdes[(rnd() * verdes.length) | 0]; g.globalAlpha = 0.5 + rnd() * 0.5; g.lineWidth = 0.8 + rnd() * 1.2;
      g.beginPath();
      for (const dx of [0, -256, 256]) for (const dy of [0, -256, 256]) { g.moveTo(x + dx, y + dy); g.lineTo(x + dx + inc, y + dy - h); }
      g.stroke();
    }
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(GRAMA_REP, GRAMA_REP); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
  }
  function texBorda() {
    const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
    const r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, '#fff'); r.addColorStop(0.55, '#fff'); r.addColorStop(1, '#000');
    g.fillStyle = r; g.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c);
  }
  const grama = texGrama();
  const chao = new THREE.Mesh(new THREE.CircleGeometry(2.2, 64), new THREE.MeshBasicMaterial({ map: grama, alphaMap: texBorda(), transparent: true, opacity: 0.38, depthWrite: false }));
  chao.rotation.x = -Math.PI / 2; chao.position.y = 0.001; chao.renderOrder = -1; cena.add(chao);

  const loader = new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder);
  const cache = new Map();
  const carregarGLB = url => {
    if (!cache.has(url)) cache.set(url, new Promise((ok, erro) => loader.load(base + url, g => ok(g), undefined, e => erro(e))));
    return cache.get(url).then(g => clonarComOssos(g.scene));
  };

  const planos = { sag: new THREE.Plane(new THREE.Vector3(0, 0, 1), 10), tra: new THREE.Plane(new THREE.Vector3(-1, 0, 0), 10), dor: new THREE.Plane(new THREE.Vector3(0, -1, 0), 10) };
  const ativos = [];
  const atualizarPlanos = () => { ativos.length = 0; for (const k in planos) if (planos[k].constant < 9) ativos.push(planos[k]); };

  const grupo = new THREE.Group(); cena.add(grupo);
  const G = { pele: null, esqueleto: null, orgaos: new THREE.Group(), vasos: new THREE.Group(), nervos: new THREE.Group(), pontos: new THREE.Group(), paciente: new THREE.Group(), peca: null };
  for (const k of ['orgaos', 'vasos', 'nervos', 'pontos', 'paciente']) grupo.add(G[k]);
  const estado = { pele: 1, esqueleto: false, orgaos: false, vasos: false, nervos: false, pontos: false, rotulos: false, especie: null, sel: null, destaque: new Set(), filtro: null, H: 1 };
  const itens = new Map(); // id -> {def, obj, pos}
  let peleMeshes = [], sujo = true, rodando = true, pulso = 0, marcar = null;

  function prepararMateriais(raiz, tipo) {
    raiz.traverse(o => {
      if (!o.isMesh) return;
      o.frustumCulled = !o.isSkinnedMesh;
      const ms = Array.isArray(o.material) ? o.material : [o.material];
      o.material = ms.map(m => { const n = m.clone(); n.clippingPlanes = ativos; n.clipShadows = true; n.side = THREE.DoubleSide; if (tipo === 'osso') { n.color = new THREE.Color(0xf2e6cc); n.roughness = 0.55; n.metalness = 0; } return n; });
      if (o.material.length === 1) o.material = o.material[0];
    });
  }

  function normalizar(raiz, cfg) {
    raiz.rotation.set(THREE.MathUtils.degToRad(cfg.rx || 0), THREE.MathUtils.degToRad(cfg.ry || 0), THREE.MathUtils.degToRad(cfg.rz || 0));
    raiz.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(raiz, true), tam = box.getSize(new THREE.Vector3());
    const s = L / Math.max(1e-6, tam.x);
    const env = new THREE.Group(); env.add(raiz);
    env.scale.setScalar(s);
    const c = box.getCenter(new THREE.Vector3());
    env.position.set(-c.x * s, -box.min.y * s, -c.z * s);
    env.updateMatrixWorld(true);
    return { env, H: tam.y * s, W: tam.z * s };
  }

  // --- coordenadas anatômicas -> cena ---
  const ray = new THREE.Raycaster();
  const X = u => -L / 2 + u * L, Y = v => v * estado.H;
  function batidas(origem, dir) { ray.set(origem, dir); ray.near = 0; ray.far = 50; return ray.intersectObjects(peleMeshes, false); }
  // procura a pele no ponto; se o raio não acertar (calibração aproximada), tenta pontos vizinhos em espiral
  const VIZ = [[0, 0]]; for (const r of [0.006, 0.012, 0.02, 0.03, 0.045]) for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]]) VIZ.push([a * r, b * r]);
  function superficie(u, v, lado = 'E', face) {
    for (const [du, dv] of VIZ) { const s = superficie1(u + du, v + dv, lado, face); if (s) return s; }
    return null;
  }
  function superficie1(u, v, lado = 'E', face) {
    const x = X(u), y = Y(v);
    let o, d;
    if (lado === 'D') { o = new THREE.Vector3(x, y, 5); d = new THREE.Vector3(0, 0, -1); }
    else if (lado === 'M') { o = new THREE.Vector3(x, 10, 0); d = new THREE.Vector3(0, -1, 0); }
    else if (lado === 'V') { o = new THREE.Vector3(x, -1, 0); d = new THREE.Vector3(0, 1, 0); }
    else if (lado === 'Cr') { o = new THREE.Vector3(5, y, 0); d = new THREE.Vector3(-1, 0, 0); }
    else if (lado === 'Cd') { o = new THREE.Vector3(-5, y, 0); d = new THREE.Vector3(1, 0, 0); }
    else { o = new THREE.Vector3(x, y, -5); d = new THREE.Vector3(0, 0, 1); }
    if (lado === 'M' || lado === 'V') { const vz = estado.zMeio(x); o.z = vz; }
    const hs = batidas(o, d);
    if (!hs.length) return null;
    const h = hs[face === 'med' && hs[1] ? 1 : 0];
    const p = h.point.clone();
    const n = face === 'med' ? d.clone() : d.clone().negate();
    return { p, n };
  }
  // espessura local do corpo em (x,y): [zDireito, zEsquerdo]
  function espessura(x, y) {
    const a = batidas(new THREE.Vector3(x, y, -5), new THREE.Vector3(0, 0, 1)), b = batidas(new THREE.Vector3(x, y, 5), new THREE.Vector3(0, 0, -1));
    if (!a.length || !b.length) return null;
    return [b[0].point.z, a[0].point.z];
  }
  // posição anatômica: [u,v] direto; {tr:[t,h]} no tronco (t: 0 ísquio → 1 ponta do ombro; h: 0 linha ventral → 1 linha dorsal);
  // {lm:'marco', d:[du,dv]}; {entre:['a','b',k], d:[du,dv]}
  let M = {};
  function resolver(q) {
    if (!q) return null;
    if (Array.isArray(q)) return { u: q[0], v: q[1], c: q[2] };
    let u, v;
    if (q.tr) { const T = M.ombro[0] - M.isquio[0]; u = M.isquio[0] + q.tr[0] * T; v = M.ventre + q.tr[1] * (M.dorso - M.ventre); }
    else if (q.lm) { const m = M[q.lm]; if (!m) return null; u = m[0]; v = m[1]; }
    else if (q.entre) { const a = M[q.entre[0]], b = M[q.entre[1]], k = q.entre[2]; if (!a || !b) return null; u = a[0] + (b[0] - a[0]) * k; v = a[1] + (b[1] - a[1]) * k; }
    else return null;
    if (q.d) { u += q.d[0]; v += q.d[1]; }
    return { u, v, c: q.tr ? q.tr[2] : q.c };
  }
  function espMembro(x, y, lado) {
    const hs = lado === 'D' ? batidas(new THREE.Vector3(x, y, 5), new THREE.Vector3(0, 0, -1)) : batidas(new THREE.Vector3(x, y, -5), new THREE.Vector3(0, 0, 1));
    if (hs.length < 2) return hs.length ? [hs[0].point.z, hs[0].point.z] : null;
    return [hs[0].point.z, hs[1].point.z]; // [lateral, medial]
  }
  function noCorpo(u, v, c = 0, membro) {
    if (membro) { const x = X(u), y = Y(v), e = espMembro(x, y, membro); if (!e) return new THREE.Vector3(x, y, 0); const k = (1 - c) / 2; return new THREE.Vector3(x, y, e[0] + (e[1] - e[0]) * k); }
    const x = X(u), y = Y(v), e = espessura(x, y);
    if (!e) return new THREE.Vector3(x, y, 0);
    const meio = (e[0] + e[1]) / 2, meia = Math.abs(e[0] - e[1]) / 2;
    return new THREE.Vector3(x, y, meio - c * meia); // c>0 = esquerdo = -Z
  }

  function material(cor, op = 0.92) {
    return new THREE.MeshStandardMaterial({ color: cor, roughness: 0.45, metalness: 0.02, transparent: op < 1, opacity: op, clippingPlanes: ativos, side: THREE.DoubleSide, emissive: 0x000000 });
  }

  function construirEstrutura(def) {
    const cor = def.cor != null ? new THREE.Color(def.cor) : new THREE.Color(COR_TIPO[def.tipo] || COR_TIPO.orgao);
    const R = r => r * L;
    let obj;
    const T = M.ombro ? (M.ombro[0] - M.isquio[0]) : 0.5, Hn = M.ombro ? (M.dorso - M.ventre) : 0.4;
    if (def.forma === 'tubo' || def.forma === 'linha') {
      const pts = def.pts.map(q => { const r = resolver(q.em || q); if (!r) return null; return noCorpo(r.u, r.v, r.c != null ? r.c : (def.c || 0), q.membro || def.membro); }).filter(Boolean);
      if (pts.length < 2) return null;
      const curva = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
      obj = new THREE.Mesh(new THREE.TubeGeometry(curva, Math.max(24, pts.length * 16), R(def.r || 0.006), 10, false), material(cor, def.op || 0.95));
    } else {
      const g = new THREE.SphereGeometry(1, 28, 20);
      obj = new THREE.Mesh(g, material(cor, def.op || 0.9));
      const [rx, ry, rz] = def.r || [0.05, 0.05, 0.05];
      const r = resolver(def.em) || { u: def.u, v: def.v };
      if (r.u == null || isNaN(r.u)) return null;
      const pos = noCorpo(r.u, r.v, def.c != null ? def.c : (r.c || 0), def.membro);
      // tam: [fração do comprimento do tronco, fração da altura do tronco, fração da meia-largura local]
      if (def.tam) { const e = espessura(X(r.u), Y(r.v)); const meia = e ? Math.abs(e[0] - e[1]) / 2 : 0.15; obj.scale.set(def.tam[0] * T * L / 2, def.tam[1] * Hn * estado.H / 2, Math.max(0.01, def.tam[2] * meia)); }
      else obj.scale.set(R(rx), R(ry), R(rz));
      obj.position.copy(pos);
      if (def.rot) obj.rotation.set(THREE.MathUtils.degToRad(def.rot[0] || 0), THREE.MathUtils.degToRad(def.rot[1] || 0), THREE.MathUtils.degToRad(def.rot[2] || 0));
    }
    obj.userData.id = def.id; obj.renderOrder = 2;
    return obj;
  }

  const geoPino = new THREE.SphereGeometry(1, 16, 12);
  function construirPino(def, cor, raio = 0.011) {
    let s = null;
    if (def.pos) s = { p: new THREE.Vector3(def.pos[0], def.pos[1], def.pos[2]), n: new THREE.Vector3(0, 0, -1) };
    else { const r = resolver(def.em) || { u: def.u, v: def.v }; if (r.u != null) s = superficie(r.u, r.v, def.lado, def.face); }
    if (!s) return null;
    const m = new THREE.Mesh(geoPino, new THREE.MeshStandardMaterial({ color: cor, emissive: cor, emissiveIntensity: 0.35, roughness: 0.3, depthTest: true }));
    m.scale.setScalar(raio * L);
    m.position.copy(s.p).addScaledVector(s.n, raio * L * 0.6);
    m.userData.id = def.id; m.renderOrder = 5;
    // haste fina até a pele, para o pino não "flutuar"
    return m;
  }

  function limparCena() {
    for (const k of ['orgaos', 'vasos', 'nervos', 'pontos', 'paciente']) { for (const c of [...G[k].children]) { G[k].remove(c); if (c.geometry !== geoPino) c.geometry && c.geometry.dispose(); c.material && c.material.dispose(); } }
    for (const k of ['pele', 'esqueleto', 'peca']) if (G[k]) { grupo.remove(G[k]); liberar(G[k]); G[k] = null; }
    desfazerMovimento();
    itens.clear(); peleMeshes = []; estado.destaque.clear(); estado.sel = null; rotulos.innerHTML = '';
  }

  async function carregarEspecie(esp) {
    limparCena();
    estado.especie = esp.id; mov.cfg = esp.movimento || null;
    const pele = await carregarGLB(esp.pele.url);
    prepararMateriais(pele, 'pele');
    // órgãos reais (modelos escaneados) vêm no espaço bruto do esqueleto ou da pele: entram antes de normalizar e herdam o mesmo encaixe
    let orgaosGLB = null;
    if (esp.orgaos3d) { try { orgaosGLB = await carregarGLB(esp.orgaos3d.url); orgaosGLB.traverse(o => { if (o.isMesh) o.userData.orgaoReal = true; }); } catch (e) { console.warn('orgaos', e); } }
    if (orgaosGLB && esp.orgaos3d.em === 'pele') pele.add(orgaosGLB);
    const n = normalizar(pele, esp.pele);
    G.pele = n.env; estado.H = n.H; grupo.add(G.pele);
    G.pele.traverse(o => { if (o.isMesh) peleMeshes.push(o); });
    M = esp.marcos || {};
    estado.zMeio = x => { const e = espessura(x, estado.H * 0.6); return e ? (e[0] + e[1]) / 2 : 0; };
    if (esp.esqueleto) {
      try {
        const sk = await carregarGLB(esp.esqueleto.url);
        prepararMateriais(sk, 'osso');
        if (orgaosGLB && esp.orgaos3d.em === 'esqueleto') sk.add(orgaosGLB);
        const ns = normalizar(sk, esp.esqueleto);
        const a = esp.esqueleto.ajuste || {};
        const sx = a.sx || 1, sy = a.sy || 1, sz = a.sz || sx;
        ns.env.scale.multiply(new THREE.Vector3(sx, sy, sz));
        ns.env.position.x = ns.env.position.x * sx + (a.dx || 0) * L; ns.env.position.z = ns.env.position.z * sz + (a.dz || 0) * L;
        ns.env.updateMatrixWorld(true);
        const bb = new THREE.Box3().setFromObject(ns.env, true); ns.env.position.y += -bb.min.y + (a.dy || 0) * L;
        // poses: gira grupos de ossos (ex.: cabeça e pescoço) em torno de um pivô [u,v] para casar com a postura do corpo
        for (const po of esp.esqueleto.poses || []) {
          const piv = new THREE.Vector3(X(po.pivo[0]), Y(po.pivo[1]), 0);
          const R = new THREE.Matrix4().makeTranslation(piv.x, piv.y, piv.z).multiply(new THREE.Matrix4().makeRotationZ(THREE.MathUtils.degToRad(po.rot || 0))).multiply(new THREE.Matrix4().makeScale(po.esc || 1, po.esc || 1, po.esc || 1)).multiply(new THREE.Matrix4().makeTranslation(-piv.x, -piv.y, -piv.z));
          ns.env.updateMatrixWorld(true);
          ns.env.traverse(o => {
            if (!o.isMesh || !po.malhas.includes(o.name)) return;
            const mundo = R.clone().multiply(o.matrixWorld);
            o.matrixAutoUpdate = false; o.matrix.copy(new THREE.Matrix4().copy(o.parent.matrixWorld).invert().multiply(mundo)); o.matrixWorldNeedsUpdate = true;
          });
        }
        G.esqueleto = ns.env; grupo.add(G.esqueleto);
      } catch (e) { console.warn('esqueleto', e); }
    }
    // tira os órgãos reais de dentro da pele/esqueleto e põe na camada Órgãos, mantendo a posição no mundo
    const malhas = {};
    if (orgaosGLB) { grupo.updateMatrixWorld(true); const ms = []; orgaosGLB.traverse(o => { if (o.isMesh) ms.push(o); }); for (const m of ms) { G.orgaos.attach(m); malhas[m.name] = m; } if (orgaosGLB.parent) orgaosGLB.parent.remove(orgaosGLB); }
    for (const d of esp.estruturas || []) {
      let o;
      if (d.forma === 'malha') { o = malhas[d.malha]; if (!o) continue; o.material = material(new THREE.Color(d.cor != null ? d.cor : (COR_TIPO[d.tipo] || COR_TIPO.orgao)), d.op || 0.95); o.userData.id = d.id; o.renderOrder = 2; }
      else o = construirEstrutura(d);
      if (!o) continue;
      const alvo = d.tipo === 'arteria' || d.tipo === 'veia' || d.tipo === 'linfo' ? G.vasos : d.tipo === 'nervo' ? G.nervos : G.orgaos;
      if (o.parent !== alvo) alvo.add(o); itens.set(d.id, { def: d, obj: o, grupo: alvo === G.vasos ? 'vasos' : alvo === G.nervos ? 'nervos' : 'orgaos' });
    }
    for (const d of esp.pontos || []) {
      const o = construirPino(d, COR_PONTO[d.tipo] || COR_PONTO.outro); if (!o) continue;
      G.pontos.add(o); itens.set(d.id, { def: d, obj: o, grupo: 'pontos' });
    }
    aplicarCamadas(); enquadrar(); sujo = true;
    return { H: estado.H, semPonto: (esp.pontos || []).filter(d => !itens.has(d.id)).map(d => d.id) };
  }

  async function carregarPeca(p) {
    limparCena();
    estado.especie = null;
    const o = await carregarGLB(p.url);
    prepararMateriais(o, p.osso ? 'osso' : 'peca');
    o.rotation.set(THREE.MathUtils.degToRad(p.rx || 0), THREE.MathUtils.degToRad(p.ry || 0), THREE.MathUtils.degToRad(p.rz || 0));
    o.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(o, true), tam = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3());
    const s = 1.4 / Math.max(tam.x, tam.y, tam.z);
    const env = new THREE.Group(); env.add(o); env.scale.setScalar(s); env.position.set(-c.x * s, -box.min.y * s + 0.05, -c.z * s);
    G.peca = env; grupo.add(env); estado.H = tam.y * s + 0.05;
    G.orgaos.visible = G.vasos.visible = G.nervos.visible = G.pontos.visible = false;
    ctl.target.set(0, estado.H / 2, 0); camera.position.set(0.4, estado.H / 2 + 0.4, -2.6); ctl.update(); sujo = true;
  }

  function aplicarCamadas() {
    if (G.pele) G.pele.traverse(o => {
      if (!o.isMesh) return;
      const ms = Array.isArray(o.material) ? o.material : [o.material];
      for (const m of ms) { m.transparent = estado.pele < 1; m.opacity = estado.pele; m.depthWrite = estado.pele >= 0.98; m.needsUpdate = true; }
      o.visible = estado.pele > 0.01; o.renderOrder = estado.pele < 1 ? 10 : 0;
    });
    if (G.esqueleto) G.esqueleto.visible = !!estado.esqueleto;
    G.orgaos.visible = !!estado.orgaos; G.vasos.visible = !!estado.vasos; G.nervos.visible = !!estado.nervos;
    G.paciente.visible = true;
    pintarDestaques(); sujo = true;
  }

  function pintarDestaques() {
    const algum = estado.destaque.size > 0 || estado.sel; let algumPonto = false;
    for (const [id, it] of itens) {
      const m = it.obj.material; if (!m) continue;
      const on = estado.destaque.has(id) || estado.sel === id;
      if (it.grupo !== 'pontos') { m.emissive.setHex(on ? 0x8a5633 : 0x000000); m.opacity = algum && !on ? 0.35 : (it.def.op || 0.92); m.transparent = m.opacity < 1; }
      else { m.emissiveIntensity = on ? 1.0 : 0.35; }
      // destacar liga a camada do item
      if (on) { if (it.grupo === 'orgaos') G.orgaos.visible = true; if (it.grupo === 'vasos') G.vasos.visible = true; if (it.grupo === 'nervos') G.nervos.visible = true; }
      // pontos clínicos: escondidos por padrão; aparecem o escolhido, os do tipo filtrado ou todos se a camada estiver ligada
      if (it.grupo === 'pontos') { it.obj.visible = on || (estado.filtro ? estado.filtro === it.def.tipo : !!estado.pontos); if (it.obj.visible) algumPonto = true; }
    }
    G.pontos.visible = algumPonto;
    sujo = true;
  }

  function posItem(id) {
    const it = itens.get(id); if (!it) return null;
    if (it.obj.geometry && it.obj.geometry.type === 'TubeGeometry') { const g = it.obj.geometry; g.computeBoundingSphere(); return g.boundingSphere.center.clone(); }
    return it.obj.getWorldPosition(new THREE.Vector3());
  }

  // ================= MOVIMENTO: andaduras procedurais sobre o esqueleto de animação (rig) da pele =================
  // Sequência de apoios segundo a biomecânica: passo em 4 tempos (sequência lateral), trote em 2 tempos (diagonais)
  // e galope em 4 tempos (galope transverso, mão esquerda). Fase 0..1 de cada membro = início do apoio.
  // Órgãos, pontos, peças do esqueleto e vasos acompanham o corpo: os rígidos seguem um osso do rig; os tubos são "pelados" (skinning) com os pesos da pele mais próxima.
  const ANDADURAS = {
    passo: { f: 0.85, beta: 0.62, fase: { PE: 0, AE: 0.25, PD: 0.5, AD: 0.75 }, A: { A: 15, P: 17 }, flex: { A: [0, 42, 34], P: [0, 22, 34, 30] }, sobe: 0.010, nAcena: 2, acena: 4, arfar: 1.0, passada: 1.35 },
    trote: { f: 1.25, beta: 0.42, fase: { PE: 0, AD: 0, PD: 0.5, AE: 0.5 }, A: { A: 22, P: 24 }, flex: { A: [0, 75, 48], P: [0, 30, 52, 44] }, sobe: 0.028, nAcena: 2, acena: 2.5, arfar: 1.5, passada: 2.0 },
    galope: { f: 1.75, beta: 0.34, fase: { PD: 0, PE: 0.12, AD: 0.42, AE: 0.55 }, A: { A: 28, P: 30 }, flex: { A: [0, 68, 46], P: [0, 34, 52, 44] }, sobe: 0.028, nAcena: 1, acena: 9, arfar: 6, passada: 3.6 }
  };
  const MODOS = ['parado', 'passo', 'trote', 'galope'];
  const mov = { cfg: null, pronto: false, modo: 'parado', vel: 0.6, fase: 0, w: { parado: 1, passo: 0, trote: 0, galope: 0 }, ossos: null, seguidores: [], tq: 0, faixas: null, chaoX: 0 };
  const lateral = new THREE.Vector3(0, 0, 1), cima = new THREE.Vector3(0, 1, 0);
  const nomeN = s => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '').replace(/armature$/, '');
  const suave = t => t * t * (3 - 2 * t);

  function ossoRig(nome) {
    let achou = null; const alvo = nomeN(nome);
    if (G.pele) G.pele.traverse(o => { if (!achou && o.isBone && nomeN(o.name) === alvo) achou = o; });
    return achou;
  }
  function prepOsso(b) {
    // eixo lateral e vertical do animal escritos no espaço local do osso / do pai, na pose de repouso
    const qw = b.getWorldQuaternion(new THREE.Quaternion()).invert();
    const qp = b.parent.getWorldQuaternion(new THREE.Quaternion()).invert();
    const sp = b.parent.getWorldScale(new THREE.Vector3()).x || 1;
    return { b, q0: b.quaternion.clone(), p0: b.position.clone(), eixo: lateral.clone().applyQuaternion(qw), eixoV: cima.clone().applyQuaternion(qw), cimaP: cima.clone().applyQuaternion(qp).multiplyScalar(1 / sp), latP: lateral.clone().applyQuaternion(qp) };
  }
  // pele: posição de repouso de cada vértice no mundo + pesos dos ossos (para os seguidores)
  function amostrarPele(mestres) {
    const P = [], J = [], W = [], v = new THREE.Vector3();
    G.pele.traverse(o => {
      if (!o.isSkinnedMesh) return;
      const g = o.geometry, n = g.attributes.position.count, si = g.attributes.skinIndex, sw = g.attributes.skinWeight;
      const mapa = o.skeleton.bones.map(b => { let i = mestres.indexOf(b); if (i < 0) { mestres.push(b); i = mestres.length - 1; } return i; });
      const passo = Math.max(1, Math.floor(n / 14000));
      for (let i = 0; i < n; i += passo) {
        o.getVertexPosition(i, v); o.localToWorld(v);
        P.push(v.x, v.y, v.z); J.push(mapa[si.getX(i)], mapa[si.getY(i)], mapa[si.getZ(i)], mapa[si.getW(i)]); W.push(sw.getX(i), sw.getY(i), sw.getZ(i), sw.getW(i));
      }
    });
    // grade espacial para achar o vértice mais próximo
    const C = 0.09, grade = new Map(), memo = new Map(), k = (x, y, z) => x + ',' + y + ',' + z;
    for (let i = 0; i < P.length / 3; i++) { const key = k(Math.floor(P[i * 3] / C), Math.floor(P[i * 3 + 1] / C), Math.floor(P[i * 3 + 2] / C)); let l = grade.get(key); if (!l) grade.set(key, l = []); l.push(i); }
    function perto(p) {
      const mk = Math.round(p.x / 0.012) + ',' + Math.round(p.y / 0.012) + ',' + Math.round(p.z / 0.012);
      if (memo.has(mk)) return memo.get(mk);
      const r0 = perto0(p); memo.set(mk, r0); return r0;
    }
    function perto0(p) {
      const cx = Math.floor(p.x / C), cy = Math.floor(p.y / C), cz = Math.floor(p.z / C);
      for (let r = 1; r <= 8; r++) {
        let melhor = -1, d2 = Infinity;
        for (let x = cx - r; x <= cx + r; x++) for (let y = cy - r; y <= cy + r; y++) for (let z = cz - r; z <= cz + r; z++) {
          const l = grade.get(k(x, y, z)); if (!l) continue;
          for (const i of l) { const dx = P[i * 3] - p.x, dy = P[i * 3 + 1] - p.y, dz = P[i * 3 + 2] - p.z, d = dx * dx + dy * dy + dz * dz; if (d < d2) { d2 = d; melhor = i; } }
        }
        if (melhor >= 0) return melhor;
      }
      return -1;
    }
    const dominante = i => { let m = 0; for (let j = 1; j < 4; j++) if (W[i * 4 + j] > W[i * 4 + m]) m = j; return J[i * 4 + m]; };
    return { perto, dominante, J, W };
  }
  // segmentos do rig (cabeça do osso -> cabeça do filho), para prender peças rígidas internas
  function segmentosRig(mestres, membros) {
    const S = [];
    for (const b of mestres) {
      const a = b.getWorldPosition(new THREE.Vector3());
      const filhos = b.children.filter(c => c.isBone);
      let fim = null;
      if (filhos.length) fim = filhos.reduce((s, c) => s.add(c.getWorldPosition(new THREE.Vector3())), new THREE.Vector3()).multiplyScalar(1 / filhos.length);
      else if (b.parent && b.parent.isBone) { const pa = b.parent.getWorldPosition(new THREE.Vector3()); fim = a.clone().add(a.clone().sub(pa).multiplyScalar(0.8)); fim.y = Math.max(0, fim.y); }
      if (!fim || fim.distanceTo(a) < 1e-4) continue;
      S.push({ b, a, fim, membro: membros.has(b) });
    }
    return S;
  }
  function segMaisPerto(S, p, soAxial) {
    let m = null, d2 = Infinity; const ab = new THREE.Vector3(), ap = new THREE.Vector3(), q = new THREE.Vector3();
    for (const s of S) {
      if (soAxial && s.membro) continue;
      ab.subVectors(s.fim, s.a); ap.subVectors(p, s.a);
      const t = Math.max(0, Math.min(1, ap.dot(ab) / ab.lengthSq())); q.copy(s.a).addScaledVector(ab, t);
      const d = q.distanceToSquared(p); if (d < d2) { d2 = d; m = s; }
    }
    return m && m.b;
  }
  function seguir(obj, osso) {
    if (!obj.parent) return;
    obj.updateMatrixWorld(true);
    const off = new THREE.Matrix4().copy(osso.matrixWorld).invert().multiply(obj.matrixWorld);
    const paiInv = new THREE.Matrix4().copy(obj.parent.matrixWorld).invert();
    obj.matrixAutoUpdate = false;
    mov.seguidores.push({ obj, osso, off, paiInv, local0: obj.matrix.clone() });
  }
  function pelar(obj, amostra) {
    // troca a malha por uma "pelada" (skinned) com os pesos copiados da pele mais próxima: deforma junto com o corpo.
    // Vale para qualquer pai: a ligação usa a matriz de mundo da própria malha.
    obj.updateMatrixWorld(true);
    const g = obj.geometry, n = g.attributes.position.count, si = new Uint16Array(n * 4), sw = new Float32Array(n * 4), v = new THREE.Vector3();
    for (let i = 0; i < n; i++) {
      v.fromBufferAttribute(g.attributes.position, i).applyMatrix4(obj.matrixWorld); const j = amostra.perto(v); if (j < 0) { sw[i * 4] = 1; continue; }
      for (let c = 0; c < 4; c++) { si[i * 4 + c] = amostra.J[j * 4 + c]; sw[i * 4 + c] = amostra.W[j * 4 + c]; }
    }
    g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4));
    const sk = new THREE.SkinnedMesh(g, obj.material); sk.userData = obj.userData; sk.renderOrder = obj.renderOrder; sk.frustumCulled = false; sk.name = obj.name; sk.visible = obj.visible;
    sk.position.copy(obj.position); sk.quaternion.copy(obj.quaternion); sk.scale.copy(obj.scale);
    const pai = obj.parent; pai.add(sk); pai.remove(obj);
    sk.updateMatrixWorld(true);
    sk.bind(mov.esqueleto, sk.matrixWorld);
    return sk;
  }
  function prepararMovimento() {
    if (mov.pronto) return true;
    const c = mov.cfg; if (!c || !G.pele) return false;
    G.pele.updateMatrixWorld(true);
    const pega = l => (l || []).map(ossoRig).filter(Boolean).map(prepOsso);
    const o = { raiz: c.raiz ? pega([c.raiz])[0] : null, pescoco: pega(c.pescoco), cabeca: pega(c.cabeca), cauda: pega(c.cauda), AE: pega(c.AE), AD: pega(c.AD), PE: pega(c.PE), PD: pega(c.PD) };
    if (!o.AE.length || !o.AD.length || !o.PE.length || !o.PD.length) return false;
    mov.ossos = o;
    const mestres = []; const amostra = amostrarPele(mestres);
    mov.esqueleto = new THREE.Skeleton(mestres);
    // malhas da pele sem rig (crina, cauda, pelos do boleto): passam a acompanhar o corpo; saem do toque (raio em malha pelada é lento)
    const soltas = []; G.pele.traverse(m => { if (m.isMesh && !m.isSkinnedMesh) soltas.push(m); });
    for (const m of soltas) { const sk = pelar(m, amostra); peleMeshes = peleMeshes.filter(x => x !== m); }
    const membros = new Set([...o.AE, ...o.AD, ...o.PE, ...o.PD].map(x => x.b));
    // os ossos de cada membro e seus descendentes contam como membro
    for (const b of [...membros]) b.traverse(x => { if (x.isBone) membros.add(x); });
    const S = segmentosRig(mestres, membros);
    const centro = new THREE.Vector3();
    // pontos clínicos e marcações: seguem o osso que domina a pele em volta
    const prenderNaPele = obj => { const j = amostra.perto(obj.getWorldPosition(centro)); if (j >= 0) seguir(obj, mestres[amostra.dominante(j)]); };
    mov.prenderNaPele = prenderNaPele;
    for (const [id, it] of itens) {
      if (!it.obj.parent) continue;
      if (it.grupo === 'pontos' || it.grupo === 'paciente') { prenderNaPele(it.obj); continue; }
      if (it.obj.geometry && it.obj.geometry.type === 'TubeGeometry') { it.obj = pelar(it.obj, amostra); continue; }
      it.obj.getWorldPosition(centro); const b = segMaisPerto(S, centro, true); if (b) seguir(it.obj, b);
    }
    // peças do esqueleto: o osso do rig mais perto do centro da peça (linha média só no eixo axial)
    if (G.esqueleto) {
      G.esqueleto.updateMatrixWorld(true);
      const caixa = new THREE.Box3();
      // linha média do corpo = altura lateral (z) da coluna no rig
      const zMeio = o.raiz ? o.raiz.b.getWorldPosition(new THREE.Vector3()).z : 0;
      G.esqueleto.traverse(m => {
        if (!m.isMesh) return;
        caixa.setFromObject(m, false); caixa.getCenter(centro);
        const b = segMaisPerto(S, centro, Math.abs(centro.z - zMeio) < 0.05 * L);
        if (b) seguir(m, b);
      });
    }
    mov.pronto = true;
    return true;
  }
  function desfazerMovimento() {
    mov.pronto = false; mov.ossos = null; mov.seguidores = []; mov.esqueleto = null; mov.prenderNaPele = null;
    mov.modo = 'parado'; mov.w = { parado: 1, passo: 0, trote: 0, galope: 0 }; mov.fase = 0;
  }
  // ângulos de um membro na fase ph (graus): [protração do osso de cima, flexões dos de baixo...]
  function membro(g, ph, traseiro) {
    const A = traseiro ? g.A.P : g.A.A, F = traseiro ? g.flex.P : g.flex.A, b = g.beta;
    let prot, dobra;
    if (ph < b) { prot = A * (1 - 2 * suave(ph / b)); dobra = 0; }
    else { const s = (ph - b) / (1 - b); prot = A * (-1 + 2 * suave(s)); dobra = Math.pow(Math.sin(Math.PI * s), 1.3); }
    // sinais: anterior dobra carpo e boleto para trás; posterior: soldra para trás, jarrete para a frente, boleto para trás
    return traseiro ? [prot, -F[1] * dobra * 0.6, F[2] * dobra, -F[3] * dobra] : [prot, -F[1] * dobra, -F[2] * dobra];
  }
  const qTmp = new THREE.Quaternion();
  function girarOsso(o, eixo, graus) { o.b.quaternion.copy(o.q0).multiply(qTmp.setFromAxisAngle(eixo, THREE.MathUtils.degToRad(graus))); }
  function passoMovimento(dt) {
    if (!mov.pronto) return false;
    // pesos de cada andadura vão suavemente ao alvo (~0,6 s)
    const k = 1 - Math.exp(-dt / 0.22);
    let soma = 0; for (const m of MODOS) { mov.w[m] += ((m === mov.modo ? 1 : 0) - mov.w[m]) * k; soma += mov.w[m]; }
    for (const m of MODOS) mov.w[m] /= soma;
    let f = 0; for (const m of MODOS) if (m !== 'parado') f += mov.w[m] * ANDADURAS[m].f;
    mov.fase = (mov.fase + dt * f * mov.vel) % 1;
    const o = mov.ossos, ang = { AE: [], AD: [], PE: [], PD: [] };
    let sobe = 0, arfar = 0, acena = 0, cauda = 0, chao = 0;
    for (const m of MODOS) {
      if (m === 'parado' || mov.w[m] < 1e-4) continue;
      const g = ANDADURAS[m], w = mov.w[m];
      for (const p of ['AE', 'AD', 'PE', 'PD']) { const a = membro(g, (mov.fase - g.fase[p] + 1) % 1, p[0] === 'P'); a.forEach((x, i) => ang[p][i] = (ang[p][i] || 0) + x * w); }
      const c = Math.cos(2 * Math.PI * mov.fase * g.nAcena);
      sobe += g.sobe * w * (0.5 - 0.5 * Math.cos(4 * Math.PI * mov.fase)) * (m === 'galope' ? 0 : 1) + (m === 'galope' ? g.sobe * w * (0.5 + 0.5 * Math.sin(2 * Math.PI * (mov.fase - 0.2))) : 0);
      arfar += g.arfar * w * (m === 'galope' ? Math.sin(2 * Math.PI * (mov.fase - 0.1)) : 0.3 * Math.sin(4 * Math.PI * mov.fase));
      acena += g.acena * w * c; cauda += w * 6 * Math.sin(2 * Math.PI * mov.fase);
      chao += w * g.passada * g.f;
    }
    for (const p of ['AE', 'AD', 'PE', 'PD']) o[p].forEach((x, i) => girarOsso(x, x.eixo, ang[p][i] || 0));
    if (o.raiz) { girarOsso(o.raiz, o.raiz.eixo, arfar); o.raiz.b.position.copy(o.raiz.p0).addScaledVector(o.raiz.cimaP, sobe * L); }
    o.pescoco.forEach(x => girarOsso(x, x.eixo, acena * 0.5));
    o.cabeca.forEach(x => girarOsso(x, x.eixo, -acena * 0.3));
    o.cauda.forEach((x, i) => girarOsso(x, x.eixoV, cauda * (i + 1) * 0.5));
    G.pele.updateMatrixWorld(true);
    const t = new THREE.Matrix4();
    for (const s of mov.seguidores) { s.obj.matrix.multiplyMatrices(s.paiInv, t.multiplyMatrices(s.osso.matrixWorld, s.off)); s.obj.matrixWorldNeedsUpdate = true; }
    // a grama corre para trás sob as patas: dá a sensação de deslocamento
    mov.chaoX -= dt * chao * mov.vel * L / 2.4;
    grama.offset.x = (-mov.chaoX * GRAMA_REP / 4.4) % 1;
    return mov.modo !== 'parado' || mov.w.parado < 0.999;
  }

  // --- câmera ---
  function enquadrar() { vista('esquerda', true); }
  let anim = null;
  function voar(pos, alvo, ms = 650) {
    const p0 = camera.position.clone(), t0 = ctl.target.clone(), ini = performance.now();
    anim = { p0, t0, pos, alvo, ini, ms };
    sujo = true;
  }
  function vista(nome, imediato) {
    // tela em pé (celular): afasta a câmera para o animal inteiro caber na largura
    const asp = camera.aspect || 1.5, kL = Math.min(2.6, Math.max(1, 1.45 / asp)), lateral = !['cranial', 'caudal'].includes(nome);
    const H = estado.H, c = new THREE.Vector3(0, H * 0.5, 0), d = 3.4 * (lateral ? kL : Math.sqrt(kL));
    const P = { esquerda: [0.25, H * 0.6, -d], direita: [-0.25, H * 0.6, d], cranial: [d, H * 0.65, -0.3], caudal: [-d, H * 0.65, 0.3], dorsal: [0.01, d + H, -0.01], ventral: [0.01, -d * 0.6, -0.4], tresq: [d * 0.7, H * 0.9, -d * 0.7] }[nome] || [0.25, H * 0.6, -d];
    const pos = new THREE.Vector3(...P);
    if (imediato) { camera.position.copy(pos); ctl.target.copy(c); ctl.update(); sujo = true; }
    else voar(pos, c);
  }
  function focar(id) {
    const p = posItem(id); if (!p) return false;
    const it = itens.get(id), lado = it.def.lado || (p.z > 0 ? 'D' : 'E');
    const dir = lado === 'D' ? new THREE.Vector3(0.15, 0.25, 1) : lado === 'M' ? new THREE.Vector3(0.05, 1, -0.3) : lado === 'V' ? new THREE.Vector3(0.1, -0.6, -1) : lado === 'Cr' ? new THREE.Vector3(1, 0.2, -0.2) : lado === 'Cd' ? new THREE.Vector3(-1, 0.2, -0.2) : new THREE.Vector3(0.15, 0.25, -1);
    voar(p.clone().addScaledVector(dir.normalize(), 1.25), p);
    return true;
  }

  // --- seleção por toque ---
  const ndc = new THREE.Vector2();
  let toque0 = null;
  renderer.domElement.addEventListener('pointerdown', e => { toque0 = { x: e.clientX, y: e.clientY, t: performance.now() }; });
  renderer.domElement.addEventListener('pointerup', e => {
    if (!toque0) return; const dx = e.clientX - toque0.x, dy = e.clientY - toque0.y; const rapido = performance.now() - toque0.t < 500; toque0 = null;
    if (dx * dx + dy * dy > 64 || !rapido) return;
    const r = renderer.domElement.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    if (marcar) {
      const alvos = []; for (const g of [G.pele, G.esqueleto, G.orgaos, G.vasos, G.nervos]) if (g && g.visible) g.traverse(o => { if (o.isMesh && o.visible) alvos.push(o); });
      const hs = ray.intersectObjects(alvos, false).filter(h => !ativos.some(p => p.distanceToPoint(h.point) < 0));
      if (mov.pronto && mov.w.parado < 0.99) return;
      if (hs.length) { const p = hs[0].point; marcar({ pos: [+p.x.toFixed(4), +p.y.toFixed(4), +p.z.toFixed(4)], u: +((p.x + L / 2) / L).toFixed(3), v: +(p.y / estado.H).toFixed(3), lado: p.z < 0 ? 'E' : 'D' }); }
      return;
    }
    const alvos = [];
    for (const g of [G.pontos, G.paciente, G.orgaos, G.vasos, G.nervos]) if (g.visible) g.traverse(o => { if (o.isMesh && o.visible && o.userData.id) alvos.push(o); });
    const hs = ray.intersectObjects(alvos, false).filter(h => !ativos.some(p => p.distanceToPoint(h.point) < 0));
    // pinos têm prioridade: são pequenos
    const h = hs.find(x => x.object.geometry === geoPino) || hs[0];
    if (opt.onToque) opt.onToque(h ? h.object.userData.id : null, h ? h.object.userData : null);
  });

  // --- rótulos em HTML (só destacados, selecionado e, com "Rótulos" ligado, os visíveis) ---
  const vtmp = new THREE.Vector3();
  function desenharRotulos() {
    const ids = new Set(estado.destaque); if (estado.sel) ids.add(estado.sel);
    if (estado.rotulos) for (const [id, it] of itens) if (it.obj.visible && it.obj.parent.visible) ids.add(id);
    const w = renderer.domElement.clientWidth, h = renderer.domElement.clientHeight;
    let html = '';
    for (const id of ids) {
      const it = itens.get(id); if (!it || !it.obj.parent.visible) continue;
      const p = posItem(id); if (!p) continue;
      vtmp.copy(p).project(camera); if (vtmp.z > 1) continue;
      const x = (vtmp.x * 0.5 + 0.5) * w, y = (-vtmp.y * 0.5 + 0.5) * h;
      if (x < -20 || y < -20 || x > w + 20 || y > h + 20) continue;
      const nome = String(it.def.nome || id).replace(/[<>&]/g, '');
      html += `<span class="atl-rot${id === estado.sel ? ' sel' : ''}" style="transform:translate(${x.toFixed(0)}px,${y.toFixed(0)}px)">${nome}</span>`;
    }
    if (rotulos._h !== html) { rotulos.innerHTML = html; rotulos._h = html; }
  }

  // --- laço de desenho sob demanda ---
  ctl.addEventListener('change', () => { sujo = true; });
  let kTela = 0;
  const ro = new ResizeObserver(() => { const w = el.clientWidth || 300, h = el.clientHeight || 300; renderer.setSize(w, h, false); renderer.domElement.style.width = w + 'px'; renderer.domElement.style.height = h + 'px'; camera.aspect = w / h; camera.updateProjectionMatrix();
    // ao girar o celular, aproxima ou afasta mantendo o ângulo, para o animal continuar ocupando a tela
    const k = Math.min(2.6, Math.max(1, 1.45 / camera.aspect)); if (kTela && Math.abs(k - kTela) > 0.02 && !anim) { camera.position.sub(ctl.target).multiplyScalar(k / kTela).add(ctl.target); ctl.update(); } kTela = k; sujo = true; });
  ro.observe(el);
  let tAnt = 0;
  function quadro(t) {
    if (!rodando) return;
    requestAnimationFrame(quadro);
    const dt = Math.min(0.05, Math.max(0, (t - (tAnt || t)) / 1000)); tAnt = t;
    if (document.hidden || !el.isConnected) return;
    if (mov.pronto && passoMovimento(dt)) sujo = true;
    if (ctl.autoRotate) sujo = true;
    if (anim) {
      const k = Math.min(1, (t - anim.ini) / anim.ms), e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
      camera.position.lerpVectors(anim.p0, anim.pos, e); ctl.target.lerpVectors(anim.t0, anim.alvo, e);
      if (k >= 1) anim = null; sujo = true;
    }
    ctl.update();
    const pulsando = !mov.pronto && estado.sel && itens.get(estado.sel) && itens.get(estado.sel).grupo === 'pontos';
    if (pulsando) { pulso = t; const it = itens.get(estado.sel); it.obj.scale.setScalar(0.011 * L * (1.25 + 0.35 * Math.sin(t / 160))); sujo = true; }
    if (!sujo) return;
    sujo = false;
    renderer.render(cena, camera);
    desenharRotulos();
  }
  requestAnimationFrame(quadro);

  const api = {
    THREE,
    carregarEspecie, carregarPeca,
    camada(nome, valor) { if (nome in estado) { estado[nome] = nome === 'pele' ? Math.max(0, Math.min(1, +valor)) : !!valor; aplicarCamadas(); } },
    estado: () => ({ pele: estado.pele, esqueleto: estado.esqueleto, orgaos: estado.orgaos, vasos: estado.vasos, nervos: estado.nervos, pontos: estado.pontos, rotulos: estado.rotulos, temEsqueleto: !!G.esqueleto, temOrgaos: G.orgaos.children.length > 0, temVasos: G.vasos.children.length > 0, temNervos: G.nervos.children.length > 0, movimento: mov.modo, temMovimento: !!mov.cfg, girando: !!ctl.autoRotate }),
    filtroPontos(tipo) { estado.filtro = tipo || null; aplicarCamadas(); },
    corte(eixo, valor, inverter) {
      const p = planos[eixo]; if (!p) return;
      if (valor == null) { p.constant = 10; }
      else {
        const v = Math.max(0, Math.min(1, +valor));
        if (eixo === 'sag') { const W = 0.5; p.normal.set(0, 0, inverter ? -1 : 1); const z = -W + v * 2 * W; p.constant = inverter ? z : -z; }
        if (eixo === 'tra') { p.normal.set(inverter ? 1 : -1, 0, 0); const x = X(v); p.constant = inverter ? -x : x; }
        if (eixo === 'dor') { p.normal.set(0, inverter ? 1 : -1, 0); const y = Y(v); p.constant = inverter ? -y : y; }
      }
      atualizarPlanos(); sujo = true;
    },
    vista, focar,
    selecionar(id) { estado.sel = itens.has(id) ? id : null; if (!estado.sel) for (const it of itens.values()) if (it.grupo === 'pontos') it.obj.scale.setScalar(0.011 * L); pintarDestaques(); },
    destacar(ids) { estado.destaque = new Set((ids || []).filter(i => itens.has(i))); pintarDestaques(); return [...estado.destaque]; },
    rotulos(on) { estado.rotulos = !!on; sujo = true; },
    ids: () => [...itens.keys()],
    tem: id => itens.has(id),
    posicaoDe(id) { const it = itens.get(id); if (!it || it.grupo !== 'pontos') return null; const v = new THREE.Vector3(); it.obj.getWorldPosition(v); return { pos: [+v.x.toFixed(4), +v.y.toFixed(4), +v.z.toFixed(4)], u: it.def.u, v: it.def.v, lado: it.def.lado }; },
    pinosPaciente(lista) {
      for (const c of [...G.paciente.children]) { G.paciente.remove(c); c.material && c.material.dispose(); }
      for (const [id, it] of [...itens]) if (it.grupo === 'paciente') itens.delete(id);
      mov.seguidores = mov.seguidores.filter(x => x.obj.parent);
      for (const p of lista || []) {
        const def = { id: p.id, pos: p.pos, u: p.u, v: p.v, lado: p.lado, nome: p.nota || 'Marcação' };
        const o = construirPino(def, 0xe0503c, 0.013); if (!o) continue;
        o.userData.paciente = 1; G.paciente.add(o); itens.set(p.id, { def, obj: o, grupo: 'paciente' });
        if (mov.pronto && mov.prenderNaPele) mov.prenderNaPele(o);
      }
      sujo = true;
    },
    modoMarcar(cb) { marcar = typeof cb === 'function' ? cb : null; if (marcar) mov.modo = 'parado'; renderer.domElement.style.cursor = marcar ? 'crosshair' : ''; },
    foto(legenda) {
      renderer.render(cena, camera);
      const src = renderer.domElement, c = document.createElement('canvas'); c.width = src.width; c.height = src.height;
      const g = c.getContext('2d'); g.drawImage(src, 0, 0);
      const k = c.width / Math.max(1, src.clientWidth);
      // rótulos visíveis entram na imagem
      for (const s of rotulos.querySelectorAll('.atl-rot')) {
        const m = /translate\(([-\d.]+)px,([-\d.]+)px\)/.exec(s.style.transform); if (!m) continue;
        const x = +m[1] * k, y = +m[2] * k; g.font = `600 ${Math.round(13 * k)}px system-ui,sans-serif`;
        const t = s.textContent, w = g.measureText(t).width + 14 * k;
        g.fillStyle = 'rgba(26,17,10,.86)'; g.fillRect(x + 8 * k, y - 11 * k, w, 22 * k); g.fillStyle = '#f3ddbb'; g.fillText(t, x + 15 * k, y + 5 * k);
        g.beginPath(); g.arc(x, y, 3.5 * k, 0, 7); g.fill();
      }
      g.font = `700 ${Math.round(14 * k)}px Georgia,serif`; g.fillStyle = 'rgba(243,221,187,.92)';
      g.fillText('VetCamp · Atlas 3D' + (legenda ? ' · ' + legenda : ''), 14 * k, c.height - 14 * k);
      return c.toDataURL('image/png');
    },
    temMovimento: () => !!mov.cfg,
    movimento(modo) {
      if (!MODOS.includes(modo)) return false;
      if (modo !== 'parado' && !prepararMovimento()) return false;
      mov.modo = modo; sujo = true; return true;
    },
    velocidade(v) { mov.vel = Math.max(0.1, Math.min(1.5, +v || 0.6)); },
    girar(on, vel) { ctl.autoRotate = !!on; ctl.autoRotateSpeed = vel || 2.2; sujo = true; },
    redesenhar() { sujo = true; },
    destruir() { rodando = false; ro.disconnect(); limparCena(); ctl.dispose(); renderer.dispose(); renderer.forceContextLoss && renderer.forceContextLoss(); el.innerHTML = ''; cache.clear(); },
    _dbg: { cena, camera, ctl, superficie, noCorpo, resolver, itens, estado, G, mov, passoMovimento }
  };
  return api;
}

window.VCAtlas = { criar, temWebGL, versao: '1.0.0' };
