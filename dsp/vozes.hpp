// Instrumentos, montados com as peças básicas.
#pragma once
#include "pecas.hpp"

namespace radio {

// Uma nota dura até o contador zerar. Negativo: até alguém soltar a tecla.
struct Duracao {
    int restam = -1;
    bool acabou() { return restam > 0 && --restam == 0; }
};

// Piano elétrico e sinos por síntese FM: um seno (moduladora) empurra a fase de
// outro (portadora), e isso cria harmônicos. Quanto mais forte o empurrão, mais
// brilhante. Como ele cai rápido, a nota nasce brilhante e termina quase pura,
// como o martelo numa lâmina de metal.
struct TimbreFM {
    float razao, indice, quedaIndice, razaoSino, sino, quedaSino, ataque, queda, soltura;
};
constexpr TimbreFM PIANO = {1.0f, 0.24f, 0.9f, 14.0f, 0.22f, 0.16f, 0.002f, 3.2f, 0.28f};
constexpr TimbreFM SINOS = {3.5f, 0.20f, 0.5f, 7.0f, 0.10f, 0.10f, 0.002f, 1.6f, 0.9f};

struct VozFM {
    Oscilador portadora, moduladora, lamina;
    Envelope amp;
    Duracao duracao;
    int nota = -1;
    float forca = 0, indice = 0, kIndice = 1, sino = 0, kSino = 1;

