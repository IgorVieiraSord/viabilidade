import { describe, expect, it } from "vitest";
import { calcularViabilidade } from "../src/engine/viabilidade";
import { SUGESTOES, detalharComSugestao, novoItem } from "../src/engine/catalogoCustos";
import { normalizarEntradas } from "../src/engine/normalizar";
import type { LinhaCusto, ViabilidadeInput } from "../src/engine/types";

const fixtures = import.meta.glob<{ inputs: unknown }>("./fixtures/*.json", { eager: true, import: "default" });
const soma = (s: number[]) => s.reduce((a, b) => a + b, 0);

describe("custos no modelo Hype", () => {
  for (const [arq, fx] of Object.entries(fixtures))
    it(`detalhar com a lista sugerida não muda nenhum mês do fluxo — ${arq}`, () => {
      let e = normalizarEntradas(fx.inputs as ViabilidadeInput);
      const base = calcularViabilidade(e);
      for (const k of Object.keys(SUGESTOES) as LinhaCusto[]) e = detalharComSugestao(e, k);
      const r = calcularViabilidade(e);
      r.fluxo.liquido.forEach((v, m) => expect(Math.abs(v - base.fluxo.liquido[m])).toBeLessThan(0.01));
      expect(e.custos.itens.length).toBeGreaterThan(40);
    });
  it("formas de cálculo, incide, curva e soma com a estimativa", () => {
    const e = normalizarEntradas(Object.values(fixtures)[0].inputs as ViabilidadeInput);
    const base = calcularViabilidade(e);
    const a = { ...novoItem("adm"), forma: "qtd" as const, qtd: 3, unitario: 1350, marco: "Lançamento", parcelas: 3 };
    const b = { ...novoItem("adm"), forma: "pct" as const, pct: 0.001, base: "custoObra" as const, curva: "Curva de obra" as const };
    const c = { ...novoItem("adm"), valor: 99999, incide: false };
    const r = calcularViabilidade({ ...e, custos: { ...e.custos, itens: [a, b, c] } });
    const extra = soma(r.linhas.adm) - soma(base.linhas.adm);
    expect(extra).toBeCloseTo(4050 + 0.001 * base.produto.custoObra, 4);
    expect(r.linhas.adm[r.marcos["Lançamento"]] - base.linhas.adm[r.marcos["Lançamento"]]).toBeCloseTo(1350 + 0.001 * base.produto.custoObra * r.curvas["Curva de obra"][r.marcos["Lançamento"]], 4);
    expect(soma(r.estimativas.adm)).toBeCloseTo(soma(base.linhas.adm), 4);
  });
});
