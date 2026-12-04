// ===== Flipbook: troca os quadros do vídeo conforme a pessoa rola =====

// 1) Configuração
const QUADROS_NO_VIDEO = 119;                    // quantas imagens existem na pasta
const telaPequena = window.innerWidth < 800;     // celular? usa as imagens menores (mais leves)
const PASTA = telaPequena ? 'img/corte-pequeno/' : 'img/corte-grande/';
// No celular usamos 1 quadro sim, 1 não (60 em vez de 119): metade do peso,
// e na tela pequena a diferença quase não aparece.
const PULO = telaPequena ? 2 : 1;

// No celular a tela é "em pé" e o vídeo é "deitado": vamos cortar as laterais.
// FOCO_X diz onde fica o centro do corte (0 = esquerda, 1 = direita).
const FOCO_X = 0.58;

// Lista dos números de arquivo que vamos usar (sempre inclui o último quadro)
const numeros = [];
for (let n = 1; n <= QUADROS_NO_VIDEO; n += PULO) numeros.push(n);
if (numeros[numeros.length - 1] !== QUADROS_NO_VIDEO) numeros.push(QUADROS_NO_VIDEO);
const TOTAL = numeros.length;

// 2) Elementos da página
const cena = document.getElementById('cena');
const tela = document.getElementById('tela');
const pincel = tela.getContext('2d');            // o "pincel" que desenha no canvas
const barra = document.getElementById('barra');
const carregando = document.getElementById('carregando');
const textoInicio = document.querySelector('.texto-inicio');

// 3) Ordem de carregamento "inteligente":
//    1º o quadro inicial, depois 1 a cada 16, 1 a cada 8, 4, 2 e por fim todos.
//    Assim, em pouco tempo já existe um quadro em cada parte do corte,
//    e a animação vai ficando mais suave conforme o resto chega.
const ordem = [0];
for (const salto of [16, 8, 4, 2, 1]) {
  for (let i = 0; i < TOTAL; i += salto) if (!ordem.includes(i)) ordem.push(i);
}
if (!ordem.includes(TOTAL - 1)) ordem.splice(1, 0, TOTAL - 1); // o último quadro logo no começo

const quadros = new Array(TOTAL);
let carregados = 0;
let quadroDesejado = 0;                          // o quadro que a rolagem está pedindo agora
let quadroNaTela = -1;                           // o quadro que está desenhado de verdade

// Baixa 6 imagens por vez, na ordem acima (o navegador não fica sobrecarregado)
let proximo = 0;
function baixarProximo() {
  if (proximo >= ordem.length) return;
  const i = ordem[proximo++];
  const img = new Image();
  img.src = PASTA + 'quadro-' + String(numeros[i]).padStart(3, '0') + '.webp';
  img.onload = () => {
    quadros[i] = img;
    carregados++;
    barra.style.width = (carregados / TOTAL * 100) + '%';
    if (carregados === TOTAL) carregando.classList.add('pronto');
    desenhar(quadroDesejado);                    // talvez agora exista um quadro mais próximo
    baixarProximo();
  };
  img.onerror = baixarProximo;
}
for (let k = 0; k < 6; k++) baixarProximo();

// 4) Ajusta o tamanho do canvas à tela (com nitidez em telas "retina")
function ajustarTamanho() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  tela.width = tela.clientWidth * dpr;
  tela.height = tela.clientHeight * dpr;
  quadroNaTela = -1;                             // mudou o tamanho: precisa redesenhar
  desenhar(quadroDesejado);
}

// 5) Desenha o quadro pedido. Se ele ainda não chegou, usa o mais próximo que já chegou.
function desenhar(indice) {
  let escolhido = -1;
  for (let d = 0; d < TOTAL; d++) {
    if (quadros[indice - d]) { escolhido = indice - d; break; }
    if (quadros[indice + d]) { escolhido = indice + d; break; }
  }
  if (escolhido === -1 || escolhido === quadroNaTela) return;

  const img = quadros[escolhido];
  // "cover": a imagem cobre a tela toda, como background-size: cover
  const escala = Math.max(tela.width / img.naturalWidth, tela.height / img.naturalHeight);
  const largura = img.naturalWidth * escala;
  const altura = img.naturalHeight * escala;
  const x = (tela.width - largura) * FOCO_X;     // horizontal: usa o FOCO_X
  const y = (tela.height - altura) / 2;          // vertical: centralizado
  pincel.drawImage(img, x, y, largura, altura);
  quadroNaTela = escolhido;
}

// 6) A cada rolagem, calculamos o "progresso" (0 a 1) dentro da cena
let pedidoPendente = false;

function aoRolar() {
  if (pedidoPendente) return;                    // evita trabalho repetido
  pedidoPendente = true;

  // requestAnimationFrame: desenha no próximo "quadro" da tela (fica suave)
  requestAnimationFrame(() => {
    const caixa = cena.getBoundingClientRect();
    const distancia = caixa.height - window.innerHeight; // quanto dá para rolar dentro da cena
    const progresso = Math.min(Math.max(-caixa.top / distancia, 0), 1); // limita entre 0 e 1

    // Passa o progresso para o CSS (textos aparecem/somem)
    document.documentElement.style.setProperty('--progresso', progresso.toFixed(3));

    // Quando o texto do início já sumiu, "desliga" ele de verdade:
    // assim o botão invisível não recebe toques sem querer (nem o Tab do teclado)
    textoInicio.style.visibility = progresso > 0.25 ? 'hidden' : '';

    quadroDesejado = Math.round(progresso * (TOTAL - 1));
    desenhar(quadroDesejado);
    pedidoPendente = false;
  });
}

// 7) Acessibilidade: quem pediu "menos movimento" vê só a imagem final, parada
const menosMovimento = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

window.addEventListener('resize', ajustarTamanho);

if (menosMovimento) {
  quadroDesejado = TOTAL - 1;                    // desenhar() usa o mais próximo até o último chegar
  ajustarTamanho();
} else {
  ajustarTamanho();
  window.addEventListener('scroll', aoRolar, { passive: true });
  aoRolar();
}
