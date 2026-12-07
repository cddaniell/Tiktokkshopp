#!/usr/bin/env python3
"""Gera o site próprio do VetCamp a partir de vetcamp.html.

app/public/app.html   -> o aplicativo (aberto em /app)
app/public/index.html -> a página institucional (/), feita de app/src/site/inicio.html
                         com os planos, preços e perguntas tirados do próprio app

O mesmo vetcamp.html continua sendo o app publicado dentro do Claude. Este script
embrulha esse conteúdo numa página completa e acrescenta o Firebase (login por
e-mail, banco e arquivos) pela ponte app/src/shim.js.

Uso:  python3 scripts/build_app.py
"""
import base64
import hashlib
import pathlib
import re

RAIZ = pathlib.Path(__file__).resolve().parent.parent
FONTE = RAIZ / "vetcamp.html"
SHIM = RAIZ / "app" / "src" / "shim.js"
SAIDA = RAIZ / "app" / "public"
FIREBASE_VERSAO = "10.12.2"
SDK = ["app", "app-check", "auth", "firestore", "storage", "messaging"]
SDK_SOB_DEMANDA = ["storage", "messaging"]

PAGINA = """<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
__CSP__
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="theme-color" content="#5b381b">
<meta name="description" content="VetCamp: prontuário veterinário para grandes animais, principalmente equinos.">
<link rel="manifest" href="manifest.webmanifest">
<link rel="icon" href="icons/icon-192.png">
<link rel="apple-touch-icon" href="icons/icon-180.png">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-title" content="VetCamp">
<script>
/* endereço oficial: https://vetcamp.web.app — os endereços técnicos do projeto levam para ele */
(function(){{var h=location.hostname;if(h!=='vetcamp-1704e.web.app'&&h!=='vetcamp-1704e.firebaseapp.com')return;
try{{for(var i=0;i<localStorage.length;i++){{var k=localStorage.key(i);if(/pendentes$/.test(k)&&(JSON.parse(localStorage.getItem(k)||'[]')||[]).length)return}}}}catch(e){{}}
location.replace('https://vetcamp.web.app'+location.pathname+location.search+location.hash)}})();
</script>
<style>:root{{padding-top:env(safe-area-inset-top,0px);padding-bottom:env(safe-area-inset-bottom,0px)}}html,body{{margin:0}}img{{max-width:100%}}[hidden]{{display:none!important}}@supports (-webkit-touch-callout:none){{input:not([type=checkbox]):not([type=radio]),select,textarea{{font-size:max(16px,1em)}}}}</style>
</head>
<body>
{conteudo}
</body>
</html>
"""


SITE = RAIZ / "app" / "src" / "site"
IC = {  # ícones de traço simples (24x24)
    "ok": '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
    "centro": '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18M8 13h3M8 16h6"/>',
    "painel": '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
    "hist": '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    "agenda": '<path d="M7 3v3M17 3v3M4 9h16M5 5h14a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1z"/>',
    "fin": '<path d="M12 3v18M16.5 7.5c-.7-1.2-2.4-2-4.5-2-2.5 0-4.5 1.3-4.5 3.2 0 4.3 9 2.3 9 6.6 0 1.9-2 3.2-4.5 3.2-2.1 0-3.8-.8-4.5-2"/>',
    "ferr": '<path d="M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.5 2.5-2.5-.5-.5-2.5z"/>',
    "equipe": '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 4.5a3.5 3.5 0 0 1 0 7M18 14a6 6 0 0 1 3.5 6"/>',
}


def ic(nome, cls="ic"):
    return f'<svg class="{cls}" viewBox="0 0 24 24" aria-hidden="true">{IC.get(nome, IC["ok"])}</svg>'


def esc(t):
    import html as h
    return h.escape(str(t), quote=True)


def real(v):
    if float(v).is_integer():
        return f"{int(v):,}".replace(",", ".")
    s = f"{v:,.2f}".replace(",", "X").replace(".", ",").replace("X", ".")
    return s


PAGINA_PLANOS = ""


