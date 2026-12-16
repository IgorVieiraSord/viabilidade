// Motor de viabilidade de incorporação.
// Reproduz as abas Unidades, Ajuste por Unidade, Custos, Fluxo de Caixa e Resultado das planilhas
// "VIABILIDADE" (v2.1 e v3.5.1), incluindo o motor associativo (MCMV / FGTS e Apoio à Produção).
// Horizonte: meses 0..96.

import type { BaseCalculo, Correcao, Curva, ItemCusto, LinhaCusto, Marco, ViabilidadeInput } from "./types";
import { irr, npv } from "./financas";
import { normalizarEntradas } from "./normalizar";
import { ETAPAS_BASE, cronogramaPadrao, resolverCronograma } from "./cronograma";

export const HORIZONTE = 97;
const MESES_GRADE = 80;

type Serie = number[];
const zeros = (): Serie => new Array(HORIZONTE).fill(0);
const sum = (s: Serie) => s.reduce((a, b) => a + b, 0);
/** INT do Excel: trunca, tolerando o resíduo de ponto flutuante (5,9999999999 → 6). */
const int = (x: number) => Math.floor(x + 1e-9);

/** Mês do projeto (0 = mês da data-base) de uma data ISO. */
export function mesDoProjeto(dataBase: string, data: string): number {
  const [ya, ma] = dataBase.split("-").map(Number);
  const [yb, mb] = data.split("-").map(Number);
  return (yb - ya) * 12 + (mb - ma);
}

/** Mês de cada etapa do cronograma (pelo nome). As 8 etapas base sempre existem. */
export function calcularMarcos(i: ViabilidadeInput): Record<Marco, number> & Record<string, number> {
  const etapas = i.incorporacao.cronograma?.length ? i.incorporacao.cronograma : cronogramaPadrao(i);
  const porId = resolverCronograma(etapas, i.construcao.prazo);
  const out: Record<string, number> = {};
  for (const e of etapas) out[e.nome] = porId[e.id];
  for (const b of ETAPAS_BASE) if (!(b.nome in out)) out[b.nome] = porId[b.id] ?? 0;
  return out as Record<Marco, number> & Record<string, number>;
}

/** Curva de obra: personalizada mês a mês, ou a padrão (13% em 6 meses, 54% em 10, 33% decrescente). */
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

export const ehAssociativo = (funding: string) => funding === "MCMV / FGTS" || funding === "Apoio à Produção";

