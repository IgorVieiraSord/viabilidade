import fixture from "../../tests/fixtures/excel-v3.5.1.json";
import type { ViabilidadeInput } from "./types";

/** Modelo inicial de um empreendimento novo: o exemplo da planilha v3.5.1, sem alterações. */
export const modeloInicial = (): ViabilidadeInput => {
  const i = structuredClone(fixture.inputs) as unknown as ViabilidadeInput;
  return i;
};

/** Validações que a planilha não fazia. */
export function validar(i: ViabilidadeInput): string[] {
  const e: string[] = [];
  const c = i.comercial;
  if (Math.abs(c.pctAteInicioObra + c.pctDuranteObra + c.pctPosEntrega - 1) > 1e-6) e.push("A curva de vendas (até o início, durante e após a obra) precisa somar 100%.");
  if (c.ato + c.mensais + c.anuais > 1 + 1e-9) e.push("Ato + mensais + anuais passam de 100% do preço.");
  if (i.terreno.comissaoForma === "Dinheiro" && i.terreno.comissaoPct > 0 && !i.terreno.comissaoParcelas)
    e.push("Informe o nº de parcelas da comissão de compra do terreno, senão ela fica fora do fluxo.");
  if (i.construcao.prazo < 18 || i.construcao.prazo > 36) e.push("A curva automática de obra só vale para prazos de 18 a 36 meses.");
  if (c.pctPosEntrega > 0 && !c.mesesVendaPosEntrega) e.push("Informe em quantos meses vende o estoque após a entrega.");
  return e;
}
