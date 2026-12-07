# VetCamp: site institucional e separação site / app

Data: 07/12/2026

## Como ficou a estrutura

| Endereço | O que abre |
|---|---|
| `vetcamp.com.br/` | Página institucional nova: leve, sem Firebase, feita para Google e redes sociais |
| `vetcamp.com.br/app` | O aplicativo, com o mesmo login, os mesmos dados e o mesmo modo offline |
| `/app?criar=1` e `/app?entrar=1` | Abrem direto o cadastro ou o login (botões do site) |
| `/conhecimento`, `/privacidade`, `/admin`, `/portal` | Sem mudança |

Escolhi `/app` no mesmo domínio em vez de `app.vetcamp.com.br`. Os motivos:
- não precisa de DNS novo nem de nova configuração de login do Google;
- o armazenamento offline e a sessão continuam no mesmo endereço;
- ninguém perde dados.

**Quem já usa não percebe a mudança.** A página `/` manda direto para `/app` quando:
- o VetCamp está instalado como app;
- já existe conta lembrada neste aparelho;
- a pessoa chega por um link antigo do app (`?acao=novo`, `#planos`, etc.).

`/?site=1` mostra o site mesmo para quem tem conta, e o botão "Voltar ao site" do app usa isso.

## 1. O que foi implementado

**Página institucional** (`app/src/site/inicio.html`), com estas seções:
- Abertura com o título "O prontuário do seu cavalo no bolso, mesmo longe do escritório.", subtítulo, "Testar grátis por 14 dias" e "Ver funcionalidades".
  - Celular 3D com 5 telas reais do app, que trocam sozinhas.
  - Flutuação leve e inclinação com o mouse, só no computador.
  - 3 etiquetas discretas com recursos reais.
- Faixa de destaques: atendimento a campo, reprodução, exportação de dados, Pix ou cartão.
- 4 demonstrações com telas reais: animais, ficha, histórico e agenda. Cada uma tem título, descrição e benefício.
- Como funciona, em 3 passos: cadastre, registre, consulte e compartilhe.
- 8 benefícios, com os mesmos textos da página de planos do app.
- Planos Essencial, Pro e Clínica com os preços reais do app.
  - Botão mensal ou anual, com o valor equivalente por mês e a economia no ano, calculados dos preços reais.
  - O Pro aparece destacado como "Recomendado para rotina cheia", o mesmo destaque que o app já usa.
  - Tabela comparativa completa (14 grupos), que abre por grupo e cabe no celular.
- Sobre: só o que é verdade (público, espécies, fase beta). Não cita pessoas nem números.
- Perguntas frequentes: as 13 do app mais 5 conferidas no código. São elas: sem internet, espécies, PDFs, instalação e proteção dos dados. Abrem com animação suave.
- Chamada final e rodapé com navegação, Central de conhecimento, Privacidade, Entrar e Criar conta.

**Partes preparadas que ficam escondidas até você preencher `app/src/site/config.json`:**
- vídeo do YouTube (miniatura e botão de play; só carrega o YouTube quando a pessoa toca);
- depoimentos (só aparecem os marcados como autorizados);
- botão flutuante e link de WhatsApp;
- e-mail, Instagram, razão social e CNPJ;
- GA4 e Meta Pixel (só carregam depois do "Aceitar" no aviso de cookies);
- código do Google Search Console.

**SEO:**
- título "VetCamp | Prontuário Veterinário para Equinos", descrição, endereço canônico;
- imagem de compartilhamento nova (`img/og-vetcamp.jpg`, 1200×630, com tela real);
- dados estruturados de software com os preços reais e das perguntas frequentes, sem notas ou avaliações inventadas;
- um único H1 e títulos em ordem.

**Medição própria:** o site manda visita, abertura dos planos e clique em cadastro para o mesmo painel "Visitas e funil" do admin.

