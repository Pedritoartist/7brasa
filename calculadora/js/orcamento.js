// ===== "Novo orçamento": a conta da festa =====
// O Marcus preenche: cliente, convidados, o que vai no cardápio, equipe e deslocamento.
// A calculadora faz sozinha:
//   - pessoas = adultos + crianças x fator (tela Ajustes; padrão: criança come meia porção)
//   - carne total = pessoas x gramas (padrão 600 g, tela Ajustes), dividida entre os cortes escolhidos
//   - os outros itens seguem a regra de "Meus preços" (por pessoa ou por evento)
// Toda quantidade calculada pode ser trocada à mão. O preço final é ele quem decide,
// do mesmo jeito que faz na planilha, e a tela mostra o lucro na hora.
//
// O orçamento em andamento fica guardado NESTE aparelho (localStorage), para não
// perder nada se a página fechar. O botão "Salvar orçamento" grava no banco
// (coleção "orcamentos"), e aí ele aparece em "Orçamentos salvos" em qualquer aparelho.

import {
  collection, doc, addDoc, setDoc, serverTimestamp,
} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js';
import { colecao, documento } from './firebase.js';
import { GRUPOS, dinheiro, numeroBR, lerNumero, listaDeItens, aoMudarItens } from './precos.js';
import { ajustesAtuais, aoMudarAjustes, textoCrianca } from './ajustes.js';
import { COM_SORVETE } from './pratos-padrao.js';
import { itensDoCardapio, aoMudarReceitas, ingredientesPara } from './receitas.js';

const GRUPOS_DO_CARDAPIO = ['carnes', 'entradas', 'almoco', 'sobremesas', 'bebidas', 'temperos', 'utensilios'];
const CHAVE_RASCUNHO = 'calculadora7brasa-rascunho';

const novoOrcamento = () => ({
  cliente: { nome: '', telefone: '', tipo: '', data: '', cidade: '' },
  adultos: '', criancas: '', gramas: '',   // gramas vazio = usa o padrão da tela Ajustes
  escolhidos: {},      // { idDoItem: true }
  manual: {},          // { idDoItem: quantidade digitada à mão }
  equipe: {},          // { idDoItem: { qtd, valor } }
  deslocamento: '', precoFinal: '',
  // Ajustes da proposta para o cliente (tela "Montar proposta")
  proposta: { ajustes: {}, extras: [], fotos: [], condicoes: null },
});

let orc = carregarRascunho();

function carregarRascunho() {
  try {
    const salvo = JSON.parse(localStorage.getItem(CHAVE_RASCUNHO));
    if (salvo && salvo.cliente) return { ...novoOrcamento(), ...salvo };
  } catch { /* rascunho estragado: começa do zero */ }
  return novoOrcamento();
}
// "alterado" = tem mudança que ainda não foi salva no banco
function guardar(alterado = true) {
  orc.alterado = alterado;
  localStorage.setItem(CHAVE_RASCUNHO, JSON.stringify(orc));
  mostrarSituacao();
}

// --- Pequenos ajudantes ---
const $ = (id) => document.getElementById(id);
const num = (texto) => { const n = lerNumero(texto); return Number.isFinite(n) && n > 0 ? n : 0; };
// Itens de "Meus preços" + receitas (cada receita entra como um prato)
const ativos = () => itensDoCardapio().filter((i) => i.ativo !== false);

function criar(tag, classe, texto) {
  const el = document.createElement(tag);
  if (classe) el.className = classe;
  if (texto !== undefined) el.textContent = texto;   // textContent: texto nunca vira código
  return el;
}

// Arredonda para cima: ninguém compra 2,3 sacos de carvão.
// Mas uma "sobrinha" de até 0,15 não vira uma unidade a mais (4,05 dúzias = 4 dúzias).
function arredondar(qtd, unidade) {
  if (qtd <= 0) return 0;
  if (unidade === 'kg') return Math.ceil(qtd * 10 - 0.1) / 10;      // 0,1 kg
  if (unidade === 'litro') return Math.ceil(qtd * 2 - 0.15) / 2;    // meio litro
  return Math.max(1, Math.ceil(qtd - 0.15));                         // inteiro (pelo menos 1)
}

