// ===== Liga o Firebase UMA vez e compartilha com todas as telas =====
// Cada tela (preços, orçamento...) faz "import { colecao, documento } from './firebase.js'"
// e todas usam a mesma conexão.
//
// ACESSO POR LINK (como o "qualquer pessoa com o link" do Google Drive):
// os dados ficam em contas/<chave>/..., e a chave é um código longo e sorteado
// que só existe dentro do link de acesso (…/calculadora/#k=<chave>).
// As regras do Firestore só abrem a porta para quem sabe a chave.
// A chave NÃO está escrita neste código: quem abre o site sem o link não acha os dados.
import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js';
import { getFirestore, collection, doc } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js';
import { firebaseConfig } from './firebase-config.js';

export const app = initializeApp(firebaseConfig);
export const db = getFirestore(app);

// 1. Se a pessoa abriu pelo link, guarda a chave no aparelho (nas próximas vezes não precisa do link)
const GUARDA = 'calculadora7brasa-chave';
const doLink = location.hash.match(/^#k=([A-Za-z0-9_-]{24,})$/);
if (doLink) {
  localStorage.setItem(GUARDA, doLink[1]);
  history.replaceState(null, '', location.pathname + '#painel');   // tira a chave da barra de endereço
}
export const chave = localStorage.getItem(GUARDA) || '';
export function esquecerChave() { localStorage.removeItem(GUARDA); }

// 2. Atalhos para chegar nos dados dentro da "pasta" da chave
export const colecao = (nome) => collection(db, 'contas', chave, nome);
export const documento = (...partes) => doc(db, 'contas', chave, ...partes);
export const linkDeAcesso = () => `${location.origin}${location.pathname}#k=${chave}`;
