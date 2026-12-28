// Roda na thread de áudio (AudioWorklet), separada da página: nada que o site
// faça interrompe o som. Só repassa blocos de 128 amostras vindos do C++.
// É JavaScript puro porque o navegador carrega este arquivo sem compilação.
class Processador extends AudioWorkletProcessor {
  constructor({ processorOptions }) {
    super();
    const modulo = new WebAssembly.Module(processorOptions.motor);
    const motor = new WebAssembly.Instance(modulo, {}).exports;
    motor._initialize();
    const saida = motor.iniciar(sampleRate);
    this.motor = motor;
    this.esquerda = new Float32Array(motor.memory.buffer, saida, 128);
    this.direita = new Float32Array(motor.memory.buffer, saida + 512, 128);
    // Comandos chegam como [função, ...argumentos].
    this.port.onmessage = ({ data: [funcao, ...valores] }) =>
      motor[funcao](...valores);
  }
  process(_, [saida]) {
    this.motor.processar(128);
    saida[0].set(this.esquerda);
    saida[1].set(this.direita);
    return true;
  }
}
registerProcessor("radio", Processador);
