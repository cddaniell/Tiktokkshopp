# VetCamp: Fase 1, auditoria para a evolução da plataforma

Data: 07/12/2026. Escopo: `vetcamp.html` (app), `app/src/shim.js` (página inicial e login), `app/public/admin.js` (centro de comando), `functions/` (servidor), `firestore.rules`, `storage.rules`, `scripts/build_app.py` e o deploy no GitHub Actions.

Nada foi alterado no app nesta fase. Este documento é o diagnóstico e as decisões que dependem do dono do produto.

---

## 1. Arquitetura atual (o que existe de verdade)

| Peça | Como está |
|---|---|
| App | Um arquivo só (`vetcamp.html`, 838 KB, 5.459 linhas): HTML, CSS e JS juntos. O site é gerado por `build_app.py` (junta com `shim.js`, calcula os hashes do CSP, versão do service worker). |
| Dados | Firestore em `data/users/<id>/samvet/<coleção>/<doc>` (veterinário), `.../fazenda/...` (proprietário) e `clinicas/<id>/app/samvet/...` (equipe). Funciona sem internet (cache do Firestore e service worker). |
| Login | Firebase Auth (e-mail e Google) com App Check. |
| Planos | `planos/<conta>` (situação, plano, vencimento), `catalogo/<plano>` (preços editáveis pelo painel), `publico/comercial` (cobrança ligada, tolerância, **gateway**). Histórico em `planos/<conta>/hist`. |
| Pagamentos | **Asaas** (não Mercado Pago): `vetcampAssinatura` monta o checkout (preço sempre calculado no servidor) e `pagamentoAsaas` recebe o webhook com token, idempotência (`eventosPag/<id>`) e regra de "evento antigo não desfaz pagamento". As chaves do Asaas **não estão configuradas**, então essas funções não estão publicadas. |
| IA (Estagiário) | `vetcampIA` no servidor: créditos por plano em `admin/ia`, reserva idempotente, limite por minuto, franquia da clínica compartilhada. O servidor já bloqueia Essencial e contas sem plano (`SEM_IA`). Sem chave da OpenAI/Anthropic configurada, a função não está publicada. |
| Clínica | Criar, convidar por e-mail (`convites/<email>_<clínica>`), aceitar, papéis (dono, veterinário, estagiário, financeiro), permissão financeira, regras de segurança por papel. |
| Centro de comando | `admin.html` + `admin.js` (179 KB): equipe interna com papéis (super, admin, financeiro, suporte, leitura), usuários, planos, pagamentos manuais, cupons, chamados (já com a categoria "sugestão"), avisos, bloqueios, auditoria, analytics de visitas, incidentes. |
| Funções publicadas hoje | Só `vetcampEvento` (analytics). `boasVindas`, `pagamentoAsaas`, `vetcampIA` e `vetcampAssinatura` aguardam segredos no GitHub. |

## 2. Planos: o que o código diz hoje

**Não existe plano Grátis.** O comentário do servidor diz literalmente "sem plano gratuito: três planos pagos". Quem não assina fica como `nenhum` ("Sem plano"). Enquanto a cobrança estiver desligada no painel (`publico/comercial.cobranca = false`, situação atual), **todo mundo usa tudo**, menos a IA, que o servidor já restringe ao Pro e à Clínica.

Preços atuais (não serão alterados):

| Plano | Mensal | Anual | Teste | Inclui (segundo os cartões e o servidor) |
|---|---|---|---|---|
| Essencial | R$ 59,90 | R$ 599 | 14 dias | 1 veterinário, animais ilimitados, prontuário completo, reprodução e controle folicular, agenda, lembretes, offline, financeiro, estoque, orçamentos. **Sem IA.** |
| Pro | R$ 79,90 | R$ 799 | 14 dias | Tudo do Essencial + Estagiário IA (250 min, 900 mensagens/mês), relatórios e documentos em PDF, suporte prioritário. |
| Clínica | R$ 299,90 | R$ 2.999 | não tem | Tudo do Pro + 5 veterinários e 5 auxiliares (extra: R$ 39,90 vet. e R$ 9,90 aux./mês), prontuários e agenda compartilhados, papéis, auditoria, IA para a equipe (300 min, 3.000 mensagens). |

### Brechas de bloqueio encontradas (o "bloqueio" hoje é quase todo visual)

