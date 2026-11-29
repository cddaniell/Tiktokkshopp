# VetCamp — Análise das referências e evolução (prompt mestre)

## 1. As quatro referências: o que foi confirmado

| Referência | Situação | O que foi confirmado em fonte pública | Observação |
|---|---|---|---|
| **Horse Plan** (horseplan.com.br) | **Existe** | O site se apresenta como plataforma gratuita para veterinários equinos, com prontuário digital, agenda e estoque. Tem um perfil para hípica ou estábulo (cavalos hospedados e mensalidades). Os dados podem ser registrados pelo WhatsApp, e a ficha do cavalo é compartilhada entre veterinário, ferrador, treinador, proprietário e hípica. | Não encontrei preços nem detalhes de reprodução ou financeiro. Hipótese: os recursos pagos ficam em planos que não aparecem publicamente. |
| **Equinovet** (equinovet.com.br) | **Existe** | O site e a loja de aplicativos citam prontuário, agenda, financeiro, estoque, reprodução com controle folicular e um app Android que funciona offline. Os planos são Gratuito, Pro e Clínica. | Não encontrei IA nem app para iPhone. |
| **IntegralVet** | **Não encontrado como software** | A busca só achou clínicas com esse nome no Brasil (Coronel Macedo), na Colômbia, no Chile e na Argentina. | Não dá para analisar sem o endereço certo. Nada foi presumido. |
| **EquiHub Notes** | **Não encontrado com esse nome** | Existe a **Equihub** (equihub.io), de gestão de estábulos, lançada em 2025. Ela tem notas fixadas na ficha do cavalo, ficha de saúde, agenda de saúde, fluxos de reprodução e embriões, e tarefas da equipe. | **Não** encontrei IA por voz na Equihub. Quem anuncia preenchimento por voz com IA ("Voice Auto-Fill") é outro app, o EQUINET. |

Fontes: [Horse Plan](https://www.horseplan.com.br/) · [Equinovet](https://equinovet.com.br/) · [Equinovet no Google Play](https://play.google.com/store/apps/details?id=br.com.equinovet&hl=en_US) · [Equihub](https://www.equihub.io/stories/health-scheduling-equihub) · [Equihub na App Store](https://apps.apple.com/ch/app/equihub/id6504531318) · [EQUINET](https://www.equinetapp.com/gettingstarted) · resultados "IntegralVet": [Coronel Macedo](https://www.facebook.com/integralvetcoronel/), [Colômbia](https://integralvetejec.com.co/).

**Ideias aproveitadas, com implementação própria:**
- ficha compartilhada com o dono e envio pelo WhatsApp (Horse Plan), já feitos na rodada anterior;
- controle folicular e reprodução (Equinovet), ampliados agora;
- funcionamento offline de verdade (Equinovet), testado nesta rodada;
- histórico, agenda de saúde e notas na ficha (Equihub);
- voz que preenche os campos (EQUINET), feita por regras e com revisão antes de salvar.

## 2. Matriz do VetCamp

Legenda: 1 = existe e funciona · 2 = existe, mas pode melhorar · 3 = parcial · 4 = não existia e foi feito agora · 5 = fica para depois / depende de serviço externo.

| Área | Situação | Comentário |
|---|---|---|
| Interface celular (barra inferior, + flutuante, cartões dos cavalos) | 1 | Auditada em 7 tamanhos |
| Interface computador (menu lateral, painel) | 1 | |
| Cadastro de animais (foto, raça, sexo, idade, pelagem, registro, proprietário, haras, finalidade, baia) | 1 | |
| Proprietários (vários donos, divisão, transferência com histórico) | 1 | |
| Prontuário SOAP equino (anamnese, sinais vitais, mucosas, TPC, hidratação, auscultação, sistemas, diagnóstico, diferenciais, conduta, retorno) | 1 | |
| Prognóstico; resumos de avaliação locomotora, de cascos e odontológica | **4** | Feito agora |
| Modelos de atendimento personalizáveis | 1 + **4** | Novos: Ortopedia, Exame preventivo (check-up), Internação (admissão). "Salvar como modelo" já existia |
| Histórico / linha do tempo | 1 + **4** | Históricos longos agora mostram 30 por vez, com "Mostrar mais" |
| Voz → campos com revisão | 2 | Funciona por regras, sem IA. A IA de verdade é limitação (item 5) |
| Offline e sincronização | 1 | Testado: abre sem internet já após a 1ª visita, registra, gera PDF e envia sozinho quando o sinal volta |
| Galeria clínica (fotos por registro e seção, raio-X e ultrassom no formato DICOM, comparação de exames) | 1 / 5 | Vídeo e áudio: limitação (item 5) |
| Reprodução (folicular, IA/TE, gestação, parto, produtos) | 1 + **4** | Lista de **produtos nascidos** na ficha da égua |
| Medicamentos (lote, validade, situação, doses, carência, estoque) | 1 + **4** | Aviso para conferir antidopagem na lista oficial da FEI. Nenhum prazo foi inventado |
| Movimentação / trânsito (entrada, saída, viagem, GTA) | **4** | Novo módulo, com registro na linha do tempo |
| Gestão de haras (propriedades, lote, visita) | 1 + **4** | Filtros por situação, retorno, alerta e proprietário; saúde dos animais da propriedade |
| Indicadores de saúde do plantel | **4** | Em Relatórios, na propriedade e no perfil proprietário |
| Vacinação, vermifugação, atendimento em lote, internação, calculadoras, financeiro, relatórios, estoque do veículo | 1 | |
| Portal do proprietário (mesma conta) e link por WhatsApp | 1 | |
| Autenticação, permissões, auditoria de correções, LGPD, backup | 1 | |
| Desempenho | 1 | Otimizado na rodada anterior (ex.: Caixa de 3,8 s para 0,8 s num celular lento) |

## 3. Impacto no desempenho
- Os módulos novos (movimentação, indicadores, filtros) só calculam quando a tela é aberta. A tela inicial não fica mais pesada.
- Os históricos longos passaram a mostrar 30 itens por vez, o que deixa a ficha mais rápida.
- O teste de velocidade com 600 cavalos roda de novo no fim da bateria.

## 4. Limitações (dependem de serviço externo, custo ou outro endereço)
- **IA de verdade na voz** (transcrever, corrigir e organizar por modelo de linguagem): precisa de uma chave de API paga e de um servidor (Cloud Functions, plano Blaze do Firebase). A chave nunca pode ficar dentro do app. Hoje o ditado usa o reconhecimento de voz do próprio aparelho e organiza por regras, com revisão.
- **Vídeo e áudio nos anexos:** as regras atuais aceitam imagem e PDF de até 20 MB. Liberar vídeo aumenta muito o armazenamento, e o Firebase Storage em projetos novos exige o plano pago.
- **Antidopagem:** não existe um prazo universal. Cada substância tem regra própria na FEI e nas associações. O app orienta a conferir a fonte oficial e registra os dias informados.
- **IntegralVet e "EquiHub Notes":** não foram encontrados como produtos de software. Com o endereço certo, a análise pode ser refeita.
