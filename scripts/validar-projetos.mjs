// Valida dados/projetos.json, a fonte única do site e do README.
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

export const CATEGORIAS = ["individual", "coletivo", "academico"];
const CAMPOS = [
  "id",
  "nome",
  "categoria",
  "resumo",
  "tecnologias",
  "repo",
  "site",
  "ano",
  "disciplina",
  "equipe",
  "minhaParte",
  "destaque",
  "planejado",
];

const texto = (v) => typeof v === "string" && v.trim() !== "";
const https = (v) => texto(v) && v.startsWith("https://") && URL.canParse(v);

export function validar(dados) {
  if (!Array.isArray(dados?.projetos)) return ['falta a lista "projetos"'];
  const erros = [];
  const ids = new Set();
  dados.projetos.forEach((p, i) => {
    const erro = (m) => erros.push(`${p?.id ?? `#${i}`}: ${m}`);
    if (typeof p !== "object" || p === null) return erro("não é um objeto");
    for (const c of Object.keys(p))
      if (!CAMPOS.includes(c)) erro(`campo desconhecido "${c}"`);
    for (const c of ["nome", "resumo"]) if (!texto(p[c])) erro(`falta "${c}"`);
    if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(p.id ?? ""))
      erro('"id" deve usar minúsculas, números e hífens');
    if (ids.has(p.id)) erro("id repetido");
    ids.add(p.id);
    if (!CATEGORIAS.includes(p.categoria))
      erro(`"categoria" deve ser ${CATEGORIAS.join(", ")}`);
    if (
      !Array.isArray(p.tecnologias) ||
      !p.tecnologias.length ||
      !p.tecnologias.every(texto)
    )
      erro('"tecnologias" deve ter ao menos um item');
    for (const c of ["repo", "site"])
      if (p[c] !== undefined && !https(p[c]))
        erro(`"${c}" deve ser um endereço https`);
    if (p.ano !== undefined && !Number.isInteger(p.ano))
      erro('"ano" deve ser um número inteiro');
    for (const c of ["destaque", "planejado"])
      if (p[c] !== undefined && typeof p[c] !== "boolean")
        erro(`"${c}" deve ser true ou false`);
    if (p.planejado && (p.destaque || p.site))
      erro('projeto planejado não pode ter "destaque" nem "site"');
    if (p.categoria === "academico" && !texto(p.disciplina))
      erro('projeto acadêmico precisa de "disciplina"');
    if (
      p.equipe !== undefined &&
      !(Number.isInteger(p.equipe) && p.equipe >= 2)
    )
      erro('"equipe" deve ser o número de pessoas, a partir de 2');
    if (p.categoria === "individual" && p.equipe !== undefined)
      erro('projeto individual não pode ter "equipe"');
    if (p.categoria === "coletivo" && p.equipe === undefined)
      erro('projeto coletivo precisa de "equipe"');
    if (
      (p.equipe !== undefined || p.categoria === "coletivo") &&
      !texto(p.minhaParte)
    )
      erro('trabalho em grupo precisa de "minhaParte"');
  });
  if (dados.projetos.filter((p) => p?.destaque).length > 6)
    erros.push("no máximo 6 projetos em destaque");
  return erros;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const arquivo = new URL("../dados/projetos.json", import.meta.url);
  const dados = JSON.parse(readFileSync(arquivo, "utf8"));
  const erros = validar(dados);
  if (erros.length) {
    console.error(erros.join("\n"));
    process.exit(1);
  }
  console.log(`${dados.projetos.length} projeto(s) válidos`);
}
