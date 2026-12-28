// Peças básicas do sintetizador: osciladores, envelope, filtro e efeitos.
// Nada aqui aloca memória nem conhece o navegador.
#pragma once
#include <cmath>
#include <cstdint>

namespace radio {

constexpr float PI = 3.14159265f;

// Nota MIDI para hertz. Lá central (69) = 440 Hz, e cada semitom multiplica a
// frequência por 2^(1/12): doze semitons dobram a frequência, uma oitava.
inline float frequencia(float midi) { return 440.0f * std::exp2((midi - 69.0f) / 12.0f); }

// Números minúsculos (denormais) deixam a conta dezenas de vezes mais lenta, e
// as caudas de eco e filtro sempre chegam neles. Abaixo do audível, vira zero.
inline float limpar(float x) { return std::fabs(x) < 1e-15f ? 0.0f : x; }

// Seno com a fase em voltas (1.0 = volta completa). Dobra a entrada para um
// quarto de volta, onde quatro termos da série de Taylor erram menos de 0,0002.
inline float seno(float voltas) {
    float x = voltas - std::floor(voltas + 0.5f);  // -0,5 a 0,5
    if (x > 0.25f) x = 0.5f - x;
    if (x < -0.25f) x = -0.5f - x;
    const float y = 2.0f * PI * x, y2 = y * y;
    return y * (1.0f - y2 / 6.0f * (1.0f - y2 / 20.0f * (1.0f - y2 / 42.0f)));
}

// Saturação suave: quase reta em volume baixo e curva até 1 no alto. Aproxima
// tanh(x) e garante que a saída nunca passa de 1.
inline float saturar(float x) {
    if (x > 3.0f) return 1.0f;
    if (x < -3.0f) return -1.0f;
    return x * (27.0f + x * x) / (27.0f + 9.0f * x * x);
}

// Persegue um alvo aos poucos. Trocar um volume de repente cria um degrau na
// onda, e degrau é clique.
struct Suave {
    float atual = 0, alvo = 0, k = 1;
    void iniciar(float valor, float segundos, float taxa) {
        atual = alvo = valor;
        k = 1.0f - std::exp(-1.0f / (segundos * taxa));
    }
    float passo() { return atual = limpar(atual + k * (alvo - atual)); }
};

// Ruído branco (xorshift): barato e com semente fixa, então os testes repetem.
struct Ruido {
    uint32_t estado = 2463534242u;
    float passo() {
        estado ^= estado << 13;
        estado ^= estado >> 17;
        estado ^= estado << 5;
        return static_cast<float>(static_cast<int32_t>(estado)) / 2147483648.0f;
    }
};

// Correção PolyBLEP. A serra ideal salta de 1 para -1 num instante, e um salto
// tem harmônicos infinitos; os que passam de metade da taxa de amostragem
// voltam como notas falsas (aliasing). A correção arredonda o salto numa
// amostra para cada lado e enfraquece bastante esse efeito.
inline float polyblep(float fase, float inc) {
    if (fase < inc) {
        const float t = fase / inc;
        return t + t - t * t - 1.0f;
    }
    if (fase > 1.0f - inc) {
        const float t = (fase - 1.0f) / inc;
        return t * t + t + t + 1.0f;
    }
    return 0.0f;
}

struct Oscilador {
    float fase = 0, inc = 0;
    void afinar(float hz, float taxa) { inc = std::fmin(hz / taxa, 0.45f); }
    void avancar() {
        fase += inc;
        if (fase >= 1.0f) fase -= 1.0f;
    }
    float serra() {
        const float v = 2.0f * fase - 1.0f - polyblep(fase, inc);
        avancar();
        return v;
    }
    // Pulso: a largura (0 a 1) muda o timbre; 0,5 é a onda quadrada.
    // Fora de 0,5 a onda passa mais tempo de um lado, e a média deixa de ser zero.
    // Descontar essa média evita empurrar o alto-falante para um lado só.
    float pulso(float largura) {
        float outra = fase + 1.0f - largura;
        if (outra >= 1.0f) outra -= 1.0f;
        const float media = 2.0f * largura - 1.0f;
        const float v =
            (fase < largura ? 1.0f : -1.0f) - media + polyblep(fase, inc) - polyblep(outra, inc);
        avancar();
        return v;
    }
    float senoide() {
        const float v = seno(fase);
        avancar();
        return v;
    }
};

// Envelope ADSR: ataque reto e quedas exponenciais, como a carga de um
// capacitor. O ataque parte do valor atual, então reiniciar não dá clique.
struct Envelope {
    enum Etapa { Parado, Ataque, Queda, Soltura };
    Etapa etapa = Parado;
    float valor = 0, subida = 1, kQueda = 1, piso = 0, kSoltura = 1;

    // Tempos em segundos, até a queda completar 95% (três constantes de tempo).
    void ajustar(float taxa, float ataque, float queda, float sustentacao, float soltura) {
        subida = 1.0f / std::fmax(ataque * taxa, 1.0f);
        kQueda = 1.0f - std::exp(-3.0f / (queda * taxa));
        kSoltura = 1.0f - std::exp(-3.0f / (soltura * taxa));
        piso = sustentacao;
    }
    void tocar() { etapa = Ataque; }
    void soltar() {
        if (etapa != Parado) etapa = Soltura;
    }
    bool ativo() const { return etapa != Parado; }
    float passo() {
        switch (etapa) {
            case Ataque:
                valor += subida;
                if (valor >= 1.0f) {
                    valor = 1.0f;
                    etapa = Queda;
                }
                break;
            case Queda:
                valor += kQueda * (piso - valor);
                if (valor < 1e-4f) encerrar();
                break;
            case Soltura:
                valor -= kSoltura * valor;
                if (valor < 1e-4f) encerrar();
                break;
            case Parado:
                break;
        }
        return valor;
    }