// ============ AS CONTAS ============
function calcular() {
  const adultos = num(orc.adultos);
  const criancas = num(orc.criancas);
  const { fatorCrianca, gramas: gramasPadrao } = ajustesAtuais();   // da tela Ajustes
  const pessoas = adultos + criancas * fatorCrianca;
  const gramas = num(orc.gramas) || gramasPadrao;   // campo vazio = usa o padrão
  const kgCarne = (pessoas * gramas) / 1000;

  const lista = ativos().filter((i) => i.grupo !== 'equipe' && orc.escolhidos[i.id]);
  const cortes = lista.filter((i) => i.grupo === 'carnes' && !i.ehReceita);   // receita de carne não divide a carne do evento

  const linhas = lista.map((item) => {
    let auto;
    if (item.ehReceita) auto = pessoas / item.rendimento;          // quantas receitas para servir todo mundo
    else if (item.grupo === 'carnes') auto = cortes.length ? kgCarne / cortes.length : 0;
    else if (item.regra === 'porEvento') auto = Number(item.quantidade) || 0;
    else auto = (Number(item.quantidade) || 0) * pessoas;
    auto = arredondar(auto, item.unidade);

    const temManual = orc.manual[item.id] !== undefined;
    const qtd = temManual ? orc.manual[item.id] : auto;
    return { item, auto, qtd, temManual, custo: qtd * (Number(item.custo) || 0) };
  });

  const equipe = ativos().filter((i) => i.grupo === 'equipe').map((item) => {
    const e = orc.equipe[item.id] || {};
    const qtd = num(e.qtd);
    const valor = e.valor !== undefined && e.valor !== '' ? num(e.valor) : Number(item.custo) || 0;
    return { item, qtd, valor, custo: qtd * valor };
  });

  const porGrupo = {};
  for (const l of linhas) porGrupo[l.item.grupo] = (porGrupo[l.item.grupo] || 0) + l.custo;
  porGrupo.equipe = equipe.reduce((s, e) => s + e.custo, 0);
  porGrupo.deslocamento = num(orc.deslocamento);

  const custoTotal = Object.values(porGrupo).reduce((s, v) => s + v, 0);
  const precoFinal = num(orc.precoFinal);
  const semPreco = linhas.filter((l) => !(Number(l.item.custo) > 0) || l.item.faltaPreco).map((l) => l.item.nome)
    .concat(equipe.filter((e) => e.qtd > 0 && !(e.valor > 0)).map((e) => e.item.nome));

  return { adultos, criancas, pessoas, gramas, kgCarne, cortes, linhas, equipe, porGrupo, custoTotal, precoFinal, semPreco };
}

// ============ DESENHAR A TELA ============
// "desenharTudo" monta as listas (quando muda o que está escolhido ou os preços).
// "atualizarNumeros" só troca os números (enquanto ele digita, sem perder o foco do campo).

function desenharTudo() {
  desenharCardapio();
  desenharEquipe();
  atualizarNumeros();
}

function desenharCardapio() {
  const caixa = $('orc-cardapio');
  const abertos = new Set([...caixa.querySelectorAll('details[open]')].map((d) => d.dataset.grupo));
  caixa.replaceChildren();

  const itens = ativos();
  if (!itens.length) {
    caixa.append(criar('p', 'vazio', 'Nenhum preço cadastrado ainda. Cadastre em "Meus preços".'));
    return;
  }

  for (const grupo of GRUPOS_DO_CARDAPIO) {
    const doGrupo = itens.filter((i) => i.grupo === grupo).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
    if (!doGrupo.length) continue;

    // <details> = gaveta que abre e fecha. Começa aberta a das carnes.
    const gaveta = criar('details', 'gaveta');
    gaveta.dataset.grupo = grupo;
    gaveta.open = abertos.size ? abertos.has(grupo) : grupo === 'carnes';
    const resumo = criar('summary');
    resumo.append(criar('span', '', GRUPOS[grupo]), criar('small', 'contador'));
    gaveta.append(resumo);

    for (const item of doGrupo) gaveta.append(linhaEscolha(item));
    caixa.append(gaveta);
  }
}

