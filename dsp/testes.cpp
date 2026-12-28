// Testes nativos do sintetizador: g++ -std=c++20 -O2 dsp/testes.cpp -o testes
// Com um caminho como argumento, também grava uma amostra de cada estação em WAV.
#include <cstdio>
#include <future>
#include <memory>
#include <string>
#include <vector>

#include "radio.hpp"

using namespace radio;

namespace {
constexpr float TAXA = 48000;
int falhas = 0;

void conferir(bool ok, const char* nome, double valor) {
    std::printf("%s %s: %.4f\n", ok ? "ok   " : "FALHA", nome, valor);
    if (!ok) falhas++;
}

struct Som {
    std::vector<float> e, d;
};

Som gravar(Radio& r, float segundos) {
    const int total = static_cast<int>(segundos * TAXA) / 128 * 128;
    Som s{std::vector<float>(total), std::vector<float>(total)};
    for (int i = 0; i < total; i += 128) r.processar(&s.e[i], &s.d[i], 128);
    return s;
}

double rms(const std::vector<float>& x, size_t de = 0) {
    double soma = 0;
    for (size_t i = de; i < x.size(); i++) soma += static_cast<double>(x[i]) * x[i];
    return std::sqrt(soma / static_cast<double>(x.size() - de));
}
double pico(const Som& s) {
    double m = 0;
    for (size_t i = 0; i < s.e.size(); i++)
        m = std::fmax(m, std::fmax(std::fabs(s.e[i]), std::fabs(s.d[i])));
    return m;
}
bool finito(const Som& s) {
    for (size_t i = 0; i < s.e.size(); i++)
        if (!std::isfinite(s.e[i]) || !std::isfinite(s.d[i])) return false;
    return true;
}

// Força de uma frequência no sinal (algoritmo de Goertzel).
double forca(const std::vector<float>& x, size_t de, size_t n, double hz) {
    const double c = 2 * std::cos(2 * 3.141592653589793 * hz / TAXA);
    double a = 0, b = 0;
    for (size_t i = 0; i < n; i++) {
        const double janela = 0.5 - 0.5 * std::cos(2 * 3.141592653589793 * i / n);
        const double s = x[de + i] * janela + c * a - b;
        b = a;
        a = s;
    }
    return std::sqrt(std::fmax(a * a + b * b - c * a * b, 0)) * 4 / static_cast<double>(n);
}
double decibeis(double x) { return 20 * std::log10(x + 1e-12); }

// Erro de afinação em centésimos de semitom, procurando o pico perto da nota.
double desafinacao(const std::vector<float>& x, size_t de, float nota) {
    double melhor = 0, onde = 0;
    for (double c = -60; c <= 60; c += 2) {
        const double f = forca(x, de, 24000, frequencia(nota) * std::exp2(c / 1200));
        if (f > melhor) {
            melhor = f;
            onde = c;
        }
    }
    return onde;
}

void gravarWav(const std::string& caminho, const Som& s) {
    std::FILE* f = std::fopen(caminho.c_str(), "wb");
    if (!f) return;
    const uint32_t bytes = static_cast<uint32_t>(s.e.size() * 4), taxa = 48000, porSegundo = 192000;
    const uint32_t resto = 36 + bytes, formato = 16;
    const uint16_t pcm = 1, canais = 2, bloco = 4, bits = 16;
    std::fwrite("RIFF", 1, 4, f), std::fwrite(&resto, 4, 1, f), std::fwrite("WAVEfmt ", 1, 8, f);
    std::fwrite(&formato, 4, 1, f), std::fwrite(&pcm, 2, 1, f), std::fwrite(&canais, 2, 1, f);
    std::fwrite(&taxa, 4, 1, f), std::fwrite(&porSegundo, 4, 1, f), std::fwrite(&bloco, 2, 1, f);
    std::fwrite(&bits, 2, 1, f), std::fwrite("data", 1, 4, f), std::fwrite(&bytes, 4, 1, f);
    for (size_t i = 0; i < s.e.size(); i++) {
        const int16_t par[2] = {static_cast<int16_t>(s.e[i] * 32767),
                                static_cast<int16_t>(s.d[i] * 32767)};
        std::fwrite(par, 2, 2, f);
    }
    std::fclose(f);
}
}  // namespace

