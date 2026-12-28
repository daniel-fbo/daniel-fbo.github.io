// Lê do CSS do site a paleta de cada estação: cores em hexadecimal e `luzes`,
// a fração de janelas acesas.
import { readFileSync } from "node:fs";

const css = readFileSync(
  new URL("../src/horizonte.css", import.meta.url),
  "utf8",
);
function valores(bloco) {
  const p = {};
  for (const [, nome, cor] of bloco.matchAll(/--(\w+): (#[0-9a-f]{6});/g))
    p[nome] = cor;
  const luzes = /--luzes: ([\d.]+);/.exec(bloco);
  if (luzes) p.luzes = Number(luzes[1]);
  return p;
}
const base = valores(/^:root \{([^}]+)\}/m.exec(css)[1]);

export const paletas = { sobre: base };
for (const [, id, bloco] of css.matchAll(
  /^:root\[data-estacao="(\w+)"\] \{([^}]+)\}/gm,
))
  paletas[id] = { ...base, ...valores(bloco) };
