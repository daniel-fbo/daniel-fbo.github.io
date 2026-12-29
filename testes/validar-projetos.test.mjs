import assert from "node:assert/strict";
import { test } from "node:test";
import { validar } from "../scripts/validar-projetos.mjs";

const base = {
  id: "exemplo",
  nome: "Exemplo",
  categoria: "individual",
  resumo: "Projeto usado só neste teste.",
  tecnologias: ["C++"],
};
const erros = (...projetos) => validar({ projetos }).join("\n");

test("aceita lista vazia e projeto completo", () => {
  assert.equal(erros(), "");
  assert.equal(erros({ ...base, repo: "https://github.com/a/b" }), "");
});
test("recusa estrutura errada", () => {
  assert.match(validar([]).join(), /projetos/);
  assert.match(erros(null), /não é um objeto/);
});
test("recusa id repetido e campo desconhecido", () => {
  assert.match(erros(base, base), /repetido/);
  assert.match(erros({ ...base, tecnologia: "C" }), /desconhecido/);
});
test("acadêmico exige disciplina", () => {
  assert.match(erros({ ...base, categoria: "academico" }), /disciplina/);
});
test("trabalho em grupo exige minhaParte", () => {
  assert.match(erros({ ...base, categoria: "coletivo" }), /minhaParte/);
  assert.match(
    erros({
      ...base,
      categoria: "academico",
      disciplina: "EDA",
      equipe: 2,
    }),
    /minhaParte/,
  );
});
test("equipe é um número a partir de 2, só em trabalho em grupo", () => {
  const coletivo = { ...base, categoria: "coletivo", minhaParte: "A API." };
  assert.equal(erros({ ...coletivo, equipe: 2 }), "");
  assert.match(erros(coletivo), /precisa de "equipe"/);
  assert.match(erros({ ...coletivo, equipe: 1 }), /a partir de 2/);
  assert.match(erros({ ...coletivo, equipe: "2" }), /a partir de 2/);
  assert.match(erros({ ...base, equipe: 2 }), /não pode ter "equipe"/);
});
test("recusa link sem https", () => {
  assert.match(erros({ ...base, repo: "http://a.com" }), /https/);
});
test("planejado é booleano e não parece pronto", () => {
  const planejado = { ...base, planejado: true };
  assert.equal(erros(planejado), "");
  assert.match(erros({ ...base, planejado: "sim" }), /true ou false/);
  assert.match(erros({ ...planejado, destaque: true }), /planejado/);
  assert.match(erros({ ...planejado, site: "https://a.com" }), /planejado/);
});
test("limita os destaques a 6", () => {
  const sete = Array.from({ length: 7 }, (_, i) => ({
    ...base,
    id: `p${i}`,
    destaque: true,
  }));
  assert.match(erros(...sete), /no máximo 6/);
});