function linhaEscolha(item) {
  const linha = criar('div', 'escolha');
  linha.dataset.id = item.id;
  const marcado = !!orc.escolhidos[item.id];
  if (marcado) linha.classList.add('marcada');

  const rotulo = criar('label', 'marcar');
  const caixa = criar('input');
  caixa.type = 'checkbox';
  caixa.checked = marcado;
  caixa.addEventListener('change', () => {
    if (caixa.checked) orc.escolhidos[item.id] = true;
    else { delete orc.escolhidos[item.id]; delete orc.manual[item.id]; }
    guardar();
    const nova = linhaEscolha(item);
    linha.replaceWith(nova);
    nova.querySelector('input[type=checkbox]').focus();
    atualizarNumeros();
  });
  rotulo.append(caixa, criar('span', '', item.nome));
  if (item.ehReceita) rotulo.append(criar('small', 'etiqueta-receita', `receita · rende ${numeroBR(item.rendimento)}`));
  if (!(Number(item.custo) > 0)) rotulo.append(criar('small', 'sem-preco', 'sem preço'));
  else if (item.faltaPreco) rotulo.append(criar('small', 'sem-preco', 'falta preço'));
  linha.append(rotulo);

  if (marcado) {
    const detalhe = criar('div', 'qtd');
    const campo = criar('input');
    campo.inputMode = 'decimal';
    campo.autocomplete = 'off';
    campo.setAttribute('aria-label', `Quantidade de ${item.nome} (${item.unidade})`);
    campo.addEventListener('input', () => {
      const n = lerNumero(campo.value);
      if (campo.value.trim() === '') delete orc.manual[item.id];
      else if (Number.isFinite(n) && n >= 0) orc.manual[item.id] = n;
      guardar();
      atualizarNumeros();
    });

    const voltar = criar('button', 'link-auto', '↺ automático');
    voltar.type = 'button';
    voltar.addEventListener('click', () => { delete orc.manual[item.id]; guardar(); atualizarNumeros(); });

    detalhe.append(campo, criar('span', 'unidade', item.unidade), criar('span', 'custo-linha'), voltar);
    linha.append(detalhe);

    // Banana e abacaxi assado: escolher se vai com sorvete (é o mesmo que marcar "Sorvete de creme")
    if (COM_SORVETE.includes(item.id)) {
      const opcao = criar('label', 'opcao-sorvete');
      const caixaSorvete = criar('input');
      caixaSorvete.type = 'checkbox';
      caixaSorvete.checked = !!orc.escolhidos.sorvete;
      caixaSorvete.addEventListener('change', () => {
        if (caixaSorvete.checked) orc.escolhidos.sorvete = true;
        else { delete orc.escolhidos.sorvete; delete orc.manual.sorvete; }
        guardar();
        desenharCardapio();
        atualizarNumeros();
      });
      opcao.append(caixaSorvete, criar('span', '', 'Com sorvete'),
        criar('small', '', orc.escolhidos.sorvete ? 'o sorvete entra na conta' : 'sem sorvete'));
      linha.append(opcao);
    }
  }
  return linha;
}

