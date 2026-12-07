# VetCamp: relatório das fases 2 a 8 (evolução da plataforma)

Data: 07/12/2026. Este relatório continua a auditoria da Fase 1 (`RELATORIO-FASE1-AUDITORIA-PLATAFORMA.md`).

**Regras respeitadas:**
- nenhum preço de plano foi alterado;
- nenhum dado de usuário foi apagado;
- nenhuma funcionalidade foi removida;
- nada foi inventado (sem produtos, artigos, receitas ou números de exemplo em produção);
- anúncios e passe de IA começam **desligados**.

## 1. Planos e bloqueio de recursos (Fase 2)

- **Mapa central de recursos** no app (`RECURSOS` em `vetcamp.html`). Cada recurso tem o plano mínimo:

  | Recurso | Plano mínimo |
  |---|---|
  | Estagiário IA | Pro |
  | PDFs profissionais | Pro |
  | Orçamentos em PDF | Essencial |
  | Clínica (equipe) | Clínica |

- **Recurso bloqueado:**
  - mostra coroa ou cadeado;
  - ao tocar, abre o aviso com o texto pedido: "Essa funcionalidade está disponível a partir do plano Pro. Faça o upgrade…", com o botão **Conhecer planos**.
- **Plano "Grátis":**
  - a conta sem assinatura passou a se chamar "Grátis";
  - a cota de animais pode ser configurada no catálogo (`catalogo/nenhum.limAnimais`; 0 mantém a regra atual).
- **Bloqueio no servidor, não só visual:**
  - Clínica: as regras do Firestore só deixam criar clínica com o plano Clínica vigente, quando a cobrança está ligada;
  - IA: o servidor já conferia o plano.
  - O bloqueio visual só vale com a cobrança ligada (exceto a IA). Assim, ninguém perde acesso antes de a cobrança começar.

## 2. Conta e clínica

- A página da conta virou **cartões**: plano, vencimento, situação do pagamento e e-mail.
- Botões da conta:
  - Gerenciar assinatura;
  - Alterar plano;
  - Histórico de pagamentos;
  - Trocar senha;
  - Ajuda e suporte;
  - Enviar sugestão;
  - Encerrar conta (abre um chamado; nada é apagado automaticamente).
- Criar clínica ficou em **passos numerados**, com orientação de convite.

## 3. Pagamentos: Asaas (Fase 4)

Decisão: **Asaas** em vez de Mercado Pago. Motivos:
- Pix recorrente;
- boleto e cartão;
- já estava integrado e testado.

O que foi feito:
- **Trocar de plano sem criar uma segunda assinatura:**
  - subir de plano vale na hora e atualiza as cobranças pendentes;
  - descer de plano ou mudar o ciclo vale na renovação (`proxPlano`);
  - no período de teste, só é possível trocar entre Essencial e Pro.
- **Conferência diária** (`vetcampConciliar`, todo dia às 04:17):
  - marca como vencida a assinatura que passou da tolerância;
  - relê os pagamentos na Asaas para pegar avisos perdidos;
  - grava um resumo em `admin/conciliacao`.
- **Histórico de pagamentos** visível ao usuário na conta.

## 4. Desempenho (Fase 3)

Mudanças:
- **Storage** (fotos na nuvem) e **Messaging** (notificações) agora carregam só quando forem usados, e não mais ao abrir o app;
- as fotos da página inicial e do login viraram **WebP**.

Medição: Lighthouse 12, celular simulado (4G lento, CPU 4× mais lenta), com o site servido comprimido como no Firebase, 2 medições de cada:

| | Antes (fc2d2d8) | Depois |
|---|---|---|
| Nota de desempenho | 78 / 79 | 82 / 80 |
| Maior elemento visível (LCP) | 4,6 s | 4,4 s |
| Bloqueio total (TBT) | 110–180 ms | 30–160 ms |
| Peso total da página | 1.038 KiB | 876–885 KiB (−15%) |

- O próximo ganho grande exige dividir o script principal do app (≈900 KB). Isso é uma reforma maior e arriscada para o uso em campo, por isso **não foi feito agora**.
- O app continua funcionando offline: os arquivos continuam no cache do aplicativo.

## 5. Mercado VetCamp (Fase 5)

- **No app:**
  - nova tela "Mercado VetCamp", com as 8 categorias pedidas e o botão **Conhecer produto**;
  - cada item mostra a etiqueta ("Link de afiliado", "Parceiro" ou "Patrocinado") e o aviso de comissão.
- **Cliques reais:**
  - todo link passa por `/ir/p/<id>`;
  - o servidor conta o clique (ignora robôs) e redireciona com as marcações UTM.
- **Clique não é venda:** comissão só entra quando o parceiro informa a venda, e é lançada no painel com uma situação:
  - pendente;
  - confirmada;
  - paga;
  - cancelada.
- **Sem produtos cadastrados:** a vitrine só aparece depois que o primeiro produto real for cadastrado no painel.

## 6. Estagiário IA liberado por anúncio (Fase 5)

Como funciona:
- Quem ficou sem mensagens assiste a um anúncio premiado do Google Ad Manager e ganha mensagens de texto.
- O anúncio é servido no modo de anúncios limitados.
- Valores padrão:
  - 5 mensagens por anúncio, válidas por 24 h;
  - até 2 anúncios por dia por pessoa;
  - intervalo mínimo de 30 min entre anúncios;
  - teto de 300 passes por dia na plataforma.
- Tudo é configurável no painel.

**Limite técnico, dito com honestidade:** no navegador, o Google não envia ao servidor a confirmação de que o anúncio foi assistido (isso só existe em apps nativos). Para compensar, o servidor confere:
- um código de uso único;
- o tempo mínimo de exibição;
- o limite por dia;
- o intervalo entre anúncios;
- o teto diário geral.

