// A rádio: sequenciador, mesa de som, sintonia e teclado.
#pragma once
#include "musica.hpp"
#include "vozes.hpp"

namespace radio {

class Radio {
   public:
    void iniciar(float t) {
        taxa = t;
        amostrasPorPasso = 60.0 / ANDAMENTO / 4.0 * t;
        bateria.iniciar(t);
        baixo.iniciar(t);
        solo.iniciar(t);
        for (auto& v : cordas.vozes) v.amp.ajustar(t, 0.35f, 1.5f, 0.8f, 0.7f);
        for (auto& v : metais.vozes) v.amp.ajustar(t, 0.018f, 0.5f, 0.6f, 0.12f);
        corteDosMetais.ajustar(t, 0.05f, 0.35f, 0.35f, 0.2f);
        filtroCordas.ajustar(1700, 0.7f, t);
        filtroGuitarra.ajustar(1500, 0.8f, t);
        chorusCordas.iniciar(t);
        chorusPiano.iniciar(t);
        // Eco de colcheia pontuada: cai entre as batidas e não embola.
        eco.iniciar(60.0f / ANDAMENTO * 0.75f, t);
        reverb.iniciar(t);
        for (int i = 0; i < CAMADAS; i++) ganhos[i].iniciar(ARRANJO[0][i], 0.35f, t);
        nivel.iniciar(1, 0.35f, t);
        chiado.iniciar(0, 0.025f, t);
        volume.iniciar(0, 0.03f, t);
        filtroChiado.ajustar(2600, 0.6f, t);
        sintonizar(0, 0);
    }

    // Volume de 0 a 1. O som ligado e desligado também passa por aqui.
    void ajustarVolume(float v) { volume.alvo = v < 0 ? 0 : v > 1 ? 1 : v; }

    // Estação mais próxima, e quanto o ponteiro está fora dela (0 a 1).
    void sintonizar(int estacao, float fora) {
        if (estacao < 0 || estacao >= ESTACOES) return;
        for (int i = 0; i < CAMADAS; i++) ganhos[i].alvo = ARRANJO[estacao][i];
        nivel.alvo = NIVEIS[estacao];
        chiado.alvo = fora < 0 ? 0 : fora > 1 ? 1 : fora;
    }

    void apertar(int nota, float forca) {
        if (nota < 21 || nota > 108) return;
        soltar(nota);
        teclado.livre().tocar(nota, forca, -1, PIANO, taxa);
    }
    void soltar(int nota) {
        for (auto& v : teclado.vozes)
            if (v.nota == nota) v.soltar();
    }

    void processar(float* esquerda, float* direita, int quantas) {
        for (int i = 0; i < quantas; i++) {
            if (static_cast<double>(relogio) >= proximoPasso) avancarMusica();
            relogio++;
            const Estereo s = misturar();
            esquerda[i] = s.e;
            direita[i] = s.d;
        }
    }

    int passoAtual() const { return passo; }

   private:
    // Compensa os arranjos com poucos instrumentos. Medido em dsp/testes.cpp.
    static constexpr float NIVEIS[ESTACOES] = {0.85f, 1.05f, 1.0f, 1.0f, 1.22f};

    float taxa = 48000;
    double amostrasPorPasso = 1, proximoPasso = 0;
    int64_t relogio = 0;
    int passo = 0;

    Bateria bateria;
    Baixo baixo;
    Solo solo;
    Grupo<VozFM, 10> piano;
    Grupo<VozFM, 8> sinos, teclado;
    Grupo<VozSerra, 8> cordas;
    Grupo<VozSerra, 4> metais;
    Corda guitarra[4];
    Envelope corteDosMetais;
    Filtro filtroCordas, filtroMetais, filtroGuitarra, filtroChiado, radinhoE, radinhoD;
    Chorus chorusCordas, chorusPiano;
    Eco eco;
    Reverb reverb;
    Ruido ruido;
    Suave ganhos[CAMADAS], nivel, chiado, volume;
    float tremolo = 0, oscilacao = 0;
    int contador = 0;

    int duracao(float passos) const { return static_cast<int>(passos * amostrasPorPasso); }

