# VetCamp — Análise da página de Planos e Assinaturas

Data: 03/12/2026. Base: código atual (`vetcamp.html`, `functions/assinaturas.js`, `functions/ia.js`, `functions/pagamentos.js`, `firestore.rules`, `app/public/admin.js`).

## 0. Mapa técnico (o que foi verificado antes de mexer)

| Item | Onde está | Como funciona hoje |
|---|---|---|
| Página de planos | `abrirPlano()` em `vetcamp.html` (tela cheia `#plpage`, aberta por `data-planos`/`#planos`) | Hero, cartões, tabela, garantias, FAQ, selos, cancelar |
| Cartões | `card(id)` dentro de `abrirPlano()` + `PL_PADRAO[id].recursos` | Lista de recursos vinda do padrão ou do catálogo do painel |
| Preços | `PL_PADRAO` no app, `PADRAO` no servidor, `catalogo/{id}` no Firestore (painel admin sobrescreve) | Mensal 59,90 / 79,90 / 299,90 · anual 599 / 799 / 2.999 |
| Mensal/anual | `plCiclo` (só exibição) → `checkout()` no servidor recalcula o preço por `calcular(p, ciclo, vagas)` | O servidor nunca confia no preço do app |
| Asaas | `gatewayAsaas()` em `assinaturas.js`, webhook em `pagamentos.js` | Assinatura criada no Asaas; só vira `ativa` quando o pagamento confirma |
| Plano contratado | `planoAtual()` (app) e `chavePlano()` (servidor da IA) | `ativa`/`teste`/`cortesia` dentro do prazo; `cancelada` vale até `ate` |
| Acesso a funções | `limiteAnimais()` (app) e `saldoDe()` (servidor da IA) | Só 2 travas reais: cadastrar animal novo sem plano, e minutos de IA |
| Teste grátis | `checkout()` | 14 dias, só Essencial e Pro, uma vez por conta (`testeUsado`), nunca para quem já está ativo; 1ª cobrança no fim do teste |
| Inadimplência | `planoAtual()` com `PLN.com.tolerancia` (5 dias) | Depois da tolerância, só o cadastro de animais novos para. Dados ficam |
| Permissões da Clínica | `firestore.rules` (papéis `dono`, `vet`, `estagiario`, `financeiro`) e `PAPEL_TXT` | Verificadas no servidor (regras do Firestore) |

## 1. Diagnóstico da página atual

A página já é funcional e segura (o preço é calculado no servidor, o teste grátis é controlado no servidor, os dados nunca são bloqueados). O problema é comercial: ela parece uma tabela de preços, não uma página de vendas. O cliente vê preço e lista, mas não entende em segundos qual plano combina com a rotina dele, nem por que pagar mais.

## 2. O que está bom

- Preços, teste e cobrança corretos e calculados no servidor.
- Alternância mensal/anual com economia calculada a partir dos valores reais.
- Selos verdadeiros (sem certificação inventada).
- Mensagens claras de que os dados nunca são apagados.
- Identidade visual do VetCamp (cores, fonte, cavalinho no topo, tema escuro).
- Bloco de pagamento em andamento e botão de cancelar preservados.

## 3. O que está ruim

- **Selo "Mais escolhido" no Pro**: não há dado que prove isso. É afirmação não verificável.
- **Tabela diz "Básico" em PDFs do Essencial**: falso. Os PDFs não têm trava por plano; o Essencial gera todos os documentos.
- **Clínica com "Compartilhado", "Centralizado" na tabela**: palavras vagas, sem dizer o que a equipe ganha.
- Cartões listam nomes técnicos ("Financeiro, estoque e orçamentos") em vez do benefício na rotina.
- Tabela única com 12 linhas, sem categorias: o veterinário não vê a profundidade real do sistema (reprodução, lote, DICOM, documentos, proprietário).
- O Pro parece "Essencial + IA" apenas.
- O Clínica parece "Pro com mais gente", sem vender gestão de equipe.
- FAQ com 6 perguntas; faltam diferença entre planos, minutos de IA, troca de plano, atraso, offline, celular e computador.
- Não há seção de diferenciais nem fechamento.

## 4. O que precisa melhorar

