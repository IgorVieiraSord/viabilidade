// Completa e migra entradas salvas em versões anteriores do sistema, para que o motor
// sempre receba a estrutura atual.
import { LINHAS_CUSTO, type ConfigLinha, type Curva, type LinhaCusto, type ViabilidadeInput } from "./types";

/** Distribuição padrão de cada linha de custo (a mesma das planilhas). */
export const CURVA_PADRAO: Record<LinhaCusto, Curva> = {
  terreno: "Tabela Terreno", permutaFinanceira: "Curva de recebíveis", comissaoCompra: "Tabela Comissão compra", outorga: "Tabela Outorga",
  projetos: "Curva de obra", obra: "Curva de obra", retencao: "Na liberação retenção", admObra: "Curva de obra", contingencia: "Curva de obra",
  comissaoImob: "Curva de vendas", premiacao: "Curva de vendas", mktInstitucional: "Curva de vendas", mktProduto: "Curva de vendas",
  maquete: "No lançamento", stand: "No lançamento", manutStand: "Curva de vendas",
  taxaIncorporacao: "Linear assinatura→entrega", adm: "Linear assinatura→entrega", incorporacao: "Linear assinatura→entrega",
  impostos: "Curva de recebíveis",
};

/** Linhas da aba "1.5 Custos Gerais" (v3.5.1) → linha do sistema. */
export const LINHA_POR_ROW_V35: Record<number, LinhaCusto> = {
  23: "terreno", 24: "permutaFinanceira", 25: "comissaoCompra", 28: "outorga", 32: "projetos", 66: "obra", 67: "retencao", 68: "admObra",
  69: "contingencia", 73: "comissaoImob", 74: "premiacao", 75: "mktInstitucional", 76: "mktProduto", 89: "maquete", 90: "stand",
  98: "manutStand", 110: "taxaIncorporacao", 122: "adm", 134: "incorporacao", 148: "impostos",
};

type Antigo = { custos?: { detalhado?: Record<string, boolean>; incide?: Record<string, boolean>; linhas?: Record<string, ConfigLinha>; itens?: { row?: number; linha?: string }[] } };

export function normalizarEntradas(e: ViabilidadeInput): ViabilidadeInput {
  const i = structuredClone(e) as ViabilidadeInput & Antigo;
  i.comercial.tipologias = i.comercial.tipologias.map((t) => ({ ...t, avaliacao: t.avaliacao ?? 0 }));
  i.comercial.gradeVendas ??= [];
  i.comercial.datasVendaCustom ??= {};
  i.comercial.pctRecebidoObra ??= 0.35;
  i.comercial.pctRecebidoRepasse ??= 0.65;
  i.terreno.itbiValor ??= null;
  i.terreno.marcoCorrecaoDinheiro ??= null;
  i.terreno.marcoCorrecaoComissao ??= null;
  const f = i.incorporacao as Omit<ViabilidadeInput["incorporacao"], "funding"> & { funding: string };
  if (f.funding === "Sem financiamento" || !f.funding) f.funding = "Nenhum";
  f.antecipacao ??= false;
  f.modalidade ||= "Sem reembolso";
  f.indexador ||= "CDI";
  f.spread ??= 0;
  f.pctFinanciado ??= 0;
  f.pctRecursoProprio ??= 0;
  i.comercial.modoVendas ||= "Curva";
  i.construcao.tipo ||= "Própria";
  i.comercial.correcaoVgv ||= "Sem correção";
  i.construcao.correcaoObra ||= "Sem correção";
  i.terreno.correcaoDinheiro ||= "Sem correção";
  i.terreno.correcaoComissao ||= "Sem correção";
  i.terreno.comissaoForma ||= "Dinheiro";
  f.pctAntecipada ??= 0;
  f.pctAvaliacaoFinanciada ??= 0;
  i.ajustes ??= [];
  // custos: formato antigo (por número de linha da planilha) → por linha do sistema
  const antigo = i.custos ?? {};
  const linhas = {} as Record<LinhaCusto, ConfigLinha>;
  for (const k of LINHAS_CUSTO) {
    const row = Object.entries(LINHA_POR_ROW_V35).find(([, v]) => v === k)?.[0];
    const atual = antigo.linhas?.[k];
    linhas[k] = {
      curva: atual?.curva ?? CURVA_PADRAO[k],
      incide: atual?.incide ?? (row ? antigo.incide?.[row] !== false : true),
      detalhado: atual?.detalhado ?? (row ? antigo.detalhado?.[row] === true : false),
    };
  }
  i.custos = { linhas, itens: (antigo.itens ?? []).filter((it) => it.linha) as ViabilidadeInput["custos"]["itens"] };
  return i;
}
