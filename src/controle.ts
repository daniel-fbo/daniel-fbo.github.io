// Ligação entre o botão de tocar, que está em som/iniciar.ts, e a cena, que
// carrega depois e pode nem existir.
export const controle = {
  pausarCena: null as ((sim: boolean) => void) | null,
  /** A cena chama quando entra ou sai; o botão se ajusta. */
  atualizar: () => {},
};