1. **Criar clínica não exige plano Clínica** nas regras do Firestore (`clinicas/{cid}` só confere se a pessoa está logada). Qualquer conta consegue criar uma clínica e convidar pessoas pelo navegador.
2. **PDF e relatórios** (vendidos como Pro) são gerados no próprio aparelho, sem conferência de plano. Um bloqueio aqui é sempre só na tela, porque o PDF nasce no navegador. Para valer de verdade, o servidor precisaria gerar o PDF (custo e latência) ou se aceita o bloqueio de tela.
3. **Limite de animais** (`limiteAnimais`) é só no app; as regras não contam animais.
4. A lista de recursos de cada plano está espalhada em três lugares (`PL_PADRAO` e `pvRecursos` no app, `PADRAO` e `SEM_IA` no servidor). Não existe um mapa central "recurso → plano mínimo".

O que já é seguro de verdade: a IA (servidor), o valor cobrado (servidor) e a ativação do plano (só o webhook ou o financeiro do painel gravam `planos/<conta>`; a pessoa não consegue se dar um plano).

## 3. Desempenho (Lighthouse 12, celular simulado, 4G lento, CPU 4× mais lenta)

Medido no servidor local sem compressão. O site real (Firebase Hosting) entrega com gzip/brotli, então o tempo real de download é menor, mas o trabalho de CPU é o mesmo. O site de produção não pôde ser medido daqui (o proxy do ambiente bloqueia o certificado).

| Métrica | Valor | Leitura |
|---|---|---|
| Nota de desempenho | 57/100 | regular |
| Primeiro conteúdo (FCP) | 5,6 s | lento |
| Maior conteúdo (LCP) | 10,4 s | ruim |
| Bloqueio total (TBT) | 210 ms | bom |
| Deslocamento de layout (CLS) | 0,053 | bom |
| Trabalho na thread principal | 2,8 s | alto |
| JS sem uso no carregamento | 939 KB | principal problema |
| Elementos na página | 1.736 | alto |

Causas, em ordem de impacto:

1. **`index.html` com 900 KB (300 KB comprimido)**: o app inteiro, as telas que a pessoa não abriu, o painel do proprietário, o portal e a página inicial vão juntos. O Lighthouse aponta **520 KB desse arquivo sem uso** na primeira tela. Avaliar o JavaScript sozinho leva cerca de 2,2 s de CPU no celular simulado.
2. **SDK do Firebase na versão "compat"** (app, auth, firestore, storage, messaging, app check), cerca de 614 KB (180 KB comprimidos), todos baixados antes da primeira tela. Storage e Messaging só são usados em fotos e notificações, e poderiam carregar sob demanda.
3. **Imagens da página inicial em JPG** (`lp-baias.jpg` 182 KB, `lp-haras.jpg` 142 KB, `login-campo.jpg` 124 KB): poderiam ser WebP/AVIF com tamanhos por tela, cerca de 60% menores.
4. **Dados sem paginação**: o app escuta coleções inteiras (pacientes, consultas, despesas...) com `onSnapshot`. Isso é ótimo para o modo offline, mas o primeiro acesso de uma conta com milhares de registros fica pesado e cada documento conta como leitura no Firestore.
5. O que **já está bom**: jsPDF e QR Code carregam só quando são usados; os listeners de fotos e do compartilhamento são desligados ao sair; as animações respeitam "reduzir movimento"; não há biblioteca de terceiros desnecessária; o CLS e o TBT estão bons.

Plano da Fase 3 (sem remover nada):

- **Carregar Storage e Messaging sob demanda** (estimativa: −50 KB comprimidos no início).
- **Separar a página inicial e o login do app**: quem ainda não entrou não baixa o app. Este é o maior ganho, porque o visitante do Google e da Central de Conhecimento abre só a vitrine.
- **Imagens em WebP** com `srcset` e `fetchpriority` na imagem principal.
- **Adiar a montagem das telas pesadas** (relatórios, painel do proprietário) até a pessoa abrir.
- **Paginação nas listas longas** (histórico de consultas e pagamentos), mantendo o cache offline do que já foi aberto.
- **Medir de novo** com Lighthouse no celular e no computador e registrar o antes e depois.

## 4. Mercado Pago

**Não há nenhuma integração com o Mercado Pago no projeto hoje.** O que existe é o Asaas, completo no código (checkout, webhook, idempotência, histórico), mas nunca ligado por falta das chaves.

O caminho pelo Mercado Pago, segundo a documentação oficial:

