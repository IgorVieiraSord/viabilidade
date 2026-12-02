// Definição dos campos do formulário de viabilidade, por seção (espelha as abas da planilha).

export type TipoCampo = "num" | "pct" | "brl" | "meses" | "sel" | "bool" | "data";
export interface Campo {
  p: string; // caminho no objeto de entradas, ex.: "terreno.iptuMensal"
  l: string; // rótulo
  t: TipoCampo;
  u?: string; // unidade exibida
  h?: string; // dica
  o?: string[]; // opções (sel)
}
export interface Secao { id: string; titulo: string; grupos: { titulo: string; campos: Campo[] }[] }

const marcos = ["Assinatura (data-base)", "Projeto na prefeitura", "Alvará", "RI", "Lançamento", "Assinatura PJ", "Início de obras", "Entrega"];
const correcao = ["Sem correção", "Correção padrão", "Personalizada"];

export const SECOES: Secao[] = [
  { id: "terreno", titulo: "Terreno", grupos: [
    { titulo: "Identificação", campos: [
      { p: "dataBase", l: "Data-base (assinatura)", t: "data" },
    ] },
    { titulo: "Aquisição", campos: [
      { p: "terreno.valorReferencia", l: "Valor de referência do terreno", t: "brl" },
      { p: "terreno.pagaDinheiro", l: "Pagar parte em dinheiro", t: "bool" },
      { p: "terreno.permutaFisica", l: "Permuta física", t: "bool", h: "Unidades marcadas como permuta na aba Produto" },
      { p: "terreno.permutaFinanceira", l: "Permuta financeira", t: "bool" },
      { p: "terreno.permutaFinanceiraPctVgv", l: "Permuta financeira", t: "pct", u: "% VGV bruto" },
    ] },
    { titulo: "Comissão de compra", campos: [
      { p: "terreno.comissaoPct", l: "Comissão de compra", t: "pct", u: "% valor" },
      { p: "terreno.comissaoForma", l: "Como pagar", t: "sel", o: ["Dinheiro", "Unidades"] },
      { p: "terreno.comissaoParcelas", l: "Nº de parcelas", t: "num" },
      { p: "terreno.comissaoPrimeiraData", l: "1ª parcela", t: "data" },
    ] },
    { titulo: "Impostos e despesas", campos: [
      { p: "terreno.iptuMensal", l: "IPTU mensal", t: "brl" },
      { p: "terreno.itbiPct", l: "ITBI e registro", t: "pct", u: "% valor" },
    ] },
  ] },
  { id: "comercial", titulo: "Comercial", grupos: [
    { titulo: "Preço", campos: [
      { p: "comercial.precoRefM2", l: "Preço de lançamento", t: "brl", u: "R$/m²" },
      { p: "comercial.correcaoVgv", l: "Correção INCC do preço", t: "sel", o: correcao },
      { p: "comercial.marcoCorrecaoVgv", l: "Corrige a partir de", t: "sel", o: marcos },
    ] },
    { titulo: "Curva de vendas", campos: [
      { p: "comercial.pctAteInicioObra", l: "Vendido até o início das obras", t: "pct" },
      { p: "comercial.pctDuranteObra", l: "Vendido durante as obras", t: "pct" },
      { p: "comercial.pctPosEntrega", l: "Vendido após a entrega", t: "pct" },
      { p: "comercial.mesesVendaPosEntrega", l: "Meses para vender após a entrega", t: "meses" },
    ] },
    { titulo: "Fluxo do cliente", campos: [
      { p: "comercial.ato", l: "Ato / sinal", t: "pct", u: "% preço" },
      { p: "comercial.mensais", l: "Mensais", t: "pct", u: "% preço" },
      { p: "comercial.anuais", l: "Anuais / intermediárias", t: "pct", u: "% preço" },
      { p: "comercial.nAnuais", l: "Nº de anuais", t: "num" },
      { p: "comercial.repasseMesesAposHabitese", l: "Repasse após o habite-se", t: "meses" },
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
  { id: "incorporacao", titulo: "Incorporação e financeiro", grupos: [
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
    { titulo: "Financiamento de obra", campos: [
      { p: "incorporacao.funding", l: "Tipo de funding", t: "sel", o: ["Plano Empresário", "Sem financiamento", "MCMV / FGTS", "Apoio à Produção"] },
      { p: "incorporacao.modalidade", l: "Modalidade de liberação", t: "sel", o: ["Sem reembolso", "Com reembolso"] },
      { p: "incorporacao.pctFinanciado", l: "Custo de obra financiado", t: "pct" },
      { p: "incorporacao.pctRecursoProprio", l: "Obra com recurso próprio", t: "pct", h: "O banco só libera após este % da obra" },
      { p: "incorporacao.indexador", l: "Indexador", t: "sel", o: ["CDI", "TR", "IPCA", "IGP-M", "Pré-Fixado"] },
      { p: "incorporacao.spread", l: "Spread", t: "pct", u: "% a.a." },
      { p: "incorporacao.correcaoPosHabitese", l: "Correção dos recebíveis pós-habite-se", t: "pct", u: "% a.m." },
    ] },
    { titulo: "Retorno", campos: [{ p: "incorporacao.tmaAnual", l: "Taxa mínima de atratividade", t: "pct", u: "% a.a." }] },
  ] },
  { id: "construcao", titulo: "Construção", grupos: [
    { titulo: "Custo", campos: [
      { p: "construcao.tipo", l: "Obra", t: "sel", o: ["Própria", "Terceirizada"] },
      { p: "construcao.custoM2", l: "Custo de construção", t: "brl", u: "R$/m² constr." },
      { p: "construcao.fatorArea", l: "Área construída ÷ privativa", t: "num", u: "×" },
      { p: "construcao.prazo", l: "Prazo de obra", t: "meses", h: "Curva automática de 18 a 36 meses" },
    ] },
    { titulo: "Encargos", campos: [
      { p: "construcao.taxaAdm", l: "Taxa de administração (terceirizada)", t: "pct", u: "% obra" },
      { p: "construcao.contingencia", l: "Contingência", t: "pct", u: "% obra" },
      { p: "construcao.retencao", l: "Retenção pós-obra", t: "pct", u: "% obra" },
      { p: "construcao.liberacaoRetencaoMeses", l: "Liberação da retenção após a entrega", t: "meses" },
    ] },
    { titulo: "Correção INCC", campos: [
      { p: "construcao.correcaoObra", l: "Correção do custo de obra", t: "sel", o: correcao },
      { p: "construcao.marcoCorrecaoObra", l: "Corrige a partir de", t: "sel", o: marcos },
      { p: "indices.inccAtivo", l: "INCC ativo", t: "bool" },
    ] },
  ] },
  { id: "indices", titulo: "Índices", grupos: [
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