1. Hero com proposta concreta (rotina de campo e de clínica).
2. Cartões com: frase de posicionamento, "indicado para", limites em destaque (usuários e IA), 4 a 6 benefícios em linguagem de rotina, preço anual com economia real.
3. Comparação completa em 14 grupos recolhíveis, com marcação clara (Incluído / Não incluído / texto específico).
4. Seção de diferenciais com benefício prático.
5. FAQ com as 13 perguntas, respostas fiéis às regras do código.
6. Fechamento convidativo, sem pressão.
7. Trocar "Mais escolhido" por "Recomendado" (é uma recomendação, não um dado).

## 5. Matriz de recursos por plano (disponibilidade REAL no código)

Legenda: ✓ incluído · — não incluído. "Todos?" = deve estar em todos os planos. "Upgrade?" = é diferencial para subir de plano.

**Regra geral encontrada no código:** fora o Estagiário IA, a quantidade de usuários e a gestão de equipe, **todos os recursos estão disponíveis em todos os planos**. Isso é correto e deve continuar assim: o Essencial precisa ser completo.

### A. Cadastro e animais
| Recurso | Ess. | Pro | Clín. | Motivo | Importância | Todos? | Upgrade? |
|---|---|---|---|---|---|---|---|
| Ficha completa, genealogia, vários proprietários, transferência | ✓ | ✓ | ✓ | Base do trabalho; tirar seria frustrante | Alta | Sim | Não |
| Animais ilimitados | ✓ | ✓ | ✓ | Já é a regra comercial | Alta | Sim | Não |
| Microchip/código de barras pela câmera | ✓ | ✓ | ✓ | Agilidade de campo, sem custo extra | Média | Sim | Não |
| Clientes e propriedades com GPS, Maps, Waze | ✓ | ✓ | ✓ | Rotina de campo | Alta | Sim | Não |

### B. Prontuário clínico
| Recurso | Ess. | Pro | Clín. | Motivo | Importância | Todos? | Upgrade? |
|---|---|---|---|---|---|---|---|
| Consulta SOAP, exame por sistemas, diagnósticos | ✓ | ✓ | ✓ | Tarefa básica da profissão | Alta | Sim | Não |
| Mais de 20 modelos + modelos próprios | ✓ | ✓ | ✓ | Produtividade sem custo de servidor | Alta | Sim | Não |
| Locomotor, casco, ferrageamento, odonto, andrológico | ✓ | ✓ | ✓ | Especialidades do equino | Alta | Sim | Não |
| Evolução com gráficos e faixas normais | ✓ | ✓ | ✓ | Continuidade do tratamento | Alta | Sim | Não |
| Auditoria de alterações do registro | ✓ | ✓ | ✓ | Segurança jurídica do próprio vet | Alta | Sim | Não |

### C. Reprodução
| Recurso | Ess. | Pro | Clín. | Motivo | Importância | Todos? | Upgrade? |
|---|---|---|---|---|---|---|---|
| Cio, cobertura, IA, TE, lavado, inovulação | ✓ | ✓ | ✓ | Rotina do vet de reprodução | Alta | Sim | Não |
| Ultrassom com folículos em mm e gráfico de 45 dias | ✓ | ✓ | ✓ | Diferencial do VetCamp contra o mercado | Alta | Sim | Não |
| Gestação, parto, produto nascido, taxa de prenhez | ✓ | ✓ | ✓ | Continuidade | Alta | Sim | Não |

### D. Sanidade e exames
| Vacinas, vermífugos, AIE, mormo, medicação, carência, internação, GTA | ✓ | ✓ | ✓ | Obrigações sanitárias; travar seria inaceitável | Alta | Sim | Não |
|---|---|---|---|---|---|---|---|

### E. Atendimento em lote e campo
| Lote (vacina, vermífugo, OPG, casco, coleta, gestação), visita ao haras, roteiro, "estou a caminho", estoque do veículo, offline | ✓ | ✓ | ✓ | É onde o VetCamp mais economiza tempo do autônomo | Alta | Sim | Não |
|---|---|---|---|---|---|---|---|