- **Assinatura recorrente** pela API de assinaturas (`/preapproval`), com ou sem plano associado (`/preapproval_plan`). O cliente paga na página segura do Mercado Pago (cartão), e o VetCamp nunca vê os dados do cartão.
- **Notificações (webhooks)** dos tópicos `subscription_preapproval` (assinatura criada, pausada ou cancelada), `subscription_authorized_payment` (cada cobrança mensal) e `payment`.
- **Autenticidade**: o cabeçalho `x-signature` é conferido com HMAC-SHA256 usando a chave secreta do webhook, o `x-request-id` e o `data.id`; se a conta não bater, a resposta é 401. Além disso, o VetCamp **busca o recurso na API do Mercado Pago** antes de mudar qualquer plano: o conteúdo do aviso nunca é usado como verdade.
- **Repetição de avisos**: o Mercado Pago tenta de novo a cada 15 minutos se não receber resposta em 22 s, e a idempotência por id do evento já é o padrão do projeto.
- **Reconciliação**: uma rotina diária consulta `/preapproval/search` para corrigir qualquer aviso perdido.

A arquitetura já prevê troca de gateway (`publico/comercial.gateway`), então o Mercado Pago entra como **segundo gateway**, ao lado do Asaas, sem quebrar nada.

O que depende do dono: criar a aplicação em "Suas integrações" no Mercado Pago, gerar as credenciais **de teste** e as de produção, e cadastrar nos *Secrets* do GitHub (nunca no chat):

- `MP_ACCESS_TOKEN`
- `MP_WEBHOOK_SECRET`

Testes só com usuários de teste do Mercado Pago, sem cobrança real.

## 5. IA liberada por anúncio (pesquisa técnica)

- **Google Ad Manager tem anúncio premiado para web** (formato *rewarded* do GPT, com os eventos `rewardedSlotReady`, `rewardedSlotGranted` e `rewardedSlotClosed`). Mas **a verificação no servidor (SSV) é recurso só de aplicativo**: no site, a confirmação de que o anúncio terminou acontece **no navegador**. Ou seja, não há como o servidor provar, com certeza, que a pessoa assistiu; alguém que manipule o navegador consegue simular o evento.
- **AdSense Offerwall** oferece "assistir a um anúncio premiado" para liberar conteúdo, mas foi feito para liberar páginas, depende de haver anunciante disponível (se não houver demanda, não aparece) e também não dá confirmação ao servidor.
- O AdSense comum **não** tem anúncio premiado.
- O Ad Manager exige conta aprovada (não é automático) e as políticas exigem que o anúncio premiado seja opcional e que o site continue utilizável sem ele.

Proposta honesta (a decidir):

- **Opção A, recomendada:** construir a estrutura agora **desligada** e ligar o anúncio premiado quando o Ad Manager aprovar a conta. A estrutura é:
  - um "passe de IA" com duração e quantidade configuráveis no painel;
  - limite por dia e por conta;
  - intervalo mínimo entre liberações;
  - registro de cada liberação;
  - teto de custo diário global.

  A fraude possível fica **limitada pelo teto**: no pior caso, alguém ganha poucas mensagens por dia. O painel mostra "liberações", nunca "receita", até existir o relatório do Ad Manager.
- **Opção B:** em vez de anúncio de rede, "patrocínio": um parceiro veterinário paga para aparecer no momento da liberação (venda direta), com clique e exibição registrados de verdade.

Em nenhum caso haverá anúncio simulado ou receita inventada.

## 6. Novas áreas: viabilidade e arquitetura proposta

