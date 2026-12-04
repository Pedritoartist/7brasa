// ===== Flipbook: troca os quadros do vídeo conforme a pessoa rola =====

// 1) Configuração
const QUADROS_NO_VIDEO = 119;                    // quantas imagens existem em cada pasta
const telaPequena = window.innerWidth < 800;     // celular?
// Celular: quadros recortados só na área que aparece (720x540, nítidos e leves).
// Computador: quadros grandes (1280 px) para a tela inteira.
const PASTA = telaPequena ? 'img/corte-celular/' : 'img/corte-grande/';
// No celular baixamos 1 quadro sim, 1 não (60 no total). A fluidez vem da
// "mistura" entre quadros vizinhos (passo 5), então quase não se nota a diferença.
const PULO = telaPequena ? 2 : 1;
// FOCO_X: onde fica o centro do corte na horizontal (0 = esquerda, 1 = direita)
const FOCO_X = telaPequena ? 0.5 : 0.58;

// Lista dos números de arquivo que vamos usar (sempre inclui o último quadro)
const numeros = [];
for (let n = 1; n <= QUADROS_NO_VIDEO; n += PULO) numeros.push(n);
if (numeros[numeros.length - 1] !== QUADROS_NO_VIDEO) numeros.push(QUADROS_NO_VIDEO);
const TOTAL = numeros.length;

// 2) Elementos da página
const cena = document.getElementById('cena');
const tela = document.getElementById('tela');
const pincel = tela.getContext('2d');
const barra = document.getElementById('barra');
const carregando = document.getElementById('carregando');
const textoInicio = document.querySelector('.texto-inicio');

// 3) Ordem de carregamento "inteligente": 1º o quadro inicial e o final,
//    depois 1 a cada 16, 8, 4, 2 e por fim todos. Em pouco tempo o corte
//    já funciona inteiro e vai ficando mais suave conforme o resto chega.
const ordem = [0, TOTAL - 1];
for (const salto of [16, 8, 4, 2, 1]) {
  for (let i = 0; i < TOTAL; i += salto) if (!ordem.includes(i)) ordem.push(i);
}

const quadros = new Array(TOTAL);
let carregados = 0;
let proximo = 0;
function baixarProximo() {                       // baixa 6 por vez, na ordem acima
  if (proximo >= ordem.length) return;
  const i = ordem[proximo++];
  const img = new Image();
  img.decoding = 'async';
  img.src = PASTA + 'quadro-' + String(numeros[i]).padStart(3, '0') + '.webp';
  img.onload = () => {
    quadros[i] = img;
    carregados++;
    barra.style.width = (carregados / TOTAL * 100) + '%';
    if (carregados === TOTAL) carregando.classList.add('pronto');
    precisaDesenhar = true;
    animar();
    baixarProximo();
  };
  img.onerror = baixarProximo;
}
for (let k = 0; k < 6; k++) baixarProximo();

// Acha o quadro já carregado mais próximo de "indice" (procurando para os dois lados)
function maisProximo(indice) {
  for (let d = 0; d < TOTAL; d++) {
    if (quadros[indice - d]) return indice - d;
    if (quadros[indice + d]) return indice + d;
  }
  return -1;
}

// 4) Tamanho do canvas (nítido em telas "retina", no máximo 2x)
function ajustarTamanho() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  tela.width = Math.round(tela.clientWidth * dpr);
  tela.height = Math.round(tela.clientHeight * dpr);
  precisaDesenhar = true;
  animar();
}

// Desenha uma imagem "cobrindo" o canvas (como background-size: cover)
function pintar(img, opacidade) {
  const escala = Math.max(tela.width / img.naturalWidth, tela.height / img.naturalHeight);
  const largura = img.naturalWidth * escala;
  const altura = img.naturalHeight * escala;
  pincel.globalAlpha = opacidade;
  pincel.drawImage(img, (tela.width - largura) * FOCO_X, (tela.height - altura) / 2, largura, altura);
}

// 5) O segredo da fluidez:
//    - "posAlvo" é o quadro que a rolagem pede (pode ser quebrado: 12,4).
//    - "posAtual" corre atrás do posAlvo aos poucos (20% da distância por quadro da tela),
//      então rolagens rápidas viram um deslizar suave, sem pulos.
//    - Se o posAtual é 12,4, desenhamos o quadro 12 e, por cima, o 13 com 40% de opacidade:
//      a "mistura" cria os quadros intermediários que não existem.
let posAlvo = 0, posAtual = 0, precisaDesenhar = true, animando = false;

