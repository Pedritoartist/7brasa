// ===== "Meus preços": onde o Marcus alimenta a calculadora =====
// Cada item (picanha, carvão, garçom...) é um "documento" na coleção "itens" do Firestore:
//   { nome, grupo, unidade, custo, regra, quantidade, obs, ativo }
// regra = como a quantidade é calculada no orçamento:
//   "proteina"  -> carnes: dividem o total de carne do evento entre os cortes escolhidos
//   "porPessoa" -> quantidade x número de convidados (ex.: 0,5 chorepan por pessoa)
//   "porEvento" -> quantidade fixa por festa (ex.: 1 saco de carvão)
// IMPORTANTE: nenhum preço fica escrito neste arquivo (ele é público no GitHub).

import {
  collection, doc, onSnapshot, addDoc, setDoc, deleteDoc, writeBatch, serverTimestamp,
} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js';
import { colecao, db, documento } from './firebase.js';
import { PADRAO_PROPOSTA } from './pratos-padrao.js';

export const GRUPOS = {
  carnes: 'Carnes',
  entradas: 'Entradas e porções',
  almoco: 'Almoço',
  sobremesas: 'Sobremesas',
  temperos: 'Temperos, molhos e carvão',
  bebidas: 'Bebidas',
  utensilios: 'Utensílios',
  equipe: 'Equipe',
};
export const UNIDADES = ['kg', 'un', 'pacote', 'saco', 'litro', 'dúzia', 'kit', 'diária'];

// --- Números no jeito brasileiro ---
export const dinheiro = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
export const numeroBR = (n) => Number(n || 0).toLocaleString('pt-BR', { maximumFractionDigits: 3 });

// Lê "1.300,50", "0,5" ou "0.5" e devolve um número (ou NaN se não for número)
export function lerNumero(texto) {
  let t = String(texto ?? '').trim();
  if (t === '') return NaN;
  t = t.replace(/^R\$\s*/, '');                                      // aceita "R$ 3.000"
  if (t.includes(',')) t = t.replace(/\./g, '').replace(',', '.'); // "1.300,50" -> "1300.50"
  else if (/^\d{1,3}(\.\d{3})+$/.test(t)) t = t.replace(/\./g, '');  // "3.000" -> "3000" (milhar)
  return Number(t);
}

function textoDaRegra(item) {
  if (item.grupo === 'carnes') return 'divide a carne do evento';
  const q = `${numeroBR(item.quantidade)} ${item.unidade}`;
  return item.regra === 'porEvento' ? `${q} por evento` : `${q} por pessoa`;
}

// --- Elementos da tela ---
const lista = document.getElementById('lista-itens');
const resumo = document.getElementById('resumo-itens');
const busca = document.getElementById('busca-itens');
const janela = document.getElementById('janela-item');
const form = document.getElementById('form-item');
const campo = (id) => document.getElementById(`f-${id}`);
const avisoForm = document.getElementById('aviso-form');
const avisoCopia = document.getElementById('aviso-copia');

// Preenche as listas de escolha do formulário
for (const [valor, nome] of Object.entries(GRUPOS)) campo('grupo').add(new Option(nome, valor));
for (const u of UNIDADES) campo('unidade').add(new Option(u, u));

// --- Ouvir o banco em tempo real ---
// onSnapshot = "me avise sempre que algo mudar". Se o Marcus muda um preço no celular,
// a lista atualiza sozinha no computador.
let itens = [];
let pararDeOuvir = null;

export function iniciarPrecos() {
  if (pararDeOuvir) return;
  pararDeOuvir = onSnapshot(
    colecao('itens'),
    (resposta) => {
      itens = resposta.docs.map((d) => ({ id: d.id, ...d.data() }));
      desenhar();
      ouvintes.forEach((avisar) => avisar(itens));   // avisa as outras telas (ex.: orçamento)
    },
    (erro) => {
      resumo.textContent = 'Não foi possível carregar os preços. Confira a internet.';
      console.error(erro);
    },
  );
}

export function pararPrecos() {
  if (pararDeOuvir) pararDeOuvir();
  pararDeOuvir = null;
  itens = [];
  lista.replaceChildren();
}

