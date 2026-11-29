# VetCamp 2.0 — Relatório de análise e implementação

Versão de segurança antes das mudanças: marca git `backup-antes-vetcamp-2.0`.

## 1. Concorrentes (somente o que foi confirmado em fontes públicas)

As informações abaixo vêm, na maior parte, dos sites e lojas de aplicativos das próprias empresas. Ou seja, são o que elas dizem oferecer; não foram verificadas por testes independentes.

| | EquinoVet | StableTrack | Lupa | ThoroVet | Equine MediRecord |
|---|---|---|---|---|---|
| Endereço oficial | equinovet.com.br | stabletrack.ai (da Asteris) | lupapets.com | thorovet.com | equinemedirecord.com |
| País / idioma | Brasil, português | EUA, inglês | inglês (EUA) | EUA, inglês | Irlanda, inglês |
| O que é | Gestão para o profissional de equinos | Gestão de clínica para veterinário de equinos | Gestão de clínica veterinária com IA (atende também equinos) | Gestão de clínica só para veterinários de equinos | Registro de medicamentos de cavalos de corrida (não é prontuário de clínica) |
| Prontuário | Sim | Sim (prontuário por cavalo, alertas, arquivos) | Sim (offline no celular) | Sim | Não (só medicamentos) |
| Reprodução | Sim (controle folicular) | Não encontrado | Não encontrado | Não encontrado | Não |
| Agenda | Sim | Sim (coluna por profissional, visita ao haras) | Sim (agenda em mapa) | Sim | Não |
| Atendimento no haras (vários cavalos) | Não encontrado | Sim (um serviço em vários cavalos, uma fatura por dono) | Não encontrado | Não encontrado | Não se aplica |
| Vários donos / divisão da conta | Não encontrado | Sim | "Em breve" no site | Sim | Não encontrado |
| Estoque | Sim | Sim (alerta de mínimo) | Sim (estoque do veículo) | Não encontrado | Não |
| Financeiro | Sim | Sim (QuickBooks, Stripe) | Sim | Sim (QuickBooks Online) | Assinatura por cavalo |
| Celular | App Android | App iOS | App | App só para iPad/iOS | App iOS + web |
| Offline | Sim (app Android) | Sim (desktop e iOS) | Sim (prontuário) | Sim | Não encontrado |
| IA / voz | Não encontrado | Sim (voz ou texto vira nota SOAP) | Sim (IA citada) | Não encontrado | Não encontrado |
| Outros | Plano gratuito, Pro e Clínica | Integrações IDEXX e Keystone | Termos assinados no local | Relatório de controlados, "bleeder report", PDF para a HISA | Aprovado pelos órgãos de turfe da Irlanda (IHRB) e do Reino Unido (BHA); hoje parte da Business Infusions |

**Limitações observadas:**
- Os quatro estrangeiros são voltados aos EUA e ao Reino Unido: integrações (QuickBooks, Stripe, IDEXX), regras de turfe e idioma.
- O EquinoVet é o único brasileiro, mas o app encontrado é só para Android.
- Nenhum deles mostrou publicamente um portal do proprietário em português.

**Ideias aproveitadas, com implementação própria:**
- Visita ao haras com vários animais.
- Divisão da conta entre donos (já existia).
- Voz transformada em SOAP com revisão do veterinário.
- Estoque do veículo.
- Agenda pensada para o campo, com rota no mapa.
- Lembretes de tratamento.
- Registro de quem aplicou cada dose.

## 2. Diagnóstico do VetCamp (antes desta etapa)

O VetCamp já tinha a maior parte da base:
- prontuário em SOAP e exame por sistemas;
- módulos de locomotor, odontologia, casco, reprodução e andrologia;
- vacinas, exames oficiais (AIE e mormo), internação e medicação com doses;
- agenda em lista, semana e mês, com roteiro do dia;
- clientes e propriedades;
- financeiro com divisão entre donos, caixa, orçamentos e relatórios;
- estoque com controlados;
- clínica com papéis, modo offline com fila e mescla, ditado por campo, fotos por registro, PDFs e notificações.

| Prioridade | Problema / lacuna | Situação |
|---|---|---|
| P0 | Nenhum bloqueio crítico encontrado (testes antigos passando) | — |
| P1 | Barra do celular sem "Atendimentos"; não havia lista de todos os atendimentos | **Feito** |
| P1 | Painel sem cavalos, clientes, haras, exames pendentes, gestações, estoque e próximos atendimentos | **Feito** |
| P1 | Exames sem categoria e sem situação (pendente ou concluído) | **Feito** |
| P1 | Correções em registros clínicos sem histórico auditável | **Feito** |
| P1 | Ditado só campo a campo; não organizava o atendimento | **Feito** (por regras, com revisão) |
| P2 | Consulta sem horário e sem auscultação; faltavam modelos (clínico geral, locomotor, ginecológico, ultrassom, nutricional, esportivo, acompanhamento) | **Feito** |
| P2 | Medicação sem lote, validade, apresentação, quantidade e situações "prescrita" e "dispensada" | **Feito** |
| P2 | Sem transferência de proprietário com histórico | **Feito** |
| P2 | Agenda sem repetição, reagendamento com histórico e cancelamento com motivo | **Feito** |
| P2 | Sem agendar a visita de vários animais de uma propriedade | **Feito** |
| P2 | Sem estoque do veículo | **Feito** |
| P2 | Propriedade com um só responsável | **Feito** (outros contatos e baias) |
| P3 | IA real (transcrição e estruturação por modelo de linguagem) | Depende de serviço pago (ver item 5) |
| P3 | Visualizador DICOM, pagamentos brasileiros, assinatura ICP-Brasil, portal do proprietário com login | Pendente (ver item 5) |

