// Organização da aba Custos no modelo Hype: grupos → linhas (subgrupos) → itens, com responsável,
// conta gerencial e listas sugeridas de itens (baseadas na CRD e na planilha v3.5.1).
import type { BaseCalculo, CorrecaoItem, ItemCusto, LinhaCusto, ViabilidadeInput } from "./types";
import { normalizarEntradas } from "./normalizar";

export interface MetaLinha { nome: string; responsavel: string; conta: string; base: BaseCalculo | null; correcao: CorrecaoItem; aba: string }
export const META_LINHA: Record<LinhaCusto, MetaLinha> = {
  terreno: { nome: "Terreno em dinheiro", responsavel: "Novos negócios", conta: "2.01.01.01.01 Aquisição de Terreno", base: null, correcao: "nenhuma", aba: "terreno" },
  permutaFinanceira: { nome: "Permuta financeira", responsavel: "Novos negócios", conta: "2.01.01.01.01 Aquisição de Terreno", base: null, correcao: "nenhuma", aba: "terreno" },
  comissaoCompra: { nome: "Comissão de compra do terreno", responsavel: "Novos negócios", conta: "2.01.01.01.03 Comissão Compra de Terreno", base: null, correcao: "nenhuma", aba: "terreno" },
  outorga: { nome: "Outorga onerosa", responsavel: "Legalização", conta: "2.01.01.01.05 Potencial Construtivo", base: null, correcao: "nenhuma", aba: "incorporacao" },
  projetos: { nome: "Projetos e aprovações", responsavel: "Projetos", conta: "2.01.01.02 Custo com Projetos Técnicos", base: "custoObra", correcao: "custoObra", aba: "incorporacao" },
  obra: { nome: "Obra (líq. retenção)", responsavel: "Engenharia", conta: "2.01.04 Custo de Obra", base: null, correcao: "nenhuma", aba: "construcao" },
  contingencia: { nome: "Contingência", responsavel: "Engenharia", conta: "2.03.02.04.02 Contingência em Obra", base: null, correcao: "nenhuma", aba: "construcao" },
  retencao: { nome: "Retenção liberada", responsavel: "Engenharia", conta: "2.01.04 Custo de Obra", base: null, correcao: "nenhuma", aba: "construcao" },
  admObra: { nome: "Adm. de obra (terceirizada)", responsavel: "Engenharia", conta: "2.01.04.04.09 Administração de Obra", base: null, correcao: "nenhuma", aba: "construcao" },
  comissaoImob: { nome: "Comissão de imobiliárias", responsavel: "Comercial", conta: "2.01.03.02.01 Comissão de Vendas", base: "vgvVenda", correcao: "nenhuma", aba: "comercial" },
  premiacao: { nome: "Premiação de vendas", responsavel: "Comercial", conta: "2.01.03.02.02 Premiação de Vendas", base: "vgvVenda", correcao: "nenhuma", aba: "comercial" },
  mktInstitucional: { nome: "Marketing institucional", responsavel: "Marketing", conta: "2.01.03.03.17 Marketing Institucional", base: "vgvVenda", correcao: "nenhuma", aba: "comercial" },
  mktProduto: { nome: "Marketing produto / trade", responsavel: "Marketing", conta: "2.01.03.03 Marketing e Experiência do Cliente", base: "vgvVenda", correcao: "nenhuma", aba: "comercial" },
  maquete: { nome: "Maquete", responsavel: "Marketing", conta: "2.01.03.03 Marketing e Experiência do Cliente", base: "vgvVenda", correcao: "nenhuma", aba: "comercial" },
  stand: { nome: "Stand / decorado", responsavel: "Comercial", conta: "2.04.01.01 Ativos Imobilizados", base: "vgvVenda", correcao: "nenhuma", aba: "comercial" },
  manutStand: { nome: "Manutenção do stand", responsavel: "Comercial", conta: "2.01.03 Despesas Operacionais", base: "vgvVenda", correcao: "nenhuma", aba: "comercial" },
  taxaIncorporacao: { nome: "Taxa de incorporação (estrutura)", responsavel: "Administrativo", conta: "2.01.02 Pessoal", base: "vgvVenda", correcao: "nenhuma", aba: "incorporacao" },
  adm: { nome: "ADM / overhead", responsavel: "Financeiro", conta: "2.01.03 Despesas Operacionais", base: "vgvBruto", correcao: "nenhuma", aba: "incorporacao" },
  incorporacao: { nome: "Incorporação (cartórios e registros)", responsavel: "Jurídico imobiliário", conta: "2.01.03.07.01 Cartórios e Demais Órgãos", base: "vgvBruto", correcao: "nenhuma", aba: "incorporacao" },
  impostos: { nome: "Impostos (RET)", responsavel: "Contabilidade", conta: "2.02.01.01.05 RET sobre Faturamento", base: "recebimentos", correcao: "nenhuma", aba: "incorporacao" },
};

export const GRUPOS_CUSTO: { id: string; nome: string; cor: string; linhas: LinhaCusto[] }[] = [
  { id: "terreno", nome: "Terreno e aquisição", cor: "c1", linhas: ["terreno", "permutaFinanceira", "comissaoCompra", "outorga"] },
  { id: "projetos", nome: "Projetos e legalização", cor: "c3", linhas: ["projetos"] },
  { id: "obra", nome: "Obra", cor: "c2", linhas: ["obra", "contingencia", "retencao", "admObra"] },
  { id: "comercial", nome: "Comercial", cor: "c4", linhas: ["comissaoImob", "premiacao", "mktInstitucional", "mktProduto", "maquete", "stand", "manutStand"] },
  { id: "adm", nome: "Administrativo e tributos", cor: "c5", linhas: ["taxaIncorporacao", "adm", "incorporacao", "impostos"] },
];