   private:
    void encerrar() {
        valor = 0;
        etapa = Parado;
    }
};

// Filtro de estado variável, na forma TPT. As mesmas duas memórias dão as
// saídas grave, média e aguda, e ele continua estável com o corte em movimento.
struct Filtro {
    float g = 0, k = 1, a = 1, m1 = 0, m2 = 0;
    float grave = 0, media = 0, aguda = 0;
    // ressonancia: 0,7 é neutro; valores maiores realçam a região do corte.
    void ajustar(float corte, float ressonancia, float taxa) {
        g = std::tan(PI * std::fmin(std::fmax(corte, 10.0f), taxa * 0.45f) / taxa);
        k = 1.0f / ressonancia;
        a = 1.0f / (1.0f + g * (g + k));
    }
    void passo(float x) {
        aguda = (x - (g + k) * m1 - m2) * a;
        media = g * aguda + m1;
        grave = g * media + m2;
        m1 = limpar(g * aguda + media);
        m2 = limpar(g * media + grave);
    }
};

// Memória circular. O tamanho é potência de dois para dar a volta com um "e".
template <int TAMANHO>
struct Linha {
    static_assert((TAMANHO & (TAMANHO - 1)) == 0);
    float dados[TAMANHO] = {};
    int escrita = 0;
    void guardar(float x) {
        dados[escrita] = limpar(x);
        escrita = (escrita + 1) & (TAMANHO - 1);
    }
    // Lê o valor de `atraso` amostras atrás, misturando as duas vizinhas.
    float ler(float atraso) const {
        const int inteiro = static_cast<int>(atraso);
        const float resto = atraso - static_cast<float>(inteiro);
        const float x = dados[(escrita - 1 - inteiro) & (TAMANHO - 1)];
        const float y = dados[(escrita - 2 - inteiro) & (TAMANHO - 1)];
        return x + (y - x) * resto;
    }
};

struct Estereo {
    float e = 0, d = 0;
};

// Chorus: cópias com atraso de poucos milissegundos que varia devagar. A cópia
// desafina de leve, e uma voz soa como várias. É o som dos teclados dos anos 80.
struct Chorus {
    Linha<2048> linha;
    float faseA = 0, faseB = 0.25f, taxa = 48000;
    void iniciar(float t) { taxa = t; }
    Estereo passo(float x) {
        linha.guardar(x);
        faseA += 0.55f / taxa;
        faseB += 0.83f / taxa;
        if (faseA >= 1) faseA -= 1;
        if (faseB >= 1) faseB -= 1;
        const float ms = taxa * 0.001f;
        const float a = linha.ler((7.0f + 2.4f * seno(faseA)) * ms);
        const float b = linha.ler((9.0f + 2.1f * seno(faseB)) * ms);
        return {0.7f * x + 0.6f * a, 0.7f * x + 0.6f * b};
    }
};

// Eco que alterna os lados. Cada repetição perde agudos, como numa fita.
struct Eco {
    Linha<65536> esquerda, direita;
    float tempo = 1, memE = 0, memD = 0;
    void iniciar(float segundos, float taxa) { tempo = std::fmin(segundos * taxa, 65000.0f); }
    Estereo passo(float x) {
        const float e = esquerda.ler(tempo), d = direita.ler(tempo);
        memE = limpar(memE + 0.35f * (e - memE));
        memD = limpar(memD + 0.35f * (d - memD));
        esquerda.guardar(x + 0.38f * memD);
        direita.guardar(0.9f * memE);
        return {e, d};
    }
};

// Reverberação: quatro linhas de tamanhos sem divisor comum que se
// realimentam embaralhadas. A matriz do embaralhamento (Hadamard) conserva a
// energia, então só o ganho `volta`, menor que 1, decide quanto tempo dura.
struct Reverb {
    Linha<8192> linhas[4];
    float atrasos[4] = {}, mem[4] = {};
    float volta = 0.8f;
    void iniciar(float taxa) {
        const float base[4] = {1553, 1949, 2423, 2999};
        for (int i = 0; i < 4; i++) atrasos[i] = std::fmin(base[i] * taxa / 48000.0f, 8000.0f);
    }
    Estereo passo(float x) {
        float s[4];
        for (int i = 0; i < 4; i++) {
            mem[i] = limpar(mem[i] + 0.45f * (linhas[i].ler(atrasos[i]) - mem[i]));
            s[i] = mem[i];
        }
        const float a = s[0] + s[1], b = s[0] - s[1], c = s[2] + s[3], d = s[2] - s[3];
        linhas[0].guardar(x + volta * 0.5f * (a + c));
        linhas[1].guardar(x + volta * 0.5f * (b + d));
        linhas[2].guardar(x + volta * 0.5f * (a - c));
        linhas[3].guardar(x + volta * 0.5f * (b - d));
        return {s[0] + s[2], s[1] + s[3]};
    }
};

}  // namespace radio