### F. Agenda
| Lista/dia/semana/mês, repetição, reagendamento, aviso ao tutor, notificações | ✓ | ✓ | ✓ | Básico | Alta | Sim | Não |
|---|---|---|---|---|---|---|---|
| Agenda por profissional e filtro "minha agenda" | — | — | ✓ | Só faz sentido com equipe | Alta p/ clínica | Não | **Sim** |

### G. Documentos e PDFs
| Ficha, carteira, receituário, atestados, laudos, termos, óbito, assinatura com CRMV, orçamentos | ✓ | ✓ | ✓ | Documentos são obrigação profissional; o código não trava | Alta | Sim | Não |
|---|---|---|---|---|---|---|---|

### H. Fotos e imagens
| Fotos por animal, comparação da lesão, anexos até 200 MB, DICOM | ✓ | ✓ | ✓ | Diferencial do produto | Média/alta | Sim | Não |
|---|---|---|---|---|---|---|---|

### I. Ferramentas
| Calculadora de doses, conversões, fluidoterapia | ✓ | ✓ | ✓ | Segurança do paciente | Média | Sim | Não |
|---|---|---|---|---|---|---|---|

### J. Financeiro e estoque
| Caixa, divisão entre proprietários, Pix/WhatsApp, duplicidade, estoque com lote e validade, CSV, relatórios | ✓ | ✓ | ✓ | Gestão do próprio negócio | Alta | Sim | Não |
|---|---|---|---|---|---|---|---|
| Faturamento e recebimentos por profissional | — | — | ✓ | Só existe com equipe | Alta p/ clínica | Não | **Sim** |

### K. Comunicação com o proprietário
| Resumo por WhatsApp, link de 90 dias sem login, ficha compartilhada, revogação, perfil do proprietário de haras | ✓ | ✓ | ✓ | Fideliza o cliente do vet | Alta | Sim | Não |
|---|---|---|---|---|---|---|---|

### L. Estagiário IA
| Recurso | Ess. | Pro | Clín. | Motivo | Importância | Todos? | Upgrade? |
|---|---|---|---|---|---|---|---|
| Atendimento por voz e texto organizado | — | 250 min/mês | 300 min/mês compartilhados | Custo real de servidor por minuto | Alta | Não | **Sim** |
| Várias tarefas numa fala, consulta aos dados, revisão antes de salvar | — | ✓ | ✓ | Parte do Estagiário | Alta | Não | **Sim** |
| Alertas de uso em 70% e 90% | — | ✓ | ✓ | Transparência | Média | — | — |
| Créditos extras | — | Pelo suporte | Pelo suporte | Hoje é liberado manualmente no painel | Média | — | — |

### M. Equipe e permissões
| Recurso | Ess. | Pro | Clín. | Motivo | Importância | Todos? | Upgrade? |
|---|---|---|---|---|---|---|---|
| Usuários | 1 vet | 1 vet | 5 vets + 5 aux | Regra comercial | Alta | — | **Sim** |
| Convites, papéis (dono, vet, estagiário, financeiro) verificados no servidor | — | — | ✓ | Gestão de equipe | Alta p/ clínica | Não | **Sim** |
| Prontuário, agenda, estoque e financeiro compartilhados | — | — | ✓ | Integração da operação | Alta p/ clínica | Não | **Sim** |
| Relatórios por veterinário e auditoria das ações da equipe | — | — | ✓ | Controle do dono | Alta p/ clínica | Não | **Sim** |

### N. Segurança e suporte
| App instalável, login e-mail/Google, backup, exportação, LGPD, tema escuro, dicas | ✓ | ✓ | ✓ | Confiança e conforto | Alta | Sim | Não |
|---|---|---|---|---|---|---|---|
| Suporte humano em até 48 h | ✓ | ✓ | ✓ | Mínimo esperado | Alta | Sim | Não |
| Suporte prioritário | — | ✓ | ✓ | Condição comercial oficial do Pro | Média | Não | **Sim** |

## 6. Justificativa da distribuição

- **Nada que é trabalho básico do veterinário foi colocado acima do Essencial.** Prontuário, reprodução, sanidade, documentos, financeiro, lote e offline ficam em todos os planos. Isso segue o pedido ("o Essencial não pode parecer limitado") e é o que o código já faz.
- **O Pro diferencia por produtividade**: o Estagiário IA (custo real por minuto, faz sentido cobrar) e o suporte prioritário.
- **O Clínica diferencia por operação**: equipe, papéis, compartilhamento, agenda e relatórios por profissional, auditoria da equipe. São coisas que só existem quando há mais de uma pessoa. Não é preciso inventar exclusividade.

