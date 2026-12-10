// ===== "Receitas": pratos feitos com vários ingredientes =====
// Cada receita fica no banco em contas/<chave>/receitas:
//   { nome, grupo, rendimento, desc, preparo, ingredientes: [{ itemId, qtd }], ativo }
// - rendimento: quantas pessoas UMA receita serve
// - ingredientes: itens de "Meus preços" + a quantidade usada em UMA receita
// O custo NÃO é guardado: é sempre a soma dos ingredientes com os preços de hoje.
// No orçamento, cada receita vira um "prato" (veja itensDoCardapio).

import {
  onSnapshot, addDoc, setDoc, deleteDoc, serverTimestamp,
} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js';
import { colecao, documento } from './firebase.js';
import { GRUPOS, dinheiro, numeroBR, lerNumero, listaDeItens, aoMudarItens, novoItem } from './precos.js';

// Onde uma receita pode aparecer (os mesmos grupos do cardápio)
const ONDE = ['entradas', 'carnes', 'almoco', 'sobremesas', 'bebidas'];

let receitas = [];
let pararDeOuvir = null;
const ouvintes = [];
const $ = (id) => document.getElementById(id);

function criar(tag, classe, texto) {
  const el = document.createElement(tag);
  if (classe) el.className = classe;
  if (texto !== undefined) el.textContent = texto;   // textContent: texto nunca vira código
  return el;
}

// ============ BANCO ============
export function iniciarReceitas() {
  if (pararDeOuvir) return;
  pararDeOuvir = onSnapshot(colecao('receitas'), (resposta) => {
    receitas = resposta.docs.map((d) => ({ id: d.id, ...d.data() }));
    desenharLista();
    ouvintes.forEach((avisar) => avisar(receitas));
  }, (erro) => {
    $('resumo-receitas').textContent = 'Não foi possível carregar as receitas. Confira a internet.';
    console.error(erro);
  });
}

export function pararReceitas() {
  if (pararDeOuvir) pararDeOuvir();
  pararDeOuvir = null;
  receitas = [];
}

export function aoMudarReceitas(funcao) { ouvintes.push(funcao); }

// ============ CONTAS ============
const itemPorId = (id) => listaDeItens().find((i) => i.id === id);

// Soma o custo dos ingredientes de UMA receita
export function custoDaReceita(receita) {
  let custo = 0;
  const semPreco = [];
  for (const ing of receita.ingredientes || []) {
    const item = itemPorId(ing.itemId);
    if (!item) { semPreco.push('um ingrediente que foi apagado de "Meus preços"'); continue; }
    const preco = Number(item.custo) || 0;
    if (!(preco > 0)) semPreco.push(item.nome);
    custo += (Number(ing.qtd) || 0) * preco;
  }
  return { custo, semPreco };
}

// Para o orçamento e a proposta: os itens de "Meus preços" + cada receita como se fosse um item.
// Uma receita vira um item com unidade "receita" e custo = soma dos ingredientes.
export function itensDoCardapio() {
  const comoItem = receitas.map((r) => {
    const { custo, semPreco } = custoDaReceita(r);
    return {
      id: `receita-${r.id}`,
      ehReceita: true,
      nome: r.nome,
      grupo: r.grupo,
      unidade: 'receita(s)',
      regra: 'receita',
      rendimento: Number(r.rendimento) || 1,
      custo,
      faltaPreco: semPreco.length > 0,
      ingredientes: r.ingredientes || [],
      nomeProposta: r.nome,
      descProposta: r.desc || '',
      ativo: r.ativo !== false,
    };
  });
  return listaDeItens().concat(comoItem);
}

// Ingredientes de uma receita multiplicados pelo número de receitas (para a lista de compras)
export function ingredientesPara(itemReceita, quantasReceitas) {
  return itemReceita.ingredientes.map((ing) => {
    const item = itemPorId(ing.itemId);
    const qtd = (Number(ing.qtd) || 0) * quantasReceitas;
    const custoUnitario = Number(item?.custo) || 0;
    return {
      id: ing.itemId, nome: item?.nome || '(ingrediente apagado)', grupo: item?.grupo || '',
      unidade: item?.unidade || '', qtd, custoUnitario, custo: qtd * custoUnitario, daReceita: itemReceita.nome,
    };
  });
}

