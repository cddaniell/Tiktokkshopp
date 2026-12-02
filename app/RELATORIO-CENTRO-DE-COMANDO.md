# Centro de comando do VetCamp · relatório

Painel da equipe em https://vetcamp.web.app/admin (arquivos `app/public/admin.html` e `app/public/admin.js`).

## 1. O que foi analisado
- O painel anterior (v1): uma página só com abas, apenas para o dono, preços fixos no código e receita estimada pelo plano (sem pagamentos reais).
- As regras do banco (`firestore.rules`): só havia "é administrador ou não", sem papéis.
- O robô da administração (`scripts/admin/admin.mjs`): métricas só de totais, sem série por dia e sem notificações.
- O que o app grava sobre cada conta: só quantidades, sem telefone, cidade/UF, uso por módulo nem dias de acesso.
- Pagamentos: não havia registro de pagamento nem integração com empresa de pagamento.
- O service worker: confirmado que o /admin não fica guardado no cache.

## 2. O que foi melhorado
- Visual profissional com a identidade do VetCamp (marrom, creme e caramelo):
  - no computador, menu lateral agrupado (Visão geral, Clientes, Comercial, Financeiro, Relacionamento, Sistema);
  - no celular, barra inferior (Início, Usuários, Assinaturas, Financeiro, Menu), listas em cartões e janelas que sobem de baixo.
- Dashboard com filtros de período (hoje, 7, 30 e 90 dias, este mês, mês anterior, este ano, período livre) e comparação com o período anterior.
- Faturado, recebido, a receber, inadimplência e lucro aparecem separados.
- Usuários:
  - busca por nome, e-mail ou telefone;
  - filtros por situação, plano e data de cadastro, e ordenação;
  - páginas de 40 com "Carregar mais", sem baixar milhares de contas;
  - exportação em CSV.
- Planos saíram do código e viraram um catálogo editável.
- A tela de Configurações ficou completa.
- O resumo da conta gravado pelo app agora inclui telefone, cidade/UF, CRMV, tipo de conta, uso por módulo e últimos 30 dias de acesso. Nenhum dado clínico entra nele.

## 3. O que foi criado
- **Perfil completo do usuário**:
  - mostra assinatura, situação financeira, pagamentos, informações, atividade, uso por módulo, observações internas, histórico da assinatura, chamados e auditoria;
  - ações: alterar plano, conceder teste, estender, registrar pagamento, cancelar assinatura, suspender e reativar conta, desativar login, apagar conta (LGPD).
- **Assinaturas**: filtros para ativas, em teste, que vencem em 7 dias, vencidas, pendentes, canceladas, suspensas e cortesia.
- **Planos**: criar, editar, tirar de venda e comparar recursos.
- **Cupons e promoções**: tipo, desconto, vigência, limite de usos e planos em que valem.
- **Testes grátis**: quem está testando, quem termina em 3 dias e a conversão.
- **Receitas e despesas da empresa**:
  - categorias e comprovante em foto ou PDF;
  - resumo, lançamentos, fluxo de caixa e relatório em PDF e CSV.
- **Cobrança e inadimplência**:
  - atrasados com dias de atraso;
  - listas de pendentes, pagos, recusados, reembolsos e estornos, e cancelados.
- **Suporte**:
  - o veterinário abre chamado no app (Conta › Ajuda e suporte) e vê a resposta;
  - a equipe responde e define situação, prioridade, responsável e categoria;
  - anotações internas que o usuário não vê.
- **Notificações da equipe** (sino com contador):
  - eventos: nova conta, nova assinatura, pagamento confirmado ou recusado, vencimento, cancelamento, alta da inadimplência e falha do robô;
  - marcar como lida; cada tipo pode ser desligado em Configurações.
- **Relatórios**:
  - crescimento, conversão de testes, cancelamento, retenção, receita recorrente mensal (MRR), ticket médio, planos mais contratados, distribuição por UF, módulos mais usados e cancelamentos no tempo;
  - quando falta dado, aparece "Indisponível" ou "Sem dados ainda", nunca um número inventado.
- **Equipe e permissões**: 5 papéis (Superadministrador, Administrador, Financeiro, Suporte, Visualizador).
- **Auditoria**: toda ação fica registrada com data, hora, responsável e papel, e ninguém consegue alterar nem apagar. Dá para exportar em CSV.
- **Segurança da sessão**: o painel bloqueia depois de um tempo parado (padrão de 30 minutos, ajustável) e, ao voltar, confere de novo o acesso.
- **Pagamento online (Asaas)**: função `functions/pagamentos.js`, que recebe os avisos (webhook) do Asaas:
  - confere o token;
  - processa cada evento uma vez só;
  - nunca rebaixa um pagamento já confirmado;
  - renova a assinatura quando o Asaas confirma.

