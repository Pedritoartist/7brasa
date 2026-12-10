// ===== Calculadora 7Brasa: entrada, "porteiro" e troca de telas =====
// Fluxo:
//  1. A pessoa clica em "Entrar com Google" e escolhe a conta.
//  2. O Google confirma quem ela é (o Firebase Authentication cuida disso).
//  3. Tentamos ler o banco. Quem decide se pode são as REGRAS do Firestore:
//     se o e-mail não estiver na lista, o banco responde "permission-denied".

import {
  GoogleAuthProvider, signInWithPopup, signOut, onAuthStateChanged,
} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js';
import { doc, getDoc } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js';
import { auth, db } from './firebase.js';
import { iniciarPrecos, pararPrecos } from './precos.js';
import { abrirOrcamento } from './orcamento.js';
import { iniciarSalvos, pararSalvos } from './salvos.js';
import { abrirProposta } from './proposta.js';
import { iniciarAjustes, pararAjustes, abrirAjustes } from './ajustes.js';

const provedor = new GoogleAuthProvider();
provedor.setCustomParameters({ prompt: 'select_account' }); // sempre deixa escolher a conta

// --- Telas ---
// Cada <section id="tela-..."> é uma tela. Só uma aparece por vez.
// As telas "privadas" têm endereço próprio depois do # (ex.: .../calculadora/#precos),
// assim o botão "voltar" do celular funciona.
const TELAS = ['carregando', 'entrar', 'bloqueado', 'painel', 'precos', 'orcamento', 'salvos', 'proposta', 'ajustes'];
const PRIVADAS = ['painel', 'precos', 'orcamento', 'salvos', 'proposta', 'ajustes'];
let liberado = false;

function mostrar(nome) {
  TELAS.forEach((t) => { document.getElementById(`tela-${t}`).hidden = t !== nome; });
  if (nome === 'orcamento') abrirOrcamento();
  if (nome === 'proposta') abrirProposta();
  if (nome === 'ajustes') abrirAjustes();
  scrollTo(0, 0);
}

// Qual tela privada o endereço pede? (se for estranho, volta para o painel)
function telaDoEndereco() {
  const pedida = location.hash.slice(1);
  return PRIVADAS.includes(pedida) ? pedida : 'painel';
}
addEventListener('hashchange', () => { if (liberado) mostrar(telaDoEndereco()); });

// --- Entrar ---
const botaoEntrar = document.getElementById('entrar');
const aviso = document.getElementById('aviso');

botaoEntrar.addEventListener('click', async () => {
  aviso.textContent = '';
  botaoEntrar.disabled = true;
  try {
    await signInWithPopup(auth, provedor);           // abre a janelinha do Google
  } catch (erro) {
    // Fechar a janelinha sem escolher conta não é erro de verdade
    const desistiu = ['auth/popup-closed-by-user', 'auth/cancelled-popup-request'].includes(erro.code);
    if (erro.code === 'auth/popup-blocked') {
      aviso.textContent = 'O navegador bloqueou a janela do Google. Permita pop-ups para este site e tente de novo.';
    } else if (!desistiu) {
      aviso.textContent = 'Não deu para entrar agora. Confira a internet e tente de novo.';
      console.error(erro);
    }
  } finally {
    botaoEntrar.disabled = false;
  }
});

document.querySelectorAll('.sair').forEach((b) => b.addEventListener('click', () => signOut(auth)));

// Roda sozinho sempre que alguém entra ou sai (e também ao abrir a página)
onAuthStateChanged(auth, async (usuario) => {
  if (!usuario) {
    liberado = false;
    pararPrecos();
    pararSalvos();
    pararAjustes();
    mostrar('entrar');
    return;
  }

  mostrar('carregando');
  try {
    // "Bater na porta": se o porteiro (as regras) não deixar, cai no catch
    await getDoc(doc(db, 'config', 'acesso'));
    liberado = true;
    document.getElementById('nome').textContent = (usuario.displayName || 'churrasqueiro').split(' ')[0];
    iniciarPrecos();
    iniciarSalvos();
    iniciarAjustes();
    mostrar(telaDoEndereco());
  } catch (erro) {
    liberado = false;
    if (erro.code === 'permission-denied') {
      document.getElementById('email-bloqueado').textContent = usuario.email;
      mostrar('bloqueado');
    } else {
      mostrar('entrar');
      aviso.textContent = 'Sem conexão com o banco de dados. Tente de novo em instantes.';
      console.error(erro);
    }
  }
});