| Área | O que já existe | Proposta |
|---|---|---|
| Conta do usuário | Seção "Conta" com setinhas | Página de conta com cartões: perfil, plano e vencimento, situação, histórico de pagamentos (`pagamentos` filtrado pela própria conta, regra a ajustar), clínica, preferências, segurança (trocar senha, sair de todos os aparelhos), encerrar conta (pedido com exportação antes). |
| Clínica | Criar, convidar, papéis | Assistente em 5 passos e painel da equipe. **Regra nova:** criar clínica só com plano Clínica ativo (ou teste), conferido no Firestore. Convite já não duplica conta (é ligado ao e-mail de uma conta existente). |
| Bloqueio por plano | Espalhado | Um **mapa único** de recursos (`recurso → plano mínimo`) usado pelo app (cadeado ou coroa, opacidade, modal "Conhecer planos") e pelo servidor e regras (IA, clínica, cotas). |
| Sugestões | Chamados com categoria "sugestão" | Coleção própria `sugestoes`: cada pessoa vê só as suas; votos ("também quero") contados pelo servidor, sem expor quem votou; painel com status (em análise, aprovada, implementada, recusada) e resposta. |
| Mercado VetCamp | nada | Vitrine pública `mercado/produtos` (só a administração escreve), link de saída por uma função de redirecionamento que **conta o clique de verdade** e acrescenta o identificador de campanha; selo "Link comercial" ou "Patrocinado". Conversões só entram quando o parceiro informar (manual) ou houver integração. |
| Central de Conhecimento (SEO) | nada | Páginas **geradas no servidor** em `vetcamp.com.br/conhecimento/<categoria>/<artigo>` (função + cache da CDN do Hosting), porque o Google precisa de HTML pronto: um app de página única não indexa bem. Inclui: título SEO, meta description, canonical, Open Graph, JSON-LD (`Article`, `BreadcrumbList`), `sitemap.xml` e `robots.txt` gerados a partir dos artigos publicados, agendamento (publica quando a data chega) e rascunhos. Leve: sem o app, sem o SDK do Firebase. |
| Anúncios na Central | nada | Espaços discretos (entre blocos e na lateral do computador) com **campanhas diretas** cadastradas no painel (imagem, link, período) e, se aprovado, AdSense. Com **banner de consentimento** (LGPD) antes de qualquer script de anúncio. |
| Indicadores | Centro de comando já tem usuários, planos, pagamentos e visitas | Acrescentar: visitas da Central, artigos mais lidos, cliques comerciais e de anúncios, parceiros e sugestões. **Receita recebida** (pagamentos confirmados) separada de **estimada** e **comissões pendentes**. |

**Conteúdo dos artigos:** construo o sistema; os textos veterinários precisam de autor ou revisor técnico com CRMV e referências. Posso redigir rascunhos com referências para revisão, mas eles ficam como **rascunho** até alguém revisar e publicar.

## 7. Segurança e LGPD (pontos de atenção)

- Os dados de prontuário ficam em coleções privadas por conta e por clínica. A Central e o Mercado ficam em coleções públicas separadas, só de leitura, e nunca leem dados de usuários.
- Os anúncios não recebem nenhum dado de prontuário. Na Central (visitante sem login), os anúncios personalizados só aparecem com consentimento. Dentro do app, para quem paga, não há anúncios.
- A política de privacidade (`privacidade.html`) precisa ganhar seções novas: pagamentos (Mercado Pago como operador), anúncios e cookies, links de afiliados. Termos de uso: ainda não existe a página. **Os textos jurídicos finais devem ser revisados por advogado.**
- Brecha a fechar já na Fase 2: criação de clínica sem plano (item 2.1).

## 8. Ordem proposta e o que pode começar sem esperar decisões

1. **Fase 2** (planos, conta, clínica, bloqueio central e regras): começa assim que a tabela de recursos por plano for confirmada (seção 9).
2. **Fase 3** (desempenho): pode começar já, não depende de decisão comercial.
3. **Fase 4** (Mercado Pago): o código pode ser escrito e testado com o emulador e os testes automáticos. O teste ponta a ponta depende das credenciais de teste.
4. **Fase 5** (anúncios, Mercado): estrutura pronta e desligada; liga com conta aprovada e parceiros.
5. **Fase 6** (Central): sistema e SEO; o conteúdo depende de revisão.
6. **Fases 7 e 8**: sugestões, indicadores e testes finais.

Cada fase termina com testes automáticos (os mesmos scripts de Playwright e do emulador usados até aqui) e só vai ao ar com "pode publicar".

## 9. Decisões que dependem do dono do produto

1. **Gateway:** manter o Asaas (pronto, só falta a chave) ou adicionar o Mercado Pago como gateway principal? (Recomendação: Mercado Pago, se a conta já existe, com o Asaas como reserva.)
2. **Plano Grátis:** hoje não existe. O que ele inclui? Sugestão para avaliar:
   - até 15 animais;
   - prontuário e agenda;
   - sem financeiro avançado, sem PDF e sem IA (a não ser por anúncio).
3. **Tabela de recursos:** confirmar que Essencial, Pro e Clínica são exatamente o que está na seção 2 (por exemplo, se "reprodução e controle folicular" é Essencial e se "relatórios em PDF" é só Pro).
4. **IA por anúncio:** Opção A (Ad Manager, estrutura desligada até a aprovação) ou Opção B (patrocínio direto)? E o tamanho do passe (por exemplo, 5 mensagens ou 30 minutos, até 3 por dia).
5. **PDF do Pro:** aceitar o bloqueio só na tela (o PDF nasce no aparelho) ou gerar no servidor?
