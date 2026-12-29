import dados from "../dados/projetos.json" with { type: "json" };

export interface Projeto {
  id: string;
  nome: string;
  categoria: string;
  resumo: string;
  tecnologias: string[];
  repo?: string;
  site?: string;
  ano?: number;
  disciplina?: string;
  /** Número de pessoas, contando comigo. Ausente em trabalho individual. */
  equipe?: number;
  minhaParte?: string;
  destaque?: boolean;
  planejado?: boolean;
}

const projetos: Projeto[] = dados.projetos;

// Uma seção sem projetos não gera página nem link. "Coletivos" aparece
// sozinha quando o primeiro projeto coletivo entrar em dados/projetos.json.
export const secoes = [
  {
    id: "individuais",
    categoria: "individual",
    titulo: "Projetos individuais",
    curto: "Individuais",
    descricao: "Feitos só por mim, fora de disciplina.",
  },
  {
    id: "coletivos",
    categoria: "coletivo",
    titulo: "Projetos coletivos",
    curto: "Coletivos",
    descricao: "Feitos em grupo, fora de disciplina.",
  },
  {
    id: "academicos",
    categoria: "academico",
    titulo: "Projetos acadêmicos",
    curto: "Acadêmicos",
    descricao: "Feitos em disciplinas da Universidade de Brasília.",
  },
]
  .map((s) => ({
    ...s,
    projetos: projetos.filter((p) => p.categoria === s.categoria),
  }))
  .filter((s) => s.projetos.length > 0);
