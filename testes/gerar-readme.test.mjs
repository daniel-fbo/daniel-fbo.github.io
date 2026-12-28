import assert from "node:assert/strict";
import { test } from "node:test";
import { gerarBanner, lerMusica } from "../scripts/banner.mjs";
import { gerar } from "../scripts/gerar-readme.mjs";
import { estacoes } from "../src/estacoes.ts";
import { paletas } from "../scripts/paletas.mjs";

const perfil = {
  nome: "Nome",
  curso: "Curso",
  ferramentas: [{ nome: "C++", uso: "uso" }],
  email: "a@b.com",
  linkedin: "https://l.com",
  site: "https://s.com",
};
const p = {
  nome: "Feito",
  categoria: "individual",
  resumo: "Resumo.",
  tecnologias: ["C"],
  repo: "https://r.com",
};

test("omite seção vazia e inclui a que tem projeto", () => {
  const vazio = gerar(perfil, { projetos: [p] });
  assert.match(vazio, /## Projetos individuais/);
  assert.doesNotMatch(vazio, /coletivos|acadêmicos/);
  const coletivo = { ...p, categoria: "coletivo" };
  assert.match(
    gerar(perfil, { projetos: [coletivo] }),
    /## Projetos coletivos/,
  );
});
test("planejado fica separado dos feitos", () => {
  const planejado = { ...p, nome: "Futuro", repo: undefined, planejado: true };
  const texto = gerar(perfil, { projetos: [p, planejado] });
  assert.match(texto, /\[\*\*Feito\*\*\]\(https:\/\/r\.com\): Resumo\. C\./);
  assert.match(texto, /ainda sem código: Futuro\./);
  const comRepo = gerar(perfil, {
    projetos: [{ ...planejado, repo: "https://r.com" }],
  });
  assert.match(comRepo, /ainda sem código: \[Futuro\]\(https:\/\/r\.com\)\./);
});
test("o banner traz o nome no texto alternativo e uma versão por tema", () => {
  const texto = gerar(perfil, { projetos: [p] });
  assert.match(texto, /alt="Nome\. Curso"/);
  assert.match(
    texto,
    /prefers-color-scheme: dark\)" srcset="banner-escuro\.svg"/,
  );
  assert.match(texto, /src="banner-claro\.svg"/);
});
test("lê a música do site por inteiro", () => {
  const { segundos, notas } = lerMusica();
  assert.ok(Math.abs(segundos - 36.92) < 0.01);
  assert.equal(notas.filter((x) => x.forca < 1).length, 16 * 2 * 4, "acordes");
  assert.ok(notas.filter((x) => x.forca === 1).length > 60, "solo");
  assert.ok(notas.every((x) => x.inicio < x.fim && x.fim <= 1));
});
for (const tema of ["claro", "escuro"])
  test(`banner ${tema} funciona como imagem no GitHub`, () => {
    const svg = gerarBanner(perfil, tema);
    // Sem scripts nem arquivos externos: o GitHub não carrega nenhum dos dois.
    assert.doesNotMatch(svg, /<script|<foreignObject|<image|\son\w+=/);
    assert.doesNotMatch(
      svg.replace("http://www.w3.org/2000/svg", ""),
      /https?:/,
    );
    assert.doesNotMatch(svg, /undefined|NaN/);
    assert.match(svg, /prefers-reduced-motion:reduce/);
    for (const e of estacoes) assert.ok(svg.includes(`>${e.nome}<`), e.nome);
    const vezes = (trecho) => svg.split(trecho).length - 1;
    assert.equal(vezes('class="bolha"'), 12);
    assert.equal(vezes('class="estrela"'), 4, "um terço das bolhas");
    assert.match(
      svg,
      /<mask id="atras"[^]*?<g class="arco">[^]*<g mask="url\(#atras\)"><g class="bolha"/,
      "as bolhas ficam atrás da fruta",
    );
    // Toda animação usada existe, e o arquivo continua leve.
    for (const [, nome] of svg.matchAll(/animation:([\w-]+) /g))
      assert.ok(svg.includes(`@keyframes ${nome}{`), nome);
    assert.ok(svg.length < 150_000, `${svg.length} bytes`);
    if (tema === "escuro")
      assert.ok(!svg.includes(paletas.contato.ceu1), "sem céu claro");
  });
