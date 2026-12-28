// Verificação completa: formato, tipos, dados, testes, build, orçamento,
// links, capturas de tela e Lighthouse. Resultados em .tmp/verificar/.
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { gzipSync } from "node:zlib";
import { preview } from "astro";
import configAstro from "../astro.config.mjs";
import lighthouse, { desktopConfig } from "lighthouse";
import puppeteer from "puppeteer-core";
import { testarDial } from "./testar-dial.mjs";

const raiz = fileURLToPath(new URL("..", import.meta.url));
const dist = join(raiz, "dist");
const saida = join(raiz, ".tmp/verificar");
const LIMITE_KB = { js: 30, css: 20, html: 30 }; // gzip, por página
const NOTA_MINIMA = { performance: 90, accessibility: 90 };
const TELAS = { desktop: [1440, 900], celular: [390, 844] };

let falhou = false;
function relatar(nome, ok, detalhe = "") {
  if (!ok) falhou = true;
  console.log(`${ok ? "ok   " : "FALHA"} ${nome}${detalhe && `: ${detalhe}`}`);
}
function npm(script) {
  return new Promise((resolve) => {
    const p = spawn("npm", ["run", "-s", script], { cwd: raiz });
    let texto = "";
    p.stdout.on("data", (d) => (texto += d));
    p.stderr.on("data", (d) => (texto += d));
    p.on("close", (codigo) => {
      relatar(script, codigo === 0, codigo === 0 ? "" : `\n${texto.trim()}`);
      resolve(codigo === 0);
    });
  });
}

mkdirSync(saida, { recursive: true });
await Promise.all(["formato", "validar", "teste"].map(npm));
await npm("tipos");
if (!(await npm("build"))) process.exit(1);

const paginas = readdirSync(dist, { recursive: true })
  .filter((f) => f.endsWith(".html"))
  .map((f) => ({
    url: "/" + f.replace(/(^|\/)index\.html$/, "$1"),
    html: readFileSync(join(dist, f), "utf8"),
  }));
const noDist = (caminho) => {
  const local = join(dist, decodeURIComponent(caminho));
  return [local, `${local}.html`, join(local, "index.html")].find(
    (f) => existsSync(f) && !f.endsWith("/"),
  );
};

// Orçamento e links
// Endereços do próprio site valem pelo build: a página pode não estar no ar.
const proprio = new URL(configAstro.site).host;
const externos = new Set();
for (const { url, html } of paginas) {
  const kb = { js: 0, css: 0, html: gzipSync(html).length / 1024 };
  const contados = new Set();
  // Conta também os módulos importados; import() dinâmico fica de fora.
  const somar = (tipo, arquivo) => {
    if (contados.has(arquivo)) return;
    contados.add(arquivo);
    const conteudo = readFileSync(arquivo);
    kb[tipo] += gzipSync(conteudo).length / 1024;
    if (tipo !== "js") return;
    for (const [, modulo] of conteudo
      .toString()
      .matchAll(/(?:from|import)\s*["'](\.[^"']+)["']/g))
      somar("js", join(dirname(arquivo), modulo));
  };
  for (const [, , endereco] of html.matchAll(
    /\s(href|src|component-url|renderer-url)="([^"]+)"/g,
  )) {
    if (/^(data|mailto|tel):/.test(endereco)) continue;
    const alvo = new URL(
      endereco.replaceAll("&amp;", "&"),
      `https://local${url}`,
    );
    if (alvo.host !== "local" && alvo.host !== proprio) {
      externos.add(alvo.href.split("#")[0]);
      continue;
    }
    const arquivo = noDist(alvo.pathname);
    if (!arquivo) {
      relatar(`link em ${url}`, false, `${endereco} não existe`);
      continue;
    }
    const tipo = /\.(js|css)$/.exec(arquivo)?.[1];
    if (tipo) somar(tipo, arquivo);
  }
  const resumo = Object.entries(kb).map(([t, v]) => `${t} ${v.toFixed(1)} KB`);
  relatar(
    `orçamento ${url}`,
    Object.entries(kb).every(([t, v]) => v <= LIMITE_KB[t]),
    resumo.join(", "),
  );
}
const conferirExternos = Promise.all(
  [...externos].map(async (url) => {
    try {
      const r = await fetch(url, { signal: AbortSignal.timeout(15000) });
      await r.body?.cancel();
      // Alguns sites (LinkedIn) recusam robôs: só 404 e 410 provam link quebrado.
      const quebrado = r.status === 404 || r.status === 410;
      relatar(
        `link ${url}`,
        !quebrado,
        r.ok ? "" : `HTTP ${r.status}${quebrado ? "" : ", conferir à mão"}`,
      );
    } catch (e) {
      relatar(`link ${url}`, false, e.message);
    }
  }),
);

