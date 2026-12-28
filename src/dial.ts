// Sintonia por arrasto e pelas setas do teclado. Sem JavaScript, as estações
// continuam sendo links comuns.
import { navigate } from "astro:transitions/client";

const raiz = document.documentElement;
const trilho = document.querySelector<HTMLElement>(".trilho");
const links = [...(trilho?.querySelectorAll("a") ?? [])];
const LIMIAR = 6; // pixels até um toque virar arrasto

const posicaoDe = (a: HTMLAnchorElement) => Number(a.dataset.posicao);
const maisPerto = (p: number) =>
  links.reduce((a, b) =>
    Math.abs(posicaoDe(b) - p) < Math.abs(posicaoDe(a) - p) ? b : a,
  );

function sintonizar(p: number, link: HTMLAnchorElement) {
  raiz.style.setProperty("--p", String(p));
  raiz.dataset.estacao = link.dataset.estacao;
  for (const a of links) a.toggleAttribute("data-perto", a === link);
  // O som, se estiver ligado, chia conforme a distância até a estação.
  document.dispatchEvent(
    new CustomEvent("sintonia", { detail: Math.abs(p - posicaoDe(link)) }),
  );
}

function marcarAtual() {
  for (const a of links) {
    a.removeAttribute("data-perto");
    if (a.pathname === location.pathname)
      a.setAttribute("aria-current", "page");
    else a.removeAttribute("aria-current");
  }
}

if (trilho && links.length) {
  let inicio: number | null = null;
  let arrastou = false;

  const posicaoEm = (x: number) => {
    const r = trilho.getBoundingClientRect();
    return Math.min(1, Math.max(0, (x - r.left) / r.width));
  };
  const terminar = (link: HTMLAnchorElement) => {
    inicio = null;
    raiz.classList.remove("arrastando");
    sintonizar(posicaoDe(link), link);
    if (link.pathname !== location.pathname) navigate(link.href);
    else marcarAtual();
  };

  // Pela posição, e não pelo alvo: durante a transição entre páginas o
  // navegador entrega todos os toques ao <html>.
  addEventListener("pointerdown", (e) => {
    const r = trilho.getBoundingClientRect();
    const dentro =
      e.clientX >= r.left &&
      e.clientX <= r.right &&
      e.clientY >= r.top &&
      e.clientY <= r.bottom;
    if (e.button !== 0 || !dentro) return;
    inicio = e.clientX;
    arrastou = false;
  });
  addEventListener("pointermove", (e) => {
    if (inicio === null) return;
    if (!arrastou && Math.abs(e.clientX - inicio) < LIMIAR) return;
    arrastou = true;
    raiz.classList.add("arrastando");
    const p = posicaoEm(e.clientX);
    sintonizar(p, maisPerto(p));
  });
  addEventListener("pointerup", (e) => {
    if (inicio === null) return;
    const noLink = e.target instanceof Element && e.target.closest("a");
    if (arrastou || !noLink) terminar(maisPerto(posicaoEm(e.clientX)));
    else inicio = null;
  });
  // O navegador cancela o gesto quando ele vira rolagem da página.
  addEventListener("pointercancel", () => {
    if (inicio === null) return;
    const atual = links.find((a) => a.pathname === location.pathname);
    if (arrastou && atual) terminar(atual);
    inicio = null;
  });
  trilho.addEventListener("dragstart", (e) => e.preventDefault());
  trilho.addEventListener(
    "click",
    (e) => {
      if (!arrastou) return;
      e.preventDefault();
      e.stopPropagation();
      arrastou = false;
    },
    true,
  );
  trilho.addEventListener("keydown", (e) => {
    const passo = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    const i = links.indexOf(document.activeElement as HTMLAnchorElement);
    const destino = passo && i >= 0 && links[i + passo];
    if (!destino) return;
    e.preventDefault();
    destino.focus();
    navigate(destino.href);
  });
  document.addEventListener("astro:after-swap", marcarAtual);
}
