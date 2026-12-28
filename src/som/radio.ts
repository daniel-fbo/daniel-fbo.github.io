// Liga o sintetizador (C++ em WebAssembly) à saída de áudio. Só é baixado
// quando a pessoa liga o som.
import processador from "./processador.js?url&no-inline";
import motorUrl from "./radio.wasm?url&no-inline";
import { som } from "./nivel";

// Mesma ordem de ARRANJO, em dsp/musica.hpp.
const ESTACOES = ["sobre", "individuais", "coletivos", "academicos", "contato"];
type Comando = "volume" | "sintonizar" | "apertar" | "soltar";

export async function criarRadio(contexto: AudioContext) {
  const [motor] = await Promise.all([
    fetch(motorUrl).then((r) => {
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return r.arrayBuffer();
    }),
    contexto.audioWorklet.addModule(processador),
  ]);
  const no = new AudioWorkletNode(contexto, "radio", {
    numberOfInputs: 0,
    outputChannelCount: [2],
    processorOptions: { motor },
  });
  const analisador = new AnalyserNode(contexto, {
    fftSize: 1024,
    smoothingTimeConstant: 0.7,
  });
  no.connect(analisador).connect(contexto.destination);

  const espectro = new Uint8Array(analisador.frequencyBinCount);
  const faixa = (de: number, ate: number) => {
    const largura = contexto.sampleRate / analisador.fftSize;
    const i = Math.floor(de / largura);
    const j = Math.ceil(ate / largura);
    let soma = 0;
    for (let k = i; k < j; k++) soma += espectro[k];
    return soma / (j - i) / 255;
  };
  const medir = () => {
    analisador.getByteFrequencyData(espectro);
    return {
      grave: faixa(40, 160),
      medio: faixa(300, 2000),
      agudo: faixa(5000, 12000),
    };
  };
  const mandar = (comando: Comando, ...valores: number[]) =>
    no.port.postMessage([comando, ...valores]);

  return {
    /** De 0 a 1. Ao quadrado, porque o ouvido percebe volume em proporções. */
    volume(v: number) {
      mandar("volume", v * v);
      som.medir = v > 0 ? medir : null;
    },
    sintonizar(estacao: string, fora: number) {
      mandar("sintonizar", Math.max(0, ESTACOES.indexOf(estacao)), fora);
    },
    apertar: (nota: number, forca: number) => mandar("apertar", nota, forca),
    soltar: (nota: number) => mandar("soltar", nota),
  };
}
