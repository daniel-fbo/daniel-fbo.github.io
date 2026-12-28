// Ponte com o JavaScript: funções C exportadas e a memória do bloco de áudio.
#include "radio.hpp"

#define EXPORTAR(nome) extern "C" __attribute__((export_name(#nome)))

namespace {
constexpr int BLOCO = 128;  // tamanho do bloco do AudioWorklet
radio::Radio motor;
float saida[2 * BLOCO];  // canal esquerdo e, em seguida, o direito
}  // namespace

EXPORTAR(iniciar) float* iniciar(float taxa) {
    motor.iniciar(taxa);
    return saida;
}
EXPORTAR(processar) void processar(int quantas) {
    motor.processar(saida, saida + BLOCO, quantas < BLOCO ? quantas : BLOCO);
}
EXPORTAR(volume) void volume(float v) { motor.ajustarVolume(v); }
EXPORTAR(sintonizar) void sintonizar(int estacao, float fora) { motor.sintonizar(estacao, fora); }
EXPORTAR(apertar) void apertar(int nota, float forca) { motor.apertar(nota, forca); }
EXPORTAR(soltar) void soltar(int nota) { motor.soltar(nota); }
