// ===== "Montar proposta": o que o CLIENTE vai ver =====
// Parte do orçamento da tela anterior e monta a lista de pratos (com os nomes do cardápio).
// O Marcus pode desmarcar, renomear ou acrescentar pratos, escolher 2 fotos e escrever
// as condições. "Ver proposta" abre a página pronta (proposta.html), de onde sai o PDF.
// O cliente NUNCA vê custos nem lucro: só o preço final.

import { doc, getDoc, setDoc } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js';
import { colecao, documento } from './firebase.js';
import { dinheiro, aoMudarItens } from './precos.js';
import { itensDoCardapio, aoMudarReceitas } from './receitas.js';
import { orcamentoAtual, contasAtuais, guardarOrcamento } from './orcamento.js';
import { CURSOS, FOTOS, comoApareceNaProposta, ordemNoCardapio } from './pratos-padrao.js';

export const CHAVE_PROPOSTA = 'calculadora7brasa-proposta';
const WHATSAPP = '5531995243718';
const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];

const $ = (id) => document.getElementById(id);
function criar(tag, classe, texto) {
  const el = document.createElement(tag);
  if (classe) el.className = classe;
  if (texto !== undefined) el.textContent = texto;
  return el;
}

// Atalho para a parte "proposta" do orçamento aberto (e conserta se vier incompleta)
function prop() {
  const orc = orcamentoAtual();
  const p = orc.proposta && typeof orc.proposta === 'object' ? orc.proposta : {};
  if (!p.ajustes || typeof p.ajustes !== 'object') p.ajustes = {};
  if (!Array.isArray(p.extras)) p.extras = [];
  if (!Array.isArray(p.fotos)) p.fotos = [];
  if (p.condicoes === undefined) p.condicoes = null;
  orc.proposta = p;
  return p;
}
const fotoPorId = (id) => FOTOS.find((f) => f.id === id);

// ============ LISTA DE PRATOS ============
// Cada linha: { chave, curso, nome, desc, incluir, extra }
function linhasDoCurso(grupo) {
  const orc = orcamentoAtual();
  const itens = itensDoCardapio()   // itens + receitas
    .filter((i) => i.ativo !== false && i.grupo === grupo && orc.escolhidos[i.id])
    .sort(ordemNoCardapio);

  const linhas = itens.map((item) => {
    const auto = comoApareceNaProposta(item, orc.escolhidos);
    const ajuste = prop().ajustes[item.id] || {};
    return {
      chave: item.id,
      nome: ajuste.nome ?? auto.nome,
      desc: ajuste.desc ?? auto.desc,
      incluir: ajuste.incluir ?? auto.mostrar,
      original: item.nome,
    };
  });

  prop().extras.forEach((extra, indice) => {
    if (extra.curso === grupo) linhas.push({ ...extra, chave: `extra-${indice}`, extra: true, indice });
  });
  return linhas;
}

function ajustar(linha, campo, valor) {
  if (linha.extra) prop().extras[linha.indice][campo] = valor;
  else prop().ajustes[linha.chave] = { ...prop().ajustes[linha.chave], [campo]: valor };
  guardarOrcamento();
}