function desenharEquipe() {
  const caixa = $('orc-equipe');
  caixa.replaceChildren();
  const pessoal = ativos().filter((i) => i.grupo === 'equipe').sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
  if (!pessoal.length) {
    caixa.append(criar('p', 'discreto', 'Cadastre garçom, ajudante e cozinheira em "Meus preços", no grupo Equipe.'));
    return;
  }

  for (const item of pessoal) {
    const e = orc.equipe[item.id] || {};
    const linha = criar('div', 'linha-equipe');
    linha.append(criar('strong', '', item.nome));

    const qtd = criar('input');
    qtd.inputMode = 'numeric';
    qtd.placeholder = '0';
    qtd.value = e.qtd ?? '';
    qtd.setAttribute('aria-label', `Quantos ${item.nome}`);

    const valor = criar('input');
    valor.inputMode = 'decimal';
    valor.placeholder = numeroBR(item.custo);
    valor.value = e.valor ?? '';
    valor.setAttribute('aria-label', `Valor da diária de ${item.nome} neste orçamento`);

    const mudar = () => {
      orc.equipe[item.id] = { qtd: qtd.value, valor: valor.value };
      guardar();
      atualizarNumeros();
    };
    qtd.addEventListener('input', mudar);
    valor.addEventListener('input', mudar);

    const pQtd = criar('label', 'mini'); pQtd.append('Quantos', qtd);
    const pValor = criar('label', 'mini'); pValor.append('R$ por diária', valor);
    linha.append(pQtd, pValor);
    caixa.append(linha);
  }
}

function atualizarNumeros() {
  const r = calcular();

  // Convidados e carne
  if (!r.pessoas) $('orc-pessoas').textContent = 'Digite quantos adultos e crianças.';
  else if (!r.criancas) $('orc-pessoas').textContent = `${numeroBR(r.adultos)} ${r.adultos === 1 ? 'pessoa' : 'pessoas'} para servir.`;
  else $('orc-pessoas').textContent = `${numeroBR(r.pessoas)} porções: ${numeroBR(r.adultos)} adultos + ${numeroBR(r.criancas)} crianças (criança ${textoCrianca()}).`;
  $('orc-nota-crianca').textContent = `criança ${textoCrianca()}`;
  $('orc-gramas').placeholder = numeroBR(ajustesAtuais().gramas);
  $('orc-carne').textContent = r.cortes.length
    ? `${numeroBR(arredondar(r.kgCarne, 'kg'))} kg de carne no total, divididos entre ${r.cortes.length} ${r.cortes.length === 1 ? 'corte' : 'cortes'}.`
    : 'Escolha os cortes em "Carnes" para dividir a carne.';

  // Cada linha marcada: quantidade e custo
  for (const l of r.linhas) {
    const linha = document.querySelector(`.escolha[data-id="${CSS.escape(l.item.id)}"]`);
    if (!linha) continue;
    const campo = linha.querySelector('.qtd input');
    if (campo && document.activeElement !== campo) campo.value = numeroBR(l.qtd);
    linha.querySelector('.custo-linha').textContent = `= ${dinheiro.format(l.custo)}`;
    linha.querySelector('.link-auto').hidden = !l.temManual;
    linha.classList.toggle('manual', l.temManual);
  }

  // Contador de cada gaveta
  document.querySelectorAll('#orc-cardapio details').forEach((g) => {
    const n = r.linhas.filter((l) => l.item.grupo === g.dataset.grupo).length;
    g.querySelector('.contador').textContent = n ? `${n} ${n === 1 ? 'escolhido' : 'escolhidos'}` : '';
  });

  desenharResultado(r);
}

