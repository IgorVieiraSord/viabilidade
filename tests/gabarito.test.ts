// Teste-gabarito: o motor precisa reproduzir a planilha v3.5.1 mês a mês.
import { describe, expect, it } from "vitest";
import fixture from "./fixtures/excel-v3.5.1.json";
import { calcularViabilidade, HORIZONTE } from "../src/engine/viabilidade";
import type { ViabilidadeInput } from "../src/engine/types";

const r = calcularViabilidade(fixture.inputs as unknown as ViabilidadeInput);
const exp = fixture.expected;
const linha = (prefixo: string) => {
  const k = Object.keys(exp.cashflow).find((x) => x.startsWith(prefixo + ":"));
  if (!k) throw new Error("linha não encontrada " + prefixo);
  return (exp.cashflow as unknown as Record<string, (number | null)[]>)[k].map((x) => x ?? 0);
};
const centavo = (a: number, b: number) => Math.abs(a - b) < 0.01;

const series: [string, number[]][] = [
  ["5", r.fluxo.vendas], ["10", r.fluxo.recebimentos], ["11", r.linhas.obra], ["12", r.linhas.projetos],
  ["13", r.linhas.contingencia], ["14", r.linhas.admObra], ["15", r.linhas.retencao], ["16", r.linhas.adm],
  ["17", r.fluxo.incorporacaoOutorga], ["18", r.linhas.impostos], ["19", r.linhas.taxaIncorporacao],
  ["20", r.linhas.comissaoImob], ["21", r.fluxo.mktPremiacao], ["22", r.fluxo.saque], ["23", r.fluxo.juros],
  ["24", r.fluxo.amortizacao], ["25", r.fluxo.saldoDevedor], ["26", r.linhas.terreno], ["27", r.linhas.permutaFinanceira],
  ["28", r.linhas.comissaoCompra], ["29", r.fluxo.entradas], ["30", r.fluxo.saidas], ["31", r.fluxo.liquido],
  ["33", r.fluxo.opAcumulado], ["34", r.fluxo.acumulado], ["35", r.fluxo.aporteAcum], ["36", r.fluxo.aporteMes], ["38", r.fluxo.iptuItbi],
];

describe("motor × planilha v3.5.1", () => {
  it("marcos", () => expect(r.marcos).toEqual(exp.marcos));
  it("unidades e fluxo do cliente", () => {
    expect(r.unidades.length).toBe(exp.unidades.length);
    r.unidades.forEach((u, k) => {
      const e = exp.unidades[k];
      expect([u.mesVenda, u.mesFim, u.mesRepasse, u.nAnuais]).toEqual([e.mesVenda, e.mesFim, e.mesRepasse, e.nAnuais]);
      for (const c of ["ato", "mensal", "anual", "repasse", "vgv", "fatorRepasse"] as const) expect(u[c]).toBeCloseTo(e[c] as number, 6);
    });
  });
  it("curva de obra", () => r.curvas.obra.forEach((x, m) => expect(x).toBeCloseTo(exp.curvaObra[m] ?? 0, 12)));
  for (const [n, s] of series)
    it(`fluxo linha ${n} bate no centavo em todos os meses`, () => {
      const e = linha(n);
      const erros = s.map((x, m) => [m, x, e[m]] as const).filter(([, x, y]) => !centavo(x, y));
      expect(erros.slice(0, 5)).toEqual([]);
      expect(s.length).toBe(HORIZONTE);
    });
  it("indicadores (1.10)", () => {
    const R = exp.resultado as Record<string, number>;
    expect(centavo(r.resultado.lucro, R["LUCRO LÍQUIDO"])).toBe(true);
    expect(centavo(r.resultado.custoTotal, R["CUSTO TOTAL (com juros)"])).toBe(true);
    expect(centavo(r.resultado.totalRecebimentos, R["Total de recebimentos (caixa nominal)"])).toBe(true);
    expect(centavo(r.resultado.vgvVendaCorrigido, R["VGV de venda CORRIGIDO (líq. permutas)"])).toBe(true);
    expect(centavo(r.resultado.vpl, R["VPL @ TMA"])).toBe(true);
    expect(r.resultado.tirMensal!).toBeCloseTo(R["TIR mensal"], 10);
    expect(centavo(r.resultado.exposicao, R["Exposição máxima de caixa"])).toBe(true);
    expect(centavo(r.resultado.exposicaoOperacional, R["Exposição operacional (s/ financiamento)"])).toBe(true);
    expect(centavo(r.resultado.financiamentoCaptado, R["Financiamento captado (saques)"])).toBe(true);
    expect(r.resultado.paybackMes).toBe(R["Payback (mês)"]);
    expect(r.financiamento.jurosMensal).toBeCloseTo(exp.jurosMensal, 14);
  });
});
