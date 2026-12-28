# Como o site funciona

Guia para entender o projeto e conseguir explicá-lo. Leia com o código aberto ao lado: cada seção diz qual arquivo olhar.

## 1. Visão geral

O site tem três camadas. Cada uma funciona sem a seguinte.

| Camada   | O que faz                  | Onde fica                     | Quando é baixada                            |
| -------- | -------------------------- | ----------------------------- | ------------------------------------------- |
| Conteúdo | Texto, links e dial        | `src/pages`, `src/components` | Sempre                                      |
| Cena     | Mar, cidade e bolhas em 3D | `src/cena` (Three.js e GLSL)  | Depois do conteúdo, se o aparelho der conta |
| Som      | Música, chiado e teclado   | `dsp` (C++) e `src/som`       | Só depois do clique no botão de tocar       |

Essa ideia se chama **melhoria progressiva**: a página já serve com HTML puro, e o resto é acréscimo.

O **Astro** roda no build, não no servidor. Ele lê `dados/projetos.json`, gera um HTML pronto por página, e o GitHub Pages só entrega arquivos.

## 2. O dial

Arquivos: `src/dial.ts` e `src/horizonte.css`.

A posição do ponteiro é uma variável de CSS, `--p`, que vai de 0 a 1. O ponteiro, a fruta e o reflexo usam `--p` para se posicionar, então mudar um número move tudo junto. As cores também são variáveis: o atributo `data-estacao` do `<html>` escolhe a paleta, e o CSS anima a troca.

Ao trocar de página, o `ClientRouter` do Astro busca a nova página e substitui só o que mudou. Os elementos marcados com `transition:persist` (dial e cena) continuam vivos. Por isso a música não para na navegação.

## 3. A cena

Arquivos: `src/cena/cena.ts` e `src/cena/shaders.ts`.

Um **shader** é um programa que roda na placa de vídeo, uma vez para cada pixel, todos em paralelo. Ele recebe a posição do pixel e devolve uma cor.

- O céu e o mar são um único retângulo do tamanho da tela. O shader decide: acima do horizonte, faixas de céu; abaixo, ondas.
- As ondas são ruído (números aleatórios suavizados) deslocado pelo tempo.
- Os prédios são caixas 3D de verdade. São desenhados por **instanciamento**: um modelo só, repetido com tamanhos e posições diferentes numa única chamada.
- O CSS manda. A cena lê dele as cores, a linha do horizonte e a posição da fruta.

## 4. O som, passo a passo

Som digital é uma lista de números. A placa de som pede cerca de 48 mil por segundo, e cada um diz onde o alto-falante deve estar naquele instante. O sintetizador calcula esses números na hora: não existe nenhum arquivo de música no site.

### 4.1 Osciladores: a matéria-prima

Arquivo: `dsp/pecas.hpp`, `Oscilador`.

Um oscilador repete uma forma de onda. A `fase` vai de 0 a 1 e recomeça. A cada amostra ela anda `frequência / taxa de amostragem`.

O formato define o timbre. O seno é puro. A serra e o pulso têm muitos **harmônicos**, que são múltiplos da frequência principal, e por isso soam mais ricos.

**O problema do aliasing.** Só dá para representar frequências até metade da taxa de amostragem (24 mil hertz). O salto da serra tem harmônicos sem fim, e os que passam do limite voltam como notas falsas. É o mesmo efeito da roda de carro que parece girar para trás no vídeo. O **PolyBLEP** arredonda o salto nas amostras vizinhas. Nos nossos testes, a nota falsa medida caiu 29 dB.

### 4.2 Envelope: o volume ao longo da nota

`Envelope`, no mesmo arquivo. ADSR é a sigla de quatro etapas:

1. **Ataque:** o tempo até o volume máximo. Curto no piano, longo nas cordas.
2. **Queda:** a descida até o nível seguinte.
3. **Sustentação:** o nível enquanto a nota dura.
4. **Soltura:** o tempo até sumir depois de soltar.

As quedas são exponenciais, porque é assim que objetos reais param de vibrar.

### 4.3 Filtro: esculpir o timbre

`Filtro` deixa passar uma parte das frequências. O baixo é uma serra com filtro passa-baixa: ele abre no ataque e fecha em seguida, e daí vem o "uau" curto de cada nota.

### 4.4 Os instrumentos

Arquivo: `dsp/vozes.hpp`.

- **Piano elétrico e sinos (síntese FM).** Um seno altera a fase de outro muito depressa, e isso cria harmônicos novos. Quanto mais forte a alteração, mais brilhante o som. Como ela diminui rápido, a nota nasce brilhante e termina suave. É o princípio dos teclados digitais dos anos 80.
- **Guitarra (Karplus-Strong).** Um sopro de ruído entra numa memória do tamanho de um período da nota e fica dando voltas. A cada volta, uma média tira um pouco dos agudos. O ruído vira uma corda dedilhada.
- **Cordas e metais.** Duas serras levemente desafinadas, que soam como um grupo.
- **Solo.** Um pulso com vibrato, que só começa depois de a nota firmar.
- **Bateria.** O bumbo é um seno que cai de tom depressa. A caixa é ruído mais dois tons. O chimbal é só a parte aguda do ruído.

### 4.5 Efeitos

