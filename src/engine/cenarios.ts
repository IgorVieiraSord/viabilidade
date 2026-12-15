// Cenários (otimista / provável / pessimista) e rateio do fluxo entre sócios — ideias da TIV 4.0.
import { calcularViabilidade, type ResultadoViabilidade } from "./viabilidade";
import { irr, npv } from "./financas";
import { GRUPOS_RATEIO, type Cenario, type GrupoRateio, type Socios, type ViabilidadeInput } from "./types";

export const CENARIOS_PADRAO: Cenario[] = [
  { nome: "Otimista", preco: 0.05, custoObra: 0, velocidade: 1.3, atraso: 0 },
  { nome: "Pessimista", preco: -0.05, custoObra: 0.05, velocidade: 0.7, atraso: 3 },
];

/** Aplica as variações de um cenário sobre as premissas base. */
export function aplicarCenario(base: ViabilidadeInput, c: Cenario): ViabilidadeInput {
  const e = structuredClone(base);
  const p = 1 + (c.preco || 0);
  e.comercial.tipologias = e.comercial.tipologias.map((t) => ({ ...t, precoM2: t.precoM2 * p }));
  e.comercial.precoRefM2 *= p;
  e.construcao.custoM2 *= 1 + (c.custoObra || 0);
  e.comercial.fatorVelocidade = (e.comercial.fatorVelocidade || 1) * (c.velocidade || 1);
  const atraso = Math.max(0, Math.round(c.atraso || 0));
  e.incorporacao.marcos.lancamento += atraso;
  const lanc = e.incorporacao.cronograma?.find((x) => x.id === "lancamento");
  if (lanc) lanc.meses += atraso;
  return e;
}

export function compararCenarios(base: ViabilidadeInput): { cenario: Cenario; r: ResultadoViabilidade | null; erro?: string }[] {
  const lista: Cenario[] = [{ nome: "Provável (premissas)", preco: 0, custoObra: 0, velocidade: 1, atraso: 0 }, ...(base.cenarios ?? CENARIOS_PADRAO)];
  return lista.map((c) => {
    try { return { cenario: c, r: calcularViabilidade(aplicarCenario(base, c)) }; }
    catch (x) { return { cenario: c, r: null, erro: (x as Error).message }; }
  });
}

export const NOMES_GRUPOS: Record<GrupoRateio, string> = {
  receita: "Receita de vendas", financiamento: "Financiamento (saques, juros e amortização)", terreno: "Terreno e aquisição", obra: "Obra",
  projetos: "Projetos", comercial: "Comercial", incorporacao: "Incorporação e ADM", impostos: "Impostos",
};

export const sociosPadrao = (): Socios => ({ nomes: ["Minha empresa"], rateio: Object.fromEntries(GRUPOS_RATEIO.map((g) => [g, [1]])) as Socios["rateio"] });

/** Fluxo, lucro, aporte e retorno de cada participante, a partir do rateio por grupo. */
export function calcularSocios(r: ResultadoViabilidade, s: Socios) {
  const tma = r.resultado.tmaMensal;
  return s.nomes.map((nome, k) => {
    const fluxo = r.fluxo.meses.map((m) => GRUPOS_RATEIO.reduce((a, g) => a + r.grupos[g][m] * (s.rateio[g]?.[k] ?? 0), 0));
    let acc = 0; const acumulado = fluxo.map((x) => (acc += x));
    const lucro = acc, aporte = -Math.min(0, ...acumulado);
    const tir = irr(fluxo);
    // payback: primeiro mês a partir do qual o caixa acumulado não volta mais a ficar negativo
    let ultimoNeg = -1; acumulado.forEach((x, m) => { if (x < -0.5) ultimoNeg = m; });
    const payback = aporte > 0 && lucro >= 0 && ultimoNeg < acumulado.length - 1 ? ultimoNeg + 1 : null;
    return {
      nome, fluxo, acumulado, lucro, aporte, vpl: npv(tma, fluxo), tirAnual: tir === null ? null : (1 + tir) ** 12 - 1,
      payback: payback !== null && payback >= 0 ? payback : null, participacaoLucro: r.resultado.lucro ? lucro / r.resultado.lucro : 0,
    };
  });
}

/** Grupos cujo rateio não soma 100%. */
export function rateioInvalido(s: Socios): GrupoRateio[] {
  return GRUPOS_RATEIO.filter((g) => Math.abs((s.rateio[g] ?? []).reduce((a, b) => a + (b || 0), 0) - 1) > 1e-6);
}
