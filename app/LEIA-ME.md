# VetCamp · site próprio

O VetCamp roda em dois lugares, com o **mesmo código** (`vetcamp.html`):

| Onde | Login | Endereço |
|---|---|---|
| Dentro do Claude (artifact) | conta Claude | https://claude.ai/artifact/D2CL9WbAYCemogA4goCkSN |
| Site próprio | e-mail e senha do próprio VetCamp | **https://vetcamp.web.app** (projeto Firebase `vetcamp-1704e`; o endereço antigo vetcamp-1704e.web.app continua funcionando) |

O script `scripts/build_app.py` gera o aplicativo (`app/public/app.html`, aberto em `/app`) a partir do `vetcamp.html` e a página institucional (`app/public/index.html`, em `/`) a partir de `app/src/site/inicio.html`. Planos, preços, comparação e perguntas da página vêm do próprio app (`scripts/site_dados.js`). Contato, WhatsApp, vídeo, depoimentos, GA4 e Meta Pixel ficam em `app/src/site/config.json`: campo vazio = item escondido.
Toda mudança feita no VetCamp vale para os dois.

## Configurar uma vez (cerca de 20 minutos)

### 1. Criar o projeto no Firebase
1. Acesse https://console.firebase.google.com e entre com sua conta Google.
2. **Adicionar projeto** → nome `vetcamp` → pode desligar o Google Analytics → **Criar projeto**.

### 2. Ligar o login por e-mail
1. No menu, **Criação › Authentication › Vamos começar**.
2. Aba **Método de login** → **E-mail/senha** → **Ativar** → **Salvar**.
3. (Opcional) Aba **Modelos** → mude o idioma dos e-mails para **Português (Brasil)**.

### 2b. (Opcional) Login com Google
1. **Authentication › Método de login › Adicionar novo provedor › Google**.
2. Ligue **Ativar**, escolha o **e-mail de suporte** (o seu) e **Salvar**.
Na tela inicial do VetCamp aparece o botão **Entrar com Google**.

### 3. Criar o banco de dados
1. **Criação › Firestore Database › Criar banco de dados**.
2. Local: **southamerica-east1 (São Paulo)**. Modo: **produção**.

### 4. Registrar o site e copiar a configuração
1. Engrenagem **⚙ › Configurações do projeto** → em "Seus apps", toque no ícone **</>** (Web).
2. Apelido `vetcamp` → marque **Também configurar o Firebase Hosting** → **Registrar app**.
3. Copie o bloco `firebaseConfig` e **mande para o Claude**. Ele preenche o arquivo `app/public/firebase-config.js`.
   (Esses valores não são senhas: são feitos para ficar no site.)

### 5. Deixar o GitHub publicar sozinho
1. **⚙ › Configurações do projeto › Contas de serviço** → **Gerar nova chave privada** → baixa um arquivo `.json`.
   Guarde com cuidado: esse arquivo **é** uma senha.
2. No GitHub, abra o repositório → **Settings › Secrets and variables › Actions › New repository secret**:
   - `FIREBASE_SERVICE_ACCOUNT` → cole **todo** o conteúdo do arquivo `.json`.
   - `FIREBASE_PROJECT_ID` → o ID do projeto (aparece em Configurações do projeto, ex.: `vetcamp-1a2b3`).
3. Dê permissão à chave: abra https://console.cloud.google.com/iam-admin/iam?project=SEU-PROJETO,
   edite (✏️) a conta `firebase-adminsdk-...` e adicione os papéis **Administrador do Firebase**
   e **Usuário da conta de serviço**. Sem isso a publicação falha com "does not have permission".
4. Pronto: a cada mudança, o GitHub publica o site sozinho (aba **Actions** mostra o andamento).
   Também dá para publicar na mão em **Actions › Publicar VetCamp › Run workflow**.

### 6. (Opcional) Anexos de arquivos
Fotos de perfil e dos animais já funcionam. Para anexar PDF e raio-X:
1. Mude o projeto para o plano **Blaze** (pede cartão; no volume de uma clínica o custo costuma ser zero ou centavos).
2. **Criação › Storage › Vamos começar** (local São Paulo).
3. Peça ao Claude para ligar `storage: true` no `firebase-config.js`.

