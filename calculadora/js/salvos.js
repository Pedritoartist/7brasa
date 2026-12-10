// ===== "Orçamentos salvos": o histórico =====
// Lista os orçamentos da coleção "orcamentos", do mais recente para o mais antigo.
// Em cada um: Abrir (continuar mexendo), Duplicar (usar de base para outra festa) e Apagar.

import {
  collection, doc, onSnapshot, deleteDoc,
} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js';
import { colecao, documento } from './firebase.js';
import { dinheiro, numeroBR } from './precos.js';
import { abrirSalvo, duplicarSalvo, esquecerSalvo, comecarNovo } from './orcamento.js';

const lista = document.getElementById('lista-salvos');
const resumo = document.getElementById('resumo-salvos');
const busca = document.getElementById('busca-salvos');

let salvos = [];
let pararDeOuvir = null;

export function iniciarSalvos() {
  if (pararDeOuvir) return;
  pararDeOuvir = onSnapshot(
    colecao('orcamentos'),
    (resposta) => {
      salvos = resposta.docs.map((d) => ({ id: d.id, ...d.data() }));
      desenhar();
    },
    (erro) => {
      resumo.textContent = 'Não foi possível carregar os orçamentos. Confira a internet.';
      console.error(erro);
    },
  );
}

export function pararSalvos() {
  if (pararDeOuvir) pararDeOuvir();
  pararDeOuvir = null;
  salvos = [];
  lista.replaceChildren();
}

const semAcento = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
busca.addEventListener('input', desenhar);
document.getElementById('novo-do-zero').addEventListener('click', () => { if (comecarNovo()) location.hash = '#orcamento'; });

// Data da festa "2026-12-12" -> "12/12/2026"
const dataBR = (iso) => (iso ? iso.split('-').reverse().join('/') : 'sem data');
// Quando foi salvo (o banco guarda um "Timestamp"; enquanto envia, ainda é nulo)
const quando = (ts) => (ts?.toDate ? ts.toDate().getTime() : Date.now());

function desenhar() {
  const termo = semAcento(busca.value.trim());
  const filtrados = salvos
    .filter((o) => !termo || semAcento(`${o.cliente?.nome} ${o.cliente?.cidade} ${o.cliente?.tipo}`).includes(termo))
    .sort((a, b) => quando(b.atualizadoEm) - quando(a.atualizadoEm));

  resumo.textContent = salvos.length
    ? `${salvos.length} ${salvos.length === 1 ? 'orçamento salvo' : 'orçamentos salvos'}`
    : '';

  lista.replaceChildren();
  if (!salvos.length) {
    lista.append(criar('p', 'vazio', 'Nenhum orçamento salvo ainda. Faça um em "Novo orçamento" e toque em "Salvar orçamento".'));
    return;
  }
  if (!filtrados.length) {
    lista.append(criar('p', 'vazio', 'Nenhum orçamento com esse nome.'));
    return;
  }
  for (const o of filtrados) lista.append(cartao(o));
}

function criar(tag, classe, texto) {
  const el = document.createElement(tag);
  if (classe) el.className = classe;
  if (texto !== undefined) el.textContent = texto;
  return el;
}

function cartao(o) {
  const r = o.resumo || {};
  const c = o.cliente || {};
  const caixa = criar('article', 'salvo');

  const topo = criar('div', 'salvo-topo');
  topo.append(criar('strong', '', c.nome || 'Cliente sem nome'), criar('span', 'preco', r.precoFinal ? dinheiro.format(r.precoFinal) : 'sem preço final'));
  caixa.append(topo);

  const detalhes = [c.tipo, dataBR(c.data), c.cidade, r.convidados ? `${numeroBR(r.convidados)} convidados` : '']
    .filter(Boolean).join(' · ');
  caixa.append(criar('small', '', detalhes));

  const contas = r.precoFinal
    ? `Custo ${dinheiro.format(r.custoTotal || 0)} · Lucro ${dinheiro.format(r.lucro || 0)}`
    : `Custo ${dinheiro.format(r.custoTotal || 0)}`;
  const linhaContas = criar('small', r.lucro < 0 && r.precoFinal ? 'negativo' : '', contas);
  caixa.append(linhaContas);

  const acoes = criar('div', 'salvo-acoes');
  const abrir = criar('button', 'botao botao-pequeno', 'Abrir');
  const duplicar = criar('button', 'botao botao-secundario botao-pequeno', 'Duplicar');
  const apagar = criar('button', 'apagar', 'Apagar');
  [abrir, duplicar, apagar].forEach((b) => { b.type = 'button'; });

  abrir.addEventListener('click', () => { if (abrirSalvo(o)) location.hash = '#orcamento'; });
  duplicar.addEventListener('click', () => { if (duplicarSalvo(o)) location.hash = '#orcamento'; });
  apagar.addEventListener('click', async () => {
    if (!confirm(`Apagar o orçamento de ${c.nome || 'cliente sem nome'}? Não dá para desfazer.`)) return;
    try {
      await deleteDoc(documento('orcamentos', o.id));
      esquecerSalvo(o.id);
    } catch (erro) {
      alert('Não deu para apagar. Confira a internet e tente de novo.');
      console.error(erro);
    }
  });

  acoes.append(apagar, duplicar, abrir);
  caixa.append(acoes);
  return caixa;
}
