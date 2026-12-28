// A música da rádio. Composição original, em dó maior: assim as teclas brancas
// do teclado do site combinam com ela. 16 compassos de 16 passos (semicolcheias).
#pragma once

namespace radio {

constexpr float ANDAMENTO = 104.0f;  // batidas por minuto
constexpr int PASSOS = 16;
constexpr int COMPASSOS = 16;
// Os passos ímpares atrasam um pouco. É o balanço que tira o ar de máquina.
constexpr float BALANCO = 0.12f;

struct Acorde {
    int baixo;   // nota do baixo
    int quinta;  // intervalo da quinta: 7, ou 6 nos acordes diminutos
    int notas[4];
};

// Dois acordes por compasso (primeira e segunda metade).
constexpr Acorde ACORDES[COMPASSOS][2] = {
    // Parte A: desce de fá maior e volta por si diminuto e mi com nona menor.
    {{41, 7, {57, 60, 64, 67}}, {41, 7, {57, 60, 64, 67}}},  // Fmaj9
    {{40, 7, {59, 62, 64, 67}}, {40, 7, {59, 62, 64, 67}}},  // Em7
    {{38, 7, {53, 57, 60, 64}}, {38, 7, {53, 57, 60, 64}}},  // Dm9
    {{43, 7, {53, 57, 59, 64}}, {43, 7, {53, 57, 59, 64}}},  // G13
    {{41, 7, {57, 60, 64, 67}}, {41, 7, {57, 60, 64, 67}}},  // Fmaj9
    {{35, 6, {57, 59, 62, 65}}, {40, 7, {56, 59, 62, 65}}},  // Bm7(b5), E7(b9)
    {{45, 7, {55, 59, 60, 64}}, {45, 7, {55, 59, 60, 64}}},  // Am9
    {{43, 7, {58, 62, 65, 69}}, {36, 7, {58, 62, 64, 69}}},  // Gm9, C13
    // Parte B: caminha por quintas até dó e fecha com fá menor emprestado.
    {{38, 7, {57, 60, 64, 65}}, {38, 7, {57, 60, 64, 65}}},  // Dm9
    {{43, 7, {53, 57, 60, 62}}, {43, 7, {53, 57, 59, 64}}},  // G9sus4, G13
    {{36, 7, {55, 59, 62, 64}}, {36, 7, {55, 59, 62, 64}}},  // Cmaj9
    {{45, 7, {55, 59, 60, 64}}, {45, 7, {55, 59, 60, 64}}},  // Am9
    {{38, 7, {57, 60, 64, 65}}, {38, 7, {57, 60, 64, 65}}},  // Dm9
    {{40, 7, {56, 59, 62, 67}}, {40, 7, {56, 59, 62, 67}}},  // E7(#9)
    {{45, 7, {55, 59, 60, 64}}, {45, 7, {55, 59, 60, 64}}},  // Am9
    {{41, 7, {56, 60, 63, 67}}, {46, 7, {56, 60, 62, 67}}},  // Fm9, Bb13
};

struct NotaDoSolo {
    int compasso, passo, nota, duracao;
};
constexpr NotaDoSolo SOLO[] = {
    {0, 2, 72, 2},   {0, 4, 76, 2},   {0, 6, 79, 4},   {0, 11, 77, 1}, {0, 12, 76, 4},
    {1, 0, 74, 3},   {1, 3, 71, 5},   {1, 10, 67, 2},  {1, 12, 71, 2}, {1, 14, 74, 2},
    {2, 0, 72, 3},   {2, 3, 69, 3},   {2, 6, 76, 6},   {2, 12, 74, 2}, {2, 14, 72, 2},
    {3, 0, 71, 4},   {3, 6, 69, 2},   {3, 8, 71, 2},   {3, 10, 76, 6}, {4, 2, 72, 2},
    {4, 4, 76, 2},   {4, 6, 79, 4},   {4, 10, 81, 2},  {4, 12, 79, 4}, {5, 0, 77, 3},
    {5, 3, 76, 3},   {5, 6, 74, 4},   {5, 10, 71, 2},  {5, 12, 68, 4}, {6, 0, 71, 2},
    {6, 2, 72, 7},   {6, 10, 76, 2},  {6, 12, 74, 2},  {6, 14, 72, 2}, {7, 0, 70, 4},
    {7, 4, 74, 4},   {7, 8, 76, 2},   {7, 10, 74, 2},  {7, 12, 70, 4}, {8, 0, 69, 2},
    {8, 2, 72, 2},   {8, 4, 77, 6},   {8, 10, 76, 2},  {8, 12, 77, 2}, {8, 14, 79, 2},
    {9, 0, 79, 6},   {9, 6, 77, 2},   {9, 8, 76, 4},   {9, 12, 74, 4}, {10, 0, 74, 2},
    {10, 2, 76, 8},  {10, 12, 71, 2}, {10, 14, 72, 2}, {11, 0, 72, 6}, {11, 6, 71, 2},
    {11, 8, 67, 7},  {12, 0, 69, 2},  {12, 2, 72, 2},  {12, 4, 77, 4}, {12, 8, 81, 4},
    {12, 12, 79, 2}, {12, 14, 77, 2}, {13, 0, 79, 4},  {13, 4, 76, 4}, {13, 8, 74, 4},
    {13, 12, 68, 4}, {14, 0, 69, 4},  {14, 4, 71, 2},  {14, 6, 72, 9}, {15, 0, 72, 2},
    {15, 2, 75, 6},  {15, 8, 74, 4},  {15, 12, 72, 3},
};

// Ritmos de um compasso, com a força de cada passo (0 = silêncio).
constexpr float BUMBO_A[PASSOS] = {1, 0, 0, 0, 0, 0, .8f, 0, 0, 0, .9f, 0, 0, 0, 0, 0};
constexpr float BUMBO_B[PASSOS] = {1, 0, 0, 0, .9f, 0, 0, 0, 1, 0, 0, .6f, .9f, 0, 0, 0};
constexpr float CAIXA[PASSOS] = {0, 0, 0, 0, 1, 0, 0, .18f, 0, .2f, 0, 0, 1, 0, 0, .15f};
constexpr float CHIMBAL[PASSOS] = {.8f, .3f, .6f, .35f, .8f, .3f, .6f, .35f,
                                   .8f, .3f, .6f, .35f, .8f, .3f, .9f, .25f};
constexpr float PIANO_RITMO[PASSOS] = {.8f, 0, 0, 0, 0, 0, .65f, 0, .5f, 0, 0, .7f, 0, 0, 0, 0};
constexpr float GUITARRA[PASSOS] = {0, 0, .8f, .5f, 0, 0, .6f, .8f, 0, 0, .8f, .5f, 0, .5f, .7f, 0};

enum Camada { BATERIA, BAIXO, PIANO_EL, CORDAS, GUITARRA_EL, METAIS, SOLO_SINT, SINOS_FM, CAMADAS };
constexpr int ESTACOES = 5;
// O arranjo de cada estação: volume de cada camada. A música é uma só e nunca
// para; girar o dial troca quem está tocando.
constexpr float ARRANJO[ESTACOES][CAMADAS] = {
    // bateria baixo piano cordas guit. metais solo sinos
    {1.00f, 1.00f, 0.75f, 0.45f, 0.70f, 0.80f, 1.00f, 0.00f},  // Sobre: a banda toda
    {0.75f, 1.00f, 1.00f, 0.35f, 1.00f, 0.00f, 0.00f, 0.50f},  // Individuais: baixo e guitarra
    {1.00f, 1.00f, 0.70f, 0.50f, 0.85f, 1.00f, 0.55f, 0.45f},  // Coletivos: metais e sinos
    {0.38f, 0.85f, 1.00f, 0.90f, 0.00f, 0.00f, 0.60f, 0.35f},  // Acadêmicos: noite alta
    {0.00f, 0.35f, 0.90f, 1.00f, 0.00f, 0.00f, 0.00f, 0.85f},  // Contato: amanhecer, sem bateria
};

}  // namespace radio
