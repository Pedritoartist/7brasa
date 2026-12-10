// ===== Lupa de pesquisa =====
// O site é pequeno, então não precisa de servidor: guardamos aqui uma lista com
// tudo o que dá para encontrar. Cada item tem: titulo, texto (o que aparece no resultado),
// extra (palavras escondidas que também ajudam a achar) e link (para onde leva).
// IMPORTANTE: só informações confirmadas pelo Marcus (nunca inventar).

const CARDAPIO = '#cardapio';
const ITENS = [
  // --- Dúvidas comuns ---
  { tipo: 'Dúvida', titulo: 'Quais cidades vocês atendem?', texto: 'Sete Lagoas e região (MG). O deslocamento é cobrado à parte.', extra: 'cidade regiao onde atende sete lagoas mg deslocamento frete distancia', link: '#rodape' },
  { tipo: 'Dúvida', titulo: 'Quanto custa?', texto: 'O preço é sob orçamento: depende do cardápio e do número de convidados. Peça pelo WhatsApp.', extra: 'preco valor quanto custa orcamento pagamento', link: 'zap' },
  { tipo: 'Dúvida', titulo: 'Tem quantidade mínima de convidados?', texto: 'Não. Atendemos da reunião de amigos ao casamento.', extra: 'minimo pessoas convidados quantidade pequeno', link: '#rodape' },
  { tipo: 'Dúvida', titulo: 'O que vocês levam para o evento?', texto: 'Equipe de garçons, utensílios, churrasqueira e carvão.', extra: 'garcom garcons equipe utensilios churrasqueira carvao estrutura incluso inclui servico', link: '#da-brasa-a-mesa' },
  { tipo: 'Dúvida', titulo: 'Quais tipos de evento?', texto: 'Aniversários, casamentos, batizados e reuniões de amigos.', extra: 'evento festa aniversario casamento batizado reuniao confraternizacao', link: '#galeria' },
  { tipo: 'Dúvida', titulo: 'Dá para mudar o cardápio?', texto: 'Sim. O cardápio é totalmente adaptável.', extra: 'mudar trocar adaptar personalizar montar', link: CARDAPIO },

  // --- Partes do site ---
  { tipo: 'No site', titulo: 'Os mais pedidos', texto: 'Picanha na frigideira, chorepan e abacaxi.', extra: 'favoritos destaque', link: '#mais-pedidos' },
  { tipo: 'Prato típico', titulo: 'Abacaxi com sal, limão e cachaça', texto: 'Um prato típico da 7Brasa: abacaxi fresco com sal de parrilla, limão espremido na hora, raspas de limão e um toque de cachaça.', extra: 'abacaxi cachaca limao sal parrilla parrilha tipico', link: '#mais-pedidos' },
  { tipo: 'No site', titulo: 'Galeria de eventos', texto: 'Fotos dos nossos eventos: piscina, salão, jardim.', extra: 'fotos imagens galeria trabalho', link: '#galeria' },
  { tipo: 'No site', titulo: 'Cardápio completo (PDF)', texto: 'Todas as opções, com fotos, para baixar.', extra: 'pdf baixar download cardapio completo', link: 'cardapio-7brasa.pdf' },
  { tipo: 'No site', titulo: 'Instagram @7bbrasa', texto: 'Veja mais fotos e vídeos dos eventos.', extra: 'instagram insta rede social', link: 'https://www.instagram.com/7bbrasa/' },

  // --- Cardápio (textos do cardápio oficial) ---
  ...[
    'Chorepan|Pão francês recheado com queijo e linguiça, assado na brasa', 'Pastel|Carne e queijo', 'Torresmo com mandioca|', 'Queijo coalho com mel|',
    'Pão de alho|', 'Bolinho de mandioca com carne seca|',
  ].map((t) => prato(t, 'Entrada')),
  ...[
    'Picanha Grill|', 'Ancho / Contra-filé bovino|', 'Costela de boi desmanchando|Assada no bafo', 'Carne de sol|Com mandioca na manteiga',
    'Filé de coxa|Molho de maracujá ou molho de queijo', 'Medalhão de frango|Molho de maracujá', 'Medalhão de palmito|Manteiga de pistache',
    'Asinha / Coxinha de frango|Molho de laranja', 'Coraçãozinho assado na brasa|', 'Linguiça caseira|', 'Pernil / Copa lombo suíno|Molho barbecue ou de amora',
    'Panceta à pururuca|Barbecue ou amora', 'Filé de tilápia|Molho de alcaparras', 'Legumes na manteiga|Brócolis, couve-flor, abobrinha, cenoura e milho',
    'Cupim na manteiga de ervas|',
  ].map((t) => prato(t, 'Churrasco Gourmet', 'carne churrasco')),
  ...[
    'Arroz branco, tropeiro e vinagrete|Opção 1', 'Arroz branco, farofa e vinagrete|Opção 2', 'Arroz branco, tutu de feijão, farofa de bacon e vinagrete|Opção 3',
    'Arroz carreteiro ou arroz de fraldinha|Opção 4', 'Burger artesanal|Blend de 100 g de carne bovina, cebola caramelizada, bacon e cheddar',
    'Arroz, isca de alcatra ao molho madeira, batata sauté e salada tropical|Opção 6',
  ].map((t) => prato(t, 'Prato principal', 'acompanhamento guarnicao almoco')),
  ...[
    'Ancho suíno|Molho barbecue', 'Filé de coxa de frango|Molho de queijo', 'Filé mignon|Molho madeira e champignon', 'Lombo|Molho madeira',
  ].map((t) => prato(t, 'Extra: carne ao molho', 'carne')),
  ...[
    'Banana caramelizada|Com sorvete de creme', 'Romeu e Julieta na brasa|Queijo coalho com goiabada, enrolado em fatias de bacon',
    'Abacaxi assado|Com caramelo de castanhas', 'Panqueca de doce de leite|',
    'Abacaxi assado com caramelo salgado|Novidade: doce para fechar a festa, servido depois do prato principal',
  ].map((t) => prato(t, 'Sobremesa', 'doce sobremesa')),
];

