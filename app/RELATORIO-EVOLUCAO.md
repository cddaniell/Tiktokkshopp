# VetCamp · auditoria, concorrência e evolução (dez/2026)

## A. Auditoria (o que já existia e funciona)
| Área | Situação |
|---|---|
| Prontuário (anamnese, exame físico, sistemas, diagnóstico suspeita/confirmado, tratamento, retorno, linha do tempo, fotos, anexos) | Funciona |
| Histórico de alterações (quem mudou, quando, valor anterior) | Funciona: edição não é silenciosa |
| Reprodução (cio, coberturas, IA, TE, ultrassom, OE/OD em mm, CL, edema, gestação, parto previsto, parto/aborto) | Funciona; faltava gráfico |
| Casco/ferrageamento, odonto, locomotor, sanidade, exames oficiais, andrológico, pesagens, movimentação | Funciona |
| Medicação (prescrita × em uso × suspensa, doses aplicadas, carência, baixa de estoque) | Funciona |
| Agenda (dia/semana/mês, retornos, WhatsApp), lembretes, tarefas | Funciona |
| Financeiro, caixa, orçamentos (PDF), estoque (lote, validade, mínimo), despesas | Funciona |
| Clínica (multiusuário, papéis dono/veterinário/estagiário/financeiro, convite, isolamento por regras) | Funciona |
| Offline (banco local + fila de pendências + aviso de sincronização) | Funciona |
| Estagiário IA, Centro de comando, webhook Asaas | Funciona (IA e Asaas dependem de chaves) |
| Planos comerciais, contratação, limite do Gratuito, franquia de IA por plano | **Faltava**: implementado agora |
| Assinatura eletrônica com validade jurídica | Não implementada (depende de provedor externo) |

## B. Concorrência (consulta em 02/12/2026)
| Recurso | VetCamp | Equinovet | SimplesVet | SodiVet / Canivet / BEVET / BoiCerto |
|---|---|---|---|---|
| Plano grátis | Sim (10 animais) | Sim (10 animais, 1 usuário) | Não verificado | Não verificado |
| Preço Pro | R$ 79,90 | R$ 69,90 | ~R$ 299 (agregador) | Não verificado |
| Clínica | R$ 299,90 (10 usuários) | R$ 269,90 (10 usuários) | Não verificado | Não verificado |
| Reprodução e controle folicular | Sim + gráfico | Sim | Não identificado | Não verificado |
| Estoque | Sim | Sim | Sim | Não verificado |
| Offline | Sim | Não verificado | Não verificado | Não verificado |
| IA por voz | Sim (Estagiário) | Não identificado | Não identificado | Não verificado |

Fontes: [equinovet.com.br](https://equinovet.com.br/), [Google Play Equinovet](https://play.google.com/store/apps/details?id=br.com.equinovet), [Capterra SimplesVet](https://www.capterra.com/p/216166/SimplesVet/), [GetApp AtendeVet](https://www.getapp.com/all-software/a/atendevet/). SodiVet, Canivet, BEVET e BoiCerto Clínica: nenhuma fonte pública encontrada.

Leitura: o Equinovet é o concorrente direto (mesmo formato: grátis com 10 animais, Pro e Clínica). O VetCamp custa R$ 10 a mais no Pro e R$ 30 a mais na Clínica, compensados por estes diferenciais: Estagiário IA, offline, gráfico folicular, casco/odonto/locomotor e WhatsApp.

## C. Implementado nesta etapa
- **Planos** (Gratuito, Pro e Clínica, mensal e anual, vagas extras, franquia de IA), configuráveis em Centro de comando › Planos.
- **Contratação no app** (Conta › Plano e assinatura):
  - comparação dos planos e economia do anual;
  - resumo antes de pagar;
  - Pix com QR Code e copia e cola, que atualiza sozinho;
  - cartão pela página segura do Asaas;
  - cancelamento mostrando as consequências.
- **Função `vetcampAssinatura`** (`functions/assinaturas.js`):
  - o valor é calculado só no servidor, contando as vagas ocupadas da clínica (convite não aceito não conta);
  - um clique repetido não gera segunda cobrança;
  - o plano só é ativado pelo webhook depois do pagamento confirmado;
  - o adaptador do Asaas pode ser trocado por outro gateway.
- **Limite do Gratuito:** bloqueia só novos cadastros acima de 10 animais, quando a cobrança estiver ligada no painel. Os dados nunca são bloqueados.
- **Tolerância de atraso:** 5 dias, configurável.
- **Franquia do Estagiário:** 15, 90 e 300 minutos (este compartilhado pela clínica), com avisos em 70% e 90% e bloqueio em 100%.
- **Gráfico do crescimento folicular** (OE/OD) na reprodução.
- **Regras do banco:**
  - `publico/comercial`: o app lê, só a administração altera;
  - o catálogo ganhou os campos de vagas e franquia;
  - o usuário não consegue se dar um plano nem mudar preços.

## D. Testes (emulador e gateway falso; nenhuma cobrança real)
| Teste | Resultado |
|---|---|
| Assinaturas no servidor | 11 de 11 (preço, vagas extras, CPF, clique repetido, ativação só pelo webhook, cancelamento) |
| Planos no app, celular e computador | 13 de 13 cada |
| Estagiário IA (servidor) | 47 de 47 |
| Gráfico folicular | OK, sem erros |

## E. Pendências (dependem de você ou de terceiros)
1. **Asaas:**
   - criar a conta e gerar a chave da API (comece pelo sandbox);
   - cadastrar no GitHub os segredos `ASAAS_API_KEY` e `ASAAS_URL` (sandbox: `https://api-sandbox.asaas.com/v3`) e `ASAAS_WEBHOOK_TOKEN`;
   - no Centro de comando › Configurações, escolher Asaas e ligar a cobrança.
2. **Plano Blaze** do Firebase, necessário para as funções do servidor.
3. **`OPENAI_API_KEY`**, para o Estagiário IA.
4. **Pacotes extras de IA:** a estrutura existe (créditos extras), mas o preço só deve ser definido depois de conhecer o custo real.
5. **Assinatura eletrônica com validade jurídica** (ICP-Brasil ou similar): precisa de um provedor, como D4Sign, Clicksign ou ZapSign. Hoje o termo é registrado com data e participantes, sem valor de certificado.
6. **Fila de atendimento da clínica com tempo de espera:** não implementada (a agenda e o status do atendimento já existem).
