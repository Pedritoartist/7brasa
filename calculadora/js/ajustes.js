// ===== "Ajustes": as regras da conta e quem pode entrar =====
// Fica no banco, em dois documentos:
//   config/ajustes -> { gramas, fatorCrianca }   (qualquer pessoa liberada pode mudar)
//   config/acesso  -> { emails: [...] }          (só os DONOS mudam: o porteiro do Firebase garante)
// Os donos (Marcus e Pedro) ficam nas regras do Firebase, não aqui: eles sempre entram.

import { doc, onSnapshot, setDoc } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js';
import { db } from './firebase.js';
import { lerNumero, numeroBR } from './precos.js';

const PADRAO = { gramas: 600, fatorCrianca: 0.5 };
let ajustes = { ...PADRAO };
let emails = [];
const ouvintes = [];
const pararDeOuvir = [];

const $ = (id) => document.getElementById(id);

// --- Usado pelas outras telas ---
export const ajustesAtuais = () => ajustes;
export function aoMudarAjustes(funcao) { ouvintes.push(funcao); }

// Texto amigável do quanto a criança conta
export function textoCrianca(fator = ajustes.fatorCrianca) {
  const nomes = { 0: 'não conta', 0.25: 'conta um quarto', 0.5: 'conta meia', 0.75: 'conta três quartos', 1: 'conta inteira' };
  return nomes[fator] ?? `conta ${numeroBR(fator)}`;
}

export function iniciarAjustes() {
  if (pararDeOuvir.length) return;
  pararDeOuvir.push(onSnapshot(doc(db, 'config', 'ajustes'), (resposta) => {
    const dados = resposta.exists() ? resposta.data() : {};
    ajustes = {
      gramas: Number(dados.gramas) > 0 ? Number(dados.gramas) : PADRAO.gramas,
      fatorCrianca: Number.isFinite(Number(dados.fatorCrianca)) && dados.fatorCrianca !== undefined
        ? Number(dados.fatorCrianca) : PADRAO.fatorCrianca,
    };
    preencherContas();
    ouvintes.forEach((avisar) => avisar(ajustes));
  }, (erro) => console.error(erro)));

  pararDeOuvir.push(onSnapshot(doc(db, 'config', 'acesso'), (resposta) => {
    const lista = resposta.exists() ? resposta.data().emails : [];
    emails = Array.isArray(lista) ? lista : [];
    desenharEmails();
  }, (erro) => console.error(erro)));
}

export function pararAjustes() {
  pararDeOuvir.splice(0).forEach((parar) => parar());
  ajustes = { ...PADRAO };
  emails = [];
}

// ============ PARTE 1: CONTAS ============
function preencherContas() {
  $('aj-gramas').value = numeroBR(ajustes.gramas);
  const seletor = $('aj-crianca');
  seletor.value = String(ajustes.fatorCrianca);
  if (seletor.value !== String(ajustes.fatorCrianca)) {   // valor fora da lista: acrescenta
    seletor.add(new Option(`${numeroBR(ajustes.fatorCrianca * 100)}% de um adulto`, String(ajustes.fatorCrianca)));
    seletor.value = String(ajustes.fatorCrianca);
  }
}

$('aj-salvar-contas').addEventListener('click', async () => {
  const aviso = $('aj-aviso-contas');
  aviso.className = 'aviso';
  aviso.textContent = '';
  const gramas = lerNumero($('aj-gramas').value);
  const fatorCrianca = Number($('aj-crianca').value);
  if (!(gramas >= 100 && gramas <= 2000)) {
    aviso.textContent = 'Coloque as gramas de carne por pessoa entre 100 e 2.000 (ex.: 600).';
    return;
  }
  try {
    await setDoc(doc(db, 'config', 'ajustes'), { gramas, fatorCrianca }, { merge: true });
    aviso.className = 'aviso-ok';
    aviso.textContent = 'Ajustes salvos. As contas já usam os valores novos.';
  } catch (erro) {
    aviso.textContent = 'Não deu para salvar. Confira a internet e tente de novo.';
    console.error(erro);
  }
});

// ============ PARTE 2: QUEM PODE ENTRAR ============
const emailValido = (texto) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(texto);

function desenharEmails() {
  const lista = $('aj-emails');
  lista.replaceChildren();
  if (!emails.length) {
    const vazio = document.createElement('p');
    vazio.className = 'discreto';
    vazio.textContent = 'Ninguém além dos donos ainda.';
    lista.append(vazio);
    return;
  }
  for (const email of [...emails].sort()) {
    const linha = document.createElement('div');
    linha.className = 'linha-email';
    const texto = document.createElement('span');
    texto.textContent = email;
    const tirar = document.createElement('button');
    tirar.type = 'button';
    tirar.className = 'apagar';
    tirar.textContent = 'Tirar';
    tirar.addEventListener('click', async () => {
      if (!confirm(`Tirar o acesso de ${email}?\n\nA pessoa não vai mais conseguir entrar na calculadora.`)) return;
      await gravarEmails(emails.filter((e) => e !== email), `${email} não tem mais acesso.`);
    });
    linha.append(texto, tirar);
    lista.append(linha);
  }
}

async function gravarEmails(novaLista, mensagemOk) {
  const aviso = $('aj-aviso-emails');
  aviso.className = 'aviso';
  aviso.textContent = '';
  try {
    await setDoc(doc(db, 'config', 'acesso'), { emails: novaLista });
    aviso.className = 'aviso-ok';
    aviso.textContent = mensagemOk;
    return true;
  } catch (erro) {
    aviso.textContent = erro.code === 'permission-denied'
      ? 'Só o Marcus e o Pedro podem mudar quem entra.'
      : 'Não deu para salvar. Confira a internet e tente de novo.';
    console.error(erro);
    return false;
  }
}

$('aj-form-email').addEventListener('submit', async (evento) => {
  evento.preventDefault();
  const campo = $('aj-novo-email');
  const email = campo.value.trim().toLowerCase();
  const aviso = $('aj-aviso-emails');
  aviso.className = 'aviso';
  if (!emailValido(email)) { aviso.textContent = 'Esse e-mail não parece certo. Ex.: nome@gmail.com'; return; }
  if (emails.includes(email)) { aviso.textContent = 'Esse e-mail já está liberado.'; return; }
  if (await gravarEmails([...emails, email], `${email} liberado. A pessoa já pode entrar com essa conta Google.`)) campo.value = '';
});

export function abrirAjustes() {
  preencherContas();
  desenharEmails();
  $('aj-aviso-contas').textContent = '';
  $('aj-aviso-emails').textContent = '';
}
