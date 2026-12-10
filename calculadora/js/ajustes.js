// ===== "Ajustes": as regras da conta e o link de acesso =====
// Fica no banco, no documento config/ajustes -> { gramas, fatorCrianca }.
// O acesso é pelo link (veja firebase.js): quem tem o link entra.

import { doc, onSnapshot, setDoc } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js';
import { documento, linkDeAcesso } from './firebase.js';
import { lerNumero, numeroBR } from './precos.js';

const PADRAO = { gramas: 600, fatorCrianca: 0.5 };
let ajustes = { ...PADRAO };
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
  pararDeOuvir.push(onSnapshot(documento('config', 'ajustes'), (resposta) => {
    const dados = resposta.exists() ? resposta.data() : {};
    ajustes = {
      gramas: Number(dados.gramas) > 0 ? Number(dados.gramas) : PADRAO.gramas,
      fatorCrianca: Number.isFinite(Number(dados.fatorCrianca)) && dados.fatorCrianca !== undefined
        ? Number(dados.fatorCrianca) : PADRAO.fatorCrianca,
    };
    preencherContas();
    ouvintes.forEach((avisar) => avisar(ajustes));
  }, (erro) => console.error(erro)));
}

export function pararAjustes() {
  pararDeOuvir.splice(0).forEach((parar) => parar());
  ajustes = { ...PADRAO };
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
    await setDoc(documento('config', 'ajustes'), { gramas, fatorCrianca }, { merge: true });
    aviso.className = 'aviso-ok';
    aviso.textContent = 'Ajustes salvos. As contas já usam os valores novos.';
  } catch (erro) {
    aviso.textContent = 'Não deu para salvar. Confira a internet e tente de novo.';
    console.error(erro);
  }
});

// ============ PARTE 2: LINK DE ACESSO ============
// Mostra o link e copia com um toque, para mandar no WhatsApp de quem trabalha com o Marcus
$('aj-copiar-link').addEventListener('click', async () => {
  const aviso = $('aj-aviso-link');
  try {
    await navigator.clipboard.writeText(linkDeAcesso());
    aviso.textContent = 'Link copiado. É só colar no WhatsApp.';
  } catch {
    $('aj-link').select();                       // celular sem permissão de copiar: deixa selecionado
    aviso.textContent = 'Toque e segure no link acima para copiar.';
  }
});

export function abrirAjustes() {
  preencherContas();
  $('aj-link').value = linkDeAcesso();
  $('aj-aviso-contas').textContent = '';
  $('aj-aviso-link').textContent = '';
}
