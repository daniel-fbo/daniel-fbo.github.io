// Compila o sintetizador (dsp/) para WebAssembly. O resultado fica no Git: o
// deploy não precisa do Emscripten. A impressão digital das fontes, ao lado,
// deixa o teste acusar um .wasm desatualizado.
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const raiz = fileURLToPath(new URL("..", import.meta.url));
export const WASM = `${raiz}src/som/radio.wasm`;
export const DIGITAL = `${WASM}.sha256`;

export function digitalDasFontes() {
  const soma = createHash("sha256");
  for (const f of readdirSync(`${raiz}dsp`).sort())
    if (f !== "testes.cpp")
      soma.update(f).update(readFileSync(`${raiz}dsp/${f}`));
  return soma.digest("hex");
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const padrao = "/usr/lib/emscripten/emcc";
  const emcc = process.env.EMCC ?? (existsSync(padrao) ? padrao : "emcc");
  execFileSync(
    emcc,
    [
      ..."-std=c++20 -O3 -fno-exceptions -fno-rtti -Wall -Wextra".split(" "),
      // Sem JavaScript de apoio, sem alocação e com memória fixa de 2 MB.
      ..."-sSTANDALONE_WASM -sSUPPORT_LONGJMP=0 -sMALLOC=none".split(" "),
      ..."-sINITIAL_MEMORY=2MB -sSTACK_SIZE=64KB --no-entry".split(" "),
      `${raiz}dsp/wasm.cpp`,
      "-o",
      WASM,
    ],
    { stdio: "inherit" },
  );
  writeFileSync(DIGITAL, `${digitalDasFontes()}\n`);
  console.log(
    `radio.wasm: ${(readFileSync(WASM).length / 1024).toFixed(1)} KB`,
  );
}