### 7. (Opcional) Seu domínio
1. Compre o domínio (ex.: `vetcamp.com.br` no https://registro.br).
2. Firebase → **Hosting › Adicionar domínio personalizado** → siga as instruções (copiar 2 registros para o registro.br).
3. Em **Authentication › Configurações › Domínios autorizados**, confira se o domínio aparece.

## Passar os dados do VetCamp do Claude para o site
1. No VetCamp do Claude: **Conta › Baixar backup**.
2. No site novo: crie a conta, vá em **Conta › Importar backup** e escolha o arquivo.
Cada pessoa faz isso com a própria conta.

## Dois perfis: Veterinário e Proprietário de haras ou fazenda
Na primeira entrada de uma conta nova, o VetCamp pergunta como a pessoa vai usar. Dá para trocar quando quiser em **Conta › Alterar perfil**. Cada perfil tem os próprios dados, guardados separados: o veterinário em `data/users/<id>/samvet` e o proprietário em `data/users/<id>/fazenda`. A escolha fica salva na conta e vale em todos os aparelhos.

**Veterinário(a)**: tudo o que já existia (prontuário, agenda, caixa, orçamentos, equipe da clínica…).

**Proprietário de haras ou fazenda**:
- **Animais**: ficha de cada cavalo com baia ou piquete, finalidade, proprietário, feno e ração por dia, tratos, dieta e instruções, pensão mensal. Abas: visitas do veterinário, vacinas e vermífugos, exames (AIE, mormo), casco e ferrador, dentes, medicações, reprodução, **treinos e exercício**, lembretes e **gastos do animal**. Cada registro pode ter "quanto custou", que vira gasto automaticamente.
- **Lembretes**: tudo o que vence (vacina, vermífugo, AIE, casco, dentes, retorno) mais **lembretes gerais que se repetem** (comprar feno, pagar tratador, cobrar pensões). "Feito" agenda o próximo.
- **Alimentação**: estoque de feno, ração e suplementos com **consumo por dia, quantos dias ainda dura e quando acaba**, compra (soma o estoque, calcula o preço por fardo e lança o gasto) e baixa do trato. **Plano de trato** do plantel e **quadro de trato em PDF** para pendurar na cocheira.
- **Gastos**: por categoria (feno, ração, veterinário, ferrador, tratadores, transporte, provas…), por animal e por fornecedor. Gasto geral é **dividido entre todos os animais** ou entre os escolhidos. Planilha .csv.
- **Pessoas**: proprietários dos animais com **pensão do mês**, cobrança por WhatsApp e Pix, e contatos (veterinário, ferrador, dentista, fornecedores) que aparecem como sugestão nos registros.
- **Relatórios**: gastos dos últimos 12 meses, custo médio por animal, custo de cada animal no ano, pensões menos gastos e cuidados atrasados.

## Funções essenciais (pesquisa nos principais sistemas)
**Veterinário**
- **Carência separada**: leite e carne/abate/competição. Aviso na ficha e na agenda ("Leite liberado", "Liberado para abate").
- **Atendimento em lote** (Ferramentas): vacina, vermífugo, OPG, **casqueamento**, **coleta de exame** e **diagnóstico de gestação** com Prenhe/Vazia por fêmea e taxa de prenhez.
- **Exame andrológico** (touro, garanhão, carneiro, bode) e **pesagens com escore corporal**.
- **Parto registra o potro/bezerro** com pai e mãe. **Genealogia** com avós na aba Dados.
- **Laudo para seguradora**.
- **GPS do cliente**: "Usar minha localização" no cadastro; botões Mapa e Waze; a rota do dia usa o ponto exato.
- **Link para o cliente** (site): página só de leitura com vacinas, exames oficiais, carência e próximos cuidados, sem login, válida por 90 dias e que pode ser desativada. Fica em `portal/<código>` no banco: ninguém lista os links e só o dono altera.

**Proprietário**
- Menu: **Manejo** (Alimentação, Baias e piquetes, Tarefas do tratador, Ferramentas) e **Financeiro** (Gastos, Faturas, Relatórios).
- **Faturas dos proprietários**: pensão mais gastos marcados como "Cobrar do proprietário", com WhatsApp, Pix e "recebida".
- **Tarefas do tratador**: checklist do dia com horário e responsável; aparece também em Lembretes.
- **Baias e piquetes**: ocupação, vagas e piquete em descanso.
- **Compra e venda**, valor do plantel, **provas** (a inscrição vira gasto), **pesagens com ganho de peso (GMD)**, **indicadores** (taxa de prenhez, nascimentos, óbitos) e **categorias de gasto próprias**.

## Uso no dia a dia: ficha rápida, campo e aconchego

Feito a partir das reclamações mais comuns dos programas veterinários (cliques demais, lentidão, cobrar uma visita com vários animais) e de guias de usabilidade.

**Ficha rápida**
- **Botão + redondo** no canto da ficha de cada animal: consulta, vacina/vermífugo, medicação, foto, peso, casco, reprodução, exame, agendamento e lançamento financeiro em 2 toques.
- **Formulários curtos**: só o essencial aparece; o resto fica em "Mostrar mais campos" (consulta, novo animal, medicação e vacina). Campo já preenchido nunca é escondido.
- **Datas com um toque**: "Hoje" e "Ontem"; nas datas futuras (próxima dose, retorno, término) "+7 dias", "+15 dias", "+30 dias", "+6 meses" e "+1 ano".
- **Botões − e +** em peso, temperatura, FC, FR, intervalo e doses. A temperatura, a FC e a FR começam no meio da faixa normal da espécie.
- **Modelos de atendimento** na consulta: Cólica, Claudicação, Ferida, Vacinação anual, Exame pré-compra, Retorno e Diarreia preenchem a consulta inteira. "+ Salvar este como modelo" guarda os seus.
- **Repetir o último** em Sanidade e Medicação: copia o último registro com a data de hoje e a próxima dose no mesmo intervalo.
- **Lembra da última vez**: ao digitar uma medicação já usada, dose, via e intervalo vêm preenchidos; numa vacina já usada, a próxima dose é sugerida no mesmo intervalo.

**Campo e visita ao haras**
- **Roteiro de hoje** na Agenda: as paradas agrupadas por propriedade, na ordem do horário, com botões Maps, Waze e "Estou a caminho" pelo WhatsApp.
- **Cobrança única da visita**: depois do atendimento em lote com valor, abre uma cobrança por proprietário (todos os animais somados), com WhatsApp, Pix e copiar texto.
- **Depois de salvar** uma consulta: botão para mandar o resumo ao tutor pelo WhatsApp. Depois de agendar: botão para avisar o tutor.
- **Ler microchip ou código de barras** pela câmera na busca (Android/Chrome).
- **Atalhos no ícone do app** (segurar o ícone no celular): "Novo paciente" e "Agenda de hoje".

**Aconchego**
- ✓ animado e vibração curta ao salvar; telas que deslizam ao trocar; janelas que sobem e **fecham arrastando para baixo** no celular.
- Esqueleto de carregamento, telas vazias com o cavalo, linha do tempo com ícones e comemoração com confete nos marcos (10, 50, 100, 250… registros).
- **Resumo da semana** na capa (atendimentos, recebido e o que vence em 7 dias).
- **Dicas de primeira vez**: uma linha em cada tela principal, que some para sempre ao tocar "Entendi".
- **Tema "Escuro à noite"** em Conta › Aparência: escuro das 19h às 6h, claro de dia.

## Fotos do atendimento
Na ficha de cada animal, aba **Fotos**:
- **+ Adicionar fotos** (câmera ou galeria, até 20 por vez) com um **nome** (ex.: "Ferida membro anterior esquerdo"), data e observação.
- Organizadas **por dia**, com filtro pelo nome.
- **Comparar primeira × última** do mesmo nome, lado a lado, com as datas e os dias de intervalo. Dá para escolher outras duas.
- **Exportar** uma foto ou a comparação montada numa imagem só (nome do animal, datas e intervalo) e **Compartilhar** pelo celular (WhatsApp, e-mail…).
- As fotos são comprimidas (até 1600 px) e guardadas fora da ficha (`pacientes/<animal>/fotos` e `fotosHd`), então a ficha continua leve. Funcionam sem o plano Blaze. O banco só aceita imagem e só o dono (ou a equipe da clínica, menos o financeiro) grava.

## Notificações (celular e computador, mesmo com o VetCamp fechado)
Como funciona:
1. **O site pede autorização**: uma faixa no topo ("Autorizar alertas"). Se a pessoa toca em "Agora não", volta a perguntar depois de 3 dias. Se o navegador bloquear, a faixa explica como liberar e pede para continuar os alertas. No iPhone sem o app instalado, a faixa ensina a instalar.
2. **Cada aparelho autorizado ganha um código** do Firebase Cloud Messaging (grátis). O app guarda em `notif/<conta>` o código, o horário escolhido e os lembretes dos próximos 14 dias.
3. **Um robô roda de hora em hora** no GitHub Actions (`.github/workflows/notificacoes.yml`, grátis por o repositório ser público). No horário de cada pessoa, ele manda os lembretes do dia ou, quando não há nada, uma dica dia sim, dia não. Não repete no mesmo dia.
4. **O aviso chega com o VetCamp fechado**: o service worker do site mostra a notificação.

Onde funciona:
- **Android**: Chrome, Edge, Firefox e Samsung Internet. Chega com o navegador fechado (melhor ainda com o app instalado).
- **iPhone e iPad**: iOS 16.4 ou mais novo, **com o VetCamp instalado na tela de início** (Safari › Compartilhar › Adicionar à Tela de Início) e as notificações ativadas pelo app instalado.
- **Computador**: Chrome, Edge e Firefox (Windows, Mac, Linux). Chega com o navegador aberto em segundo plano, mesmo sem a aba do VetCamp.

### O que você precisa fazer uma vez (grátis)
1. Firebase › engrenagem **Configurações do projeto** › aba **Cloud Messaging**.
2. Em **Configuração da Web › Certificados push da Web**, toque em **Gerar par de chaves**.
3. Copie a **chave** que aparece (é pública, pode mandar) e **mande para o Claude** colocar em `vapidKey` no `firebase-config.js`.
4. Se na mesma aba aparecer "API do Firebase Cloud Messaging (V1) desativada", ative.
Pronto: o robô já usa a mesma chave da publicação (segredo `FIREBASE_SERVICE_ACCOUNT`). Para testar na hora: GitHub › **Actions › Notificações do VetCamp › Run workflow**.

Obs.: o GitHub pausa tarefas agendadas de repositórios públicos sem nenhuma atividade por 60 dias; se acontecer, basta reativar em Actions.

## Clínica com equipe (só no site próprio)
Cada pessoa tem o **espaço pessoal** (só dela) e pode participar de uma ou mais **clínicas**. A troca é feita em **Conta › Equipe e clínica**.
- **Criar clínica:** quem cria vira **Dono** e pode atender como veterinário(a). Pode copiar os dados pessoais para a clínica; os pessoais continuam guardados.
- **Convidar:** o dono digita o e-mail e escolhe o papel. Depois avisa a pessoa pelo botão de WhatsApp ou de e-mail. A pessoa entra no site com aquele e-mail (confirmado) e toca em **Aceitar**.
- **Papéis:**

| Papel | Pode |
|---|---|
| Dono | Tudo: atende, convida e remove pessoas, altera dados da clínica, preços e modelos, vê o caixa |
| Veterinário(a) | Prontuário completo, receitas e documentos com o **próprio** nome, CRMV e assinatura, agenda e estoque. Vê o caixa só se o dono liberar |
| Estagiário(a) | Cadastra animais e clientes, registra consultas, evolução e exames, aplica doses já prescritas. Não prescreve, não emite documentos e não vê valores |
| Financeiro | Caixa, cobranças, Pix, despesas, orçamentos e relatórios. Vê as fichas sem alterar o prontuário |

- **Agenda:** cada agendamento tem o veterinário responsável, com o filtro "Só a minha agenda".
- **Relatórios:** tabela "Por veterinário(a)" com consultas, faturado e recebido.
- **Permissões conferidas no servidor:** as regras do banco (`firestore.rules`) recusam o que o papel não permite, mesmo que alguém tente fora do app.
- **Haras atendido por clínicas diferentes:** cada clínica tem os próprios dados. Entre clínicas, compartilhe por PDF (ficha, carteira de sanidade).
- Dentro do Claude (artifact) cada pessoa continua com o próprio VetCamp; a equipe funciona no site.

## E-mail de boas-vindas (conta nova)
Toda conta nova (e-mail e senha ou Google) recebe um e-mail "Parabéns, <nome>!" com os primeiros passos.
O código já está pronto em `functions/`. Para ligar (uma vez):
1. **Plano Blaze** no Firebase (engrenagem › Uso e faturamento › Modificar plano). No volume do VetCamp o custo costuma ser zero.
2. Crie a conta gratuita em https://www.brevo.com (300 e-mails por dia).
   - **Remetentes, domínios e IPs** → adicione e confirme o e-mail que vai enviar (ex.: o seu, ou `contato@seudominio.com.br` quando tiver domínio).
   - **SMTP e API › Chaves de API** → **Gerar nova chave** e copie.
3. No GitHub, **Settings › Secrets and variables › Actions**, crie:
   - `BREVO_API_KEY` → a chave do Brevo.
   - `EMAIL_REMETENTE` → o e-mail confirmado no passo 2.
4. Na conta de serviço `firebase-adminsdk-...` (Google Cloud › IAM), adicione o papel **Administrador do Cloud Functions**.
5. Rode **Actions › Publicar VetCamp › Run workflow**. Pronto.

Sem esses segredos, a publicação do site continua normal e só o e-mail fica desligado. Dica: com domínio próprio o e-mail cai menos no spam.

## Como as contas são protegidas
- Cada pessoa só lê e grava os próprios dados; na clínica, só os membros acessam, conforme o papel (`firestore.rules` e `storage.rules`).
- Senhas ficam com o serviço de login do Google, nunca no banco.
- **Sessão:** quem entrou fica conectado e o app abre direto, sem passar pela tela de login. Depois de **4 dias sem abrir o VetCamp**, pede o login de novo, mas com o e-mail e o nome já preenchidos ("Olá de novo… Continuar"). Os dados guardados no aparelho continuam lá. Quem toca em **Sair** também precisa entrar de novo.
- A página `privacidade.html` é um modelo de política de privacidade (LGPD): preencha os campos entre colchetes.

## Testar no computador (para desenvolvedores)
```
python3 scripts/build_app.py
npx firebase-tools emulators:start --project demo-samvet --only auth,firestore,storage,hosting
```
Com um `firebase-config.js` cujo `projectId` comece com `demo-`, o site usa os simuladores locais.

## Situação
- Projeto Firebase: `vetcamp-1704e`
- Segredos do GitHub (`FIREBASE_SERVICE_ACCOUNT`, `FIREBASE_PROJECT_ID`) cadastrados em 25/11/2026.

## Segurança e proteção contra sobrecarga
Já ativo no site (gratuito):
- **Hospedagem do Firebase atrás da rede do Google**, que absorve picos de acesso e ataques de negação de serviço (DDoS) na entrada.
- **Cabeçalhos de segurança** (`firebase.json`): política de conteúdo (CSP) que bloqueia scripts de sites estranhos, proteção contra o site ser embutido em páginas falsas, HTTPS obrigatório (HSTS), `nosniff`, `Referrer-Policy` e `Permissions-Policy`.
- **Banco (`firestore.rules`)**: cada conta só acessa os próprios dados, só nas coleções que o app usa, com limite de campos por registro; o resto fica fechado.
- **Arquivos (`storage.rules`)**: só imagem ou PDF, até 20 MB, só na pasta da própria conta.
- **Política de conteúdo com hash**: o site só executa os próprios arquivos e os blocos de código da página conferidos por impressão digital (SHA-256), gerada a cada publicação. Código injetado não roda.
- **Bibliotecas no próprio site** (`app/public/lib/`): Firebase 10.12.2, jsPDF 2.5.1, autotable 3.8.2 e qrcode 1.4.4 servidos pelo VetCamp, sem depender de sites de terceiros. Dentro do Claude elas vêm do jsdelivr com **selo de integridade (SRI)**: arquivo alterado é recusado.
- **Testado contra XSS**: código malicioso em todos os 139 tipos de campo, abrindo todas as telas, abas, formulários e documentos. Nada executa.
- **Datas e endereços de anexos** passam por filtro antes de ir para a tela.
- **Backup importado**: chaves perigosas removidas (`__proto__`), IDs conferidos, textos e quantidades limitados, listas corrigidas.
- **Banco**: registro novo só com ID simples (letras, números, - e _); `nome` precisa ser texto de até 300 letras.
- **Senha de conta nova**: pelo menos 8 caracteres e recusa de senhas óbvias (12345678, senha123…).
- **Sem segredos no código**: nenhuma chave privada no repositório nem no histórico. As chaves ficam só nos segredos do GitHub.
- **No app**: gravações seguidas do mesmo registro viram uma só, proteção contra clique duplo, tela redesenhada em lote, lista de pacientes em páginas de 80, pausa progressiva após 5 senhas erradas, limites de tamanho em anexos e backups.

## Os 14 ataques mais comuns em sites feitos com IA (testados no VetCamp)
O teste `t23` ataca o site no simulador com cada truque. Resultado: 43 de 43 bloqueados.

| # | Ataque | Como o VetCamp se protege |
|---|---|---|
| 1 | Digitar /admin | O /admin só abre para a equipe cadastrada em `admins/<id>`; cada leitura e gravação é conferida de novo pelas regras do servidor. /.env, /.git, regras e código-fonte respondem 404 |
| 2 | Trocar o ID na URL | O acesso é decidido no banco pela conta logada. Trocar o ID de outra pessoa ou clínica é recusado |
| 3 | Chave de API no navegador | A chave do Firebase é pública por natureza e não dá acesso a nada sozinha (as regras mandam). Brevo e Asaas ficam só no servidor, nos segredos do GitHub. Falta você restringir a chave ao domínio (abaixo) |
| 4 | Mudar o preço | Valores negativos são recusados; desconto limitado a 100%. O preço dos planos pagos será definido no servidor, nunca pelo navegador |
| 5 | Comprar −1 item | Quantidade negativa é recusada no formulário e zerada no orçamento |
| 6 | Fingir o Pix pago | O plano só é liberado pelo servidor depois que a empresa de pagamento confirma. O navegador não consegue gravar "pago" (`planos/` é só leitura) |
| 7 | Cupom 100 vezes | Cupons só existem no servidor (`cupons/` fechado para o navegador) |
| 8 | Premium sem pagar | Ninguém se dá plano: `planos/` só o servidor grava |
| 9 | Admin no cadastro | Papel de dono só para quem criou a clínica; convite exige e-mail confirmado e o mesmo papel; campos extras ("admin") recusados |
| 10 | Adivinhar o código | IDs aleatórios; convite só abre com o e-mail da pessoa; pausa após 5 senhas erradas |
| 11 | Mandar a IA ignorar | O VetCamp não usa IA por dentro, então não há o que enganar. Se um dia usar, o texto dos pacientes entra como dado, nunca como ordem |
| 12 | Script no usuário (XSS) | Política de conteúdo com hash + tudo escapado. Teste com código malicioso em 139 tipos de campo: nada executa |
| 13 | Senhas no GitHub | Nenhuma no repositório nem no histórico; a publicação trava sozinha se aparecer uma chave no código |
| 14 | Abrir teu banco de dados | Sem login nada abre; logado, cada um só vê o seu ou o da sua clínica; buscar "todos os pacientes" é recusado |

### O que você precisa fazer para fechar os itens 3 e 13 (grátis)
- **Restringir a chave do Firebase ao seu site:** https://console.cloud.google.com/apis/credentials?project=vetcamp-1704e → abra a "Browser key" → **Restrições de aplicativos: Sites** → adicione `https://vetcamp.web.app/*`, `https://vetcamp-1704e.web.app/*` e `https://vetcamp-1704e.firebaseapp.com/*` → Salvar. Depois teste o login. Se algo parar, remova a restrição e me avise.
- **Proteção de push do GitHub:** no repositório, **Settings › Code security** → ligue **Secret scanning** e **Push protection** (se aparecerem para o seu plano). Assim o próprio GitHub recusa um envio com senha.

## O que depende de você (gratuito, só configurar)
1. **Alerta de orçamento no Google Cloud** (recomendado): https://console.cloud.google.com/billing → Orçamentos e alertas → crie um orçamento de, por exemplo, R$ 20 com alerta por e-mail. Se algo estranho gerar uso, você fica sabendo na hora.
2. **Proteção contra enumeração de e-mail**: Firebase › Authentication › Configurações › marque *Proteção contra enumeração de e-mails*.
3. **App Check (reCAPTCHA v3)**: confere que quem acessa o banco é o VetCamp de verdade e não um robô.
   - Crie a chave em https://www.google.com/recaptcha/admin (tipo reCAPTCHA v3, domínio `vetcamp.web.app`).
   - Firebase › App Check › registre o app da Web com essa chave.
   - Mande a **chave do site** (a pública) para o Claude colocar em `appCheckKey`. Depois de 1 a 2 dias sem erros, ligue a **aplicação obrigatória** para Firestore e Storage no App Check.
4. **Política de senha no Firebase** (reforça a do app): Authentication › Configurações › Política de senha → mínimo 8 caracteres, exigir letras e números.
5. **Monitor de disponibilidade** (avisa se o site cair): UptimeRobot (https://uptimerobot.com) ou Better Stack têm plano gratuito. Cadastre `https://vetcamp.web.app`. Confira nos termos se o plano gratuito permite uso comercial.

## O que é pago (para você decidir)
- **Plano Blaze do Firebase** (paga só o que passar do gratuito; pede cartão): necessário para anexos de PDF e raio-X no Storage.
- **Domínio próprio** (ex.: `vetcamp.com.br`, cerca de R$ 40/ano no registro.br).
- **Backup automático do banco** (diário, guardado pelo Google por até 14 dias): precisa do plano Blaze. Hoje o backup é manual (Conta › Baixar backup).
- **WhatsApp automático** (lembretes enviados sozinhos): exige a API oficial do WhatsApp Business, cobrada por conversa.
- **Monitor de erros** como o Sentry: tem plano gratuito limitado; os pagos começam por volta de US$ 26/mês.
- **Lojas**: Google Play (taxa única de US$ 25) e App Store (US$ 99/ano).
- **Planos pagos do VetCamp (cobrar dos usuários)**: precisa de plano Blaze, de um meio de pagamento (ex.: Mercado Pago, Stripe ou Asaas) e de CNPJ. Pode ser feito depois: a separação por clínica e por papel já está pronta para limitar recursos por plano.
- **E-mail de convite enviado sozinho**: hoje o dono avisa pelo WhatsApp ou pelo próprio e-mail. O envio automático precisa de Blaze e de um serviço de e-mail (ex.: a extensão "Trigger Email" do Firebase com SendGrid ou Brevo).

## Centro de comando (/admin)

Painel da equipe do VetCamp em https://vetcamp.web.app/admin. No computador tem menu lateral; no celular, barra
inferior (Início, Usuários, Assinaturas, Financeiro, Menu) e listas em cartões. Módulos:

| Grupo | Módulos |
|---|---|
| Visão geral | Dashboard com filtros (hoje, ontem, 7, 15, 30, 90 dias, este mês, mês anterior, este ano, período), Saúde do negócio, Operação e incidentes, Metas de crescimento |
| Clientes | Usuários (busca, filtros, CSV, perfil completo com ações) e Suporte (chamados) |
| Comercial | Planos, Assinaturas, Testes grátis (conversão), Cupons e promoções |
| Financeiro | Receitas e despesas (comprovante, fluxo de caixa, PDF e CSV), Cobrança e inadimplência, Relatórios |
| Analytics | Visitas e funil: pessoas no site agora, visitantes únicos/novos/recorrentes, origem, aparelho, navegador, páginas, tempo, abandono e funil visita → planos → cadastro → assinatura |
| Utilização | Uso da plataforma (módulos, por plano, contas que mais usam; sem conteúdo de prontuário) e Estagiário IA |
| Comunicação | Avisos aos usuários e Notificações da equipe |
| Administração | Equipe e permissões, Configurações, Auditoria (registro de toda ação, que ninguém altera nem apaga) |

**Medição de visitas (própria, sem terceiros):** o site manda eventos curtos para a função `vetcampEvento`, que grava
contadores por dia em `analytics/<AAAA-MM-DD>`, presença em `online/<aba>` e erros do app agrupados em `erros/`.
Não guarda IP, nome, e-mail nem o que a pessoa digita; robôs são ignorados; limite de 90 eventos por minuto por endereço.
Os números começam no primeiro evento recebido (`admin/analytics.inicio`): nada é preenchido para trás.
A função só é publicada junto com as outras funções do servidor: o deploy pula essa etapa enquanto nenhum segredo
(BREVO_API_KEY, ASAAS_WEBHOOK_TOKEN, OPENAI_API_KEY ou ANTHROPIC_API_KEY) estiver cadastrado, e exige o plano Blaze.
Em Operação, função que ainda não existe aparece como "Não publicado" (nunca como "No ar").

**Operação:** a cada hora o robô (`scripts/admin/admin.mjs`) faz requisições reais ao site, ao domínio, ao painel, às
funções e ao banco; grava `admin/saude` e `monitor/<hora>`; abre um incidente (e avisa a equipe) quando algo falha e
fecha sozinho quando volta. A disponibilidade de 30 dias vem desse histórico (verificação de hora em hora, não a cada minuto).
Os alvos podem ser trocados pela variável `MONITOR_ALVOS` (JSON).

Papéis (conferidos no servidor, em `firestore.rules`):

| Papel | Pode |
|---|---|
| Superadministrador | Tudo, inclusive a equipe e apagar contas. Não consegue mudar o próprio papel (evita se trancar fora) |
| Administrador | Tudo menos a equipe e apagar contas |
| Financeiro | Assinaturas, pagamentos manuais, financeiro da empresa e cupons. Não apaga lançamento nem suspende conta |
| Suporte | Responde chamados; consulta usuários e assinaturas. Não vê visitas nem o funil |
| Analista | Só consulta: indicadores, visitas, uso, financeiro e relatórios. Não registra incidente nem altera nada |

Usuário comum nunca lê nada do painel. Nenhuma ação do painel mexe em animais, consultas ou fotos: o painel lê só
o resumo que cada conta grava em `contas/<id>` (quantidades, uso por módulo, dias de acesso, cidade/UF).

Pagamentos: nada aparece como pago sem confirmação. Pagamento manual (Pix direto, transferência) só vira "pago"
quando alguém da equipe confirma, e fica gravado quem confirmou e quando; pagamento não pode ser apagado.
Pagamento do Asaas entra sozinho pelo aviso (webhook) `pagamentoAsaas`, que confere o token, processa cada evento
uma vez só e nunca desfaz um pagamento confirmado.

Como liberar o seu acesso (uma vez só):
1. GitHub › Settings › Secrets and variables › Actions › New secret: nome `ADMIN_EMAIL`, valor = o e-mail da sua conta do VetCamp.
2. GitHub › Actions › "Administração do VetCamp" › Run workflow.
Depois, em Equipe e permissões, você adiciona outras pessoas (elas precisam ter conta no VetCamp).

O robô (`scripts/admin/admin.mjs`, de hora em hora): libera o ADMIN_EMAIL, executa os pedidos de desativar,
reativar e apagar conta, completa as contas com os dados do login, marca assinaturas vencidas, calcula as
métricas (admin/metricas, com uma série por dia) e cria as notificações da equipe.

### Ligar o pagamento online (Asaas), quando quiser
1. Firebase no plano Blaze (necessário para o aviso do Asaas chegar).
2. Crie a conta no Asaas. Em Integrações › Webhooks: URL
   `https://southamerica-east1-vetcamp-1704e.cloudfunctions.net/pagamentoAsaas` e um token de autenticação inventado por você.
3. GitHub › Secrets: `ASAAS_WEBHOOK_TOKEN` = esse mesmo token. A próxima publicação liga a função.
4. Nas cobranças do Asaas, preencha "externalReference" com o código da conta do VetCamp (aparece no perfil do usuário).

**Velocidade do painel:** o painel não baixa a base inteira.
- Os totais (recebido, faturado, a receber, inadimplência, MRR, previsão de 30 dias, despesas) vêm prontos do robô (`admin/metricas`, versão 2, recalculado de hora em hora).
- Ao vivo, o painel só busca os pagamentos recebidos depois da última atualização do robô.
- Ao trocar de plano, tudo é gravado numa ida só ao banco (assinatura, histórico, resumo da conta e auditoria), e a tela é atualizada sem baixar a conta de novo.
- A lista de usuários volta da memória por 2 minutos.
- Assinaturas e Cobrança mostram 50 por vez. Os dados das contas vêm em lotes de 30 por consulta.
- Enquanto o robô não gravar a versão 2, o painel calcula tudo no navegador, como antes.

## Atlas 3D de anatomia (Mais › Atlas 3D)

Modelos 3D em camadas de equino, muar, asinino, bovino, bubalino, ovino, caprino e suíno: pele com transparência, esqueleto (equino e muar), órgãos, vasos, nervos e pontos clínicos (bloqueios, infiltrações, auscultação, venopunção, aplicação, palpação, colheita e acessos cirúrgicos), cada um com ficha, técnica, cuidados e referência bibliográfica. Não indica dose nem volume.

- **Onde mexer:** o motor 3D fica em `app/src/atlas/motor.js` (three.js). Depois de mudar, rode `bash scripts/build_atlas.sh`, que gera `app/public/atlas/atlas3d.js`. O conteúdo clínico (fichas, pontos, espécies e créditos) fica em `app/public/atlas/dados.js`, editado à mão. Os modelos (`.glb`) ficam em `app/public/atlas/`.
- **Órgãos, vasos e nervos** são um esquema topográfico de posição aproximada. A tela avisa isso.
- **Movimento (Parado, Andando, Trotando, Correndo):** equino, muar, bovino e suíno. As andaduras são geradas no motor a partir da sequência de apoios (passo em 4 tempos lateral, trote diagonal, galope transverso) sobre o esqueleto de animação (rig) de cada modelo; os ossos usados estão em `movimento` de cada espécie em `dados.js`. Esqueleto, órgãos, pontos, vasos, crina e cauda acompanham o corpo. Asinino, bubalino, ovino e caprino ficam parados: os modelos não têm rig. O botão 360° gira o animal sozinho.
- **Marcações no animal** ficam salvas na ficha (`p.atlas`). As notas pessoais do veterinário ficam em `samvet/config/atlas` no site e no aparelho, no artifact.
- **IA:** no site, a aba IA do atlas usa o Estagiário IA (`tipo: 'atlas'` em `functions/ia.js`, 1 mensagem por pergunta). Ela só pode destacar itens que existem no modelo. Teste: `node functions/testes/ia-atlas-teste.js`.
- **Licenças:** todos os modelos são CC BY 4.0, com o crédito mostrado embaixo do atlas. O prompt completo do projeto está em `docs/prompt-atlas-3d.md`.
- **Política de segurança (CSP):** o atlas precisa de `'wasm-unsafe-eval'` no script-src (descompactação dos modelos) e de `blob:` no connect-src (texturas). As duas entradas estão no `firebase.json` e no gerador do app.

## Estagiário IA (assistente por voz e texto)

Balão redondo com a prancheta, no canto do app (só no site próprio). Arraste para qualquer lado; solte no "×" para esconder
(volta em Conta › Estagiário IA). O veterinário fala ou digita do jeito que falaria com um estagiário, e ele:
- organiza a consulta nos campos reais (anamnese, exame físico, sistemas, diagnóstico com suspeita/confirmado, conduta) e
  junta vários áudios no mesmo atendimento, com correções rastreadas;
- separa várias tarefas numa fala só (consulta, vacina, vermífugo, medicação, exame, retorno, cobrança, cadastro de animal,
  lembrete). Cada tarefa abre a tela normal do VetCamp já preenchida; o veterinário confere e salva. Nada é salvo sozinho;
- reconhece os animais e proprietários cadastrados ("o Trovão do João"), pergunta quando há homônimos e oferece cadastrar;
- responde com os dados reais: último atendimento, medicamentos, vacinas, exames, retornos da semana, agenda de hoje, internados;
- lembra da conversa ("esse animal", "marca o retorno", respostas às perguntas dele).

Custo (o mais barato possível):
- A voz é transcrita de graça no próprio celular; só o texto vai ao servidor. Sem reconhecimento de voz no aparelho, o
  áudio vai ao servidor (gpt-4o-mini-transcribe, cerca de US$ 0,003 por minuto; pode desligar no painel).
- A interpretação usa o gpt-4o-mini (cerca de US$ 0,0005 por mensagem, ou R$ 0,003). Um mês intenso (300 mensagens)
  custa por volta de R$ 1 por veterinário.
- Sem créditos ou com a IA desligada, o leitor simples do app (gratuito) continua organizando o texto.

Segurança: a chave fica só no servidor; o modelo não acessa o banco (recebe só a fala e as últimas falas da conversa);
toda resposta é validada campo a campo; reenvio não cobra duas vezes; o áudio não é guardado no servidor.

### Ligar em produção
1. Firebase no plano Blaze.
2. Crie uma chave em platform.openai.com (com limite de gasto mensal) e cadastre no GitHub › Secrets: `OPENAI_API_KEY`.
3. Publique (a função `vetcampIA` sobe sozinha).
4. Centro de comando › Estagiário IA › marque "ligado" e salve. Ali ficam os modelos, preços, limites por plano,
   custos por usuário, falhas e a liberação de créditos extras.

## Planos e contratação (Gratuito, Pro, Clínica)
Preços, limites, vagas extras e franquia de IA: Centro de comando › Planos (botão "Aplicar os preços recomendados").
Para cobrar de verdade: crie a conta no Asaas e cadastre no GitHub › Secrets `ASAAS_API_KEY`, `ASAAS_URL`
(sandbox `https://api-sandbox.asaas.com/v3`; produção `https://api.asaas.com/v3`) e `ASAAS_WEBHOOK_TOKEN`. Depois, em Centro de
comando › Configurações, escolha "Asaas" e marque "Cobrança de planos ligada". O plano só é liberado quando o Asaas confirma.

### Modelo atual (sem plano gratuito)
Essencial R$ 59,90 (R$ 599/ano), Pro R$ 79,90 (R$ 799/ano), Clínica R$ 299,90 (R$ 2.999/ano, 5 vets + 5 auxiliares).
Teste de 14 dias nos planos Essencial e Pro, só ao assinar (uma vez por conta): a primeira cobrança vai para o fim do teste; cancelando antes, não paga. A Clínica cobra já na assinatura (o servidor ignora dias de teste do catálogo nesses planos). Os cartões de planos crescem com borda e brilho dourados suaves (reflexo que atravessa o cartão) e os ✓ são selinhos dourados animados ao passar o mouse.
Estagiário IA: só do Pro para cima. Essencial sem IA (o servidor força limite zero mesmo que o painel guarde outro valor); Pro 250 min, Clínica 300 min compartilhados (os minutos só aparecem no painel).
Com "Cobrança de planos ligada", quem está sem plano continua vendo tudo, mas não cadastra animais novos até assinar.
### 8. Estagiário IA (Claude Haiku)
1. Crie uma chave em https://platform.claude.com (Settings › API keys) e coloque crédito em Billing.
2. No GitHub: **Settings › Secrets and variables › Actions › New repository secret** → nome `ANTHROPIC_API_KEY`, valor = a chave.
3. Rode **Actions › Publicar VetCamp › Run workflow**. A interpretação passa a usar o Claude Haiku 5.5; a `OPENAI_API_KEY` continua servindo para transcrever áudio (quando o celular não transcreve) e de reserva se o Claude falhar.
**Com Google Gemini** (`GEMINI_API_KEY`): crie a chave no Google AI Studio (ou no Vertex AI, modo expresso) e cadastre como segredo `GEMINI_API_KEY` no GitHub; publique. O Gemini interpreta o texto e, se não houver `OPENAI_API_KEY`, também transcreve o áudio. A chave vai só no cabeçalho, no servidor. Ordem automática do texto: Claude › Gemini › OpenAI (o que tiver chave; se um falhar, passa para o próximo). No painel (Centro de comando › Inteligência artificial) dá para pôr o Gemini primeiro, trocar o modelo (padrão `gemini-flash-latest`, reserva `gemini-2.5-flash`) e ajustar os preços. Teste sem internet: `node functions/testes/ia-gemini-teste.js`.
Sem internet, o leitor do próprio app organiza o básico da fala (sinais vitais, dor, motilidade, fezes, refluxo, medicamentos com dose e via, retorno e valor) e a IA confere quando a conexão volta.

## GTA (Guia de Trânsito Animal)
A GTA é emitida só no sistema oficial do estado. No VetCamp (ficha de grandes animais): botão "Preparar GTA" confere identificação, proprietário com CPF/CNPJ, propriedade de origem, AIE, mormo e influenza (equinos) ou brucelose/tuberculose (ruminantes) na data da viagem, copia os dados e abre o sistema do estado (links oficiais conferidos: ES, PR, MT; nos outros, busca pelo órgão; o veterinário pode salvar o endereço que usa). Aba "GTA" guarda número, validade, origem, destino e finalidade, com aviso antes de vencer. Prazos de exames variam por estado (60 dias é o comum; alguns aceitam 90/180 e alguns dispensam mormo): ajuste a validade no exame.

## Documentos e fiscal (recibos e NFS-e)
Fica em **Financeiro › Documentos e fiscal** (só para quem vê o financeiro). Tem indicadores do mês, histórico com filtros (notas, recibos, pendentes, autorizados, cancelados), busca e período.

**Recibos** (já funcionam, sem configurar nada): gerados em 5 passos (atendimento, cliente, serviço, valores, conferir), a partir dos lançamentos do Caixa ou avulsos.
- Recibo integral ou parcial, com saldo restante.
- PDF A4 em dois modelos (clássico e simples). Dá para baixar, ver, imprimir, mandar por WhatsApp ou por e-mail.
- Numeração própria: R-AAAA-0001.
- O recibo não cria receita nova. A opção "dar baixa no Caixa" só atualiza o valor pago dos lançamentos escolhidos.
- O app avisa se o lançamento já tem recibo.
- Recibo nunca é apagado: pode ser cancelado com motivo e continua no histórico. As regras do banco impedem apagar, mudar o número ou reativar um recibo cancelado.

**Meus dados fiscais:** dados do emissor, pessoa física ou jurídica, com orientação para cada caso.
- Ficam em `config/fiscal` no espaço do usuário ou da clínica; na clínica, só o dono altera.
- O CEP preenche o endereço (ViaCEP).
- O VetCamp não calcula alíquota nem ISS.

**Nota fiscal (NFS-e, padrão nacional):** sai só pela função `vetcampFiscal` (servidor), que conversa com o provedor (Focus NFe). O app nunca vê token nem certificado.
- O prestador vem sempre do perfil salvo no banco.
- Cada nota tem um id fixo, e a referência no provedor é derivada dele. Repetir o pedido ou clicar duas vezes não emite duas notas.
- Situações: aguardando, processando, autorizada, rejeitada (com o motivo do emissor), erro de comunicação (pode tentar de novo), em cancelamento, cancelada.
- O cancelamento exige justificativa de 15 caracteres ou mais. A nota cancelada fica no histórico, com os eventos.
- O app não grava notas: só o servidor grava, depois da resposta do emissor.
- Enquanto não estiver configurado, o app mostra "Emissão fiscal ainda não configurada" e nunca simula uma nota autorizada.

**Ligar a emissão (homologação primeiro):**
1. Contrate a Focus NFe (ou outro provedor com API da NFS-e Nacional).
2. Cadastre a empresa ou o profissional e o certificado A1 no painel do provedor.
3. No GitHub, em **Settings › Secrets and variables › Actions**, crie `FISCAL_PROVEDOR` = `focus`, `FOCUS_NFE_TOKEN` (o token de **homologação**) e `FISCAL_AMBIENTE` = `homologacao`.
4. Rode **Actions › Publicar VetCamp**.
5. Emita notas de teste e confira no painel do provedor: campos, código de tributação nacional (`ctn`), código IBGE e as exigências do seu município. Os nomes dos campos foram conferidos só em parte, pela documentação pública. **Valide tudo em homologação.**
6. Só depois troque para o token de produção e `FISCAL_AMBIENTE` = `producao`.

**Testes:** `functions/testes/fiscal-servidor.js` (função com emissor simulado) e `functions/testes/fiscal-teste.js` (40 verificações), com os emuladores do Firebase.

## Melhorias de dezembro de 2026 (pedido completo em `docs/prompt-melhorias-dez-2026.md`)

- **Sem status:** nova opção no status do animal (`status: 'sem'`). Com ela, nenhum selo de status aparece em listas, cartões, contadores do painel nem planilhas; o seletor da ficha continua para mudar depois.
- **Castrado:** o campo do cadastro se chama só "Castrado" (valores gravados continuam "Sim"/"Não").
- **Exclusão rápida com Desfazer:** um toque exclui e o item some na hora; aparece um aviso pequeno com "Desfazer" e uma linha que diminui por 7 segundos. A exclusão vai primeiro para a fila guardada no aparelho (`pendentes`), então recarregar ou fechar a página logo depois não traz o item de volta. Gravações a caminho também vão para a fila se a página fechar (`pagehide`). `comDesfazer(msg, ação)` guarda como estava (configuração, ficha aberta e itens apagados) e oferece Desfazer para qualquer exclusão.
- **Laudos com modelo pronto:** botão "+ Criar laudo agora" em Documentos e em Anexos. Setores: Clínica, Laboratório (hemograma, bioquímico, urinálise, OPG, citologia, resultado externo), Imagem, Reprodução, Cirurgia e anestesia, Locomotor, Odontologia, Oftalmologia, Necropsia e os documentos já existentes. O texto vem com os dados do animal e da clínica; resultados e **valores de referência ficam em branco** (cada laboratório tem os seus). "Salvar como meu modelo" guarda o texto em `config.laudosMeus` (até 30), com `{animal}` e `{tutor}` trocados automaticamente.
- **Fotos por envio:** cada envio ganha um código (`envio`, liberado nas regras do banco) e vira um grupo próprio com nome, data, "+ Fotos" (adiciona no mesmo grupo) e "Renomear". Fotos antigas são agrupadas por nome + data. As fotos tiradas dentro de um registro também pedem o nome. Excluir foto/vídeo tem Desfazer (o vídeo só sai do armazenamento depois que o aviso some).
- **Exportação:** PDF dos documentos e laudos com quadro de identificação, seções com faixa, resultados em tabela com linhas alternadas e campo de referência; página HTML de reserva com cabeçalho da clínica; planilhas CSV com acentos e datas dd/mm/aaaa no Excel.
- **Correção:** o rascunho do formulário não fica mais guardado depois de salvar (antes podia aparecer "Continuar rascunho" à toa no próximo cadastro).

### Paleta Champagne Gold e ideias dos reels (dez/2026)
- Paleta oficial em todo o site: #2E1A05 · #5C3311 · #A66B2E · #D1A450 · #F2D7A4 · #FFF5E1 (botões principais dourados).
- Tela de entrada: Google primeiro, "Continuar com e-mail" em um botão, etiqueta "Último usado", troca entrar/criar por link.
- Computador: menu lateral em trilho de ícones que abre ao passar o mouse; botão "Fixar menu aberto" (guardado em `vetcamp-lateral-fixa`).
- Tema "Café e ouro" em Aparência (fundo café com brilho dourado e granulado, títulos em itálico com serifa).
- Detalhes: cartão do animal cresce até virar a ficha; Salvar sem sair da tela pulsa com ✓ no próprio botão; fotos aparecem em cortina; no celular o Salvar dos formulários fica grande e preso embaixo.
- Voltar por gesto: deslizar da borda esquerda para a direita fecha o que estiver aberto (formulário, assistente, planos, menu) ou volta à tela anterior; no site próprio o "voltar" do celular/navegador faz o mesmo (entrada-guarda no histórico). Formulário com texto não fecha sozinho.