function desenharMisturado(posicao) {
  const a = Math.floor(posicao), fracao = posicao - a;
  const i1 = maisProximo(a);
  if (i1 === -1) return;
  pintar(quadros[i1], 1);
  const i2 = a + 1;
  if (fracao > 0.02 && quadros[i2] && i1 === a) pintar(quadros[i2], fracao);
  pincel.globalAlpha = 1;
}

function passo() {
  const diferenca = posAlvo - posAtual;
  posAtual = Math.abs(diferenca) < 0.01 ? posAlvo : posAtual + diferenca * 0.2;
  desenharMisturado(posAtual);
  precisaDesenhar = false;
  if (posAtual !== posAlvo) requestAnimationFrame(passo); // ainda chegando: continua
  else animando = false;
}

function animar() {
  if (animando || (!precisaDesenhar && posAtual === posAlvo)) return;
  animando = true;
  requestAnimationFrame(passo);
}

// 6) A cada rolagem: calcula o progresso (0 a 1) dentro da cena
function aoRolar() {
  const caixa = cena.getBoundingClientRect();
  const distancia = caixa.height - window.innerHeight;
  const progresso = distancia > 0 ? Math.min(Math.max(-caixa.top / distancia, 0), 1) : 0;

  // Passa o progresso para o CSS (textos aparecem/somem)
  document.documentElement.style.setProperty('--progresso', progresso.toFixed(3));
  // Texto do início já sumiu? "Desliga" de verdade (botão invisível não recebe toque)
  textoInicio.style.visibility = progresso > 0.25 ? 'hidden' : '';

  posAlvo = progresso * (TOTAL - 1);
  animar();
}

// 7) Acessibilidade: quem pediu "menos movimento" vê só a imagem final, parada
const menosMovimento = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
window.addEventListener('resize', ajustarTamanho);

// 8) CELULAR: o corte "toca sozinho" no primeiro sinal de interação
//    (toque, começo de rolagem, tecla), como um vídeo curto. Tocar no vídeo repete.
const DURACAO = 2600;                            // milissegundos do corte inteiro
let tocando = false;

// Curva "acelera e desacelera": começa e termina devagar, como um movimento real
const suave = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

function tocarCorte() {
  if (tocando) return;
  tocando = true;
  document.documentElement.classList.add('tocou');  // esconde a dica "Toque para cortar"
  const inicio = performance.now();
  function quadro(agora) {
    const t = Math.min((agora - inicio) / DURACAO, 1);
    posAlvo = posAtual = suave(t) * (TOTAL - 1);
    desenharMisturado(posAtual);
    if (t < 1) requestAnimationFrame(quadro);
    else tocando = false;
  }
  requestAnimationFrame(quadro);
}

// Espera os quadros chegarem (no máximo 1,5 s) antes de tocar, para não "pular"
function quandoPronto(acao) {
  const limite = performance.now() + 1500;
  (function checar() {
    if (carregados >= TOTAL || performance.now() > limite) acao();
    else setTimeout(checar, 100);
  })();
}

const modoToque = telaPequena && !menosMovimento;

if (menosMovimento) {
  posAlvo = posAtual = TOTAL - 1;
  ajustarTamanho();
} else if (modoToque) {
  document.documentElement.classList.add('modo-toque');
  document.querySelector('.dica').textContent = 'Toque para ver o corte';
  ajustarTamanho();
  const primeiroSinal = () => {
    ['touchstart', 'pointerdown', 'wheel', 'scroll', 'keydown'].forEach((ev) =>
      window.removeEventListener(ev, primeiroSinal));
    quandoPronto(tocarCorte);
  };
  ['touchstart', 'pointerdown', 'wheel', 'scroll', 'keydown'].forEach((ev) =>
    window.addEventListener(ev, primeiroSinal, { passive: true }));
  // Tocar no vídeo (depois do 1º corte) repete do começo
  tela.addEventListener('click', () => { if (!tocando && posAtual > 0) tocarCorte(); });
} else {
  ajustarTamanho();
  window.addEventListener('scroll', aoRolar, { passive: true });
  aoRolar();
}
