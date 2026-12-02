import type { ResultadoViabilidade } from "./viabilidade";

export type Resumo = { lucro: number; margem: number; vpl: number; tirAnual: number | null; exposicao: number; paybackMes: number | null; vgvVenda: number; custoTotal: number };

/** Indicadores que ficam gravados com cada versão (para listas e comparação). */
export const resumir = (r: ResultadoViabilidade): Resumo => ({
  lucro: r.resultado.lucro, margem: r.resultado.margem, vpl: r.resultado.vpl, tirAnual: r.resultado.tirAnual,
  exposicao: r.resultado.exposicao, paybackMes: r.resultado.paybackMes, vgvVenda: r.resultado.vgvVenda, custoTotal: r.resultado.custoTotal,
});