## 3. O que foi implementado (arquivo `vetcamp.html` → site gerado em `app/public/`)

**Etapa 1 — base**
- **Celular:** a barra de baixo passa a ser Início, Animais, Atendimentos, Agenda e Mais, com o botão **+** flutuando no canto.
- **Computador:** "Atendimentos" entra no menu lateral.
- **Tela Atendimentos:** reúne as consultas de todos os animais.
  - Períodos: hoje, 7 dias, 30 dias ou todos.
  - Busca por animal, proprietário, haras, queixa ou diagnóstico; filtro por tipo.
  - Contadores e botão de novo atendimento.
- **Painel:** ganhou cavalos cadastrados, clientes, haras e propriedades, exames pendentes, éguas gestantes, estoque baixo, produtos vencendo e a lista dos próximos atendimentos.
  - Todos os indicadores são clicáveis.
  - No celular, os extras ficam atrás de "Ver mais indicadores", para não pesar a tela inicial.
- **Transferência de proprietário:** com data e observação; o histórico de proprietários aparece na ficha.
- **Propriedade:** outros responsáveis e contatos, e número de baias ou piquetes.

**Etapa 2 — módulo clínico**
- **Consulta:**
  - horário (preenchido com a hora atual) e auscultação cardíaca e pulmonar;
  - 7 modelos novos, cada um abrindo os campos próprios da sua finalidade. Os modelos trazem só os títulos dos itens a examinar; nenhum achado clínico é preenchido por conta própria.
- **Exames:** categoria, situação (Concluído, Solicitado, Coletado / enviado, Aguardando resultado) e laboratório. O pendente aparece na ficha, com o botão "Marcar como concluído".
- **Medicação:**
  - situações Em uso, Prescrita (a iniciar), Dispensada ao proprietário, Encerrada e Suspensa;
  - apresentação, lote, validade e quantidade;
  - aviso quando a validade do produto já passou.
- **Correções auditáveis:** editar um registro guarda quando, quem, quais campos mudaram e o valor anterior. A ficha mostra "Corrigido N vez(es)", com os detalhes.

**Etapa 3 — campo**
- **Agenda:**
  - tipos Emergência, Procedimento e Exame;
  - repetir o agendamento (toda semana, a cada 15 dias, todo mês, a cada 3 ou 6 meses, todo ano), até 24 vezes;
  - Reagendar guarda a data antiga e o motivo;
  - Cancelar pede o motivo.
- **Propriedade → Agendar visita:** escolhe os animais e cria um agendamento para cada um, no mesmo dia e horário.
- **Estoque do veículo:**
  - levar para o veículo e devolver à base, sem mudar o total;
  - o que é usado no atendimento sai primeiro do veículo, e cada movimentação registra a origem.

**Etapa 5 — assistente**
- **Ditar o atendimento inteiro:**
  - a pessoa fala ou digita, e "Organizar nos campos" separa queixa, temperatura, FC, FR, TPC, peso, escore, mucosas, hidratação, auscultação, achados, diagnóstico (marca "Suspeita" quando se diz "suspeita"), tratamento, orientações e retorno;
  - mostra o resultado em SOAP para revisão, com caixas de marcar;
  - lista o que **não** foi falado;
  - só preenche o que foi aprovado e não salva nada sozinho.
  - Funciona por regras, sem IA, e também offline.
- **Resumo do histórico:**
  - junta só o que está registrado: últimos atendimentos, medicação em curso, exames pendentes, sanidade e gestação;
  - pode ser copiado ou enviado ao proprietário pelo WhatsApp.

## 4. Testes
- **t45** (novo), 33 verificações no celular (390 px) e 32 no computador (1366 px), todas aprovadas. Cobre:
  - navegação e lista de atendimentos;
  - painel e indicadores;
  - exames, medicação e modelos;
  - ditado → revisão → aplicação, e que nada é salvo antes do Salvar;
  - correção auditada, resumo do histórico e transferência;
  - repetição, reagendamento e cancelamento;
  - visita à propriedade e estoque do veículo;
  - ausência de rolagem lateral.
- **Regressão:** suítes anteriores (t4–t44, tp1, tp2, tf2, tmob) e, no simulador do Firebase, t17 (sincronização), t40 (offline) e t42 (fotos) — todas aprovadas.
- Problemas achados e corrigidos durante os testes:
  - o aviso "sem rede" cobria o botão + no celular (agora o + fica por cima);
  - o botão "Organizar" se confundia com "Salvar";
  - os botões de reagendar eram apagados pelo botão de WhatsApp;
  - os modelos novos tinham empurrado os antigos (agora vão para o fim da lista).

