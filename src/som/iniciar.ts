// O botão de tocar, o volume e o teclado. O áudio começa desligado e nada dele
// é baixado antes do clique. Só o volume fica guardado para a próxima visita.
import { controle } from "../controle";

const raiz = document.documentElement;
const painel = document.querySelector<HTMLElement>(".controles");
const botao = painel?.querySelector<HTMLButtonElement>(".tocar");
const volume = painel?.querySelector<HTMLInputElement>(".volume");
const abrir = painel?.querySelector<HTMLButtonElement>(".abrir-teclado");
const teclado = document.querySelector<HTMLElement>(".teclado");

type Radio = Awaited<ReturnType<typeof import("./radio").criarRadio>>;

if (painel && botao && volume && abrir && teclado) {
  // Sem AudioWorklet, o botão cuida só da animação.
  let comSom = "AudioWorkletNode" in window;
  let contexto: AudioContext | undefined;
  let radio: Radio | undefined;
  let ligado = false;
  let parada = false; // a cena
  let espera = 0; // suspende o áudio depois que o volume chega a zero
  let estacao = raiz.dataset.estacao ?? "";

  try {
    volume.value = localStorage.getItem("volume") ?? volume.value;
  } catch {
    // Sem armazenamento, fica o volume padrão.
  }

  const mostrar = () => {
    const temCena = controle.pausarCena !== null;
    const tocando = comSom ? ligado : !parada;
    const alvo = comSom ? (temCena ? "som e animação" : "som") : "animação";
    const acao = tocando ? "Pausar" : "Ligar";
    // Antes do primeiro clique a cena já se move: o botão só liga o som.
    const rotulo = `${acao} ${tocando || parada ? alvo : "som"}`;
    botao.toggleAttribute("data-tocando", tocando);
    botao.setAttribute("aria-label", rotulo);
    botao.title = rotulo;
    botao.hidden = !comSom && !temCena;
    volume.hidden = abrir.hidden = !ligado;
    if (!ligado) mostrarTeclado(false);
  };
  const mostrarTeclado = (sim: boolean) => {
    soltarTudo();
    teclado.hidden = !sim;
    abrir.setAttribute("aria-expanded", String(sim));
  };
  const aplicarVolume = () => radio?.volume(ligado ? +volume.value / 100 : 0);

  const pausarCena = (sim: boolean) => {
    parada = sim;
    controle.pausarCena?.(sim);
  };

  async function ligar() {
    // Criar e retomar aqui, antes de qualquer espera: os navegadores só
    // liberam o áudio dentro do gesto da pessoa.
    contexto ??= new AudioContext({ latencyHint: "interactive" });
    void contexto.resume();
    if (!radio) {
      const { criarRadio } = await import("./radio");
      radio = await criarRadio(contexto);
    }
    ligado = true;
    radio.sintonizar(estacao, 0);
    aplicarVolume();
  }
  function desligar() {
    ligado = false;
    aplicarVolume();
    espera = window.setTimeout(() => void contexto?.suspend(), 400);
  }

  // Um botão só: tocar liga o som e a cena; pausar para os dois.
  let ocupado = false; // baixando o som
  async function alternar() {
    if (ocupado) return;
    clearTimeout(espera);
    const tocar = comSom ? !ligado : parada;
    pausarCena(!tocar);
    if (comSom && tocar) {
      ocupado = true;
      botao!.setAttribute("aria-busy", "true");
      try {
        await ligar();
      } catch {
        comSom = false; // sem som, o botão continua valendo para a cena
      }
      botao!.removeAttribute("aria-busy");
      ocupado = false;
    } else if (comSom) desligar();
    mostrar();
  }
  controle.atualizar = () => {
    if (parada) controle.pausarCena?.(true);
    mostrar();
  };
  botao.addEventListener("click", () => void alternar());
  abrir.addEventListener("click", () =>
    mostrarTeclado(teclado.hasAttribute("hidden")),
  );
  volume.addEventListener("input", aplicarVolume);
  volume.addEventListener("change", () => {
    try {
      localStorage.setItem("volume", volume.value);
    } catch {
      // A escolha vale só para esta visita.
    }
  });
  // O iPhone interrompe o áudio em ligações e ao trocar de aplicativo.
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) soltarTudo();
    else if (ligado) void contexto?.resume();
  });

  // Sintonia. No arrasto, o dial avisa a distância até a estação; perto dela
  // o som é limpo e no meio do caminho só há chiado.
  document.addEventListener("sintonia", (e) => {
    const distancia = (e as CustomEvent<number>).detail;
    estacao = raiz.dataset.estacao ?? "";
    radio?.sintonizar(
      estacao,
      Math.min(1, Math.max(0, (distancia - 0.015) / 0.05)),
    );
  });
  // Ao clicar numa estação não há caminho: um instante de chiado o sugere.
  let chegada = 0;
  document.addEventListener("astro:after-swap", () => {
    const nova = raiz.dataset.estacao ?? "";
    if (nova === estacao) return;
    estacao = nova;
    radio?.sintonizar(nova, 0.9);
    clearTimeout(chegada);
    chegada = window.setTimeout(() => radio?.sintonizar(estacao, 0), 280);
  });

  // Teclado. Cada origem (um dedo, o mouse, uma tecla) segura uma nota.
  const teclas = [...teclado.querySelectorAll<HTMLButtonElement>("button")];
  const soando = new Map<string | number, HTMLButtonElement>();
  function soltar(origem: string | number) {
    const tecla = soando.get(origem);
    if (!tecla) return;
    soando.delete(origem);
    if ([...soando.values()].includes(tecla)) return;
    tecla.removeAttribute("data-soando");
    radio?.soltar(Number(tecla.dataset.nota));
  }
  function apertar(
    origem: string | number,
    tecla: HTMLButtonElement,
    forca = 0.8,
  ) {
    if (soando.get(origem) === tecla) return;
    soltar(origem);
    soando.set(origem, tecla);
    tecla.setAttribute("data-soando", "");
    radio?.apertar(Number(tecla.dataset.nota), forca);
  }
  function soltarTudo() {
    for (const origem of [...soando.keys()]) soltar(origem);
  }

  // A tecla sob o dedo vem da posição, para deslizar entre teclas funcionar.
  const teclaEm = (e: PointerEvent) =>
    document
      .elementFromPoint(e.clientX, e.clientY)
      ?.closest<HTMLButtonElement>(".teclado button");
  const tocarEm = (e: PointerEvent) => {
    const tecla = teclaEm(e);
    if (!tecla) return soltar(e.pointerId);
    // Como num piano, perto da ponta a tecla soa mais forte.
    const r = tecla.getBoundingClientRect();
    apertar(e.pointerId, tecla, 0.5 + (0.5 * (e.clientY - r.top)) / r.height);
  };
  teclado.addEventListener("pointerdown", (e) => {
    if (e.button !== 0) return;
    // Sem isto, o toque prende o dedo à primeira tecla.
    if (e.target instanceof Element)
      e.target.releasePointerCapture(e.pointerId);
    tocarEm(e);
  });
  addEventListener("pointermove", (e) => {
    if (soando.has(e.pointerId)) tocarEm(e);
  });
  for (const fim of ["pointerup", "pointercancel"] as const)
    addEventListener(fim, (e) => soltar(e.pointerId));
  teclado.addEventListener("contextmenu", (e) => e.preventDefault());

  // Letras do computador, só com o teclado aberto.
  const porLetra = new Map(teclas.map((t) => [t.dataset.tecla, t]));
  addEventListener("keydown", (e) => {
    if (teclado.hidden || e.ctrlKey || e.metaKey || e.altKey) return;
    const i = teclas.indexOf(document.activeElement as HTMLButtonElement);
    const passo = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (i >= 0 && passo) {
      const destino = teclas[i + passo];
      if (!destino) return;
      teclas[i].tabIndex = -1;
      destino.tabIndex = 0;
      destino.focus();
      return e.preventDefault();
    }
    const focada = i >= 0 && (e.key === "Enter" || e.key === " ");
    const tecla = focada ? teclas[i] : porLetra.get(e.code);
    if (!tecla) return;
    if (focada) e.preventDefault(); // espaço rolaria a página
    if (!e.repeat) apertar(e.code, tecla);
  });
  addEventListener("keyup", (e) => soltar(e.code));
  addEventListener("blur", soltarTudo);

  mostrar();
}
