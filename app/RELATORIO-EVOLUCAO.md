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

## 4. Ainda pendente
- Agenda em visão semana/mês.
- Estados de dose "não administrada / cancelada" na prescrição.
- Comparação lado a lado de exames e biblioteca de documentos.
- Portal do proprietário com login próprio (hoje: link de leitura).
- Propriedade/haras como cadastro próprio; relatórios financeiros por propriedade e cliente.

## 5. Depende de serviço externo
- IA que transforma o áudio em ficha estruturada (precisa de chave de API paga).
- Assinatura digital com validade jurídica (ICP-Brasil, provedor pago).