**Hospedagem própria (SFTP):** `.htaccess` para `/app` e endereços sem `.html` funcionarem também no Apache.

## 2. O que foi melhorado

- **Zoom liberado no app.** Antes, o app bloqueava o gesto de pinça, o que é ruim para acessibilidade. No iPhone os campos ficam com no mínimo 16px, para a tela não dar zoom sozinha ao tocar num campo.
- O app aberto em `/app?criar=1` já começa na aba "Criar conta".
- Atalhos do app instalado, notificações e convites da clínica passam a abrir `/app`.
- O admin e a Central de conhecimento levam ao endereço novo.
- A política de segurança do servidor já aceita o vídeo do YouTube e o GA4 ou Pixel, para quando forem configurados.

## 3. O que foi preservado

- Todos os recursos do app, regras de negócio, preços, banco de dados e chaves internas `samvet`.
- O login, a sessão e os dados offline: o endereço é o mesmo, só muda o caminho.
- As páginas antigas e os links antigos: quem chega neles é levado ao app.
- A página de apresentação antiga continua dentro do app, sem uso em `/app`. Não apaguei nada.

## 4. Preparado, aguardando configuração

Tudo isso fica em `app/src/site/config.json`; campo vazio significa item escondido:
- WhatsApp, e-mail, Instagram, razão social e CNPJ;
- ID do vídeo, depoimentos, GA4, Meta Pixel e Search Console.

Depois de preencher, rode `python3 scripts/build_app.py` e publique.

**Formato de um depoimento:**

```json
{"nome": "Dra. Fulana", "cidade": "Cidade/UF", "texto": "...", "autorizado": true}
```

## 5. O que precisa da sua autorização (não implementei)

Ideias levantadas na auditoria de UX do app:

- **Convite para instalar o app.**
  - No Android aparece o botão do navegador.
  - No iPhone aparece uma dica de "Compartilhar › Adicionar à Tela de Início".
  - O convite só aparece depois do 2º uso e não se repete se a pessoa fechar.
- **Lembretes automáticos ao proprietário.** Hoje os lembretes de vacina, vermífugo e retorno já existem, com mensagem pronta de WhatsApp. A ideia é avisar sozinho, X dias antes.
- **Nota de voz anexada ao atendimento**, com o áudio guardado e não só o texto ditado.
- **Relatório mensal em PDF por proprietário**, com um toque para enviar.
- **Remover do código do app a página de apresentação antiga**, que deixou de ser usada. Isso reduz o tamanho do app.

## 6. Problemas encontrados

- **Corrigido:** o link de cadastro abria na aba "Entrar". O app voltava para "Entrar" ao terminar de carregar.
- **Já existiam antes:** os testes antigos `t8` (título a 320px) e `t13` também falham na versão anterior. Não foram causados por esta mudança.
- **Não verificável daqui:** a rede deste ambiente bloqueia o site publicado. Confira no seu celular depois da publicação.
- **Faltam dados reais:** não há WhatsApp, e-mail, CNPJ, página de Termos de Uso, depoimentos nem vídeo no projeto. Por isso essas partes ficam escondidas.

## 7. Como testar

1. Numa aba anônima, abra `vetcamp.com.br`. Deve aparecer o site novo.
2. Toque em "Testar grátis por 14 dias". Deve abrir `/app` na aba "Criar conta".
3. No celular em que você já usa o VetCamp, abra `vetcamp.com.br`. Deve ir direto ao app.
4. Abra o app instalado. Deve abrir normalmente.
5. Ative o modo avião e abra o app. Deve abrir offline.
6. Em "Planos", troque entre Mensal e Anual. Abra uma pergunta e um grupo da comparação.
7. Ative "Reduzir movimento" no aparelho. O celular da abertura para de flutuar e trocar de tela.
8. Cole o link no WhatsApp. Deve aparecer a imagem nova com o título.

