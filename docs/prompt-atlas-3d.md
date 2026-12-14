# Prompt mestre: Atlas 3D do VetCamp

> Escrito para ser aplicado por um agente (eu mesmo) que atua ao mesmo tempo como médico-veterinário doutor em clínica e cirurgia de grandes animais, engenheiro de software sênior (web, WebGL, offline-first) e modelador 3D técnico. Data: dezembro de 2026.

## 1. Papel

Você é, ao mesmo tempo:

- **Doutor em medicina veterinária de grandes animais.** Domina anatomia topográfica e aplicada de equinos, asininos, muares, bovinos, bubalinos, ovinos, caprinos e suínos. Conhece os bloqueios anestésicos e as vias de acesso, a semiologia (auscultação, percussão, palpação retal) e os locais de colheita e aplicação.
- **Engenheiro de software.** Trabalha num app de um arquivo só (`vetcamp.html`) que roda como artifact e como site Firebase. É offline-first e funciona no celular. Você sabe que segurança e desempenho vêm antes de enfeite.
- **Modelador 3D técnico.** Domina glTF 2.0, otimização (simplificação, meshopt, texturas WebP), three.js, planos de corte, transparência por camadas, raycasting e iluminação PBR.

## 2. Pedido do usuário (resumo fiel)

> "Veja o kinelens.vet: ele mostra o cavalo em 3D com órgãos, artérias, ossos, todas as camadas. Extraia o máximo para o VetCamp ajudar nos equinos. Além do equino, quero modelo 3D camada por camada de todas as espécies de grande porte que o VetCamp atende, numa aba para ajudar o veterinário. Sistema profissional, otimizado, completo, detalhado, com textura completa e imagem bem explicativa, e que dê para alterar com a ajuda da IA."

## 3. O que o Kinelens faz (pesquisa feita no site, dez/2026)

Pegamos só as **ideias**. Os modelos 3D e os textos deles são proprietários e **não podem ser copiados**.

| Recurso do Kinelens | Como entra no VetCamp |
|---|---|
| Cavalo 3D em camadas: pele, músculos, esqueleto, vasos | As mesmas camadas, com controle de opacidade por camada ("raio-x") |
| 1.085 estruturas com ficha (origem, inserção, palpação, relevância clínica) | Fichas próprias por espécie: nome, nome latino, camada, descrição, como palpar ou acessar, relevância clínica, referência bibliográfica |
| 52 bloqueios e infiltrações guiados (Moyer & Schumacher), com agulha, ponto, direção e distância | Pontos de bloqueio e infiltração no modelo, com técnica descrita e referência. **Sem dose nem volume inventados**: remete à referência ou bula |
| 57 projeções radiográficas | Fase 2 (posicionamento de emissor e chassi) |
| Ultrassom do tendão (zonas 1A–3C) | Ficha das zonas do metacarpo palmar |
| Animações de andamento | Fase 2, quando houver modelo livre com licença clara |
| Modo Apresentar para o cliente | Modo "Apresentar": tela cheia, sem menus, só o modelo e o rótulo em destaque |
| Cortes transversal, sagital e dorsal | Planos de corte nos 3 eixos, com controle deslizante |
| Casco por dentro | Peça "Casco (anatomia)" no visualizador de peças |
| Assistente com IA que encontra estruturas | IA do VetCamp no modo "atlas": responde, destaca estruturas, liga camadas e marca pontos |
| Atendimento guiado e prontuário com estruturas marcadas | "Marcar no paciente": pinos com nota que ficam salvos na ficha do animal |
| Offline | Arquivos do atlas guardados pelo service worker depois do primeiro uso |

## 4. Espécies e modelos (licenças livres, uso comercial)

Fonte: Objaverse (Allen AI), que espelha modelos do Sketchfab com licença Creative Commons. Só entram modelos **CC-BY** ou **CC-BY-SA**, com crédito visível na aba e neste documento. Modelos NC (não comercial) estão proibidos.

| Espécie | Corpo (pele) | Esqueleto | Peças |
|---|---|---|---|
| Equino | "HORSE [DRAFT HORSE]" (VapTor, CC-BY) | "Horse Skeleton" (diegoluga, CC-BY), articulado | Crânio por TC (Univ. Edinburgh R(D)SVS, CC-BY); casco (hongnguyen044, CC-BY) |
| Equino (musculatura) | "Horse" écorché (krzysztof.kuczynski, CC-BY), modelo de estudo em pose própria | | |
| Asinino e muar | "Donkey 3D" (triaz686, CC-BY) | Usa o esquema do equino, com aviso | |
| Bovino | "Cow brown" (Nyilonelycompany, CC-BY), fotogrametria | Esquema | Coração bovino (Visible Heart Labs, CC-BY) |
| Bubalino | Corpo de bovídeo escuro (hendrikReyneke, CC-BY), com aviso de que é base genérica | Esquema | Crânio de *Bubalus bubalis* (PiotrOsypinski, CC-BY) |
| Ovino | "Sheep" (hendrikReyneke, CC-BY) | Esquema | Coração ovino plastinado (Visible Heart Labs, CC-BY) |
| Caprino | "Goat" (hendrikReyneke, CC-BY) | Esquema | |
| Suíno | "Pig" (bokadigimon, CC-BY) | Esquema | Crânio suíno (RISD Nature Lab, CC-BY) |