function desenharPratos() {
  const caixa = $('prop-pratos');
  caixa.replaceChildren();

  for (const curso of CURSOS) {
    const linhas = linhasDoCurso(curso.grupo);
    const bloco = criar('div', 'curso');
    bloco.append(criar('h3', '', curso.titulo));

    if (!linhas.length) bloco.append(criar('p', 'discreto', 'Nada escolhido aqui no orçamento.'));

    for (const linha of linhas) {
      const el = criar('div', 'prato-linha' + (linha.incluir ? '' : ' fora'));

      const marcar = criar('input');
      marcar.type = 'checkbox';
      marcar.checked = linha.incluir;
      marcar.setAttribute('aria-label', `Mostrar ${linha.nome} na proposta`);
      marcar.addEventListener('change', () => {
        ajustar(linha, 'incluir', marcar.checked);
        el.classList.toggle('fora', !marcar.checked);
      });

      const nome = criar('input', 'prato-nome');
      nome.value = linha.nome;
      nome.maxLength = 80;
      nome.setAttribute('aria-label', 'Nome do prato na proposta');
      nome.addEventListener('input', () => ajustar(linha, 'nome', nome.value));

      const desc = criar('input', 'prato-desc');
      desc.value = linha.desc;
      desc.maxLength = 160;
      desc.placeholder = 'Descrição (opcional)';
      desc.setAttribute('aria-label', 'Descrição do prato na proposta');
      desc.addEventListener('input', () => ajustar(linha, 'desc', desc.value));

      const textos = criar('div', 'prato-textos');
      textos.append(nome, desc);
      if (!linha.extra && linha.original !== linha.nome) textos.append(criar('small', 'discreto', `Item da conta: ${linha.original}`));
      el.append(marcar, textos);

      if (linha.extra) {
        const tirar = criar('button', 'apagar', 'Tirar');
        tirar.type = 'button';
        tirar.addEventListener('click', () => {
          prop().extras.splice(linha.indice, 1);
          guardarOrcamento();
          desenharPratos();
        });
        el.append(tirar);
      }
      bloco.append(el);
    }

    const mais = criar('button', 'link-auto', '+ Acrescentar prato');
    mais.type = 'button';
    mais.addEventListener('click', () => {
      prop().extras.push({ curso: curso.grupo, nome: '', desc: '', incluir: true });
      guardarOrcamento();
      desenharPratos();
      const campos = caixa.querySelectorAll(`.curso:nth-child(${CURSOS.indexOf(curso) + 1}) .prato-nome`);
      campos[campos.length - 1]?.focus();
    });
    bloco.append(mais);
    caixa.append(bloco);
  }
}

// ============ FOTOS ============
function fotosSugeridas() {
  const escolhidos = orcamentoAtual().escolhidos;
  const combinam = FOTOS.filter((f) => f.combina.some((id) => escolhidos[id])).map((f) => f.id);
  const reserva = ['picanha-grill', 'abacaxi', 'chorepan'];
  return [...new Set([...combinam, ...reserva])].slice(0, 2);
}

function desenharFotos() {
  // Se faltar foto (ou alguma não existir mais na lista), volta para as sugeridas
  if (prop().fotos.length !== 2 || !prop().fotos.every(fotoPorId)) prop().fotos = fotosSugeridas();
  ['prop-foto-1', 'prop-foto-2'].forEach((id, posicao) => {
    const seletor = $(id);
    seletor.replaceChildren(...FOTOS.map((f) => new Option(f.legenda, f.id)));
    seletor.value = prop().fotos[posicao];
    seletor.onchange = () => { prop().fotos[posicao] = seletor.value; guardarOrcamento(); mostrarMiniaturas(); };
  });
  mostrarMiniaturas();
}

function mostrarMiniaturas() {
  ['prop-mini-1', 'prop-mini-2'].forEach((id, posicao) => {
    const foto = fotoPorId(prop().fotos[posicao]) || FOTOS[posicao];
    $(id).src = `img/proposta/${foto.arquivo}`;
    $(id).alt = foto.legenda;
  });
}

// ============ CONDIÇÕES (a calculadora lembra para as próximas) ============
const CAMPOS_CONDICOES = { pagamento: 'prop-pagamento', validade: 'prop-validade', naoIncluso: 'prop-nao-incluso' };

async function desenharCondicoes() {
  if (!prop().condicoes) {
    let padrao = {};
    try {
      const salvo = await getDoc(documento('config', 'proposta'));
      if (salvo.exists()) padrao = salvo.data();
    } catch (erro) { console.error(erro); }
    prop().condicoes = {
      pagamento: padrao.pagamento || '', validade: padrao.validade || '', naoIncluso: padrao.naoIncluso || '',
    };
    guardarOrcamento();
  }
  for (const [chave, id] of Object.entries(CAMPOS_CONDICOES)) {
    $(id).value = prop().condicoes[chave] || '';
    $(id).oninput = () => { prop().condicoes[chave] = $(id).value; guardarOrcamento(); };
  }
}

// ============ MONTAR OS DADOS DA PÁGINA ============
function dataPorExtenso(iso) {
  if (!iso) return '';
  const [ano, mes, dia] = iso.split('-').map(Number);
  return `${dia} de ${MESES[mes - 1]} de ${ano}`;
}
const hojePorExtenso = () => { const d = new Date(); return `${d.getDate()} de ${MESES[d.getMonth()]} de ${d.getFullYear()}`; };

function juntar(lista) {
  if (lista.length <= 1) return lista.join('');
  return `${lista.slice(0, -1).join(', ')} e ${lista[lista.length - 1]}`;
}

