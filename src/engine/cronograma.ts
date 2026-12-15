// Cronograma com predecessoras (ideia da CRD): cada etapa acontece N meses depois de outra.
import type { EtapaCronograma, Marco, ViabilidadeInput } from "./types";

/** Etapas que o motor usa. Os nomes não mudam; só a dependência e os meses. */
export const ETAPAS_BASE: { id: string; nome: Marco }[] = [
  { id: "assinatura", nome: "Assinatura (data-base)" }, { id: "projeto", nome: "Projeto na prefeitura" }, { id: "alvara", nome: "Alvará" },
  { id: "ri", nome: "RI" }, { id: "lancamento", nome: "Lançamento" }, { id: "pj", nome: "Assinatura PJ" },
  { id: "obras", nome: "Início de obras" }, { id: "entrega", nome: "Entrega" },
];
export const ID_BASE = new Set(ETAPAS_BASE.map((e) => e.id));

/** Etapas sugeridas (da CRD) para incluir com um clique. */
export const ETAPAS_SUGERIDAS: { nome: string; pred: string; meses: number }[] = [
  { nome: "Análise prévia da Caixa", pred: "ri", meses: 1 }, { nome: "Análise definitiva da Caixa", pred: "lancamento", meses: 3 },
  { nome: "Cumprimento da demanda mínima", pred: "lancamento", meses: 6 }, { nome: "Habite-se / CVCO", pred: "entrega", meses: 0 },
  { nome: "Registro do CVCO", pred: "entrega", meses: 2 }, { nome: "Escritura / entrega de chaves", pred: "entrega", meses: 3 },
];

/** Cronograma equivalente aos "meses entre marcos" (a corrente fixa das planilhas). */
export function cronogramaPadrao(i: ViabilidadeInput): EtapaCronograma[] {
  const m = i.incorporacao.marcos;
  const meses: Record<string, [string | null, number]> = {
    assinatura: [null, 0], projeto: ["assinatura", m.projetoPrefeitura], alvara: ["projeto", m.alvara], ri: ["alvara", m.ri],
    lancamento: ["ri", m.lancamento], pj: ["lancamento", m.assinaturaPJ], obras: ["pj", m.inicioObras], entrega: ["obras", i.construcao.prazo],
  };
  return ETAPAS_BASE.map((e) => ({ id: e.id, nome: e.nome, pred: meses[e.id][0], meses: meses[e.id][1] }));
}

export class CicloCronograma extends Error {}

/** Mês do projeto de cada etapa. A entrega é sempre o início de obras + prazo de obra. */
export function resolverCronograma(etapas: EtapaCronograma[], prazo: number): Record<string, number> {
  const porId = new Map(etapas.map((e) => [e.id, e]));
  const mes: Record<string, number> = {};
  const visitando = new Set<string>();
  const resolver = (id: string): number => {
    if (id in mes) return mes[id];
    const e = porId.get(id);
    if (!e) return 0;
    if (visitando.has(id)) throw new CicloCronograma(`O cronograma tem uma dependência circular envolvendo "${e.nome}".`);
    visitando.add(id);
    const pred = id === "entrega" ? "obras" : id === "assinatura" ? null : e.pred;
    const meses = id === "entrega" ? prazo : id === "assinatura" ? 0 : e.meses || 0;
    mes[id] = (pred && porId.has(pred) ? resolver(pred) : 0) + meses;
    visitando.delete(id);
    return mes[id];
  };
  etapas.forEach((e) => resolver(e.id));
  return mes;
}

/** Etapas que dependem (direta ou indiretamente) de `id` — não podem ser predecessoras dela. */
export function descendentes(etapas: EtapaCronograma[], id: string): Set<string> {
  const out = new Set<string>([id]);
  let mudou = true;
  while (mudou) {
    mudou = false;
    for (const e of etapas) {
      const pred = e.id === "entrega" ? "obras" : e.pred;
      if (pred && out.has(pred) && !out.has(e.id)) { out.add(e.id); mudou = true; }
    }
  }
  return out;
}