def gerar_planos(tpl, compara, pl, curto, ordem):
    """Página /planos: a comparação completa, fora da página inicial."""
    estilo = re.search(r"<style>.*?</style>", tpl, re.S).group(0)
    topo = re.search(r'<header class="topo".*?</header>', tpl, re.S).group(0)
    topo = topo.replace('href="#topo"', 'href="/"').replace('href="#', 'href="/#')
    rodape = re.search(r'<footer class="rod".*?</footer>', tpl, re.S).group(0).replace('href="#', 'href="/#')
    resumo = "".join(f'<a class="pl-res" href="/#planos-e-precos"><b>{esc(curto[i])}</b><span>R$ {real(pl[i]["mensal"])}/mês</span><small>ou R$ {real(pl[i]["anual"])}/ano</small></a>' for i in ordem)
    js = ("(function(){var d=document;d.documentElement.classList.add('js');var c=false;try{c=matchMedia('(prefers-reduced-motion: reduce)').matches}catch(e){}"
          "var a=d.querySelector('.abre'),m=d.getElementById('menu');a.addEventListener('click',function(){var o=m.classList.toggle('aberto');a.setAttribute('aria-expanded',o?'true':'false')});"
          "d.querySelectorAll('.rv').forEach(function(e){e.classList.add('vis')});"
          "d.getElementById('abre-tudo').addEventListener('click',function(){var t=this.getAttribute('aria-pressed')!=='true';this.setAttribute('aria-pressed',t?'true':'false');this.textContent=t?'Fechar todos':'Abrir todos';d.querySelectorAll('.grupo').forEach(function(g){g.open=t})});"
          "var y=d.getElementById('ano');if(y)y.textContent=new Date().getFullYear()})();")
    html = f"""<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
__CSP__
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>Compare os planos | VetCamp</title>
<meta name="description" content="Comparação completa dos planos Essencial, Pro e Clínica do VetCamp: prontuário, reprodução, sanidade, agenda, documentos, financeiro, Estagiário IA e equipe.">
<meta name="theme-color" content="#24170c">
<link rel="canonical" href="https://vetcamp.com.br/planos">
<link rel="icon" href="icons/icon-192.png">
<meta property="og:title" content="Compare os planos | VetCamp">
<meta property="og:image" content="https://vetcamp.com.br/img/og-vetcamp.jpg">
{estilo}
<style>.pl-topo{{padding:clamp(40px,7vw,72px) 0 clamp(36px,6vw,56px)}}.pl-resumo{{display:grid;grid-template-columns:repeat(3,1fr);gap:12px;margin-top:24px}}
.pl-res{{display:grid;gap:2px;padding:16px;border-radius:14px;background:rgba(255,255,255,.1);border:1px solid rgba(255,255,255,.2);color:#fff;text-decoration:none}}.pl-res span{{font-size:1.3rem;font-weight:800}}.pl-res small{{color:#e6d3b8}}
.compara{{display:grid;gap:10px;margin:0}}.compara-acoes{{display:flex;justify-content:flex-end;margin-bottom:6px}}
@media (max-width:620px){{.pl-resumo{{grid-template-columns:1fr;gap:8px}}.pl-res{{grid-template-columns:1fr auto;align-items:baseline;padding:12px 16px}}.pl-res span{{font-size:1.1rem}}.pl-res small{{grid-column:1/-1}}}}</style>
</head>
<body>
{topo}
<main id="conteudo">
<section class="foto f-campo pl-topo" aria-labelledby="h-comp"><div class="cx"><div class="cab" style="margin-bottom:0"><span class="selo">Planos</span><h1 id="h-comp" style="font-size:clamp(2rem,1.4rem + 2.6vw,3rem)">Compare os planos em detalhe</h1>
<p>Todos os recursos de cada plano, por assunto. Toque num assunto para abrir.</p></div><div class="pl-resumo">{resumo}</div></div></section>
<section class="bege" style="padding-top:40px"><div class="cx"><div class="compara-acoes"><button type="button" class="bt bt-s" id="abre-tudo" aria-pressed="false">Abrir todos</button></div>
<div class="compara">
{compara}
</div>
<div class="acoes" style="justify-content:center;margin-top:36px"><a class="bt bt-p" href="/app?criar=1" data-ev="cadClique">Testar grátis por 14 dias</a><a class="bt bt-s" href="/#planos-e-precos">Voltar aos planos</a></div>
</div></section>
</main>
{rodape}
<script>{js}</script>
</body>
</html>
"""
    blocos = re.findall(r"<script>(.*?)</script>", html, flags=re.S)
    hashes = " ".join("'sha256-" + base64.b64encode(hashlib.sha256(b.encode()).digest()).decode() + "'" for b in blocos)
    return html.replace("__CSP__", f'<meta http-equiv="Content-Security-Policy" content="script-src \'self\' {hashes}; object-src \'none\'; base-uri \'self\'">', 1)


