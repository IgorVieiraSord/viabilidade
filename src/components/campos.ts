// Definição dos campos do formulário de viabilidade, por seção (espelha as abas da planilha).
import type { ViabilidadeInput } from "@/engine/types";

export type TipoCampo = "num" | "pct" | "brl" | "meses" | "sel" | "bool" | "data";
export interface Campo {
  p: string; // caminho no objeto de entradas, ex.: "terreno.iptuMensal"
  l: string; // rótulo
  t: TipoCampo;
  u?: string; // unidade exibida
  h?: string; // dica
  o?: string[]; // opções (sel)
  se?: (e: ViabilidadeInput) => boolean; // só aparece quando verdadeiro
}
export interface Grupo { titulo: string; nota?: string; campos: Campo[]; se?: (e: ViabilidadeInput) => boolean }
export interface Secao { id: string; titulo: string; descricao: string; grupos: Grupo[] }

export const MARCOS = ["Assinatura (data-base)", "Projeto na prefeitura", "Alvará", "RI", "Lançamento", "Assinatura PJ", "Início de obras", "Entrega"];
export const CURVAS = ["Curva de vendas", "Curva de recebíveis", "Curva de obra", "Linear lançamento→entrega", "Linear assinatura→entrega",
  "No lançamento", "No RI", "Na entrega", "Na assinatura (mês 0)", "Na liberação retenção", "Tabela Terreno", "Tabela Comissão compra", "Tabela Outorga"];
const correcao = ["Sem correção", "Correção padrão", "Personalizada"];
const assoc = (e: ViabilidadeInput) => e.incorporacao.funding === "MCMV / FGTS" || e.incorporacao.funding === "Apoio à Produção";
const plano = (e: ViabilidadeInput) => e.incorporacao.funding === "Plano Empresário";
const comFin = (e: ViabilidadeInput) => e.incorporacao.funding !== "Nenhum";

