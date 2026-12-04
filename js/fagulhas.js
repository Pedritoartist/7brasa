// ===== Fagulhas de brasa: pontinhos de fogo subindo devagar na abertura =====
// Ideia de "3D" sem Three.js: cada fagulha tem uma PROFUNDIDADE (0 = longe, 1 = perto).
// As de perto são maiores, mais rápidas e mexem mais quando a pessoa move o mouse/dedo
// (efeito "parallax"). O olho entende isso como espaço de verdade, e custa quase nada.

(function () {
  const palco = document.querySelector('.palco');
  if (!palco) return;

  // Quem pediu "menos movimento" no aparelho não vê animação.
  // (No teste, dá para forçar com ?movimento=1 no endereço.)
  const forcar = new URLSearchParams(location.search).has('movimento');
  if (!forcar && matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  // 1) O canvas das fagulhas: fica por cima do vídeo e por baixo dos textos
  const tela = document.createElement('canvas');
  tela.className = 'fagulhas';
  tela.setAttribute('aria-hidden', 'true');           // é só enfeite: leitor de tela ignora
  palco.querySelector('.sombra').after(tela);
  const pincel = tela.getContext('2d');

  const celular = innerWidth < 800;
  const QUANTIDADE = celular ? 40 : 55;               // menos no celular = mais leve
  // Onde as fagulhas nascem (0 = topo, 1 = pé da tela). No celular o vídeo fica
  // na parte de cima, então elas nascem logo abaixo da carne, onde está a brasa.
  const BASE = celular ? 0.52 : 1.05;

  // 2) Desenhamos UMA fagulha brilhante uma vez só (um "carimbo") e depois só carimbamos.
  //    Isso é muito mais leve do que desenhar um brilho novo a cada quadro.
  const carimbo = document.createElement('canvas');
  carimbo.width = carimbo.height = 64;
  const c = carimbo.getContext('2d');
  const brilho = c.createRadialGradient(32, 32, 0, 32, 32, 32);
  brilho.addColorStop(0, 'rgba(255,236,200,1)');      // miolo quase branco
  brilho.addColorStop(0.18, 'rgba(255,190,110,.95)'); // laranja claro
  brilho.addColorStop(0.45, 'rgba(217,139,78,.35)');  // cobre-claro da marca
  brilho.addColorStop(1, 'rgba(162,88,39,0)');        // cobre sumindo
  c.fillStyle = brilho;
  c.fillRect(0, 0, 64, 64);

  // 3) Tamanho do canvas (até 1,5x em telas "retina": fagulha é pequena, não precisa mais)
  let largura = 0, altura = 0, dpr = 1;
  function ajustar() {
    dpr = Math.min(devicePixelRatio || 1, 1.5);
    largura = tela.clientWidth;
    altura = tela.clientHeight;
    tela.width = Math.round(largura * dpr);
    tela.height = Math.round(altura * dpr);
  }
  ajustar();
  addEventListener('resize', ajustar);

  // 4) Cria uma fagulha com valores um pouco aleatórios (nenhuma igual à outra)
  const sorteio = (min, max) => min + Math.random() * (max - min);
  function nova(espalhada) {
    const z = Math.pow(Math.random(), 1.6);          // a maioria fica "longe" (mais natural)
    return {
      x: sorteio(0, 1),                               // posição em % da largura
      y: espalhada ? sorteio(0.05, BASE) : sorteio(BASE - 0.03, BASE + 0.04), // nasce na brasa
      z,
      tamanho: 3 + z * 10,                             // perto = maior
      subida: (0.025 + z * 0.06) * sorteio(0.7, 1.3), // perto = sobe mais rápido (tela/seg.)
      balanco: sorteio(0, Math.PI * 2),               // cada uma balança num ritmo
      vida: sorteio(0.55, 1),                         // até que altura ela vive
      piscar: sorteio(4, 9),                          // velocidade do "tremeluzir"
    };
  }
  const fagulhas = Array.from({ length: QUANTIDADE }, () => nova(true));

  // 5) Mouse/dedo: um "vento" leve. Fagulhas de perto mexem mais (parallax = profundidade)
  let ventoAlvo = 0, vento = 0;
  addEventListener('pointermove', (e) => { ventoAlvo = (e.clientX / innerWidth - 0.5) * 2; }, { passive: true });

  // 6) O laço de animação
  let rodando = false, ultimo = 0;
  function quadro(agora) {
    if (!rodando) return;
    const dt = Math.min((agora - ultimo) / 1000, 0.05); // segundos desde o último quadro
    ultimo = agora;
    vento += (ventoAlvo - vento) * 0.04;              // o vento muda devagar, sem tranco

    pincel.setTransform(dpr, 0, 0, dpr, 0, 0);
    pincel.clearRect(0, 0, largura, altura);
    pincel.globalCompositeOperation = 'lighter';      // brilhos somam luz, como fogo de verdade

    const t = agora / 1000;
    for (let i = 0; i < fagulhas.length; i++) {
      const f = fagulhas[i];
      f.y -= f.subida * dt;
      const subiu = (BASE - f.y) / (f.vida * BASE);            // 0 = acabou de nascer, 1 = vai apagar
      if (f.y < -0.05 || subiu > 1) { fagulhas[i] = nova(false); continue; }

      // Some aos poucos no final da vida e aparece aos poucos no começo
      const fade = Math.min(subiu * 6, 1) * (1 - subiu);
      const tremor = 0.65 + 0.35 * Math.sin(t * f.piscar + f.balanco);
      const opacidade = fade * tremor * (0.55 + f.z * 0.45);
      if (opacidade < 0.02) continue;

      const x = (f.x + Math.sin(t * 0.8 + f.balanco) * 0.012 * (1 + f.z)
                     + vento * 0.025 * f.z) * largura;
      const tam = f.tamanho * (1 - subiu * 0.5);      // diminui enquanto sobe (esfriando)
      pincel.globalAlpha = opacidade;
      pincel.drawImage(carimbo, x - tam, f.y * altura - tam, tam * 2, tam * 2);
    }
    pincel.globalAlpha = 1;
    requestAnimationFrame(quadro);
  }

  // 7) Só anima quando a abertura está na tela E a aba está aberta (economiza bateria)
  let visivel = true;
  function ligarOuDesligar() {
    const deveRodar = visivel && !document.hidden;
    if (deveRodar && !rodando) { rodando = true; ultimo = performance.now(); requestAnimationFrame(quadro); }
    if (!deveRodar) rodando = false;
  }
  new IntersectionObserver(([e]) => { visivel = e.isIntersecting; ligarOuDesligar(); }).observe(palco);
  document.addEventListener('visibilitychange', ligarOuDesligar);
  ligarOuDesligar();
})();