    void avancarMusica() {
        const int total = passo / PASSOS;
        const int compasso = total % COMPASSOS, p = passo % PASSOS;
        const bool segundaVolta = (total / COMPASSOS) % 2 == 1;
        const bool parteB = compasso >= 8;
        const bool virada = compasso % 8 == 7;
        const Acorde& acorde = ACORDES[compasso][p >= 8];
        const Acorde& seguinte = ACORDES[p >= 8 ? (compasso + 1) % COMPASSOS : compasso][p < 8];

        tocarBateria(p, parteB, virada);
        tocarBaixo(p, acorde, seguinte);

        if (const float f = PIANO_RITMO[p]; f > 0)
            for (int n : acorde.notas)
                piano.livre().tocar(n, f, duracao(p == 0 ? 5 : 2.6f), PIANO, taxa);
        // Cordas: trocam junto com o acorde.
        if (p == 0 || (p == 8 && acorde.baixo != ACORDES[compasso][0].baixo)) {
            const bool inteiro = ACORDES[compasso][0].baixo == ACORDES[compasso][1].baixo;
            for (int n : acorde.notas)
                cordas.livre().tocar(n + 12, 0.8f, duracao(inteiro ? 15.5f : 7.5f), 0.07f, taxa);
        }
        // Guitarra abafada: quatro cordas com poucos milissegundos entre elas.
        if (const float f = GUITARRA[p]; f > 0)
            for (int i = 0; i < 4; i++) {
                const int ordem = p % 4 < 2 ? i : 3 - i;  // palhetada para baixo e para cima
                guitarra[i].tocar(acorde.notas[i] + 12, f, static_cast<int>(ordem * 0.004f * taxa),
                                  f > 0.7f ? 0.24f : 0.1f, taxa);
            }
        // Metais respondem no fim das frases.
        if (compasso % 4 == 3 && (p == 6 || p == 8 || p == 14)) {
            corteDosMetais.tocar();
            for (int n : acorde.notas)
                metais.livre().tocar(n + 12, 0.9f, duracao(p == 8 ? 4 : 1.3f), 0.05f, taxa);
        }
        // Sinos: arpejo do acorde em colcheias, subindo e descendo.
        if (p % 2 == 0) {
            constexpr int CAMINHO[8] = {0, 1, 2, 3, 2, 3, 1, 2};
            const int k = p / 2;
            sinos.livre().tocar(acorde.notas[CAMINHO[k]] + (k == 3 || k == 5 ? 24 : 12),
                                k % 4 == 0 ? 0.8f : 0.55f, duracao(1.5f), SINOS, taxa);
        }
        // Na segunda volta o solo descansa na parte A.
        if (!segundaVolta || parteB)
            for (const NotaDoSolo& n : SOLO)
                if (n.compasso == compasso && n.passo == p)
                    solo.tocar(n.nota, 0.9f, duracao(static_cast<float>(n.duracao) - 0.25f));

        passo = (passo + 1) % (PASSOS * COMPASSOS * 2);
        contagem++;
        const double atraso = contagem % 2 ? BALANCO : 0.0;
        proximoPasso = (static_cast<double>(contagem) + atraso) * amostrasPorPasso;
    }
    int64_t contagem = 0;

    void tocarBateria(int p, bool parteB, bool virada) {
        const float humano = 0.94f + 0.06f * ruido.passo();
        if (const float f = (parteB ? BUMBO_B : BUMBO_A)[p]; f > 0) bateria.tocarBumbo(f);
        if (virada && p >= 10) {
            // Virada: caixa crescendo e tons descendo.
            if (p < 13)
                bateria.tocarCaixa(0.35f + 0.12f * static_cast<float>(p - 10));
            else
                bateria.tocarTom(0.9f, 200.0f - 45.0f * static_cast<float>(p - 13));
            return;
        }
        if (const float f = CAIXA[p]; f > 0) bateria.tocarCaixa(f * humano);
        bateria.tocarChimbal(CHIMBAL[p] * humano, p == 14);
    }

