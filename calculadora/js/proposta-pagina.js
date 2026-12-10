// ===== Página da proposta (proposta.html) =====
// A tela "Montar proposta" deixa os dados guardados neste aparelho (localStorage)
// e abre esta página. Aqui só preenchemos o desenho e oferecemos o botão "Baixar PDF".
// Esta página não lê o banco: ela só mostra o que a calculadora mandou.

(function () {
  let dados;
  try { dados = JSON.parse(localStorage.getItem('calculadora7brasa-proposta')); } catch { dados = null; }
  if (!dados || !dados.cliente) {
    document.getElementById('sem-dados').hidden = false;
    document.querySelector('.barra-acoes').hidden = true;
    return;
  }

  const criar = (tag, classe, texto) => {
    const el = document.createElement(tag);
    if (classe) el.className = classe;
    if (texto !== undefined) el.textContent = texto;   // textContent: o texto nunca vira código
    return el;
  };

  // Campos simples (data-campo="cliente", "preco"...)
  document.querySelectorAll('[data-campo]').forEach((el) => { el.textContent = dados[el.dataset.campo] ?? ''; });
  document.title = `Proposta 7Brasa - ${dados.cliente}`;   // vira o nome do arquivo PDF
  document.getElementById('aprovar').href = dados.linkAprovar;

  // Fotos da coluna do cardápio
  const fotos = document.getElementById('fotos');
  for (const foto of dados.fotos) {
    const figura = criar('figure');
    const img = criar('img');
    img.src = `img/proposta/${foto.arquivo}`;
    img.alt = foto.legenda;
    figura.append(img, criar('figcaption', '', foto.legenda));
    fotos.append(figura);
  }

  // O cardápio, momento por momento
  const cursos = document.getElementById('cursos');
  for (const curso of dados.cursos) {
    const bloco = criar('div', 'tempo');
    bloco.append(criar('h3', '', curso.titulo));
    for (const prato of curso.pratos) {
      const linha = criar('div', 'prato');
      linha.append(criar('b', '', prato.nome));
      if (prato.desc) linha.append(criar('span', '', prato.desc));
      bloco.append(linha);
    }
    cursos.append(bloco);
  }

  // Condições: só aparece o que foi preenchido
  const condicoes = document.getElementById('condicoes');
  const c = dados.condicoes || {};
  // "bebidas" -> "Bebidas. " (letra maiúscula e ponto final)
  const frase = (t) => {
    const limpo = String(t || '').trim().replace(/\.$/, '');
    return limpo ? `${limpo[0].toUpperCase()}${limpo.slice(1)}. ` : '';
  };
  const itens = [
    ['Pagamento', c.pagamento],
    ['Validade', c.validade],
    ['Não incluso', frase(c.naoIncluso) + 'Pessoas além da reserva são acertadas no fim.'],
  ];
  for (const [titulo, texto] of itens) {
    if (!texto || !texto.trim()) continue;
    const bloco = criar('div');
    bloco.append(criar('b', '', titulo), document.createTextNode(texto.trim()));
    condicoes.append(bloco);
  }

  document.getElementById('proposta').hidden = false;

  // Cardápio grande demais? Diminui as letras aos poucos até caber na página.
  function caberCardapio() {
    const menu = document.querySelector('.menu');
    let escala = 1;
    menu.style.setProperty('--escala', escala);
    while (menu.scrollHeight > menu.clientHeight + 1 && escala > 0.62) {
      escala -= 0.04;
      menu.style.setProperty('--escala', escala.toFixed(2));
    }
  }

  // No celular, a folha A4 é encolhida para caber na tela (no PDF ela sai no tamanho certo)
  function encaixarNaTela() {
    const larguraA4 = 794;   // 210 mm em pixels
    const largura = Math.min(window.innerWidth, document.documentElement.clientWidth || window.innerWidth);
    const zoom = Math.min(1, (largura - 16) / larguraA4);
    document.body.style.setProperty('--zoom', zoom.toFixed(3));
  }

  encaixarNaTela();
  addEventListener('resize', encaixarNaTela);
  addEventListener('load', encaixarNaTela);   // mede de novo: alguns navegadores (Instagram, WhatsApp) informam a largura atrasada
  // Espera as letras (fontes) carregarem antes de medir o cardápio
  (document.fonts ? document.fonts.ready : Promise.resolve()).then(caberCardapio);

  // Só abre a janela do PDF depois que todas as fotos terminaram de carregar
  const fotosProntas = () => Promise.all([...document.images].map((img) => (img.complete
    ? Promise.resolve()
    : new Promise((ok) => { img.onload = ok; img.onerror = ok; }))));
  document.getElementById('baixar').addEventListener('click', async () => {
    await fotosProntas();
    window.print();
  });
}());