export const listaDeItens = () => itens;

// Outras telas pedem: "me avise quando os preços mudarem"
const ouvintes = [];
export function aoMudarItens(funcao) { ouvintes.push(funcao); }

// --- Desenhar a lista, separada por grupo ---
const semAcento = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
busca.addEventListener('input', desenhar);

function desenhar() {
  const termo = semAcento(busca.value.trim());
  const filtrados = itens
    .filter((i) => !termo || semAcento(`${i.nome} ${GRUPOS[i.grupo] || ''}`).includes(termo))
    .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));

  const aConfirmar = itens.filter((i) => /a confirmar/i.test(i.obs || '')).length;
  resumo.textContent = `${itens.length} ${itens.length === 1 ? 'item cadastrado' : 'itens cadastrados'}`
    + (aConfirmar ? ` · ${aConfirmar} a confirmar` : '');

  lista.replaceChildren();
  if (!itens.length) {
    const vazio = document.createElement('p');
    vazio.className = 'vazio';
    vazio.textContent = 'Nenhum item ainda. Toque em "Novo item" ou use "Importar cópia" lá embaixo.';
    lista.append(vazio);
    return;
  }

  for (const [grupo, nomeDoGrupo] of Object.entries(GRUPOS)) {
    const doGrupo = filtrados.filter((i) => i.grupo === grupo);
    if (!doGrupo.length) continue;

    const titulo = document.createElement('h2');
    titulo.className = 'grupo';
    titulo.textContent = nomeDoGrupo;
    lista.append(titulo);

    for (const item of doGrupo) lista.append(linhaDoItem(item));
  }
}

// textContent (e não innerHTML): o que é digitado nunca vira código na página
function linhaDoItem(item) {
  const botao = document.createElement('button');
  botao.type = 'button';
  botao.className = 'item' + (item.ativo === false ? ' desativado' : '');

  const nome = document.createElement('strong');
  nome.textContent = item.nome + (item.ativo === false ? ' (desativado)' : '');

  const preco = document.createElement('span');
  preco.className = 'preco';
  preco.textContent = `${dinheiro.format(item.custo || 0)} / ${item.unidade}`;

  const regra = document.createElement('small');
  regra.textContent = textoDaRegra(item);

  botao.append(nome, preco, regra);

  if (item.obs) {
    const obs = document.createElement('small');
    obs.className = /a confirmar/i.test(item.obs) ? 'obs alerta' : 'obs';
    obs.textContent = item.obs;
    botao.append(obs);
  }

  botao.addEventListener('click', () => abrirFormulario(item));
  return botao;
}

// --- Formulário: novo item ou editar ---
let editandoId = null;
let aoCriarItem = null;   // a tela Receitas pede: "me avise o id do item que for criado"

// Usado pela tela Receitas: abre o "Novo item" e avisa quando ele for salvo
export function novoItem(aoCriar) {
  abrirFormulario(null);
  aoCriarItem = aoCriar;
}
janela.addEventListener('close', () => { aoCriarItem = null; });

document.getElementById('novo-item').addEventListener('click', () => abrirFormulario(null));
document.getElementById('cancelar-item').addEventListener('click', () => janela.close());
// Se trocar de tela (ou apertar "voltar" no celular), a janela de edição fecha
addEventListener('hashchange', () => { if (janela.open) janela.close(); });

// Mensagem verde curta depois de salvar, para ter certeza de que deu certo
let tempoAviso;
function avisarSalvo(texto) {
  const aviso = document.getElementById('aviso-precos');
  aviso.textContent = texto;
  clearTimeout(tempoAviso);
  tempoAviso = setTimeout(() => { aviso.textContent = ''; }, 5000);
}
campo('grupo').addEventListener('change', ajustarFormulario);
campo('regra').addEventListener('change', ajustarFormulario);
campo('unidade').addEventListener('change', ajustarFormulario);

