import assert from "node:assert/strict";
import { test } from "node:test";
import { paletas } from "../scripts/paletas.mjs";

function luminancia(hex) {
  const [r, g, b] = [1, 3, 5]
    .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function contraste(a, b) {
  const [x, y] = [luminancia(a), luminancia(b)].sort((m, n) => n - m);
  return (x + 0.05) / (y + 0.05);
}

test("há uma paleta por estação", () => {
  assert.deepEqual(Object.keys(paletas).sort(), [
    "academicos",
    "coletivos",
    "contato",
    "individuais",
    "sobre",
  ]);
});
for (const [id, p] of Object.entries(paletas))
  test(`contraste AA em ${id}`, () => {
    const pares = [["nome", "ceu1"]];
    for (const fundo of ["mar", "fundo"])
      for (const texto of ["claro", "suave", "fruta"])
        pares.push([texto, fundo]);
    for (const [texto, fundo] of pares) {
      const c = contraste(p[texto], p[fundo]);
      assert.ok(c >= 4.5, `${texto} sobre ${fundo}: ${c.toFixed(2)}`);
    }
    assert.ok(contraste("#1a1433", p.fruta) >= 4.5, "balão ativo");
  });