def gerar_site():
    import json, subprocess
    dados = json.loads(subprocess.run(["node", str(RAIZ / "scripts" / "site_dados.js")], capture_output=True, text=True, check=True).stdout)
    cfg = json.loads((SITE / "config.json").read_text(encoding="utf-8"))
    tpl = (SITE / "inicio.html").read_text(encoding="utf-8")
    pl, txt = dados["planos"], dados["txt"]
    ordem = ["essencial", "pro", "clinica"]
    curto = {"essencial": "Essencial", "pro": "Pro", "clinica": "Clínica"}

    # benefícios (os mesmos textos da página de planos do app)
    valor = "\n".join(f'      <article class="card rv">{ic(i)}<h3>{esc(t)}</h3><p>{esc(d)}</p></article>' for i, t, d in dados["valor"])

    # cartões de planos com preços reais
    cartoes = []
    for id_ in ordem:
        p, t = pl[id_], txt[id_]
        dest = id_ == "pro"  # o app destaca o Pro como "Recomendado para rotina cheia"
        teste = p.get("testeDias") or 0
        eq_mes = real(p["anual"] / 12)
        econ = p["mensal"] * 12 - p["anual"]
        extra = ""
        if id_ == "clinica":
            extra = f'<p class="preco-n">Vaga extra: veterinário R$ {real(p["precoVetExtra"])} · auxiliar R$ {real(p["precoAuxExtra"])} por mês</p>'
        cta = f"Testar grátis por {teste} dias" if teste else f"Assinar o {curto[id_]}"
        ben = "".join(f"<li>{ic('ok')}<span>{esc(b)}</span></li>" for b in t["ben"])
        cartoes.append(
            f'      <article class="plano{" dest" if dest else ""} rv" aria-labelledby="pl-{id_}">'
            + ('<span class="fita">Recomendado para rotina cheia</span>' if dest else "")
            + f'<div><h3 id="pl-{id_}">{esc(curto[id_])}</h3><p class="frase">{esc(t["frase"])}</p></div>'
            + f'<div><p class="preco"><b><span class="mensal-so">R$ {real(p["mensal"])}</span><span class="anual-so">R$ {real(p["anual"])}</span></b>'
            + '<span class="mensal-so">/mês</span><span class="anual-so">/ano</span></p>'
            + f'<p class="preco-n"><span class="mensal-so">{"Sem cobrança nos " + str(teste) + " dias de teste" if teste else "Sem teste grátis"}</span>'
            + f'<span class="anual-so">Equivale a R$ {eq_mes}/mês · economia de R$ {real(econ)} no ano</span></p>{extra}</div>'
            + f"<ul>{ben}</ul>"
            + f'<p class="para"><b>Para quem:</b> {esc(t["para"])}</p>'
            + f'<a class="bt {"bt-p" if dest or id_ == "essencial" else "bt-s"}" href="/app?criar=1" data-ev="cadClique">{esc(cta)}</a></article>'
        )
    planos = "\n".join(cartoes)

    # tabela de comparação (a mesma do app), um grupo por bloco
    def cel(v):
        if v == 1 or v is True:
            return f"<td>{ic('ok')}<span class=\"sr\">Incluído</span></td>"
        if not v:
            return '<td><span class="nao" aria-hidden="true"></span><span class="sr">Não incluído</span></td>'
        return f"<td><small>{esc(v)}</small></td>"
    grupos = []
    for i, (nome, linhas) in enumerate(dados["comp"]):
        corpo = "".join(f"<tr><th scope=\"row\">{esc(l[0])}</th>{cel(l[1])}{cel(l[2])}{cel(l[3])}</tr>" for l in linhas)
        grupos.append(
            f'      <details class="grupo"{" open" if i == 0 else ""}><summary>{esc(nome)}</summary><div class="tab"><table>'
            f'<thead><tr><th scope="col">Recurso</th><th scope="col">Essencial</th><th scope="col">Pro</th><th scope="col">Clínica</th></tr></thead>'
            f"<tbody>{corpo}</tbody></table></div></details>")
    compara = "\n".join(grupos)

    # perguntas: as do app + algumas sobre o uso, conferidas no código do app
    extras = [
        ("Funciona sem internet?", "Sim. Depois do primeiro acesso, dá para abrir o app e registrar atendimentos, doses, cobranças e agenda sem sinal. O que foi feito fica guardado no aparelho e sincroniza sozinho quando a internet volta. O Estagiário IA, a criação de conta e o pagamento precisam de conexão."),
        ("Para quais espécies o VetCamp serve?", "Foi pensado para equinos, muares e asininos, e também permite cadastrar bovinos, bubalinos, ovinos, caprinos, suínos, cães, gatos e aves."),
        ("Consigo gerar documentos em PDF?", "Sim. Ficha do animal, carteira de vacinação, receituário, atestados, laudos e orçamentos saem em PDF com seus dados profissionais, prontos para imprimir ou enviar ao proprietário pelo WhatsApp."),
        ("Preciso instalar alguma coisa?", "Não é obrigatório. O VetCamp abre no navegador do celular ou do computador. Se preferir, instale como aplicativo pela opção do navegador (Adicionar à tela inicial) para abrir com um toque, inclusive sem internet."),
        ("Meus dados ficam protegidos?", "Cada conta entra com e-mail e senha ou com o Google, e as regras do servidor só deixam cada pessoa ver os dados da própria conta ou da clínica da qual faz parte. Você pode exportar uma cópia de tudo quando quiser. Veja a Política de privacidade para mais detalhes."),
    ]
    faq_lista = list(dados["faq"])
    pos = next((i for i, f in enumerate(faq_lista) if "celular" in f[0]), len(faq_lista))
    faq_lista[pos + 1:pos + 1] = extras
    # perguntas agrupadas por assunto (abas no site; sem JavaScript aparecem todas, com o título do assunto)
    TEMAS = [("uso", "Uso no dia a dia", r"celular|internet|espécies|PDF|instalar"),
             ("planos", "Planos", r"diferença|Clínica|mudar de plano"),
             ("pagamento", "Teste e pagamento", r"14 dias|cancelar|anual|pagamento|atrasar"),
             ("ia", "Estagiário IA", r"Estagiário|minutos"),
             ("dados", "Dados e suporte", r"dados|suporte")]
    def tema_de(q):
        for tid, _, rx in TEMAS:
            if re.search(rx, q, re.I):
                return tid
        return "dados"
    grupos_faq = {t[0]: [] for t in TEMAS}
    for q, r in faq_lista:
        grupos_faq[tema_de(q)].append((q, r))
    abas = "".join(f'<button type="button" role="tab" id="tema-{tid}" data-tema="{tid}" aria-selected="false">{esc(nome)}<span>{len(grupos_faq[tid])}</span></button>'
                   for tid, nome, _ in TEMAS if grupos_faq[tid])
    corpo_faq = ""
    for tid, nome, _ in TEMAS:
        if not grupos_faq[tid]:
            continue
        corpo_faq += f"      <h3>{esc(nome)}</h3>\n" + "\n".join(
            f'      <details data-tema="{tid}"><summary>{esc(q)}</summary><div class="resp"><p>{esc(r)}</p></div></details>' for q, r in grupos_faq[tid]) + "\n"
    faq = (f'    <div class="temas" role="tablist" aria-label="Assuntos das perguntas">{abas}</div>\n'
           f'    <div class="faq">\n{corpo_faq}    </div>')

    # dados estruturados para o Google: só informações reais (sem notas ou avaliações)
    ofertas = [{"@type": "Offer", "name": curto[i], "price": f'{pl[i]["mensal"]:.2f}', "priceCurrency": "BRL",
                "category": "subscription"} for i in ordem]
    ld = [{"@context": "https://schema.org", "@type": "SoftwareApplication", "name": "VetCamp",
           "applicationCategory": "BusinessApplication", "operatingSystem": "Android, iOS, Windows, macOS (navegador)",
           "description": "Prontuário veterinário para equinos e grandes animais, com modo offline.",
           "url": "https://vetcamp.com.br/", "inLanguage": "pt-BR", "offers": ofertas},
          {"@context": "https://schema.org", "@type": "FAQPage", "mainEntity": [
              {"@type": "Question", "name": q, "acceptedAnswer": {"@type": "Answer", "text": r}} for q, r in faq_lista]}]
    if cfg.get("empresa"):
        org = {"@context": "https://schema.org", "@type": "Organization", "name": cfg["empresa"], "url": "https://vetcamp.com.br/",
               "logo": "https://vetcamp.com.br/icons/icon-512.png"}
        if cfg.get("instagram"):
            org["sameAs"] = ["https://www.instagram.com/" + cfg["instagram"].lstrip("@")]
        ld.append(org)
    jsonld = "\n".join('<script type="application/ld+json">' + json.dumps(x, ensure_ascii=False).replace("</", "<\\/") + "</script>" for x in ld)

    # contato: só aparece o que estiver preenchido em app/src/site/config.json
    zap = re.sub(r"\D", "", cfg.get("whatsapp") or "")
    contato = []
    if zap:
        contato.append(f'<li><a href="https://wa.me/{zap}" rel="noopener" target="_blank">WhatsApp</a></li>')
    if cfg.get("email"):
        contato.append(f'<li><a href="mailto:{esc(cfg["email"])}">{esc(cfg["email"])}</a></li>')
    if cfg.get("instagram"):
        u = cfg["instagram"].lstrip("@")
        contato.append(f'<li><a href="https://www.instagram.com/{esc(u)}" rel="noopener" target="_blank">Instagram</a></li>')
    whats = ""
    if zap:
        whats = (f'<a class="zap" href="https://wa.me/{zap}?text={esc("Olá! Quero saber mais sobre o VetCamp.")}" target="_blank" rel="noopener" aria-label="Conversar no WhatsApp" data-ev="whatsapp">'
                 '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8s-.4-.1-.6.1-.6.8-.8 1-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.3-.4.3-.4.8-1.3a.5.5 0 0 0 0-.5l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.8 11.9 11.9 0 0 0 4.6 4c1.7.7 2.4.8 3.2.7a2.8 2.8 0 0 0 1.8-1.3 2.3 2.3 0 0 0 .2-1.3c-.1-.1-.3-.2-.5-.3z"/></svg></a>')
    empresa = ""
    if cfg.get("empresa"):
        empresa = " · " + esc(cfg["empresa"]) + (" · CNPJ " + esc(cfg["cnpj"]) if cfg.get("cnpj") else "")

    video = ""
    if cfg.get("video_youtube_id"):
        vid = esc(cfg["video_youtube_id"])
        video = ('<section id="video" aria-labelledby="h-video"><div class="cx"><div class="cab centro rv"><span class="selo">Veja na prática</span>'
                 '<h2 id="h-video">O VetCamp em poucos minutos</h2></div><div class="video rv">'
                 f'<button type="button" data-id="{vid}" aria-label="Assistir ao vídeo"><img src="https://i.ytimg.com/vi/{vid}/hqdefault.jpg" alt="" loading="lazy"><span class="play"></span></button></div></div></section>')
    deps = [x for x in cfg.get("depoimentos") or [] if x.get("autorizado") and x.get("texto") and x.get("nome")]
    depo = ""
    if deps:
        itens = "".join(f'<figure class="dep rv"><blockquote>“{esc(x["texto"])}”</blockquote><figcaption>{esc(x["nome"])}<span>{esc(x.get("cidade", ""))}</span></figcaption></figure>' for x in deps)
        depo = ('<section class="cinza" id="depoimentos" aria-labelledby="h-dep"><div class="cx"><div class="cab centro rv"><span class="selo">Quem usa</span>'
                f'<h2 id="h-dep">O que dizem os veterinários</h2></div><div class="deps">{itens}</div></div></section>')
    verifica = ""
    if cfg.get("search_console"):
        verifica = f'<meta name="google-site-verification" content="{esc(cfg["search_console"])}">'

    projeto = re.search(r'projectId:\s*"([^"]+)"', (SAIDA / "firebase-config.js").read_text(encoding="utf-8")).group(1)
    conf = {"evento": f"https://southamerica-east1-{projeto}.cloudfunctions.net/vetcampEvento",
            "ga4": cfg.get("ga4") or "", "pixel": re.sub(r"\D", "", cfg.get("meta_pixel") or "")}
    trocas = {"<!--VALOR-->": valor, "<!--PLANOS-->": planos, "<!--FAQ-->": faq,
              "<!--JSONLD-->": jsonld, "<!--CONTATO-->": "".join(contato), "<!--WHATS-->": whats, "<!--EMPRESA-->": empresa,
              "<!--VIDEO-->": video, "<!--DEPOIMENTOS-->": depo, "<!--VERIFICA-->": verifica,
              "__CFG__": json.dumps(conf)}
    for k, v in trocas.items():
        if k not in tpl:
            raise SystemExit(f"Marcador {k} não encontrado em app/src/site/inicio.html")
        tpl = tpl.replace(k, v)
    global PAGINA_PLANOS
    PAGINA_PLANOS = gerar_planos(tpl, compara, pl, curto, ordem)
    blocos = re.findall(r"<script>(.*?)</script>", tpl, flags=re.S)
    hashes = " ".join("'sha256-" + base64.b64encode(hashlib.sha256(b.encode()).digest()).decode() + "'" for b in blocos)
    fora = (" https://www.googletagmanager.com" if conf["ga4"] else "") + (" https://connect.facebook.net" if conf["pixel"] else "")
    csp = f"script-src 'self' {hashes}{fora}; object-src 'none'; base-uri 'self'"
    return tpl.replace("<!--CSP-->", f'<meta http-equiv="Content-Security-Policy" content="{csp}">', 1)