// ============ TELA: LISTA ============
function desenharLista() {
  const lista = $('lista-receitas');
  if (!lista) return;
  lista.replaceChildren();
  $('resumo-receitas').textContent = receitas.length
    ? `${receitas.length} ${receitas.length === 1 ? 'receita' : 'receitas'}`
    : '';

  if (!receitas.length) {
    lista.append(criar('p', 'vazio', 'Nenhuma receita ainda. Toque em "+ Nova receita" para criar a primeira.'));
    return;
  }

  for (const r of [...receitas].sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'))) {
    const { custo, semPreco } = custoDaReceita(r);
    const rende = Number(r.rendimento) || 1;
    const botao = criar('button', 'item' + (r.ativo === false ? ' desativado' : ''));
    botao.type = 'button';
    botao.append(
      criar('strong', '', r.nome + (r.ativo === false ? ' (desativada)' : '')),
      criar('span', 'preco', dinheiro.format(custo)),
      criar('small', '', `${GRUPOS[r.grupo] || ''} · rende ${numeroBR(rende)} ${rende === 1 ? 'pessoa' : 'pessoas'} · ${dinheiro.format(custo / rende)} por pessoa`),
    );
    if (semPreco.length) botao.append(criar('small', 'obs alerta', `Sem preço: ${semPreco.join(', ')}`));
    botao.addEventListener('click', () => abrirFormulario(r));
    lista.append(botao);
  }
}

export function abrirReceitas() { desenharLista(); }

// ============ TELA: FORMULÁRIO ============
const janela = $('janela-receita');
const form = $('form-receita');
const aviso = $('aviso-receita');
let editandoId = null;
let ingredientes = [];   // [{ itemId, qtd (texto digitado) }]

$('nova-receita').addEventListener('click', () => abrirFormulario(null));
$('cancelar-receita').addEventListener('click', () => janela.close());
addEventListener('hashchange', () => { if (janela.open) janela.close(); });

// Lista de "onde aparece"
for (const grupo of ONDE) {
  const opcao = criar('option', '', GRUPOS[grupo]);
  opcao.value = grupo;
  $('r-grupo').append(opcao);
}

function abrirFormulario(receita) {
  editandoId = receita ? receita.id : null;
  $('titulo-receita').textContent = receita ? 'Editar receita' : 'Nova receita';
  $('apagar-receita').hidden = !receita;
  aviso.textContent = '';
  $('r-nome').value = receita?.nome ?? '';
  $('r-grupo').value = receita?.grupo ?? 'sobremesas';
  $('r-rendimento').value = receita ? numeroBR(Number(receita.rendimento) || 1) : '';
  $('r-desc').value = receita?.desc ?? '';
  $('r-preparo').value = receita?.preparo ?? '';
  $('r-ativo').checked = receita ? receita.ativo !== false : true;
  ingredientes = (receita?.ingredientes || []).map((i) => ({ itemId: i.itemId, qtd: numeroBR(Number(i.qtd) || 0) }));
  if (!ingredientes.length) ingredientes.push({ itemId: '', qtd: '' });
  desenharIngredientes();
  janela.showModal();
  janela.scrollTop = 0;
  if (!receita) $('r-nome').focus();
}

// Uma linha por ingrediente: [escolher item] [quantidade] [unidade] [x]
function desenharIngredientes() {
  const caixa = $('r-ingredientes');
  caixa.replaceChildren();
  const todos = listaDeItens().filter((i) => i.grupo !== 'equipe').sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));

  ingredientes.forEach((ing, indice) => {
    const linha = criar('div', 'linha-ingrediente');

    const seletor = criar('select');
    seletor.setAttribute('aria-label', `Ingrediente ${indice + 1}`);
    const vazio = criar('option', '', 'Escolha o ingrediente…');
    vazio.value = '';
    seletor.append(vazio);
    for (const grupo of Object.keys(GRUPOS)) {
      const doGrupo = todos.filter((i) => i.grupo === grupo);
      if (!doGrupo.length) continue;
      const bloco = criar('optgroup');
      bloco.label = GRUPOS[grupo];
      for (const item of doGrupo) {
        const opcao = criar('option', '', item.nome);
        opcao.value = item.id;
        bloco.append(opcao);
      }
      seletor.append(bloco);
    }
    seletor.value = ing.itemId;
    seletor.addEventListener('change', () => { ing.itemId = seletor.value; desenharIngredientes(); });

    const qtd = criar('input');
    qtd.inputMode = 'decimal';
    qtd.autocomplete = 'off';
    qtd.placeholder = '0';
    qtd.value = ing.qtd;
    qtd.setAttribute('aria-label', `Quantidade do ingrediente ${indice + 1}`);
    qtd.addEventListener('input', () => { ing.qtd = qtd.value; mostrarCusto(); });

    const item = itemPorId(ing.itemId);
    const tirar = criar('button', 'apagar', '×');
    tirar.type = 'button';
    tirar.setAttribute('aria-label', `Tirar ingrediente ${indice + 1}`);
    tirar.addEventListener('click', () => {
      ingredientes.splice(indice, 1);
      if (!ingredientes.length) ingredientes.push({ itemId: '', qtd: '' });
      desenharIngredientes();
    });

    linha.append(seletor, qtd, criar('span', 'unidade', item ? item.unidade : ''), tirar);
    caixa.append(linha);
  });
  mostrarCusto();
}