## 7. O que deve continuar acessível no Essencial (e sem plano)

- Todos os dados já cadastrados, histórico clínico, fotos, documentos gerados, financeiro registrado, exportação e backup — **inclusive depois de atraso ou cancelamento**. Hoje o código já garante isso: sem plano, só para o cadastro de animais novos.
- Todos os documentos e PDFs, porque são obrigação profissional.
- Modo offline, lote e reprodução, porque são o motivo do veterinário de campo escolher o VetCamp.

## 8. O que valoriza o Pro

1. **Estagiário IA por voz** — interessa porque o vet sai do atendimento com as mãos ocupadas; resolve a digitação à noite. Apresentar como "registre falando", nunca como "o Essencial é lento".
2. **Várias tarefas em uma fala** (consulta + vacina + cobrança + retorno) — resolve o retrabalho.
3. **Perguntar ao sistema** (histórico, agenda, internados) — resolve procurar no meio do campo.
4. **Suporte prioritário** — resolve a ansiedade de ficar parado.
5. Mensagem central: **"o mesmo sistema completo, com um assistente que escreve por você"**.

## 9. O que justifica o Clínica

1. Toda a equipe no mesmo prontuário (sem planilha, sem grupo de WhatsApp).
2. Papéis verificados no servidor: estagiário não prescreve nem vê valores; financeiro cuida do caixa sem mexer no prontuário.
3. Agenda e relatórios por profissional (consultas, faturamento, recebimentos).
4. Auditoria: quem fez o quê, quando.
5. IA para a equipe (300 min compartilhados) e vagas extras com preço fixo.
Mensagem central: **"a operação inteira trabalhando junto, com controle do dono"**.

## 10. Comparação com o Equinovet

Fontes públicas consultadas: equinovet.com.br (resultado de busca; o site não abriu deste ambiente), Play Store (`br.com.equinovet`) e blog.equinovet.com.br. **Não foi possível abrir a página de preços para confirmar se os valores ainda estão vigentes**; os números abaixo são os da referência e dos resultados de busca.

| | Equinovet | VetCamp |
|---|---|---|
| Plano de entrada | Gratuito, até 10 animais, 1 usuário | Essencial R$ 59,90, animais ilimitados, 14 dias grátis |
| Plano individual completo | Pro R$ 69,90/mês, 1 usuário | Pro R$ 79,90/mês com Estagiário IA |
| Equipe | Clínica R$ 269,90/mês, até 10 usuários | Clínica R$ 299,90/mês, 5 vets + 5 aux, vagas extras |
| Destaques públicos | Prontuário, reprodução (folículos, cobertura, gestação, parto), agenda com notificações, financeiro, estoque com pedidos, sistema web com backup diário | Tudo isso + IA por voz, offline completo, lote, DICOM, GTA, link para o proprietário, papéis de equipe |
| Não encontrado em fonte pública | Modo offline, IA, atendimento em lote, DICOM | — |

**Leitura estratégica:** o Equinovet ganha na porta de entrada (plano grátis) e no número de usuários do plano de equipe. O VetCamp não deve competir em preço; deve competir em **campo** (offline, lote, roteiro, estoque do carro), **IA por voz** e **profundidade clínica**. O teste de 14 dias com animais ilimitados responde ao plano grátis deles sem criar plano gratuito.

## 11. Sugestões de posicionamento

- Essencial = **segurança e organização** ("tudo da profissão, sem limite de animais").
- Pro = **produtividade** ("registre falando") — recomendado para o autônomo de rotina cheia.
- Clínica = **controle e integração** ("a equipe toda no mesmo lugar, cada um no seu papel").
- Sempre lembrar: dados nunca são retidos, teste sem cobrança, sem multa.

### Recomendações separadas (NÃO aplicadas — dependem da sua autorização)