    void tocar(int n, float f, int amostras, const TimbreFM& t, float taxa) {
        nota = n;
        forca = f;
        duracao.restam = amostras;
        const float hz = frequencia(static_cast<float>(n));
        portadora.afinar(hz, taxa);
        moduladora.afinar(hz * t.razao, taxa);
        // Nas notas agudas a lâmina passaria do limite audível: desce uma oitava.
        lamina.afinar(hz * t.razaoSino * (hz * t.razaoSino > 0.3f * taxa ? 0.5f : 1.0f), taxa);
        // Tocar mais forte deixa o som mais brilhante, e não só mais alto.
        indice = t.indice * (0.35f + 0.65f * f);
        sino = t.sino * f * f;
        kIndice = std::exp(-3.0f / (t.quedaIndice * taxa));
        kSino = std::exp(-3.0f / (t.quedaSino * taxa));
        // Notas graves soam por mais tempo que as agudas.
        const float queda = t.queda * std::exp2((60.0f - static_cast<float>(n)) / 30.0f);
        amp.ajustar(taxa, t.ataque, queda, 0.0f, t.soltura);
        amp.tocar();
    }
    void soltar() {
        amp.soltar();
        nota = -1;
    }
    bool ativa() const { return amp.ativo(); }
    float passo() {
        if (!ativa()) return 0;
        if (duracao.acabou()) soltar();
        indice *= kIndice;
        sino *= kSino;
        const float desvio = indice * moduladora.senoide();
        const float brilho = sino * lamina.senoide();
        const float v = seno(portadora.fase + desvio) + brilho;
        portadora.avancar();
        return v * amp.passo() * forca;
    }
};

// Serra dupla levemente desafinada. As duas ondas entram e saem de sincronia, e
// o som fica largo. Serve de cordas (ataque lento) e de metais (ataque curto).
struct VozSerra {
    Oscilador a, b;
    Envelope amp;
    Duracao duracao;
    int nota = -1;
    float forca = 0;
    void tocar(int n, float f, int amostras, float desafino, float taxa) {
        nota = n;
        forca = f;
        duracao.restam = amostras;
        a.afinar(frequencia(static_cast<float>(n) + desafino), taxa);
        b.afinar(frequencia(static_cast<float>(n) - desafino), taxa);
        amp.tocar();
    }
    void soltar() {
        amp.soltar();
        nota = -1;
    }
    bool ativa() const { return amp.ativo(); }
    float passo() {
        if (!ativa()) return 0;
        if (duracao.acabou()) soltar();
        return 0.5f * (a.serra() + b.serra()) * amp.passo() * forca;
    }
};

// Corda dedilhada (Karplus-Strong): um sopro de ruído dá voltas numa memória do
// tamanho de um período. Cada volta passa por uma média que tira agudos, e o
// ruído vira uma nota que escurece até sumir, como uma corda real.
struct Corda {
    Linha<1024> linha;
    Ruido ruido;
    float periodo = 100, ganho = 0, anterior = 0, forca = 0;
    int sopro = 0, espera = 0, vida = 0;
    void tocar(int n, float f, int atrasoInicial, float abafada, float taxa) {
        // A média atrasa meia amostra e a leitura, mais uma: descontar afina a nota.
        periodo = std::fmin(taxa / frequencia(static_cast<float>(n)) - 1.5f, 1000.0f);
        // Tempo de queda igual para qualquer nota: a grave dá menos voltas.
        ganho = std::exp(-6.9f * (periodo + 1.5f) / (abafada * taxa));
        forca = f;
        espera = atrasoInicial;
        sopro = static_cast<int>(periodo) + 2;
        vida = static_cast<int>(abafada * taxa) + espera;
    }
    float passo() {
        if (vida <= 0) return 0;
        vida--;
        if (espera > 0) {
            espera--;
            return 0;
        }
        const float lido = linha.ler(periodo);
        float x = 0.5f * (lido + anterior) * ganho;
        anterior = lido;
        if (sopro > 0) {
            sopro--;
            x = ruido.passo() * forca;
        }
        linha.guardar(x);
        return x;
    }
};

// Baixo: serra com subgrave, e um filtro que abre no ataque e fecha em seguida.
struct Baixo {
    Oscilador onda, sub;
    Envelope amp, corte;
    Filtro filtro;
    Duracao duracao;
    float forca = 0, taxa = 48000;
    int contador = 0;
    void iniciar(float t) {
        taxa = t;
        amp.ajustar(t, 0.003f, 0.9f, 0.55f, 0.07f);
        corte.ajustar(t, 0.002f, 0.22f, 0.12f, 0.1f);
    }
    void tocar(int n, float f, int amostras) {
        const float hz = frequencia(static_cast<float>(n));
        onda.afinar(hz, taxa);
        sub.afinar(hz, taxa);
        forca = f;
        duracao.restam = amostras;
        amp.tocar();
        corte.tocar();
    }
    float passo() {
        if (!amp.ativo()) return 0;
        if (duracao.acabou()) {
            amp.soltar();
            corte.soltar();
        }
        const float c = corte.passo();
        // Recalcular o filtro usa tangente: a cada 16 amostras já é inaudível.
        if ((contador++ & 15) == 0) filtro.ajustar(130.0f + 2100.0f * c * forca, 1.3f, taxa);
        filtro.passo(0.7f * onda.serra() + 0.55f * sub.senoide());
        return filtro.grave * amp.passo() * forca;
    }
};

// Voz principal: pulso com vibrato que só entra depois da nota firmar, como
// fazem cantores e saxofonistas.
struct Solo {
    Oscilador onda, segunda;
    Envelope amp;
    Filtro filtro;
    Duracao duracao;
    Suave altura;
    float forca = 0, taxa = 48000, vibrato = 0, idade = 0;
    int contador = 0;
    void iniciar(float t) {
        taxa = t;
        amp.ajustar(t, 0.012f, 1.2f, 0.7f, 0.14f);
        altura.iniciar(72, 0.012f, t);
        filtro.ajustar(2600, 0.9f, t);
    }
    void tocar(int n, float f, int amostras) {
        altura.alvo = static_cast<float>(n);
        if (!amp.ativo()) altura.atual = altura.alvo;
        forca = f;
        duracao.restam = amostras;
        idade = 0;
        amp.tocar();
    }
    float passo() {
        if (!amp.ativo()) return 0;
        if (duracao.acabou()) amp.soltar();
        idade += 1.0f / taxa;
        vibrato += 5.2f / taxa;
        if (vibrato >= 1) vibrato -= 1;
        altura.passo();
        if ((contador++ & 15) == 0) {
            const float fundo = 0.22f * std::fmin(std::fmax((idade - 0.22f) * 3.0f, 0.0f), 1.0f);
            const float hz = frequencia(altura.atual + fundo * seno(vibrato));
            onda.afinar(hz, taxa);
            segunda.afinar(hz * 1.004f, taxa);
        }
        filtro.passo(0.55f * onda.pulso(0.38f) + 0.35f * segunda.serra());
        return filtro.grave * amp.passo() * forca;
    }
};

// Bateria toda sintetizada. Bumbo: seno que despenca de tom. Caixa: ruído mais
// dois tons. Chimbal: só a parte aguda do ruído.
struct Bateria {
    float taxa = 48000;
    Ruido ruido;
    float faseBumbo = 0, bumbo = 0, queda = 0, kBumbo = 1, kQueda = 1, estalo = 0, kEstalo = 1;
    float caixa = 0, kCaixa = 1, corpo = 0, kCorpo = 1, faseA = 0, faseB = 0;
    float chimbal = 0, kFechado = 1, kAberto = 1, kChimbal = 1;
    float tom = 0, kTom = 1, faseTom = 0, hzTom = 120, quedaTom = 0;
    Filtro fCaixa, fChimbal;

