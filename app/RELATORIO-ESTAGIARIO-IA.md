# Estagiário IA · relatório

## Arquitetura
Áudio/texto no app → (voz transcrita no aparelho, ou áudio para o servidor) → função `vetcampIA` (Firebase, southamerica-east1)
→ OpenAI (transcrição e interpretação com JSON estrito) → validação no servidor → prévia e tarefas no app → formulários
reais do VetCamp → o veterinário salva. Arquivos: `functions/ia.js`, bloco "Estagiário IA" em `vetcamp.html`,
módulo "Estagiário IA" em `app/public/admin.js`, regras em `firestore.rules`.

## Dados no banco (novas coleções, só o servidor grava)
- `iaUso/<conta>_<mês>`: consumo e custo.
- `iaDia/<dia>`: totais por dia.
- `iaReq`: pedidos, guardados 2 dias, para reenviar sem cobrar de novo.
- `iaFalhas`: falhas, guardadas 90 dias.
- `admin/iaStatus`: situação da IA no servidor.

Coleções que a equipe altera:
- `iaCreditos/<conta>`: créditos extras, liberados pela equipe.
- `admin/ia`: configuração.

Rascunhos de conversa ficam no aparelho do veterinário (30 dias). Nenhum dado clínico existente foi alterado.

## Testes
| Teste | O que cobre | Resultado |
|---|---|---|
| Servidor (tia) | Validação; tentativa de injeção de comandos; unidades sem conversão; suspeita × confirmado; realizado × recomendado; tarefas; memória da conversa; reenvio sem cobrança duplicada; falhas sem cobrança; limites (80% e 100%); créditos extras; limite por minuto; isolamento entre contas; login, e-mail confirmado, conta suspensa e CORS; formato dos pedidos à OpenAI | 47 de 47 |
| App (t56), celular e computador | Balão (arrastar, esconder e voltar); áudio pelo servidor; voz do aparelho; áudio longo cortado no limite; áudio vazio; vários áudios num só atendimento; correção; perda de conexão e reenvio; homônimos e animal pelo proprietário; animal não cadastrado; prévia e edição; rascunho recuperado; aplicar e salvar na consulta real; quatro tarefas numa fala (consulta, vacina, cobrança, retorno); retornos da semana; lembrete; cancelar; créditos esgotados; regras do banco | 48 de 48 nos dois tamanhos |
| Painel (t57) | Configurar; financeiro libera créditos; suporte sem acesso; status do servidor protegido; auditoria | 15 de 15 |
| Regressões | Centro de comando (t55); XSS (t52); ataques (t51) | 92 de 92 em t55; nenhum código injetado executado; 27 de 27 ataques bloqueados |

**Limite do que foi testado:** a chamada real à OpenAI não foi testada, porque não há chave neste ambiente. O formato exato dos pedidos foi verificado com um servidor falso.

## Pendências e dependências externas
- Chave `OPENAI_API_KEY` e plano Blaze. Até lá, o balão mostra que a IA ainda não está disponível e o leitor simples do app continua funcionando.
- Compra de créditos pelo app depende do Asaas. Hoje os créditos extras são liberados pela equipe no painel.