1. **Troca de plano pode cobrar em dobro.** Ao contratar outro plano tendo um ativo, o servidor cria uma assinatura nova no Asaas e não cancela a anterior. Sugestão: cancelar a antiga quando a nova for confirmada pelo webhook.
2. **Tolerância de 5 dias não vale para a IA.** O servidor da IA corta no dia do vencimento (`situacaoPlano`), enquanto o app dá 5 dias. Sugestão: aplicar a mesma tolerância no servidor.
3. **"Suporte prioritário" não tem mecanismo.** A fila de suporte do painel não mostra o plano. Sugestão: etiqueta do plano no chamado e ordenação por prioridade.
4. **Criar clínica não verifica o plano.** Qualquer conta pode criar uma clínica e convidar pessoas; a cobrança de vagas só acontece se a pessoa contratar o Clínica. Sugestão: exigir o plano Clínica para convidar (sem bloquear dados de ninguém).
5. **"Relatórios e PDFs completos" no Pro**: o código não diferencia PDFs por plano. Na página, PDFs aparecem em todos os planos (verdade). Se quiser algo exclusivo do Pro, precisa ser criado de verdade antes de anunciar.

## 12. Textos finais dos cartões

**Essencial** — *Sua rotina organizada, do primeiro atendimento ao retorno.*
Indicado para: veterinário autônomo que quer prontuários em ordem e a rotina num lugar só.
- Registre consultas e acompanhe cada evolução clínica com organização.
- Controle reprodução, ultrassom e gestação de cada égua, com previsão de parto.
- Tenha vacinas, retornos e procedimentos sempre sob controle na agenda.
- Trabalhe no campo sem internet: tudo sincroniza quando o sinal volta.
- Emita receitas, atestados e laudos em PDF com sua assinatura.
- Cobre, divida entre proprietários e acompanhe o estoque do carro.

**Pro (Recomendado)** — *Menos tempo digitando, mais tempo atendendo.*
Indicado para: veterinário de rotina cheia que quer registrar falando e ganhar tempo.
- Todo o Essencial, com o mesmo sistema completo.
- Conte com um assistente que organiza seus atendimentos por voz.
- Diga em uma frase a consulta, a vacina, a cobrança e o retorno: ele separa tudo.
- Pergunte sobre históricos, agenda e internados sem procurar na ficha.
- Você revisa antes de salvar; nada entra sem a sua confirmação.
- Atendimento prioritário do suporte.

**Clínica** — *A equipe inteira trabalhando junto, com controle do dono.*
Indicado para: clínicas, equipes veterinárias e haras com equipe técnica.
- Prontuários, agenda, estoque e financeiro compartilhados por toda a equipe.
- Cada pessoa no seu papel: estagiário não prescreve, financeiro não altera prontuário.
- Agenda por profissional e relatórios de consultas e faturamento por veterinário.
- Saiba quem registrou ou alterou cada informação, e quando.
- Estagiário IA para a equipe, com 300 minutos compartilhados por mês.
- Convide por e-mail ou WhatsApp e acrescente vagas quando a equipe crescer.

## 13. Estrutura visual proposta

1. **Topo** (mantido): barra com "Voltar" e o cavalinho.
2. **Hero**: título "Do campo à clínica, sua rotina veterinária em um só lugar", subtítulo curto, situação do plano e alternância Mensal/Anual.
3. **Cartões**: 3 colunas no computador, empilhados no celular; Pro com selo "Recomendado"; chips de usuários e IA; preço grande; linha de economia anual; botão; nota do teste; 6 benefícios com o check dourado já existente.
4. **Comparação completa**: 14 grupos `<details>` (primeiro aberto), cada um com resumo "Incluído nos 3 planos" ou a diferença; dentro, linhas com Essencial / Pro / Clínica. No celular, cada linha vira um bloco com os 3 valores lado a lado.
5. **Diferenciais**: 9 blocos com ícone de traço fino (SVG, sem emoji), título e uma frase de benefício.
6. **Perguntas frequentes**: 13 perguntas em `<details>`.
7. **Selos** (mantidos) e **fechamento**: frase convidativa + botões "Começar 14 dias grátis" (Pro) e "Ver Essencial", sem contagem regressiva.
8. Mantidos: bloco de pagamento em andamento, cancelar assinatura, tema escuro, `prefers-reduced-motion`.
