// Teste-gabarito: o motor precisa reproduzir as planilhas mês a mês, no centavo.
// Cada arquivo em tests/fixtures é um cenário extraído de uma planilha (Excel ou recalculada no LibreOffice).
import { describe, expect, it } from "vitest";
import { calcularViabilidade, HORIZONTE } from "../src/engine/viabilidade";
import type { ViabilidadeInput } from "../src/engine/types";

type Fixture = {
  descricao: string; modelo: string; inputs: unknown;
  expected: {
    marcos: Record<string, number>; cashflow: Record<string, unknown[]>; curvaObra: (number | null)[];
    unidades: Record<string, number | string | null>[]; resultado: Record<string, number>; jurosMensal: number;
    ajustes: { removido: number[]; lancado: number[] };
  };
};
const fixtures = import.meta.glob<Fixture>("./fixtures/*.json", { eager: true, import: "default" });

const centavo = (a: number, b: number) => Math.abs(a - b) < 0.01;

for (const [arquivo, fx] of Object.entries(fixtures)) {
  const r = calcularViabilidade(fx.inputs as ViabilidadeInput);
  const exp = fx.expected;
  const linha = (n: string) => {
    const k = Object.keys(exp.cashflow).find((x) => x.startsWith(n + ":"));
    if (!k) throw new Error("linha não encontrada " + n);
    return exp.cashflow[k].map((x) => (typeof x === "number" ? x : 0));
  };
  const A = r.associativo;
  const series: [string, number[]][] = [
    ["5", r.fluxo.vendas], ["10", r.fluxo.recebimentos], ["11", r.linhas.obra], ["12", r.linhas.projetos],
    ["13", r.linhas.contingencia], ["14", r.linhas.admObra], ["15", r.linhas.retencao], ["16", r.linhas.adm],
    ["17", r.fluxo.incorporacaoOutorga], ["18", r.linhas.impostos], ["19", r.linhas.taxaIncorporacao],
    ["20", r.linhas.comissaoImob], ["21", r.fluxo.mktPremiacao], ["22", r.fluxo.saque], ["23", r.fluxo.juros],
    ["24", r.fluxo.amortizacao], ["25", r.fluxo.saldoDevedor], ["26", r.linhas.terreno], ["27", r.linhas.permutaFinanceira],
    ["28", r.linhas.comissaoCompra], ["29", r.fluxo.entradas], ["30", r.fluxo.saidas], ["31", r.fluxo.liquido],
    ["33", r.fluxo.opAcumulado], ["34", r.fluxo.acumulado], ["35", r.fluxo.aporteAcum], ["36", r.fluxo.aporteMes], ["38", r.fluxo.iptuItbi],
  ];
  if (A) series.push(
    ["43", A.medicao], ["44", A.financiadoVendido], ["45", A.caixaLiberadaAcum], ["46", A.caixaObra], ["47", A.excedente],
    ["48", A.repasseExcedente], ["49", A.repassePosEntrega], ["50", A.pjSaque], ["51", A.pjJuros], ["52", A.pjAmortizacao],
    ["53", A.pjSaldo], ["54", A.recebivelCliente], ["55", A.caixaNaoObra]);

  describe(`${arquivo.replace("./fixtures/", "")} — ${fx.descricao}`, () => {
    it("marcos", () => expect(r.marcos).toEqual(exp.marcos));
    it("unidades e fluxo do cliente", () => {
      expect(r.unidades.length).toBe(exp.unidades.length);
      r.unidades.forEach((u, k) => {
        const e = exp.unidades[k];
        expect([u.codigo, u.mesVenda, u.mesFim, u.mesRepasse, u.nAnuais]).toEqual([e.codigo, e.mesVenda, e.mesFim, e.mesRepasse, e.nAnuais]);
        for (const c of ["ato", "mensal", "anual", "repasse", "vgv", "fatorRepasse", "financiado", "atoAssoc", "mensalAssoc"] as const)
          if (typeof e[c] === "number") expect(u[c], `${u.codigo}.${c}`).toBeCloseTo(e[c] as number, 6);
      });
    });
    it("curva de obra", () => r.curvas["Curva de obra"].forEach((x, m) => expect(x).toBeCloseTo(exp.curvaObra[m] ?? 0, 12)));
    it("ajustes por unidade", () => {
      r.ajustes.removido.forEach((x, m) => expect(centavo(x, exp.ajustes.removido[m] ?? 0), `removido mês ${m}`).toBe(true));
      r.ajustes.lancado.forEach((x, m) => expect(centavo(x, exp.ajustes.lancado[m] ?? 0), `lançado mês ${m}`).toBe(true));
    });
    for (const [n, s] of series)
      it(`fluxo linha ${n} bate no centavo em todos os meses`, () => {
        const e = linha(n);
        const erros = s.map((x, m) => [m, x, e[m]] as const).filter(([, x, y]) => !centavo(x, y));
        expect(erros.slice(0, 5)).toEqual([]);
        expect(s.length).toBe(HORIZONTE);
      });
    it("indicadores (Resultado)", () => {
      const R = exp.resultado;
      const par: [number, string][] = [
        [r.resultado.lucro, "LUCRO LÍQUIDO"], [r.resultado.custoTotal, "CUSTO TOTAL (com juros)"],
        [r.resultado.totalRecebimentos, "Total de recebimentos (caixa nominal)"], [r.resultado.vgvVendaCorrigido, "VGV de venda CORRIGIDO (líq. permutas)"],
        [r.resultado.vpl, "VPL @ TMA"], [r.resultado.exposicao, "Exposição máxima de caixa"],
        [r.resultado.exposicaoOperacional, "Exposição operacional (s/ financiamento)"], [r.resultado.financiamentoCaptado, "Financiamento captado (saques)"],
        [r.resultado.juros, "Juros do financiamento"],
      ];
      for (const [x, k] of par) expect(centavo(x, R[k]), `${k}: ${x} × ${R[k]}`).toBe(true);
      if (typeof R["TIR mensal"] === "number") expect(r.resultado.tirMensal!).toBeCloseTo(R["TIR mensal"], 9);
      if (typeof R["Payback (mês)"] === "number") expect(r.resultado.paybackMes).toBe(R["Payback (mês)"]);
      expect(r.financiamento.jurosMensal).toBeCloseTo(exp.jurosMensal, 14);
    });
  });
}
