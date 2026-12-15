import { describe, expect, it } from "vitest";
import { calcularViabilidade } from "../src/engine/viabilidade";
import { aplicarCenario, calcularSocios, compararCenarios, sociosPadrao } from "../src/engine/cenarios";
import { GRUPOS_RATEIO, type ViabilidadeInput } from "../src/engine/types";

const fixtures = import.meta.glob<{ inputs: unknown }>("./fixtures/*.json", { eager: true, import: "default" });

describe("cenários e sócios", () => {
  for (const [arq, fx] of Object.entries(fixtures)) {
    const base = fx.inputs as ViabilidadeInput;
    const r = calcularViabilidade(base);
    it(`grupos somam o fluxo líquido — ${arq}`, () => {
      r.fluxo.meses.forEach((m) => expect(Math.abs(GRUPOS_RATEIO.reduce((a, g) => a + r.grupos[g][m], 0) - r.fluxo.liquido[m])).toBeLessThan(0.01));
    });
    it(`cenário neutro reproduz a base — ${arq}`, () => {
      const n = calcularViabilidade(aplicarCenario(base, { nome: "n", preco: 0, custoObra: 0, velocidade: 1, atraso: 0 }));
      expect(n.resultado.lucro).toBeCloseTo(r.resultado.lucro, 6);
    });
    it(`sócios somam o total — ${arq}`, () => {
      const s = { nomes: ["A", "B", "C"], rateio: Object.fromEntries(GRUPOS_RATEIO.map((g, k) => [g, [0.5, 0.3 - k * 0.02, 0.2 + k * 0.02]])) as never };
      const res = calcularSocios(r, s);
      expect(res.reduce((a, x) => a + x.lucro, 0)).toBeCloseTo(r.resultado.lucro, 4);
      expect(calcularSocios(r, sociosPadrao())[0].lucro).toBeCloseTo(r.resultado.lucro, 4);
    });
  }
  it("payback do sócio só conta quando o caixa não volta a ficar negativo", () => {
    const r = calcularViabilidade(Object.values(fixtures)[0].inputs as ViabilidadeInput);
    const s = { nomes: ["A", "B"], rateio: Object.fromEntries(GRUPOS_RATEIO.map((g) => [g, g === "obra" ? [0, 1] : g === "receita" ? [1, 0] : [0.5, 0.5]])) as never };
    const [, b] = calcularSocios(r, s);
    expect(b.lucro).toBeLessThan(0);
    expect(b.payback).toBeNull();
  });
  it("otimista vende mais rápido e o pessimista mais devagar", () => {
    const base = Object.values(fixtures)[0].inputs as ViabilidadeInput;
    const [p, o, ps] = compararCenarios(base);
    const ultimaVenda = (x: typeof p) => Math.max(...x.r!.unidades.map((u) => u.mesVenda));
    expect(ultimaVenda(o)).toBeLessThan(ultimaVenda(p));
    expect(ultimaVenda(ps)).toBeGreaterThan(ultimaVenda(p));
    expect(o.r!.resultado.lucro).toBeGreaterThan(p.r!.resultado.lucro);
    expect(ps.r!.resultado.lucro).toBeLessThan(p.r!.resultado.lucro);
  });
});
