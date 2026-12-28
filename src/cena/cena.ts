// Cena em tempo real do modo completo. O DOM continua mandando: horizonte,
// posição da fruta e cores são lidos do CSS, então a cena e o desenho estático
// nunca se desencontram.
import {
  BoxGeometry,
  BufferGeometry,
  CanvasTexture,
  Color,
  ColorManagement,
  CustomBlending,
  DoubleSide,
  Float32BufferAttribute,
  GreaterDepth,
  InstancedBufferAttribute,
  InstancedMesh,
  LessDepth,
  LinearSRGBColorSpace,
  Matrix4,
  Mesh,
  NoBlending,
  OneFactor,
  OneMinusSrcAlphaFactor,
  PerspectiveCamera,
  PlaneGeometry,
  Scene,
  ShaderMaterial,
  Shape,
  ShapeGeometry,
  Vector2,
  Vector3,
  WebGLRenderer,
} from "three";
import { som } from "../som/nivel";
import * as glsl from "./shaders";

ColorManagement.enabled = false;

const CORES = {
  uCeu1: "--ceu1",
  uCeu2: "--ceu2",
  uCeu3: "--ceu3",
  uMorro: "--morro",
  uCasa: "--casa",
  uFruta: "--fruta",
  uMar: "--mar",
  uLuz: "--luz",
  uClaro: "--claro",
} as const;
const ESTRELAS: Record<string, number> = {
  individuais: 0.25,
  coletivos: 0.6,
  academicos: 1,
};
const DISTANCIA = 600; // da câmera até a cidade
const PASSEIO = 70; // quanto a câmera anda de uma ponta à outra do dial
const ACOMODAR = 2300; // ms de quadros depois de trocar de estação

const SILENCIO = { grave: 0, medio: 0, agudo: 0 };

interface Opcoes {
  /** Encerra a cena se o aparelho não der conta. */
  exigente: boolean;
  aoEncerrar: () => void;
}

function sorteador(semente: number) {
  return () => (semente = (semente * 16807) % 2147483647) / 2147483647;
}

/** Máscara do emblema: vermelho fruta e antena, verde folhas, azul interior. */
function mascaraDoEmblema(svg: SVGElement) {
  const lado = 512;
  const tela = document.createElement("canvas");
  tela.width = tela.height = lado;
  const c = tela.getContext("2d")!;
  c.scale(lado / 64, lado / 64);
  c.globalCompositeOperation = "lighter";
  c.lineCap = "round";
  c.lineWidth = 2.8;
  const caminho = (classe: string) =>
    new Path2D(svg.querySelector(classe)!.getAttribute("d")!);
  c.strokeStyle = "#f00";
  c.stroke(caminho(".e-antena"));
  c.fillStyle = "#f00";
  c.fill(caminho(".e-fruta"));
  c.fillStyle = "#00f";
  c.fill(caminho(".e-fruta"));
  c.fillStyle = "#0f0";
  c.fill(caminho(".e-folha"));
  return new CanvasTexture(tela);
}

function morro(altura: (x: number) => number) {
  const forma = new Shape();
  forma.moveTo(-1400, 0);
  for (let x = -1400; x <= 1400; x += 20) forma.lineTo(x, altura(x));
  forma.lineTo(1400, 0);
  return new ShapeGeometry(forma);
}

/** Telhado de duas águas, de base 1 x 1 e altura 1. */
function telhado() {
  const g = new BufferGeometry();
  const [a, b, c, d] = [-0.5, 0.5, 0.5, -0.5];
  // prettier-ignore
  g.setAttribute("position", new Float32BufferAttribute([
    a,0,b, b,0,b, 0,1,b,
    a,0,d, 0,1,d, b,0,d,
    a,0,d, a,0,c, 0,1,c, a,0,d, 0,1,c, 0,1,d,
    b,0,d, 0,1,d, 0,1,c, b,0,d, 0,1,c, b,0,c,
  ], 3));
  g.computeVertexNormals();
  return g;
}

/** Torre da rádio, feita de barras finas. */
function torre() {
  const pontos: number[] = [];
  const barra = (x1: number, y1: number, x2: number, y2: number, e = 0.45) => {
    const n = new Vector2(y1 - y2, x2 - x1).normalize().multiplyScalar(e);
    // prettier-ignore
    pontos.push(
      x1-n.x,y1-n.y,0, x2-n.x,y2-n.y,0, x2+n.x,y2+n.y,0,
      x1-n.x,y1-n.y,0, x2+n.x,y2+n.y,0, x1+n.x,y1+n.y,0,
    );
  };
  const meia = (y: number) => 5 * (1 - y / 42);
  barra(-5, 0, 0, 42);
  barra(5, 0, 0, 42);
  barra(0, 42, 0, 50);
  const niveis = [8, 17, 25, 32];
  niveis.forEach((y, i) => {
    barra(-meia(y), y, meia(y), y);
    const z = niveis[i + 1];
    if (!z) return;
    barra(-meia(y), y, meia(z), z, 0.3);
    barra(meia(y), y, -meia(z), z, 0.3);
  });
  const g = new BufferGeometry();
  g.setAttribute("position", new Float32BufferAttribute(pontos, 3));
  return g;
}

