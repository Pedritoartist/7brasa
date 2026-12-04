// ===== Faíscas no botão do WhatsApp: um "estalo" pequeno quando a pessoa aperta =====
// Micro-interação: um detalhe curto que recompensa a ação mais importante do site.
// Física igual à das fagulhas da abertura, mas como faísca de "batida":
// saltam para cima e para os lados, a gravidade puxa de volta e elas esfriam rápido.

(function () {
  // Quem pediu "menos movimento" não vê (teste no PC: ?movimento=1 no endereço)
  const forcar = new URLSearchParams(location.search).has('movimento');
  if (!forcar && matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  let tela = null, pincel = null, dpr = 1;
  const faiscas = [];
  let rodando = false, ultimo = 0;

  // O canvas só é criado no 1º aperto (quem não aperta não gasta nada)
  function criarTela() {
    tela = document.createElement('canvas');
    tela.setAttribute('aria-hidden', 'true');
    tela.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:30';
    document.body.appendChild(tela);
    pincel = tela.getContext('2d');
    ajustar();
    addEventListener('resize', ajustar);
  }
  function ajustar() {
    dpr = Math.min(devicePixelRatio || 1, 2);
    tela.width = Math.round(innerWidth * dpr);
    tela.height = Math.round(innerHeight * dpr);
  }

  // Cor pelo calor: quase branca (quente) → laranja → vermelha (fria)
  function cor(c) {
    if (c > 0.7) return '255,236,196';
    if (c > 0.45) return '255,184,90';
    if (c > 0.25) return '240,112,36';
    return '180,48,14';
  }

  const sorteio = (min, max) => min + Math.random() * (max - min);

  function estalo(x, y) {
    if (!tela) criarTela();
    const n = Math.round(sorteio(9, 13));
    for (let i = 0; i < n; i++) {
      // Direção: um leque para cima (entre 200° e 340°), nunca para baixo
      const angulo = sorteio(Math.PI * 1.1, Math.PI * 1.9);
      const velocidade = sorteio(220, 520);
      faiscas.push({
        x, y,
        vx: Math.cos(angulo) * velocidade,
        vy: Math.sin(angulo) * velocidade,
        calor: sorteio(0.85, 1),
        esfria: sorteio(1.1, 1.8),                       // vida curta: ~0,7 s
        largura: sorteio(1.2, 2.4),
      });
    }
    if (!rodando) { rodando = true; ultimo = performance.now(); requestAnimationFrame(quadro); }
  }

  function quadro(agora) {
    const dt = Math.min((agora - ultimo) / 1000, 0.05);
    ultimo = agora;
    pincel.setTransform(dpr, 0, 0, dpr, 0, 0);
    pincel.clearRect(0, 0, innerWidth, innerHeight);
    pincel.globalCompositeOperation = 'lighter';
    pincel.lineCap = 'round';

    for (let i = faiscas.length - 1; i >= 0; i--) {
      const f = faiscas[i];
      f.vy += 900 * dt;                                  // gravidade puxa para baixo
      f.vx *= 1 - 2.2 * dt;                              // o ar freia
      f.vy *= 1 - 2.2 * dt;
      f.x += f.vx * dt;
      f.y += f.vy * dt;
      f.calor -= f.esfria * dt;
      if (f.calor <= 0) { faiscas.splice(i, 1); continue; }

      const rgb = cor(f.calor);
      pincel.globalAlpha = Math.min(f.calor * 1.5, 1);
      // risquinho (rastro do movimento)
      pincel.strokeStyle = `rgb(${rgb})`;
      pincel.lineWidth = f.largura;
      pincel.beginPath();
      pincel.moveTo(f.x, f.y);
      pincel.lineTo(f.x - f.vx * 0.035, f.y - f.vy * 0.035);
      pincel.stroke();
      // brilho em volta
      pincel.globalAlpha *= 0.22;
      pincel.fillStyle = `rgb(${rgb})`;
      pincel.beginPath();
      pincel.arc(f.x, f.y, f.largura * 2, 0, Math.PI * 2);
      pincel.fill();
    }
    pincel.globalAlpha = 1;

    if (faiscas.length) requestAnimationFrame(quadro);
    else { rodando = false; pincel.clearRect(0, 0, innerWidth, innerHeight); } // terminou: para de gastar
  }

  // Todos os links que vão para o WhatsApp
  const botoes = document.querySelectorAll('a[href*="wa.me"]');
  botoes.forEach((botao) => {
    // "pointerdown" = o dedo/mouse ENCOSTOU (antes do clique terminar e o WhatsApp abrir)
    botao.addEventListener('pointerdown', (e) => estalo(e.clientX, e.clientY));
    // Quem usa o teclado (Enter) também vê, saindo do centro do botão
    botao.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter') return;
      const r = botao.getBoundingClientRect();
      estalo(r.left + r.width / 2, r.top + r.height / 2);
    });
  });
})();
