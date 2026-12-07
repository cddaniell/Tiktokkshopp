# VetCamp

- O nome oficial do aplicativo é **VetCamp** (antes chamado SAMVET). Use sempre "VetCamp" em textos visíveis.
- Quando o usuário falar "Sonnet" ou "SamVet" (ditado por voz), ele quer dizer **VetCamp**, o aplicativo deste repositório: um prontuário veterinário. Não é o modelo Claude Sonnet.
- O app fica em `vetcamp.html` e está publicado como artifact em https://claude.ai/artifact/D2CL9WbAYCemogA4goCkSN
- Site próprio no ar: **https://vetcamp.com.br** (endereço oficial; projeto Firebase `vetcamp-1704e`). O `vetcamp.web.app` é só reserva: quem abre é levado ao .com.br (fica no web.app com `?reserva=1`). O login com Google usa o próprio endereço (`/__/auth/handler`).
- O site próprio (Firebase) é gerado a partir do mesmo arquivo por `scripts/build_app.py`; veja `app/LEIA-ME.md`.
- Não renomear identificadores internos com "samvet" (chaves do localStorage, caminho `data/users/<id>/samvet/...` no banco, `window.SAMVET_*`): mudar isso faz os usuários perderem acesso aos dados já salvos.
- Responder sempre em português do Brasil.
- **Publicar só com autorização:** antes de qualquer `git push` (que publica o site pelo GitHub Actions) ou de publicar o artifact, mostrar o que mudou e pedir autorização ao usuário. Nunca publicar sem um "pode publicar".
- **Paleta oficial (Espresso Bronze, desde dez/2026):** #0F0905 · #1A110A · #4A2A20 · #A8703F · #C8894A · #E0A96D · #F3DDBB · #FAF4EC. Toda cor nova (app, site, admin, PDF) deve sair dessa paleta ou de tons entre elas; vermelho/verde/azul só para estados (internado, alta, erro). Visual limpo e profissional: cores sólidas com textura fina discreta, **sem brilho/neon** (nada de halo, glow ou reflexo passando); botões com mola suave e chaves liga/desliga elásticas (`input.liga`).