/** Devolve o controle ao navegador, para a página não travar na montagem. */
const ceder = () => new Promise<void>((pronto) => setTimeout(pronto));

export async function criarCena(
  recipiente: HTMLElement,
  contexto: WebGL2RenderingContext,
  opcoes: Opcoes,
) {
  const raiz = document.documentElement;
  const astro = recipiente.querySelector<HTMLElement>(".astro")!;
  const dial = document.querySelector<HTMLElement>(".horizonte")!;
  await ceder();
  const renderizador = new WebGLRenderer({
    canvas: contexto.canvas as HTMLCanvasElement,
    context: contexto,
  });
  renderizador.outputColorSpace = LinearSRGBColorSpace;
  const tela = renderizador.domElement;
  tela.setAttribute("aria-hidden", "true");

  const u = {
    uTela: { value: new Vector2(1, 1) },
    uHorizonte: { value: 1 },
    uDial: { value: 1 },
    uTempo: { value: 0 },
    uPasso: { value: 1 },
    uEstrelas: { value: 0 },
    uLuzes: { value: 0 },
    uSom: { value: new Vector3() }, // graves, médios e agudos, de 0 a 1
    uAstro: { value: new Vector3() },
    uEmblema: { value: mascaraDoEmblema(astro.querySelector("svg")!) },
    ...(Object.fromEntries(
      Object.keys(CORES).map((k) => [k, { value: new Color() }]),
    ) as Record<keyof typeof CORES, { value: Color }>),
  };

  await ceder();
  const cena = new Scene();
  const camera = new PerspectiveCamera(50, 1, 10, 3000);
  camera.position.y = 1.2;
  const sorteio = sorteador(11);

  const fundo = new Mesh(
    new PlaneGeometry(2, 2),
    new ShaderMaterial({
      uniforms: u,
      vertexShader: glsl.FUNDO_VERT,
      fragmentShader: glsl.FUNDO_FRAG,
      depthTest: false,
      depthWrite: false,
      blending: NoBlending,
    }),
  );
  fundo.frustumCulled = false;
  fundo.renderOrder = -1;
  cena.add(fundo);

  const chapado = (cor: { value: Color }, longe: number) =>
    new ShaderMaterial({
      uniforms: { uCor: cor, uCeu3: u.uCeu3, uLonge: { value: longe } },
      vertexShader: glsl.CHAPADO_VERT,
      fragmentShader: glsl.CHAPADO_FRAG,
      side: DoubleSide,
    });
  const sino = (x: number, c: number, l: number) =>
    Math.exp(-(((x - c) / l) ** 2));
  const alturaDoMorro = (x: number) =>
    18 +
    24 * sino(x, -190, 150) +
    38 * sino(x, 222, 110) +
    3 * Math.sin(x / 34);
  const serra = new Mesh(
    morro((x) => 44 + 26 * Math.sin(x / 210 + 1) + 10 * Math.sin(x / 74)),
    chapado(u.uMorro, 0.55),
  );
  serra.position.z = -1500;
  const colina = new Mesh(morro(alturaDoMorro), chapado(u.uMorro, 0));
  colina.position.z = -760;
  const antena = new Mesh(torre(), chapado(u.uCasa, 0));
  antena.position.set(222, alturaDoMorro(222) - 2, -755);
  const farol = new Mesh(
    new PlaneGeometry(2.6, 2.6).rotateZ(Math.PI / 4),
    chapado({ value: new Color("#ff5b4d") }, 0),
  );
  farol.position.set(222, antena.position.y + 51, -754);
  cena.add(serra, colina, antena, farol);

  // Prédios no centro dos dois bairros, casas em volta, enseada no meio.
  const caixas: Matrix4[] = [];
  const telhados: Matrix4[] = [];
  const bloco = (x: number, z: number, w: number, h: number, f: number) =>
    new Matrix4().makeScale(w, h, f).setPosition(x, 0, z);
  for (let x = -520; x < 520;) {
    if (x > -48 && x < 26) x = 26;
    const centro = (x > -235 && x < -130) || (x > 40 && x < 142);
    const w = centro ? 11 + sorteio() * 10 : 9 + sorteio() * 12;
    const h = centro ? 20 + sorteio() * 36 : 5.5 + sorteio() * 6;
    const f = 10 + sorteio() * 10;
    const z = -DISTANCIA - (centro ? 14 + sorteio() * 60 : sorteio() * 14);
    caixas.push(bloco(x + w / 2, z, w, h, f));
    if (!centro)
      telhados.push(
        new Matrix4()
          .makeScale(w * 1.12, 4 + sorteio() * 2, f * 1.1)
          .setPosition(x + w / 2, h, z),
      );
    else if (sorteio() > 0.55)
      caixas.push(bloco(x + w * 0.45, z, w * 0.35, h + 4, f * 0.4));
    x += w + (centro ? sorteio() * 2.5 : 2 + sorteio() * 8);
  }
  const materialDosPredios = new ShaderMaterial({
    uniforms: u,
    vertexShader: glsl.PREDIO_VERT,
    fragmentShader: glsl.PREDIO_FRAG,
  });
  const repetir = (
    geometria: BufferGeometry,
    lista: Matrix4[],
    janelas: boolean,
  ) => {
    const malha = new InstancedMesh(
      geometria,
      materialDosPredios,
      lista.length,
    );
    lista.forEach((m, i) => malha.setMatrixAt(i, m));
    geometria.setAttribute(
      "aSemente",
      new InstancedBufferAttribute(
        Float32Array.from(lista, () => (janelas ? sorteio() : -1)),
        1,
      ),
    );
    malha.frustumCulled = false;
    cena.add(malha);
  };
  repetir(new BoxGeometry(1, 1, 1).translate(0, 0.5, 0), caixas, true);
  repetir(telhado(), telhados, false);

  const TOTAL = 16;
  const quadrado = new PlaneGeometry(1, 1);
  quadrado.setAttribute(
    "aBolha",
    new InstancedBufferAttribute(
      Float32Array.from({ length: TOTAL * 4 }, (_, i) =>
        [
          sorteio(),
          sorteio(),
          6 + sorteio() ** 2 * 20,
          1 / (26 + sorteio() * 24),
        ].at(i % 4)!,
      ),
      4,
    ),
  );
  // Duas passadas. Sobre o céu, a fruta e o halo ficam na frente das bolhas;
  // sobre a cidade, que pode cobrir a fruta, elas aparecem por inteiro.
  const bolhas = [
    { atras: 1, onde: LessDepth },
    { atras: 0, onde: GreaterDepth },
  ].map(({ atras, onde }) => {
    const malha = new InstancedMesh(
      quadrado,
      new ShaderMaterial({
        uniforms: { ...u, uAtras: { value: atras } },
        vertexShader: glsl.BOLHA_VERT,
        fragmentShader: glsl.BOLHA_FRAG,
        transparent: true,
        side: DoubleSide, // o eixo y da tela inverte a face
        premultipliedAlpha: true,
        blending: CustomBlending,
        blendSrc: OneFactor,
        blendDst: OneMinusSrcAlphaFactor,
        depthFunc: onde,
        depthWrite: false,
      }),
      TOTAL,
    );
    malha.frustumCulled = false;
    malha.renderOrder = 1;
    cena.add(malha);
    return malha;
  });

  let densidade = Math.min(devicePixelRatio, 2);
  function medir() {
    const largura = recipiente.clientWidth;
    const ceu = recipiente.clientHeight;
    const alturaDoDial = dial.offsetHeight;
    const mar = alturaDoDial * 2;
    const altura = ceu + mar;
    renderizador.setPixelRatio(densidade);
    renderizador.setSize(largura, altura);
    u.uTela.value.set(largura, altura);
    u.uHorizonte.value = ceu;
    u.uDial.value = alturaDoDial;
    u.uPasso.value = 0.75 / densidade;
    for (const malha of bolhas) malha.count = largura < 700 ? 8 : TOTAL;
    // Quadro virtual com o horizonte no meio; a tela é um recorte dele.
    const foco = Math.min(1700, Math.max(820, largura));
    const quadro = 2 * Math.max(ceu, mar);
    camera.fov = (2 * Math.atan(quadro / 2 / foco) * 180) / Math.PI;
    camera.setViewOffset(largura, quadro, 0, quadro / 2 - ceu, largura, altura);
  }

  const estilo = getComputedStyle(raiz);
  function lerPagina() {
    for (const [nome, variavel] of Object.entries(CORES))
      u[nome as keyof typeof CORES].value.set(
        estilo.getPropertyValue(variavel).trim(),
      );
    u.uLuzes.value = Number(estilo.getPropertyValue("--luzes"));
    const alvo = ESTRELAS[raiz.dataset.estacao ?? ""] ?? 0;
    u.uEstrelas.value += (alvo - u.uEstrelas.value) * 0.08;
  }
  // Sobe rápido e desce devagar: a cena pulsa com a música, sem piscar.
  function lerSom() {
    const { grave, medio, agudo } = som.medir?.() ?? SILENCIO;
    [grave, medio, agudo].forEach((alvo, i) => {
      const atual = u.uSom.value.getComponent(i);
      const passo = (alvo - atual) * (alvo > atual ? 0.3 : 0.07);
      u.uSom.value.setComponent(i, atual + passo);
    });
  }
  function lerAstro() {
    const base = recipiente.getBoundingClientRect();
    const r = astro.getBoundingClientRect();
    const x = r.left - base.left + r.width / 2;
    u.uAstro.value.set(x, r.top - base.top + r.height / 2, r.width);
    camera.position.x = (x / base.width - 0.5) * PASSEIO;
  }

  let pedido = 0;
  let pausada = false;
  let visivel = true;
  let encerrada = false;
  let anterior = 0;
  let acomodarAte = 0;
  let quadros = 0;
  let soma = 0;

  function avaliar(passo: number) {
    // Os primeiros quadros incluem a compilação dos shaders.
    if (++quadros <= 20) return;
    soma += passo;
    if (quadros < 80) return;
    const media = soma / 60;
    quadros = 20;
    soma = 0;
    if (media < 34) return;
    if (densidade > 1) {
      densidade = 1;
      medir();
    } else if (opcoes.exigente && media > 55) encerrar();
  }
  function quadro(agora: number) {
    pedido = 0;
    const passo = anterior ? agora - anterior : 16;
    anterior = agora;
    // Depois de uma pausa, o tempo continua de onde parou.
    if (!pausada) u.uTempo.value += Math.min(passo, 100) / 1000;
    if (agora < acomodarAte) lerPagina();
    lerAstro();
    lerSom();
    renderizador.render(cena, camera);
    if (!pausada && passo < 1000) avaliar(passo);
    rodar();
  }
  function rodar() {
    if (encerrada || pedido || !visivel || document.hidden) return;
    if (pausada && performance.now() > acomodarAte) {
      anterior = 0;
      return;
    }
    pedido = requestAnimationFrame(quadro);
  }
  function parar() {
    cancelAnimationFrame(pedido);
    pedido = 0;
    anterior = 0;
  }
  function acomodar() {
    acomodarAte = performance.now() + ACOMODAR;
    rodar();
  }

  const aoOcultar = () => (document.hidden ? parar() : rodar());
  const observadorDaTela = new IntersectionObserver(([e]) => {
    visivel = e.isIntersecting;
    if (visivel) acomodar();
    else parar();
  });
  const observadorDoTamanho = new ResizeObserver(() => {
    medir();
    acomodar();
  });
  // A troca de estação muda os atributos do <html>.
  const observadorDaEstacao = new MutationObserver(acomodar);

  function encerrar() {
    if (encerrada) return;
    encerrada = true;
    parar();
    document.removeEventListener("visibilitychange", aoOcultar);
    observadorDaTela.disconnect();
    observadorDoTamanho.disconnect();
    observadorDaEstacao.disconnect();
    recipiente.removeAttribute("data-viva");
    tela.remove();
    cena.traverse((o) => {
      if (!(o instanceof Mesh)) return;
      o.geometry.dispose();
      o.material.dispose();
      if (o instanceof InstancedMesh) o.dispose();
    });
    u.uEmblema.value.dispose();
    renderizador.dispose();
    opcoes.aoEncerrar();
  }

  medir();
  await ceder();
  // Compila em paralelo, quando a placa permite, e só então desenha.
  await renderizador.compileAsync(cena, camera);
  lerPagina();
  u.uEstrelas.value = ESTRELAS[raiz.dataset.estacao ?? ""] ?? 0;
  lerAstro();
  renderizador.render(cena, camera);
  recipiente.prepend(tela);
  recipiente.setAttribute("data-viva", "");
  tela.addEventListener("webglcontextlost", encerrar);
  document.addEventListener("visibilitychange", aoOcultar);
  observadorDaTela.observe(tela);
  observadorDoTamanho.observe(recipiente);
  observadorDoTamanho.observe(dial);
  observadorDaEstacao.observe(raiz, {
    attributes: true,
    attributeFilter: ["data-estacao", "style", "class"],
  });

  return {
    encerrar,
    pausar(sim: boolean) {
      pausada = sim;
      acomodar();
    },
  };
}