## 5. O que depende de serviço externo, credencial ou infraestrutura

| Recurso | O que é preciso |
|---|---|
| IA de verdade na voz (transcrição de alta qualidade e estruturação por modelo de linguagem) | Chave de uma API de IA, que é paga (Anthropic, OpenAI ou similar), e um servidor para guardá-la com segurança. No Firebase, isso exige Cloud Functions, que só existem no plano pago Blaze. A chave nunca pode ficar no app. |
| Pagamentos brasileiros (Pix com confirmação automática, boleto, cartão) | Conta num provedor (Mercado Pago, Asaas, Efí etc.) e um servidor para receber os avisos de pagamento (também Cloud Functions / plano Blaze). Hoje o app já gera a cobrança com a chave Pix e o link do WhatsApp. |
| Assinatura com validade jurídica | Certificado ICP-Brasil e um provedor de assinatura (pago). Hoje existe a assinatura desenhada na tela. |
| Imagens DICOM (raio-X, ultrassom) | Visualizador DICOM (biblioteca gratuita, por exemplo Cornerstone) e armazenamento maior. O Firebase Storage gratuito tem limite. Hoje radiografias entram como foto ou PDF. |
| Portal do proprietário com login | Gratuito, mas exige novas regras de acesso no banco e testes de segurança próprios. Hoje existe o link de leitura para o cliente. |
| Vídeos das telas | O pedido mencionava vídeos, mas eles ainda não foram enviados. A análise foi feita direto no código e com capturas de tela automáticas. |

## 6. Rodada seguinte (autorizada para publicar)
**Enviar ao proprietário** (na ficha, botão "Enviar ao proprietário"):
- **Pelo WhatsApp:**
  - envia ao número do dono um link que abre direto no celular, sem login nem aplicativo;
  - a página mostra consultas, vacinas, exames, medicação, documentos e próximos cuidados, com um botão "Salvar em PDF / imprimir";
  - o link se atualiza sozinho sempre que a ficha é salva e vale 90 dias, renovados a cada atualização.
- **PDF:** o relatório completo em PDF para baixar e, no celular, "Enviar o PDF", que abre a lista de compartilhamento (WhatsApp etc.).
- **Pela conta VetCamp do dono:**
  - mesma conta, perfil Proprietário, sem site nem senha à parte;
  - os animais compartilhados aparecem em "Compartilhados pelo veterinário", só para leitura, e se atualizam sozinhos;
  - o veterinário pode tirar o acesso a qualquer momento.
- **Segurança (regras do banco):**
  - o dono só lê um resumo, nunca a ficha original;
  - o e-mail precisa estar confirmado;
  - ninguém lista o que é dos outros, e o intruso não lê nem cria nada;
  - o dono não consegue alterar o que o veterinário escreveu.
- **Teste:** t46, 19 verificações no simulador do Firebase, no celular e no computador.

**Gestão:**
- **Reprodução:**
  - eventos Exame ginecológico, Ovulação detectada, Lavado / coleta de embrião, Inovulação na receptora e Acompanhamento de gestação;
  - horário, tônus uterino, cérvix, líquido intrauterino e receptora / doadora;
  - "Próximo controle", que entra na agenda;
  - resumo da égua (prenhe há X dias, parto previsto, última cobertura ou inseminação);
  - tabela de acompanhamento folicular dos últimos 45 dias, com o maior folículo e o crescimento em mm por dia.
- **Financeiro:** aviso de lançamento duplicado (mesma descrição, data e valor). Só salva com um segundo toque.
- **Teste:** t47, 8 verificações, no celular e no computador.

## 7. Pendentes gratuitos concluídos
- **Perfis da equipe:**
  - novos nomes na tela: Administrador · Dono, Veterinário(a), Assistente · Estagiário(a) e Funcionário · Financeiro;
  - as permissões e os identificadores internos não mudaram.
- **Estoque:**
  - novo relatório "Movimentações", com mês, produto e tipo (Entrada, Uso / baixa, Saída manual, Transferência);
  - totais de entradas e saídas, custo das saídas, quem fez e motivo;
  - planilha .csv.
- **Visualizador DICOM (raio-X e ultrassom), em Ferramentas e na aba Exames:**
  - abre o arquivo .dcm direto no aparelho, sem servidor;
  - mostra paciente, data, modalidade, região e descrição;
  - tem brilho, contraste, zoom e inverter;
  - baixa a imagem em PNG e, com a conta conectada, salva nas fotos do animal (seção Exames).
  - Abre arquivos sem compressão (8 e 16 bits, MONOCHROME1/2 e RGB) e JPEG comum.
  - Arquivos em JPEG 2000, JPEG-LS ou JPEG sem perda mostram só os dados do exame, com aviso.
- **Teste:** t48, 12 verificações no celular e no computador, todas aprovadas. Regressão aprovada.
