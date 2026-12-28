# Estado

**Fase atual:** 2 (identidade e dial). A Fase 1 foi aprovada em 28/12/2026.

**Publicado em 28/12/2026:** site em https://daniel-fbo.github.io (deploy pelo GitHub Actions a cada push na `main`), README do perfil e READMEs dos fixados.

**Próximo passo:** o Daniel escolhe entre as maquetes `.tmp/mockups/a-receiver.html` e `.tmp/mockups/b-horizonte.html`. Depois, registrar paleta, fontes e emblema na skill `identidade` e implementar com effort medium.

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

- Daniel: fixar os 5 repositórios, pôr o site no perfil, apagar o secret `GH_TOKEN` do repositório `daniel-fbo` e revogar o token.
- Apagar `github-readme-stats` e `personal-portfolio`: autorizado, mas falta o escopo `delete_repo` no `gh`. Não havia cópias no computador.
- Os textos "O que aprendi" foram escritos a partir dos commits, a pedido do Daniel.