**Está desligado.** Só ligue depois que o bloco premiado for aprovado no Ad Manager.

## 7. Central de Conhecimento (Fase 6)

- **Páginas públicas geradas no servidor:**
  - `/conhecimento`, a página de cada categoria e a página de cada artigo;
  - endereço amigável, `sitemap.xml`, `robots.txt`, endereço canônico, Open Graph e dados estruturados (Article + Breadcrumb);
  - sumário, autor e revisor, tempo de leitura, referências, artigos relacionados e chamada para o app;
  - **aviso educativo** em todo artigo.
- **Editor no painel:**
  - rascunho, publicação imediata ou agendada;
  - título para o Google, capa com descrição, autor, revisor e referências;
  - formatação simples, com o texto escapado para evitar código malicioso.
- **Monetização:**
  - campanhas diretas têm prioridade e aparecem como "Patrocinado";
  - o Google AdSense só entra depois de configurado;
  - antes, aparece o aviso de cookies (LGPD); quem recusa recebe anúncios não personalizados.

## 8. Sugestões (Fase 7)

- **No app:** "Ajude a melhorar o VetCamp", com as 6 categorias e um anexo de imagem opcional. O usuário acompanha a situação e a resposta de cada sugestão.
- **No painel:**
  - filtro por categoria e por situação;
  - situação (nova, em análise, aprovada, implementada, recusada) e resposta ao usuário;
  - **juntar sugestões repetidas**;
  - **ordenar pelas mais pedidas**;
  - exportar CSV.

## 9. Painel de administração: novo grupo "Plataforma"

- **Indicadores da plataforma** (últimos 30 dias):
  - leituras da Central e artigos publicados;
  - cliques em produtos e em campanhas;
  - passes de IA e sugestões;
  - artigos mais lidos e produtos mais clicados.
- **Receita separada por situação:**
  - comissões **recebidas** ficam separadas das **a receber** e das **pendentes**;
  - a receita do AdSense é consultada no painel do Google.
- **Telas novas:** Sugestões, Mercado VetCamp (produtos, parceiros, vendas informadas), Central de Conhecimento e Publicidade (campanhas, AdSense, passe de IA).
- **Permissões** (conferidas de novo nas regras do servidor):

  | Papel | O que pode fazer |
  |---|---|
  | Super e Admin | Editam conteúdo e publicidade |
  | Financeiro | Lança vendas informadas |
  | Suporte | Responde sugestões e não vê comissões |
  | Analista | Só vê |

## 10. Privacidade (LGPD)

A política (`/privacidade`) ganhou seções sobre:
- pagamentos pela Asaas;
- sugestões;
- links de parceiros e comissão;
- anúncios e cookies na Central;
- passe de IA por anúncio.

A política agora diz claramente:
- não há anúncio dentro do prontuário;
- os dados do prontuário nunca são usados para publicidade.

## 11. Testes feitos

| Bateria | Resultado |
|---|---|
| Troca de plano e conferência diária (Asaas) | 13/13 |
| Pagamentos (aviso da Asaas) | 8/8 + 8/8 |
| Passe de IA por anúncio (servidor) | 16/16 |
| Estagiário IA (servidor, regressão) | 50/50 |
| Páginas públicas da Central (SEO, segurança do texto, contagem de cliques) | 26/26 |
| Regras de segurança do Firestore (incluindo as áreas novas) | 47/47 |
| Painel no navegador, celular e computador (sugestões, mercado, central, publicidade, indicadores, permissões) | 35/35 |
| Carregamento sob demanda do Storage e do Messaging, imagens WebP | 16/16 |
| Envio de foto pelo app com o Storage sob demanda (imagem aceita, texto recusado) | ok |
| Regressão completa do app (≈70 baterias antigas, celular e computador) | sem falha causada por estas fases (detalhes abaixo) |

As falhas que apareceram na regressão foram todas conferidas:
- **Testes desatualizados por mudanças antigas** (já falhavam na versão anterior, fc2d2d8):
  - t8 (título a 320 px), t13 (seção que não existe mais), t16 (preferência em arquivo local), t30 (aba Fotos), t33 (faixa "Agora não"), tf2 a 1366 px;
  - t55: nomes antigos do menu e preço antigo do Pro (hoje é R$ 79,90).
- **Ajudantes de teste corrigidos:**
  - as seções da ficha começam fechadas desde uma melhoria anterior; com o ajudante corrigido, t4, t5, t10 e t11 passam;
  - o t15 chamava o Storage direto; o envio real pelo app foi testado à parte e funciona.

## 12. O que depende de você

1. **Domínio vetcamp.com.br:** a configuração do login com Google ainda está pendente no Google Cloud. A mudança de domínio continua guardada e **não foi publicada**.
2. **Cobrança:** para a Asaas funcionar de verdade, a chave da Asaas precisa estar nos Secrets do GitHub.
3. **AdSense:** pedir a aprovação do site no Google AdSense. Depois, preencher o ID do editor e os blocos em Painel › Publicidade.
4. **Passe de IA:** criar um bloco premiado no Google Ad Manager e ligar em Painel › Publicidade.
5. **Mercado:** cadastrar parceiros e produtos reais, com os seus links de afiliado.
6. **Central:** escrever e publicar os primeiros artigos. O ideal é ter revisão técnica (nome e CRMV no campo "Revisão técnica").
7. **Privacidade:** preencher **[E-MAIL DE CONTATO]** e **[DATA]** em `app/public/privacidade.html`. Os campos já existiam vazios e não foram inventados.