function textoEquipe(r) {
  const plural = (nome, n) => {
    const minusculo = nome.toLowerCase();
    if (n === 1) return minusculo;
    return minusculo.endsWith('m') ? `${minusculo.slice(0, -1)}ns` : `${minusculo}s`;
  };
  const partes = r.equipe.filter((e) => e.qtd > 0).map((e) => `${e.qtd} ${plural(e.item.nome, e.qtd)}`);
  return juntar(['churrasqueiro', ...partes]);
}

function montarDados() {
  const orc = orcamentoAtual();
  const r = contasAtuais();
  const c = orc.cliente;
  const convidados = r.adultos + r.criancas;
  const quem = r.criancas
    ? `${convidados} convidados (${r.adultos} adultos e ${r.criancas} ${r.criancas === 1 ? 'criança' : 'crianças'})`
    : `${convidados} convidados`;

  const pedacos = [c.tipo || 'Festa'];
  if (c.data) pedacos.push(`no dia ${dataPorExtenso(c.data)}`);
  let frase = pedacos.join(' ');
  if (c.cidade.trim()) frase += `, em ${c.cidade.trim()}`;
  frase += `, para ${quem}.`;

  const cursos = CURSOS.map((curso) => ({
    titulo: curso.titulo,
    pratos: linhasDoCurso(curso.grupo)
      .filter((l) => l.incluir && l.nome.trim())
      .map((l) => ({ nome: l.nome.trim(), desc: (l.desc || '').trim() })),
  })).filter((curso) => curso.pratos.length);

  const fotos = prop().fotos.map((id, posicao) => fotoPorId(id) || FOTOS[posicao]).map((f) => ({ arquivo: f.arquivo, legenda: f.legenda }));
  const porPessoa = r.pessoas ? Math.round(r.precoFinal / r.pessoas) : 0;
  const quando = c.data ? ` para o dia ${c.data.split('-').reverse().join('/')}` : '';
  const mensagem = `Olá, Marcus! Quero aprovar a proposta da 7Brasa${quando} (${c.nome.trim()}).`;

  return {
    cliente: c.nome.trim(),
    frase,
    feitaEm: hojePorExtenso(),
    cursos,
    fotos,
    equipe: textoEquipe(r),
    gramas: Math.round(r.gramas),
    convidados,
    preco: dinheiro.format(r.precoFinal),
    porPessoa: porPessoa ? `Cerca de ${dinheiro.format(porPessoa).replace(',00', '')} por pessoa` : '',
    condicoes: { ...prop().condicoes },
    linkAprovar: `https://wa.me/${WHATSAPP}?text=${encodeURIComponent(mensagem)}`,
  };
}

// ============ BOTÃO "VER PROPOSTA" ============
$('prop-ver').addEventListener('click', () => {
  const aviso = $('prop-aviso');
  aviso.textContent = '';
  const orc = orcamentoAtual();
  const r = contasAtuais();
  if (!orc.cliente.nome.trim()) { aviso.textContent = 'Falta o nome do cliente (no orçamento).'; return; }
  if (!(r.precoFinal > 0)) { aviso.textContent = 'Falta o preço final (no fim do orçamento).'; return; }
  if (!(r.adultos + r.criancas > 0)) { aviso.textContent = 'Falta o número de convidados (no orçamento).'; return; }

  localStorage.setItem(CHAVE_PROPOSTA, JSON.stringify(montarDados()));
  window.open('proposta.html', '_blank');   // abre primeiro (o navegador só deixa abrir logo depois do toque)

  // Lembra as condições para a próxima proposta
  setDoc(documento('config', 'proposta'), { ...prop().condicoes }, { merge: true }).catch((erro) => console.error(erro));
});

// Os preços chegam do banco alguns instantes depois de abrir a página:
// quando chegarem (ou mudarem), a lista de pratos é refeita
aoMudarItens(() => { if (!$('tela-proposta').hidden) desenharPratos(); });
aoMudarReceitas(() => { if (!$('tela-proposta').hidden) desenharPratos(); });

// ============ ABRIR A TELA ============
export function abrirProposta() {
  const orc = orcamentoAtual();
  const r = contasAtuais();
  $('prop-cliente').textContent = orc.cliente.nome.trim()
    ? `Para ${orc.cliente.nome.trim()} · ${r.precoFinal ? dinheiro.format(r.precoFinal) : 'sem preço final'}`
    : 'Orçamento sem nome de cliente';
  $('prop-aviso').textContent = '';
  desenharPratos();
  desenharFotos();
  desenharCondicoes();
}