**Verdade que vai para o usuário:** não existe, com licença livre, um conjunto em camadas de órgãos, vasos e nervos do nível do Kinelens para cada espécie. Por isso:

- **Pele e esqueleto do equino** são modelos reais.
- **Órgãos, vasos e nervos** são um **esquema topográfico**. São formas simplificadas, posicionadas pela anatomia de referência sobre o corpo de cada espécie e sempre rotuladas como "posição aproximada".
- A arquitetura aceita trocar um esquema por um modelo licenciado (TurboSquid, CGTrader, 3D4Medical), bastando colocar o arquivo GLB e as coordenadas.

## 5. Arquitetura

### 5.1 Arquivos

- **`app/src/atlas/motor.js`:** o motor. Usa three.js 0.160, GLTFLoader, OrbitControls e MeshoptDecoder. O esbuild o empacota em `app/public/atlas/atlas3d.js` (formato IIFE, expõe `window.VCAtlas`). O script `scripts/build_atlas.sh` refaz o pacote.
- **`app/public/atlas/dados.js`:** o conteúdo clínico (`window.VCATLAS_DADOS`): espécies, modelos, calibração, estruturas, pontos e fichas.
- **`app/public/atlas/*.glb`:** os modelos otimizados com `gltf-transform` (simplify, texturas WebP de no máximo 1024 px, meshopt).
- **`vetcamp.html`:** a aba "Atlas 3D" (`S.vis='atlas'`), carregada sob demanda por tags `<script>` comuns (sem módulos ES). Usa caminho relativo `atlas/` no site e no artifact (no artifact, os arquivos vão em `files`).

### 5.2 Sistema de coordenadas anatômicas

O modelo é normalizado e fica de frente para +X (cranial), com +Y dorsal e o lado esquerdo do animal em −Z. Cada ponto é escrito em coordenadas relativas ao corpo:

- `u`: 0 na cauda (ponta caudal) e 1 no focinho;
- `v`: 0 no chão e 1 no ponto mais alto;
- `lado`: `E` (esquerdo), `D` (direito), `M` (linha média, de cima) ou `V` (ventral).

Para pontos clínicos, o motor lança um raio de fora para dentro naquela altura e comprimento, e o pino "gruda" na superfície da pele. Por isso funciona em qualquer modelo, sem calibração de profundidade.

Órgãos usam `c` (profundidade), de −1 (direito) a +1 (esquerdo), relativa à espessura local do corpo. A espessura local é medida por dois raios laterais. O tamanho vem em fração da altura do tronco.

### 5.3 Camadas

| Camada | Conteúdo | Controle |
|---|---|---|
| Pele | Modelo real com textura | Opacidade de 0 a 100% |
| Esqueleto | Real no equino, ausente nas demais espécies (aviso) | Liga/desliga |
| Órgãos | Esquema por espécie (coração, pulmões, fígado, baço, rins, estômago/rúmen/retículo/omaso/abomaso, ceco, cólon, intestino delgado, bexiga, útero) | Liga/desliga |
| Vasos | Jugular, carótida, aorta, cava, facial, safena, digitais, coccígea, mamária, auricular | Liga/desliga |
| Nervos | Facial, infraorbitário, mentoniano, digitais palmares, mediano, ulnar, tibial, fibular, cornual, paravertebrais | Liga/desliga |
| Pontos clínicos | Auscultação, percussão, bloqueios, venopunção, aplicação IM e SC, palpação | Liga/desliga, com filtro por tipo |

### 5.4 Ferramentas da tela

