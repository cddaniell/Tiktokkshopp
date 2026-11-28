# VetCamp · Reestruturação mobile, offline e prontuário (novembro de 2026)

## 1. O que foi analisado (auditoria)

| Item | Situação encontrada |
|---|---|
| Frontend | Um único arquivo `vetcamp.html` (HTML + CSS + JavaScript puro, sem framework). O mesmo arquivo roda como artifact do Claude e, pelo `scripts/build_app.py`, como site em vetcamp.web.app. |
| Backend / banco | Firebase: Firestore (dados), Authentication (e-mail/senha e Google), Hosting (site), Cloud Messaging (alertas). Um robô no GitHub Actions manda as notificações. |
| Como os dados ficam | Cada animal é um documento em `data/users/<conta>/samvet/pacientes/<id>` (ou `clinicas/<id>/app/samvet/...` na equipe), com as listas de consultas, vacinas, medicações, exames, financeiro etc. dentro. Fotos ficam em subcoleções `fotos` e `fotosHd`. Estoque, clientes, orçamentos, despesas e configurações em coleções próprias. |
| Autenticação e acesso | Regras do Firestore separam cada conta e cada clínica (papéis dono, veterinário, estagiário, financeiro). Testadas em suítes próprias (contas diferentes não se leem). |
| Integrações | WhatsApp (links), Pix (copia e cola), Google Maps/Waze, PDF (jsPDF), notificações push, e-mail de boas-vindas (desligado até haver as chaves). |
| PWA e offline (antes) | Já havia manifest, service worker (só em https), cópia dos dados no aparelho (localStorage) e fila própria de envio. **Problemas achados:** (1) ao reabrir sem internet, a cópia antiga do banco podia substituir registros ainda não enviados; (2) fotos sem internet travavam esperando o servidor; (3) dois aparelhos editando o mesmo animal: a última gravação apagava a outra; (4) nenhum indicador fixo de sincronização. |
| Responsividade | No celular o menu de cima ficava cortado e as abas da ficha ficavam espremidas numa linha. |
| Backup | Exportação completa em JSON (Conta › Fazer backup) e importação; aviso na capa quando passa de 14 dias sem backup. |
| Funções desenhadas sem funcionar | Nenhuma encontrada; os botões existentes têm teste automatizado. |

**Banco de dados:** nenhuma migração foi necessária. Todos os campos novos são opcionais e acrescentados ao mesmo documento (registros antigos continuam abrindo iguais). Antes de qualquer teste com dados reais, faça um backup em Conta › Fazer backup.

## 2. O que foi implementado

### Fase 2 · Experiência no celular
- **Barra inferior fixa**: Início, Cavalos, **+** (central), Agenda e Mais. Respeita a área segura do iPhone, some quando uma janela está aberta, marca a seção atual e mostra quantas pendências a Agenda tem.
- **Mais**: todas as outras seções agrupadas (Atendimento, Financeiro, Estoque e ferramentas, Sua conta) com ícones.
- **+**: dentro da ficha abre o menu daquele animal; fora dela abre "Adicionar" (novo animal, atendimento, vacina, medicação, foto, pesagem, agendamento, atendimento em lote).
- **Meus cavalos** (abre por padrão no celular): cartões com foto, nome, raça, sexo, idade, propriedade, situação e alertas; busca; filtros por propriedade, situação e raça; ordenar por nome, atualização ou alertas; **favoritos** (ficam no topo).
- **Ficha**: foto grande, dados principais (peso mais recente com data, proprietário, propriedade, identificação) e seções em grade (Resumo, Histórico, Consultas, Medicação, Vacinas e vermífugos, Exames, Fotos, Agenda) + "Mais seções".
- O menu lateral do computador continua igual.

### Fase 3 · Modo offline
- App instalável e **abre sem internet** (service worker também em localhost para testes).
- Banco do Firebase com cópia persistente no aparelho (IndexedDB) + fila própria do app (localStorage).
- **Toda gravação de ficha passa pela fila do aparelho**: antes de enviar, o app lê a versão do servidor e **junta os registros feitos em outro aparelho** (nada se perde); a junção fica no `historico` do animal.
- Registros pendentes **têm prioridade** sobre a cópia antiga do banco ao reabrir o app.
- Fotos sem internet ficam no aparelho e sobem sozinhas.
- **Indicador no topo**: Sincronizado, Offline · N a enviar, Sincronizando…, Erro ao sincronizar (toque para tentar de novo).
- Aviso de sem rede menor, acima da barra inferior, com "Entendi".

### Fase 4 · Prontuário
- **Evolução clínica** no resumo: peso, temperatura, FC e FR com gráfico, faixa de referência da espécie e tabela com data, valor e variação.
- **Medicação**: nome comercial, princípio ativo, concentração, fabricante, dose, via, frequência, **duração (calcula o término)**, responsável e observações. "Repetir" abre o formulário para conferir antes de salvar.
- **14 modelos de atendimento** (Cólica, Claudicação, Ferida, Vacinação, Vermifugação, Pré-compra, Odontologia, Casqueamento, Reprodução, Gestação, Parto, Emergência, Retorno, Diarreia) + os salvos pelo usuário. Servem só como ponto de partida.