    float decair(float segundos) const { return std::exp(-6.9f / (segundos * taxa)); }
    void iniciar(float t) {
        taxa = t;
        kBumbo = decair(0.34f);
        kQueda = decair(0.09f);
        kEstalo = decair(0.012f);
        kCaixa = decair(0.24f);
        kCorpo = decair(0.13f);
        kFechado = decair(0.055f);
        kAberto = decair(0.32f);
        kTom = decair(0.38f);
        kChimbal = kFechado;
        fCaixa.ajustar(1900, 0.8f, t);
        fChimbal.ajustar(7800, 0.9f, t);
    }
    void tocarBumbo(float f) {
        faseBumbo = 0;
        bumbo = f;
        queda = 1;
        estalo = f;
    }
    void tocarCaixa(float f) { caixa = corpo = f; }
    void tocarChimbal(float f, bool aberto) {
        chimbal = f;
        kChimbal = aberto ? kAberto : kFechado;
    }
    void tocarTom(float f, float hz) {
        tom = f;
        hzTom = hz;
        quedaTom = 1;
    }
    Estereo passo() {
        const float r = ruido.passo();
        faseBumbo += (47.0f + 150.0f * queda * queda) / taxa;
        const float b = seno(faseBumbo) * bumbo + 0.16f * r * estalo;
        faseA += 187.0f / taxa;
        faseB += 331.0f / taxa;
        fCaixa.passo(r);
        const float c =
            0.55f * fCaixa.aguda * caixa + 0.4f * (seno(faseA) + 0.5f * seno(faseB)) * corpo;
        fChimbal.passo(r);
        const float h = fChimbal.aguda * chimbal;
        faseTom += hzTom * (1.0f + 0.6f * quedaTom) / taxa;
        const float t = seno(faseTom) * tom;
        if (faseBumbo >= 1) faseBumbo -= 1;
        if (faseA >= 1) faseA -= 1;
        if (faseB >= 1) faseB -= 1;
        if (faseTom >= 1) faseTom -= 1;
        bumbo = limpar(bumbo * kBumbo);
        queda = limpar(queda * kQueda);
        estalo = limpar(estalo * kEstalo);
        caixa = limpar(caixa * kCaixa);
        corpo = limpar(corpo * kCorpo);
        chimbal = limpar(chimbal * kChimbal);
        tom = limpar(tom * kTom);
        quedaTom = limpar(quedaTom * kQueda);
        const float centro = 0.95f * b + 0.62f * c;
        return {centro + 0.20f * h + 0.5f * t, centro + 0.30f * h + 0.34f * t};
    }
};

// Escolhe a voz livre; sem nenhuma, rouba a mais baixa, que ninguém percebe.
template <class Voz, int N>
struct Grupo {
    Voz vozes[N];
    Voz& livre() {
        Voz* menor = &vozes[0];
        for (Voz& v : vozes) {
            if (!v.ativa()) return v;
            if (v.amp.valor < menor->amp.valor) menor = &v;
        }
        return *menor;
    }
    float passo() {
        float soma = 0;
        for (Voz& v : vozes) soma += v.passo();
        return soma;
    }
};

}  // namespace radio