export const RESPONSAVEIS = ["Novos negócios", "Jurídico imobiliário", "Projetos", "Legalização", "Engenharia", "Comercial", "Marketing", "Administrativo", "Financeiro", "Contabilidade"];
export const UNIDADES = ["vb", "un", "m²", "mês", "%"];

type Sug = [nome: string, peso: number, responsavel?: string];
/** Itens sugeridos por linha e o peso de cada um na divisão do valor atual da linha. */
export const SUGESTOES: Partial<Record<LinhaCusto, Sug[]>> = {
  projetos: [["Topografia", 1, "Legalização"], ["Sondagem", 1.5], ["Estudo de massa", 1], ["Arquitetura", 20], ["Estrutura", 9], ["Fundação e contenções", 4],
    ["Instalações elétricas", 3], ["Instalações hidrossanitárias", 3], ["Prevenção e combate a incêndio (PPCI)", 2.5], ["Impermeabilização", 2], ["Esquadrias e fachada", 2],
    ["Paisagismo", 2.5], ["Interiores das áreas comuns", 3], ["Luminotécnica", 1.5], ["Coordenação de projetos (BIM)", 8], ["Norma de desempenho", 1.5],
    ["Orçamento e planejamento de obra", 3, "Engenharia"], ["Taxas de aprovação na prefeitura", 8, "Legalização"], ["Alvará de construção", 3, "Legalização"],
    ["Corpo de Bombeiros", 1.5, "Legalização"], ["Concessionárias (água e energia)", 10, "Legalização"], ["Licenças e estudos ambientais", 6, "Legalização"], ["Plotagens e cópias", 1]],
  mktProduto: [["Conceito e identidade visual", 10], ["Renders, filme e perspectivas", 15], ["Evento de lançamento", 15], ["Mídia online / digital", 30],
    ["Mídia offline e impressa", 15], ["Eventos para imobiliárias", 5], ["Agência / serviços de marketing", 10]],
  stand: [["Construção do stand", 60], ["Decoração e mobiliário do decorado", 40]],
  manutStand: [["Aluguel do terreno / imóvel do stand", 40], ["Energia, água e internet", 20], ["Limpeza e segurança", 40]],
  taxaIncorporacao: [["Diretoria (pró-labore)", 30], ["Financeiro", 20, "Financeiro"], ["Controladoria e contabilidade", 15, "Contabilidade"], ["Jurídico", 15, "Jurídico imobiliário"], ["Pessoas (RH)", 10], ["Tecnologia e sistemas", 10]],
  adm: [["Contabilidade da SPE", 20, "Contabilidade"], ["Tarifas bancárias", 10], ["Gestão de recebíveis", 15], ["Tarifas do funding (análise, laudo, medição)", 15],
    ["Seguro risco de engenharia", 20, "Engenharia"], ["Seguro garantia de término de obra", 20]],
  incorporacao: [["Abertura da SPE", 10], ["Registro de incorporação (RI)", 30], ["Patrimônio de afetação", 10], ["Averbação do habite-se / CVCO", 20], ["Instituição e especificação de condomínio", 30]],
};

/** Percentual atual da linha (o que a estimativa usa), para dividir entre os itens sugeridos. */
export function pctLinha(e: ViabilidadeInput, k: LinhaCusto): number {
  const C = e.comercial, F = e.incorporacao;
  const m: Partial<Record<LinhaCusto, number>> = {
    projetos: F.projetos, comissaoImob: C.comissaoImob, premiacao: C.premiacao, mktInstitucional: C.mktInstitucional, mktProduto: C.mktProduto,
    maquete: C.maquete, stand: C.stand, manutStand: C.manutStand, taxaIncorporacao: F.taxaIncorporacao, adm: F.adm, incorporacao: F.incorporacao, impostos: F.impostos,
  };
  return m[k] ?? 0;
}

const novoId = () => `i${Math.random().toString(36).slice(2, 9)}`;

/** Substitui o percentual da linha pela lista sugerida, dividindo o mesmo valor (o total não muda). */
export function detalharComSugestao(entrada: ViabilidadeInput, k: LinhaCusto): ViabilidadeInput {
  const e = normalizarEntradas(entrada);
  const sug = SUGESTOES[k], meta = META_LINHA[k], pct = pctLinha(e, k);
  if (!sug || !meta.base) return e;
  const soma = sug.reduce((a, s) => a + s[1], 0);
  const curva = e.custos.linhas[k].curva;
  const novos: ItemCusto[] = sug.map(([nome, peso, resp]) => ({
    linha: k, id: novoId(), cod: "", nome, valor: 0, forma: "pct", pct: (pct * peso) / soma, base: meta.base!, unidade: "%",
    marco: "Assinatura (data-base)", mesesAposMarco: 0, parcelas: 1, curva, incide: true, correcao: meta.correcao,
    responsavel: resp ?? meta.responsavel, conta: meta.conta,
  }));
  e.custos.itens = [...e.custos.itens, ...novos];
  e.custos.linhas[k] = { ...e.custos.linhas[k], incide: false, detalhado: false };
  return e;
}

export function novoItem(k: LinhaCusto | "naoPrevistos"): ItemCusto {
  const meta = k === "naoPrevistos" ? null : META_LINHA[k];
  return { linha: k, id: novoId(), cod: "", nome: "Novo item", valor: 0, forma: "fixo", unidade: "vb", qtd: 1, unitario: 0,
    marco: "Assinatura (data-base)", mesesAposMarco: 0, parcelas: 1, curva: null, incide: true, correcao: "nenhuma",
    responsavel: meta?.responsavel ?? "Administrativo", conta: meta?.conta ?? "" };
}
