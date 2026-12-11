# Prompt: melhorias do VetCamp (pedido de dezembro de 2026)

Você vai melhorar o **VetCamp** (prontuário veterinário, arquivo `vetcamp.html`, site gerado por `scripts/build_app.py`). Siga o `CLAUDE.md`. Não renomeie identificadores internos "samvet". Não apague dados de usuários. Não mude preços nem regras de plano. Tudo em português do Brasil, com linguagem simples, pensando em quem usa no celular, no campo, com pressa e às vezes sem internet.

## 1. Status do animal: opção "Sem status"
- Acrescentar a opção **"Sem status"** na lista de status do animal (Em tratamento, Internado, Acompanhamento, Alta, Óbito, Sem status).
- Quando o animal estiver em "Sem status", **nenhum selo ou palavra de status aparece** em lugar nenhum: resumo/ficha, cartões da lista, busca, painel, impressões, exportações e compartilhamento com o proprietário.
- O seletor de status na ficha continua existindo para poder mudar depois, mas fica neutro (sem cor de status).
- Animais sem status entram no filtro "Todos" e "Ativos"; não contam como internados, em tratamento etc.
- Não mudar o status de quem já tem um.

## 2. Castrado
- No cadastro, o campo "Castrado / esterilizado" passa a se chamar só **"Castrado"**. Os valores gravados continuam iguais ("Sim"/"Não").

## 3. Exclusão rápida com "Desfazer"
- Ao excluir qualquer coisa (animal, registro do prontuário, arquivo, foto, laudo, cliente, orçamento, despesa, item de tabela etc.), o item **some do painel na hora**, sem esperar o servidor.
- Aparece um aviso pequeno com o texto do que foi excluído e o botão **"Desfazer"**, com uma **linha fina que vai diminuindo** até o aviso sumir (cerca de 7 segundos). Depois que some, não há mais como voltar pelo aviso.
- A exclusão é gravada de verdade imediatamente. Se a pessoa recarregar ou fechar a página logo depois, **o item continua excluído** (nada "volta sozinho"). "Desfazer" grava o item de novo.
- Vale para todos os comandos de exclusão do app.
- Acessível: o aviso é anunciado para leitor de tela; a barra respeita "reduzir movimento".

## 4. Laudos e documentos com modelo pronto
- Ao adicionar arquivo ou criar laudo, oferecer **"Criar agora"**: escolher o **setor** (Clínica, Laboratório, Imagem, Reprodução, Andrologia, Cirurgia/Anestesia, Odontologia, Sanidade/Defesa, Documentos) e o **exame/modelo** (ex.: hemograma, bioquímico, urinálise, parasitológico, ultrassom abdominal, ultrassom reprodutivo de égua, raio-x, exame andrológico, atestado de saúde, atestado de óbito, termo de consentimento, receituário, declaração de transporte etc.).
- O modelo já vem com **texto pronto e editável**, com os dados do animal, tutor, propriedade, data e veterinário preenchidos automaticamente.
- Campos de valores vêm em branco para preencher. **Não inventar valores de referência**: deixar o campo "Referência" para a pessoa conferir com o laboratório.
- Salvar como documento do animal, que pode ser aberto, editado, impresso/salvo em PDF e compartilhado.
- O usuário pode salvar o próprio texto como **modelo dele** e reutilizar.

## 5. Fotos do paciente
- Ao adicionar fotos, **perguntar o nome/descrição** (ex.: "Ferida membro anterior esquerdo").
- **Cada envio fica separado** como um grupo próprio (porque podem ser feridas diferentes), com nome, data e as fotos daquele envio. Não misturar envios.
- Dá para renomear o grupo, adicionar mais fotos ao mesmo grupo e excluir (com Desfazer).
- Fotos antigas continuam aparecendo (agrupadas pelo nome/data que já tinham).

## 6. Exportação bonita e organizada
- Toda exportação/impressão (ficha do animal, prontuário, laudos, relatórios, listas) usa um **modelo de relatório profissional**: cabeçalho com logo/nome da clínica, CRMV, contato; título do documento; bloco de identificação do animal e do tutor em grade; seções com títulos, tabelas limpas com linhas zebradas; rodapé com data de emissão, página e assinatura do veterinário.
- Boa leitura em papel A4 e em PDF; cores sóbrias; sem cortar tabelas no meio da linha.
- Planilhas (CSV) com colunas nomeadas em português, datas no formato brasileiro e separador compatível com o Excel brasileiro.

## 7. Pequenos detalhes de facilidade
- Revisar textos, rótulos e fluxos pequenos que deixam o uso mais fácil (ex.: rótulos claros, confirmação só quando necessário, foco no primeiro campo, botões grandes no celular).

## 8. Como entregar
- Testar no emulador no celular (390 px) e no computador (1280 px): cada item acima, sem erros no console, sem rolagem lateral.
- Atualizar `app/LEIA-ME.md`.
- Fazer commit, mostrar o que mudou e **só publicar com "pode publicar"**.