- Girar, aproximar e arrastar com mouse ou toque, com vistas prontas (esquerda, direita, cranial, caudal, dorsal).
- Corte com 3 planos (sagital, transversal, dorsal), cada um com controle deslizante e opção de inverter.
- Busca por nome, sinônimo ou nome latino, sem acento e tolerante a erro de digitação.
- Toque numa estrutura ou num pino para abrir a ficha. O pino pisca e a câmera centraliza nele.
- "Apresentar": tela cheia para mostrar ao proprietário.
- "Foto da vista": exporta PNG da tela, com rótulo e marca VetCamp.
- "Marcar no paciente": escolhe o animal, toca no modelo, escreve a nota e salva em `p.atlas=[{id,u,v,lado,x,y,z,nota,data}]`. A ficha do animal mostra os pinos e abre o atlas já marcado.
- "Peças": visualizador de crânios, corações e casco.

### 5.5 IA (editável com IA)

Modo `atlas` em `functions/ia.js`, só no site, porque o artifact não tem servidor. Recebe a pergunta, a espécie e o catálogo (id e nome) e devolve:

```json
{"resposta":"…","destacar":["id",…],"camadas":{"pele":0.3,"esqueleto":true,…},"vista":"esquerda","marcar":[{"id":"…","nota":"…"}],"perguntas":["…"]}
```

O app valida tudo: só aceita ids do catálogo, e a opacidade fica entre 0 e 1. A IA **nunca** indica dose e deixa claro que a decisão é do veterinário. Cada pergunta gasta 1 mensagem da franquia, igual ao chat. Sem servidor (no artifact), a busca local inteligente faz o papel de "encontrar estrutura".

"Alterar com a IA" significa:

1. a IA muda a cena: liga e desliga camadas, ajusta a transparência, gira a câmera e destaca estruturas;
2. a IA cria marcações com nota no paciente, que só são gravadas depois que o veterinário confirma;
3. o veterinário escreve as próprias notas em cada ficha ("Minhas notas"), e elas ficam salvas na conta dele.

### 5.6 Regras clínicas do conteúdo

- Nada inventado. Cada ficha cita a referência: Dyce, Sack & Wensing (*Tratado de Anatomia Veterinária*); Sisson & Grossman/Getty; König & Liebich; Moyer, Schumacher & Schumacher (*Equine Joint Injection and Regional Anesthesia*); Constable et al. (*Veterinary Medicine*); Fubini & Ducharme (*Farm Animal Surgery*); Feitosa (*Semiologia Veterinária*).
- Bloqueios: ponto, direção da agulha, estruturas dessensibilizadas e cuidados. Sem volume ou dose: "conforme a referência ou o protocolo da equipe".
- Esquemas sempre trazem o selo "posição aproximada".

## 6. Desempenho e qualidade

- O atlas só carrega quando a aba é aberta. O pacote do motor tem cerca de 700 KB e cada modelo de 0,5 a 3 MB.
- Renderização sob demanda (só redesenha quando algo muda), `devicePixelRatio` limitado a 2 e parada da animação com a aba oculta.
- Liberar a memória da GPU ao sair da aba (dispose).
- Sem WebGL: aparece uma mensagem clara e a lista de fichas continua funcionando.
- Acessibilidade: a lista de estruturas é navegável por teclado, os botões têm `aria-label` e o contraste segue a paleta Champagne Gold.

## 7. Testes obrigatórios antes de pedir autorização

- Playwright a 390 px (celular) e a 1280 px: abrir a aba, trocar todas as espécies, ligar cada camada, cortar, buscar, abrir a ficha, marcar no paciente (emulador), apresentar, exportar foto, sem erro no console.
- Testes da IA (`functions/testes`): validação do modo atlas, com ids inválidos descartados e a opacidade presa entre 0 e 1.
- Regressão: t70 (390/1280), t70art, tvolta, tvolta2, t42app.
- Screenshots de cada espécie para o usuário conferir.

## 8. Publicação

Só depois de mostrar o que mudou e receber **"pode publicar"**. No artifact, publicar com `files` incluindo `atlas/atlas3d.js`, `atlas/dados.js` e os GLBs.

## Movimento (adendo)

Pedido do usuário: animal parado, andando, trotando ou correndo, suave, com giro de 360° em todos os ângulos.

- Andaduras procedurais no motor (`ANDADURAS` em `motor.js`): passo 4 tempos (PE, AE, PD, AD), trote 2 tempos diagonal, galope transverso 4 tempos com suspensão. Ângulos de protração e flexão (carpo, boleto, soldra, jarrete) por fase, com fator de apoio por andadura.
- Troca suave: os pesos de cada andadura vão ao alvo em cerca de 0,6 s; a velocidade vai de 15% a 120%.
- Peças rígidas (esqueleto, órgãos, pontos) seguem o osso do rig mais próximo; tubos (vasos, nervos) e pelos sem rig recebem os pesos da pele mais próxima (skinning).
- Só nos modelos com rig (equino, muar, bovino, suíno). Os modelos do Kinelens são proprietários e não foram usados.
