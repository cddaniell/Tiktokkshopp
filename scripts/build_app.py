#!/usr/bin/env python3
"""Gera o site próprio do VetCamp (app/public/index.html) a partir de vetcamp.html.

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
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no,viewport-fit=cover">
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
<style>:root{{padding-top:env(safe-area-inset-top,0px);padding-bottom:env(safe-area-inset-bottom,0px)}}html,body{{margin:0}}img{{max-width:100%}}[hidden]{{display:none!important}}</style>
</head>
<body>
{conteudo}
</body>
</html>
"""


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
    (SAIDA / "index.html").write_text(html, encoding="utf-8")

    versao = hashlib.sha256(html.encode()).hexdigest()[:10]
    sw = (RAIZ / "app" / "src" / "sw.js").read_text(encoding="utf-8").replace("__VERSAO__", versao)
    (SAIDA / "sw.js").write_text(sw, encoding="utf-8")
    # confere a sintaxe do service worker e dos scripts do link do cliente: um erro aqui faria o app não abrir sem internet
    import shutil, subprocess
    if shutil.which("node"):
        for arq in ("sw.js", "portal.js", "admin.js"):
            r = subprocess.run(["node", "--check", str(SAIDA / arq)], capture_output=True, text=True)
            if r.returncode != 0:
                raise SystemExit(f"Erro de sintaxe em app/public/{arq}:\n{r.stderr}")
    print(f"Gerado app/public/index.html ({len(html)//1024} KB) · versão {versao}")


if __name__ == "__main__":
    main()