function abrirFormulario(item) {
  editandoId = item ? item.id : null;
  document.getElementById('titulo-form').textContent = item ? 'Editar item' : 'Novo item';
  document.getElementById('apagar-item').hidden = !item;
  avisoForm.textContent = '';

  campo('nome').value = item?.nome ?? '';
  campo('grupo').value = item?.grupo ?? 'carnes';
  campo('unidade').value = item?.unidade ?? 'kg';
  campo('custo').value = item ? numeroBR(item.custo) : '';
  campo('regra').value = item?.regra === 'porEvento' ? 'porEvento' : 'porPessoa';
  campo('quantidade').value = item && item.grupo !== 'carnes' ? numeroBR(item.quantidade) : '';
  campo('obs').value = item?.obs ?? '';
  campo('ativo').checked = item ? item.ativo !== false : true;

  // Proposta: em branco = usa o padrão do cardápio (aparece cinza no campo)
  const padrao = (item && PADRAO_PROPOSTA[item.id]) || {};
  campo('nome-proposta').value = item?.nomeProposta ?? '';
  campo('nome-proposta').placeholder = padrao.nome || item?.nome || 'Igual ao nome';
  campo('desc-proposta').value = item?.descProposta ?? '';
  campo('desc-proposta').placeholder = padrao.desc || 'Ex.: com molho de maracujá';
  campo('na-proposta').value = ['sim', 'nao'].includes(item?.naProposta) ? item.naProposta : 'auto';
  campo('na-proposta').options[0].text = padrao.fora ? 'Automático (não aparece)' : 'Automático (aparece)';
  document.querySelector('.na-proposta').open = false;

  ajustarFormulario();
  janela.showModal();
  janela.scrollTop = 0;   // sempre abre do começo do formulário
  if (!item) campo('nome').focus();
}

// Carne não tem "quantidade": ela é dividida automaticamente
function ajustarFormulario() {
  const ehCarne = campo('grupo').value === 'carnes';
  document.getElementById('campos-quantidade').hidden = ehCarne;
  document.getElementById('dica-carne').hidden = !ehCarne;
  document.getElementById('f-unidade-texto').textContent = campo('unidade').value;
  document.getElementById('f-dica').textContent = campo('regra').value === 'porEvento'
    ? 'Ex.: 1 = um por festa, não importa quantos convidados.'
    : 'Ex.: 0,5 = meia unidade para cada convidado.';
}

form.addEventListener('submit', async (evento) => {
  evento.preventDefault();                           // não recarregar a página
  avisoForm.textContent = '';

  const ehCarne = campo('grupo').value === 'carnes';
  const item = {
    nome: campo('nome').value.trim(),
    grupo: campo('grupo').value,
    unidade: campo('unidade').value,
    custo: campo('custo').value.trim() === '' ? 0 : lerNumero(campo('custo').value),   // vazio = ainda sem preço
    regra: ehCarne ? 'proteina' : campo('regra').value,
    quantidade: ehCarne ? 0 : lerNumero(campo('quantidade').value || '0'),
    obs: campo('obs').value.trim(),
    ativo: campo('ativo').checked,
    nomeProposta: campo('nome-proposta').value.trim(),
    descProposta: campo('desc-proposta').value.trim(),
    naProposta: campo('na-proposta').value,
  };

  // Conferências antes de gravar
  if (!item.nome) { avisoForm.textContent = 'Dê um nome ao item.'; return; }
  if (!(item.custo >= 0)) { avisoForm.textContent = 'O custo precisa ser um número, ex.: 90 ou 12,50.'; return; }
  if (!(item.quantidade >= 0)) { avisoForm.textContent = 'A quantidade precisa ser um número, ex.: 1 ou 0,5.'; return; }

  const botaoSalvar = form.querySelector('[type=submit]');
  botaoSalvar.disabled = true;
  try {
    const dados = { ...item, atualizadoEm: serverTimestamp() };
    let idCriado = null;
    if (editandoId) await setDoc(documento('itens', editandoId), dados);
    else idCriado = (await addDoc(colecao('itens'), dados)).id;
    const avisarReceita = aoCriarItem;
    janela.close();
    if (idCriado && avisarReceita) avisarReceita(idCriado);   // veio da tela Receitas: já entra como ingrediente
    avisarSalvo(`Salvo: ${item.nome}, ${dinheiro.format(item.custo || 0)} / ${item.unidade}.`);
  } catch (erro) {
    avisoForm.textContent = 'Não deu para salvar. Confira a internet e tente de novo.';
    console.error(erro);
  } finally {
    botaoSalvar.disabled = false;
  }
});

