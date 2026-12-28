// Banner animado do README, em SVG. Vem das mesmas fontes do site: estações,
// paletas, cidade, emblema e a melodia de dsp/musica.hpp. O GitHub o mostra
// como imagem, sem JavaScript nem arquivos externos: a animação é CSS e as
// fontes vão embutidas.
import { readFileSync } from "node:fs";
import { cidade, limiar } from "../src/cidade.ts";
import { emblema } from "../src/emblema.ts";
import { FAIXA, estacoes } from "../src/estacoes.ts";
import { paletas } from "./paletas.mjs";

const ler = (f, tipo) =>
  readFileSync(new URL(`../${f}`, import.meta.url), tipo);

const LARGURA = 1200;
const ALTURA = 480;
const HORIZONTE = 262;
const TECLADO = 392;
const MARGEM = 60;
const ESCURO = "#1a1433";
const ESTRELAS = { individuais: 0.25, coletivos: 0.6, academicos: 1 };
// No tema escuro, só as horas escuras: nada de céu claro em página preta.
const NOITE = { sobre: "coletivos", contato: "coletivos" };

const n = (v, casas = 1) => String(Number(v.toFixed(casas)));
const xDe = (p) => MARGEM + (LARGURA - 2 * MARGEM) * p;

/** Estrela de cinco pontas, como a das bolhas na margem do site. */
function estrela(x, y, r) {
  const pontos = Array.from({ length: 10 }, (_, i) => {
    const raio = i % 2 ? r / 2 : r;
    const a = (i * Math.PI) / 5;
    return `${n(x + raio * Math.sin(a), 2)} ${n(y - raio * Math.cos(a), 2)}`;
  });
  return `M${pontos.join("L")}Z`;
}

/** A música do site: duração em segundos e as notas, em frações dela. */
export function lerMusica() {
  const fonte = ler("dsp/musica.hpp", "utf8");
  const trecho = (nome) =>
    new RegExp(`${nome}\\[[^=]*= \\{([\\s\\S]*?)\\n\\};`).exec(fonte)[1];
  const numeros = (texto, padrao) =>
    [...texto.matchAll(padrao)].map((m) => m.slice(1).map(Number));
  const andamento = Number(/ANDAMENTO = ([\d.]+)/.exec(fonte)[1]);
  const compassos = Number(/COMPASSOS = (\d+)/.exec(fonte)[1]);
  const passos = compassos * 16;
  const solo = numeros(trecho("SOLO"), /\{(\d+), (\d+), (\d+), (\d+)\}/g).map(
    ([compasso, passo, nota, duracao]) => ({
      nota,
      inicio: (compasso * 16 + passo) / passos,
      fim: (compasso * 16 + passo + duracao) / passos,
      forca: 1,
    }),
  );
  const acordes = numeros(
    trecho("ACORDES"),
    /\{\d+, \d+, \{(\d+), (\d+), (\d+), (\d+)\}\}/g,
  ).flatMap((notas, i) =>
    notas.map((nota) => ({
      nota,
      inicio: (i * 8) / passos,
      fim: (i * 8 + 6) / passos,
      forca: 0.5,
    })),
  );
  return {
    segundos: (passos * 60) / andamento / 4,
    notas: [...acordes, ...solo],
  };
}

