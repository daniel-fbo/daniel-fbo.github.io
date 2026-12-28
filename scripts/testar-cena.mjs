// Testa a cena em WebGL: quando entra, quando não entra, pausa, persistência
// e contraste do texto sobre o mar em movimento.
import assert from "node:assert/strict";
import puppeteer from "puppeteer-core";

const viva = ".cena[data-viva] canvas";
const dormir = (ms) => new Promise((r) => setTimeout(r, ms));

async function abrir(navegador, url, { lembrete, reduzido, tela } = {}) {
  const contexto = await navegador.createBrowserContext();
  const aba = await contexto.newPage();
  const erros = [];
  const arquivos = [];
  aba.on("pageerror", (e) => erros.push(e.message));
  aba.on("request", (r) => arquivos.push(r.url()));
  if (lembrete)
    await aba.evaluateOnNewDocument((v) => {
      if (!localStorage.getItem("cena")) localStorage.setItem("cena", v);
      const pedir = window.requestAnimationFrame;
      window.quadros = 0;
      window.requestAnimationFrame = (f) => (window.quadros++, pedir(f));
    }, lembrete);
  if (reduzido)
    await aba.emulateMediaFeatures([
      { name: "prefers-reduced-motion", value: "reduce" },
    ]);
  await aba.setViewport(tela ?? { width: 1280, height: 800 });
  await aba.goto(url, { waitUntil: "load" });
  return { aba, contexto, erros, arquivos };
}

const rotulo = (aba) =>
  aba.$eval(".tocar", (b) => b.checkVisibility() && b.ariaLabel);

async function semCena(navegador, url, opcoes) {
  const { aba, contexto, erros, arquivos } = await abrir(
    navegador,
    url,
    opcoes,
  );
  await dormir(1500);
  assert.equal(await aba.$(viva), null, "a cena não deveria entrar");
  assert.ok(
    !arquivos.some((a) => /\/cena\./.test(a)),
    "o Three.js não deveria ser baixado",
  );
  assert.ok(await aba.$eval(".cidade", (e) => e.checkVisibility()));
  assert.equal(await rotulo(aba), "Ligar som", "o botão serve só ao som");
  assert.deepEqual(erros, []);
  await contexto.close();
}

/** Menor contraste entre cada texto e os pixels atrás dele. */
async function contrastes(aba) {
  const textos = await aba.evaluate(() => {
    const vistos = [];
    const andar = document.createTreeWalker(document.body, 4);
    while (andar.nextNode()) {
      const no = andar.currentNode;
      const pai = no.parentElement;
      if (
        !no.data.trim() ||
        pai.closest("script, style, .pular, .astro-route-announcer")
      )
        continue;
      const faixa = document.createRange();
      faixa.selectNodeContents(no);
      for (const r of faixa.getClientRects())
        if (r.width > 1 && r.bottom < innerHeight && r.top >= 0)
          vistos.push({
            texto: no.data.trim().slice(0, 30),
            cor: getComputedStyle(pai).color,
            // Só a área das letras: a caixa inclui folga acima e abaixo.
            caixa: [r.left, r.top + r.height * 0.18, r.width, r.height * 0.7],
          });
    }
    const folha = document.createElement("style");
    folha.id = "sem-texto";
    folha.textContent = `* { color: transparent !important;
      text-decoration-color: transparent !important; }`;
    document.head.append(folha);
    return vistos;
  });
  await dormir(100);
  const foto = await aba.screenshot({ encoding: "base64" });
  const piores = await aba.evaluate(
    async (foto, textos) => {
      document.querySelector("#sem-texto").remove();
      const bytes = Uint8Array.from(atob(foto), (c) => c.charCodeAt(0));
      const imagem = await createImageBitmap(new Blob([bytes]));
      const tela = new OffscreenCanvas(imagem.width, imagem.height);
      const c = tela.getContext("2d");
      c.drawImage(imagem, 0, 0);
      const escala = imagem.width / innerWidth;
      const luz = (r, g, b) => {
        const [x, y, z] = [r, g, b]
          .map((v) => v / 255)
          .map((v) =>
            v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4,
          );
        return 0.2126 * x + 0.7152 * y + 0.0722 * z;
      };
      return textos.map(({ texto, cor, caixa }) => {
        const [x, y, w, h] = caixa.map((v) => Math.round(v * escala));
        const { data } = c.getImageData(x, y, Math.max(w, 1), Math.max(h, 1));
        const l = luz(...cor.match(/[\d.]+/g).map(Number));
        let pior = 21;
        for (let i = 0; i < data.length; i += 4) {
          const f = luz(data[i], data[i + 1], data[i + 2]);
          pior = Math.min(
            pior,
            (Math.max(l, f) + 0.05) / (Math.min(l, f) + 0.05),
          );
        }
        return { texto, pior };
      });
    },
    foto,
    textos,
  );
  return piores.sort((a, b) => a.pior - b.pior);
}

