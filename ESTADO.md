# Estado

**Fase atual:** 3 (cena em tempo real), pronta localmente. A Fase 2 foi aprovada em 28/12/2026.

**Publicado em 28/12/2026:** site em https://daniel-fbo.github.io (deploy pelo GitHub Actions a cada push na `main`), README do perfil e READMEs dos fixados.

**Próximo passo:** o Daniel testa a cena e autoriza o push das Fases 2 e 3. Depois, Fase 4 (sintetizador em C++ e WebAssembly), effort high.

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
- A cena se encerra sozinha se o aparelho não mantiver o ritmo. Botão de pausa com a escolha guardada em `localStorage` (`cena`). O valor `sempre` força a cena e serve só aos testes.
- Medido em Intel Iris Xe: 60 quadros por segundo em 1440x900, em 1920x1080 com densidade 2 e no tamanho de celular.
- Defeitos de shader podem aparecer só em placa real, e não no emulador (foi o caso da moldura em volta da fruta). Conferir as capturas com `--enable-gpu --use-angle=gl-egl`.
- "Ligar som" só entra na Fase 4, quando funcionar.
- Capturas de tela com várias abas em paralelo travam o Chromium: uma por vez.
- Astro 7.5.3 e Node 22.24.0, instalado pelo nvm.
- TypeScript fixado em 6.0.3: `@astrojs/check` ainda não aceita o 7.
- Testes com `node:test`, sem dependência extra.
- `cmake` não está instalado. O sintetizador pode ser compilado com um script.
- `emcc` fica em `/usr/lib/emscripten/emcc`; terminais novos já o encontram.
- `npm audit` ainda mostra 5 avisos, todos da cadeia `svgo`, que o Astro usa no build. Afetam o processamento de SVG malicioso, e aqui só entram SVGs próprios. Conferir de novo quando o Astro atualizar.

## Pendências da Fase 1

- Daniel: fixar os 5 repositórios, pôr o site no perfil, apagar o secret `GH_TOKEN` do repositório `daniel-fbo` e revogar o token.
- Apagar `github-readme-stats` e `personal-portfolio`: autorizado, mas falta o escopo `delete_repo` no `gh`. Não havia cópias no computador.
- Os textos "O que aprendi" foram escritos a partir dos commits, a pedido do Daniel.