def main() -> None:
    fonte = FONTE.read_text(encoding="utf-8")
    scripts = "".join(
        f'<script src="lib/firebase-{m}-compat.js"></script>\n'
        for m in SDK if m not in SDK_SOB_DEMANDA
    )
    # módulos pesados e raros (fotos na nuvem, notificações) carregam só quando forem usados
    scripts += ('<script>window.SAMVET_SDK=(function(){var p={};return function(m){if(!/^(' + "|".join(SDK_SOB_DEMANDA) + ')$/.test(m))return Promise.reject(new Error("sdk"));'
                'return p[m]||(p[m]=new Promise(function(ok,erro){var s=document.createElement("script");s.src="lib/firebase-"+m+"-compat.js";s.onload=ok;'
                's.onerror=function(){delete p[m];erro(new Error("Sem conexão para carregar "+m))};document.head.appendChild(s)}))}})();</script>\n')
    scripts += '<script src="firebase-config.js"></script>\n<script>\n' + SHIM.read_text(encoding="utf-8") + "\n</script>\n"
    # a ponte precisa rodar antes do script principal do VetCamp
    partes = re.split(r"(?m)^<script>$", fonte, maxsplit=1)
    if len(partes) != 2:
        raise SystemExit("Não encontrei o <script> principal em vetcamp.html")
    conteudo = partes[0] + scripts + "<script>" + partes[1]
    conteudo = conteudo.replace('<meta name="claude:viewport-fit-sides" content="cover">\n', "")
    html = PAGINA.format(conteudo=conteudo)
    # bibliotecas servidas pelo próprio site (mesmas versões, sem depender de sites de terceiros)
    for m in SDK:
        if not (SAIDA / "lib" / f"firebase-{m}-compat.js").exists():
            raise SystemExit(f"Falta app/public/lib/firebase-{m}-compat.js (Firebase {FIREBASE_VERSAO})")
    # política de conteúdo: só roda script do próprio site ou os blocos desta página, conferidos por hash
    blocos = re.findall(r"<script>(.*?)</script>", html, flags=re.S)
    hashes = " ".join("'sha256-" + base64.b64encode(hashlib.sha256(b.encode()).digest()).decode() + "'" for b in blocos)
    csp = ("script-src 'self' " + hashes + " https://apis.google.com https://www.gstatic.com https://www.google.com https://www.recaptcha.net"
           # anúncio premiado do Estagiário IA (Google Ad Manager): só carrega quando a pessoa toca em "Assistir anúncio"
           " https://securepubads.g.doubleclick.net https://pagead2.googlesyndication.com https://tpc.googlesyndication.com; "
           "object-src 'none'; base-uri 'self'")
    html = html.replace("__CSP__", f'<meta http-equiv="Content-Security-Policy" content="{csp}">', 1)
    SAIDA.mkdir(parents=True, exist_ok=True)
    (SAIDA / "app.html").write_text(html, encoding="utf-8")
    site = gerar_site()
    (SAIDA / "index.html").write_text(site, encoding="utf-8")
    (SAIDA / "planos.html").write_text(PAGINA_PLANOS, encoding="utf-8")

    versao = hashlib.sha256((html + site).encode()).hexdigest()[:10]
    sw = (RAIZ / "app" / "src" / "sw.js").read_text(encoding="utf-8").replace("__VERSAO__", versao)
    (SAIDA / "sw.js").write_text(sw, encoding="utf-8")
    # confere a sintaxe do service worker e dos scripts do link do cliente: um erro aqui faria o app não abrir sem internet
    import shutil, subprocess
    if shutil.which("node"):
        for arq in ("sw.js", "portal.js", "admin.js"):
            r = subprocess.run(["node", "--check", str(SAIDA / arq)], capture_output=True, text=True)
            if r.returncode != 0:
                raise SystemExit(f"Erro de sintaxe em app/public/{arq}:\n{r.stderr}")
    print(f"Gerado app/public/app.html ({len(html)//1024} KB) e index.html ({len(site)//1024} KB) · versão {versao}")


if __name__ == "__main__":
    main()
