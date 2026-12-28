// Testa o dial no navegador: clique, arrasto, teclado, voltar e sem JavaScript.
import assert from "node:assert/strict";

const estado = (aba) =>
  aba.evaluate(() => ({
    url: location.pathname,
    estacao: document.documentElement.dataset.estacao,
    p: Number(document.documentElement.style.getPropertyValue("--p")),
    marcados: [...document.querySelectorAll(".trilho a[aria-current]")].map(
      (a) => a.dataset.estacao,
    ),
    perto: document.querySelectorAll("[data-perto]").length,
    titulo: document.querySelector("h1").textContent,
    mesmoDial: document.querySelector(".trilho").dataset.teste === "1",
  }));

async function chegar(aba, url, estacao) {
  await aba.waitForFunction(
    (u, e) =>
      location.pathname === u &&
      document.documentElement.dataset.estacao === e &&
      document.querySelector(".trilho a[aria-current]")?.dataset.estacao === e,
    { timeout: 5000 },
    url,
    estacao,
  );
  const s = await estado(aba);
  assert.deepEqual(s.marcados, [estacao], "só a estação atual fica marcada");
  assert.equal(s.perto, 0);
  assert.ok(s.mesmoDial, "o dial persiste entre as páginas");
  return s;
}

export async function testarDial(navegador, base, viewport) {
  const contexto = await navegador.createBrowserContext();
  const aba = await contexto.newPage();
  const erros = [];
  aba.on("pageerror", (e) => erros.push(e.message));
  await aba.setViewport(viewport);
  await aba.goto(base, { waitUntil: "load" });
  await aba.$eval(".trilho", (t) => (t.dataset.teste = "1"));
  const centro = async (id) => {
    const caixa = await (
      await aba.$(`.trilho a[data-estacao="${id}"]`)
    ).boundingBox();
    return [caixa.x + caixa.width / 2, caixa.y + caixa.height / 2];
  };

  // Clique
  await aba.mouse.click(...(await centro("individuais")));
  const clique = await chegar(aba, "/individuais/", "individuais");
  assert.equal(clique.titulo, "Projetos individuais");

  // Arrasto pela escala: solta entre estações e vai para a mais próxima.
  const trilho = await (await aba.$(".trilho")).boundingBox();
  const x = (p) => trilho.x + trilho.width * p;
  const y = trilho.y + 12;
  await aba.mouse.move(x(0.3), y);
  await aba.mouse.down();
  await aba.mouse.move(x(0.66), y, { steps: 6 });
  const meio = await estado(aba);
  assert.ok(Math.abs(meio.p - 0.66) < 0.01, "o ponteiro segue o mouse");
  assert.equal(meio.estacao, "academicos", "a cena muda durante o arrasto");
  assert.equal(meio.url, "/individuais/", "a página só muda ao soltar");
  await aba.mouse.up();
  await chegar(aba, "/academicos/", "academicos");

  // Arrasto que começa e termina no mesmo lugar não navega.
  const [cx, cy] = await centro("academicos");
  await aba.mouse.move(cx, cy);
  await aba.mouse.down();
  await aba.mouse.move(cx + 20, cy, { steps: 3 });
  await aba.mouse.up();
  const parado = await chegar(aba, "/academicos/", "academicos");
  assert.ok(Math.abs(parado.p - 0.7) < 0.001, "o ponteiro volta à estação");

  // Teclado
  await aba.focus('.trilho a[data-estacao="academicos"]');
  await aba.keyboard.press("ArrowRight");
  await chegar(aba, "/contato/", "contato");
  assert.equal(
    await aba.evaluate(() => document.activeElement?.dataset?.estacao),
    "contato",
    "o foco acompanha a estação",
  );

  // Voltar
  await aba.goBack();
  await chegar(aba, "/academicos/", "academicos");

  // Modo simples. Links comuns só respondem depois da transição.
  await aba.waitForFunction(
    () => !document.documentElement.matches(":active-view-transition"),
  );
  await Promise.all([aba.waitForNavigation(), aba.click(".modo")]);
  assert.equal(new URL(aba.url()).pathname, "/simples/academicos/");
  assert.equal(await aba.$(".trilho"), null);

  // Sem JavaScript
  await aba.setJavaScriptEnabled(false);
  await aba.goto(base, { waitUntil: "load" });
  await Promise.all([
    aba.waitForNavigation(),
    aba.click('.trilho a[data-estacao="contato"]'),
  ]);
  assert.equal(new URL(aba.url()).pathname, "/contato/");

  assert.deepEqual(erros, []);
  await contexto.close();
}
