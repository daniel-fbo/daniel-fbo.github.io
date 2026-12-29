// Gera o README do perfil (daniel-fbo/daniel-fbo) e os banners a partir de
// dados/. Uso: npm run readme -- [pasta]. Sem pasta, grava em .tmp/perfil/.
// Só usa o Node: o workflow do perfil roda este arquivo sem instalar nada.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { gerarBanner } from "./banner.mjs";

const SECOES = [
  ["individual", "Projetos individuais"],
  ["coletivo", "Projetos coletivos"],
  ["academico", "Projetos acadêmicos"],
];

function linha(p) {
  const nome = p.repo ? `[**${p.nome}**](${p.repo})` : `**${p.nome}**`;
  const contexto = [
    p.disciplina,
    p.equipe && `equipe de ${p.equipe} pessoas`,
  ].filter(Boolean);
  const sufixo = contexto.length ? ` (${contexto.join(", ")})` : "";
  return `- ${nome}${sufixo}: ${p.resumo} ${p.tecnologias.join(", ")}.`;
}

export function gerar(perfil, { projetos }) {
  const partes = [
    // O banner já traz o nome; o texto alternativo o repete para quem não vê.
    [
      `<a href="${perfil.site}">`,
      "  <picture>",
      `    <source media="(prefers-color-scheme: dark)" srcset="banner-escuro.svg">`,
      `    <img alt="${perfil.nome}. ${perfil.curso}" src="banner-claro.svg" width="100%">`,
      "  </picture>",
      "</a>",
    ].join("\n"),
    `[Site](${perfil.site}) · [LinkedIn](${perfil.linkedin}) · [E-mail](mailto:${perfil.email})`,
    "## Ferramentas",
    perfil.ferramentas.map((f) => `- **${f.nome}**: ${f.uso}`).join("\n"),
  ];
  for (const [categoria, titulo] of SECOES) {
    const lista = projetos.filter((p) => p.categoria === categoria);
    if (!lista.length) continue;
    partes.push(`## ${titulo}`);
    const feitos = lista.filter((p) => !p.planejado);
    const planejados = lista.filter((p) => p.planejado);
    if (feitos.length) partes.push(feitos.map(linha).join("\n"));
    if (planejados.length)
      partes.push(
        `Planejados, ainda sem código: ${planejados.map((p) => (p.repo ? `[${p.nome}](${p.repo})` : p.nome)).join(", ")}.`,
      );
  }
  return partes.join("\n\n") + "\n";
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const raiz = fileURLToPath(new URL("..", import.meta.url));
  const ler = (f) => JSON.parse(readFileSync(resolve(raiz, "dados", f)));
  const pasta = resolve(process.argv[2] ?? `${raiz}.tmp/perfil`);
  const perfil = ler("perfil.json");
  mkdirSync(pasta, { recursive: true });
  writeFileSync(join(pasta, "README.md"), gerar(perfil, ler("projetos.json")));
  for (const tema of ["claro", "escuro"])
    writeFileSync(join(pasta, `banner-${tema}.svg`), gerarBanner(perfil, tema));
  console.log(`README e banners gravados em ${pasta}`);
}
