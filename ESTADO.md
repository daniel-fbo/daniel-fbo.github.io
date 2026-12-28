# Estado

**Fase atual:** 4 (sintetizador) e 5 (README animado), prontas localmente e sem push. Fases 1, 2 e 3 publicadas em 28/12/2026.

**No ar:** https://daniel-fbo.github.io (deploy pelo GitHub Actions a cada push na `main`), README do perfil e READMEs dos fixados.

**Próximo passo:** com o OK do Daniel, push do site e, depois dele, do perfil (cópia com commit local em `.tmp/daniel-fbo`). Rodar uma vez o workflow "Atualizar README" do perfil e conferir. Falta ele dizer se gostou da música e se quer a fruta mais parecida com um caqui.

## Decisões do Daniel

- Fase 2: direção "Horizonte" com cabeçalho compacto, fontes proporcionais e texto centralizado nos balões. Detalhes na skill `identidade`.
- O e-mail pode ser público.
- O site inclui currículo, experiências e prêmios. A fonte é `curriculo.local.pdf` (cópia local, fora do Git).
- Tabela de repositórios aprovada em 28/12/2026. Já aplicado: `estudos` privado, `github-readme-stats` e `personal-portfolio` arquivados, descrições e tópicos.
- `estudos-app` fica público, mas fora do site e dos fixados.
- Fixados: `conversor_epub`, Mini-C, Structura, Nightfall Looter, Credifab.
- Coletivos: a seção aparece sozinha no site e no README quando entrar o primeiro projeto `coletivo`.
- Mini CAS, SRS API, Algebra Visualizer, Organum, Papytron e Khalix entram no site mesmo sem código. Devem aparecer marcados como "planejado", sem parecer prontos. O campo é `planejado: true`.
- O currículo em PDF pode ser publicado com o telefone (`public/curriculo.pdf`). A autorização vale para o PDF; o telefone não vai no texto do site.
- "Manganizer" é o repositório `conversor_epub`, público desde 28/12/2026. O histórico foi conferido: sem segredos nem imagens de mangá.

## Decisões técnicas

- Dois modos com o mesmo conteúdo (`src/components/Conteudo.astro`): completo em `/` e só texto em `/simples/`, com endereço canônico no completo.
- `ClientRouter` do Astro no modo completo: a cena e o dial persistem entre as páginas. Isso prepara o canvas da Fase 3 e o som da Fase 4, que não pode cortar.
- Durante a transição, o Chromium entrega os toques ao `<html>`; por isso o dial detecta o arrasto pela posição.
- Three.js 0.188.0, em arquivo separado (140 KB), baixado depois do conteúdo. A cena não entra com movimento reduzido, economia de dados, sem WebGL 2 ou com placa emulada; aí fica o SVG.
- A cena se encerra sozinha se o aparelho não mantiver o ritmo. Nos testes, `cena = sempre` no `localStorage` aceita placa emulada.
- Medido em Intel Iris Xe: 60 quadros por segundo em 1440x900, em 1920x1080 com densidade 2 e no tamanho de celular.
- Defeitos de shader podem aparecer só em placa real, e não no emulador (foi o caso da moldura em volta da fruta). Conferir as capturas com `--enable-gpu --use-angle=gl-egl`.
- README do perfil: o workflow fica no repositório `daniel-fbo` e busca os dados do site toda segunda-feira. Assim basta o token temporário dele, sem token entre repositórios.
- O `radio.wasm` compilado fica no Git, com a impressão digital das fontes ao lado: o deploy não precisa do Emscripten, e o teste acusa se ele ficar desatualizado. Depois de mexer em `dsp/`, rode `npm run som`.
- Um botão só, com ícone, a pedido do Daniel: tocar liga o som e a cena; pausar para os dois. Volume e teclado aparecem com o som ligado. A pausa não é lembrada entre visitas.
- O som nunca liga sozinho, nem em visitas seguintes; só o volume é lembrado (`localStorage`, `volume`). No modo simples não há som.
- A música é uma só e não para; cada estação troca os instrumentos (`ARRANJO`, em `dsp/musica.hpp`).
- Capturas de tela com várias abas em paralelo travam o Chromium: uma por vez.
- Astro 7.5.3 e Node 22.24.0, instalado pelo nvm.
- TypeScript fixado em 6.0.3: `@astrojs/check` ainda não aceita o 7.
- Testes com `node:test`, sem dependência extra.
- `cmake` não está instalado. O sintetizador pode ser compilado com um script.
- `emcc` fica em `/usr/lib/emscripten/emcc`; terminais novos já o encontram.
- `npm audit` ainda mostra 5 avisos, todos da cadeia `svgo`, que o Astro usa no build. Afetam o processamento de SVG malicioso, e aqui só entram SVGs próprios. Conferir de novo quando o Astro atualizar.

## Pendências da Fase 1

- Daniel: fixar os 5 repositórios, pôr o site no perfil. O secret `GH_TOKEN` já não existe no repositório `daniel-fbo`; confirmar se o token foi revogado.
- Apagar `github-readme-stats` e `personal-portfolio`: autorizado, mas falta o escopo `delete_repo` no `gh`. Não havia cópias no computador.
- Os textos "O que aprendi" foram escritos a partir dos commits, a pedido do Daniel.