// Transforma "Nome|Descrição" num item de resultado que leva ao cardápio
function prato(textoJunto, grupo, extra = '') {
  const [titulo, descricao] = textoJunto.split('|');
  return { tipo: grupo, titulo, texto: descricao || 'No cardápio da 7Brasa.', extra: extra + ' cardapio ' + grupo, link: CARDAPIO };
}

// "Normalizar": tira acentos e deixa tudo minúsculo.
// Assim "Pão" e "pao", "Sobremesa" e "sobremésa" são encontrados do mesmo jeito.
const normalizar = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
ITENS.forEach((item) => { item.busca = normalizar(`${item.titulo} ${item.texto} ${item.tipo} ${item.extra}`); });

// --- Elementos da página ---
const janelaBusca = document.getElementById('busca');
const campo = document.getElementById('busca-texto');
const lista = document.getElementById('busca-resultados');
const aviso = document.getElementById('busca-status');
const ZAP = 'https://wa.me/5531995243718?text=';

document.getElementById('abrir-busca').addEventListener('click', () => {
  janelaBusca.showModal();
  campo.focus();
  pesquisar();
});
document.getElementById('fechar-busca').addEventListener('click', () => janelaBusca.close());
janelaBusca.addEventListener('click', (e) => { if (e.target === janelaBusca) janelaBusca.close(); });
campo.addEventListener('input', pesquisar);

function pesquisar() {
  const consulta = normalizar(campo.value.trim());
  lista.innerHTML = '';

  if (!consulta) {
    aviso.textContent = 'Sugestões: picanha, sobremesa, região, garçons, preço.';
    return;
  }

  // Cada palavra digitada precisa aparecer no item ("costela bafo" acha a costela)
  const palavras = consulta.split(/\s+/);
  const achados = ITENS.filter((item) => palavras.every((p) => item.busca.includes(p))).slice(0, 8);

  aviso.textContent = achados.length
    ? `${achados.length} resultado${achados.length > 1 ? 's' : ''}`
    : 'Não encontramos isso no site, mas o Marcus pode responder:';

  achados.forEach((item) => lista.append(criarResultado(item)));

  // Nada encontrado? Em vez de beco sem saída, a busca vira uma pergunta no WhatsApp.
  if (!achados.length) {
    const pergunta = `Olá, Marcus! Vim pelo site da 7Brasa e queria saber: ${campo.value.trim()}`;
    lista.append(criarResultado({
      tipo: 'WhatsApp', titulo: `Perguntar sobre "${campo.value.trim()}"`,
      texto: 'Abre o WhatsApp com a sua pergunta pronta.', link: ZAP + encodeURIComponent(pergunta),
    }));
  }
}

function criarResultado(item) {
  const li = document.createElement('li');
  const a = document.createElement('a');
  const externo = item.link === 'zap' || item.link.startsWith('http') || item.link.endsWith('.pdf');
  a.href = item.link === 'zap'
    ? ZAP + encodeURIComponent('Olá, Marcus! Vim pelo site da 7Brasa e gostaria de fazer um orçamento.')
    : item.link;
  if (externo) { a.target = '_blank'; a.rel = 'noopener'; }
  // textContent (e não innerHTML): o que a pessoa digita nunca vira código na página
  const tipo = document.createElement('span'); tipo.className = 'r-tipo'; tipo.textContent = item.tipo;
  const titulo = document.createElement('strong'); titulo.textContent = item.titulo;
  const texto = document.createElement('span'); texto.className = 'r-texto'; texto.textContent = item.texto;
  a.append(tipo, titulo, texto);
  a.addEventListener('click', () => janelaBusca.close());  // fecha a busca e rola até a seção
  li.append(a);
  return li;
}

// Ano do rodapé sempre atualizado
document.getElementById('ano').textContent = new Date().getFullYear();