$('r-mais-ingrediente').addEventListener('click', () => {
  ingredientes.push({ itemId: '', qtd: '' });
  desenharIngredientes();
  const seletores = $('r-ingredientes').querySelectorAll('select');
  seletores[seletores.length - 1].focus();
});

// Ingrediente que ainda não existe: abre o "Novo item" de Meus preços e, ao salvar, já entra na receita
$('r-novo-ingrediente').addEventListener('click', () => {
  novoItem((idCriado) => {
    const vazia = ingredientes.find((i) => !i.itemId);
    if (vazia) vazia.itemId = idCriado;
    else ingredientes.push({ itemId: idCriado, qtd: '' });
    desenharIngredientes();
  });
});

// Se um preço mudar (ou um ingrediente novo for criado) com a janela aberta, atualiza
aoMudarItens(() => {
  if (janela.open) desenharIngredientes();
  desenharLista();
});

function lerFormulario() {
  return {
    nome: $('r-nome').value.trim(),
    grupo: $('r-grupo').value,
    rendimento: lerNumero($('r-rendimento').value),
    desc: $('r-desc').value.trim(),
    preparo: $('r-preparo').value.trim(),
    ativo: $('r-ativo').checked,
    ingredientes: ingredientes
      .filter((i) => i.itemId)
      .map((i) => ({ itemId: i.itemId, qtd: lerNumero(i.qtd || '0') })),
  };
}

function mostrarCusto() {
  const r = lerFormulario();
  const { custo, semPreco } = custoDaReceita(r);
  const rende = r.rendimento > 0 ? r.rendimento : 0;
  let texto = `Custo de uma receita: ${dinheiro.format(custo)}`;
  if (rende) texto += ` · ${dinheiro.format(custo / rende)} por pessoa`;
  $('r-custo').textContent = texto;
  $('r-sem-preco').textContent = semPreco.length
    ? `Ainda sem preço em "Meus preços": ${semPreco.join(', ')}. O custo fica incompleto até cadastrar.`
    : '';
}
$('r-rendimento').addEventListener('input', mostrarCusto);

form.addEventListener('submit', async (evento) => {
  evento.preventDefault();
  aviso.textContent = '';
  const r = lerFormulario();

  if (!r.nome) { aviso.textContent = 'Dê um nome à receita.'; return; }
  if (!(r.rendimento > 0)) { aviso.textContent = 'Diga quantas pessoas uma receita serve. Ex.: 10'; return; }
  if (!r.ingredientes.length) { aviso.textContent = 'Escolha pelo menos um ingrediente.'; return; }
  if (r.ingredientes.some((i) => !(i.qtd > 0))) { aviso.textContent = 'Coloque a quantidade de cada ingrediente. Ex.: 1 ou 0,5'; return; }

  const botaoSalvar = form.querySelector('[type=submit]');
  botaoSalvar.disabled = true;
  try {
    const dados = { ...r, atualizadoEm: serverTimestamp() };
    if (editandoId) await setDoc(documento('receitas', editandoId), dados);
    else await addDoc(colecao('receitas'), dados);
    janela.close();
    $('aviso-receitas').textContent = `Salvo: ${r.nome}.`;
    setTimeout(() => { $('aviso-receitas').textContent = ''; }, 5000);
  } catch (erro) {
    aviso.textContent = 'Não deu para salvar. Confira a internet e tente de novo.';
    console.error(erro);
  } finally {
    botaoSalvar.disabled = false;
  }
});

$('apagar-receita').addEventListener('click', async () => {
  const nome = $('r-nome').value.trim() || 'esta receita';
  if (!confirm(`Apagar "${nome}" de vez?\n\nSe só não vai usar agora, prefira desmarcar "Ativa".`)) return;
  try {
    await deleteDoc(documento('receitas', editandoId));
    janela.close();
  } catch (erro) {
    aviso.textContent = 'Não deu para apagar. Tente de novo.';
    console.error(erro);
  }
});