### Fase 5 · Internação e ferramentas
- Ao internar: grava **data de entrada, motivo** (último diagnóstico) e **responsável**; o quadro mostra o **dia de internação**. Doses administradas continuam registradas com data, hora e responsável, separadas da prescrição.
- **Calculadora de dose**: sem valores pré-preenchidos; unidades de dose (mg/kg, mcg/kg, UI/kg, mL/kg) e de concentração (mg/mL, mcg/mL, UI/mL, %); conversão automática; **fórmula visível**; recusa combinações inválidas; alerta de volume alto; aviso de conferência da bula.
- **Fluidoterapia**: validação (peso obrigatório, desidratação 0–15%) e fórmulas visíveis.

### Fase 6 · Gestão
- **Propriedade**: filtrando por haras aparecem os animais, os proprietários, o **histórico da propriedade** (todos os animais juntos) e o **atendimento em lote já filtrado**.
- **Cobrança**: "criada · não enviada" → "enviada (data) · aguardando pagamento" ao mandar pelo WhatsApp → "pagamento confirmado" só ao tocar em **Receber**.

## 3. Arquivos modificados
- `vetcamp.html` (app), `app/src/shim.js` (site: service worker e cópia persistente), `app/public/index.html` e `sw.js` (gerados), `app/LEIA-ME.md`, este relatório.

## 4. Funcionalidades preservadas
Todas: prontuário completo, vacinas/vermífugos, medicação com aplicações, exames, agenda, internação, financeiro, caixa, orçamentos, preços, estoque, relatórios, lote, calculadoras, documentos e PDFs, fotos, equipe/clínica, modo proprietário, notificações, backup, menu lateral do computador.

## 5. Testes executados
- 25 suítes antigas (cadastro, consulta, vacinas, medicação, internação, financeiro, PDFs, segurança/XSS, equipe, proprietário, fotos, notificações, regras do banco) + robô de notificações.
- Novas: navegação do celular (`tf2`, 390 e 768 px), ficha rápida (`tp1`), campo/aconchego (`tp2`), fases 4–6 com cálculos (`t41`, 390 e 1366 px) e **offline real no simulador do Firebase** (`t40`).

## 6. Resultado dos testes offline (`t40`, simulador do Firebase)
| Teste | Resultado |
|---|---|
| 1. Sincronizar, desligar a internet, abrir o cavalo e o histórico | ✔ |
| 2. Sem internet, criar consulta, salvar, fechar e abrir de novo | ✔ (app abre sem internet e a consulta continua lá) |
| 3. Sem internet, adicionar foto | ✔ (fica no aparelho e conta como pendente) |
| 4. Internet volta: sincronização automática, sem duplicidade | ✔ (consulta, vacina e foto chegam; 2 consultas, não 3) |
| 5. Fechar logo depois de salvar | ✔ |
| 6. Falha de internet durante o envio | ✔ (continua pendente e envia depois) |
| Dois aparelhos editando o mesmo animal | ✔ (os dois registros preservados + histórico da junção) |

## 7. Problemas encontrados e corrigidos
- Registros offline podiam ser substituídos pela cópia antiga do banco ao reabrir o app (corrigido).
- Gravação do mesmo animal em dois aparelhos apagava a do outro (corrigido com junção).
- Foto sem internet travava (corrigido).
- Aviso de sem rede cobria a barra inferior (corrigido).

## 8. O que depende de integração ou decisão
- Assinatura digital com validade jurídica (ICP-Brasil) exige um provedor pago; hoje há assinatura desenhada no documento.
- Exclusões feitas offline num aparelho enquanto outro adicionou registros: a junção preserva os registros (prefere não perder dados a apagar).
- Contas a pagar, lucro por atendimento e faturamento por propriedade em relatório próprio ficam para a próxima etapa (hoje: despesas do mês, resultado do mês e saldo por tutor).
- O formato das datas nos campos de calendário segue o idioma do celular (no Brasil aparece DD/MM/AAAA); tudo o que o app escreve já sai em DD/MM/AAAA, 24 h e R$.

## 9. Como testar e instalar no celular
1. Abra **vetcamp.web.app** no celular (Chrome no Android, Safari no iPhone) e entre na sua conta.
2. **Android**: menu ⋮ › Instalar app. **iPhone**: Compartilhar › Adicionar à Tela de Início.
3. Abra pelo ícone, toque em **Cavalos**, abra um animal e use o **+** da barra.
4. Teste o offline: ative o modo avião, abra um animal, registre uma consulta, feche e abra o app; o topo mostra "Offline · 1 a enviar". Desative o modo avião: em segundos aparece "Sincronizado".