const servidor = await preview({
  root: raiz,
  logLevel: "error",
  server: { port: 4329 },
});
const navegador = await puppeteer.launch({
  executablePath: process.env.CHROMIUM ?? "/usr/bin/chromium",
  protocolTimeout: 30000,
});
try {
  const base = `http://localhost:${servidor.port}`;
  // Uma aba por vez: capturas simultâneas travam o Chromium.
  for (const { url } of paginas) {
    for (const [tela, [width, height]] of Object.entries(TELAS)) {
      const aba = await navegador.newPage();
      const erros = [];
      aba.on("pageerror", (e) => erros.push(e.message));
      aba.on("console", (m) => m.type() === "error" && erros.push(m.text()));
      await aba.setViewport({ width, height, isMobile: tela === "celular" });
      await aba.goto(base + url, { waitUntil: "load" });
      // Compara com a tela, não com innerWidth, que cresce com o conteúdo.
      const sobra = await aba.evaluate(
        (largura) => document.documentElement.scrollWidth - largura,
        width,
      );
      if (sobra > 0) erros.push(`rolagem horizontal de ${sobra}px`);
      const nome = url.replaceAll("/", "_").replace(/^_|_$/g, "") || "inicio";
      await aba.screenshot({
        path: join(saida, `${nome}-${tela}.png`),
        fullPage: true,
      });
      await aba.close();
      relatar(`tela ${url} ${tela}`, !erros.length, erros.join("; "));
    }
  }
  for (const [tela, [width, height]] of Object.entries(TELAS)) {
    try {
      await testarDial(navegador, base, { width, height });
      relatar(`dial ${tela}`, true);
    } catch (e) {
      relatar(`dial ${tela}`, false, e.message);
    }
  }
  await conferirExternos;

  // Um por vez: medições simultâneas distorcem a nota de desempenho.
  const porta = Number(new URL(navegador.wsEndpoint()).port);
  const alvos = process.argv.includes("--todas")
    ? paginas
    : paginas.filter((p) => ["/", "/simples/"].includes(p.url));
  for (const { url } of alvos) {
    for (const [tela, config] of [
      ["celular", undefined],
      ["desktop", desktopConfig],
    ]) {
      const { lhr } = await lighthouse(
        base + url,
        {
          port: porta,
          logLevel: "error",
          onlyCategories: Object.keys(NOTA_MINIMA),
        },
        config,
      );
      const notas = Object.entries(NOTA_MINIMA).map(([c, minimo]) => {
        const nota = Math.round((lhr.categories[c].score ?? 0) * 100);
        return { c, nota, ok: nota >= minimo };
      });
      relatar(
        `lighthouse ${url} ${tela}`,
        notas.every((n) => n.ok),
        notas.map((n) => `${n.c} ${n.nota}`).join(", "),
      );
    }
  }
} finally {
  await navegador.close();
  await servidor.stop();
}
console.log(`Capturas em ${saida}`);
process.exit(falhou ? 1 : 0);
