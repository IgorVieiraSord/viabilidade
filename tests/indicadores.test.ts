import { describe, expect, it } from "vitest";
import { mirr, dre, indicadores } from "../src/engine/indicadores";
import { calcularViabilidade } from "../src/engine/viabilidade";
import type { ViabilidadeInput } from "../src/engine/types";

const fixtures = import.meta.glob<{ inputs: unknown }>("./fixtures/*.json", { eager: true, import: "default" });

describe("indicadores", () => {
  it("TIR modificada igual ao MIRR do Excel (exemplo da documentação: 12,61%)", () => {
    expect(mirr([-120000, 39000, 30000, 21000, 37000, 46000], 0.1, 0.12)!).toBeCloseTo(0.126094, 5);
  });
  for (const [arq, fx] of Object.entries(fixtures))
    it(`DRE fecha com o lucro do fluxo — ${arq}`, () => {
      const r = calcularViabilidade(fx.inputs as ViabilidadeInput);
      expect(Math.abs(dre(r).lucroLiquido - r.resultado.lucro)).toBeLessThan(0.01);
      const ind = indicadores(r);
      expect(ind.exposicao.meses).toBeGreaterThan(0);
    });
});
