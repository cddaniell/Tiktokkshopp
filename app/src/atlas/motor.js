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
  renderer.toneMappingExposure = 1.05;
  renderer.localClippingEnabled = true;
  el.appendChild(renderer.domElement);
  renderer.domElement.className = 'atl-canvas';
  renderer.domElement.setAttribute('aria-label', 'Modelo 3D do animal. Arraste para girar, pince ou role para aproximar.');
  const rotulos = document.createElement('div'); rotulos.className = 'atl-rotulos'; el.appendChild(rotulos);

  const cena = new THREE.Scene();
  const fundo = new THREE.Color(opt.fundo || 0x241403); cena.background = fundo;
  const camera = new THREE.PerspectiveCamera(35, 1, 0.01, 100);
  camera.position.set(0.3, 1.1, -4.2);
  const ctl = new OrbitControls(camera, renderer.domElement);
  ctl.enableDamping = true; ctl.dampingFactor = 0.12; ctl.minDistance = 0.25; ctl.maxDistance = 9; ctl.target.set(0, 0.55, 0);
  ctl.zoomToCursor = true;

  // luz de estúdio: chave quente, preenchimento frio, contraluz dourada
  cena.add(new THREE.HemisphereLight(0xfff5e1, 0x3a220a, 1.1));
  const chave = new THREE.DirectionalLight(0xfff2dc, 2.2); chave.position.set(2, 4, -3); cena.add(chave);
  const preench = new THREE.DirectionalLight(0xdfe8ff, 0.8); preench.position.set(-3, 2, 3); cena.add(preench);
  const contra = new THREE.DirectionalLight(0xd1a450, 1.0); contra.position.set(-1, 3, 4); cena.add(contra);
  const chao = new THREE.Mesh(new THREE.CircleGeometry(2.2, 64), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.25, depthWrite: false }));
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
  const estado = { pele: 1, esqueleto: false, orgaos: false, vasos: false, nervos: false, pontos: true, rotulos: false, especie: null, sel: null, destaque: new Set(), filtro: null, H: 1 };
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
    itens.clear(); peleMeshes = []; estado.destaque.clear(); estado.sel = null; rotulos.innerHTML = '';
  }

  async function carregarEspecie(esp) {
    limparCena();
    estado.especie = esp.id;
    const pele = await carregarGLB(esp.pele.url);
    prepararMateriais(pele, 'pele');
    const n = normalizar(pele, esp.pele);
    G.pele = n.env; estado.H = n.H; grupo.add(G.pele);
    G.pele.traverse(o => { if (o.isMesh) peleMeshes.push(o); });
    M = esp.marcos || {};
    estado.zMeio = x => { const e = espessura(x, estado.H * 0.6); return e ? (e[0] + e[1]) / 2 : 0; };
    if (esp.esqueleto) {
      try {
        const sk = await carregarGLB(esp.esqueleto.url);
        prepararMateriais(sk, 'osso');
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
    for (const d of esp.estruturas || []) {
      const o = construirEstrutura(d); if (!o) continue;
      const alvo = d.tipo === 'arteria' || d.tipo === 'veia' || d.tipo === 'linfo' ? G.vasos : d.tipo === 'nervo' ? G.nervos : G.orgaos;
      alvo.add(o); itens.set(d.id, { def: d, obj: o, grupo: alvo === G.vasos ? 'vasos' : alvo === G.nervos ? 'nervos' : 'orgaos' });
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
    G.pontos.visible = !!estado.pontos; G.paciente.visible = true;
    for (const [id, it] of itens) if (it.grupo === 'pontos') it.obj.visible = !estado.filtro || estado.filtro === it.def.tipo || estado.destaque.has(id);
    pintarDestaques(); sujo = true;
  }

  function pintarDestaques() {
    const algum = estado.destaque.size > 0 || estado.sel;
    for (const [id, it] of itens) {
      const m = it.obj.material; if (!m) continue;
      const on = estado.destaque.has(id) || estado.sel === id;
      if (it.grupo !== 'pontos') { m.emissive.setHex(on ? 0x8a5a14 : 0x000000); m.opacity = algum && !on ? 0.35 : (it.def.op || 0.92); m.transparent = m.opacity < 1; }
      else { m.emissiveIntensity = on ? 1.0 : 0.35; }
      // destacar liga a camada do item
      if (on) { if (it.grupo === 'orgaos') G.orgaos.visible = true; if (it.grupo === 'vasos') G.vasos.visible = true; if (it.grupo === 'nervos') G.nervos.visible = true; if (it.grupo === 'pontos') { G.pontos.visible = true; it.obj.visible = true; } }
    }
    sujo = true;
  }

  function posItem(id) {
    const it = itens.get(id); if (!it) return null;
    if (it.obj.geometry && it.obj.geometry.type === 'TubeGeometry') { const g = it.obj.geometry; g.computeBoundingSphere(); return g.boundingSphere.center.clone(); }
    return it.obj.getWorldPosition(new THREE.Vector3());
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
  const ro = new ResizeObserver(() => { const w = el.clientWidth || 300, h = el.clientHeight || 300; renderer.setSize(w, h, false); renderer.domElement.style.width = w + 'px'; renderer.domElement.style.height = h + 'px'; camera.aspect = w / h; camera.updateProjectionMatrix(); sujo = true; });
  ro.observe(el);
  function quadro(t) {
    if (!rodando) return;
    requestAnimationFrame(quadro);
    if (document.hidden || !el.isConnected) return;
    if (anim) {
      const k = Math.min(1, (t - anim.ini) / anim.ms), e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
      camera.position.lerpVectors(anim.p0, anim.pos, e); ctl.target.lerpVectors(anim.t0, anim.alvo, e);
      if (k >= 1) anim = null; sujo = true;
    }
    ctl.update();
    const pulsando = estado.sel && itens.get(estado.sel) && itens.get(estado.sel).grupo === 'pontos';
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
    estado: () => ({ pele: estado.pele, esqueleto: estado.esqueleto, orgaos: estado.orgaos, vasos: estado.vasos, nervos: estado.nervos, pontos: estado.pontos, rotulos: estado.rotulos, temEsqueleto: !!G.esqueleto }),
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
      for (const p of lista || []) {
        const def = { id: p.id, pos: p.pos, u: p.u, v: p.v, lado: p.lado, nome: p.nota || 'Marcação' };
        const o = construirPino(def, 0xe0503c, 0.013); if (!o) continue;
        o.userData.paciente = 1; G.paciente.add(o); itens.set(p.id, { def, obj: o, grupo: 'paciente' });
      }
      sujo = true;
    },
    modoMarcar(cb) { marcar = typeof cb === 'function' ? cb : null; renderer.domElement.style.cursor = marcar ? 'crosshair' : ''; },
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
        g.fillStyle = 'rgba(46,26,5,.86)'; g.fillRect(x + 8 * k, y - 11 * k, w, 22 * k); g.fillStyle = '#f2d7a4'; g.fillText(t, x + 15 * k, y + 5 * k);
        g.beginPath(); g.arc(x, y, 3.5 * k, 0, 7); g.fill();
      }
      g.font = `700 ${Math.round(14 * k)}px Georgia,serif`; g.fillStyle = 'rgba(242,215,164,.92)';
      g.fillText('VetCamp · Atlas 3D' + (legenda ? ' · ' + legenda : ''), 14 * k, c.height - 14 * k);
      return c.toDataURL('image/png');
    },
    redesenhar() { sujo = true; },
    destruir() { rodando = false; ro.disconnect(); limparCena(); ctl.dispose(); renderer.dispose(); renderer.forceContextLoss && renderer.forceContextLoss(); el.innerHTML = ''; cache.clear(); },
    _dbg: { cena, camera, ctl, superficie, noCorpo, resolver, itens, estado, G }
  };
  return api;
}

window.VCAtlas = { criar, temWebGL, versao: '1.0.0' };
