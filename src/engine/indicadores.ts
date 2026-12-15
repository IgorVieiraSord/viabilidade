// Indicadores complementares (inspirados no painel da TIV 4.0), calculados a partir do resultado do motor.
import type { ResultadoViabilidade } from "./viabilidade";

const soma = (x: number[]) => x.reduce((a, b) => a + b, 0);

/** Payback definitivo: primeiro mês a partir do qual o caixa acumulado não volta mais a ficar negativo.
 *  (A planilha usa o primeiro mês com acumulado positivo, mesmo que depois volte a ficar negativo.) */
export function paybackDefinitivo(acumulado: number[]): number | null {
  let ultimoNeg = -1;
  acumulado.forEach((x, m) => { if (x < -0.5) ultimoNeg = m; });
  if (ultimoNeg === -1) return 0;
  return ultimoNeg < acumulado.length - 1 ? ultimoNeg + 1 : null;
}

/** TIR modificada (MIRR do Excel) por período: negativos financiados a `fin`, positivos reinvestidos a `reinv`. */
export function mirr(fluxos: number[], fin: number, reinv: number): number | null {
  const n = fluxos.length;
  let vpNeg = 0, vfPos = 0;
  fluxos.forEach((f, t) => {
    if (f < 0) vpNeg += f / (1 + fin) ** t;
    else vfPos += f * (1 + reinv) ** (n - 1 - t);
  });
  if (vpNeg === 0 || vfPos === 0) return null;
  return (vfPos / -vpNeg) ** (1 / (n - 1)) - 1;
}

export type Semaforo = "ok" | "atencao" | "ruim";
export interface Indicador { id: string; nome: string; valor: number | null; formato: "brl" | "pct" | "meses" | "x" | "brlm2"; dica?: string; semaforo?: Semaforo }

/** Linhas da DRE (valores positivos = receita, negativos = custo). */
export function dre(r: ResultadoViabilidade) {
  const L = r.linhas, F = r.fluxo, A = r.associativo;
  const receita = r.resultado.totalRecebimentos + (A ? soma(A.caixaObra) : 0);
  const terreno = soma(L.terreno) + soma(L.permutaFinanceira) + soma(L.comissaoCompra) + soma(F.iptuItbi) + soma(L.outorga);
  const obra = soma(L.obra) + soma(L.retencao) + soma(L.contingencia) + soma(L.admObra);
  const projetos = soma(L.projetos);
  const comercial = soma(L.comissaoImob) + soma(F.mktPremiacao);
  const incorporacao = soma(L.adm) + soma(L.incorporacao) + soma(L.taxaIncorporacao) + soma(L.naoPrevistos);
  const impostos = soma(L.impostos);
  const lucroOperacional = receita - terreno - obra - projetos - comercial - incorporacao;
  const lucroAposImpostos = lucroOperacional - impostos;
  const juros = r.resultado.juros;
  return {
    receita, terreno, obra, projetos, comercial, incorporacao, impostos, lucroOperacional, lucroAposImpostos, juros,
    lucroLiquido: lucroAposImpostos - juros,
    // a receita do associativo inclui o que a Caixa paga direto na obra (o motor trata como saque)
    ajusteCaixa: A ? soma(A.caixaObra) : 0,
  };
}