export function gerarBanner(perfil, tema) {
  const musica = lerMusica();
  const total = musica.segundos;
  const cores = estacoes.map(
    (e) => paletas[tema === "claro" ? e.id : (NOITE[e.id] ?? "academicos")],
  );
  const nomesDasCores = estacoes.map((e) =>
    tema === "claro" ? e.id : (NOITE[e.id] ?? "academicos"),
  );
  for (const p of cores) p.tecla ??= p.fruta;
  const estilos = [];
  const animar = (nome, quadros) => {
    estilos.push(
      `@keyframes ${nome}{${quadros
        .map(([t, regra]) => `${n(t * 100, 2)}%{${regra}}`)
        .join("")}}`,
    );
    return `animation:${nome} ${n(total, 2)}s linear infinite`;
  };

  // O ponteiro fica em cada estação e passa para a seguinte em 1,6 segundo.
  const fatia = 1 / estacoes.length;
  const viagem = 1.6 / total;
  /** Um valor por estação, com passagem suave de um para o outro. */
  const porEstacao = (nome, regras) => {
    if (new Set(regras).size === 1) return "";
    return animar(
      nome,
      regras.flatMap((r, i) => [
        [i * fatia, r],
        [(i + 1) * fatia - viagem, r],
        ...(i === regras.length - 1 ? [[1, regras[0]]] : []),
      ]),
    );
  };
  const percurso = (nome, regra) => {
    const quadros = [];
    estacoes.forEach((e, i) => {
      const de = e.posicao;
      const ate = estacoes[(i + 1) % estacoes.length].posicao;
      quadros.push([i * fatia, regra(de)]);
      for (let k = 0; k < 10; k++) {
        const t = k / 10;
        const suave = t * t * (3 - 2 * t);
        quadros.push([
          (i + 1) * fatia - viagem * (1 - t),
          regra(de + (ate - de) * suave),
        ]);
      }
    });
    quadros.push([1, regra(estacoes[0].posicao)]);
    return animar(nome, quadros);
  };

  // Cada cor é uma classe que define `color`; as formas usam currentColor.
  for (const c of "ceu1 ceu2 ceu3 morro casa fruta tecla nome mar luz claro".split(
    " ",
  ))
    estilos.push(
      `.${c}{color:${cores[0][c]};${porEstacao(
        `c-${c}`,
        cores.map((p) => `color:${p[c]}`),
      )}}`,
    );
  const opacidade = (classe, valores) =>
    estilos.push(
      `.${classe}{opacity:${valores[0]};${porEstacao(
        `o-${classe}`,
        valores.map((v) => `opacity:${v}`),
      )}}`,
    );
  opacidade(
    "estrelas",
    nomesDasCores.map((id) => ESTRELAS[id] ?? 0),
  );
  cidade.janelas.forEach((_, i) =>
    opacidade(
      `j${i}`,
      cores.map((p) =>
        n(Math.min(1, Math.max(0, (p.luzes - limiar(i)) * 20)), 2),
      ),
    ),
  );
  estacoes.forEach((_, i) =>
    opacidade(
      `a${i}`,
      estacoes.map((_, k) => (k === i ? 1 : 0)),
    ),
  );
  const naLinha = (p) => `transform:translateX(${n(xDe(p))}px)`;
  const noCeu = (p) =>
    `transform:translate(${n(xDe(p))}px,${n(HORIZONTE - 84 - 120 * p * (1 - p))}px)`;
  const inicio = estacoes[0].posicao;
  estilos.push(
    `.linha{${naLinha(inicio)};${percurso("linha", naLinha)}}`,
    `.arco{${noCeu(inicio)};${percurso("arco", noCeu)}}`,
    "@keyframes vaivem{from{transform:translateX(-14px)}to{transform:translateX(14px)}}",
    ".onda{animation:vaivem 7s ease-in-out infinite alternate}",
    ".onda.b{animation-duration:9s;animation-direction:alternate-reverse}",
    `@keyframes subir{0%{transform:translateY(0);opacity:0}12%,85%{opacity:1}100%{transform:translateY(-125px);opacity:0}}`,
    ".bolha{animation:subir 24s linear infinite}",
  );

  let semente = 5;
  const sorteio = () => (semente = (semente * 16807) % 2147483647) / 2147483647;
  const repetir = (vezes, f) => Array.from({ length: vezes }, f).join("");

  const estrelas = repetir(60, () => {
    const [x, y, r] = [sorteio() * LARGURA, sorteio() * 170, 0.8 + sorteio()];
    if (x < 740 && y < 116) return ""; // nada atrás do nome
    return `<circle cx="${n(x)}" cy="${n(y)}" r="${n(r)}"/>`;
  });
  const nuvem = (x, y, w) =>
    `<path d="M${x} ${y}h${w}M${x + w * 0.3} ${y - 10}h${w * 0.45}M${x + w * 0.35} ${y + 9}h${w * 0.5}"/>`;
  // Traços do mar, mais longos e espaçados perto de quem olha.
  const ondas = (vezes) =>
    repetir(vezes, () => {
      const k = sorteio();
      const w = 14 + 60 * k + 20 * sorteio();
      const x = sorteio() * (LARGURA + 60) - 60;
      return `<rect x="${n(x)}" y="${n(HORIZONTE + 8 + 116 * k)}" width="${n(w)}" height="${n(2 + 3 * k)}" rx="2.5"/>`.replace(
        "2.500",
        "2.5",
      );
    });
  const reflexo = [78, 60, 92, 50, 104, 72, 118, 84]
    .map((w, i) => {
      const y = HORIZONTE + 8 + i * 15;
      return `<rect class="onda${i % 2 ? " b" : ""}" x="${-w / 2}" y="${y}" width="${w}" height="${n(3.4 + i * 0.3)}" rx="2.5"/>`;
    })
    .join("");
  const naCidade = `translate(0 ${HORIZONTE - 150}) scale(.75)`;
  // As bolhas passam na frente da cidade e atrás da fruta. Quem resolve é a
  // máscara #atras, que anda com a fruta: enfraquece a bolha no halo e a esconde
  // no corpo. Onde a cidade cobre a fruta, a bolha volta a aparecer.
  // Doze bolhas. Um terço leva estrela, em posições espalhadas pela largura.
  const COM_ESTRELA = new Set([4, 6, 8, 10]);
  const bolhas = repetir(12, (_, i) => {
    const temEstrela = COM_ESTRELA.has(i);
    const x = 90 + ((i * 397) % 1030) + sorteio() * 40;
    const y = HORIZONTE - 12;
    const r = (temEstrela ? 13 : 7) + sorteio() ** 2 * (temEstrela ? 11 : 17);
    const ritmo = 18 + sorteio() * 14;
    const estilo = `animation-duration:${n(ritmo)}s;animation-delay:-${n(sorteio() * ritmo)}s`;
    const k = r * 0.78; // raio do arco de reflexo, em cima à esquerda
    const dentro = temEstrela
      ? `<path class="estrela" d="${estrela(x, y, r * 0.5)}" fill="#fff" stroke="#fff" stroke-width="${n(r * 0.1)}" stroke-linejoin="round" opacity=".88"/><path d="M${n(x - k * 0.94)} ${n(y - k * 0.34)}A${n(k)} ${n(k)} 0 0 1 ${n(x - k * 0.34)} ${n(y - k * 0.94)}" fill="none" stroke="#fff" stroke-width="${n(r * 0.12)}" stroke-linecap="round" opacity=".9"/>`
      : `<circle cx="${n(x - r * 0.4)}" cy="${n(y - r * 0.4)}" r="${n(r * 0.17)}" fill="#fff" fill-opacity=".85"/>`;
    return `<g class="bolha" style="${estilo}"><circle cx="${n(x)}" cy="${y}" r="${n(r)}" fill="url(#pelicula)" stroke="url(#aro)" stroke-width="1.8"/>${dentro}</g>`;
  });

  // Dial
  let riscos = "";
  let numeros = "";
  const passos = (FAIXA.fim - FAIXA.inicio) * 5;
  for (let i = 0; i <= passos; i++) {
    const x = n(xDe(i / passos));
    riscos += `M${x} ${HORIZONTE}v${i % 10 === 0 ? 22 : i % 5 === 0 ? 15 : 9}`;
    if (i % 10 === 0)
      numeros += `<g transform="translate(${x} ${HORIZONTE + 38})"><rect class="mar" x="-22" y="-13" width="44" height="26" rx="13" fill="currentColor"/><text class="claro" y="7" fill="currentColor">${FAIXA.inicio + i / 5}</text></g>`;
  }
  const baloes = estacoes
    .map((e, i) => {
      const w = e.nome.length * 14.5 + 38;
      const balao = (classe, cor, texto) =>
        `<g class="${classe}"><rect class="${cor}" x="${n(-w / 2)}" y="-22" width="${n(w)}" height="44" rx="22" fill="currentColor"/>${texto}</g>`;
      const y = `y="9.5"`;
      return `<g transform="translate(${n(xDe(e.posicao))} ${HORIZONTE + 86})">${balao("", "mar", `<text class="claro" ${y} fill="currentColor">${e.nome}</text>`)}${balao(`a${i}`, "fruta", `<text ${y} fill="${ESCURO}">${e.nome}</text>`)}</g>`;
    })
    .join("");

  // Teclado de fá a dó, com as notas do site. Acordes acendem pela metade.
  const PRETAS = new Set([1, 3, 6, 8, 10]);
  const teclas = Array.from({ length: 84 - 53 + 1 }, (_, i) => 53 + i);
  const branca = LARGURA / teclas.filter((t) => !PRETAS.has(t % 12)).length;
  let antes = 0;
  const camadas = { brancas: "", pretas: "" };
  for (const nota of teclas) {
    const preta = PRETAS.has(nota % 12);
    const x = preta ? antes * branca - branca * 0.3 : antes++ * branca;
    const w = preta ? branca * 0.6 : branca - 3;
    const forma = `x="${n(x)}" y="${TECLADO}" width="${n(w)}" height="${preta ? 52 : ALTURA - TECLADO}"`;
    const tocadas = musica.notas
      .filter((t) => t.nota === nota)
      .sort((a, b) => a.inicio - b.inicio);
    let acesa = "";
    if (tocadas.length) {
      const instante = 0.05 / total;
      const quadros = [[0, "opacity:0"]];
      tocadas.forEach((t, i) => {
        const proxima = tocadas[i + 1]?.inicio ?? 1;
        const fim = Math.min(t.fim, proxima) - 3 * instante;
        quadros.push(
          [t.inicio + instante / 10, "opacity:0"],
          [t.inicio + instante, `opacity:${t.forca}`],
          [fim, `opacity:${t.forca}`],
          [fim + 2 * instante, "opacity:0"],
        );
      });
      quadros.push([1, "opacity:0"]);
      estilos.push(`.t${nota}{opacity:0;${animar(`t${nota}`, quadros)}}`);
      acesa = `<rect class="t${nota}" ${forma} fill="currentColor"/>`;
    }
    camadas[preta ? "pretas" : "brancas"] +=
      `<rect ${forma} fill="${preta ? ESCURO : cores[0].claro}"/>${acesa}`;
  }

  const fonte = (nome, peso, arquivo) =>
    `@font-face{font-family:"${nome}";font-weight:${peso};src:url(data:font/woff2;base64,${ler(`src/fontes/${arquivo}`, "base64")}) format("woff2")}`;
  const usar = (classe, d, extra = "") =>
    `<path class="${classe}" d="${d}" fill="currentColor"${extra}/>`;

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${LARGURA} ${ALTURA}" role="img" aria-label="${perfil.nome}">
<style>${fonte("Dela", 400, "dela-gothic-one.woff2")}${fonte("Zen", 700, "zen-kaku-gothic-new-700.woff2")}
text{font-family:Zen,system-ui,sans-serif;font-weight:700}.dial text{text-anchor:middle}
${estilos.join("\n")}
@media(prefers-reduced-motion:reduce){*{animation:none!important}.bolha{transform:translateY(-70px)}}</style>
<defs>
<clipPath id="moldura"><rect width="${LARGURA}" height="${ALTURA}" rx="16"/></clipPath>
<clipPath id="ceu"><rect width="${LARGURA}" height="${HORIZONTE}"/></clipPath>
<path id="morro" d="${cidade.morro}"/><path id="predios" d="${cidade.predios}"/>
<mask id="atras" maskUnits="userSpaceOnUse" x="0" y="0" width="${LARGURA}" height="${HORIZONTE}"><rect width="${LARGURA}" height="${HORIZONTE}" fill="#fff"/><g class="arco"><circle cy="8" r="92" fill="#aaa"/><circle cy="8" r="66" fill="#666"/><g transform="translate(-46 -46) scale(1.44)"><path d="${emblema.antena}" fill="none" stroke="#000" stroke-width="2.8" stroke-linecap="round"/><path d="${emblema.fruta}"/><path d="${emblema.folha}"/></g></g><g transform="${naCidade}" fill="#fff"><use href="#morro"/><use href="#predios"/></g></mask>
<linearGradient id="aro" x2="1" y2="1"><stop stop-color="#8ff0d8"/><stop offset=".5" stop-color="#f3a6e8"/><stop offset="1" stop-color="#8fb8ff"/></linearGradient>
<radialGradient id="pelicula"><stop offset=".5" stop-color="#fff" stop-opacity=".04"/><stop offset="1" stop-color="#ffd9f4" stop-opacity=".3"/></radialGradient>
</defs>
<g clip-path="url(#moldura)">
<g clip-path="url(#ceu)">
<rect class="ceu1" width="${LARGURA}" height="${HORIZONTE}" fill="currentColor"/>
<rect class="ceu2" y="118" width="${LARGURA}" height="${HORIZONTE}" fill="currentColor"/>
<rect class="ceu3" y="186" width="${LARGURA}" height="${HORIZONTE}" fill="currentColor"/>
<g class="estrelas"><g class="claro" fill="currentColor">${estrelas}</g></g>
<g class="ceu2"><g class="onda" stroke="currentColor" stroke-width="13" stroke-linecap="round">${nuvem(760, 64, 130)}${nuvem(1010, 92, 90)}</g></g>
<g class="ceu3"><g class="onda b" stroke="currentColor" stroke-width="13" stroke-linecap="round">${nuvem(480, 156, 110)}${nuvem(1060, 160, 120)}</g></g>
<g class="arco"><g class="fruta" fill="currentColor"><circle cy="8" r="92" opacity=".1"/><circle cy="8" r="66" opacity=".14"/></g>
<g transform="translate(-46 -46) scale(1.44)"><path class="fruta" d="${emblema.antena}" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round"/>${usar("fruta", emblema.fruta)}${usar("morro", emblema.mar)}${usar("casa", emblema.folha)}</g></g>
<g transform="${naCidade}"><use class="morro" href="#morro" fill="currentColor"/><path class="casa" d="${cidade.torre}" fill="none" stroke="currentColor" stroke-width="2.4"/><circle cx="1180" cy="-5" r="3.4" fill="#ff5b4d"/><use class="casa" href="#predios" fill="currentColor"/><g class="luz">${cidade.janelas.map((d, i) => usar(`j${i}`, d)).join("")}</g></g>
<g mask="url(#atras)">${bolhas}</g>
</g>
<rect class="mar" y="${HORIZONTE}" width="${LARGURA}" height="${ALTURA}" fill="currentColor"/>
<g class="claro" fill="currentColor" opacity=".13"><g class="onda">${ondas(34)}</g><g class="onda b">${ondas(34)}</g></g>
<g class="linha"><g class="fruta" fill="currentColor" opacity=".5">${reflexo}</g></g>
<rect class="claro" y="${HORIZONTE - 1.5}" width="${LARGURA}" height="3" fill="currentColor"/>
<path class="claro" d="${riscos}" stroke="currentColor" stroke-width="2"/>
<g class="linha"><rect class="fruta" x="-3" y="${HORIZONTE - 2}" width="6" height="27" rx="3" fill="currentColor"/></g>
<g class="dial"><g font-size="20">${numeros}</g><g font-size="27">${baloes}</g></g>
<g class="tecla">${camadas.brancas}${camadas.pretas}</g>
<g class="nome" fill="currentColor"><text x="${MARGEM}" y="66" style="font-family:Dela,sans-serif;font-weight:400" font-size="46">${perfil.nome}</text><text x="${MARGEM}" y="102" font-size="25">${perfil.curso}</text></g>
</g>
</svg>
`;
}
