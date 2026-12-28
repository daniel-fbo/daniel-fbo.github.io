# Estado

**Fase atual:** 1 (conteúdo e modo simples), effort medium. A Fase 0 foi aprovada em 28/12/2026.

**Próximo passo:** o modo simples e o README do perfil estão prontos localmente. Esperar o OK do Daniel para criar o repositório do site, ligar o Pages (fonte: GitHub Actions) e enviar os commits de `.tmp/repos/`. O perfil vai por último, porque o README aponta para o site.

## Decisões do Daniel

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

- Astro 7.5.3 e Node 22.24.0, instalado pelo nvm.
- TypeScript fixado em 6.0.3: `@astrojs/check` ainda não aceita o 7.
- Testes com `node:test`, sem dependência extra.
- `cmake` não está instalado. O sintetizador pode ser compilado com um script.
- `emcc` fica em `/usr/lib/emscripten/emcc`; terminais novos já o encontram.
- `npm audit` ainda mostra 5 avisos, todos da cadeia `svgo`, que o Astro usa no build. Afetam o processamento de SVG malicioso, e aqui só entram SVGs próprios. Conferir de novo quando o Astro atualizar.

## Pendências da Fase 1

- Commits prontos em `.tmp/repos/`, sem push: `conversor_epub`, `programming-study`, `structura`, `credifab-mds-2026-1`, `daniel-fbo`.
- Apagar `github-readme-stats` e `personal-portfolio`: autorizado, mas falta o escopo `delete_repo` no `gh`. Não havia cópias no computador.
- Depois de publicar o perfil, o Daniel apaga o secret `GH_TOKEN` do repositório `daniel-fbo` e revoga o token.
- "O que aprendi" nos READMEs dos fixados: só com o texto do Daniel.