## 4. O que foi corrigido
- Uma conta nova não aparecia na lista "mais recentes" até o robô rodar (até 1 hora). Agora aparece no topo na hora.
- "Marcar todas como lidas" gravava uma notificação de cada vez e ficava lento. Agora grava em lote.
- Valores negativos saíam como "R$ -112". Agora saem como "−R$ 112".
- A conversão de testes podia passar de 100% quando o período era curto. Agora fica limitada a 100%.
- Gráficos:
  - no computador ficavam altos demais e no celular tinham letras miúdas; agora se ajustam à tela;
  - os meses passaram a aparecer como "jan/26".
- As linhas da lista de pagamentos cortavam a etiqueta da direita no celular.

## 5. Integrações usadas
- Firebase Authentication (login) e Firestore (dados e regras de permissão).
- GitHub Actions:
  - "Administração do VetCamp", o robô que roda de hora em hora;
  - a publicação do site.
- Asaas (Pix, boleto e cartão): pronto no código, mas ainda desligado (ver item 7).
- jsPDF, já incluído no site, para o relatório financeiro em PDF.

## 6. Testes realizados (no emulador do Firebase, com navegador real)
- **Bateria nova t55: 92 de 92 verificações aprovadas**, sem nenhum erro de JavaScript.
  - **Permissões no servidor, papel por papel**:
    - usuário comum, suporte, financeiro, visualizador e superadministrador;
    - por exemplo: o usuário comum não lê contas, pagamentos, financeiro, auditoria, cupons nem notificações;
    - o financeiro não finge pagamento do Asaas, não marca pago em nome de outro e não apaga pagamento;
    - o suporte não mexe em assinatura nem no financeiro;
    - o superadministrador não muda o próprio papel;
    - ninguém altera a auditoria.
  - **Menus e rotas escondidos conforme o papel**: o suporte não vê o Financeiro e, se digitar a rota, recebe "Sem acesso".
  - **Fluxo completo da conta**:
    - conceder teste, alterar plano e conversão registrada no histórico;
    - cobrança pendente, que não aparece como paga antes da confirmação, e depois confirmação com quem e quando;
    - observação interna;
    - suspender e reativar, com efeito na hora no app do veterinário.
  - **Financeiro**: lançamento, resumo, fluxo de caixa e download do PDF.
  - **Comercial e cobrança**: cobrança atrasada, cupom, testes grátis e planos.
  - **Suporte de ponta a ponta**: o app abre o chamado, o painel responde e anota, o app vê "nova resposta" e o veterinário não lê a anotação interna.
  - **Robô contra o emulador**: métricas, notificações e marcação de lidas.
  - **Telas e celular**: relatórios, assinaturas, equipe, configurações, auditoria e metas; celular a 390 px com barra inferior e menu, e nenhuma das 13 telas com rolagem lateral.
- **Webhook do Asaas (tpag)**: 8 de 8, incluindo evento repetido, evento fora de ordem e token errado.
- **Regressão do app inteiro** (prontuário, consultas, fotos, agenda, financeiro, clínica, segurança e outras baterias): ver o resultado no fim da entrega.

## 7. O que depende de configuração externa
1. **Seu acesso ao painel**: o segredo `ADMIN_EMAIL` no GitHub e depois rodar a ação "Administração do VetCamp", uma vez só. Os dois links estão no LEIA-ME.
2. **Pagamento online automático**:
   - conta no Asaas;
   - plano Blaze do Firebase;
   - segredo `ASAAS_WEBHOOK_TOKEN` no GitHub;
   - cadastrar a URL do aviso no Asaas (passo a passo no LEIA-ME).
   
   Até lá, os pagamentos são registrados à mão e só contam como pagos quando alguém da equipe confirma.
3. **E-mail e push para a equipe**: as notificações já aparecem no sino. O envio por e-mail precisa do Brevo (a mesma configuração do e-mail de boas-vindas).
4. **Conversão de visitantes em usuários**: precisa de uma ferramenta de análise de visitas, como o Google Analytics. Hoje aparece como "Indisponível".

## 8. O que ficou pendente e por quê
- **Cobrar pelo painel (gerar boleto, Pix ou cartão)**: depende da conta no Asaas e das chaves, que nunca podem ficar no painel nem no navegador. O recebimento automático já está pronto.
- **Uso dos cupons na compra**: os cupons são cadastrados e controlados, mas só são aplicados quando o pagamento online estiver ligado.
- **Séries históricas** (MRR, inadimplência e ativos por dia): são guardadas a partir do primeiro dia em que o robô roda. Não há como reconstruir o passado sem inventar números.
- **Distribuição por UF e uso por módulo**: aparecem conforme cada veterinário abre a versão nova do app e preenche "Cidade / UF" em Conta.