    void tocarBaixo(int p, const Acorde& a, const Acorde& seguinte) {
        switch (p) {
            case 0:
                baixo.tocar(a.baixo, 1.0f, duracao(2.4f));
                break;
            case 3:
                baixo.tocar(a.baixo, 0.6f, duracao(0.7f));
                break;
            case 6:
                baixo.tocar(a.baixo + 12, 0.85f, duracao(0.9f));
                break;
            case 8:
                baixo.tocar(a.baixo, 0.95f, duracao(1.6f));
                break;
            case 10:
                baixo.tocar(a.baixo + a.quinta, 0.75f, duracao(0.9f));
                break;
            case 11:
                baixo.tocar(a.baixo + 12, 0.8f, duracao(1.6f));
                break;
            // Um semitom abaixo do próximo acorde: puxa o ouvido para ele.
            case 14:
                baixo.tocar(seguinte.baixo - 1, 0.7f, duracao(1.6f));
                break;
            default:
                break;
        }
    }

    Estereo misturar() {
        float g[CAMADAS];
        for (int i = 0; i < CAMADAS; i++) g[i] = ganhos[i].passo();
        const float c = chiado.passo();

        const Estereo bat = bateria.passo();
        const float bx = baixo.passo() * g[BAIXO];
        const Estereo pn = chorusPiano.passo(piano.passo() * 0.16f * g[PIANO_EL]);
        filtroCordas.passo(cordas.passo() * 0.13f);
        const Estereo cd = chorusCordas.passo(filtroCordas.grave * g[CORDAS]);

        float gt = 0;
        for (Corda& corda : guitarra) gt += corda.passo();
        filtroGuitarra.passo(gt * 0.17f);
        const float guit = filtroGuitarra.aguda * g[GUITARRA_EL];

        const float abertura = corteDosMetais.passo();
        if ((contador & 15) == 0) {
            filtroMetais.ajustar(500.0f + 3600.0f * abertura, 0.8f, taxa);
            // Longe da estação o som também afina, como num radinho.
            const float corte = 18000.0f * std::exp2(-3.2f * c);
            radinhoE.ajustar(corte, 0.7f, taxa);
            radinhoD.ajustar(corte, 0.7f, taxa);
        }
        contador++;
        filtroMetais.passo(metais.passo() * 0.26f);
        const float mt = filtroMetais.grave * g[METAIS];
        const float sl = solo.passo() * 0.30f * g[SOLO_SINT];
        const float sn = sinos.passo() * 0.13f * g[SINOS_FM];

        tremolo += 4.6f / taxa;
        if (tremolo >= 1) tremolo -= 1;
        const float vai = 0.22f * seno(tremolo);

        const float gb = g[BATERIA] * 0.62f;
        float e = bat.e * gb + bx * 0.52f + pn.e * (1 + vai) + cd.e + guit * 0.45f + mt * 0.8f +
                  sl + sn * 0.6f;
        float d = bat.d * gb + bx * 0.52f + pn.d * (1 - vai) + cd.d + guit * 1.0f + mt * 0.6f + sl +
                  sn * 1.1f;

        const float tc = teclado.passo() * 0.30f;
        const Estereo ec = eco.passo(sl * 0.5f + sn * 0.6f + guit * 0.25f + tc * 0.35f);
        const Estereo rv =
            reverb.passo((bat.e * gb * 0.18f + (pn.e + pn.d) * 0.22f + (cd.e + cd.d) * 0.3f +
                          mt * 0.4f + sl * 0.4f + sn * 0.6f + guit * 0.2f + tc * 0.4f) *
                         0.5f);
        e += ec.e * 0.5f + rv.e * 0.45f;
        d += ec.d * 0.5f + rv.d * 0.45f;

        const float n = nivel.passo();
        e *= n;
        d *= n;

        // Sintonia: a música some e o chiado cresce, com energia parecida.
        radinhoE.passo(e);
        radinhoD.passo(d);
        const float musica = seno(0.25f * (1.0f - c));
        oscilacao = limpar(oscilacao + 0.0006f * (ruido.passo() - oscilacao));
        filtroChiado.passo(ruido.passo());
        const float ch = (filtroChiado.media + 0.25f * filtroChiado.aguda) * c *
                         (0.17f + 2.0f * std::fabs(oscilacao));

        // O teclado é de quem toca: não passa pela sintonia.
        const float v = volume.passo();
        return {saturar((radinhoE.grave * musica + ch + tc) * 1.15f) * v,
                saturar((radinhoD.grave * musica + ch + tc) * 1.15f) * v};
    }
};

}  // namespace radio
