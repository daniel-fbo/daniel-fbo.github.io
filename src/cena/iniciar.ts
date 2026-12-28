// Decide se a cena em WebGL entra. O desenho em SVG já está na página e
// continua valendo quando ela não entra: sem WebGL 2, com movimento reduzido,
// com economia de dados ou em placa de vídeo emulada.
import { controle } from "../controle";

/** Nos testes, `cena = sempre` aceita placa emulada. */
function forcada() {
  try {
    return localStorage.getItem("cena") === "sempre";
  } catch {
    return false;
  }
}

/** Contexto WebGL 2 pronto para a cena, ou null se o aparelho não aguentar. */
function criarContexto(forcar: boolean) {
  const rede = (navigator as { connection?: { saveData?: boolean } })
    .connection;
  if (rede?.saveData) return null;
  const contexto = document.createElement("canvas").getContext("webgl2", {
    alpha: true,
    antialias: true,
    powerPreference: "low-power",
    failIfMajorPerformanceCaveat: !forcar,
  });
  if (!contexto || forcar) return contexto;
  // Nem todo navegador avisa que a placa é emulada: o nome dela entrega.
  const info = contexto.getExtension("WEBGL_debug_renderer_info");
  const placa = String(
    contexto.getParameter(
      info ? info.UNMASKED_RENDERER_WEBGL : contexto.RENDERER,
    ),
  );
  if (!/swiftshader|llvmpipe|software|basic render/i.test(placa))
    return contexto;
  contexto.getExtension("WEBGL_lose_context")?.loseContext();
  return null;
}

const recipiente = document.querySelector<HTMLElement>(".cena");
const reduzido = matchMedia("(prefers-reduced-motion: reduce)");

async function iniciar() {
  if (!recipiente || reduzido.matches) return;
  const forcar = forcada();
  const contexto = criarContexto(forcar);
  if (!contexto) return;
  const { criarCena } = await import("./cena");
  const cena = await criarCena(recipiente, contexto, {
    exigente: !forcar,
    aoEncerrar: () => {
      controle.pausarCena = null;
      controle.atualizar();
    },
  });
  controle.pausarCena = cena.pausar;
  controle.atualizar();
  reduzido.addEventListener("change", () => {
    if (reduzido.matches) cena.encerrar();
  });
}

// Só depois do conteúdo carregado e com o navegador livre.
const agendar = () =>
  "requestIdleCallback" in window
    ? requestIdleCallback(() => void iniciar(), { timeout: 3000 })
    : setTimeout(() => void iniciar(), 300);
if (document.readyState === "complete") agendar();
else addEventListener("load", agendar, { once: true });
