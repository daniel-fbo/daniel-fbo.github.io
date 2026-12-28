import { secoes } from "./projetos.ts";

// A faixa FM japonesa clássica vai de 76 a 90 MHz.
export const FAIXA = { inicio: 76, fim: 90 };

const FREQUENCIAS: Record<string, number> = {
  sobre: 77.4,
  individuais: 80.2,
  coletivos: 83,
  academicos: 85.8,
  contato: 88.6,
};

export interface Estacao {
  id: string;
  nome: string;
  titulo: string;
  descricao: string;
  /** Parte do endereço; vazia na página inicial. */
  caminho?: string;
  /** Posição no dial, de 0 a 1. */
  posicao: number;
}

const posicao = (id: string) =>
  (FREQUENCIAS[id] - FAIXA.inicio) / (FAIXA.fim - FAIXA.inicio);

export const estacoes: Estacao[] = [
  {
    id: "sobre",
    nome: "Sobre",
    titulo: "Sobre",
    descricao:
      "Daniel Filipe, estudante de Engenharia de Software na Universidade de Brasília.",
    posicao: posicao("sobre"),
  },
  ...secoes.map((s) => ({
    id: s.id,
    nome: s.curto,
    titulo: s.titulo,
    descricao: s.descricao,
    caminho: s.id,
    posicao: posicao(s.id),
  })),
  {
    id: "contato",
    nome: "Contato",
    titulo: "Contato",
    descricao: "E-mail, GitHub e LinkedIn de Daniel Filipe.",
    caminho: "contato",
    posicao: posicao("contato"),
  },
];

export const endereco = (e: Estacao, modo: "completo" | "simples") =>
  (modo === "simples" ? "/simples/" : "/") + (e.caminho ? `${e.caminho}/` : "");

/** Rotas de um modo, para getStaticPaths. */
export const rotas = () =>
  estacoes.map((estacao) => ({
    params: { estacao: estacao.caminho },
    props: { estacao },
  }));
