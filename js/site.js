// ===== Animações gerais da página =====

// 1) "Revelar ao rolar": quando um elemento com a classe .revelar entra na tela,
//    ganha a classe .visivel e o CSS faz ele subir suavemente.
//    O IntersectionObserver é um "vigia" do navegador: avisa quando algo aparece na tela,
//    sem precisar calcular nada a cada rolagem (por isso é leve no celular).
const vigia = new IntersectionObserver((entradas) => {
  entradas.forEach((entrada) => {
    if (entrada.isIntersecting) {
      entrada.target.classList.add('visivel');
      vigia.unobserve(entrada.target);          // já apareceu: não precisa vigiar mais
    }
  });
}, { threshold: 0.2 });                         // dispara quando 20% do elemento estiver visível

document.querySelectorAll('.revelar').forEach((el) => vigia.observe(el));

// 2) A bolinha do WhatsApp não precisa de JavaScript: o CSS (position: fixed) já a mantém na tela.

// 2b) Barra do alto: transparente no começo, escura depois que a pessoa rola um pouco
const barraTopo = document.getElementById('barra-topo');
function atualizarBarra() { barraTopo.classList.toggle('rolou', window.scrollY > 30); }
window.addEventListener('scroll', atualizarBarra, { passive: true });
atualizarBarra();

// 3) Galeria: tocar numa foto abre a versão grande numa janela (<dialog>)
const botoesFoto = [...document.querySelectorAll('.galeria button')];
const janela = document.getElementById('janela-foto');
const fotoGrande = document.getElementById('foto-grande');
const legenda = document.getElementById('foto-legenda');
let atual = 0;

function mostrarFoto(i) {
  atual = (i + botoesFoto.length) % botoesFoto.length;   // dá a volta: depois da última, vem a 1ª
  const botao = botoesFoto[atual];
  fotoGrande.src = botao.dataset.grande;                // só agora a foto grande é baixada
  fotoGrande.alt = botao.querySelector('img').alt;
  legenda.textContent = botao.dataset.legenda;
}

botoesFoto.forEach((botao, i) => {
  botao.addEventListener('click', () => { mostrarFoto(i); janela.showModal(); });
});
document.getElementById('jf-fechar').addEventListener('click', () => janela.close());
document.getElementById('jf-anterior').addEventListener('click', () => mostrarFoto(atual - 1));
document.getElementById('jf-proxima').addEventListener('click', () => mostrarFoto(atual + 1));

// Setas do teclado no computador
janela.addEventListener('keydown', (e) => {
  if (e.key === 'ArrowLeft') mostrarFoto(atual - 1);
  if (e.key === 'ArrowRight') mostrarFoto(atual + 1);
});
// Tocar no fundo escuro (fora da foto) também fecha
janela.addEventListener('click', (e) => { if (e.target === janela || e.target.tagName === 'FIGURE') janela.close(); });
// Ao fechar, a pessoa volta exatamente para a foto que abriu (bom para quem usa teclado)
janela.addEventListener('close', () => botoesFoto[atual].focus({ preventScroll: true }));

// Deslizar o dedo para o lado troca de foto (celular)
let inicioX = null;
janela.addEventListener('touchstart', (e) => { inicioX = e.touches[0].clientX; }, { passive: true });
janela.addEventListener('touchend', (e) => {
  if (inicioX === null) return;
  const distancia = e.changedTouches[0].clientX - inicioX;
  if (Math.abs(distancia) > 50) mostrarFoto(atual + (distancia < 0 ? 1 : -1));
  inicioX = null;
});