function desenharResultado(r) {
  const tabela = $('orc-custos');
  tabela.replaceChildren();
  const nomes = { ...GRUPOS, deslocamento: 'Deslocamento' };
  for (const [grupo, valor] of Object.entries(r.porGrupo)) {
    if (!valor) continue;
    const linha = criar('div', 'linha-valor');
    linha.append(criar('span', '', nomes[grupo] || grupo), criar('span', '', dinheiro.format(valor)));
    tabela.append(linha);
  }
  if (!tabela.children.length) tabela.append(criar('p', 'discreto', 'Os custos aparecem aqui conforme você escolhe os itens.'));

  $('orc-custo-total').textContent = dinheiro.format(r.custoTotal);

  const alerta = $('orc-sem-preco');
  alerta.hidden = !r.semPreco.length;
  alerta.textContent = r.semPreco.length
    ? `Atenção: ${r.semPreco.length === 1 ? 'este item está' : 'estes itens estão'} sem preço, então o custo está incompleto: ${r.semPreco.join(', ')}.`
    : '';

  const lucro = r.precoFinal - r.custoTotal;
  const temPreco = r.precoFinal > 0;
  $('orc-lucro').textContent = temPreco ? dinheiro.format(lucro) : '—';
  $('orc-lucro').classList.toggle('negativo', temPreco && lucro < 0);
  $('orc-margem').textContent = temPreco ? `${numeroBR(Math.round((lucro / r.precoFinal) * 1000) / 10)}% do preço` : '';
  $('orc-por-pessoa').textContent = temPreco && r.pessoas ? dinheiro.format(r.precoFinal / r.pessoas) : '—';

  // Barra fixa no rodapé
  $('barra-custo').textContent = dinheiro.format(r.custoTotal);
  $('barra-lucro').textContent = temPreco ? dinheiro.format(lucro) : 'defina o preço';
  $('barra-lucro').classList.toggle('negativo', temPreco && lucro < 0);
}

// ============ LIGAR OS CAMPOS FIXOS ============
// Cada campo com data-campo="cliente.nome" (por exemplo) grava no lugar certo do orçamento.
function ler(caminho) { return caminho.split('.').reduce((o, k) => o?.[k], orc); }
function gravar(caminho, valor) {
  const partes = caminho.split('.');
  const ultimo = partes.pop();
  partes.reduce((o, k) => o[k], orc)[ultimo] = valor;
}

function preencherCampos() {
  document.querySelectorAll('#tela-orcamento [data-campo]').forEach((c) => { c.value = ler(c.dataset.campo) ?? ''; });
}

document.querySelectorAll('#tela-orcamento [data-campo]').forEach((c) => {
  c.addEventListener('input', () => {
    gravar(c.dataset.campo, c.value);
    guardar();
    atualizarNumeros();
  });
});

$('orc-limpar').addEventListener('click', () => {
  const pergunta = orc.alterado
    ? 'Este orçamento tem mudanças que não foram salvas. Limpar mesmo assim e começar outro?'
    : 'Limpar a tela e começar outro orçamento?';
  if (!confirm(pergunta)) return;
  trocarOrcamento(novoOrcamento());
});

// Troca o orçamento da tela (novo, aberto da lista ou duplicado)
function trocarOrcamento(novo) {
  orc = { ...novoOrcamento(), ...novo };
  guardar(false);
  preencherCampos();
  desenharTudo();
  scrollTo(0, 0);
}

// ============ SALVAR NO BANCO ============
const botaoSalvar = $('orc-salvar');
const avisoSalvar = $('orc-aviso-salvar');

function mostrarSituacao() {
  const faixa = $('orc-situacao');
  if (orc.id) {
    faixa.hidden = false;
    faixa.textContent = `Orçamento salvo de ${orc.cliente.nome || 'cliente sem nome'}`
      + (orc.alterado ? ' · tem mudanças não salvas' : ' · tudo salvo');
  } else {
    faixa.hidden = true;
  }
  botaoSalvar.textContent = orc.id ? 'Salvar alterações' : 'Salvar orçamento';
}

