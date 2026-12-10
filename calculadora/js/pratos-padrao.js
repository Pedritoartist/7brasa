// ===== Como cada item aparece na proposta do cliente =====
// A calculadora trabalha com o que o Marcus COMPRA (queijo coalho, mel, fraldinha...).
// O cliente vê os PRATOS, com os nomes do cardápio. Esta lista faz a "tradução" inicial.
// O Marcus pode mudar tudo isso em "Meus preços" (campos "Na proposta") ou na própria proposta.
// (Só nomes e descrições: nenhum preço aqui.)

export const PADRAO_PROPOSTA = {
  // Entradas
  'queijo-coalho': { nome: 'Queijo coalho com mel' },
  'abacaxi': { desc: 'Sal de parrilla, limão espremido na hora, raspas de limão e cachaça' },
  'pao-de-alho': {},
  'chorepan': {},
  'torresmo': { nome: 'Torresmo com mandioca' },
  'pastel': { desc: 'Carne e queijo' },
  // Churrasco
  'picanha': { nome: 'Picanha Grill' },
  'ancho': { nome: 'Ancho' },
  'file-de-coxa': { desc: 'Com molho de maracujá' },
  'panceta': { nome: 'Panceta pururuca' },
  'tilapia': { desc: 'Com molho de alcaparras' },
  'costela': { desc: 'Desmanchando, assada no bafo' },
  'carne-de-sol': { desc: 'Com mandioca na manteiga' },
  'medalhao-frango': { desc: 'Com molho de maracujá' },
  'medalhao-palmito': { desc: 'Com manteiga de pistache' },
  'asinha-coxinha': { desc: 'Com molho de laranja' },
  'linguica': { nome: 'Linguiça caseira' },
  'pernil-copa': { desc: 'Com barbecue ou molho de amora' },
  'cupim': { desc: 'Com manteiga de ervas' },
  'ancho-suino': { desc: 'Ao molho barbecue' },
  'file-mignon': { desc: 'Ao molho madeira com champignon' },
  'lombo': { desc: 'Ao molho madeira' },
  // Prato principal
  'arroz': {},
  'tropeiro': {},
  'legumes': { desc: 'Brócolis, couve-flor, abobrinha, cenoura e milho, na manteiga' },
  'burger': { nome: 'Burger artesanal', desc: 'Blend de 100 g, cebola caramelizada, bacon e cheddar' },
  'isca-alcatra': { desc: 'Ao molho madeira' },
  'batata-saute': { desc: 'Meia-lua, com manteiga, bacon e cheiro-verde' },
  'salada-tropical': { desc: 'Alface, rúcula, tomatinho, manga e palmito' },
  // Sobremesas
  'banana-caramelizada': { desc: '', comSorvete: 'Com sorvete de creme' },
  'romeu-julieta': { desc: 'Coalho, goiabada e bacon' },
  'abacaxi-assado': { nome: 'Abacaxi assado', desc: 'Com caramelo', comSorvete: 'Com caramelo e sorvete' },
  // Ingredientes e apetrechos: entram na conta, mas não aparecem como prato
  'mandioca': { fora: true },
  'oleo': { fora: true },
  'fraldinha': { fora: true },     // vira "Arroz de fraldinha" junto com o arroz
  'bacon': { fora: true },
  'tomatinho': { fora: true },
  'provolone': { fora: true },
  'manteiga': { fora: true },
  'cebolinha': { fora: true },
  'sorvete': { fora: true },
};

// Sobremesas que mostram a opção "Com sorvete" no orçamento
export const COM_SORVETE = ['banana-caramelizada', 'abacaxi-assado'];

// Ordem dos pratos dentro de cada momento: a mesma desta lista (a do cardápio).
// Itens que não estão na lista vêm depois, em ordem alfabética.
const ORDEM = Object.keys(PADRAO_PROPOSTA);
export function ordemNoCardapio(a, b) {
  const pa = ORDEM.indexOf(a.id) === -1 ? 999 : ORDEM.indexOf(a.id);
  const pb = ORDEM.indexOf(b.id) === -1 ? 999 : ORDEM.indexOf(b.id);
  return pa - pb || a.nome.localeCompare(b.nome, 'pt-BR');
}

// Grupos que viram "momentos" do cardápio, na ordem em que chegam à mesa
export const CURSOS = [
  { grupo: 'entradas', titulo: 'Para começar' },
  { grupo: 'carnes', titulo: 'Na brasa' },
  { grupo: 'almoco', titulo: 'À mesa' },
  { grupo: 'sobremesas', titulo: 'Para fechar' },
  { grupo: 'bebidas', titulo: 'Para beber' },
];

// Nome, descrição e se aparece: o que o Marcus escreveu em "Meus preços" vale mais que o padrão
export function comoApareceNaProposta(item, escolhidos = {}) {
  const padrao = PADRAO_PROPOSTA[item.id] || {};
  let nome = item.nomeProposta || padrao.nome || item.nome;
  if (!item.nomeProposta && item.id === 'arroz' && escolhidos.fraldinha) nome = 'Arroz de fraldinha';
  // Sobremesas que podem ir com ou sem sorvete: o texto muda se "Sorvete de creme" estiver marcado
  const textoPadrao = escolhidos.sorvete && padrao.comSorvete ? padrao.comSorvete : padrao.desc;
  const desc = item.descProposta || textoPadrao || '';
  let mostrar = !padrao.fora;
  if (item.naProposta === 'sim') mostrar = true;
  if (item.naProposta === 'nao') mostrar = false;
  return { nome, desc, mostrar };
}

// Fotos que o Marcus pode escolher para a proposta (fotos reais dele, sem rostos)
export const FOTOS = [
  { id: 'picanha-grill', arquivo: 'img_0417.jpg', legenda: 'Picanha Grill', combina: ['picanha'] },
  { id: 'abacaxi', arquivo: 'img_2066.jpg', legenda: 'Abacaxi na brasa', combina: ['abacaxi'] },
  { id: 'chorepan', arquivo: 'chorepan.jpg', legenda: 'Chorepan', combina: ['chorepan'] },
  { id: 'romeu-julieta', arquivo: 'img_3460.jpg', legenda: 'Romeu e Julieta na brasa', combina: ['romeu-julieta'] },
  { id: 'bolinhos', arquivo: 'img_4721.jpg', legenda: 'Bolinhos', combina: ['bolinho-mandioca'] },
  { id: 'cortes', arquivo: 'img_0428.jpg', legenda: 'Cortes selecionados', combina: [] },
  { id: 'frigideira', arquivo: 'img_2064.jpg', legenda: 'Picanha na frigideira', combina: [] },
];