int main(int argc, char** argv) {
    // Seno aproximado contra o da biblioteca.
    double erro = 0;
    for (int i = -4000; i < 4000; i++)
        erro = std::fmax(erro,
                         std::fabs(seno(i / 1000.0f) - std::sin(2 * 3.141592653589793 * i / 1000)));
    conferir(erro < 2e-4, "erro do seno", erro);

    // PolyBLEP: a serra de 3 kHz não pode ter notas falsas fortes. O harmônico
    // 9 (27 kHz) voltaria como 21 kHz; o 12 (36 kHz), como 12 kHz, em cima do 4.
    {
        Oscilador puro, corrigido;
        puro.afinar(3100, TAXA);
        corrigido.afinar(3100, TAXA);
        std::vector<float> a(48000), b(48000);
        for (int i = 0; i < 48000; i++) {
            a[i] = 2 * puro.fase - 1;
            puro.avancar();
            b[i] = corrigido.serra();
        }
        const double falsa = 48000 - 13 * 3100;  // 7,7 kHz: não é harmônico de 3,1 kHz
        const double antes = decibeis(forca(a, 0, 48000, falsa)),
                     depois = decibeis(forca(b, 0, 48000, falsa));
        conferir(depois < antes - 15, "PolyBLEP reduz a nota falsa (dB)", depois - antes);
    }

    // Afinação dos instrumentos.
    {
        Corda corda;
        std::vector<float> x(48000);
        for (int nota : {57, 69, 79}) {
            corda = Corda{};
            corda.tocar(nota, 0.8f, 0, 3.0f, TAXA);
            for (float& v : x) v = corda.passo();
            const double c = desafinacao(x, 4000, static_cast<float>(nota));
            conferir(std::fabs(c) <= 6, "afinação da corda (centésimos)", c);
        }
        VozFM voz;
        voz.tocar(69, 0.8f, -1, PIANO, TAXA);
        for (float& v : x) v = voz.passo();
        const double c = desafinacao(x, 4000, 69);
        conferir(std::fabs(c) <= 2, "afinação do piano (centésimos)", c);
    }

    // O filtro continua estável com o corte pulando de um extremo ao outro.
    {
        Filtro f;
        Ruido r;
        double maior = 0;
        for (int i = 0; i < 480000; i++) {
            if (i % 7 == 0) f.ajustar(i % 2 ? 40.0f : 18000.0f, 4.0f, TAXA);
            f.passo(r.passo());
            maior = std::fmax(maior, std::fabs(f.grave));
        }
        conferir(maior < 20, "filtro estável com corte em movimento", maior);
    }

    // Cada estação, pelas duas voltas da música: 74 s de som.
    // Uma thread por estação: são independentes.
    const char* nomes[ESTACOES] = {"sobre", "individuais", "coletivos", "academicos", "contato"};
    double maisAlto = -99, maisBaixo = 99;
    std::vector<std::future<Som>> gravacoes;
    for (int estacao = 0; estacao < ESTACOES; estacao++)
        gravacoes.push_back(std::async(std::launch::async, [estacao] {
            auto r = std::make_unique<Radio>();
            r->iniciar(TAXA);
            r->sintonizar(estacao, 0);
            r->ajustarVolume(1);
            return gravar(*r, 74);
        }));
    for (int estacao = 0; estacao < ESTACOES; estacao++) {
        const Som s = gravacoes[estacao].get();
        const double nivel = decibeis(rms(s.e, 48000));
        maisAlto = std::fmax(maisAlto, nivel);
        maisBaixo = std::fmin(maisBaixo, nivel);
        std::printf("      %s: volume médio %.1f dB\n", nomes[estacao], nivel);
        conferir(finito(s) && pico(s) <= 1.0, "saída finita e até 1", pico(s));
        double media = 0;
        for (float v : s.e) media += v;
        media /= static_cast<double>(s.e.size());
        conferir(std::fabs(media) < 0.003, "sem deslocamento contínuo", media);
        if (argc > 1) gravarWav(std::string(argv[1]) + "/" + nomes[estacao] + ".wav", s);
    }
    conferir(maisAlto - maisBaixo < 3, "estações com volume parecido (dB)", maisAlto - maisBaixo);

    // Desligar não estala e termina em silêncio de verdade.
    {
        auto r = std::make_unique<Radio>();
        r->iniciar(TAXA);
        const double inicio = pico(gravar(*r, 1));
        conferir(inicio == 0, "começa em silêncio", inicio);
        r->ajustarVolume(1);
        gravar(*r, 4);
        r->ajustarVolume(0);
        const Som fim = gravar(*r, 1);
        conferir(rms(fim.e, 40000) < 1e-5, "silêncio após desligar", rms(fim.e, 40000));
        // Fora da estação sobra o chiado, num volume parecido com o da música.
        r->ajustarVolume(1);
        r->sintonizar(0, 1);
        gravar(*r, 1);
        const double chiado = decibeis(rms(gravar(*r, 3).e));
        conferir(chiado > -38 && chiado < maisBaixo + 1, "nível do chiado (dB)", chiado);
        // Teclas: valores fora do alcance e muitas notas juntas não quebram nada.
        for (int n = -5; n < 200; n++) r->apertar(n, 1);
        const Som muitas = gravar(*r, 2);
        conferir(finito(muitas) && pico(muitas) <= 1, "teclado cheio", pico(muitas));
        for (int n = -5; n < 200; n++) r->soltar(n);
        r->sintonizar(99, 5);
        r->sintonizar(-1, -5);
        const Som depois = gravar(*r, 1);
        conferir(finito(depois) && pico(depois) <= 1, "estação inválida é ignorada", pico(depois));
    }

    // Celulares usam 44,1 kHz; algumas placas, 96 kHz.
    for (float taxa : {44100.0f, 96000.0f}) {
        auto r = std::make_unique<Radio>();
        r->iniciar(taxa);
        r->ajustarVolume(1);
        const Som s = gravar(*r, 20);
        conferir(finito(s) && pico(s) > 0.1 && pico(s) <= 1, "outra taxa de amostragem", taxa);
    }

    std::printf(falhas ? "%d falha(s)\n" : "tudo certo\n", falhas);
    return falhas ? 1 : 0;
}
