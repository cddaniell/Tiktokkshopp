# VetCamp — Relatório da Evolução Profissional

## 1. Auditoria (o que já existia)
Ficha do cavalo, consultas com 14 modelos, ditado por voz, vacinas, medicação, internação, exames, casco, fotos por registro, agenda com roteiro, caixa, cobranças, modo offline real com fila e mescla, link de leitura para o proprietário, PDF/impressão, clínica com papéis, notificações.

## 2. Implementado nesta fase
| Área | O que mudou |
|---|---|
| Menu + (celular) | Atendimento, Novo cavalo, Medicação, Vacina, **Vermifugação**, Exame, Procedimento, Foto, Peso, Agenda, **Recebimento**, **Despesa**, Lote |
| Anamnese | Início dos sintomas, história da doença atual, histórico médico, manejo/alimentação |
| Exame por sistemas | 12 sistemas com **Normal / Alterado**; sem marcar = **não avaliado** (nunca salvo como normal) |
| Diagnóstico | Tipo (Suspeita / Clínico / Confirmado), diferenciais, exames solicitados |
| Rascunho | Atendimento salvo sozinho enquanto digita; ao reabrir oferece **Continuar** ou **Descartar**; apagado ao salvar |
| Medicação | Prescritor, situação (Em uso / Encerrada / Suspensa), reação adversa; suspensa/encerrada sai de "em curso" |
| Vacina e vermífugo | Fabricante, princípio ativo, dose, via, local de aplicação, peso de referência, aplicador |
| Agenda | Novos estados **Em deslocamento** e **Em atendimento**; "Estou a caminho" e "Concluído" no roteiro mudam o estado |
| Painel (início) | Indicadores clicáveis: atendimentos hoje, retornos pendentes, vacinas/vermífugos em 15 dias, em tratamento, alertas, a receber, despesas do mês |

Arquivos: `vetcamp.html` (e o site gerado em `app/public/`).

## 3. Testes
- Novo teste t43 (celular 390 px e computador 1366 px): 15 verificações, todas OK.
- Regressão: suítes locais (t4–t24, t30, tp1, tp2, tf2, tmob) e suítes no simulador do Firebase (t16, t17, t40 offline, t41, t42 fotos) — ver resultado no chat.

## 4. Segunda rodada (itens gratuitos)
| Área | O que mudou |
|---|---|
| Agenda | Botões **Lista / Semana / Mês**. Semana com 7 dias (em colunas no computador); mês em grade com contador por dia; tocar no dia lista os itens; **+** em cada dia agenda já com a data; ‹ Hoje › para navegar; o modo escolhido fica lembrado |
| Medicação | **Dose não feita / cancelada** com motivo: não cobra, não baixa estoque, fica no histórico e a próxima dose recalcula a partir dali |
| Exames | **Comparar exames lado a lado**: escolhe 2 ou mais; linhas "Nome: valor" viram tabela com ↑ ↓; laudos em colunas |
| Propriedades | Aba **Propriedades** em Clientes: ficha do haras/fazenda (responsável, telefone, endereço, localização, inscrição, observações), animais, em aberto, última consulta, abrir no mapa, WhatsApp, histórico, lote. Renomear atualiza os animais. As propriedades digitadas nas fichas aparecem sozinhas |
| Relatórios | **Por propriedade** (faturado e recebido no mês), **Em aberto por cliente** e **Em aberto por propriedade** |

Teste t44: 24 verificações, celular e computador, todas OK.

## 5. Ainda pendente
- Portal do proprietário com login próprio (hoje: link de leitura). Dá para fazer de graça com o Firebase, mas exige regras novas de acesso no banco; fica para uma etapa própria.

## 6. Depende de serviço externo
- IA que transforma o áudio em ficha estruturada (precisa de chave de API paga).
- Assinatura digital com validade jurídica (ICP-Brasil, provedor pago).
