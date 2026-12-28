import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { DIGITAL, WASM, digitalDasFontes } from "../scripts/compilar-som.mjs";

const testes = fileURLToPath(new URL("../dsp/testes.cpp", import.meta.url));
const semCompilador = spawnSync("g++", ["--version"]).error
  ? "g++ não instalado"
  : false;

test("o motor em C++ passa nos testes nativos", { skip: semCompilador }, () => {
  const pasta = mkdtempSync(join(tmpdir(), "som-"));
  try {
    const programa = join(pasta, "testes");
    const opcoes = "-std=c++20 -O2 -Wall -Wextra -Werror -pthread".split(" ");
    execFileSync("g++", [...opcoes, testes, "-o", programa]);
    const r = spawnSync(programa, { encoding: "utf8" });
    assert.equal(r.status, 0, r.stdout);
  } finally {
    rmSync(pasta, { recursive: true });
  }
});

test("o radio.wasm corresponde às fontes em dsp/", () => {
  assert.equal(
    readFileSync(DIGITAL, "utf8").trim(),
    digitalDasFontes(),
    "rode: npm run som",
  );
});

test("o WebAssembly toca sozinho e com folga", async () => {
  const modulo = await WebAssembly.compile(readFileSync(WASM));
  assert.deepEqual(WebAssembly.Module.imports(modulo), []);
  const { exports: motor } = await WebAssembly.instantiate(modulo);
  motor._initialize();
  const saida = motor.iniciar(48000);
  const bloco = new Float32Array(motor.memory.buffer, saida, 256);
  const tocar = (segundos) => {
    let pico = 0;
    for (let i = 0; i < (segundos * 48000) / 128; i++) {
      motor.processar(128);
      for (const v of bloco) pico = Math.max(pico, Math.abs(v));
    }
    return pico;
  };
  assert.equal(tocar(0.5), 0, "começa em silêncio");
  motor.volume(1);
  const inicio = performance.now();
  const pico = tocar(10);
  const vezes = 10000 / (performance.now() - inicio);
  assert.ok(pico > 0.2 && pico <= 1, `pico ${pico}`);
  assert.ok(vezes > 5, `só ${vezes.toFixed(1)}x mais rápido que o tempo real`);
});