botaoSalvar.addEventListener('click', async () => {
  avisoSalvar.className = 'aviso';
  avisoSalvar.textContent = '';
  if (!orc.cliente.nome.trim()) {
    avisoSalvar.textContent = 'Coloque o nome do cliente antes de salvar.';
    $('tela-orcamento').querySelector('[data-campo="cliente.nome"]').focus();
    return;
  }

  const r = calcular();
  // O banco guarda o que foi preenchido + um "retrato" das contas de hoje.
  // Assim, mesmo que um preço mude depois, dá para ver quanto custava nesta data.
  const dados = {
    cliente: orc.cliente,
    adultos: orc.adultos, criancas: orc.criancas, gramas: orc.gramas,
    escolhidos: orc.escolhidos, manual: orc.manual, equipe: orc.equipe,
    deslocamento: orc.deslocamento, precoFinal: orc.precoFinal,
    proposta: orc.proposta,
    resumo: {
      convidados: r.adultos + r.criancas,
      pessoas: r.pessoas,
      custoTotal: r.custoTotal,
      precoFinal: r.precoFinal,
      lucro: r.precoFinal - r.custoTotal,
    },
    // Lista de compras: receita vira os ingredientes dela (multiplicados pelo número de receitas)
    compras: r.linhas.flatMap((l) => (l.item.ehReceita ? ingredientesPara(l.item, l.qtd) : [{
      id: l.item.id, nome: l.item.nome, grupo: l.item.grupo, unidade: l.item.unidade,
      qtd: l.qtd, custoUnitario: Number(l.item.custo) || 0, custo: l.custo,
    }])),
    atualizadoEm: serverTimestamp(),
    atualizadoPor: 'link de acesso',
  };

  botaoSalvar.disabled = true;
  try {
    if (orc.id) {
      await setDoc(documento('orcamentos', orc.id), dados, { merge: true });
    } else {
      const novo = await addDoc(colecao('orcamentos'), { ...dados, criadoEm: serverTimestamp() });
      orc.id = novo.id;
    }
    guardar(false);
    avisoSalvar.className = 'aviso-ok';
    avisoSalvar.textContent = `Salvo às ${new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}.`;
  } catch (erro) {
    avisoSalvar.textContent = 'Não deu para salvar. Confira a internet e tente de novo.';
    console.error(erro);
  } finally {
    botaoSalvar.disabled = false;
  }
});

// ============ USADO PELA TELA "ORÇAMENTOS SALVOS" ============
const copiaLimpa = (salvo) => ({
  cliente: { ...novoOrcamento().cliente, ...salvo.cliente },
  adultos: salvo.adultos ?? '', criancas: salvo.criancas ?? '', gramas: salvo.gramas ?? '',
  escolhidos: { ...salvo.escolhidos }, manual: { ...salvo.manual }, equipe: { ...salvo.equipe },
  deslocamento: salvo.deslocamento ?? '', precoFinal: salvo.precoFinal ?? '',
  proposta: salvo.proposta ? JSON.parse(JSON.stringify(salvo.proposta)) : novoOrcamento().proposta,
});

// Antes de trocar, avisa se há mudança não salva na tela
function podeTrocar() {
  return !orc.alterado || !orc.cliente.nome.trim()
    || confirm('O orçamento que está na tela tem mudanças não salvas. Continuar mesmo assim?');
}

export function abrirSalvo(salvo) {
  if (!podeTrocar()) return false;
  trocarOrcamento({ ...copiaLimpa(salvo), id: salvo.id });
  return true;
}

// Duplicar = ponto de partida para outra festa (como ele faz hoje com a planilha)
export function duplicarSalvo(salvo) {
  if (!podeTrocar()) return false;
  const copia = copiaLimpa(salvo);
  copia.cliente = { ...copia.cliente, nome: '', telefone: '', data: '' };
  trocarOrcamento(copia);
  return true;
}

// ============ USADO PELA TELA "MONTAR PROPOSTA" ============
export const orcamentoAtual = () => orc;
export const contasAtuais = () => calcular();
export function guardarOrcamento() { guardar(); }

// "+ Novo" na lista: tela limpa
export function comecarNovo() {
  if (!podeTrocar()) return false;
  trocarOrcamento(novoOrcamento());
  return true;
}

// Se o orçamento aberto for apagado na lista, a tela deixa de apontar para ele
export function esquecerSalvo(id) {
  if (orc.id === id) { delete orc.id; guardar(); }
}

// Quando um preço muda em "Meus preços", o orçamento refaz a conta sozinho
aoMudarItens(() => desenharTudo());
aoMudarReceitas(() => desenharTudo());
// Quando os Ajustes mudam (gramas, criança), a conta é refeita
aoMudarAjustes(() => atualizarNumeros());

export function abrirOrcamento() {
  preencherCampos();
  desenharTudo();
  mostrarSituacao();
  avisoSalvar.textContent = '';
}
