// Cidade costeira, usada no site e no banner do README. A semente fixa mantém o
// desenho igual. Ocupa 1600 x 200, com o horizonte em y = 200.
const BASE = 200;
let semente = 7;
const sorteio = () => (semente = (semente * 16807) % 2147483647) / 2147483647;
const n = (v: number) => Math.round(v * 10) / 10;
const sino = (x: number, centro: number, largura: number) =>
  Math.exp(-(((x - centro) / largura) ** 2));

let morro = `M0 ${BASE}`;
for (let x = 0; x <= 1600; x += 20) {
  const altura =
    34 +
    46 * sino(x, 380, 260) +
    70 * sino(x, 1180, 210) +
    6 * Math.sin(x / 70);
  morro += `L${x} ${n(BASE - altura)}`;
}
morro += `L1600 ${BASE}Z`;

let predios = "";
// Grupos de janelas, do que acende primeiro ao que só acende na noite alta.
const GRUPOS = 6;
const janelas = Array.from({ length: GRUPOS }, () => "");
const retangulo = (x: number, y: number, w: number, h: number) =>
  `M${n(x)} ${n(y)}h${n(w)}v${n(h)}h${n(-w)}Z`;

for (let x = 40; x < 1560;) {
  if (x > 640 && x < 800) x = 800; // enseada entre os dois bairros
  const centro = (x > 120 && x < 330) || (x > 820 && x < 1080);
  const largura = 16 + sorteio() * (centro ? 26 : 34);
  const altura = centro ? 40 + sorteio() * 74 : 12 + sorteio() * 20;
  const topo = BASE - altura;
  if (centro) {
    predios += retangulo(x, topo, largura, altura);
    if (sorteio() > 0.6)
      predios += retangulo(x + largura * 0.3, topo - 7, largura * 0.35, 8);
  } else {
    predios += `M${n(x - 3)} ${n(topo)}L${n(x + largura / 2)} ${n(topo - 9)}L${n(x + largura + 3)} ${n(topo)}V${BASE}H${n(x - 3)}Z`;
  }
  for (let y = topo + 6; y < BASE - 10; y += 9)
    for (let j = x + 4; j < x + largura - 5; j += 8) {
      const grupo = Math.floor((sorteio() / 0.78) * GRUPOS);
      if (grupo < GRUPOS) janelas[grupo] += retangulo(j, y, 3.4, 4.4);
    }
  x += largura + (centro ? 1 + sorteio() * 5 : 5 + sorteio() * 18);
}

export const cidade = {
  morro,
  predios,
  janelas,
  torre:
    "M1168 104L1180 14L1192 104M1171 84H1189M1173 66H1187M1175 48H1185M1171 84L1187 66M1189 84L1173 66M1173 66L1185 48M1180 14V-4",
};
/** Fração de luzes acesas a partir da qual o grupo `i` de janelas surge. */
export const limiar = (i: number) => i * 0.13 + 0.03;
