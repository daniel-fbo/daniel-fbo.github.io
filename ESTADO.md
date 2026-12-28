# Estado

**Fase atual:** 1 (conteúdo e modo simples), effort medium. A Fase 0 foi aprovada em 28/12/2026.

**Próximo passo:** rodar o agente `inventario` nos repositórios e propor a tabela (repo, categoria, ação). Esperar a aprovação antes de mudar qualquer coisa no GitHub.

## Decisões do Daniel

- O e-mail pode ser público.
- O site inclui currículo, experiências e prêmios. A fonte é `curriculo.local.pdf` (cópia local, fora do Git).
- Mini CAS, SRS API, Algebra Visualizer, Organum, Papytron e Khalix entram no site mesmo sem código. Devem aparecer marcados como "planejado", sem parecer prontos. O esquema de `dados/projetos.json` ainda precisa de um campo para isso (validador, testes e skill `novo-projeto`).

## Decisões técnicas

- Astro 7.5.3 e Node 22.24.0, instalado pelo nvm.
- TypeScript fixado em 6.0.3: `@astrojs/check` ainda não aceita o 7.
- Testes com `node:test`, sem dependência extra.
- `cmake` não está instalado. O sintetizador pode ser compilado com um script.
- `emcc` fica em `/usr/lib/emscripten/emcc`; terminais novos já o encontram.
- `npm audit` ainda mostra 5 avisos, todos da cadeia `svgo`, que o Astro usa no build. Afetam o processamento de SVG malicioso, e aqui só entram SVGs próprios. Conferir de novo quando o Astro atualizar.

## Perguntar ao Daniel na Fase 1

- O PDF contém telefone. Publicar assim ou gerar uma versão sem ele? Não publicar antes da resposta.
- "Manganizer", no currículo, é o repositório privado `conversor_epub`? Tornar público?
- Quais repositórios fixar (até 6).
- Confirmar a remoção de estatísticas, badges e dos workflows `profile-stats` e `snake` do README atual.

## Pendências técnicas da Fase 1

- Criar o gerador do README e incluir o comando na skill `novo-projeto`.
- `src/pages/index.astro` é só uma base mínima para a verificação funcionar.