export const SECOES: Secao[] = [
  { id: "terreno", titulo: "Terreno", descricao: "Aquisição, permutas, comissão de compra e despesas do terreno.", grupos: [
    { titulo: "Aquisição", campos: [
      { p: "dataBase", l: "Data-base (assinatura)", t: "data", h: "Mês 0 do projeto" },
      { p: "terreno.valorReferencia", l: "Valor de referência do terreno", t: "brl" },
      { p: "terreno.pagaDinheiro", l: "Pagar parte em dinheiro", t: "bool", h: "Parcelas na tabela abaixo" },
      { p: "terreno.permutaFisica", l: "Permuta física", t: "bool", h: "Unidades marcadas como permuta em Produto" },
      { p: "terreno.permutaFinanceira", l: "Permuta financeira", t: "bool" },
      { p: "terreno.permutaFinanceiraPctVgv", l: "Permuta financeira", t: "pct", u: "% VGV bruto", se: (e) => e.terreno.permutaFinanceira },
    ] },
    { titulo: "Correção INCC do pagamento em dinheiro", se: (e) => e.terreno.pagaDinheiro, campos: [
      { p: "terreno.correcaoDinheiro", l: "Correção", t: "sel", o: correcao },
      { p: "terreno.marcoCorrecaoDinheiro", l: "Corrige a partir de", t: "sel", o: MARCOS, se: (e) => e.terreno.correcaoDinheiro === "Personalizada" },
    ] },
    { titulo: "Comissão de compra", campos: [
      { p: "terreno.comissaoPct", l: "Comissão de compra", t: "pct", u: "% valor" },
      { p: "terreno.comissaoForma", l: "Como pagar", t: "sel", o: ["Dinheiro", "Unidades"], h: "Em unidades: informe a quantidade em Produto" },
      { p: "terreno.comissaoParcelas", l: "Nº de parcelas", t: "num", se: (e) => e.terreno.comissaoForma === "Dinheiro" },
      { p: "terreno.comissaoPrimeiraData", l: "1ª parcela", t: "data", se: (e) => e.terreno.comissaoForma === "Dinheiro" },
      { p: "terreno.correcaoComissao", l: "Correção INCC", t: "sel", o: correcao, se: (e) => e.terreno.comissaoForma === "Dinheiro" },
      { p: "terreno.marcoCorrecaoComissao", l: "Corrige a partir de", t: "sel", o: MARCOS, se: (e) => e.terreno.comissaoForma === "Dinheiro" && e.terreno.correcaoComissao === "Personalizada" },
    ] },
    { titulo: "IPTU e ITBI", campos: [
      { p: "terreno.iptuMensal", l: "IPTU mensal", t: "brl", h: "Pago do mês 1 até 2 meses após a entrega" },
    ] },
  ] },
  { id: "comercial", titulo: "Comercial", descricao: "Preço, condição de pagamento do cliente e custos de venda.", grupos: [
    { titulo: "Preço", campos: [
      { p: "comercial.precoRefM2", l: "Preço de lançamento de referência", t: "brl", u: "R$/m²", h: "Usado no fluxo de cada unidade" },
      { p: "comercial.correcaoVgv", l: "Correção INCC do preço", t: "sel", o: correcao },
      { p: "comercial.marcoCorrecaoVgv", l: "Corrige a partir de", t: "sel", o: MARCOS, se: (e) => e.comercial.correcaoVgv === "Personalizada" },
    ] },
    { titulo: "Fluxo do cliente", nota: "O que sobra de ato + mensais + anuais é pago nas chaves (repasse).", campos: [
      { p: "comercial.ato", l: "Ato / sinal", t: "pct", u: "% preço" },
      { p: "comercial.mensais", l: "Mensais", t: "pct", u: "% preço", se: (e) => !assoc(e) },
      { p: "comercial.anuais", l: "Anuais / intermediárias", t: "pct", u: "% preço", se: (e) => !assoc(e) },
      { p: "comercial.nAnuais", l: "Nº de anuais", t: "num", se: (e) => !assoc(e) },
      { p: "comercial.repasseMesesAposHabitese", l: "Repasse após o habite-se", t: "meses" },
      { p: "comercial.pctRecebidoObra", l: "Recebido durante a obra (referência)", t: "pct", h: "Base do ajuste por unidade" },
      { p: "comercial.pctRecebidoRepasse", l: "Recebido no repasse (referência)", t: "pct" },
    ] },
    { titulo: "Custos de venda", campos: [
      { p: "comercial.comissaoImob", l: "Comissão de imobiliárias", t: "pct", u: "% VGV" },
      { p: "comercial.premiacao", l: "Premiação de vendas", t: "pct", u: "% VGV" },
      { p: "comercial.mktInstitucional", l: "Marketing institucional", t: "pct", u: "% VGV" },
      { p: "comercial.mktProduto", l: "Marketing produto / trade", t: "pct", u: "% VGV" },
      { p: "comercial.maquete", l: "Maquete", t: "pct", u: "% VGV" },
      { p: "comercial.stand", l: "Stand / decorado", t: "pct", u: "% VGV" },
      { p: "comercial.manutStand", l: "Manutenção do stand", t: "pct", u: "% VGV" },
    ] },
  ] },
  { id: "vendas", titulo: "Vendas", descricao: "Ritmo de vendas: curva por fases ou grade mês a mês.", grupos: [
    { titulo: "Modo", campos: [{ p: "comercial.modoVendas", l: "Como projetar as vendas", t: "sel", o: ["Curva", "Velocidade"], h: "Velocidade usa a grade abaixo" }] },
    { titulo: "Curva por fases", se: (e) => e.comercial.modoVendas === "Curva", campos: [
      { p: "comercial.pctAteInicioObra", l: "Vendido até o início das obras", t: "pct" },
      { p: "comercial.pctDuranteObra", l: "Vendido durante as obras", t: "pct" },
      { p: "comercial.pctPosEntrega", l: "Vendido após a entrega", t: "pct" },
      { p: "comercial.mesesVendaPosEntrega", l: "Meses para vender após a entrega", t: "meses" },
    ] },
  ] },
  { id: "incorporacao", titulo: "Incorporação", descricao: "Cronograma de aprovações, custos de incorporação e retorno exigido.", grupos: [
    { titulo: "Cronograma (meses entre marcos)", campos: [
      { p: "incorporacao.marcos.projetoPrefeitura", l: "Assinatura → projeto na prefeitura", t: "meses" },
      { p: "incorporacao.marcos.alvara", l: "→ Alvará", t: "meses" },
      { p: "incorporacao.marcos.ri", l: "→ Registro de incorporação", t: "meses" },
      { p: "incorporacao.marcos.lancamento", l: "→ Lançamento", t: "meses" },
      { p: "incorporacao.marcos.assinaturaPJ", l: "→ Assinatura PJ", t: "meses" },
      { p: "incorporacao.marcos.inicioObras", l: "→ Início de obras", t: "meses" },
    ] },
    { titulo: "Custos de incorporação", campos: [
      { p: "incorporacao.taxaIncorporacao", l: "Taxa de incorporação", t: "pct", u: "% VGV venda" },
      { p: "incorporacao.adm", l: "ADM / overhead", t: "pct", u: "% VGV bruto" },
      { p: "incorporacao.incorporacao", l: "Incorporação", t: "pct", u: "% VGV bruto" },
      { p: "incorporacao.impostos", l: "Impostos (RET)", t: "pct", u: "% receita" },
      { p: "incorporacao.projetos", l: "Projetos e aprovações", t: "pct", u: "% obra" },
    ] },
    { titulo: "Retorno", campos: [{ p: "incorporacao.tmaAnual", l: "Taxa mínima de atratividade (TMA)", t: "pct", u: "% a.a." }] },
  ] },
  { id: "financiamento", titulo: "Financiamento", descricao: "Funding da obra: Plano Empresário, MCMV / FGTS, Apoio à Produção ou outros.", grupos: [
    { titulo: "Funding", campos: [
      { p: "incorporacao.funding", l: "Tipo de funding", t: "sel", o: ["Plano Empresário", "MCMV / FGTS", "Apoio à Produção", "CRI", "Investidores", "Nenhum"] },
      { p: "incorporacao.modalidade", l: "Modalidade de liberação", t: "sel", o: ["Sem reembolso", "Com reembolso"], se: plano,
        h: "Com reembolso: libera o % financiado do acumulado no marco" },
      { p: "incorporacao.pctFinanciado", l: "Custo de obra financiado", t: "pct", se: (e) => comFin(e) && !assoc(e) },
      { p: "incorporacao.pctRecursoProprio", l: "Obra com recurso próprio antes da 1ª liberação", t: "pct", se: plano },
      { p: "incorporacao.pctAvaliacaoFinanciada", l: "Avaliação financiada pela Caixa", t: "pct", se: assoc, h: "Informe a avaliação por tipologia em Produto" },
      { p: "incorporacao.antecipacao", l: "Antecipação", t: "bool", se: assoc },
      { p: "incorporacao.pctAntecipada", l: "Obra antecipada", t: "pct", se: (e) => assoc(e) && e.incorporacao.antecipacao },
    ] },
    { titulo: "Custo do dinheiro", se: comFin, campos: [
      { p: "incorporacao.indexador", l: "Indexador", t: "sel", o: ["CDI", "TR", "IPCA", "IGP-M", "Pré-Fixado"] },
      { p: "incorporacao.spread", l: "Spread", t: "pct", u: "% a.a." },
      { p: "incorporacao.correcaoPosHabitese", l: "Correção dos recebíveis pós-habite-se", t: "pct", u: "% a.m." },
    ] },
  ] },
  { id: "construcao", titulo: "Construção", descricao: "Custo e prazo da obra, encargos e curva de desembolso.", grupos: [
    { titulo: "Custo e prazo", campos: [
      { p: "construcao.tipo", l: "Obra", t: "sel", o: ["Própria", "Terceirizada"] },
      { p: "construcao.custoM2", l: "Custo de construção", t: "brl", u: "R$/m²" },
      { p: "construcao.fatorArea", l: "Área construída ÷ privativa", t: "num", u: "×" },
      { p: "construcao.prazo", l: "Prazo de obra", t: "meses", h: "Curva automática de 18 a 36 meses" },
    ] },
    { titulo: "Encargos", campos: [
      { p: "construcao.taxaAdm", l: "Taxa de administração", t: "pct", u: "% obra", se: (e) => e.construcao.tipo === "Terceirizada" },
      { p: "construcao.corrigirAdm", l: "Corrigir a taxa de ADM pelo INCC", t: "bool", se: (e) => e.construcao.tipo === "Terceirizada" },
      { p: "construcao.marcoCorrecaoAdm", l: "Corrige a ADM a partir de", t: "sel", o: MARCOS, se: (e) => e.construcao.tipo === "Terceirizada" && e.construcao.corrigirAdm },
      { p: "construcao.contingencia", l: "Contingência", t: "pct", u: "% obra" },
      { p: "construcao.retencao", l: "Retenção pós-obra", t: "pct", u: "% obra" },
      { p: "construcao.liberacaoRetencaoMeses", l: "Liberação da retenção após a entrega", t: "meses" },
    ] },
    { titulo: "Correção INCC do custo de obra", campos: [
      { p: "construcao.correcaoObra", l: "Correção", t: "sel", o: correcao },
      { p: "construcao.marcoCorrecaoObra", l: "Corrige a partir de", t: "sel", o: MARCOS, se: (e) => e.construcao.correcaoObra === "Personalizada" },
    ] },
  ] },
  { id: "indices", titulo: "Índices", descricao: "INCC projetado e taxas usadas no financiamento.", grupos: [
    { titulo: "INCC", campos: [{ p: "indices.inccAtivo", l: "Aplicar correção pelo INCC", t: "bool", h: "Desligado: nenhuma correção é aplicada" }] },
    { titulo: "Taxas anuais", campos: [
      { p: "indices.cdi", l: "CDI", t: "pct", u: "% a.a." },
      { p: "indices.tr", l: "TR", t: "pct", u: "% a.a." },
      { p: "indices.ipca", l: "IPCA", t: "pct", u: "% a.a." },
      { p: "indices.igpm", l: "IGP-M", t: "pct", u: "% a.a." },
      { p: "indices.pre", l: "Pré-fixado", t: "pct", u: "% a.a." },
    ] },
  ] },
];

export function ler(obj: unknown, p: string): unknown {
  return p.split(".").reduce<unknown>((o, k) => (o as Record<string, unknown> | undefined)?.[k], obj);
}
export function gravar<T>(obj: T, p: string, v: unknown): T {
  const c = structuredClone(obj) as Record<string, unknown>;
  const ks = p.split(".");
  let o = c;
  ks.slice(0, -1).forEach((k) => (o = o[k] as Record<string, unknown>));
  o[ks[ks.length - 1]] = v;
  return c as T;
}
