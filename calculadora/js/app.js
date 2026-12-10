// ===== Calculadora 7Brasa: entrada, "porteiro" e troca de telas =====
// Fluxo (acesso por link, sem login):
//  1. A pessoa abre o link de acesso (…/calculadora/#k=<chave>). O firebase.js guarda a chave no aparelho.
//  2. Tentamos ler o banco na "pasta" da chave. Quem decide se pode são as REGRAS do Firestore:
//     chave errada ou sem chave = o banco responde "permission-denied".

import { getDoc } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js';
import { chave, documento, esquecerChave } from './firebase.js';
import { iniciarPrecos } from './precos.js';
import { abrirOrcamento } from './orcamento.js';
import { iniciarSalvos } from './salvos.js';
import { abrirProposta } from './proposta.js';
import { iniciarAjustes, abrirAjustes } from './ajustes.js';
import { iniciarReceitas, abrirReceitas } from './receitas.js';

// --- Telas ---
// Cada <section id="tela-..."> é uma tela. Só uma aparece por vez.
// As telas "privadas" têm endereço próprio depois do # (ex.: .../calculadora/#precos),
// assim o botão "voltar" do celular funciona.
const TELAS = ['carregando', 'entrar', 'bloqueado', 'painel', 'precos', 'orcamento', 'salvos', 'proposta', 'ajustes', 'receitas'];
const PRIVADAS = ['painel', 'precos', 'orcamento', 'salvos', 'proposta', 'ajustes', 'receitas'];
let liberado = false;

function mostrar(nome) {
  TELAS.forEach((t) => { document.getElementById(`tela-${t}`).hidden = t !== nome; });
  if (nome === 'orcamento') abrirOrcamento();
  if (nome === 'proposta') abrirProposta();
  if (nome === 'ajustes') abrirAjustes();
  if (nome === 'receitas') abrirReceitas();
  scrollTo(0, 0);
}

// Qual tela privada o endereço pede? (se for estranho, volta para o painel)
function telaDoEndereco() {
  const pedida = location.hash.slice(1);
  return PRIVADAS.includes(pedida) ? pedida : 'painel';
}
addEventListener('hashchange', () => { if (liberado) mostrar(telaDoEndereco()); });

// --- Entrar ---
async function entrar() {
  if (!chave) { mostrar('entrar'); return; }          // abriu o endereço sem o link de acesso
  mostrar('carregando');
  try {
    // "Bater na porta": se o porteiro (as regras) não deixar, cai no catch
    await getDoc(documento('config', 'ajustes'));
    liberado = true;
    iniciarPrecos();
    iniciarSalvos();
    iniciarAjustes();
    iniciarReceitas();
    mostrar(telaDoEndereco());
  } catch (erro) {
    liberado = false;
    if (erro.code === 'permission-denied') {
      esquecerChave();                                 // link velho ou errado: não adianta guardar
      mostrar('bloqueado');
    } else {
      mostrar('entrar');
      document.getElementById('aviso').textContent = 'Sem conexão com a internet agora. Confira e abra de novo.';
      console.error(erro);
    }
  }
}

entrar();
