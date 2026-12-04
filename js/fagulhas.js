// ===== Fagulhas de brasa: imitando como fagulhas de verdade se movem =====
// O que estudamos do fogo real e virou código:
//  1. EMPUXO: o ar quente empurra a fagulha para cima. Quanto mais quente, mais forte.
//  2. TURBULÊNCIA: o ar em volta do fogo é bagunçado, então a fagulha faz curvas e zigue-zague.
//  3. ESFRIAMENTO: nasce quase branca, vira laranja, depois vermelha e apaga.
//  4. RASTRO: em fotos e vídeos a fagulha aparece como um "risquinho", não uma bolinha.
//  5. ESTALOS: de vez em quando a lenha estala e solta várias fagulhas rápidas de uma vez.
//  6. RAJADAS: o vento muda e empurra todas juntas para o mesmo lado.
// Profundidade ("3D"): cada fagulha tem um z (0 = longe, 1 = perto). As de perto
// são maiores, mais rápidas e mexem mais com o mouse (parallax).

(function () {
  const palco = document.querySelector('.palco');
  if (!palco) return;

  // Quem pediu "menos movimento" no aparelho não vê animação (teste: ?movimento=1)
  const forcar = new URLSearchParams(location.search).has('movimento');
  if (!forcar && matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  // ---------- 1) O canvas: por cima do vídeo, por baixo dos textos ----------
  const tela = document.createElement('canvas');
  tela.className = 'fagulhas';
  tela.setAttribute('aria-hidden', 'true');              // só enfeite
  palco.querySelector('.sombra').after(tela);
  const pincel = tela.getContext('2d');

  const celular = innerWidth < 800;
  const QUANTIDADE = celular ? 34 : 50;                  // fagulhas "de fundo" ao mesmo tempo
  // Onde fica a brasa (0 = topo, 1 = pé da tela). No celular o vídeo fica em cima.
  const BASE = celular ? 0.47 : 1.02;

  // ---------- 2) As cores do calor (do mais frio ao mais quente) ----------
  const PARADAS = [
    [0.00, [110, 25, 8]],
    [0.20, [190, 50, 15]],
    [0.45, [245, 115, 35]],
    [0.75, [255, 185, 85]],
    [1.00, [255, 240, 205]],
  ];
  function corDoCalor(t) {
    for (let i = 1; i < PARADAS.length; i++) {
      if (t <= PARADAS[i][0]) {
        const [t0, c0] = PARADAS[i - 1], [t1, c1] = PARADAS[i];
        const k = (t - t0) / (t1 - t0);
        return c0.map((v, j) => Math.round(v + (c1[j] - v) * k));
      }
    }
    return PARADAS[PARADAS.length - 1][1];
  }

  // "Carimbos" de brilho: um para cada faixa de temperatura, desenhados UMA vez só.
  const FAIXAS = 10;
  const carimbos = Array.from({ length: FAIXAS }, (_, n) => {
    const [r, g, b] = corDoCalor(n / (FAIXAS - 1));
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const x = c.getContext('2d');
    const brilho = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    brilho.addColorStop(0, `rgba(${r},${g},${b},.55)`);
    brilho.addColorStop(0.35, `rgba(${r},${g},${b},.18)`);
    brilho.addColorStop(1, `rgba(${r},${g},${b},0)`);
    x.fillStyle = brilho;
    x.fillRect(0, 0, 64, 64);
    return c;
  });

  // ---------- 3) Tamanho do canvas ----------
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

  // ---------- 4) Criar fagulhas ----------
  const sorteio = (min, max) => min + Math.random() * (max - min);
  // No computador o fogo fica à direita da imagem: nascem mais ali
  const lugarX = () => (celular || Math.random() < 0.35 ? sorteio(0.05, 0.95) : sorteio(0.5, 1));

  function nova(espalhada, estalo) {
    const z = estalo ? sorteio(0.5, 1) : Math.pow(Math.random(), 1.5); // a maioria fica longe
    const y = espalhada ? sorteio(0.1, BASE) : sorteio(BASE - 0.02, BASE + 0.03);
    return {
      x: lugarX() * largura,
      y: y * altura,
      z,
      vx: sorteio(-1, 1) * altura * 0.03,
      vy: -altura * sorteio(0.05, 0.12) * (0.6 + z) * (estalo ? 4 : 1),
      calor: espalhada ? sorteio(0.3, 1) : sorteio(0.85, 1),
      // fagulhas pequenas esfriam mais rápido que as grandes
      esfria: sorteio(0.14, 0.3) * (estalo ? 2.2 : 1) / (0.6 + z * 0.6),
      tamanho: 0.8 + z * 2.2,                            // espessura do risquinho (px)
      semente: sorteio(0, 1000),                         // cada uma sente o ar de um jeito
      piscar: sorteio(8, 20),
      idade: 0,
    };
  }
  const fagulhas = Array.from({ length: QUANTIDADE }, () => nova(true));

  // ---------- 5) Ventos: rajadas aleatórias + o mouse ----------
  let rajada = 0, rajadaAlvo = 0, proximaRajada = 0;
  let ventoMouse = 0, ventoMouseAlvo = 0;
  addEventListener('pointermove', (e) => { ventoMouseAlvo = (e.clientX / innerWidth - 0.5) * 2; }, { passive: true });

  // Estalo da lenha: várias fagulhas rápidas saindo de um mesmo ponto
  let proximoEstalo = performance.now() / 1000 + 1.5;
  function estalar(t) {
    const x = lugarX() * largura;
    const n = Math.round(sorteio(4, celular ? 7 : 10));
    for (let i = 0; i < n; i++) {
      const f = nova(false, true);
      f.x = x + sorteio(-12, 12);
      f.vx = sorteio(-1, 1) * altura * 0.18;
      fagulhas.push(f);
    }
    proximoEstalo = t + sorteio(2.5, 6);
  }

  // Turbulência: uma soma de ondas que muda com o lugar e o tempo.
  // Duas fagulhas perto uma da outra sentem um ar parecido (fica natural, não aleatório).
  function turbulencia(f, t) {
    const s = f.semente;
    const ax = Math.sin(f.y * 0.011 + t * 1.4 + s) + 0.6 * Math.sin(f.y * 0.027 - t * 2.3 + f.x * 0.009 + s * 2);
    const ay = 0.5 * Math.cos(f.x * 0.013 + t * 1.8 + s);
    return [ax, ay];
  }

  // ---------- 6) O laço de animação ----------
  let rodando = false, ultimo = 0;
  function quadro(agora) {
    if (!rodando) return;
    const dt = Math.min((agora - ultimo) / 1000, 0.05);
    ultimo = agora;
    const t = agora / 1000;

    // Rajadas: a cada poucos segundos o vento escolhe uma nova força
    if (t > proximaRajada) { rajadaAlvo = sorteio(-1, 1) * (Math.random() < 0.3 ? 1 : 0.3); proximaRajada = t + sorteio(2, 5); }
    rajada += (rajadaAlvo - rajada) * dt * 0.8;
    ventoMouse += (ventoMouseAlvo - ventoMouse) * dt * 2;
    if (t > proximoEstalo) estalar(t);

    pincel.setTransform(dpr, 0, 0, dpr, 0, 0);
    pincel.clearRect(0, 0, largura, altura);
    pincel.globalCompositeOperation = 'lighter';         // luz soma com luz, como fogo
    pincel.lineCap = 'round';

    for (let i = fagulhas.length - 1; i >= 0; i--) {
      const f = fagulhas[i];
      f.idade += dt;

      // --- Física ---
      const [tx, ty] = turbulencia(f, t);
      const forca = altura * 0.18 * (0.5 + f.z);
      const empuxo = -altura * 0.3 * f.calor;           // quente sobe; fria quase para
      f.vx += (tx * forca + rajada * altura * 0.25 + ventoMouse * altura * 0.12 * f.z) * dt;
      f.vy += (ty * forca * 0.5 + empuxo) * dt;
      f.vx *= 1 - 1.6 * dt;                              // o ar "segura" (arrasto)
      f.vy *= 1 - 0.9 * dt;
      f.x += f.vx * dt;
      f.y += f.vy * dt;
      f.calor -= f.esfria * dt;

      // Morre: esfriou, saiu da tela ou "apagou de repente" quando já está fria
      const apagou = f.calor < 0.25 && Math.random() < dt * 1.2;
      if (f.calor <= 0 || apagou || f.y < -20 || f.x < -40 || f.x > largura + 40) {
        if (i >= QUANTIDADE) fagulhas.splice(i, 1);    // fagulha de estalo: some de vez
        else fagulhas[i] = nova(false);                  // fagulha de fundo: renasce na brasa
        continue;
      }

      // --- Desenho ---
      const nascendo = Math.min(f.idade * 5, 1);
      const tremor = 0.8 + 0.2 * Math.sin(t * f.piscar + f.semente);
      const opacidade = nascendo * tremor * Math.min(f.calor * 1.6, 1) * (0.5 + f.z * 0.5);
      const [r, g, b] = corDoCalor(Math.max(f.calor, 0));

      // Risquinho: do ponto atual para trás, na direção do movimento (rastro de "câmera")
      const rastro = 0.045;                              // "tempo de obturador" em segundos
      pincel.globalAlpha = opacidade;
      pincel.strokeStyle = `rgb(${r},${g},${b})`;
      pincel.lineWidth = f.tamanho * (0.6 + f.calor * 0.4);
      pincel.beginPath();
      pincel.moveTo(f.x, f.y);
      pincel.lineTo(f.x - f.vx * rastro, f.y - f.vy * rastro);
      pincel.stroke();

      // Brilho em volta (o "calor" que ilumina o ar)
      const halo = f.tamanho * (5 + f.calor * 5);
      pincel.drawImage(carimbos[Math.round(Math.max(f.calor, 0) * (FAIXAS - 1))], f.x - halo, f.y - halo, halo * 2, halo * 2);
    }
    pincel.globalAlpha = 1;
    requestAnimationFrame(quadro);
  }

  // ---------- 7) Só anima com a abertura na tela e a aba aberta (bateria) ----------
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