**Resultados aqui (emulador):**
- Redirecionamentos: 10 de 10 casos certos.
- Offline: `/`, `/app` e `/app?acao=novo` abrem sem internet.
- Site a 390px e a 1366px: sem rolagem lateral e sem erros, fora a medição bloqueada pela rede do teste.
- Lighthouse do site:

| Acessibilidade | SEO | Boas práticas | Desempenho |
|---|---|---|---|
| 100 | 100 | 96 | 85 |

O desempenho foi medido com outros testes rodando ao mesmo tempo e sem compressão; o Firebase comprime.
- A bateria de regressão do app rodou no endereço novo `/app`.

## 8. Arquivos modificados

**Novos:**
- `app/src/site/inicio.html` e `app/src/site/config.json`
- `scripts/site_dados.js`
- `app/public/img/telas/*.webp` e `app/public/img/og-vetcamp.jpg`
- `app/public/.htaccess`
- `app/public/app.html` (gerado)

**Alterados:**
- `scripts/build_app.py`
- `app/src/shim.js` e `app/src/sw.js`
- `app/public/index.html` (gerado; agora é o site)
- `app/public/manifest.webmanifest`, `admin.js` e `privacidade.html`
- `functions/publico.js`
- `vetcamp.html` (endereço das notificações e do convite)
- `firebase.json` (política de segurança)
- `app/LEIA-ME.md`

## 9. Configurações necessárias

**Pendências de antes:**
- Google Cloud › Credenciais (OAuth):
  - origem `https://vetcamp.com.br`;
  - redirecionamento `https://vetcamp.com.br/__/auth/handler`.

  Só depois disso publico a mudança de login do .com.br, que continua guardada.
- Chave do Asaas nos Secrets do GitHub.
- Aprovação do AdSense e do bloco premiado do Ad Manager.
- Produtos reais no Mercado e artigos reais na Central.
- Na Política de privacidade, preencher `[E-MAIL DE CONTATO]` e `[DATA]`.

**Novas:**
- Número de WhatsApp comercial e e-mail profissional (ex.: contato@vetcamp.com.br).
- Razão social e CNPJ para o rodapé.
- Página de Termos de Uso: o texto jurídico precisa ser seu ou do seu advogado.
- Quem está por trás do VetCamp (nome, CRMV, história) para a seção Sobre, se quiser.
- Vídeo de apresentação (ex.: Agro Viva) no YouTube; basta o ID.
- Depoimentos reais com autorização por escrito. Sugestão para o beta:
  - pedir pelo próprio app 30 dias após o cadastro, com uma pergunta curta e uma caixa "autorizo publicar";
  - ou pedir por WhatsApp aos primeiros usuários ativos.
- IDs do GA4 e do Meta Pixel, se quiser usar.
- Google Search Console:
  1. Adicione a propriedade `vetcamp.com.br`.
  2. Escolha a verificação por "tag HTML" e cole o código em `search_console`.
  3. Publique.
  4. Envie `https://vetcamp.com.br/sitemap.xml` em "Sitemaps".

## Ideias, separadas

**Dá para implementar já (com sua autorização):**
- Convite para instalar o app.
- Tirar do app a página de apresentação antiga.
- Página "Novidades" a partir das atualizações.
- Comparação de planos também dentro do app.

**Dependem de informação sua:**
- WhatsApp, e-mail, CNPJ, Termos, depoimentos, vídeo, Sobre, GA4 e Pixel.

**Desenvolvimento futuro:**
- Lembrete automático ao proprietário.
- Relatório mensal por proprietário.
- Nota de voz anexada.
- Página de cada recurso (ex.: "/reproducao-equina") para o Google.

**Custo ou complexidade maior:**
- Subdomínio `app.vetcamp.com.br`: precisa de DNS e OAuth e pode exigir novo login de todos.
- Aplicativo nas lojas (Play Store e App Store).
- Envio automático de WhatsApp: a API oficial do WhatsApp é paga por conversa.