export function indicadores(r: ResultadoViabilidade): { grupos: [string, Indicador[]][]; exposicao: { mes: number; media: number; meses: number; vp: number } } {
  const R = r.resultado, F = r.fluxo, P = r.produto, D = dre(r);
  const vgv = R.vgvVenda || 1;
  const tma = R.tmaMensal;
  const m = mirr(F.liquido, tma, tma);
  let minM = 0; F.acumulado.forEach((v, k) => { if (v < F.acumulado[minM]) minM = k; });
  const negativos = F.acumulado.filter((v) => v < 0);
  const media = negativos.length ? -soma(negativos) / negativos.length : 0;
  let acvp = 0, minVp = 0; F.liquido.forEach((v, k) => { acvp += v / (1 + tma) ** k; minVp = Math.min(minVp, acvp); });
  const roe = R.exposicao > 0 ? R.lucro / R.exposicao : null;
  const roeAnual = roe !== null && negativos.length > 0 && roe > -1 ? (1 + roe) ** (12 / negativos.length) - 1 : null;
  const custoTotal = R.custoTotal;
  const sem = (v: number | null, bom: (x: number) => boolean, medio: (x: number) => boolean): Semaforo | undefined =>
    v === null ? undefined : bom(v) ? "ok" : medio(v) ? "atencao" : "ruim";
  const tirA = R.tirAnual, tmaA = (1 + tma) ** 12 - 1;
  const grupos: [string, Indicador[]][] = [
    ["Rentabilidade", [
      { id: "tir", nome: "TIR", valor: tirA, formato: "pct", dica: "ao ano", semaforo: sem(tirA, (x) => x >= tmaA + 0.05, (x) => x >= tmaA) },
      { id: "mtir", nome: "TIR modificada", valor: m === null ? null : (1 + m) ** 12 - 1, formato: "pct", dica: "ao ano, reinvestindo à TMA" },
      { id: "vpl", nome: "VPL", valor: R.vpl, formato: "brl", dica: `a ${(tmaA * 100).toFixed(0)}% a.a.`, semaforo: sem(R.vpl, (x) => x > 0, (x) => x > -0.01 * vgv) },
      { id: "margem", nome: "Margem líquida", valor: R.margem, formato: "pct", dica: "lucro ÷ VGV de venda", semaforo: sem(R.margem, (x) => x >= 0.15, (x) => x >= 0.08) },
      { id: "roi", nome: "ROI", valor: R.roiCusto, formato: "pct", dica: "lucro ÷ custo total" },
      { id: "roe", nome: "Retorno sobre o capital", valor: roe, formato: "pct", dica: "lucro ÷ exposição máxima" },
      { id: "roeA", nome: "Retorno sobre o capital ao ano", valor: roeAnual, formato: "pct", dica: "no tempo em que o capital ficou exposto" },
    ]],
    ["Caixa e exposição", [
      { id: "exp", nome: "Exposição máxima", valor: R.exposicao, formato: "brl", dica: `no mês ${minM}` },
      { id: "expvp", nome: "Exposição máxima a valor presente", valor: -minVp, formato: "brl" },
      { id: "expmed", nome: "Exposição média", valor: media, formato: "brl", dica: "enquanto o caixa está negativo" },
      { id: "expmeses", nome: "Tempo com caixa negativo", valor: negativos.length, formato: "meses" },
      { id: "payback", nome: "Payback", valor: paybackDefinitivo(F.acumulado), formato: "meses", dica: "mês em que o caixa volta a ser positivo de vez", semaforo: sem(paybackDefinitivo(F.acumulado), (x) => x <= 45, (x) => x <= 60) },
      { id: "expop", nome: "Exposição sem financiamento", valor: R.exposicaoOperacional, formato: "brl" },
    ]],
    ["Custos sobre o VGV", [
      { id: "cterreno", nome: "Terreno", valor: D.terreno / vgv, formato: "pct", semaforo: sem(D.terreno / vgv, (x) => x <= 0.15, (x) => x <= 0.2) },
      { id: "cobra", nome: "Obra e projetos", valor: (D.obra + D.projetos) / vgv, formato: "pct", semaforo: sem((D.obra + D.projetos) / vgv, (x) => x <= 0.5, (x) => x <= 0.6) },
      { id: "ccom", nome: "Comercial", valor: D.comercial / vgv, formato: "pct" },
      { id: "cinc", nome: "Incorporação e ADM", valor: D.incorporacao / vgv, formato: "pct" },
      { id: "cimp", nome: "Impostos", valor: D.impostos / vgv, formato: "pct" },
      { id: "cjur", nome: "Juros", valor: D.juros / vgv, formato: "pct" },
    ]],
    ["Produto", [
      { id: "vgvm2", nome: "VGV por m² privativo", valor: R.vgvBruto / (P.areaPrivativa || 1), formato: "brlm2" },
      { id: "custom2", nome: "Custo total por m² privativo", valor: custoTotal / (P.areaPrivativa || 1), formato: "brlm2" },
      { id: "obram2", nome: "Obra por m² construído", valor: P.custoObra / (P.areaConstruida || 1), formato: "brlm2" },
      { id: "custoun", nome: "Custo por unidade à venda", valor: custoTotal / (P.nUnidades || 1), formato: "brl" },
      { id: "apae", nome: "Área privativa ÷ construída", valor: P.areaPrivativa / (P.areaConstruida || 1), formato: "pct" },
    ]],
  ];
  return { grupos, exposicao: { mes: minM, media, meses: negativos.length, vp: -minVp } };
}
