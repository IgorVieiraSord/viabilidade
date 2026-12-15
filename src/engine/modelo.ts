import fixture from "../../tests/fixtures/excel-v3.5.1.json";
import type { ViabilidadeInput } from "./types";
import { normalizarEntradas } from "./normalizar";
import { calcularMarcos } from "./viabilidade";

/** Modelo inicial de um empreendimento novo: o exemplo da planilha v3.5.1. */
export const modeloInicial = (): ViabilidadeInput => {
  const i = normalizarEntradas(structuredClone(fixture.inputs) as unknown as ViabilidadeInput);
  i.terreno.itbiValor = null; // segue o % do valor do terreno
  return i;
};

/** Validações que a planilha não fazia. */
export function validar(e: ViabilidadeInput): string[] {
  const i = normalizarEntradas(e);
  const out: string[] = [];
  const c = i.comercial, f = i.incorporacao;
  const assoc = f.funding === "MCMV / FGTS" || f.funding === "Apoio à Produção";
  const unidades = c.tipologias.reduce((a, t) => a + t.pavimentos * t.unPorPav - (i.terreno.permutaFisica && t.permuta ? t.qtdPermuta : 0) - (i.terreno.comissaoForma === "Unidades" ? t.qtdComissao : 0), 0);
  if (c.modoVendas === "Curva" && Math.abs(c.pctAteInicioObra + c.pctDuranteObra + c.pctPosEntrega - 1) > 1e-6)
    out.push("A curva de vendas (até o início, durante e após a obra) precisa somar 100%.");
  if (c.modoVendas === "Velocidade") {
    const total = c.gradeVendas.reduce((a, b) => a + (b || 0), 0);
    if (Math.abs(total - unidades) > 1e-9) out.push(`A grade de vendas soma ${total} unidades, mas há ${unidades} à venda.`);
  }
  if (!assoc && c.ato + c.mensais + c.anuais > 1 + 1e-9) out.push("Ato + mensais + anuais passam de 100% do preço.");
  if (i.terreno.comissaoForma === "Dinheiro" && i.terreno.comissaoPct > 0 && !i.terreno.comissaoParcelas)
    out.push("Informe o nº de parcelas da comissão de compra do terreno, senão ela fica fora do fluxo.");
  if (i.terreno.pagaDinheiro && !i.terreno.parcelasDinheiro.length) out.push("Você marcou pagamento do terreno em dinheiro, mas não lançou parcelas.");
  const custom = i.construcao.curvaPersonalizada.some((x) => x !== null && x !== undefined);
  if (!custom && (i.construcao.prazo < 18 || i.construcao.prazo > 36)) out.push("A curva automática de obra só vale para prazos de 18 a 36 meses. Use uma curva personalizada em Construção.");
  if (custom) {
    const s = i.construcao.curvaPersonalizada.reduce<number>((a, b) => a + (b ?? 0), 0);
    if (Math.abs(s - 1) > 1e-4) out.push(`A curva de obra personalizada soma ${(s * 100).toFixed(2).replace(".", ",")}%, e deveria somar 100%.`);
  }
  if (c.modoVendas === "Curva" && c.pctPosEntrega > 0 && !c.mesesVendaPosEntrega) out.push("Informe em quantos meses vende o estoque após a entrega.");
  if (assoc && c.tipologias.some((t) => !t.avaliacao)) out.push("No MCMV / Apoio à Produção, informe a avaliação da Caixa de cada tipologia em Produto.");
  try {
    const m = calcularMarcos(i);
    if (m["Lançamento"] < m.RI) out.push("O lançamento está antes do Registro de Incorporação (RI). Pela Lei 4.591/64, só se pode vender depois do RI.");
    if (m["Início de obras"] < m["Lançamento"]) out.push("O início de obras está antes do lançamento. Confira o cronograma em Incorporação.");
  } catch (x) { out.push((x as Error).message); }
  if (assoc && !f.pctAvaliacaoFinanciada) out.push("Informe o % da avaliação financiado pela Caixa em Financiamento.");
  return out;
}