document.getElementById('apagar-item').addEventListener('click', async () => {
  const nome = campo('nome').value.trim() || 'este item';
  const certeza = confirm(`Apagar "${nome}" de vez?\n\nSe só não vai usar agora, prefira desmarcar "Ativo".`);
  if (!certeza) return;
  try {
    await deleteDoc(documento('itens', editandoId));
    janela.close();
  } catch (erro) {
    avisoForm.textContent = 'Não deu para apagar. Tente de novo.';
    console.error(erro);
  }
});

// --- Cópia de segurança: baixar e importar (arquivo .json) ---
// JSON é um formato de texto que guarda listas e objetos. Dá até para abrir no Bloco de Notas.
function limpar(item) {
  return {
    nome: String(item.nome ?? '').trim().slice(0, 80),
    grupo: item.grupo,
    unidade: UNIDADES.includes(item.unidade) ? item.unidade : 'un',
    custo: Number(item.custo) || 0,
    regra: item.grupo === 'carnes' ? 'proteina' : (item.regra === 'porEvento' ? 'porEvento' : 'porPessoa'),
    quantidade: item.grupo === 'carnes' ? 0 : Number(item.quantidade) || 0,
    obs: String(item.obs ?? '').trim().slice(0, 200),
    ativo: item.ativo !== false,
    nomeProposta: String(item.nomeProposta ?? '').trim().slice(0, 80),
    descProposta: String(item.descProposta ?? '').trim().slice(0, 160),
    naProposta: ['sim', 'nao'].includes(item.naProposta) ? item.naProposta : 'auto',
  };
}

document.getElementById('baixar-copia').addEventListener('click', () => {
  const copia = itens.map((i) => ({ id: i.id, ...limpar(i) }));
  const arquivo = new Blob([JSON.stringify(copia, null, 2)], { type: 'application/json' });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(arquivo);
  link.download = `7brasa-precos-${new Date().toISOString().slice(0, 10)}.json`;
  link.click();
  URL.revokeObjectURL(link.href);
  avisoCopia.textContent = `Cópia baixada com ${copia.length} itens.`;
});

const seletorArquivo = document.getElementById('arquivo-copia');
document.getElementById('importar-copia').addEventListener('click', () => seletorArquivo.click());

seletorArquivo.addEventListener('change', async () => {
  const arquivo = seletorArquivo.files[0];
  seletorArquivo.value = '';                          // permite escolher o mesmo arquivo de novo
  if (!arquivo) return;
  avisoCopia.textContent = '';

  let novos;
  try {
    novos = JSON.parse(await arquivo.text());
    if (!Array.isArray(novos)) throw new Error('não é uma lista');
    novos = novos.filter((i) => i && i.nome && GRUPOS[i.grupo]);
    if (!novos.length) throw new Error('lista vazia');
  } catch {
    avisoCopia.textContent = 'Esse arquivo não parece uma cópia da calculadora.';
    return;
  }

  const certeza = confirm(`Importar ${novos.length} itens?\n\nItens que já existem com o mesmo código serão atualizados.`);
  if (!certeza) return;

  try {
    // "Lote" (batch): grava tudo de uma vez. Se algo falhar, nada é gravado pela metade.
    for (let inicio = 0; inicio < novos.length; inicio += 400) {
      const lote = writeBatch(db);
      for (const item of novos.slice(inicio, inicio + 400)) {
        const idValido = typeof item.id === 'string' && /^[a-z0-9-]{1,60}$/i.test(item.id);
        const ref = idValido ? documento('itens', item.id) : doc(colecao('itens'));
        lote.set(ref, { ...limpar(item), atualizadoEm: serverTimestamp() });
      }
      await lote.commit();
    }
    avisoCopia.textContent = `Pronto! ${novos.length} itens importados.`;
  } catch (erro) {
    avisoCopia.textContent = 'Não deu para importar. Confira a internet e tente de novo.';
    console.error(erro);
  }
});