export function calcularViabilidade(entrada: ViabilidadeInput) {
  const i = normalizarEntradas(entrada);
  const C = i.comercial, F = i.incorporacao, K = i.construcao, T = i.terreno;
  const assoc = ehAssociativo(F.funding);

  const marcos = calcularMarcos(i);
  const LANC = marcos["Lançamento"], OBRAS = marcos["Início de obras"], ENTREGA = marcos.Entrega;
  const meses = zeros().map((_, m) => m);

  // ---------- Índices ----------
  const fatorIncc: Serie = [];
  meses.forEach((m) => (fatorIncc[m] = m === 0 ? 1 : fatorIncc[m - 1] * (1 + (i.indices.inccMensal[m] ?? 0))));
  const inicioCorrecao = (c: Correcao, marco: Marco | null): number | null =>
    c === "Sem correção" ? null : c === "Correção padrão" ? 0 : marco && marco in marcos ? marcos[marco] : null;
  const fator = (inicio: number | null) => (m: number) =>
    !i.indices.inccAtivo || inicio === null || m < inicio ? 1 : fatorIncc[m] / fatorIncc[inicio];
  const corVgv = fator(inicioCorrecao(C.correcaoVgv, C.marcoCorrecaoVgv));
  const corObra = fator(inicioCorrecao(K.correcaoObra, K.marcoCorrecaoObra));
  const corTerreno = fator(inicioCorrecao(T.correcaoDinheiro, T.marcoCorrecaoDinheiro));
  const corComissao = fator(inicioCorrecao(T.correcaoComissao, T.marcoCorrecaoComissao));
  const corAdm = fator(K.corrigirAdm ? marcos[K.marcoCorrecaoAdm] : null);

  // ---------- Produto ----------
  const tip = C.tipologias.map((t) => {
    const total = t.pavimentos * t.unPorPav;
    const venda = total - (T.permutaFisica && t.permuta ? t.qtdPermuta : 0) - (T.comissaoForma === "Unidades" ? t.qtdComissao : 0);
    return { ...t, total, venda, areaBruta: total * t.areaPrivativa, vgvBruto: total * t.areaPrivativa * t.precoM2, vgvVenda: venda * t.areaPrivativa * t.precoM2 };
  });
  const vgvBruto = sum(tip.map((t) => t.vgvBruto));
  const vgvVenda = sum(tip.map((t) => t.vgvVenda));
  const nUnidades = sum(tip.map((t) => t.venda));
  const areaPrivativa = sum(tip.map((t) => t.areaBruta));
  const areaConstruida = areaPrivativa * K.fatorArea;
  const custoObra = areaConstruida * K.custoM2;
  const obra = curvaObra(i, OBRAS);
  const obraAcum = (ate: number) => sum(obra.slice(0, Math.max(0, ate + 1)));

  // ---------- Unidades e fluxo do cliente ----------
  const repassePct = 1 - C.ato - C.mensais - C.anuais;
  const velocidade = C.fatorVelocidade && C.fatorVelocidade > 0 ? C.fatorVelocidade : 1;
  const a = C.pctAteInicioObra, b = C.pctDuranteObra, c = C.pctPosEntrega;
  const gradeAcum: number[] = [];
  for (let k = 0; k < MESES_GRADE; k++) gradeAcum.push((gradeAcum[k - 1] ?? 0) + (C.gradeVendas[k] || 0));
  let inicio = 1;
  const faixas = tip.map((t, k) => {
    const andaresAntes = sum(tip.slice(0, k).filter((x) => String(x.torre) === String(t.torre)).map((x) => x.unPorPav));
    const f = { t, inicio, andaresAntes };
    inicio += t.venda;
    return f;
  });
  type Unidade = {
    codigo: string; torre: string | number; tipologia: string; area: number; vgv: number; mesVenda: number; mesFim: number; mesRepasse: number;
    fatorRepasse: number; ato: number; mensal: number; anual: number; nAnuais: number; repasse: number;
    financiado: number; bolso: number; atoAssoc: number; mensalAssoc: number;
  };
  const unidades: Unidade[] = [];
  for (let u = 1; u <= nUnidades; u++) {
    const fx = [...faixas].reverse().find((f) => f.inicio <= u)!;
    const t = fx.t, j = u - fx.inicio;
    const codigo = `${t.torre}-${(Math.floor(j / t.unPorPav) + 1) * 100 + fx.andaresAntes + (j % t.unPorPav) + 1}`;
    let mv: number;
    const custom = C.datasVendaCustom[codigo];
    if (custom) mv = mesDoProjeto(i.dataBase, custom);
    else if (C.modoVendas === "Velocidade") mv = Math.min(MESES_GRADE, gradeAcum.filter((x) => x < u).length + 1);
    else {
      const p = (u - 0.5) / nUnidades;
      if (p <= a) mv = LANC + int((p / Math.max(a, 1e-4)) * (OBRAS - LANC));
      else if (p <= a + b) mv = OBRAS + int(((p - a) / Math.max(b, 1e-4)) * (ENTREGA - OBRAS));
      else mv = ENTREGA + int(((p - a - b) / Math.max(c, 1e-4)) * C.mesesVendaPosEntrega);
      mv = Math.min(Math.max(mv, LANC), ENTREGA + C.mesesVendaPosEntrega - 1);
    }
    // cenários: vendas mais rápidas (fator > 1) ou mais lentas (fator < 1), a partir do lançamento
    if (!custom && velocidade !== 1 && mv > LANC) mv = Math.min(HORIZONTE - 1 - C.repasseMesesAposHabitese, LANC + Math.round((mv - LANC) / velocidade));
    const H = t.areaPrivativa * C.precoRefM2;
    const fim = Math.max(mv, ENTREGA);
    const nAn = C.nAnuais === 0 ? 0 : Math.max(0, Math.min(C.nAnuais, Math.floor((fim - 6 - mv) / 12)));
    const anual = C.nAnuais === 0 ? 0 : (H * C.anuais) / C.nAnuais;
    const financiado = F.pctAvaliacaoFinanciada * (t.avaliacao || 0);
    const bolso = Math.max(0, H - financiado);
    unidades.push({
      codigo, torre: t.torre, tipologia: t.nome, area: t.areaPrivativa, vgv: H, mesVenda: mv, mesFim: fim,
      mesRepasse: fim + C.repasseMesesAposHabitese,
      fatorRepasse: corVgv(fim) * (1 + F.correcaoPosHabitese) ** C.repasseMesesAposHabitese,
      ato: H * C.ato,
      mensal: fim - mv <= 0 ? 0 : (H * (C.mensais + (C.nAnuais === 0 ? C.anuais / 2 : 0))) / (fim - mv),
      anual, nAnuais: nAn,
      repasse: H * repassePct + (C.nAnuais === 0 ? (H * C.anuais) / 2 : 0) + (C.nAnuais === 0 ? 0 : (C.nAnuais - nAn) * anual),
      // associativo
      financiado, bolso, atoAssoc: bolso * C.ato, mensalAssoc: fim - mv <= 0 ? 0 : (bolso * (1 - C.ato)) / (fim - mv),
    });
  }
  const porCodigo = new Map(unidades.map((u) => [u.codigo, u]));

  // ---------- Ajuste por unidade (SCP / venda personalizada) ----------
  const ajusteRemovido = zeros(), ajusteLancado = zeros();
  for (const aj of i.ajustes) {
    const un = porCodigo.get(aj.codigo);
    const vgv = un?.vgv ?? 0, ini = un?.mesVenda ?? 0, fim = un?.mesFim ?? -1, janela = un ? un.mesFim - un.mesVenda + 1 : 1;
    const rep = un?.mesRepasse ?? -1, fr = un?.fatorRepasse ?? 0;
    meses.forEach((m) => {
      ajusteRemovido[m] += C.pctRecebidoObra * corVgv(m) * (ini <= m && fim >= m ? vgv / janela : 0) + C.pctRecebidoRepasse * (rep === m ? vgv * fr : 0);
      ajusteLancado[m] += aj.valores[m] || 0;
    });
  }
  const ajusteDelta = meses.map((m) => ajusteLancado[m] - ajusteRemovido[m]);

  // ---------- Vendas contratadas ----------
  const vgvUnidades = sum(unidades.map((u) => u.vgv)) || 1;
  const vendas = velocidade !== 1
    ? meses.map((m) => (vgvVenda * sum(unidades.filter((u) => u.mesVenda === m).map((u) => u.vgv))) / vgvUnidades)
    : meses.map((m) =>
    (m >= LANC && m <= OBRAS - 1 ? (vgvVenda * a) / Math.max(1, OBRAS - LANC) : 0) +
    (m >= OBRAS && m <= ENTREGA - 1 ? (vgvVenda * b) / Math.max(1, ENTREGA - OBRAS) : 0) +
    (m >= ENTREGA && m <= ENTREGA + C.mesesVendaPosEntrega - 1 ? (vgvVenda * c) / Math.max(1, C.mesesVendaPosEntrega) : 0));

  // ---------- Motor associativo (MCMV / FGTS e Apoio à Produção) ----------
  const idx = { CDI: i.indices.cdi, TR: i.indices.tr, IPCA: i.indices.ipca, "IGP-M": i.indices.igpm, "Pré-Fixado": i.indices.pre } as Record<string, number>;
  const jurosMensal = !F.indexador && !F.spread ? 0 : (1 + (idx[F.indexador ?? ""] ?? 0) + (F.spread || 0)) ** (1 / 12) - 1;
  const A = {
    medicao: meses.map((m) => obra[m] * custoObra),
    financiadoVendido: meses.map((m) => sum(unidades.filter((u) => u.mesVenda <= m && u.mesVenda < ENTREGA).map((u) => u.financiado))),
    caixaLiberadaAcum: zeros(), caixaObra: zeros(), excedente: zeros(), repasseExcedente: zeros(), repassePosEntrega: zeros(),
    pjSaque: zeros(), pjJuros: zeros(), pjAmortizacao: zeros(), pjSaldo: zeros(), recebivelCliente: zeros(), caixaNaoObra: zeros(),
  };
  const financiadoDuranteObra = sum(unidades.filter((u) => u.mesVenda < ENTREGA).map((u) => u.financiado));
  meses.forEach((m) => {
    A.caixaLiberadaAcum[m] = obraAcum(m) * Math.min(A.financiadoVendido[m], custoObra);
    const liberado = A.caixaLiberadaAcum[m] - (m === 0 ? 0 : A.caixaLiberadaAcum[m - 1]);
    A.caixaObra[m] = Math.min(liberado, A.medicao[m]);
    A.excedente[m] = Math.max(0, liberado - A.medicao[m]);
    A.repasseExcedente[m] = m === ENTREGA + C.repasseMesesAposHabitese ? Math.max(0, financiadoDuranteObra - custoObra) : 0;
    A.repassePosEntrega[m] = sum(unidades.filter((u) => u.mesRepasse === m && u.mesVenda >= ENTREGA).map((u) => u.financiado));
    A.pjSaque[m] = (F.antecipacao && obraAcum(m) <= F.pctAntecipada ? 0 : Math.max(0, A.medicao[m] - liberado)) +
      (F.antecipacao && m === OBRAS ? F.pctAntecipada * custoObra : 0);
    const saldoAnt = m === 0 ? 0 : A.pjSaldo[m - 1];
    A.pjJuros[m] = m === 0 ? 0 : saldoAnt * jurosMensal;
    A.pjAmortizacao[m] = m <= ENTREGA ? Math.min(saldoAnt + A.pjSaque[m], A.excedente[m])
      : m === ENTREGA + C.repasseMesesAposHabitese ? saldoAnt + A.pjSaque[m] : 0;
    A.pjSaldo[m] = saldoAnt + A.pjSaque[m] - A.pjAmortizacao[m];
    A.recebivelCliente[m] = sum(unidades.filter((u) => u.mesVenda === m).map((u) => u.atoAssoc)) +
      sum(unidades.filter((u) => u.mesVenda < m && m <= u.mesFim).map((u) => u.mensalAssoc));
    A.caixaNaoObra[m] = A.excedente[m] + A.repasseExcedente[m] + A.repassePosEntrega[m];
  });

  // ---------- Recebimentos ----------
  const recebimentos = meses.map((m) => {
    if (assoc) return corVgv(m) * A.recebivelCliente[m] + A.caixaNaoObra[m];
    let fluxoObra = 0, repasse = 0;
    for (const un of unidades) {
      if (un.mesVenda === m) fluxoObra += un.ato;
      if (un.mesVenda < m && m <= un.mesFim) fluxoObra += un.mensal;
      if ((m - un.mesVenda) % 12 === 0 && m > un.mesVenda && (m - un.mesVenda) / 12 <= un.nAnuais) fluxoObra += un.anual;
      if (un.mesRepasse === m) repasse += un.repasse * un.fatorRepasse;
    }
    return corVgv(m) * fluxoObra + repasse + ajusteDelta[m];
  });
  const totalReceb = sum(recebimentos);

  // ---------- Biblioteca de curvas ----------
  const norm = (s: Serie) => { const t = sum(s); return s.map((x) => (t === 0 ? 0 : x / t)); };
  const pico = (mes: number) => meses.map((m) => (m === mes ? 1 : 0));
  const linear = (de: number, ate: number) => meses.map((m) => (m >= de && m <= ate ? 1 / (ate - de + 1) : 0));
  const tabela = (parcelas: { mes: number; valor: number }[]) => norm(meses.map((m) => sum(parcelas.filter((p) => p.mes === m).map((p) => p.valor))));
  const parcelasTerreno = T.parcelasDinheiro.map((p) => ({ mes: mesDoProjeto(i.dataBase, p.data), valor: p.valor }));
  const comissaoCompra = T.comissaoForma === "Dinheiro" ? T.valorReferencia * T.comissaoPct : sum(tip.map((t) => t.qtdComissao * t.areaPrivativa * t.precoM2));
  const parcelasComissao = T.comissaoForma === "Dinheiro" && T.comissaoParcelas > 0 && T.comissaoPrimeiraData
    ? Array.from({ length: T.comissaoParcelas }, (_, k) => ({ mes: mesDoProjeto(i.dataBase, T.comissaoPrimeiraData!) + k, valor: comissaoCompra / T.comissaoParcelas }))
    : [];
  const parcelasOutorga = F.outorga.map((p) => ({ mes: mesDoProjeto(i.dataBase, p.data), valor: p.valor }));
  const curvas: Record<Curva, Serie> = {
    "Curva de vendas": norm(vendas),
    "Curva de recebíveis": norm(recebimentos),
    "Curva de obra": obra,
    "Linear lançamento→entrega": linear(LANC, ENTREGA),
    "Linear assinatura→entrega": linear(0, ENTREGA),
    "No lançamento": pico(LANC),
    "No RI": pico(marcos.RI),
    "Na entrega": pico(ENTREGA),
    "Na assinatura (mês 0)": pico(0),
    "Na liberação retenção": pico(ENTREGA + K.liberacaoRetencaoMeses),
    "Tabela Terreno": tabela(parcelasTerreno),
    "Tabela Comissão compra": tabela(parcelasComissao),
    "Tabela Outorga": tabela(parcelasOutorga),
  };

  // ---------- Linhas de custo ----------
  const baseItem: Record<BaseCalculo, number> = { vgvVenda, vgvBruto, custoObra, recebimentos: totalReceb, valorTerreno: T.valorReferencia };
  /** Total de um item de custo, conforme a forma de cálculo. */
  const valorItem = (it: ItemCusto) =>
    it.forma === "qtd" ? (it.qtd || 0) * (it.unitario || 0) : it.forma === "pct" ? (it.pct || 0) * baseItem[it.base ?? "vgvVenda"] : it.valor || 0;
  const corItem = { nenhuma: () => 1, dataBase: fator(0), obras: fator(OBRAS), custoObra: corObra } as Record<string, (m: number) => number>;
  const itens = (linha: LinhaCusto | "naoPrevistos") => {
    const s = zeros();
    for (const it of i.custos.itens) {
      if (it.linha !== linha || it.incide === false) continue;
      const v = valorItem(it), cor = corItem[it.correcao ?? "nenhuma"] ?? corItem.nenhuma;
      if (it.curva) {
        const cv = curvas[it.curva]; if (!cv) continue;
        meses.forEach((m) => (s[m] += v * cv[m] * cor(m)));
        continue;
      }
      if (!(it.marco in marcos)) continue;
      const ini = marcos[it.marco] + (it.mesesAposMarco || 0), n = Math.max(1, it.parcelas || 0);
      for (let m = ini; m < ini + n && m < HORIZONTE; m++) if (m >= 0) s[m] += (v / n) * cor(m);
    }
    return s;
  };
  const permutaFinPct = T.permutaFinanceira ? (T.permutaFisica ? (T.permutaFinanceiraPctVgv * vgvBruto) / vgvVenda : T.permutaFinanceiraPctVgv) : 0;
  const bases: Record<LinhaCusto, [number, (m: number) => number]> = {
    terreno: [T.pagaDinheiro ? sum(parcelasTerreno.map((p) => p.valor)) : 0, corTerreno],
    permutaFinanceira: [(totalReceb + (assoc ? sum(A.caixaObra) : 0)) * permutaFinPct, () => 1],
    comissaoCompra: [sum(parcelasComissao.map((p) => p.valor)), corComissao],
    outorga: [sum(parcelasOutorga.map((p) => p.valor)), () => 1],
    projetos: [custoObra * F.projetos, corObra],
    obra: [custoObra * (1 - K.retencao - K.contingencia), corObra],
    retencao: [custoObra * K.retencao, () => corObra(ENTREGA)],
    admObra: [K.tipo === "Terceirizada" ? custoObra * K.taxaAdm : 0, corAdm],
    contingencia: [custoObra * K.contingencia, corObra],
    comissaoImob: [vgvVenda * C.comissaoImob, () => 1],
    premiacao: [vgvVenda * C.premiacao, () => 1],
    mktInstitucional: [vgvVenda * C.mktInstitucional, () => 1],
    mktProduto: [vgvVenda * C.mktProduto, () => 1],
    maquete: [vgvVenda * C.maquete, () => 1],
    stand: [vgvVenda * C.stand, () => 1],
    manutStand: [vgvVenda * C.manutStand, () => 1],
    taxaIncorporacao: [vgvVenda * F.taxaIncorporacao, () => 1],
    adm: [vgvBruto * F.adm, () => 1],
    incorporacao: [vgvBruto * F.incorporacao, () => 1],
    impostos: [totalReceb * F.impostos, () => 1],
  };
  /** parte de cada linha calculada pelo percentual (sem os itens) */
  const estimativas = {} as Record<LinhaCusto, Serie>;
  const L = Object.fromEntries(Object.entries(bases).map(([k, [base, cor]]) => {
    const cfg = i.custos.linhas[k as LinhaCusto];
    const det = itens(k as LinhaCusto);
    const curva = curvas[cfg.curva];
    estimativas[k as LinhaCusto] = cfg.detalhado || !cfg.incide ? zeros() : meses.map((m) => base * curva[m] * cor(m));
    return [k, meses.map((m) => estimativas[k as LinhaCusto][m] + det[m])];
  })) as Record<LinhaCusto, Serie>;
  const naoPrevistos = itens("naoPrevistos");
  const itbi = meses.map((m) => (m === 0 ? T.itbiValor ?? T.valorReferencia * T.itbiPct : 0));
  const iptu = meses.map((m) => (m >= 1 && m <= ENTREGA + 2 ? T.iptuMensal : 0));

  // ---------- Financiamento (não associativo) ----------
  const saquePadrao = meses.map((m) => {
    if (F.funding === "Nenhum" || m < OBRAS || m > OBRAS + K.prazo - 1) return 0;
    const antes = obraAcum(m - 1), agora = obraAcum(m), pct = F.pctRecursoProprio;
    if (F.funding === "Plano Empresário") {
      if (F.modalidade === "Com reembolso") {
        if (antes < pct && agora >= pct) return F.pctFinanciado * custoObra * agora * corObra(m);
        return antes >= pct ? F.pctFinanciado * custoObra * obra[m] * corObra(m) : 0;
      }
      return agora >= pct ? custoObra * obra[m] * corObra(m) : 0;
    }
    return F.pctFinanciado * custoObra * obra[m] * corObra(m);
  });
  const saque = zeros(), juros = zeros(), amortizacao = zeros(), saldoDevedor = zeros();
  const mesQuitacao = ENTREGA + C.repasseMesesAposHabitese;
  meses.forEach((m) => {
    if (assoc) {
      saque[m] = A.caixaObra[m] + A.pjSaque[m]; juros[m] = A.pjJuros[m]; amortizacao[m] = A.pjAmortizacao[m]; saldoDevedor[m] = A.pjSaldo[m];
      return;
    }
    const anterior = m === 0 ? 0 : saldoDevedor[m - 1];
    saque[m] = saquePadrao[m];
    juros[m] = m === 0 ? 0 : anterior * jurosMensal;
    amortizacao[m] = m === mesQuitacao ? anterior + saque[m] : 0;
    saldoDevedor[m] = anterior + saque[m] - amortizacao[m];
  });

  // ---------- Fluxo de caixa ----------
  const mktPremiacao = meses.map((m) => L.premiacao[m] + L.mktInstitucional[m] + L.mktProduto[m] + L.maquete[m] + L.stand[m] + L.manutStand[m]);
  const iptuItbi = meses.map((m) => itbi[m] + iptu[m]);
  const incorporacaoOutorga = meses.map((m) => L.incorporacao[m] + L.outorga[m]);
  const saidasOperacionais = meses.map((m) =>
    L.obra[m] + L.projetos[m] + L.contingencia[m] + L.admObra[m] + L.retencao[m] + L.adm[m] + incorporacaoOutorga[m] +
    L.impostos[m] + L.taxaIncorporacao[m] + L.comissaoImob[m] + mktPremiacao[m] + L.terreno[m] + L.permutaFinanceira[m] +
    L.comissaoCompra[m] + naoPrevistos[m]);
  const entradas = meses.map((m) => recebimentos[m] + saque[m]);
  const saidas = meses.map((m) => saidasOperacionais[m] + juros[m] + amortizacao[m] + iptuItbi[m]);
  const liquido = meses.map((m) => entradas[m] - saidas[m]);
  const operacional = meses.map((m) => recebimentos[m] - saidasOperacionais[m]);
  const acumula = (s: Serie) => { let t = 0; return s.map((x) => (t += x)); };
  const acumulado = acumula(liquido), opAcumulado = acumula(operacional);
  const aporteAcum = acumulado.map((_, m) => Math.max(0, -Math.min(...acumulado.slice(0, m + 1))));
  const aporteMes = aporteAcum.map((x, m) => Math.max(0, m === 0 ? x : x - aporteAcum[m - 1]));

  // ---------- Fluxo por grupo (base do rateio entre sócios); a soma dos grupos é o fluxo líquido ----------
  const grupos = {
    receita: recebimentos,
    financiamento: meses.map((m) => saque[m] - amortizacao[m] - juros[m]),
    terreno: meses.map((m) => -(L.terreno[m] + L.permutaFinanceira[m] + L.comissaoCompra[m] + iptuItbi[m] + L.outorga[m])),
    obra: meses.map((m) => -(L.obra[m] + L.retencao[m] + L.contingencia[m] + L.admObra[m])),
    projetos: meses.map((m) => -L.projetos[m]),
    comercial: meses.map((m) => -(L.comissaoImob[m] + mktPremiacao[m])),
    incorporacao: meses.map((m) => -(L.adm[m] + L.incorporacao[m] + L.taxaIncorporacao[m] + naoPrevistos[m])),
    impostos: meses.map((m) => -L.impostos[m]),
  };

  // ---------- Resultado ----------
  const tmaMensal = (1 + F.tmaAnual) ** (1 / 12) - 1;
  const lucro = sum(liquido);
  const tirMensal = irr(liquido);
  const custoTotal = sum(saidas) - sum(amortizacao);
  const exposicao = -Math.min(...acumulado);
  const paybackMes = Math.max(...acumulado) >= 0 ? acumulado.findIndex((x) => x >= 0) : null;

  return {
    marcos,
    produto: { vgvBruto, vgvVenda, nUnidades, unidadesTotais: sum(tip.map((t) => t.total)), areaPrivativa, areaConstruida, custoObra,
      vagas: sum(tip.map((t) => t.total * t.vagasPorUn)), comissaoCompra, torres: new Set(tip.map((t) => String(t.torre))).size },
    unidades,
    curvas,
    linhas: { ...L, naoPrevistos, itbi, iptu },
    associativo: assoc ? A : null,
    grupos,
    estimativas,
    ajustes: { removido: ajusteRemovido, lancado: ajusteLancado, delta: ajusteDelta },
    fluxo: {
      meses, vendas, correcaoRecebimentos: meses.map(corVgv), correcaoObra: meses.map(corObra),
      recebimentos, saque, juros, amortizacao, saldoDevedor, mktPremiacao, iptuItbi, incorporacaoOutorga,
      entradas, saidas, liquido, operacional, opAcumulado, acumulado, aporteAcum, aporteMes,
    },
    financiamento: { jurosMensal, associativo: assoc },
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
