// Motor de viabilidade de incorporação.
// Reproduz a lógica das abas 1.7 (Unidades), 1.5 (Custos Gerais), 1.9 (Fluxo de Caixa)
// e 1.10 (Resultado) da planilha v3.5.1. Horizonte: meses 0..96.

import type { Correcao, Marco, ViabilidadeInput } from "./types";
import { irr, npv } from "./financas";

export const HORIZONTE = 97;

type Serie = number[];
const zeros = (): Serie => new Array(HORIZONTE).fill(0);
const sum = (s: Serie) => s.reduce((a, b) => a + b, 0);

/** Mês do projeto (0 = mês da data-base) de uma data ISO. */
export function mesDoProjeto(dataBase: string, data: string): number {
  const [ya, ma] = dataBase.split("-").map(Number);
  const [yb, mb] = data.split("-").map(Number);
  return (yb - ya) * 12 + (mb - ma);
}

export function calcularMarcos(i: ViabilidadeInput): Record<Marco, number> {
  const m = i.incorporacao.marcos;
  const projeto = m.projetoPrefeitura;
  const alvara = projeto + m.alvara;
  const ri = alvara + m.ri;
  const lancamento = ri + m.lancamento;
  const pj = lancamento + m.assinaturaPJ;
  const obras = pj + m.inicioObras;
  return {
    "Assinatura (data-base)": 0,
    "Projeto na prefeitura": projeto,
    Alvará: alvara,
    RI: ri,
    Lançamento: lancamento,
    "Assinatura PJ": pj,
    "Início de obras": obras,
    Entrega: obras + i.construcao.prazo,
  };
}

/** Curva padrão de obra (13% nos 6 primeiros meses, 54% nos 10 seguintes, 33% decrescente). */
export function curvaObra(i: ViabilidadeInput, inicio: number): Serie {
  const prazo = i.construcao.prazo;
  return zeros().map((_, h) => {
    const custom = i.construcao.curvaPersonalizada[h];
    if (custom !== null && custom !== undefined) return custom;
    if (prazo < 18 || prazo > 36 || h < inicio || h > inicio + prazo - 1) return 0;
    const k = h - inicio + 1;
    if (k <= 6) return 0.13 / 6;
    if (k <= 16) return 0.54 / 10;
    return (0.33 * (prazo - k + 1)) / (((prazo - 16) * (prazo - 16 + 1)) / 2);
  });
}

