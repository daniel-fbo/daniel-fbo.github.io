import assert from "node:assert/strict";
import { test } from "node:test";
import { gerar } from "../scripts/gerar-readme.mjs";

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
});
