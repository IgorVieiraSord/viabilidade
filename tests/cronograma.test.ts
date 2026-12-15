import { describe, expect, it } from "vitest";
import { calcularViabilidade, calcularMarcos } from "../src/engine/viabilidade";
import { cronogramaPadrao, descendentes, resolverCronograma } from "../src/engine/cronograma";
import type { ViabilidadeInput } from "../src/engine/types";

const fixtures = import.meta.glob<{ inputs: unknown }>("./fixtures/*.json", { eager: true, import: "default" });
const base = Object.values(fixtures)[0].inputs as ViabilidadeInput;

describe("cronograma com predecessoras", () => {
  it("o cronograma padrão reproduz os marcos da planilha", () => {
    for (const fx of Object.values(fixtures)) {
      const i = fx.inputs as ViabilidadeInput;
      const com = { ...i, incorporacao: { ...i.incorporacao, cronograma: cronogramaPadrao(i) } };
      expect(calcularMarcos(com)).toEqual(calcularMarcos(i));
      expect(calcularViabilidade(com).resultado.lucro).toBeCloseTo(calcularViabilidade(i).resultado.lucro, 6);
    }
  });
  it("mudar a predecessora do lançamento move as etapas seguintes", () => {
    const c = cronogramaPadrao(base);
    const antes = resolverCronograma(c, base.construcao.prazo);
    const novo = c.map((e) => (e.id === "lancamento" ? { ...e, pred: "alvara", meses: 1 } : e));
    const depois = resolverCronograma(novo, base.construcao.prazo);
    expect(depois.lancamento).toBe(antes.alvara + 1);
    expect(depois.entrega - depois.obras).toBe(base.construcao.prazo);
    expect(depois.obras).toBe(depois.lancamento + (antes.obras - antes.lancamento));
  });
  it("etapa extra e itens de custo ligados a ela", () => {
    const c = [...cronogramaPadrao(base), { id: "x", nome: "Escritura", pred: "entrega", meses: 3 }];
    const i = { ...base, incorporacao: { ...base.incorporacao, cronograma: c } };
    const m = calcularMarcos(i);
    expect(m.Escritura).toBe(m.Entrega + 3);
  });
  it("ciclo é detectado e não pode ser escolhido", () => {
    const c = cronogramaPadrao(base).map((e) => (e.id === "projeto" ? { ...e, pred: "ri" } : e));
    expect(() => resolverCronograma(c, 30)).toThrow(/circular/);
    expect(descendentes(cronogramaPadrao(base), "projeto").has("ri")).toBe(true);
  });
});

describe("validação do cronograma", () => {
  it("avisa quando o lançamento fica antes do RI", async () => {
    const { validar } = await import("../src/engine/modelo");
    const c = cronogramaPadrao(base).map((e) => (e.id === "lancamento" ? { ...e, pred: "alvara", meses: 1 } : e));
    const avisos = validar({ ...base, incorporacao: { ...base.incorporacao, cronograma: c } });
    expect(avisos.some((a) => a.includes("Lei 4.591"))).toBe(true);
    expect(validar(base).some((a) => a.includes("Lei 4.591"))).toBe(false);
  });
});
