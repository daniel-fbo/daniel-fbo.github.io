// Shaders GLSL da cena. As cores chegam em sRGB e saem sem conversão, para
// casar com as do CSS.
const RUIDO = /* glsl */ `
float acaso(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}
float ruido(float x, float linha) {
  float i = floor(x), f = fract(x);
  return mix(acaso(vec2(i, linha)), acaso(vec2(i + 1.0, linha)), f * f * (3.0 - 2.0 * f));
}
`;

// Céu, fruta e mar num só retângulo do tamanho da tela.
export const FUNDO_VERT = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 1.0, 1.0);
}`;

export const FUNDO_FRAG = /* glsl */ `
precision highp float;
varying vec2 vUv;
uniform vec2 uTela;        // tamanho em pixels de CSS
uniform float uHorizonte;  // altura do céu
uniform float uDial;       // altura do dial, logo abaixo do horizonte
uniform float uTempo;
uniform float uPasso;      // pixels de CSS por pixel da tela
uniform float uEstrelas;
uniform vec3 uSom;         // graves, médios e agudos da música, de 0 a 1
uniform vec3 uAstro;       // centro x, centro y, largura
uniform vec3 uCeu1, uCeu2, uCeu3, uMar, uFruta, uCasa, uMorro, uClaro;
uniform sampler2D uEmblema;
${RUIDO}
float borda(float d) { return smoothstep(uPasso, -uPasso, d); }
float capsula(vec2 p, float w, float r) {
  p.x -= clamp(p.x, -w, w);
  return length(p) - r;
}
// Nuvens chapadas e compridas, em fileiras que andam devagar.
float nuvens(vec2 p, float linha, float lado) {
  float i0 = floor(p.x / lado), d = 1e3;
  for (float k = -1.0; k <= 1.0; k++) {
    float i = i0 + k, a = acaso(vec2(i, linha));
    if (a < 0.42) continue;
    float b = acaso(vec2(i, linha + 7.0));
    float w = lado * (0.1 + 0.16 * b);
    vec2 q = p - vec2((i + 0.35 + 0.3 * b) * lado, (a - 0.7) * 26.0);
    d = min(d, capsula(q, w, 6.0));
    d = min(d, capsula(q - vec2(w * (b - 0.5), -8.0), w * 0.5, 7.0));
    d = min(d, capsula(q - vec2(w * (0.9 - a), 9.0), w * 0.6, 4.0));
  }
  return borda(d);
}
vec3 ceu(vec2 p) {
  float t = p.y / uHorizonte;
  vec3 c = mix(uCeu1, uCeu2, borda(uHorizonte * 0.26 - p.y));
  c = mix(c, uCeu3, borda(uHorizonte * 0.62 - p.y));
  vec2 g = floor(p / 38.0);
  float a = acaso(g);
  vec2 q = fract(p / 38.0) - vec2(0.2 + 0.6 * acaso(g + 3.0), 0.2 + 0.6 * acaso(g + 9.0));
  float brilho = 0.65 + 0.35 * sin(uTempo * (0.4 + a) + a * 40.0);
  float ponto = step(0.55, a) * borda(length(q) * 38.0 - (0.6 + 1.1 * fract(a * 7.0)));
  c = mix(c, uClaro, ponto * brilho * uEstrelas * smoothstep(0.75, 0.3, t));
  c = mix(c, mix(uCeu1, uCeu2, 0.5), nuvens(p - vec2(uTempo * 3.0, uHorizonte * 0.17), 1.0, 300.0));
  c = mix(c, mix(uCeu2, uCeu3, 0.5), nuvens(p - vec2(uTempo * 5.0, uHorizonte * 0.5), 2.0, 380.0));

  // Fruta, com halo em dois discos chapados e o mar dela balançando.
  float raio = uAstro.z * 0.5;
  float d = length(p - uAstro.xy - vec2(0.0, raio * 0.28));
  c = mix(c, uFruta, 0.09 * borda(d - raio * (2.0 + 0.7 * uSom.x)) + 0.12 * borda(d - raio * (1.42 + 0.32 * uSom.x)));
  vec2 e = (p - uAstro.xy) / uAstro.z + 0.5;
  // A leitura fica fora de qualquer if: dentro dele, a placa erra o nível de
  // detalhe na borda e desenha uma moldura em volta da fruta.
  vec2 dentro = step(vec2(0.0), e) * step(e, vec2(1.0));
  vec2 lido = clamp(e, 0.0, 1.0);
  vec4 m = texture2D(uEmblema, vec2(lido.x, 1.0 - lido.y)) * dentro.x * dentro.y;
  c = mix(c, uFruta, m.r);
  float nivel = 0.735 + (0.028 + 0.05 * uSom.y) * sin(e.x * 19.0 + uTempo * 0.9) + 0.01 * sin(uTempo * 0.5);
  c = mix(c, uMorro, m.b * borda((nivel - e.y) * uAstro.z));
  c = mix(c, uCasa, m.g);
  return c;
}
// Reflexos em traços horizontais, que crescem ao se aproximar.
vec4 mar(vec2 p) {
  float r = p.y - uHorizonte, alto = uTela.y - uHorizonte;
  float k = log2(r / 9.0 + 1.0) * 5.0;
  float linha = floor(k);
  // Meio da fileira: a escala não muda dentro do traço, que fica horizontal.
  float meio = 9.0 * (exp2((linha + 0.5) / 5.0) - 1.0);
  float x = (p.x - uTela.x * 0.5) / (meio + 26.0);
  float fora = abs(fract(k) - 0.5) * 2.0;
  float suave = uPasso * 10.0 / (meio * 0.14 + 1.5);
  float onda = ruido(x * 4.0 + uTempo * (0.2 + 0.12 * acaso(vec2(linha, 1.0))) + linha * 17.0, linha);
  vec3 c = mix(mix(uMar, uCeu3, 0.2), uMar, smoothstep(0.0, uDial * 0.45, r));
  // No texto, o brilho fica quase nulo para preservar o contraste.
  float calmo = smoothstep(uDial * 1.15, uDial * 0.75, r);
  // A espessura segue a altura da onda: traços afilados nas pontas.
  float crista = clamp((onda - 0.55) * 2.6, 0.0, 0.75);
  c = mix(c, uClaro, smoothstep(fora - 0.05 - 0.1 * suave, fora + 0.05 + 0.1 * suave, crista) * step(0.01, crista) * mix(0.02, 0.1, calmo));
  // Com som, o reflexo alarga junto com os graves.
  float largura = uAstro.z * (0.42 + 0.3 * r / uDial) * (1.0 + 0.6 * uSom.x);
  float lado = abs(p.x - uAstro.x) / largura;
  float luz = clamp((ruido(x * 6.5 - uTempo * 0.45 + linha * 5.0, linha + 40.0) + 0.35 - lado * 0.95) * 1.5, 0.0, 0.7);
  c = mix(c, uFruta, smoothstep(fora - 0.05 - 0.1 * suave, fora + 0.05 + 0.1 * suave, luz) * step(0.01, luz) * calmo * 0.55);
  return vec4(c, smoothstep(alto, alto * 0.45, r));
}
void main() {
  vec2 p = vec2(vUv.x, 1.0 - vUv.y) * uTela;
  vec4 c = p.y < uHorizonte ? vec4(ceu(p), 1.0) : mar(p);
  gl_FragColor = vec4(c.rgb * c.a, c.a);
}`;

export const PREDIO_VERT = /* glsl */ `
attribute float aSemente;
varying vec3 vLocal, vNormal2;
varying float vSemente;
varying vec2 vTamanho;
void main() {
  vec3 tamanho = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
  vLocal = position * tamanho;
  vNormal2 = normal;
  vSemente = aSemente;
  vTamanho = tamanho.xy;
  gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
}`;

export const PREDIO_FRAG = /* glsl */ `
precision highp float;
varying vec3 vLocal, vNormal2;
varying float vSemente;
varying vec2 vTamanho;
uniform float uTempo, uLuzes; // uLuzes: fração de janelas acesas
uniform vec3 uCasa, uMorro, uLuz;
${RUIDO}
void main() {
  bool frente = vNormal2.z > 0.5;
  // Lateral e telhado um tom acima: separa os volumes sem usar degradê.
  vec3 c = mix(uCasa, uMorro, (frente ? 0.0 : 0.38) + 0.2 * max(fract(vSemente * 13.0), 0.0));
  // Só janelas inteiras, centradas na fachada. Semente negativa: telhado.
  if (frente && vSemente >= 0.0) {
    vec2 vao = vec2(4.0, 4.4), n = max(floor((vTamanho - 1.4) / vao), 1.0);
    vec2 q = vec2(vLocal.x / vao.x + n.x * 0.5, (vTamanho.y - 1.0 - vLocal.y) / vao.y);
    vec2 i = floor(q), f = abs(fract(q) - 0.5), w = fwidth(q);
    float dentro = step(0.0, i.x) * step(i.x, n.x - 1.0) * step(0.0, i.y) * step(i.y, n.y - 1.0);
    float a = acaso(i + vSemente * 91.0);
    float turno = floor(uTempo / 14.0 + a * 9.0);
    // Cada janela tem seu limiar: acendem uma a uma conforme anoitece.
    float limiar = acaso(i + vSemente * 57.0 + turno * 0.37);
    float acesa = smoothstep(limiar, limiar + 0.03, uLuzes);
    vec2 j = smoothstep(vec2(0.21) + w * 0.5, vec2(0.21) - w * 0.5, f);
    c = mix(c, uLuz, j.x * j.y * acesa * dentro);
  }
  gl_FragColor = vec4(c, 1.0);
}`;

export const CHAPADO_VERT = /* glsl */ `
void main() { gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
export const CHAPADO_FRAG = /* glsl */ `
precision highp float;
uniform vec3 uCor, uCeu3;
uniform float uLonge;
void main() { gl_FragColor = vec4(mix(uCor, uCeu3, uLonge), 1.0); }`;

// Bolhas de sabão: retângulos voltados para a tela, animados no vértice.
export const BOLHA_VERT = /* glsl */ `
attribute vec4 aBolha; // x, fase, tamanho, ritmo
uniform vec2 uTela;
uniform float uHorizonte, uTempo;
uniform vec3 uSom;
varying vec2 vP;
varying float vVida, vFase, vRaio;
void main() {
  float vida = fract(aBolha.y + uTempo * aBolha.w);
  vec2 centro = vec2(
    aBolha.x * uTela.x + sin(uTempo * 0.35 + aBolha.y * 30.0) * 22.0 + vida * 50.0,
    mix(uHorizonte - 4.0, uHorizonte * 0.1, vida)
  );
  vP = position.xy * 2.0;
  vVida = vida;
  vFase = aBolha.y;
  vRaio = aBolha.z;
  vec2 p = centro + position.xy * 2.0 * (aBolha.z + 1.0) * (1.0 + 0.5 * uSom.y + 0.6 * uSom.z) * smoothstep(0.0, 0.12, vida);
  gl_Position = vec4(p.x / uTela.x * 2.0 - 1.0, 1.0 - p.y / uTela.y * 2.0, 0.0, 1.0);
}`;

export const BOLHA_FRAG = /* glsl */ `
precision highp float;
varying vec2 vP;
varying float vVida, vFase, vRaio;
uniform float uTempo;
uniform vec3 uClaro;
// Distância até uma estrela de cinco pontas, de raio r. Dobra o plano pelos
// eixos de simetria até sobrar meia ponta, e mede a distância a essa aresta.
float estrela(vec2 p, float r) {
  const vec2 k1 = vec2(0.809017, -0.587785), k2 = vec2(-0.809017, -0.587785);
  p.x = abs(p.x);
  p -= 2.0 * max(dot(k1, p), 0.0) * k1;
  p -= 2.0 * max(dot(k2, p), 0.0) * k2;
  p.x = abs(p.x);
  p.y -= r;
  vec2 aresta = 0.5 * vec2(-k1.y, k1.x) - vec2(0.0, 1.0);
  float h = clamp(dot(p, aresta) / dot(aresta, aresta), 0.0, r);
  return length(p - aresta * h) * sign(p.y * aresta.x - p.x * aresta.y);
}
void main() {
  vec2 p = vec2(vP.x, vP.y);
  float d = length(p), w = 1.2 / vRaio;
  float dentro = smoothstep(1.0, 1.0 - w, d);
  float aro = smoothstep(0.55, 1.0, d);
  // Película fina: a cor gira com o ângulo e com a espessura.
  vec3 cor = 0.6 + 0.4 * cos(6.283 * (vec3(0.0, 0.33, 0.67) + d * 0.9 + vFase + 0.12 * atan(p.y, p.x) + uTempo * 0.04));
  // Estrela pintada na bolha: perto da borda a superfície se curva e a comprime.
  // Ela balança e desliza de leve, como se a bolha girasse.
  float giro = 0.3 * sin(uTempo * 0.6 + vFase * 20.0);
  vec2 s = p * (1.0 + 0.45 * d * d) - 0.07 * vec2(sin(uTempo * 0.5 + vFase * 9.0), cos(uTempo * 0.4 + vFase * 7.0));
  vec2 q = mat2(cos(giro), sin(giro), -sin(giro), cos(giro)) * vec2(s.x, -s.y);
  float marca = smoothstep(w * 0.6, -w * 0.6, estrela(q, 0.52) - 0.07);
  // Reflexos em arco, afinando nas pontas: o maior em cima, o menor embaixo.
  float lado = dot(p / max(d, 0.001), vec2(-0.707));
  float arco = 0.075 * smoothstep(0.62, 0.95, lado) + 0.045 * smoothstep(0.82, 0.98, -lado);
  float reflexo = smoothstep(w * 0.6, -w * 0.6, abs(d - 0.79) - arco) * step(0.001, arco);
  float brilho = max(marca * 0.9, reflexo);
  float a = dentro * (0.07 + 0.6 * aro * aro) * smoothstep(1.0, 0.9, vVida);
  vec3 c = mix(cor, uClaro, 0.35);
  float b = brilho * 0.85 * smoothstep(1.0, 0.9, vVida);
  gl_FragColor = vec4(mix(c * a, uClaro, b), mix(a, 1.0, b));
}`;