export async function testarCena(base, executablePath) {
  // Navegador próprio: aqui o WebGL emulado precisa estar ligado.
  const navegador = await puppeteer.launch({
    executablePath,
    protocolTimeout: 30000,
    args: [
      "--mute-audio",
      "--enable-unsafe-swiftshader",
      "--use-angle=swiftshader",
    ],
  });
  try {
    await semCena(navegador, base, { reduzido: true, lembrete: "sempre" });
    await semCena(navegador, base); // placa emulada: fica o desenho estático

    const { aba, contexto, erros } = await abrir(navegador, base, {
      lembrete: "sempre",
    });
    await aba.waitForSelector(viva, { timeout: 15000 });
    assert.ok(await aba.$eval(".cidade", (e) => !e.checkVisibility()));
    await aba.$eval(viva, (c) => (c.dataset.teste = "1"));

    // Outra estação: o mesmo canvas continua e o texto segue legível.
    for (const id of ["individuais", "academicos", "contato", "sobre"]) {
      await aba.click(`.trilho a[data-estacao="${id}"]`);
      await aba.waitForFunction(
        (e) =>
          document.querySelector(".trilho a[aria-current]").dataset.estacao ===
            e && !document.documentElement.matches(":active-view-transition"),
        {},
        id,
      );
      await dormir(1200);
      assert.equal(await aba.$eval(viva, (c) => c.dataset.teste), "1");
      const [pior] = await contrastes(aba);
      assert.ok(
        pior.pior >= 4.5,
        `contraste ${pior.pior.toFixed(2)} em "${pior.texto}" (${id})`,
      );
    }

    // Um botão só: o primeiro clique liga o som, e o segundo para tudo.
    const quadrosEm = async (ms) => {
      const antes = await aba.evaluate(() => window.quadros);
      await dormir(ms);
      return (await aba.evaluate(() => window.quadros)) - antes;
    };
    assert.ok((await quadrosEm(500)) > 2, "a cena se move");
    const alternar = async (esperado) => {
      await aba.click(".tocar");
      await aba.waitForFunction(
        (r) => document.querySelector(".tocar").ariaLabel === r,
        { timeout: 8000 },
        esperado,
      );
    };
    assert.equal(await rotulo(aba), "Ligar som");
    await alternar("Pausar som e animação");
    assert.ok((await quadrosEm(500)) > 2, "a cena segue com o som ligado");
    await alternar("Ligar som e animação");
    await dormir(2600); // a cena ainda acomoda luzes e cores ao pausar
    assert.equal(await quadrosEm(500), 0, "a pausa para os quadros");
    await alternar("Pausar som e animação");
    assert.ok((await quadrosEm(500)) > 2, "a cena volta");

    // Aba oculta e cena fora da tela: nada é desenhado.
    const ocultar = (sim) =>
      aba.evaluate((v) => {
        Object.defineProperty(document, "hidden", {
          configurable: true,
          get: () => v,
        });
        document.dispatchEvent(new Event("visibilitychange"));
      }, sim);
    await ocultar(true);
    assert.equal(await quadrosEm(400), 0, "para com a aba oculta");
    await ocultar(false);
    assert.ok((await quadrosEm(500)) > 2, "volta com a aba visível");
    await aba.setViewport({ width: 1280, height: 300 });
    await aba.evaluate(() => scrollTo(0, document.body.scrollHeight));
    await dormir(500);
    assert.equal(await quadrosEm(400), 0, "para fora da tela");
    await aba.evaluate(() => scrollTo(0, 0));

    // Contexto perdido: volta o desenho estático.
    await aba.$eval(viva, (c) =>
      c.getContext("webgl2").getExtension("WEBGL_lose_context").loseContext(),
    );
    await aba.waitForFunction(() => !document.querySelector(".cena canvas"));
    assert.ok(await aba.$eval(".cidade", (e) => e.checkVisibility()));
    assert.equal(await rotulo(aba), "Pausar som");
    assert.deepEqual(erros, []);
    await contexto.close();

    // No celular o dial tem dois andares: confere o contraste também.
    const celular = await abrir(navegador, `${base}/contato/`, {
      lembrete: "sempre",
      tela: { width: 390, height: 844 },
    });
    await celular.aba.waitForSelector(viva, { timeout: 15000 });
    await dormir(800);
    const [pior] = await contrastes(celular.aba);
    assert.ok(
      pior.pior >= 4.5,
      `contraste ${pior.pior.toFixed(2)} em "${pior.texto}" (celular)`,
    );
  } finally {
    await navegador.close();
  }
}
