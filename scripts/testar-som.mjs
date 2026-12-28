// Testa o som no navegador, medindo o que chega à saída de áudio: começa
// desligado, liga no clique, sobrevive à troca de página, chia entre estações
// e responde ao volume e ao teclado.
import assert from "node:assert/strict";
import puppeteer from "puppeteer-core";

const dormir = (ms) => new Promise((r) => setTimeout(r, ms));

export async function testarSom(base, executablePath) {
  const navegador = await puppeteer.launch({
    executablePath,
    protocolTimeout: 30000,
    args: ["--mute-audio"],
  });
  try {
    const aba = await navegador.newPage();
    const erros = [];
    const arquivos = [];
    aba.on("pageerror", (e) => erros.push(e.message));
    aba.on("request", (r) => arquivos.push(new URL(r.url()).pathname));
    const baixou = () => arquivos.some((a) => /\.wasm$/.test(a));
    await aba.evaluateOnNewDocument(() => {
      // Escuta tudo que é ligado à saída.
      const ligar = AudioNode.prototype.connect;
      AudioNode.prototype.connect = function (destino, ...resto) {
        if (destino instanceof AudioDestinationNode) {
          window.escuta = new AnalyserNode(this.context, {
            fftSize: 32768,
            smoothingTimeConstant: 0,
          });
          ligar.call(this, window.escuta);
        }
        return ligar.call(this, destino, ...resto);
      };
      window.nivel = () => {
        if (!window.escuta) return 0;
        const x = new Float32Array(16384); // um terço de segundo
        window.escuta.getFloatTimeDomainData(x);
        return Math.sqrt(x.reduce((s, v) => s + v * v, 0) / x.length);
      };
    });
    await aba.setViewport({ width: 1280, height: 800 });
    await aba.goto(base, { waitUntil: "load" });
    const nivel = () => aba.evaluate(() => window.nivel());
    const texto = () => aba.$eval(".ligar", (b) => b.textContent.trim());
    const visivel = (s) => aba.$eval(s, (e) => e.checkVisibility());
    const estavel = () =>
      aba.waitForFunction(
        () => !document.documentElement.matches(":active-view-transition"),
      );

    await dormir(400);
    assert.equal(await texto(), "Ligar som");
    assert.equal(await nivel(), 0, "começa sem som");
    assert.ok(!baixou(), "nada é baixado antes do clique");
    assert.ok(!(await visivel(".volume")) && !(await visivel(".teclado")));

    await aba.click(".ligar");
    await aba.waitForFunction(() => window.nivel() > 0.02, { timeout: 8000 });
    assert.equal(await texto(), "Desligar");
    assert.ok((await visivel(".volume")) && (await visivel(".abrir-teclado")));

    // Troca de página: o mesmo som continua.
    await aba.evaluate(() => (window.mesma = window.escuta));
    await aba.click('.trilho a[data-estacao="contato"]');
    await aba.waitForFunction(() => location.pathname === "/contato/");
    await estavel();
    await dormir(1200);
    assert.ok((await nivel()) > 0.015, "o som atravessa a troca de página");
    assert.ok(await aba.evaluate(() => window.mesma === window.escuta));

    // Entre estações: chiado. Agudos fortes, que Contato não tem.
    const agudos = () =>
      aba.evaluate(() => {
        const f = new Float32Array(window.escuta.frequencyBinCount);
        window.escuta.getFloatFrequencyData(f);
        const hz = window.escuta.context.sampleRate / window.escuta.fftSize;
        const parte = f.slice(6000 / hz, 9000 / hz);
        return parte.reduce((a, b) => a + b, 0) / parte.length;
      });
    const limpo = await agudos();
    const trilho = await (await aba.$(".trilho")).boundingBox();
    const y = trilho.y + 12;
    await aba.mouse.move(trilho.x + trilho.width * 0.9, y);
    await aba.mouse.down();
    await aba.mouse.move(trilho.x + trilho.width * 0.82, y, { steps: 4 });
    await dormir(1200);
    const chiado = await agudos();
    assert.ok(chiado > limpo + 12, `chiado ${chiado} contra ${limpo} dB`);
    await aba.mouse.up();
    await estavel();
    await dormir(1200);
    assert.ok((await agudos()) < chiado - 8, "o chiado some na estação");

    // Volume no mínimo: silêncio. O teclado também obedece.
    const ajustar = (v) =>
      aba.$eval(
        ".volume",
        (e, v) => {
          e.value = v;
          e.dispatchEvent(new Event("input"));
          e.dispatchEvent(new Event("change"));
        },
        v,
      );
    await ajustar(0);
    await dormir(900);
    assert.ok((await nivel()) < 1e-3, "volume zero");
    await ajustar(80);
    assert.equal(
      await aba.evaluate(() => localStorage.getItem("volume")),
      "80",
    );

    // Teclado: mouse, letras e setas.
    const soando = () =>
      aba.$$eval("[data-soando]", (t) => t.map((e) => e.ariaLabel));
    await aba.keyboard.down("a");
    assert.deepEqual(await soando(), [], "fechado, as letras não tocam");
    await aba.keyboard.up("a");
    await aba.click(".abrir-teclado");
    assert.ok(await visivel(".teclado"));
    assert.equal(
      await aba.$eval(".abrir-teclado", (b) => b.ariaExpanded),
      "true",
    );
    await aba.keyboard.down("a");
    await aba.keyboard.down("d");
    assert.deepEqual(await soando(), ["dó", "mi"], "acorde pelas letras");
    await aba.keyboard.up("a");
    await aba.keyboard.up("d");
    assert.deepEqual(await soando(), []);
    const caixa = await (await aba.$(".branca:nth-of-type(6)")).boundingBox();
    await aba.mouse.move(caixa.x + 20, caixa.y + caixa.height - 12);
    await aba.mouse.down();
    assert.deepEqual(await soando(), ["fá"]);
    await aba.mouse.move(
      caixa.x + 20 + caixa.width,
      caixa.y + caixa.height - 12,
    );
    assert.deepEqual(await soando(), ["sol"], "deslizar troca de nota");
    await aba.mouse.up();
    assert.deepEqual(await soando(), []);
    await aba.focus(".teclado button");
    await aba.keyboard.press("ArrowRight");
    await aba.keyboard.down("Enter");
    assert.deepEqual(await soando(), ["dó sustenido"]);
    await aba.keyboard.up("Enter");

    // Desligar: silêncio e áudio suspenso, sem gastar processador.
    await aba.click(".ligar");
    await dormir(900);
    assert.equal(await texto(), "Ligar som");
    assert.equal(
      await aba.evaluate(() => window.escuta.context.state),
      "suspended",
    );
    assert.ok(!(await visivel(".teclado")));
    await aba.click(".ligar");
    await aba.waitForFunction(() => window.nivel() > 0.015, { timeout: 5000 });
    assert.deepEqual(erros, []);
  } finally {
    await navegador.close();
  }
}