- **Chorus:** soma uma cópia atrasada em poucos milissegundos, com atraso variável. Uma voz parece várias.
- **Eco:** repete o som, alternando entre esquerda e direita. O tempo acompanha o ritmo da música.
- **Reverberação:** quatro ecos curtos que se misturam e se realimentam, imitando uma sala.

### 4.6 A música

Arquivo: `dsp/musica.hpp`.

São 16 compassos a 104 batidas por minuto. Cada compasso tem 16 passos, e a cada passo o **sequenciador** (`avancarMusica`, em `dsp/radio.hpp`) pergunta quem deve tocar. A harmonia usa acordes com sétima e nona, típicos do city pop. Os passos ímpares atrasam um pouco: é o balanço.

A música nunca para. O que muda entre estações é o volume de cada instrumento, na tabela `ARRANJO`. Contato, por exemplo, não tem bateria.

### 4.7 A sintonia

O dial informa a distância até a estação mais próxima. Perto, a distância conta como zero e o som é limpo. Longe, três coisas acontecem juntas: a música baixa, os agudos dela somem e o chiado sobe.

Toda mudança passa por `Suave`, que leva o valor até o alvo aos poucos. Mudar de uma vez criaria um degrau na onda, e um degrau se ouve como estalo.

## 5. Do C++ até o alto-falante

```
dsp/*.cpp  --Emscripten-->  radio.wasm
                                |
página (iniciar.ts) --mensagens--> thread de áudio (processador.js) --> alto-falante
                                                 |
                                           analisador --> cena
```

- **WebAssembly** é um formato binário que o navegador executa quase na velocidade de um programa comum. O arquivo tem 31 KB.
- **AudioWorklet** é uma thread separada, só para áudio. Ela pede 128 amostras por vez, e cada bloco precisa ficar pronto em menos de 2,7 milésimos de segundo. Se atrasar, o som falha.
- **Por isso o C++ não aloca memória** enquanto toca. Pedir memória ao sistema demora um tempo imprevisível. Todas as vozes já existem desde o início, e uma nota nova ocupa a voz livre ou a mais baixa.
- **Mensagens.** A página não chama o motor direto. Ela manda recados como `["apertar", 72, 0.8]`. Memória compartilhada seria outra opção, mas exige cabeçalhos HTTP que o GitHub Pages não permite configurar.
- **O clique é obrigatório.** Os navegadores bloqueiam áudio que começa sozinho, e o site também não quer isso.

O **analisador** separa o som em graves, médios e agudos. Os graves abrem o halo da fruta e alargam o reflexo no mar. Os médios agitam a água dentro da fruta. Médios e agudos aumentam as bolhas.

## 6. O README do perfil

Arquivos: `scripts/gerar-readme.mjs` e `scripts/banner.mjs`.

O GitHub mostra o banner como imagem: sem JavaScript e sem arquivos externos. Por isso ele é um SVG animado só com CSS, com as fontes dentro do próprio arquivo.

Nada foi desenhado à mão para ele. O script lê as paletas do CSS, a cidade e o emblema de `src/`, as estações do dial e a melodia de `dsp/musica.hpp`. As teclas acendem nas notas da música do site.

São dois arquivos, e o `<picture>` escolhe pelo tema de quem visita. No tema escuro só entram as horas escuras do dia.

O repositório `daniel-fbo/daniel-fbo` tem um workflow que roda toda segunda-feira: baixa este repositório, que é público, gera tudo de novo e faz um commit se algo mudou. Ele só pode escrever no próprio repositório, então não precisa de nenhuma senha extra.

## 7. Como sabemos que funciona

- `dsp/testes.cpp` roda sem navegador. Ele confere a afinação, o aliasing, a estabilidade do filtro, o volume parecido entre estações e que a saída nunca passa de 1.
- `testes/som.test.mjs` compila e roda esses testes, e confere se o `.wasm` corresponde ao código atual.
- `scripts/testar-som.mjs` abre o site num navegador, clica no botão de tocar e mede o que chega à saída.

Para ouvir cada estação em arquivo:

```
g++ -std=c++20 -O2 -pthread dsp/testes.cpp -o .tmp/testes && .tmp/testes .tmp
```

Os arquivos `.wav` ficam em `.tmp/`.

## 8. Experimente

Depois de cada mudança em `dsp/`, rode `npm run som`.

1. Em `musica.hpp`, mude `ANDAMENTO` para 90. O que mais muda além da velocidade? Dica: procure o eco.
2. Em `vozes.hpp`, dobre o `indice` do `PIANO`, que é o segundo número. O som fica mais brilhante ou mais escuro? Por quê?
3. Em `musica.hpp`, zere a bateria de "Sobre" no `ARRANJO`.
4. Em `pecas.hpp`, faça `polyblep` devolver sempre 0, rode `npm run teste` e veja qual teste falha.

## 9. Perguntas que podem fazer

**Por que C++, se JavaScript também gera áudio?** O tempo por bloco é curto e fixo. O JavaScript pode parar a qualquer momento para limpar memória. O C++ sem alocação tem tempo previsível, e o mesmo código roda em testes fora do navegador.

**Por que não tocar um MP3?** Um arquivo não deixaria trocar os instrumentos ao girar o dial nem tocar junto no teclado. E o motor inteiro é menor que alguns segundos de MP3.

**O que acontece num aparelho fraco?** A cena reduz a resolução e, se não bastar, sai e deixa o desenho estático. O som só gasta processador quando está ligado.
