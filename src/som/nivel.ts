// Ponto de encontro entre o som e a cena, que carregam em separado e podem
// existir uma sem a outra.
export interface Niveis {
  /** Cada faixa vai de 0 a 1. */
  grave: number;
  medio: number;
  agudo: number;
}
export const som: { medir: (() => Niveis) | null } = { medir: null };