export function calcularViabilidade(i: ViabilidadeInput) {
  const C = i.comercial, F = i.incorporacao, K = i.construcao, T = i.terreno;
  if (C.modoVendas === "Velocidade") throw new Error("Modo de vendas 'Velocidade' ainda não suportado");
  if (F.funding === "MCMV / FGTS" || F.funding === "Apoio à Produção")
    throw new Error(`Funding '${F.funding}' (motor associativo) ainda não suportado`);

  const marcos = calcularMarcos(i);
  const LANC = marcos["Lançamento"], OBRAS = marcos["Início de obras"], ENTREGA = marcos.Entrega;
  const meses = zeros().map((_, m) => m);

  // ---------- Índices (1.6) ----------
  const fatorIncc: Serie = [];
  meses.forEach((m) => (fatorIncc[m] = m === 0 ? 1 : fatorIncc[m - 1] * (1 + (i.indices.inccMensal[m] ?? 0))));
  const inicioCorrecao = (c: Correcao, marco: Marco | null): number | null =>
    c === "Sem correção" ? null : c === "Correção padrão" ? 0 : marco ? marcos[marco] : null;
  const fator = (inicio: number | null) => (m: number) =>
    !i.indices.inccAtivo || inicio === null || m < inicio ? 1 : fatorIncc[m] / fatorIncc[inicio];
  const corVgv = fator(inicioCorrecao(C.correcaoVgv, C.marcoCorrecaoVgv));
  const corObra = fator(inicioCorrecao(K.correcaoObra, K.marcoCorrecaoObra));
  const corTerreno = fator(inicioCorrecao(T.correcaoDinheiro, null));
  const corComissao = fator(inicioCorrecao(T.correcaoComissao, null));
  const corAdm = fator(K.corrigirAdm ? marcos[K.marcoCorrecaoAdm] : null);

  // ---------- Comercial (1.2) ----------
  const tip = C.tipologias.map((t) => {
    const total = t.pavimentos * t.unPorPav;
    const venda = total - (T.permutaFisica && t.permuta ? t.qtdPermuta : 0) - (T.comissaoForma === "Unidades" ? t.qtdComissao : 0);
    return { ...t, total, venda, areaBruta: total * t.areaPrivativa, vgvBruto: total * t.areaPrivativa * t.precoM2, vgvVenda: venda * t.areaPrivativa * t.precoM2 };
  });
  const vgvBruto = sum(tip.map((t) => t.vgvBruto));
  const vgvVenda = sum(tip.map((t) => t.vgvVenda));
  const nUnidades = sum(tip.map((t) => t.venda));

  // ---------- Custo de obra (1.4) ----------
  const areaPrivativa = sum(tip.map((t) => t.areaBruta));
  const areaConstruida = areaPrivativa * K.fatorArea;
  const custoObra = areaConstruida * K.custoM2;
  const obra = curvaObra(i, OBRAS);

  // ---------- Unidades e fluxo do cliente (1.7) ----------
  const repassePct = 1 - C.ato - C.mensais - C.anuais;
  const a = C.pctAteInicioObra, b = C.pctDuranteObra, c = C.pctPosEntrega;
  const unidades = [] as {
    tipologia: string; area: number; vgv: number; mesVenda: number; mesFim: number; mesRepasse: number; fatorRepasse: number;
    ato: number; mensal: number; anual: number; nAnuais: number; repasse: number;
  }[];
  let inicioTip = 1;
  const faixas = tip.map((t) => { const f = { t, inicio: inicioTip }; inicioTip += t.venda; return f; });
  for (let u = 1; u <= nUnidades; u++) {
    const t = [...faixas].reverse().find((f) => f.inicio <= u)!.t;
    const p = (u - 0.5) / nUnidades;
    let mv: number;
    if (p <= a) mv = LANC + Math.floor((p / Math.max(a, 1e-4)) * (OBRAS - LANC));
    else if (p <= a + b) mv = OBRAS + Math.floor(((p - a) / Math.max(b, 1e-4)) * (ENTREGA - OBRAS));
    else mv = ENTREGA + Math.floor(((p - a - b) / Math.max(c, 1e-4)) * C.mesesVendaPosEntrega);
    mv = Math.min(Math.max(mv, LANC), ENTREGA + C.mesesVendaPosEntrega - 1);
    const H = t.areaPrivativa * C.precoRefM2;
    const fim = Math.max(mv, ENTREGA);
    const nAn = C.nAnuais === 0 ? 0 : Math.max(0, Math.min(C.nAnuais, Math.floor((fim - 6 - mv) / 12)));
    const anual = C.nAnuais === 0 ? 0 : (H * C.anuais) / C.nAnuais;
    const anuaisNoRepasse = C.nAnuais === 0 ? 0 : (C.nAnuais - nAn) * anual;
    unidades.push({
      tipologia: t.nome, area: t.areaPrivativa, vgv: H, mesVenda: mv, mesFim: fim,
      mesRepasse: fim + C.repasseMesesAposHabitese,
      fatorRepasse: corVgv(fim) * (1 + F.correcaoPosHabitese) ** C.repasseMesesAposHabitese,
      ato: H * C.ato,
      mensal: fim - mv <= 0 ? 0 : (H * (C.mensais + (C.nAnuais === 0 ? C.anuais / 2 : 0))) / (fim - mv),
      anual, nAnuais: nAn,
      repasse: H * repassePct + (C.nAnuais === 0 ? (H * C.anuais) / 2 : 0) + anuaisNoRepasse,
    });
  }

  // ---------- Vendas contratadas e recebimentos (1.9 linhas 5 e 10) ----------
  const vendas = meses.map((m) =>
    (m >= LANC && m <= OBRAS - 1 ? (vgvVenda * a) / Math.max(1, OBRAS - LANC) : 0) +
    (m >= OBRAS && m <= ENTREGA - 1 ? (vgvVenda * b) / Math.max(1, ENTREGA - OBRAS) : 0) +
    (m >= ENTREGA && m <= ENTREGA + C.mesesVendaPosEntrega - 1 ? (vgvVenda * c) / Math.max(1, C.mesesVendaPosEntrega) : 0));
  const recebimentos = meses.map((m) => {
    let fluxoObra = 0, repasse = 0;
    for (const un of unidades) {
      if (un.mesVenda === m) fluxoObra += un.ato;
      if (un.mesVenda < m && m <= un.mesFim) fluxoObra += un.mensal;
      if ((m - un.mesVenda) % 12 === 0 && m > un.mesVenda && (m - un.mesVenda) / 12 <= un.nAnuais) fluxoObra += un.anual;
      if (un.mesRepasse === m) repasse += un.repasse * un.fatorRepasse;
    }
    return corVgv(m) * fluxoObra + repasse;
  });
  const totalReceb = sum(recebimentos);

  // ---------- Biblioteca de curvas (1.5 linhas 7-19) ----------
  const norm = (s: Serie) => { const t = sum(s); return s.map((x) => (t === 0 ? 0 : x / t)); };
  const pico = (mes: number) => meses.map((m) => (m === mes ? 1 : 0));
  const linear = (de: number, ate: number) => meses.map((m) => (m >= de && m <= ate ? 1 / (ate - de + 1) : 0));
  const tabela = (parcelas: { mes: number; valor: number }[]) => norm(meses.map((m) => sum(parcelas.filter((p) => p.mes === m).map((p) => p.valor))));
  const curvas = {
    vendas: norm(vendas),
    recebiveis: norm(recebimentos),
    obra,
    linearLancEntrega: linear(LANC, ENTREGA),
    linearAssinEntrega: linear(0, ENTREGA),
    lancamento: pico(LANC),
    ri: pico(marcos.RI),
    entrega: pico(ENTREGA),
    assinatura: pico(0),
    retencao: pico(ENTREGA + K.liberacaoRetencaoMeses),
  };

  // ---------- Linhas de custo (1.5) ----------
  const incide = (row: number) => i.custos.incide[String(row)] !== false;
  const detalhado = (row: number) => i.custos.detalhado[String(row)] === true;
  const itensDe = (de: number, ate: number) => {
    const s = zeros();
    for (const it of i.custos.itens) {
      if (it.row === undefined || it.row < de || it.row > ate) continue;
      const ini = marcos[it.marco] + (it.mesesAposMarco || 0), n = Math.max(1, it.parcelas || 0);
      for (let m = ini; m < ini + n && m < HORIZONTE; m++) if (m >= 0) s[m] += it.valor / n;
    }
    return s;
  };
  const linha = (row: number, base: number, curva: Serie, cor: (m: number) => number = () => 1, itens?: [number, number]) =>
    itens && detalhado(row) ? itensDe(itens[0], itens[1]) : !incide(row) ? zeros() : meses.map((m) => base * curva[m] * cor(m));

  const parcelasTerreno = T.parcelasDinheiro.map((p) => ({ mes: mesDoProjeto(i.dataBase, p.data), valor: p.valor }));
  const comissaoCompra = T.comissaoForma === "Dinheiro"
    ? T.valorReferencia * T.comissaoPct
    : sum(tip.map((t) => t.qtdComissao * t.areaPrivativa * t.precoM2));
  const parcelasComissao = T.comissaoForma === "Dinheiro" && T.comissaoParcelas > 0 && T.comissaoPrimeiraData
    ? Array.from({ length: T.comissaoParcelas }, (_, k) => ({ mes: mesDoProjeto(i.dataBase, T.comissaoPrimeiraData!) + k, valor: comissaoCompra / T.comissaoParcelas }))
    : [];
  const parcelasOutorga = F.outorga.map((p) => ({ mes: mesDoProjeto(i.dataBase, p.data), valor: p.valor }));
  const permutaFinPct = T.permutaFinanceira ? (T.permutaFisica ? (T.permutaFinanceiraPctVgv * vgvBruto) / vgvVenda : T.permutaFinanceiraPctVgv) : 0;

  const L = {
    terreno: linha(23, T.pagaDinheiro ? sum(parcelasTerreno.map((p) => p.valor)) : 0, tabela(parcelasTerreno), corTerreno),
    permutaFinanceira: linha(24, totalReceb * permutaFinPct, curvas.recebiveis),
    comissaoCompra: linha(25, sum(parcelasComissao.map((p) => p.valor)), tabela(parcelasComissao), corComissao),
    itbi: meses.map((m) => (m === 0 ? T.valorReferencia * T.itbiPct : 0)),
    iptu: meses.map((m) => (m >= 1 && m <= ENTREGA + 2 ? T.iptuMensal : 0)),
    outorga: linha(28, sum(parcelasOutorga.map((p) => p.valor)), tabela(parcelasOutorga)),
    projetos: linha(32, custoObra * F.projetos, obra, corObra, [33, 62]),
    obra: linha(66, custoObra * (1 - K.retencao - K.contingencia), obra, corObra),
    retencao: linha(67, custoObra * K.retencao, curvas.retencao, () => corObra(ENTREGA)),
    admObra: linha(68, K.tipo === "Terceirizada" ? custoObra * K.taxaAdm : 0, obra, corAdm),
    contingencia: linha(69, custoObra * K.contingencia, obra, corObra),
    comissaoImob: linha(73, vgvVenda * C.comissaoImob, curvas.vendas),
    premiacao: linha(74, vgvVenda * C.premiacao, curvas.vendas),
    mktInstitucional: linha(75, vgvVenda * C.mktInstitucional, curvas.vendas),
    mktProduto: linha(76, vgvVenda * C.mktProduto, curvas.vendas, undefined, [77, 88]),
    maquete: linha(89, vgvVenda * C.maquete, curvas.lancamento),
    stand: linha(90, vgvVenda * C.stand, curvas.lancamento, undefined, [91, 97]),
    manutStand: linha(98, vgvVenda * C.manutStand, curvas.vendas, undefined, [99, 106]),
    taxaIncorporacao: linha(110, vgvVenda * F.taxaIncorporacao, curvas.linearAssinEntrega, undefined, [111, 121]),
    adm: linha(122, vgvBruto * F.adm, curvas.linearAssinEntrega, undefined, [123, 133]),
    incorporacao: linha(134, vgvBruto * F.incorporacao, curvas.linearAssinEntrega, undefined, [135, 144]),
    impostos: linha(148, totalReceb * F.impostos, curvas.recebiveis),
    naoPrevistos: itensDe(157, 171),
  };

  // ---------- Financiamento (1.3 / 1.9 linhas 22-25) ----------
  const idx = { CDI: i.indices.cdi, TR: i.indices.tr, IPCA: i.indices.ipca, "IGP-M": i.indices.igpm, "Pré-Fixado": i.indices.pre } as Record<string, number>;
  const jurosMensal = !F.indexador && !F.spread ? 0 : (1 + (idx[F.indexador ?? ""] ?? 0) + (F.spread || 0)) ** (1 / 12) - 1;
  const acumObra = (ate: number) => sum(obra.slice(0, Math.max(0, ate + 1)));
  const saque = meses.map((m) => {
    if (F.funding === "Sem financiamento" || m < OBRAS || m > OBRAS + K.prazo - 1) return 0;
    const antes = acumObra(m - 1), agora = acumObra(m), pct = F.pctRecursoProprio;
    if (F.funding === "Plano Empresário") {
      if (F.modalidade === "Com reembolso") {
        if (antes < pct && agora >= pct) return F.pctFinanciado * custoObra * agora * corObra(m);
        return antes >= pct ? F.pctFinanciado * custoObra * obra[m] * corObra(m) : 0;
      }
      return agora >= pct ? custoObra * obra[m] * corObra(m) : 0;
    }
    return F.pctFinanciado * custoObra * obra[m] * corObra(m);
  });
  const juros = zeros(), amortizacao = zeros(), saldoDevedor = zeros();
  const mesQuitacao = ENTREGA + C.repasseMesesAposHabitese;
  meses.forEach((m) => {
    const anterior = m === 0 ? 0 : saldoDevedor[m - 1];
    juros[m] = m === 0 ? 0 : anterior * jurosMensal;
    amortizacao[m] = m === mesQuitacao ? anterior + saque[m] : 0;
    saldoDevedor[m] = anterior + saque[m] - amortizacao[m];
  });

  // ---------- Fluxo de caixa (1.9) ----------
  const mktPremiacao = meses.map((m) => L.premiacao[m] + L.mktInstitucional[m] + L.mktProduto[m] + L.maquete[m] + L.stand[m] + L.manutStand[m]);
  const iptuItbi = meses.map((m) => L.itbi[m] + L.iptu[m]);
  const incorporacaoOutorga = meses.map((m) => L.incorporacao[m] + L.outorga[m]);
  const saidasOperacionais = meses.map((m) =>
    L.obra[m] + L.projetos[m] + L.contingencia[m] + L.admObra[m] + L.retencao[m] + L.adm[m] + incorporacaoOutorga[m] +
    L.impostos[m] + L.taxaIncorporacao[m] + L.comissaoImob[m] + mktPremiacao[m] + L.terreno[m] + L.permutaFinanceira[m] +
    L.comissaoCompra[m] + L.naoPrevistos[m]);
  const entradas = meses.map((m) => recebimentos[m] + saque[m]);
  const saidas = meses.map((m) => saidasOperacionais[m] + juros[m] + amortizacao[m] + iptuItbi[m]);
  const liquido = meses.map((m) => entradas[m] - saidas[m]);
  const operacional = meses.map((m) => recebimentos[m] - saidasOperacionais[m]);
  const acumula = (s: Serie) => { let t = 0; return s.map((x) => (t += x)); };
  const acumulado = acumula(liquido), opAcumulado = acumula(operacional);
  const aporteAcum = acumulado.map((_, m) => Math.max(0, -Math.min(...acumulado.slice(0, m + 1))));
  const aporteMes = aporteAcum.map((x, m) => Math.max(0, m === 0 ? x : x - aporteAcum[m - 1]));

  // ---------- Resultado (1.10) ----------
  const tmaMensal = (1 + F.tmaAnual) ** (1 / 12) - 1;
  const lucro = sum(liquido);
  const tirMensal = irr(liquido);
  const custoTotal = sum(saidas) - sum(amortizacao);
  const exposicao = -Math.min(...acumulado);
  const paybackMes = Math.max(...acumulado) >= 0 ? acumulado.findIndex((x) => x >= 0) : null;

  return {
    marcos,
    produto: { vgvBruto, vgvVenda, nUnidades, unidadesTotais: sum(tip.map((t) => t.total)), areaPrivativa, areaConstruida, custoObra,
      vagas: sum(tip.map((t) => t.total * t.vagasPorUn)), comissaoCompra },
    unidades,
    curvas,
    linhas: L,
    fluxo: {
      meses, vendas, correcaoRecebimentos: meses.map(corVgv), correcaoObra: meses.map(corObra),
      recebimentos, saque, juros, amortizacao, saldoDevedor, mktPremiacao, iptuItbi, incorporacaoOutorga,
      entradas, saidas, liquido, operacional, opAcumulado, acumulado, aporteAcum, aporteMes,
    },
    financiamento: { jurosMensal },
    resultado: {
      vgvBruto, vgvVenda, totalRecebimentos: totalReceb,
      vgvVendaCorrigido: sum(meses.map((m) => vendas[m] * corVgv(m))),
      custoTotal, lucro, margem: vgvVenda === 0 ? 0 : lucro / vgvVenda,
      tmaMensal, vpl: npv(tmaMensal, liquido), tirMensal, tirAnual: tirMensal === null ? null : (1 + tirMensal) ** 12 - 1,
      exposicao, exposicaoOperacional: -Math.min(...opAcumulado), financiamentoCaptado: sum(saque),
      juros: sum(juros), roiCusto: lucro / custoTotal, roiExposicao: exposicao === 0 ? 0 : lucro / exposicao, paybackMes,
    },
  };
}

export type ResultadoViabilidade = ReturnType<typeof calcularViabilidade>;
